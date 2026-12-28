#include "Surface.hlsli"
#include "Weights.hlsli"

// 输入取“有多暗”，平坦的亮区会得到零。所有统计量共用 3×3 邻域。
struct Patch {
    float4 a : SV_TARGET0;
    float4 b : SV_TARGET1;
};
Patch gatherPatch(int2 px) {
    Patch f = (Patch)0;
    float z=depthMap.Load(int3(px,0));
    if(z>=1) return f;
    float distance=viewDistance(z);
    float3 n=normalAt(px);
    uint w,h;
    rawAO.GetDimensions(w,h);
    float2 low=float2(w,h);
    float2 center=(float2(px)+.5)*low/sizePx;
    float sum=0, mass=0, second=0, mean=0, peak=0, middle=0;
    float wide=0, total=0;
    [unroll] for(int y=-1;y<=1;++y)
    [unroll] for(int x=-1;x<=1;++x) {
        int2 q=clamp(int2(center)+int2(x,y),0,int2(w,h)-1);
        int2 guide=int2((float2(q)+.5)*sizePx/low);
        float dz=viewDistance(depthMap.Load(int3(guide,0)))-distance;
        float nd=saturate(dot(n,normalAt(guide)));
        float2 delta=float2(q)+.5-center;
        float weight=exp2(-dot(delta,delta)-abs(dz)*19)*pow(nd,12);
        float dark=1-rawAO.Load(int3(q,0));
        if(!x && !y)middle=dark;
        peak=max(peak,dark);
        mean+=dark;
        mass+=weight;
        sum+=weight*dark;
        second+=weight*dark*dark;
        // 放宽一次权重，给网络一个更平滑、也更容易越过轮廓的候选值。
        float broad=sqrt(weight);
        wide+=broad*dark;
        total+=broad;
    }
    if(mass<=.00001) return f;
    float base=sum/mass;
    f.a=float4(base,wide/total,mean/9,middle);
    f.b=float4(sqrt(max(0,second/mass-base*base)),peak,mass*.25,saturate(distance/30));
    return f;
}

float NeuralPS(ScreenPixel i) : SV_TARGET {
    Patch f=gatherPatch(int2(i.position.xy));
    if(f.b.y==0) return 1;
    float dark=f.a.x+residual(f.a,f.b);
    return 1-saturate(dark);
}

// 只在制作数据集时运行。每个 5×5 格子取中心，坐标要和高采样目标对齐。
Patch FeaturesPS(ScreenPixel i) {
    return gatherPatch(int2(i.position.xy)*5+2);
}
