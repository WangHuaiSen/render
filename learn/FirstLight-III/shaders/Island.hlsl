#include "Frame.hlsli"
#include "Oct.hlsli"

struct Vertex {
    float3 position : POSITION;
    float3 normal : NORMAL;
    float3 albedo : COLOR;
    float kind : TEXCOORD;
};
struct Surface {
    float4 position : SV_POSITION;
    float3 normal : NORMAL;
    float3 albedo : COLOR;
    nointerpolation float kind : TEXCOORD;
};

float2 spin(float2 xy) {
    float s, c;
    sincos(.45-seconds*.52,s,c);
    return float2(c*xy.x-s*xy.y,s*xy.x+c*xy.y);
}
float3 animatedPosition(Vertex v) {
    float3 p = v.position;
    const float2 pivot = float2(0,4.6);
    if (v.kind == 1) p.xy = spin(p.xy-pivot)+pivot;
    return p;
}
float4 ShadowVS(Vertex v) : SV_POSITION {
    return mul(float4(animatedPosition(v),1),sunProjection);
}

Surface IslandVS(Vertex v) {
    Surface o;
    o.position = mul(float4(animatedPosition(v),1),viewProjection);
    o.normal = v.normal;
    if (v.kind == 1) o.normal.xy = spin(o.normal.xy);
    o.albedo = v.albedo;
    o.kind = v.kind;
    return o;
}

float2 surfaceProperties(float kind) {
    float2 mr = float2(0,.73);
    if (kind == 2) mr.y = .26;
    if (kind == 5) mr = float2(.96,.20);
    if (kind == 6) mr = float2(.85,.44);
    if (kind == 7) mr.y = .65;
    if (kind == 8) mr.y = .86;
    if (kind == 9) mr.y = .18;
    if (kind == 5 || kind == 6) {
        if (metalOverride >= 0) mr.x = metalOverride;
        if (roughOverride >= 0) mr.y = roughOverride;
    }
    return mr;
}

// 一次光栅化写三张纹理。深度测试留下的那一面，也决定了三张图里的值。
struct GBuffer {
    float4 albedo : SV_TARGET0;
    float4 normal : SV_TARGET1;
    float4 material : SV_TARGET2;
};
GBuffer IslandPS(Surface i) {
    GBuffer g;
    g.albedo = float4(i.albedo,1);
    g.normal = float4(normalize(i.normal)*.5+.5,1);
    g.material = float4(surfaceProperties(i.kind),i.kind == 3 ? 1 : 0,i.kind/255);
    return g;
}

// 颜色的 alpha 原本恒为 1，现在存材质编号。八面体法线只占两个通道。
struct PackedGBuffer {
    float4 baseKind : SV_TARGET0;
    float4 octMR : SV_TARGET1;
};
PackedGBuffer IslandPackedPS(Surface i) {
    PackedGBuffer g;
    g.baseKind = float4(i.albedo,i.kind/255);
    g.octMR = float4(encodeOct(i.normal),surfaceProperties(i.kind));
    return g;
}
