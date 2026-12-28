#include "Sequence.h"
#include <d3dcompiler.h>
#include <iostream>
#include <cmath>
namespace {
struct History {
    DirectX::XMFLOAT4X4 invCurrent,oldVP;
    DirectX::XMFLOAT2 inputSize,outputSize,shift;
    float turn;
    unsigned valid,inspect;
    float pad[3];
};
static_assert(sizeof(History)==176);

bool cut(const Settings& a,const Settings& b) {
    return std::abs(a.seconds-b.seconds)>.25f || std::abs(a.yaw-b.yaw)>15 ||
           std::abs(a.pitch-b.pitch)>12 || std::abs(a.distance-b.distance)>1.2f ||
           std::abs(a.x-b.x)+std::abs(a.aim-b.aim)+std::abs(a.z-b.z)>.65f ||
           std::abs(a.day-b.day)>.2f || a.bloom!=b.bloom;
}
}

Sequence::Sequence(Device& d,const fs::path& root)
    :out(d),low(d,(d.width+1)/2,(d.height+1)/2),full(d,root),reduced(low,root) {
    auto file=root/"shaders/Temporal.hlsl";
    auto compile=[&](const char* name,const char* stage) {
        ComPtr<ID3DBlob> code,log;
        HRESULT hr=D3DCompileFromFile(file.c_str(),nullptr,D3D_COMPILE_STANDARD_FILE_INCLUDE,name,stage,
            D3DCOMPILE_ENABLE_STRICTNESS|D3DCOMPILE_OPTIMIZATION_LEVEL3,0,&code,&log);
        if(log)std::cerr<<static_cast<const char*>(log->GetBufferPointer());
        check(hr,name);
        return code;
    };
    auto v=compile("ResolveVS","vs_5_0");
    check(d.gpu->CreateVertexShader(v->GetBufferPointer(),v->GetBufferSize(),nullptr,&vs),"ResolveVS");
    auto pixel=[&](auto& shader,const char* name){
        auto p=compile(name,"ps_5_0");
        check(d.gpu->CreatePixelShader(p->GetBufferPointer(),p->GetBufferSize(),nullptr,&shader),name);
    };
    pixel(bilinear,"ScalePS"); pixel(temporal,"TemporalPS");
    pixel(learned,"LearnedPS"); pixel(record,"RecordPS");
    D3D11_SAMPLER_DESC ss{};
    ss.Filter=D3D11_FILTER_MIN_MAG_MIP_LINEAR;
    ss.AddressU=ss.AddressV=ss.AddressW=D3D11_TEXTURE_ADDRESS_CLAMP;
    ss.ComparisonFunc=D3D11_COMPARISON_NEVER;
    ss.MaxLOD=D3D11_FLOAT32_MAX; ss.MaxAnisotropy=1;
    check(d.gpu->CreateSamplerState(&ss,&linear),"History sampler");
    D3D11_BUFFER_DESC desc{};
    desc.ByteWidth=sizeof(History);desc.BindFlags=D3D11_BIND_CONSTANT_BUFFER;
    check(d.gpu->CreateBuffer(&desc,nullptr,&constants),"History constants");
    setup();
}
void Sequence::setup(){
    if(width==out.width && height==out.height)return;
    width=out.width;height=out.height;
    low.resize((width+1)/2,(height+1)/2);
    for(auto& path:paths)path=Path{};
    grid={};
}

void Sequence::dispatch(ID3D11PixelShader* ps,UINT w,UINT h,ID3D11RenderTargetView** dest,UINT count,Target* old){
    auto ctx=out.ctx.Get();
    ctx->OMSetRenderTargets(count,dest,nullptr);
    ID3D11ShaderResourceView* input[]={low.screen.input.Get(),low.zBuffer.input.Get(),
                                       low.packedAlbedo.input.Get(),old?old->input.Get():nullptr};
    ctx->PSSetShaderResources(0,4,input);
    ctx->PSSetConstantBuffers(0,1,constants.GetAddressOf());
    ctx->PSSetSamplers(0,1,linear.GetAddressOf());
    D3D11_VIEWPORT area{0,0,float(w),float(h),0,1};
    ctx->RSSetViewports(1,&area);
    ctx->IASetInputLayout(nullptr);
    ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    ctx->VSSetShader(vs.Get(),nullptr,0);
    ctx->PSSetShader(ps,nullptr,0);
    ctx->Draw(3,0);
    ID3D11ShaderResourceView* empty[4]{};
    ctx->PSSetShaderResources(0,4,empty);
    ctx->OMSetRenderTargets(0,nullptr,nullptr);
}

