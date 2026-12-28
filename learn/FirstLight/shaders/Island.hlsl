#include "Frame.hlsli"

struct Vertex {
    float3 position : POSITION;
    float3 normal : NORMAL;
    float3 albedo : COLOR;
    float kind : TEXCOORD;
};
struct Surface {
    float4 position : SV_POSITION;
    float3 world : TEXCOORD0;
    float3 normal : TEXCOORD1;
    float3 albedo : COLOR;
    nointerpolation float kind : TEXCOORD2;
};

// 相机和太阳都必须看见同一时刻的叶片，否则影子会和叶片错位。
float2 spin(float2 xy) {
    float s, c;
    sincos(.45 - seconds*.52, s, c);
    return float2(c*xy.x-s*xy.y, s*xy.x+c*xy.y);
}
float3 animatedPosition(Vertex v) {
    float3 p = v.position;
    const float2 pivot = float2(0,4.6);
    if (v.kind == 1) p.xy = spin(p.xy-pivot) + pivot;
    return p;
}
float4 ShadowVS(Vertex v) : SV_POSITION {
    return mul(float4(animatedPosition(v),1),sunProjection);
}

Surface IslandVS(Vertex v) {
    Surface o;
    o.world = animatedPosition(v);
    o.position = mul(float4(o.world,1),viewProjection);
    o.normal = v.normal;
    if (v.kind == 1) o.normal.xy = spin(o.normal.xy);
    o.albedo = v.albedo;
    o.kind = v.kind;
    return o;
}

Texture2D<float> lightDepth : register(t0);
SamplerState nearestEdge : register(s0);

// 在光源眼里，离它更近的物体会挡住当前点。
float visibility(float3 p, float ndl) {
    float4 clip = mul(float4(p,1),sunProjection);
    float3 q = clip.xyz / clip.w;
    float2 uv = q.xy * float2(.5,-.5) + .5;
    if (any(uv < 0) || any(uv > 1) || q.z <= 0 || q.z >= 1) return 1;
    float receiver = q.z - shadowBias * (1 + 2*(1-ndl));
    float sum = 0;
    [unroll] for (int y=-1; y<=1; ++y)
    [unroll] for (int x=-1; x<=1; ++x) {
        float nearest = lightDepth.SampleLevel(nearestEdge,uv+float2(x,y)/2048,0);
        sum += receiver <= nearest ? 1 : 0;
    }
    return sum/9;
}

float4 SkyPS(ScreenPixel i) : SV_TARGET {
    float t = smoothstep(0,.64,i.uv.y);
    float3 sky = lerp(float3(.13,.43,.68),float3(1.12,.83,.56),t);
    return outputColor(sky);
}

float4 IslandPS(Surface i) : SV_TARGET {
    if (stage == 3) return float4(.47,.92,.86,1);
    if (stage == 4) return float4(i.albedo,1);

    float3 n = normalize(i.normal);
    float3 base = pow(saturate(i.albedo),2.2);
    float ndl = saturate(dot(n,toSun));
    float lit = stage >= 6 ? visibility(i.world,ndl) : 1;
    float3 ambient = lerp(float3(.19,.16,.15),float3(.41,.54,.69),n.y*.5+.5);
    float3 color = base * (ambient + float3(1.33,1.14,.88)*ndl*lit);

    if (i.kind == 2) {
        // 波纹只改变水面反光，避免网格和投影跟着晃动。
        float2 p = i.world.xz;
        float swell = sin(dot(p,float2(.9,1.3))+seconds*.8) + sin(p.x*1.9+p.y*.37);
        float chop = sin(p.x*5.3-p.y*3.1+seconds+swell) * sin(p.x*1.2+p.y*1.4);
        float wave = sin(dot(p,float2(2.4,5.7))+seconds*1.5+swell*1.2+chop*.4);
        float ripple = sin(dot(p,float2(1.1,-9.3))+seconds*2.1+wave-swell*.75+chop*.8);
        float3 view = normalize(eye-i.world);
        float edge = pow(1-saturate(view.y),4);
        color = lerp(color,float3(.42,.66,.77),edge*.55);
        float glint = smoothstep(1.53,2.1,wave+ripple+.32*chop);
        float fade = 1-smoothstep(18,38,length(eye-i.world));
        color += (.008 + .18*glint*fade)*lit;
    }
    if (i.kind == 3) color = base*1.85;
    if (i.kind == 4) color = lerp(color,float3(.21,.3,.5),.45);
    float fog = smoothstep(22,72,length(eye-i.world));
    color = lerp(color,float3(.47,.67,.72),fog*.72);
    // 让海面最远处与同一行的天空同色，隐去平面边界。
    float t = smoothstep(0,.64,i.position.y/sizePx.y);
    float3 sky = lerp(float3(.13,.43,.68),float3(1.12,.83,.56),t);
    color = lerp(color,sky,smoothstep(63,82,length(eye-i.world)));
    return outputColor(color);
}


