#include "Surface.hlsli"

float hashPixel(int2 px) {
    return frac(52.982 * frac(dot(float2(px),float2(.06711056,.00583715))));
}

float integrate(ScreenPixel i, int taps) {
    // 全分辨率和半分辨率共用同一个算法，只改变输出纹理和视口尺寸。
    int2 px = int2(i.uv*sizePx);
    float z = depthMap.Load(int3(px,0));
    if (z >= 1 || isEmissive(px)) return 1;
    float3 p = worldAt(px,z);
    float3 n = normalAt(px);
    const float radius = .68;
    float pixels = radius*focalLength/viewDistance(z);
    float turn = 6.2831853*hashPixel(px);
    float sum = 0;
    [unroll] for (int k = 0; k < taps; ++k) {
        float s,c;
        sincos(turn+k*2.39996323,s,c);
        float r = (k+.5)/taps;
        int2 q = px+int2(round(float2(c,s)*pixels*r));
        if (any(q<0) || any(q>=int2(sizePx))) continue;
        float qz = depthMap.Load(int3(q,0));
        if (qz >= 1) continue;
        float3 delta = worldAt(q,qz)-p;
        float d2 = max(dot(delta,delta),1e-6);
        // 同一面上的点几乎沿切线分布。只累计凸出切平面的近邻。
        float facing = saturate(dot(n,delta)*rsqrt(d2)-.065);
        sum += facing*saturate(1-d2/(radius*radius));
    }
    return saturate(1-3.8*sum/taps);
}

float SparsePS(ScreenPixel i) : SV_TARGET { return integrate(i,4); }
float OcclusionPS(ScreenPixel i) : SV_TARGET { return integrate(i,16); }
float DensePS(ScreenPixel i) : SV_TARGET { return integrate(i,64); }

float FilterPS(ScreenPixel i) : SV_TARGET {
    int2 px = int2(i.position.xy);
    float z = depthMap.Load(int3(px,0));
    if (z >= 1) return 1;
    float3 n = normalAt(px);
    float distance = viewDistance(z);
    uint w,h;
    rawAO.GetDimensions(w,h);
    float2 lowSize = float2(w,h);
    float2 center = i.uv*lowSize;
    float sum = 0, weight = 0;
    [unroll] for (int y=-1; y<=1; ++y)
    [unroll] for (int x=-1; x<=1; ++x) {
        int2 q = clamp(int2(center)+int2(x,y),int2(0,0),int2(w,h)-1);
        // 低分辨率的每个 AO 值都对应一个几何采样点，用它的深度和法线检查边界。
        int2 guide = int2((float2(q)+.5)*sizePx/lowSize);
        float dz = viewDistance(depthMap.Load(int3(guide,0)))-distance;
        float nd = saturate(dot(n,normalAt(guide)));
        float2 delta = float2(q)+.5-center;
        float wgt = exp2(-dot(delta,delta)-abs(dz)*19)*pow(nd,12);
        sum += wgt*rawAO.Load(int3(q,0));
        weight += wgt;
    }
    // 细栏杆可能在低分辨率下正好漏采。找不到同一面时，保留原来的亮度。
    return weight > .00001 ? sum/weight : 1;
}

