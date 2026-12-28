#include "Surface.hlsli"

static const float PI = 3.14159265;
static const float4 lamps[8] = {
    float4(.78,2.02,1.29,2.35),float4(0,3.32,1.18,1.80),
    float4(1.32,2.08,.04,1.85),float4(-1.15,2.08,.78,1.85),
    float4(-2.91,1.96,2.01,2.65),float4(3.87,1.98,.99,2.70),
    float4(1.39,1.38,4.98,2.90),float4(2.26,1.78,3.36,2.30)
};
static const float3 colors[8] = {
    float3(1,.41,.105),float3(1,.52,.17),float3(1,.41,.13),float3(1,.47,.12),
    float3(1,.36,.085),float3(.12,.60,1),float3(.12,.60,1),float3(1,.46,.115)
};

float3 sky(float t) {
    float3 zenith = lerp(float3(.005,.013,.052),float3(.13,.43,.68),day*day);
    float3 horizon = lerp(float3(.32,.102,.105),float3(1.12,.83,.56),day);
    return lerp(zenith,horizon,smoothstep(.04,.55,t));
}
float visibility(float3 p, float ndl) {
    float4 clip = mul(float4(p,1),sunProjection);
    float3 q = clip.xyz/clip.w;
    float2 uv = q.xy*float2(.5,-.5)+.5;
    if (any(uv<0) || any(uv>1) || q.z<=0 || q.z>=1) return 1;
    float receiver = q.z-shadowBias*(1+2*(1-ndl));
    uint w,h;
    lightDepth.GetDimensions(w,h);
    float sum = 0;
    [unroll] for (int y=-1;y<=1;++y)
    [unroll] for (int x=-1;x<=1;++x) {
        float z = lightDepth.SampleLevel(nearestEdge,uv+float2(x,y)/float2(w,h),0);
        sum += receiver <= z ? 1 : 0;
    }
    return sum/9;
}

float3 fresnel(float3 f0,float cosine) {
    return f0+(1-f0)*pow(1-saturate(cosine),5);
}
float masking(float nd,float k) {
    return nd/(nd*(1-k)+k);
}

struct Material {
    float3 base;
    float metal, rough;
    float3 f0;
};

// 直接光用 Cook–Torrance。D 决定亮斑宽度，G 描述微表面的相互遮挡，F 决定反射比例。
float3 direct(Material m,float3 n,float3 v,float3 l,float pbr) {
    float nl = saturate(dot(n,l));
    if (nl<=0) return 0;
    float3 diffuse = m.base*nl;
    if (pbr<=0) return diffuse;
    float3 h = normalize(v+l);
    float nv = max(saturate(dot(n,v)),.001);
    float nh = saturate(dot(n,h));
    float a = m.rough*m.rough;
    float denom = nh*nh*(a*a-1)+1;
    float D = a*a/max(PI*denom*denom,1e-8);
    float k = (m.rough+1)*(m.rough+1)/8;
    float G = masking(nv,k)*masking(nl,k);
    float3 F = fresnel(m.f0,dot(v,h));
    float3 specular = D*G*F/(4*nv*nl+.0001);
    float3 lambert = (1-F)*(1-m.metal)*m.base/PI;
    // 灯光按单位白色漫反射面标定，两条路径的入射亮度保持一致。
    return lerp(diffuse,(lambert+specular)*(PI*nl),pbr);
}

// 用天空、地面和地平线近似远处的反射。它看不见周围的树和栏杆。
float3 environment(float3 r,float rough) {
    float blur = .012+.6*rough*rough;
    float3 ground = float3(.014,.023,.043);
    float3 dome = lerp(float3(.048,.15,.42),float3(.26,.61,.97),day);
    float3 c = lerp(ground,dome,smoothstep(-blur,blur,r.y));
    c += float3(1.55,.83,.4)*exp2(-abs(r.y-.085)*7/(.32+blur*4))*(1-.82*rough);
    float spot = saturate(dot(r,normalize(float3(-.55,.44,.72))));
    c += float3(2.3,2.1,1.9)*pow(spot,12/(.12+blur))*(1-rough);
    return lerp(c,float3(.1,.135,.18),rough*rough);
}

