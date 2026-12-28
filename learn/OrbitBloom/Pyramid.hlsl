// 与影片相同的明部阈值、曝光和最终合成，只替换 PSBloom。
#include "Post.hlsl"
Texture2D<float4> farLevel : register(t2);

float3 four(Texture2D<float4> image, float2 uv, float2 d)
{
    return .25 * (image.SampleLevel(linearClamp,uv + d,0).rgb
                + image.SampleLevel(linearClamp,uv - d,0).rgb
                + image.SampleLevel(linearClamp,uv + float2(-d.x,d.y),0).rgb
                + image.SampleLevel(linearClamp,uv + float2(d.x,-d.y),0).rgb);
}

// 先提取高亮，避免细发光线和暗背景被平均以后过不了阈值。
float4 PSExtract(float4 pixel : SV_Position) : SV_Target
{
    float2 uv = pixel.xy * 2 / resolution;
    float2 d = .35 / resolution;
    float3 hot = bright(uv + d) + bright(uv - d)
               + bright(uv + float2(-d.x,d.y)) + bright(uv + float2(d.x,-d.y));
    return float4(.25 * hot,1);
}

// 上一层占 t0。每次宽高减半，四次双线性读取覆盖 4 × 4 个源像素。
float4 PSDown(float4 pixel : SV_Position) : SV_Target
{
    uint w, h;
    hdr.GetDimensions(w,h);
    float2 unit = 1.0 / float2(w,h);
    return float4(four(hdr,pixel.xy * 2 * unit,unit),1);
}

// 半尺寸保留发光管边缘。较小的两层承担近场和远场扩散。
// 权重和为 1，避免同一片高亮在合并时被重复叠加。
float4 PSMerge(float4 pixel : SV_Position) : SV_Target
{
    float2 uv = pixel.xy * 2 / resolution;
    float3 core = hdr.SampleLevel(linearClamp,uv,0).rgb;
    float3 halo = four(glow,uv,.55 * 8 / resolution);
    float3 haze = four(farLevel,uv,16.0 / resolution);
    return float4(.09 * core + .64 * halo + .27 * haze,1);
}
