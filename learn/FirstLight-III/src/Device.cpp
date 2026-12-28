#include "Device.h"
#include <fstream>
#include <iostream>
#include <sstream>
#include <vector>

void check(HRESULT status, const char* action) {
    if (FAILED(status)) {
        std::ostringstream message;
        message << action << " failed (0x" << std::hex << unsigned(status) << ")";
        throw std::runtime_error(message.str());
    }
}

Device::Device(HWND window, UINT w, UINT h, bool forceWarp, int adapterIndex, bool debugLayer) {
    if (adapterIndex < -1 || (forceWarp && adapterIndex >= 0))
        throw std::invalid_argument("Select one hardware adapter OR --warp");
    ComPtr<IDXGIAdapter1> selected;
    auto driver = forceWarp ? D3D_DRIVER_TYPE_WARP : D3D_DRIVER_TYPE_HARDWARE;
    if (adapterIndex >= 0) {
        ComPtr<IDXGIFactory1> factory;
        check(CreateDXGIFactory1(IID_PPV_ARGS(&factory)), "DXGI factory");
        check(factory->EnumAdapters1(UINT(adapterIndex), &selected), "GPU index");
        DXGI_ADAPTER_DESC1 desc{};
        check(selected->GetDesc1(&desc), "GPU identity");
        if (desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE)
            throw std::invalid_argument("Selected adapter is software. Use --warp explicitly");
        driver = D3D_DRIVER_TYPE_UNKNOWN;
    }
    D3D_FEATURE_LEVEL level = D3D_FEATURE_LEVEL_11_0;
    UINT flags = debugLayer ? D3D11_CREATE_DEVICE_DEBUG : 0;
    check(D3D11CreateDevice(selected.Get(),driver,nullptr,flags,&level,1,D3D11_SDK_VERSION,
                           &gpu,nullptr,&ctx),"Create D3D11 device");
    std::cout << (forceWarp ? "D3D11 WARP (CPU)\n" : "D3D11 hardware\n");
    // 离线截图没有窗口。两条路径只有最终写入的纹理不同。
    ComPtr<IDXGIDevice> dxgi;
    ComPtr<IDXGIAdapter> adapter;
    check(gpu.As(&dxgi), "DXGI device");
    check(dxgi->GetAdapter(&adapter), "Adapter");
    DXGI_ADAPTER_DESC card{};
    check(adapter->GetDesc(&card), "Adapter details");
    char name[512]{};
    WideCharToMultiByte(CP_UTF8,0,card.Description,-1,name,sizeof(name),nullptr,nullptr);
    adapterName = name;
    std::cout << adapterName << "\n";
    if (window) {
        ComPtr<IDXGIFactory> factory;
        check(adapter->GetParent(IID_PPV_ARGS(&factory)), "Factory");
        DXGI_SWAP_CHAIN_DESC desc{};
        desc.BufferDesc.Width = w;
        desc.BufferDesc.Height = h;
        desc.BufferDesc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
        desc.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
        desc.SampleDesc.Count = 1;
        desc.BufferCount = 2;
        desc.OutputWindow = window;
        desc.Windowed = TRUE;
        desc.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
        check(factory->CreateSwapChain(gpu.Get(), &desc, &chain), "Swap chain");
        factory->MakeWindowAssociation(window, DXGI_MWA_NO_ALT_ENTER);
    }
    resize(w, h);
}

Target Device::makeTarget(UINT w, UINT h, DXGI_FORMAT format, bool isDepth, bool readable) {
    Target t;
    D3D11_TEXTURE2D_DESC desc{};
    desc.Width = w;
    desc.Height = h;
    desc.MipLevels = desc.ArraySize = desc.SampleDesc.Count = 1;
    desc.Format = format;
    desc.BindFlags = isDepth ? D3D11_BIND_DEPTH_STENCIL : D3D11_BIND_RENDER_TARGET;
    if (readable) desc.BindFlags |= D3D11_BIND_SHADER_RESOURCE;
    check(gpu->CreateTexture2D(&desc, nullptr, &t.texture), "Target texture");

    if (isDepth) {
        D3D11_DEPTH_STENCIL_VIEW_DESC dsv{};
        dsv.Format = DXGI_FORMAT_D32_FLOAT;
        dsv.ViewDimension = D3D11_DSV_DIMENSION_TEXTURE2D;
        check(gpu->CreateDepthStencilView(t.texture.Get(), &dsv, &t.depth), "Depth view");
    } else {
        check(gpu->CreateRenderTargetView(t.texture.Get(), nullptr, &t.color), "Color view");
    }
    if (readable) {
        // 阴影图写入时是深度，读取时是普通浮点数。两种视图共用显存。
        D3D11_SHADER_RESOURCE_VIEW_DESC srv{};
        srv.Format = isDepth ? DXGI_FORMAT_R32_FLOAT : format;
        srv.ViewDimension = D3D11_SRV_DIMENSION_TEXTURE2D;
        srv.Texture2D.MipLevels = 1;
        check(gpu->CreateShaderResourceView(t.texture.Get(), &srv, &t.input), "Input view");
    }
    return t;
}