float3 shade(float3 p,float3 n,Material m,int kind,float occlusion,float lampPower,float pbr) {
    float3 v = normalize(eye-p);
    float wave = 0, ripple = 0;
    if (kind == 2) {
        float2 uv = p.xz;
        float swell = sin(dot(uv,float2(.9,1.3))+seconds*.8)+sin(uv.x*1.9+uv.y*.37);
        float chop = sin(uv.x*5.3-uv.y*3.1+seconds+swell)*sin(uv.x*1.2+uv.y*1.4);
        wave = sin(dot(uv,float2(2.4,5.7))+seconds*1.5+swell*1.2+chop*.4);
        ripple = sin(dot(uv,float2(1.1,-9.3))+seconds*2.1+wave-swell*.75+chop*.8);
        float amplitude = 1-.92*smoothstep(8,31,length(eye-p));
        n = normalize(n+amplitude*float3(wave*.037,0,ripple*.052));
    }
    float3 ambient = lerp(float3(.19,.16,.15),float3(.41,.54,.69),n.y*.5+.5);
    ambient *= lerp(float3(.090,.18,.37),float3(1,1,1),day*day);
    if (kind==1) ambient += float3(.14,.14,.18)*(1-day);
    float3 indirect = ambient*m.base;
    if (pbr>0) {
        float3 F = fresnel(m.f0,dot(v,n));
        float3 reflected = environment(reflect(-v,n),m.rough)*F*(1-.65*m.rough);
        if (kind==2) reflected *= lerp(.36,.07,smoothstep(10,38,length(eye-p)));
        indirect = lerp(indirect,indirect*(1-F)*(1-m.metal)+reflected,pbr);
    }
    // AO 估算的是环境光从哪些方向进不来，不能把窗灯和太阳也一起压暗。
    float3 color = indirect*occlusion;
    float3 sun = lerp(float3(.13,.16,.31),float3(1.33,1.14,.88),day*day);
    float lit = visibility(p,saturate(dot(n,toSun)));
    color += sun*lit*direct(m,n,v,toSun,pbr);

    [loop] for (int j=0;j<8;++j) {
        float3 delta = lamps[j].xyz-p;
        float d2 = dot(delta,delta);
        float radius = lamps[j].w;
        // 球外衰减本来就是零。开启剔除时少算一次 BRDF。
        [branch] if ((cullLights && d2>=radius*radius) || lampPower<=0) continue;
        float fade = saturate(1-d2/(radius*radius));
        float power = 2.7*lampPower*fade*fade/(d2+.13);
        color += colors[j]*power*direct(m,n,v,delta*rsqrt(max(d2,1e-6)),pbr);
    }
    if (kind == 2) {
        float edge = pow(1-saturate(v.y),4);
        color += float3(.016,.058,.14)*edge;
        color += (.008+.12*smoothstep(1.54,2.1,wave+ripple))*lit*(.13+day*.87)
                 *(1-smoothstep(18,38,length(eye-p)));
    }
    if (kind == 3) color = m.base*(.32+lampPower*4.9);
    float3 mist = lerp(float3(.055,.103,.20),float3(.47,.67,.72),day*day);
    if (kind == 4) color = lerp(color,mist,.25);
    return lerp(color,mist,.8*smoothstep(22,72,length(eye-p)));
}

float4 LightingPS(ScreenPixel i) : SV_TARGET {
    int2 px = int2(i.position.xy);
    float z = depthMap.Load(int3(px,0));
    bool before = (viewMode == 7 && i.uv.x<.5) || viewMode == 8;
    uint mode = (viewMode==0 || viewMode>=7) && stage==8 ? (before ? 2 : 1) : viewMode;
    if (mode==5) return rawAO.SampleLevel(nearestEdge,i.uv,0).xxxx;
    if (mode==6) return smoothAO.Load(int3(px,0)).xxxx;
    if (z>=1) return mode>=1 && mode<=4 ? float4(.018,.04,.073,1) : float4(sky(i.uv.y),1);
    float3 base = baseMap.Load(int3(px,0)).rgb;
    float3 n = normalAt(px);
    float4 prop = materialMap.Load(int3(px,0));
    if (mode==1) return float4(base,1);
    if (mode==2) return float4(n*.5+.5,1);
    if (mode==3) return float4((1-saturate(viewDistance(z)/28)).xxx,1);
    if (mode==4) return float4(prop.rgb,1);

    float3 p = worldAt(px,z);
    Material m;
    m.base = pow(saturate(base),2.2);
    m.metal = prop.r;
    m.rough = max(.04,prop.g);
    m.f0 = lerp(float3(.04,.04,.04),m.base,m.metal);
    int kind = int(round(prop.a*255));
    float occ = 1;
    if (stage==11 && !before) occ = rawAO.Load(int3(px,0));
    if (stage==12) occ = before ? referenceAO.Load(int3(px,0)) : smoothAO.Load(int3(px,0));
    occ = saturate(1-(1-occ)*aoPower);
    float lampsOn = stage==9 && before ? 0 : lightPower;
    float pbr = stage<10 || (stage==10 && before) ? 0 : materialPower;
    float3 c = shade(p,n,m,kind,occ,lampsOn,pbr);
    c = lerp(c,sky(i.uv.y),smoothstep(63,82,length(eye-p)));
    return float4(c,1);
}


