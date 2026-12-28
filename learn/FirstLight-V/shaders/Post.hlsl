#include "Frame.hlsli"

Texture2D<float4> hdr : register(t0);
Texture2D<float4> glow : register(t1);
SamplerState linearEdge : register(s0);

float3 film(float3 x) {
    // 将强光里的层次保留下来，避免大块颜色直接变白。
    return saturate((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14));
}

float4 PostPS(ScreenPixel i) : SV_TARGET {
    float3 color = hdr.SampleLevel(linearEdge,i.uv,0).rgb;
    float3 aura = glow.SampleLevel(linearEdge,i.uv,0).rgb;
    color = viewMode == 9 ? aura : color + aura*bloomStrength;
    float2 offset = i.uv*2-1;
    color *= (1-.13*dot(offset,offset));
    color *= float3(1.06,1.0,.94)*exposure;
    return float4(encodeRGB(film(max(color,0))),1);
}

