#pragma once
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <d3d11.h>
#include <d3dcompiler.h>
#include <wrl/client.h>
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace orbit {
using Microsoft::WRL::ComPtr;
using Clock = std::chrono::steady_clock;

inline void check(HRESULT hr, const char* stage) {
    if (SUCCEEDED(hr)) return;
    std::ostringstream out;
    out << stage << " failed (HRESULT 0x" << std::hex << unsigned(hr) << ")";
    throw std::runtime_error(out.str());
}

// b0 对应 HLSL 的三个 float4，尺寸始终指全分辨率。
struct Frame {
    float width = 960, height = 540, time = 0, yaw = 0;
    float mode = 0, shadow = 0, ao = 0, bloom = 0;
    float exposure = 1, quality = 1, preset = 0, pad = 0;
};
static_assert(sizeof(Frame) == 48);

struct Options {
    Frame frame;
    bool warp = false, batch = false;
    int gpuIndex = -1;
    int count = 0;
    std::filesystem::path output;
};

inline Options parse(int argc, wchar_t** argv, bool effects) {
    Options opt;
    Frame& f = opt.frame;
    f.shadow = f.ao = f.bloom = effects ? 1.f : 0.f;
    for (int i = 1; i < argc; ++i) {
        std::wstring key(argv[i]);
        if (key == L"--warp") { opt.warp = true; continue; }
        if (++i >= argc) throw std::runtime_error("Missing option value");
        if (key == L"--out") {
            opt.output = argv[i];
            opt.batch = true;
            continue;
        }
        wchar_t* end = nullptr;
        float x = std::wcstof(argv[i], &end);
        if (end == argv[i] || *end || !std::isfinite(x)) throw std::runtime_error("Invalid number");
        auto integer = [&](float lo, float hi) {
            if (x < lo || x > hi || std::floor(x) != x) throw std::runtime_error("Integer out of range");
            return x;
        };
        if (key == L"--width") f.width = integer(2, 4096);
        else if (key == L"--height") f.height = integer(2, 4096);
        else if (key == L"--gpu") opt.gpuIndex = int(integer(0, 65535));
        else if (key == L"--time") f.time = x;
        else if (key == L"--yaw") f.yaw = x;
        else if (key == L"--mode") f.mode = integer(0, 4);
        else if (key == L"--shadow") f.shadow = integer(0, 1);
        else if (key == L"--ao") f.ao = integer(0, 1);
        else if (key == L"--bloom") f.bloom = integer(0, 1);
        else if (key == L"--quality") f.quality = integer(0, 1);
        else if (key == L"--preset") f.preset = integer(0, 2);
        else if (key == L"--exposure" && x > 0 && x <= 64) f.exposure = x;
        else if (key == L"--bench") { opt.count = int(integer(0, 10000)); opt.batch = true; }
        else throw std::runtime_error("Unknown option or invalid exposure");
    }
    if (opt.warp && opt.gpuIndex >= 0) throw std::runtime_error("--warp and --gpu cannot be combined");
    return opt;
}

inline ComPtr<ID3DBlob> compile(const wchar_t* file, const char* entry, const char* profile) {
    ComPtr<ID3DBlob> binary, log;
    std::filesystem::path source(file), cached(file);
    cached.replace_extension(std::string(entry) + ".cso");
    std::error_code srcError, cacheError;
    auto sourceTime = std::filesystem::last_write_time(source, srcError);
    auto cacheTime = std::filesystem::last_write_time(cached, cacheError);
    if (!srcError && !cacheError && cacheTime >= sourceTime) {
        if (SUCCEEDED(D3DReadFileToBlob(cached.c_str(), &binary))) return binary;
    }
    HRESULT result = D3DCompileFromFile(file, nullptr, D3D_COMPILE_STANDARD_FILE_INCLUDE,
        entry, profile, D3DCOMPILE_ENABLE_STRICTNESS | D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &binary, &log);
    if (log) std::cerr << static_cast<const char*>(log->GetBufferPointer()) << '\n';
    check(result, entry);
    return binary;
}

struct Image {
    UINT width = 0, height = 0;
    ComPtr<ID3D11Texture2D> texture;
    ComPtr<ID3D11RenderTargetView> dst;
    ComPtr<ID3D11ShaderResourceView> src;
};

class Device {
public:
    ComPtr<ID3D11Device> gpu;
    ComPtr<ID3D11DeviceContext> ctx;
    ComPtr<IDXGISwapChain> swap;
    ComPtr<ID3D11Texture2D> back;
    ComPtr<ID3D11VertexShader> triangle;
    ComPtr<ID3D11PixelShader> scenePS, bloomPS, finalPS;
    ComPtr<ID3D11Buffer> parameters;
    ComPtr<ID3D11SamplerState> sampler;
    ComPtr<ID3D11RasterizerState> raster;
    Image hdr, glow, color;

    void createImage(Image& img, UINT width, UINT height, bool linear) {
        img.width = width;
        img.height = height;
        D3D11_TEXTURE2D_DESC d{};
        d.Width = width;
        d.Height = height;
        d.MipLevels = d.ArraySize = d.SampleDesc.Count = 1;
        d.Format = linear ? DXGI_FORMAT_R16G16B16A16_FLOAT : DXGI_FORMAT_R8G8B8A8_UNORM;
        d.BindFlags = D3D11_BIND_RENDER_TARGET | D3D11_BIND_SHADER_RESOURCE;
        check(gpu->CreateTexture2D(&d, nullptr, &img.texture), "Texture");
        check(gpu->CreateRenderTargetView(img.texture.Get(), nullptr, &img.dst), "RTV");
        check(gpu->CreateShaderResourceView(img.texture.Get(), nullptr, &img.src), "SRV");
    }

    void pass(Image& out, ID3D11PixelShader* shader, ID3D11ShaderResourceView* a = nullptr,
              ID3D11ShaderResourceView* b = nullptr) {
        D3D11_VIEWPORT view{0, 0, float(out.width), float(out.height), 0, 1};
        ctx->RSSetViewports(1, &view);
        ctx->OMSetRenderTargets(1, out.dst.GetAddressOf(), nullptr);
        ID3D11ShaderResourceView* inputs[] = {a, b};
        ctx->PSSetShaderResources(0, 2, inputs);
        ctx->PSSetShader(shader, nullptr, 0);
        ctx->Draw(3, 0);
        // 下一轮同一纹理可能成为写入目标，先解除读写绑定。
        ID3D11ShaderResourceView* empty[2]{};
        ctx->PSSetShaderResources(0, 2, empty);
        ctx->OMSetRenderTargets(0, nullptr, nullptr);
    }

    ComPtr<ID3D11Query> query(D3D11_QUERY type) {
        D3D11_QUERY_DESC d{type, 0};
        ComPtr<ID3D11Query> q;
        check(gpu->CreateQuery(&d, &q), "Timer query");
        return q;
    }

    template<class T> T read(ID3D11Query* q) {
        auto deadline = Clock::now() + std::chrono::seconds(15);
        T value{};
        for (;;) {
            HRESULT hr = ctx->GetData(q, &value, sizeof(value), D3D11_ASYNC_GETDATA_DONOTFLUSH);
            check(hr, "GetData");
            if (hr == S_OK) return value;
            if (Clock::now() > deadline) throw std::runtime_error("GPU query timeout");
            Sleep(1);
        }
    }

public:
    Device(const Options& opt, HWND window) {
        D3D_FEATURE_LEVEL level = D3D_FEATURE_LEVEL_11_0;
        ComPtr<IDXGIAdapter1> selected;
        if (opt.gpuIndex >= 0) {
            ComPtr<IDXGIFactory1> enumerator;
            check(CreateDXGIFactory1(IID_PPV_ARGS(&enumerator)), "Create DXGI factory");
            check(enumerator->EnumAdapters1(UINT(opt.gpuIndex), &selected), "GPU index");
            DXGI_ADAPTER_DESC1 properties{};
            check(selected->GetDesc1(&properties), "Adapter flags");
            if (properties.Flags & DXGI_ADAPTER_FLAG_SOFTWARE)
                throw std::runtime_error("Software adapter selected. Use --warp instead.");
        }
        auto start = [&](D3D_DRIVER_TYPE type) {
            return D3D11CreateDevice(selected.Get(), type, nullptr, 0, &level, 1, D3D11_SDK_VERSION,
                gpu.ReleaseAndGetAddressOf(), nullptr, ctx.ReleaseAndGetAddressOf());
        };
        if (selected) check(start(D3D_DRIVER_TYPE_UNKNOWN), "Selected GPU");
        bool warp = opt.warp || (!selected && FAILED(start(D3D_DRIVER_TYPE_HARDWARE)));
        if (warp) check(start(D3D_DRIVER_TYPE_WARP), "D3D11 WARP");
        ComPtr<IDXGIDevice> dx;
        ComPtr<IDXGIAdapter> adapter;
        check(gpu.As(&dx), "DXGI device");
        check(dx->GetAdapter(&adapter), "Adapter");
        DXGI_ADAPTER_DESC desc{};
        check(adapter->GetDesc(&desc), "Adapter name");
        char name[512]{};
        WideCharToMultiByte(CP_UTF8, 0, desc.Description, -1, name, sizeof(name), nullptr, nullptr);
        const Frame& f = opt.frame;
        std::cerr << "adapter=" << name << " driver=" << (warp ? "WARP" : "hardware")
                  << " size=" << f.width << 'x' << f.height << " mode=" << f.mode
                  << " shadow=" << f.shadow << " ao=" << f.ao << " bloom=" << f.bloom
                  << " quality=" << f.quality << " preset=" << f.preset << std::endl;

        if (window) {
            ComPtr<IDXGIFactory> factory;
            check(adapter->GetParent(IID_PPV_ARGS(&factory)), "Factory");
            DXGI_SWAP_CHAIN_DESC d{};
            d.BufferDesc.Width = UINT(f.width);
            d.BufferDesc.Height = UINT(f.height);
            d.BufferDesc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
            d.SampleDesc.Count = 1;
            d.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
            d.BufferCount = 2;
            d.OutputWindow = window;
            d.Windowed = TRUE;
            check(factory->CreateSwapChain(gpu.Get(), &d, &swap), "Swap chain");
            check(swap->GetBuffer(0, IID_PPV_ARGS(&back)), "Back buffer");
            factory->MakeWindowAssociation(window, DXGI_MWA_NO_ALT_ENTER);
        }

        const wchar_t* scene = L"Orbit.hlsl";
        const wchar_t* post = L"Post.hlsl";
        auto vs = compile(scene, "VSMain", "vs_5_0");
        check(gpu->CreateVertexShader(vs->GetBufferPointer(), vs->GetBufferSize(), nullptr, &triangle), "VS");
        auto pixel = [&](const wchar_t* path, const char* entry, ID3D11PixelShader** shader) {
            auto ps = compile(path, entry, "ps_5_0");
            check(gpu->CreatePixelShader(ps->GetBufferPointer(), ps->GetBufferSize(), nullptr, shader), entry);
        };
        pixel(scene, "PSMain", &scenePS);
        pixel(post, "PSBloom", &bloomPS);
        pixel(post, "PSFinal", &finalPS);

        createImage(hdr, UINT(f.width), UINT(f.height), true);
        createImage(glow, (hdr.width + 1) / 2, (hdr.height + 1) / 2, true);
        createImage(color, hdr.width, hdr.height, false);
        D3D11_BUFFER_DESC buffer{};
        buffer.ByteWidth = sizeof(Frame);
        buffer.BindFlags = D3D11_BIND_CONSTANT_BUFFER;
        check(gpu->CreateBuffer(&buffer, nullptr, &parameters), "Frame buffer");
        D3D11_SAMPLER_DESC s{};
        s.Filter = D3D11_FILTER_MIN_MAG_MIP_LINEAR;
        s.AddressU = s.AddressV = s.AddressW = D3D11_TEXTURE_ADDRESS_CLAMP;
        s.ComparisonFunc = D3D11_COMPARISON_NEVER;
        s.MaxLOD = D3D11_FLOAT32_MAX;
        check(gpu->CreateSamplerState(&s, &sampler), "Sampler");
        D3D11_RASTERIZER_DESC r{};
        r.FillMode = D3D11_FILL_SOLID;
        r.CullMode = D3D11_CULL_NONE;
        r.DepthClipEnable = TRUE;
        check(gpu->CreateRasterizerState(&r, &raster), "Rasterizer");
        ctx->RSSetState(raster.Get());
        ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        ctx->VSSetShader(triangle.Get(), nullptr, 0);
        ctx->VSSetConstantBuffers(0, 1, parameters.GetAddressOf());
        ctx->PSSetConstantBuffers(0, 1, parameters.GetAddressOf());
        ctx->PSSetSamplers(0, 1, sampler.GetAddressOf());
    }

    using Marks = std::array<ComPtr<ID3D11Query>, 4>;

    void draw(const Frame& f, const Marks* marks = nullptr) {
        ctx->UpdateSubresource(parameters.Get(), 0, nullptr, &f, 0, 0);
        auto stamp = [&](int i) { if (marks) ctx->End((*marks)[i].Get()); };
        stamp(0);
        pass(hdr, scenePS.Get());
        stamp(1);
        if (f.bloom) pass(glow, bloomPS.Get(), hdr.src.Get());
        stamp(2);
        pass(color, finalPS.Get(), hdr.src.Get(), f.bloom ? glow.src.Get() : nullptr);
        stamp(3);
        if (swap) {
            ctx->CopyResource(back.Get(), color.texture.Get());
            check(swap->Present(1, 0), "Present");
        }
    }

    void benchmark(const Frame& f, int count) {
        auto interval = query(D3D11_QUERY_TIMESTAMP_DISJOINT);
        Marks marks;
        for (auto& q : marks) q = query(D3D11_QUERY_TIMESTAMP);
        for (int i = 0; i < 3; ++i) draw(f);
        std::array<std::vector<double>, 4> samples;
        int rejected = 0;
        std::cerr << std::fixed << std::setprecision(5);
        while (int(samples[3].size()) < count) {
            ctx->Begin(interval.Get());
            draw(f, &marks);
            ctx->End(interval.Get());
            ctx->Flush();
            auto info = read<D3D11_QUERY_DATA_TIMESTAMP_DISJOINT>(interval.Get());
            if (info.Disjoint || !info.Frequency) {
                if (++rejected > 10) throw std::runtime_error("Unstable timestamp clock");
                continue;
            }
            std::array<UINT64, 4> ticks;
            for (int i = 0; i < 4; ++i) ticks[i] = read<UINT64>(marks[i].Get());
            std::cerr << "sample " << samples[3].size() + 1;
            for (int i = 0; i < 4; ++i) {
                int lo = i < 3 ? i : 0, hi = i < 3 ? i + 1 : 3;
                double ms = double(ticks[hi] - ticks[lo]) * 1000.0 / double(info.Frequency);
                if (i == 1 && !f.bloom) ms = 0;
                samples[i].push_back(ms);
                std::cerr << ' ' << ms;
            }
            std::cerr << '\n';
        }
        auto median = [&](std::vector<double>& xs) {
            std::sort(xs.begin(), xs.end());
            return (xs[count / 2] + xs[(count - 1) / 2]) * .5;
        };
        std::cerr << "warmup=3 valid=" << count << " rejected=" << rejected
                  << " scene_ms=" << median(samples[0]) << " bloom_ms=" << median(samples[1])
                  << " final_ms=" << median(samples[2]) << " total_ms=" << median(samples[3])
                  << " p95_ms=" << samples[3][(count * 95 + 99) / 100 - 1] << '\n';
    }

    void save(const std::filesystem::path& filename) {
        D3D11_TEXTURE2D_DESC d{};
        color.texture->GetDesc(&d);
        d.Usage = D3D11_USAGE_STAGING;
        d.BindFlags = 0;
        d.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
        ComPtr<ID3D11Texture2D> staging;
        check(gpu->CreateTexture2D(&d, nullptr, &staging), "Readback");
        ctx->CopyResource(staging.Get(), color.texture.Get());
        std::vector<BYTE> data(d.Width * d.Height * 4);
        D3D11_MAPPED_SUBRESOURCE map{};
        check(ctx->Map(staging.Get(), 0, D3D11_MAP_READ, 0, &map), "Map");
        for (UINT y = 0; y < d.Height; ++y) {
            const BYTE* p = static_cast<const BYTE*>(map.pData) + map.RowPitch * y;
            BYTE* row = data.data() + y * d.Width * 4;
            for (UINT i = 0; i < d.Width * 4; i += 4) {
                row[i] = p[i + 2]; row[i + 1] = p[i + 1]; row[i + 2] = p[i]; row[i + 3] = 255;
            }
        }
        ctx->Unmap(staging.Get(), 0);
        BITMAPINFOHEADER info{};
        info.biSize = sizeof(info);
        info.biWidth = LONG(d.Width);
        info.biHeight = -LONG(d.Height);
        info.biPlanes = 1;
        info.biBitCount = 32;
        BITMAPFILEHEADER header{};
        header.bfType = 0x4D42;
        header.bfOffBits = sizeof(header) + sizeof(info);
        header.bfSize = header.bfOffBits + DWORD(data.size());
        std::ofstream out(filename, std::ios::binary);
        out.write(reinterpret_cast<const char*>(&header), sizeof(header));
        out.write(reinterpret_cast<const char*>(&info), sizeof(info));
        out.write(reinterpret_cast<const char*>(data.data()), data.size());
        out.close();
        if (!out) throw std::runtime_error("Cannot write BMP");
    }
};

inline HWND createWindow(int width, int height) {
    SetProcessDPIAware();
    WNDCLASSW wc{};
    wc.hInstance = GetModuleHandleW(nullptr);
    wc.hCursor = LoadCursorW(nullptr, MAKEINTRESOURCEW(32512));
    wc.lpszClassName = L"OrbitLabD3D";
    wc.lpfnWndProc = DefWindowProcW;
    if (!RegisterClassW(&wc)) throw std::runtime_error("RegisterClass failed");
    DWORD style = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX;
    RECT area{0, 0, width, height};
    AdjustWindowRect(&area, style, FALSE);
    HWND window = CreateWindowW(wc.lpszClassName, L"OrbitLab", style, CW_USEDEFAULT, CW_USEDEFAULT,
        area.right - area.left, area.bottom - area.top, nullptr, nullptr, wc.hInstance, nullptr);
    if (!window) throw std::runtime_error("CreateWindow failed");
    return window;
}

inline void preview(Device& device, HWND window, const Frame& initial) {
    Frame f = initial;
    bool paused = false;
    ShowWindow(window, SW_SHOW);
    auto last = Clock::now();
    while (IsWindow(window)) {
        MSG msg{};
        while (PeekMessageW(&msg, nullptr, 0, 0, PM_REMOVE)) {
            if (msg.message == WM_QUIT) return;
            if (msg.message == WM_KEYDOWN) {
                WPARAM k = msg.wParam;
                if (k == VK_ESCAPE) { DestroyWindow(window); return; }
                if (k == VK_LEFT || k == VK_RIGHT) f.yaw += k == VK_LEFT ? -.08f : .08f;
                if (k == VK_UP || k == VK_DOWN)
                    f.exposure = std::clamp(f.exposure * (k == VK_UP ? 1.1f : 1.f / 1.1f), .05f, 16.f);
                if (msg.lParam & (1L << 30)) continue;
                if (k >= '0' && k <= '4') f.mode = float(k - '0');
                if (k == 'S') f.shadow = 1 - f.shadow;
                if (k == 'A') f.ao = 1 - f.ao;
                if (k == 'B') f.bloom = 1 - f.bloom;
                if (k == 'Q') f.quality = 1 - f.quality;
                if (k == 'P') f.preset = float((int(f.preset) + 1) % 3);
                if (k == VK_SPACE) paused = !paused;
                if (k == 'R') { f = initial; paused = false; }
            }
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        if (!IsWindow(window)) break;
        if (IsIconic(window)) { WaitMessage(); last = Clock::now(); continue; }
        auto now = Clock::now();
        if (!paused) f.time += std::chrono::duration<float>(now - last).count();
        last = now;
        std::wostringstream title;
        title << L"OrbitLab  |  View " << f.mode << L"  |  S:Shadow " << f.shadow
              << L"   A:AO " << f.ao << L"   B:Bloom " << f.bloom
              << L"   Q:Quality " << f.quality << L"   P:Palette " << f.preset
              << L"   Exposure " << std::fixed << std::setprecision(2) << f.exposure
              << (paused ? L"   [Paused]" : L"");
        SetWindowTextW(window, title.str().c_str());
        device.draw(f);
    }
}

inline int run(int argc, wchar_t** argv, bool effects) {
    try {
        Options opt = parse(argc, argv, effects);
        HWND window = opt.batch ? nullptr : createWindow(int(opt.frame.width), int(opt.frame.height));
        Device device(opt, window);
        if (window) preview(device, window, opt.frame);
        else {
            if (opt.count > 0) device.benchmark(opt.frame, opt.count);
            else device.draw(opt.frame);
            if (!opt.output.empty()) device.save(opt.output);
        }
        return 0;
    } catch (const std::exception& e) {
        std::cerr << "OrbitLab: " << e.what() << '\n';
        return 1;
    }
}
} // namespace orbit

