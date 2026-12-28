cbuffer Frame : register(b0)
{
    float2 resolution; float seconds; float yaw;
    float mode; float shadows; float useAO; float bloom;
    float exposure; float quality; float preset; float pad;
};

Texture2D<float4> hdr : register(t0);
Texture2D<float4> glow : register(t1);
SamplerState linearClamp : register(s0);

float3 bright(float2 uv)
{
    float3 c = hdr.SampleLevel(linearClamp,uv,0).rgb;
    float peak = max(c.r,max(c.g,c.b));
    return c*saturate((peak-.88)/max(peak,.001));
}

float4 PSBloom(float4 pixel : SV_Position) : SV_Target
{
    float2 uv = pixel.xy / max(ceil(resolution*.5),1);
    float3 sum=0;
    [loop] for(int i=0;i<72;i++)
    {
        float angle = i*2.39996323;
        float radius = (i+.5)/72;
        float2 dir = float2(cos(angle),sin(angle));
        float2 stepUV = dir*resolution.y/resolution;
        sum += bright(uv + stepUV*(radius*.011))*.7;
        sum += bright(uv + stepUV*(radius*.034))*.3;
    }
    return float4(sum/72,1);
}

float3 film(float3 x)
{
    return saturate(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14));
}

float4 PSFinal(float4 pixel : SV_Position) : SV_Target
{
    float2 uv = pixel.xy/resolution;
    float3 c = hdr.SampleLevel(linearClamp,uv,0).rgb;
    if (mode>0 && mode<4) return float4(c,1);
    if (mode==4) return float4(pow(saturate(c*exposure),1/2.2),1);
    if (bloom>.5) c += glow.SampleLevel(linearClamp,uv,0).rgb*.84;
    float2 v = uv*2-1;
    c *= 1-.115*dot(v,v);
    c = film(max(c*exposure,0));
    return float4(pow(c,1/2.2),1);
}

