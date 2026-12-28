#include "TemporalWeights.hlsli"
cbuffer History : register(b0) {
    row_major float4x4 invCurrent;
    row_major float4x4 oldVP;
    float2 inputSize, outputSize;
    float2 shift; float turn; uint valid;
    uint inspect; float3 padding;
}
Texture2D<float4> lowMap : register(t0);
Texture2D<float> depthMap : register(t1);
Texture2D<float4> surface : register(t2);
Texture2D<float4> past : register(t3);
SamplerState linearClamp : register(s0);
struct Pixel {float4 position:SV_POSITION;float2 uv:TEXCOORD0;};
Pixel ResolveVS(uint i:SV_VertexID) {
    Pixel v;
    v.uv=float2((i<<1)&2,i&2);
    v.position=float4(v.uv*float2(2,-2)+float2(-1,1),0,1);
    return v;
}
float4 ScalePS(Pixel v):SV_TARGET {return lowMap.SampleLevel(linearClamp,v.uv,0);}

struct Pair {
    float3 now,old,detail;
    float4 x,y;
    float2 motion;
    float distance,accept;
};
float lum(float3 c){return dot(c,float3(.2126,.7152,.0722));}
float3 tap(float2 uv){return lowMap.SampleLevel(linearClamp,uv,0).xyz;}
Pair prepare(float2 pixel) {
    float2 uv=(pixel+.5)/outputSize;
    Pair p;
    // 找到当前输出像素在抖动过的低分辨率画面上的位置。
    float2 grid=(pixel+.5)*(inputSize/outputSize)+shift;
    float2 sampleUV=grid/inputSize;
    int2 px=clamp(int2(floor(grid)),0,int2(inputSize)-1);
    float depth=depthMap.Load(int3(px,0));
    float2 center=(float2(px)+.5)/inputSize;
    float4 world=mul(float4(center*float2(2,-2)+float2(-1,1),depth,1),invCurrent);
    world.xyz/=max(world.w,1e-7);
    p.distance=.15*130/(130-depth*(130-.15));

    // 叶片绕轮轴旋转。用本帧和上一帧的时间差把当前点转回去。
    int kind=int(round(surface.Load(int3(px,0)).a*255));
    if(kind==1) {
        float s,c;
        sincos(turn,s,c);
        float2 q=world.xy-float2(0,4.6);
        world.xy=float2(c*q.x-s*q.y,s*q.x+c*q.y)+float2(0,4.6);
    }
    float4 clip=mul(float4(world.xyz,1),oldVP);
    float2 previous=clip.xy/max(clip.w,.00001)*float2(.5,-.5)+.5;
    // 统一在无抖动坐标中算速度。约定是上一帧位置减当前位置。
    p.motion=previous-(center-shift/inputSize);
    float2 oldUV=uv+p.motion;
    float4 saved=past.SampleLevel(linearClamp,oldUV,0);
    float dz=abs(saved.a-clip.w)/max(.02,.011*abs(clip.w));
    bool inside=all(oldUV>=0)&&all(oldUV<=1)&&clip.w>0;
    p.accept=(valid!=0 && inside && dz<1 && depth<1) ? 1 : 0;

    // 邻域范围限制历史颜色，防止高亮残留。额外的四个样本也用于估计局部细节。
    float2 r=.68/inputSize;
    float3 a=tap(sampleUV+r),b=tap(sampleUV-r);
    r.y=-r.y;
    float3 c=tap(sampleUV+r),d=tap(sampleUV-r);
    p.now=tap(sampleUV);
    float3 lo=min(min(a,b),min(c,d));
    float3 hi=max(max(a,b),max(c,d));
    p.old=clamp(saved.rgb,min(p.now,lo)-.035,max(p.now,hi)+.035);
    if(valid==0){p.old=p.now;dz=1;}
    p.detail=p.now-(a+b+c+d)*.25;
    float2 offset=abs(frac(grid)-.5);
    p.x=float4(offset.x+offset.y,lum(hi-lo),lum(abs(p.old-p.now)),lum(abs(p.detail)));
    p.y=float4(saturate(length(p.motion*outputSize)/12),saturate(dz),lum(p.now),kind==2?1:0);
    if(inspect==3 && valid) {
        // 故障演示故意在原坐标读历史，关闭深度保护和裁剪。
        p.old=past.SampleLevel(linearClamp,uv,0).rgb;
    }
    return p;
}
struct Resolved {float4 screen:SV_TARGET0; float4 next:SV_TARGET1;};
Resolved finish(Pair p,float2 params) {
    float history=p.accept*clamp(params.x,0,.92);
    float gain=clamp(params.y,-.2,.9);
    if(inspect==3 && valid){history=.94;gain=0;}
    float3 color=saturate(lerp(p.now,p.old,history)+gain*p.detail);
    Resolved o;
    o.next=float4(color,p.distance);
    o.screen=float4(color,1);
    if(inspect==1) {
        float2 v=p.motion*outputSize;
        o.screen=float4(saturate(.5+v/20),saturate(length(v)/12),1);
    }
    if(inspect==2)o.screen=float4(lerp(float3(.96,.29,.09),float3(.04,.16,.19),p.accept),1);
    if(inspect==4)o.screen=float4(history.xxx,1);
    return o;
}
Resolved TemporalPS(Pixel v){
    Pair p=prepare(floor(v.position.xy));
    // 当前正好落在采样中心时信任当前帧。间隙处借用更多历史。
    float weight=lerp(.16,.8,saturate(p.x.x*1.45));
    return finish(p,float2(weight,.12));
}
Resolved LearnedPS(Pixel v){
    Pair p=prepare(floor(v.position.xy));
    return finish(p,predict(p.x,p.y));
}

// 训练时隔七个像素取一点。奇数步长能同时覆盖 2×2 格的四个相位。
struct Record {float4 a:SV_TARGET0;float4 b:SV_TARGET1;float4 now:SV_TARGET2;float4 old:SV_TARGET3;float4 detail:SV_TARGET4;};
Record RecordPS(Pixel v){
    float2 ij=floor(v.position.xy)*7+3;
    Pair p=prepare(ij);
    Record o;
    o.a=p.x;o.b=p.y;
    o.now=float4(p.now,p.accept);
    o.old=float4(p.old,0);
    o.detail=float4(p.detail,0);
    return o;
}



