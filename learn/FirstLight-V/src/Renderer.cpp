#include "Renderer.h"

constexpr UINT shadowSize = 2048;

Renderer::Renderer(Device& device, const fs::path& root)
    : d(device), ctx(device.ctx.Get()), scene(d,root/"assets/island.bin") {
    loadShaders(root/"shaders");
    createStates();
    d.ctx.As(&events);
    shadow = d.makeTarget(shadowSize,shadowSize,DXGI_FORMAT_R32_TYPELESS,true,true);
}

void Renderer::render(const Settings& s, const GpuMarks* marks) {
    Frame f = makeFrame(s,float(d.width),float(d.height));
    ctx->UpdateSubresource(constants.Get(),0,nullptr,&f,0,0);
    ctx->VSSetConstantBuffers(0,1,constants.GetAddressOf());
    ctx->PSSetConstantBuffers(0,1,constants.GetAddressOf());
    ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);

    packed=s.packed;
    method=s.method;
    const bool debug=s.view>=1 && s.view<=6;
    const bool needFull=s.view==7 || s.view==8;
    const bool glow=s.bloom || s.view==9;
    Target& raw=s.fullAO?d.rawFull:d.rawHalf;
    RenderGraph g;
    // 声明的是逻辑数据的依赖。每个回调只处理自己的绘制。
    g.add("Shadow",{},{"sun"},[&]{shadowPass();});
    g.add("Geometry",{},{"surface","depth"},[&]{geometryPass();});
    g.add("SSAO",{"surface","depth"},{"raw"},[&]{occlusionPass(!s.fullAO);});
    g.add("Filter",{"surface","depth","raw"},{"smooth"},[&]{filterPass(raw);});
    std::vector<std::string> lit{"sun","surface","depth","smooth"};
    if(needFull && !s.fullAO){
        g.add("FullAO",{"surface","depth"},{"full"},[&]{occlusionPass(false);});
        lit.push_back("full");
    }
    g.add("Lighting",lit,{"hdr"},[&]{lightingPass(d.hdr,raw);});
    g.add("Extract",{"hdr"},{"hot"},[&]{ensureBloom();process(0,extractPS.Get(),{&d.hdr});});
    g.add("Down4",{"hot"},{"quarter"},[&]{process(1,downPS.Get(),{&bloom[0]});});
    g.add("Down8",{"quarter"},{"eighth"},[&]{process(2,downPS.Get(),{&bloom[1]});});
    g.add("Down16",{"eighth"},{"wide"},[&]{process(3,downPS.Get(),{&bloom[2]});});
    g.add("Spread",{"hot","eighth","wide"},{"glow"},[&]{
        process(1,spreadPS.Get(),{&bloom[0],&bloom[2],&bloom[3]});
    });
    // Down8 读取 quarter 之后，它的纹理可以被 Spread 覆盖。
    g.share("quarter","bloom[1]");
    g.share("glow","bloom[1]");
    std::vector<std::string> post{"hdr"},inspect{"surface","depth"};
    if(glow)post.push_back("glow");
    if(s.view==5)inspect.push_back("raw");
    if(s.view==6)inspect.push_back("smooth");
    g.add("Post",post,{"final"},[&]{postPass(glow);});
    g.add("Inspect",inspect,{"debug"},[&]{lightingPass(d.screen,raw);});
    g.compile(debug?"debug":"final");
    if(!marks)lastPlan=g.describe();
    GpuMarks beginEnd=[&](const char* label,bool start) {
        if(events && events->GetStatus()) {
            if(start) {
                const std::string name=label;
                events->BeginEvent(std::wstring(name.begin(),name.end()).c_str());
            } else events->EndEvent();
        }
        if(marks)(*marks)(label,start);
    };
    g.execute(&beginEnd);
}

void Renderer::ensureBloom(){
    if(lastW==d.width && lastH==d.height)return;
    for(UINT i=0;i<4;++i){
        UINT k=2u<<i;
        bloom[i]=d.makeTarget((d.width+k-1)/k,(d.height+k-1)/k,
                               DXGI_FORMAT_R16G16B16A16_FLOAT,false,true);
    }
    lastW=d.width;lastH=d.height;
}

void Renderer::process(UINT level,ID3D11PixelShader* ps,std::initializer_list<Target*> inputs){
    UINT k=2u<<level;
    beginPass((d.width+k-1)/k,(d.height+k-1)/k,&bloom[level],nullptr);
    UINT slot=0;
    for(auto t:inputs)ctx->PSSetShaderResources(slot++,1,t->input.GetAddressOf());
    ctx->PSSetSamplers(0,1,linear.GetAddressOf());
    fullscreen(ps);
}

