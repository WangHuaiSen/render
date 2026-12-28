#include "Frame.hlsli"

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

float3 normalAt(int2 px) {
    return normalize(normalMap.Load(int3(px,0)).xyz*2-1);
}
