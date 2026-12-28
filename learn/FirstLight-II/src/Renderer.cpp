#include "Renderer.h"

constexpr UINT shadowSize = 2048;

Renderer::Renderer(Device& device, const fs::path& root)
    : d(device), ctx(device.ctx.Get()), scene(d,root/"assets/island.bin") {
    loadShaders(root/"shaders");
    createStates();
    shadow = d.makeTarget(shadowSize,shadowSize,DXGI_FORMAT_R32_TYPELESS,true,true);
}

void Renderer::render(const Settings& s, const GpuMarks* marks) {
    Frame f = makeFrame(s,float(d.width),float(d.height));
    ctx->UpdateSubresource(constants.Get(),0,nullptr,&f,0,0);
    ctx->VSSetConstantBuffers(0,1,constants.GetAddressOf());
    ctx->PSSetConstantBuffers(0,1,constants.GetAddressOf());
    ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);

    // 调试图直接送到屏幕，否则色调映射会改掉法线和材质数值。
    bool debug = s.stage==8 || (s.view>=1 && s.view<=6);
    if (!debug) shadowPass();
    geometryPass();
    if (marks) ctx->End(marks->beforeAO);

    bool halfSize = s.stage==12 && !s.fullAO;
    Target& raw = halfSize ? d.rawHalf : d.rawFull;
    bool needAO = s.view==5 || s.view==6 || (!debug && s.stage>=11);
    if (needAO) {
        occlusionPass(halfSize);
        if (s.view==6 || (!debug && s.stage==12)) filterPass(raw);
        // 对照视图需要同时看两种结果，普通帧只执行一次 AO。
        if (halfSize && (s.view==7 || s.view==8)) occlusionPass(false);
    }
    if (marks) ctx->End(marks->beforeLighting);
    lightingPass(debug ? d.screen : d.hdr,raw);
    if (marks) ctx->End(marks->afterLighting);
    if (!debug) postPass();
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
        d.albedo.color.Get(),d.normals.color.Get(),d.properties.color.Get()
    };
    ctx->OMSetRenderTargets(3,outputs,d.zBuffer.depth.Get());
    const float blank[4]{};
    for (auto target : outputs) ctx->ClearRenderTargetView(target,blank);
    ctx->IASetInputLayout(layout.Get());
    ctx->VSSetShader(islandVS.Get(),nullptr,0);
    ctx->PSSetShader(islandPS.Get(),nullptr,0);
    scene.draw(ctx);
}

void Renderer::bindSurface() {
    ID3D11ShaderResourceView* inputs[] = {
        d.albedo.input.Get(),d.normals.input.Get(),d.properties.input.Get(),d.zBuffer.input.Get()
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
    fullscreen(occlusionPS.Get());
}

void Renderer::filterPass(Target& raw) {
    beginPass(d.width,d.height,&d.filtered,nullptr);
    bindSurface();
    ctx->PSSetShaderResources(5,1,raw.input.GetAddressOf());
    fullscreen(filterPS.Get());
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

void Renderer::postPass() {
    beginPass(d.width,d.height,&d.screen,nullptr);
    ctx->PSSetShaderResources(0,1,d.hdr.input.GetAddressOf());
    ctx->PSSetSamplers(0,1,linear.GetAddressOf());
    fullscreen(postPS.Get());
}