void Renderer::beginPass(UINT w, UINT h, Target* color, Target* depth) {
    // 写入前解除上一遍的所有输入，尤其是刚刚被采样过的深度图。
    ID3D11ShaderResourceView* empty[8]{};
    ctx->PSSetShaderResources(0,8,empty);
    ctx->OMSetRenderTargets(color ? 1 : 0,color ? color->color.GetAddressOf() : nullptr,
                            depth ? depth->depth.Get() : nullptr);
    if (depth) ctx->ClearDepthStencilView(depth->depth.Get(),D3D11_CLEAR_DEPTH,1,0);
    D3D11_VIEWPORT area{0,0,float(w),float(h),0,1};
    ctx->RSSetViewports(1,&area);
    ctx->RSSetState(solid.Get());
}

void Renderer::shadowPass() {
    beginPass(shadowSize,shadowSize,nullptr,&shadow);
    ctx->IASetInputLayout(layout.Get());
    ctx->VSSetShader(shadowVS.Get(),nullptr,0);
    ctx->PSSetShader(nullptr,nullptr,0);
    scene.draw(ctx);
}

void Renderer::geometryPass() {
    beginPass(d.width,d.height,nullptr,&d.zBuffer);
    ID3D11RenderTargetView* outputs[] = {
        (packed?d.packedAlbedo:d.albedo).color.Get(),
        (packed?d.packedNormals:d.normals).color.Get(),d.properties.color.Get()
    };
    ctx->OMSetRenderTargets(packed?2:3,outputs,d.zBuffer.depth.Get());
    const float blank[4]{};
    for (int j=0;j<(packed?2:3);++j) ctx->ClearRenderTargetView(outputs[j],blank);
    ctx->IASetInputLayout(layout.Get());
    ctx->VSSetShader(islandVS.Get(),nullptr,0);
    ctx->PSSetShader(packed?packedPS.Get():islandPS.Get(),nullptr,0);
    scene.draw(ctx);
}

void Renderer::bindSurface() {
    ID3D11ShaderResourceView* inputs[] = {
        (packed?d.packedAlbedo:d.albedo).input.Get(),
        (packed?d.packedNormals:d.normals).input.Get(),
        packed?nullptr:d.properties.input.Get(),d.zBuffer.input.Get()
    };
    ctx->PSSetShaderResources(0,4,inputs);
    ctx->PSSetSamplers(0,1,nearest.GetAddressOf());
}

void Renderer::fullscreen(ID3D11PixelShader* ps) {
    ctx->IASetInputLayout(nullptr);
    ctx->VSSetShader(fullscreenVS.Get(),nullptr,0);
    ctx->PSSetShader(ps,nullptr,0);
    ctx->Draw(3,0);
}

void Renderer::occlusionPass(bool halfSize) {
    if (halfSize) beginPass((d.width+1)/2,(d.height+1)/2,&d.rawHalf,nullptr);
    else beginPass(d.width,d.height,&d.rawFull,nullptr);
    bindSurface();
    // 四点路径共用同一段采样代码，便于隔离去噪的贡献。
    auto ps=method==0 ? occlusionPS.Get() : method==3 ? densePS.Get() : sparsePS.Get();
    fullscreen(ps);
}

void Renderer::filterPass(Target& raw) {
    beginPass(d.width,d.height,&d.filtered,nullptr);
    bindSurface();
    ctx->PSSetShaderResources(5,1,raw.input.GetAddressOf());
    // 网络和滤波共用九次邻域读取，没有中间的 CPU 回读。
    fullscreen(method==2 ? neuralPS.Get() : filterPS.Get());
}

void Renderer::lightingPass(Target& output, Target& raw) {
    beginPass(d.width,d.height,&output,nullptr);
    bindSurface();
    ID3D11ShaderResourceView* inputs[] = {
        shadow.input.Get(),raw.input.Get(),d.filtered.input.Get(),d.rawFull.input.Get()
    };
    ctx->PSSetShaderResources(4,4,inputs);
    fullscreen(lightingPS.Get());
}

void Renderer::postPass(bool enable) {
    beginPass(d.width,d.height,&d.screen,nullptr);
    ctx->PSSetShaderResources(0,1,d.hdr.input.GetAddressOf());
    ctx->PSSetShaderResources(1,1,(enable?bloom[1]:d.hdr).input.GetAddressOf());
    ctx->PSSetSamplers(0,1,linear.GetAddressOf());
    fullscreen(postPS.Get());
}
