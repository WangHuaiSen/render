#include "Frame.hlsli"
#include "Oct.hlsli"

Texture2D<float4> baseMap : register(t0);
Texture2D<float4> normalMap : register(t1);
Texture2D<float4> materialMap : register(t2);
Texture2D<float> depthMap : register(t3);
Texture2D<float> lightDepth : register(t4);
Texture2D<float> rawAO : register(t5);
Texture2D<float> smoothAO : register(t6);
Texture2D<float> referenceAO : register(t7);
SamplerState nearestEdge : register(s0);

float3 worldAt(int2 px, float depth) {
    float2 uv = (px+.5)/sizePx;
    float4 p = mul(float4(uv*float2(2,-2)+float2(-1,1),depth,1),inverseVP);
    return p.xyz/p.w;
}

// 深度缓冲存的是投影后的值，不能把两次采样直接相减当成米数。
float viewDistance(float depth) {
    return (.15*130)/(130-depth*(130-.15));
}

float3 readNormal(float4 texel) {
    // 故障开关故意把金属度当作法线 Z，让排错过程可复现。
    if (packedMode != 0 && faultMode == 0) return decodeOct(texel.xy);
    return normalize(texel.xyz*2-1);
}
float3 normalAt(int2 px) {
    return readNormal(normalMap.Load(int3(px,0)));
}

bool isEmissive(int2 px) {
    bool lamp = false;
    [branch] if (packedMode != 0)
        lamp = round(baseMap.Load(int3(px,0)).a*255) == 3;
    else
        lamp = materialMap.Load(int3(px,0)).b > .5;
    return lamp;
}
