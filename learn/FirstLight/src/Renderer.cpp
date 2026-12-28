#include "Renderer.h"

constexpr UINT shadowSize = 2048;

Renderer::Renderer(Device& device, const fs::path& root)
    : d(device), ctx(device.ctx.Get()), scene(d,root/"assets/island.bin") {
    loadShaders(root/"shaders");
    createStates();
    shadow = d.makeTarget(shadowSize,shadowSize,DXGI_FORMAT_R32_TYPELESS,true,true);
}

void Renderer::render(const Settings& s) {
    Frame f = makeFrame(s,float(d.width),float(d.height));
    ctx->UpdateSubresource(constants.Get(),0,nullptr,&f,0,0);
    ctx->VSSetConstantBuffers(0,1,constants.GetAddressOf());
    ctx->PSSetConstantBuffers(0,1,constants.GetAddressOf());
    ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);

    if (s.stage <= 2) {
        beginPass(d.width,d.height,d.screen.color.Get(),nullptr);
        const float sea[] = {.058f,.235f,.275f,1};
        ctx->ClearRenderTargetView(d.screen.color.Get(),sea);
        if (s.stage == 2) fullscreen(triangleVS.Get(),trianglePS.Get());
        return;
    }

    // 顺序由数据决定。先画光源深度，再用它画场景，最后处理场景的颜色。
    // 太阳和场景网格固定，只有叶片随时间移动。单独转动相机不会改变光源视角。
    if (s.stage >= 6 && (!s.reuseShadow || !shadowValid || s.seconds != lastShadowTime)) {
        shadowPass();
        shadowValid = true;
        lastShadowTime = s.seconds;
        ++shadowDraws;
    }
    scenePass(s);
    if (s.stage == 7) postPass();
}

void Renderer::beginPass(UINT w, UINT h, ID3D11RenderTargetView* color, ID3D11DepthStencilView* z) {
    // 同一张纹理不能同时读写。先解除上一轮的输入，再绑定新输出。
    ID3D11ShaderResourceView* none = nullptr;
    ctx->PSSetShaderResources(0,1,&none);
    ctx->OMSetRenderTargets(1,&color,z);
    if (z) ctx->ClearDepthStencilView(z,D3D11_CLEAR_DEPTH,1,0);
    D3D11_VIEWPORT area{0,0,float(w),float(h),0,1};
    ctx->RSSetViewports(1,&area);
    ctx->RSSetState(solid.Get());
}

void Renderer::fullscreen(ID3D11VertexShader* vs, ID3D11PixelShader* ps) {
    ctx->IASetInputLayout(nullptr);
    ctx->VSSetShader(vs,nullptr,0);
    ctx->PSSetShader(ps,nullptr,0);
    ctx->Draw(3,0);
}

void Renderer::shadowPass() {
    beginPass(shadowSize,shadowSize,nullptr,shadow.depth.Get());
    ctx->IASetInputLayout(layout.Get());
    ctx->VSSetShader(shadowVS.Get(),nullptr,0);
    ctx->PSSetShader(nullptr,nullptr,0);
    scene.draw(ctx);
}

void Renderer::scenePass(const Settings& s) {
    auto color = s.stage == 7 ? d.hdr.color.Get() : d.screen.color.Get();
    beginPass(d.width,d.height,color,nullptr);
    if (s.stage == 3) {
        const float ink[] = {.038f,.078f,.12f,1};
        ctx->ClearRenderTargetView(color,ink);
        ctx->RSSetState(wire.Get());
    } else {
        // 天空铺在最底层，先画它，避免它的深度挡住风车。
        fullscreen(fullscreenVS.Get(),skyPS.Get());
    }

    if (s.depth) {
        auto z = d.zBuffer.depth.Get();
        ctx->OMSetRenderTargets(1,&color,z);
        ctx->ClearDepthStencilView(z,D3D11_CLEAR_DEPTH,1,0);
    }
    if (s.stage >= 6) {
        ctx->PSSetShaderResources(0,1,shadow.input.GetAddressOf());
        ctx->PSSetSamplers(0,1,nearest.GetAddressOf());
    }
    ctx->IASetInputLayout(layout.Get());
    ctx->VSSetShader(islandVS.Get(),nullptr,0);
    ctx->PSSetShader(islandPS.Get(),nullptr,0);
    scene.draw(ctx);
}

void Renderer::postPass() {
    beginPass(d.width,d.height,d.screen.color.Get(),nullptr);
    ctx->PSSetShaderResources(0,1,d.hdr.input.GetAddressOf());
    ctx->PSSetSamplers(0,1,linear.GetAddressOf());
    fullscreen(fullscreenVS.Get(),postPS.Get());
}

