#include "Device.h"
using namespace orbit;
using Pixels = std::vector<unsigned char>;

struct OrbitBench : Device {
    Image half, quarter, eighth, sixteenth;
    ComPtr<ID3D11PixelShader> extract, down, merge;

    OrbitBench(const Options& opts) : Device(opts, nullptr) {
        auto shader = [&](const char* entry, ID3D11PixelShader** ps) {
            auto bin = compile(L"Pyramid.hlsl",entry,"ps_5_0");
            check(gpu->CreatePixelShader(bin->GetBufferPointer(),bin->GetBufferSize(),nullptr,ps),entry);
        };
        shader("PSExtract",&extract);
        shader("PSDown",&down);
        shader("PSMerge",&merge);
        UINT n = 2;
        for (auto target : {&half,&quarter,&eighth,&sixteenth}) {
            createImage(*target,hdr.width/n,hdr.height/n,true);
            n *= 2;
        }
    }

    // 计时包括所有缩小、过滤与合并开销。两条路径复用场景和色调映射程序。
    void render(const Frame& f, bool fast, const Marks* time = nullptr) {
        ctx->UpdateSubresource(parameters.Get(),0,nullptr,&f,0,0);
        auto stamp = [&](int i) { if(time) ctx->End((*time)[i].Get()); };
        stamp(0);
        pass(hdr,scenePS.Get());
        stamp(1);
        if (fast) {
            pass(half,extract.Get(),hdr.src.Get());
            pass(quarter,down.Get(),half.src.Get());
            pass(eighth,down.Get(),quarter.src.Get());
            pass(sixteenth,down.Get(),eighth.src.Get());
            ctx->PSSetShaderResources(2,1,sixteenth.src.GetAddressOf());
            pass(glow,merge.Get(),half.src.Get(),eighth.src.Get());
            ID3D11ShaderResourceView* empty = nullptr;
            ctx->PSSetShaderResources(2,1,&empty);
        } else {
            pass(glow,bloomPS.Get(),hdr.src.Get());
        }
        stamp(2);
        pass(color,finalPS.Get(),hdr.src.Get(),glow.src.Get());
        stamp(3);
    }

    Pixels pixels() {
        D3D11_TEXTURE2D_DESC d{};
        color.texture->GetDesc(&d);
        d.Usage = D3D11_USAGE_STAGING;
        d.BindFlags = 0;
        d.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
        ComPtr<ID3D11Texture2D> dst;
        check(gpu->CreateTexture2D(&d,nullptr,&dst),"staging");
        ctx->CopyResource(dst.Get(),color.texture.Get());
        D3D11_MAPPED_SUBRESOURCE mapped{};
        check(ctx->Map(dst.Get(),0,D3D11_MAP_READ,0,&mapped),"readback");
        Pixels out(d.Width*d.Height*4);
        for(UINT y=0; y<d.Height; ++y)
            memcpy(out.data()+4*y*d.Width,static_cast<BYTE*>(mapped.pData)+y*mapped.RowPitch,4*d.Width);
        ctx->Unmap(dst.Get(),0);
        return out;
    }
};

// 沿用《星仪》夜景镜头。采样覆盖 80 个相邻时刻，跟随转动的金环。
Frame pose(int i) {
    float u = (i-40)/40.f;
    return {2560,1440,14.f+u*1.333333f,-.16230f+.11f*u,
            0,1,1,1,1,1,2,1.102079f-u*.36f};
}