void Device::resize(UINT w, UINT h) {
    if (!w || !h || (w == width && h == height)) return;
    // 管线和应用都持有后台缓冲。只释放其中一方，ResizeBuffers 就会失败。
    ctx->ClearState();
    screen = {};
    zBuffer = {};
    hdr = {};
    albedo = {}; normals = {}; properties = {};
    packedAlbedo = {}; packedNormals = {};
    rawFull = {}; rawHalf = {}; filtered = {};
    if (chain) {
        if (width) check(chain->ResizeBuffers(0,w,h,DXGI_FORMAT_UNKNOWN,0), "Resize");
        check(chain->GetBuffer(0, IID_PPV_ARGS(&screen.texture)), "Back buffer");
        check(gpu->CreateRenderTargetView(screen.texture.Get(), nullptr, &screen.color), "Screen");
    } else {
        screen = makeTarget(w,h,DXGI_FORMAT_R8G8B8A8_UNORM,false,false);
    }
    zBuffer = makeTarget(w,h,DXGI_FORMAT_R32_TYPELESS,true,true);
    albedo = makeTarget(w,h,DXGI_FORMAT_R8G8B8A8_UNORM,false,true);
    normals = makeTarget(w,h,DXGI_FORMAT_R16G16B16A16_FLOAT,false,true);
    properties = makeTarget(w,h,DXGI_FORMAT_R8G8B8A8_UNORM,false,true);
    packedAlbedo = makeTarget(w,h,DXGI_FORMAT_R8G8B8A8_UNORM,false,true);
    packedNormals = makeTarget(w,h,DXGI_FORMAT_R8G8B8A8_UNORM,false,true);
    rawFull = makeTarget(w,h,DXGI_FORMAT_R8_UNORM,false,true);
    rawHalf = makeTarget((w+1)/2,(h+1)/2,DXGI_FORMAT_R8_UNORM,false,true);
    filtered = makeTarget(w,h,DXGI_FORMAT_R8_UNORM,false,true);
    hdr = makeTarget(w,h,DXGI_FORMAT_R16G16B16A16_FLOAT,false,true);
    width = w;
    height = h;
}

void Device::present() {
    check(chain->Present(1,0), "Present");
}

std::vector<UINT> Device::readPixels() {
    ctx->OMSetRenderTargets(0,nullptr,nullptr);
    D3D11_TEXTURE2D_DESC desc;
    screen.texture->GetDesc(&desc);
    desc.Usage = D3D11_USAGE_STAGING;
    desc.BindFlags = 0;
    desc.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
    ComPtr<ID3D11Texture2D> staging;
    check(gpu->CreateTexture2D(&desc,nullptr,&staging), "Staging");
    ctx->CopyResource(staging.Get(),screen.texture.Get());

    std::vector<UINT> pixels(width*height);
    D3D11_MAPPED_SUBRESOURCE map{};
    check(ctx->Map(staging.Get(),0,D3D11_MAP_READ,0,&map), "Readback");
    for (UINT y = 0; y < height; ++y) {
        auto src = static_cast<const BYTE*>(map.pData) + size_t(y)*map.RowPitch;
        memcpy(pixels.data()+y*width,src,width*4);
    }
    ctx->Unmap(staging.Get(),0);
    return pixels;
}

void Device::saveBmp(const fs::path& file) {
    std::ofstream out(file, std::ios::binary);
    if (!out) throw std::runtime_error("Cannot open BMP output");
    BITMAPINFOHEADER info{};
    info.biSize = sizeof(info);
    info.biWidth = width;
    info.biHeight = -LONG(height);
    info.biPlanes = 1;
    info.biBitCount = 32;
    BITMAPFILEHEADER header{};
    header.bfType = 0x4D42;
    header.bfOffBits = sizeof(header) + sizeof(info);
    header.bfSize = header.bfOffBits + width*height*4;
    out.write(reinterpret_cast<const char*>(&header),sizeof(header));
    out.write(reinterpret_cast<const char*>(&info),sizeof(info));

    auto pixels = readPixels();
    // 显卡输出 RGBA，BMP 中每个像素的第一个字节存蓝色。
    for (auto& px : pixels)
        px = (px & 0xff00ff00u) | ((px & 255u)<<16) | ((px>>16)&255u);
    out.write(reinterpret_cast<const char*>(pixels.data()),pixels.size()*4);
    out.close();
    if (!out) throw std::runtime_error("Cannot write BMP");
}

