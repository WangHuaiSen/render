#pragma once
#include <DirectXMath.h>
#include <cstdint>

struct Settings {
    uint32_t stage = 7;
    float seconds = 0, yaw = 28, exposure = 1, shadowBias = 0.00065f;
    bool depth = true, paused = false, reuseShadow = true;
};

struct Frame {
    DirectX::XMFLOAT4X4 viewProjection, sunProjection;
    DirectX::XMFLOAT3 eye;
    float seconds;
    DirectX::XMFLOAT3 toSun;
    float exposure;
    DirectX::XMFLOAT2 sizePx;
    uint32_t stage;
    float shadowBias;
};
static_assert(sizeof(Frame) == 176);

inline Frame makeFrame(const Settings& s, float width, float height) {
    using namespace DirectX;
    Frame f{};
    float yaw = XMConvertToRadians(s.yaw);
    float pitch = XMConvertToRadians(12);
    auto target = XMVectorSet(0, 2.63f, 0, 1);
    auto up = XMVectorSet(0, 1, 0, 0);
    auto orbit = XMVectorSet(sinf(yaw)*cosf(pitch), sinf(pitch), cosf(yaw)*cosf(pitch), 0);
    auto eye = target + 17.8f * orbit;
    auto view = XMMatrixLookAtRH(eye, target, up);
    auto lens = XMMatrixPerspectiveFovRH(XMConvertToRadians(37), width/height, .15f, 130);
    XMStoreFloat4x4(&f.viewProjection, view*lens);
    XMStoreFloat3(&f.eye, eye);

    // 太阳光近似平行。正交投影下，远处的物体不会缩小。
    auto sun = XMVector3Normalize(XMVectorSet(-5,8,4,0));
    auto lightView = XMMatrixLookAtRH(target+20*sun, target, up);
    auto lightLens = XMMatrixOrthographicRH(18,18,.1f,55);
    XMStoreFloat4x4(&f.sunProjection, lightView*lightLens);
    XMStoreFloat3(&f.toSun,sun);
    f.seconds = s.seconds;
    f.sizePx = {width, height};
    f.stage = s.stage;
    f.exposure = s.exposure;
    f.shadowBias = s.shadowBias;
    return f;
}