void Sequence::draw(Settings s,int mode,int frame,int debug,bool reset) {
    if(mode<0 || mode>3 || debug<0 || debug>4 || frame<0)
        throw std::invalid_argument("Invalid mode, frame or debug view");
    setup();
    reused=false;active=-1;
    s.jitterX=s.jitterY=0;
    s.packed=true;s.view=0;
    if(mode==0){full.render(s);return;}
    if(mode==1){
        reduced.render(s);
        dispatch(bilinear.Get(),width,height,out.screen.color.GetAddressOf(),1,nullptr);
        return;
    }

    Path& path=paths[mode-2];
    if(!path.maps[0].texture) {
        for(auto& image:path.maps) {
            image=out.makeTarget(width,height,DXGI_FORMAT_R16G16B16A16_FLOAT,false,true);
            float zero[4]{};
            out.ctx->ClearRenderTargetView(image.color.Get(),zero);
        }
    }
    // 断帧、切镜头、尺寸变化或退出故障演示时，不能沿用刚才的轨迹。
    reused=path.ready && !reset && frame==path.last+1 && !cut(s,path.camera) && path.fault==(debug==3);
    Settings jittered=s;
    const float offsets[4][2]={{.25f,.25f},{-.25f,-.25f},{-.25f,.25f},{.25f,-.25f}};
    jittered.jitterX=offsets[frame%4][0];
    jittered.jitterY=offsets[frame%4][1];
    reduced.render(jittered);
    auto prev=reused?path.camera:s;
    History f{};
    f.inputSize={float(low.width),float(low.height)};
    f.outputSize={float(width),float(height)};
    f.invCurrent=makeFrame(jittered,float(low.width),float(low.height)).inverseVP;
    f.oldVP=makeFrame(prev,float(low.width),float(low.height)).viewProjection;
    f.shift={jittered.jitterX,jittered.jitterY};
    f.turn=(s.seconds-prev.seconds)*.52f;
    f.valid=reused;
    f.inspect=debug;
    out.ctx->UpdateSubresource(constants.Get(),0,nullptr,&f,0,0);
    // 另一个目标保存线性相机深度和本次重建颜色。诊断图不写入正常颜色历史。
    ID3D11RenderTargetView* outputs[]={out.screen.color.Get(),path.maps[path.write].color.Get()};
    dispatch(mode==2?temporal.Get():learned.Get(),width,height,outputs,2,&path.maps[1-path.write]);
    path.write=1-path.write;
    path.ready=true;path.camera=s;path.last=frame;path.fault=debug==3;active=mode-2;
}

// 仅由离线采集工具调用。运行游戏时不等待 GPU 回读。
void Sequence::features(std::ostream& dest){
    if(active<0 || width<7 || height<7)throw std::logic_error("Draw a temporal frame first");
    auto& path=paths[active];
    UINT w=width/7,h=height/7;
    ID3D11RenderTargetView* targets[5]{};
    for(int i=0;i<5;i++){
        if(!grid[i].texture)grid[i]=out.makeTarget(w,h,DXGI_FORMAT_R32G32B32A32_FLOAT,false,false);
        targets[i]=grid[i].color.Get();
    }
    dispatch(record.Get(),w,h,targets,5,&path.maps[path.write]);
    D3D11_TEXTURE2D_DESC desc{};
    grid[0].texture->GetDesc(&desc);
    desc.BindFlags=0;desc.Usage=D3D11_USAGE_STAGING;desc.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
    ComPtr<ID3D11Texture2D> copy;
    check(out.gpu->CreateTexture2D(&desc,nullptr,&copy),"Grid staging");
    for(auto& layer:grid) {
        out.ctx->CopyResource(copy.Get(),layer.texture.Get());
        D3D11_MAPPED_SUBRESOURCE m{};
        check(out.ctx->Map(copy.Get(),0,D3D11_MAP_READ,0,&m),"Features");
        for(UINT j=0;j<h;++j)dest.write(static_cast<const char*>(m.pData)+size_t(j)*m.RowPitch,w*16);
        out.ctx->Unmap(copy.Get(),0);
    }
    if(!dest)throw std::runtime_error("Could not save grid");
}

