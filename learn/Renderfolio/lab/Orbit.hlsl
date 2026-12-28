cbuffer Frame : register(b0)
{
    float2 resolution; float seconds; float yaw;
    float mode; float shadows; float useAO; float bloom;
    float exposure; float quality; float preset; float pad;
};

static const float PI = 3.14159265;
static const float3 center = float3(0, 1.62, 0);

float4 VSMain(uint id : SV_VertexID) : SV_Position
{
    float2 uv = float2((id << 1) & 2, id & 2);
    return float4(uv * float2(2,-2) + float2(-1,1), 0, 1);
}

float2 turn(float2 p, float a)
{
    float s, c; sincos(a, s, c);
    return float2(c*p.x - s*p.y, s*p.x + c*p.y);
}

float hash(float2 p)
{
    float3 q = frac(p.xyx * float3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return frac((q.x + q.y) * q.z);
}

float noise(float2 p)
{
    float2 i = floor(p), f = frac(p);
    f = f*f*(3-2*f);
    float a = lerp(hash(i),hash(i+float2(1,0)),f.x);
    float b = lerp(hash(i+float2(0,1)),hash(i+1),f.x);
    return lerp(a,b,f.y);
}

float fbm(float2 p)
{
    float f = 0, w = .5;
    [unroll] for (int i=0; i<5; i++)
    {
        f += noise(p)*w;
        p = turn(p,.67)*2.05 + 8.31;
        w *= .5;
    }
    return f;
}

float2 nearest(float2 a, float d, float id)
{
    return d < a.x ? float2(d,id) : a;
}

float tube(float2 q, float radius, float halfHeight)
{
    float2 d = abs(q.yx) - float2(halfHeight,radius);
    return length(max(d,0)) + min(max(d.x,d.y),0);
}

float ring(float3 p, float radius, float wire)
{
    return length(float2(length(p.xy)-radius,p.z))-wire;
}

// x 是安全步长的依据，y 标识最近表面。
float2 field(float3 p)
{
    float3 v = p - center;
    float2 m = float2(length(v)-.665,1);
    float radial = length(p.xz);
    float t = seconds*.27;
    if (radial < 2.5 && p.y < 3.9)
    {
        float3 a = v; a.xy = turn(a.xy,-.27);
        a.xz = turn(a.xz,.29+.13*sin(t));
        m = nearest(m,ring(a,1.217,.039),2);
        m = nearest(m,ring(a,1.143,.0095),3);
        float3 b = v; b.xy = turn(b.xy,.86 + .14*cos(t));
        b.yz = turn(b.yz,1.15+.12*sin(t));
        m = nearest(m,ring(b,1.385,.026),2);
        float3 c = v; c.xy = turn(c.xy,-.48-.12*sin(t));
        c.yz = turn(c.yz,1.37);
        m = nearest(m,ring(c,1.04,.014),2);
        b.xy = turn(b.xy,t-.23);
        m = nearest(m,length(b-float3(1.385,0,0))-.142,4);
        m = nearest(m,length(b+float3(1.385,0,0))-.093,3);
        a.xy = turn(a.xy,.54-t);
        m = nearest(m,length(a-float3(1.217,0,0))-.093,2);
        m = nearest(m,length(a+float3(1.217,0,0))-.17,5);
    }
    else m = nearest(m,max(radial-1.65,p.y-3.3),2);

    m = nearest(m,tube(float2(radial,p.y-.026),1.54,.075)-.016,5);
    m = nearest(m,tube(float2(radial,p.y-.132),1.35,.026)-.009,2);
    m = nearest(m,tube(float2(radial,p.y-.207),1.22,.058)-.018,5);
    m = nearest(m,length(float2(radial-.94,p.y-.28))-.013,3);
    float3 s = float3(abs(p.x),p.y,p.z);
    float2 q = abs(s.xz-float2(2.35,1.15))-float2(.17,.18);
    float h = max(max(q.x,q.y),abs(s.y-.74)-.78)-.022;
    m = nearest(m,h,5);
    m = nearest(m,max(h-.006,abs(s.y-1.34)-.017),2);
    m = nearest(m,max(length(s.xz-float2(2.35,.955))-.016,abs(s.y-.84)-.32),3);
    float3 farP = abs(s-float3(3.45,1.22,2.35))-float3(.21,1.25,.23);
    m = nearest(m,max(max(farP.x,farP.y),farP.z)-.025,5);
    return m;
}

float3 march(float3 ro, float3 rd, float limit, int count)
{
    float d=.008;
    int i=0;
    [loop] for (;i<count && d<limit;i++)
    {
        float2 hit = field(ro + rd*d);
        if (hit.x < .00024*d + .0001) return float3(d,hit.y,i+1);
        d += hit.x*.92;
    }
    return float3(limit,0,i);
}

float3 normalAt(float3 p)
{
    float2 e = float2(1,-1)*.001;
    float3 g = e.xyy*field(p+e.xyy).x + e.yyx*field(p+e.yyx).x;
    g += e.yxy*field(p+e.yxy).x + e.xxx*field(p+e.xxx).x;
    return normalize(g);
}

float visibility(float3 p, float3 lightDir)
{
    float tr=.014, v=1;
    int budget = quality>.5 ? 44 : 18;
    [loop] for(int i=0;i<budget && tr<9;i++)
    {
        float d = field(p + tr*lightDir).x;
        if (d < .001) return 0;
        v = min(v,12*d/tr);
        tr += clamp(d,.009,.45);
    }
    return saturate(v);
}

float cavity(float3 p, float3 n)
{
    float occ=0, w=1;
    [unroll] for(int i=1;i<=5;i++)
    {
        float r=.018*i*i;
        occ += max(0,r-field(p+n*r).x)*w;
        w *= .67;
    }
    return saturate(1-2.9*occ);
}
float3 palette(float3 dawn, float3 dusk, float3 night)
{
    return preset<.5 ? dawn : (preset<1.5 ? dusk : night);
}

float3 sunDirection()
{
    return normalize(float3(-.51,.145,1));
}

float3 atmosphere(float3 d)
{
    float3 low = palette(float3(1.3,.69,.32),float3(1.6,.26,.085),float3(.23,.29,.62));
    float3 high = palette(float3(.018,.145,.215),float3(.11,.025,.085),float3(.007,.008,.037));
    float up = smoothstep(-.06,.45,d.y);
    float3 color = lerp(low,high,pow(up,.55));
    float a = length(d-sunDirection());
    float3 solar = palette(float3(1,.63,.26),float3(1,.34,.08),float3(.56,.75,1));
    return color + solar*(.5*exp(-4*a)+1.5*exp(-16*a)+6*(1-smoothstep(.043,.046,a)));
}

float3 horizon(float3 d)
{
    float3 sky = atmosphere(d);
    float u = atan2(d.x,d.z);
    float clouds = fbm(float2(u*3.9,d.y*21)+12);
    sky *= .78 + .43*clouds;
    float2 grid = float2(u,d.y)*160;
    float sparkle = step(.983,hash(floor(grid)))*(1-smoothstep(.01,.16,length(frac(grid)-.5)));
    sky += sparkle*smoothstep(.09,.34,d.y)*1.6;
    [unroll] for(int i=0;i<3;i++)
    {
        float ridge = fbm(float2(u*(6+3*i),8.4*i+.7));
        float edge = .011 + (.27-.05*i)*pow(saturate(ridge),1.6)-.013*i;
        float3 hill = palette(float3(.04,.11,.135),float3(.115,.035,.06),float3(.021,.031,.095));
        sky = lerp(sky,lerp(hill,sky,.46-.135*i),1-smoothstep(edge-.001,edge+.001,d.y));
    }
    return sky;
}

float3 ggx(float3 base, float metal, float rough, float3 n, float3 v, float3 l)
{
    float3 h = normalize(l+v);
    float nv = max(.001,dot(n,v)), nl = saturate(dot(n,l));
    float nh = saturate(dot(n,h)), vh = saturate(dot(v,h));
    float a = rough*rough, a2 = a*a;
    float den = nh*nh*(a2-1)+1;
    float D = a2 / max(PI*den*den,.0000001);
    float k = (rough+1)*(rough+1)/8;
    float G = nv/(nv*(1-k)+k) * nl/(nl*(1-k)+k);
    float3 f0 = lerp(.04,base,metal);
    float3 F = f0+(1-f0)*pow(saturate(1-vh),5);
    float3 diffuse = (1-F)*(1-metal)*base/PI;
    return diffuse*nl + D*G*F/(4*nv);
}

float3 surface(float3 p, float3 n, float3 v, float id, float vis, float ao)
{
    float3 gold = float3(.91,.49,.16);
    float3 base = float3(.039,.069,.082);
    float metal=.35, rough=.36;
    float3 emission=0;
    if (id==1)
    {
        float3 q = (p-center)/.665;
        q.xz = turn(q.xz,.14*seconds);
        float2 uv = q.xy + float2(.5,-.3)*q.z;
        float flow = fbm(uv*2.35 + .7*fbm(uv*2.2));
        float veins = abs(sin(13*flow+3*uv.x));
        float3 gem = palette(float3(.025,.56,.49),float3(.73,.089,.028),float3(.25,.16,.85));
        base = lerp(gem*.048,gem,smoothstep(.18,.89,veins)*(.28+flow));
        float seam = 1-smoothstep(.018,.107,veins);
        base = lerp(base,gold,seam);
        emission = seam*gold*.43 + gem*.04;
        rough = .19 + .12*flow; metal=.24+.7*seam;
    }
    if (id==2) { base=gold; rough=.22; metal=.93; }
    if (id==3) emission=palette(float3(6.2,2.5,.48),float3(8,1.6,.32),float3(1.9,3.4,7));
    if (id==4) { base=float3(.86,.74,.55); metal=.1; rough=.31; }
    if (id==5) base *= .64 + .75*noise(float2(length(p.xz)*12,p.y*24));
    float3 key = normalize(float3(-.69,.73,-.36));
    float3 direct = ggx(base,metal,rough,n,v,key)*float3(4.8,3.85,2.85)*vis;
    float3 rim = ggx(base,metal,rough,n,v,sunDirection())*float3(4.8,2.8,1.5);
    float3 r = reflect(-v,n);
    float3 spec = lerp(.04,base,metal);
    spec += (1-spec)*pow(1-saturate(dot(n,v)),5);
    float strip = pow(saturate(dot(r,normalize(float3(.92,.27,-.5)))),24);
    float3 fill = atmosphere(r)*(.25+.5*saturate(r.y+.45)) + strip*float3(1.3,2.2,2.8);
    float3 ambient = base*float3(.13,.24,.29)*saturate(n.y*.5+.6) + spec*fill;
    return direct + rim + ambient*ao + emission;
}

float3 water(float3 p, float3 rd, float visibilityAtWater)
{
    float2 coord = p.xz*float2(4,24);
    float rip = noise(coord + seconds*.38)-.5;
    float3 n = normalize(float3(.017*rip,1,.057*rip));
    float3 r = reflect(rd,n);
    float3 color = horizon(r);
    float3 hit = march(p+.006*n,r,13,quality>.5 ? 56 : 24);
    if (hit.y>0)
    {
        float3 q=p+.006*n+r*hit.x;
        color = surface(q,normalAt(q),-r,hit.y,1,1);
    }
    float fresnel = .13+.78*pow(1-saturate(-rd.y),4);
    return color*fresnel*(.54+.46*visibilityAtWater) + float3(.008,.034,.047);
}

float4 PSMain(float4 pixel : SV_Position) : SV_Target
{
    float2 uv = (pixel.xy*2-resolution)/resolution.y;
    float3 ro = float3(6.6*sin(yaw),1.87 + pad*.56,-6.6*cos(yaw));
    float3 f = normalize(float3(0,1.49,0)-ro);
    float3 right = normalize(cross(float3(0,1,0),f));
    float3 rd = normalize((1.96 + pad*1.04)*f + uv.x*right - uv.y*cross(f,right));
    float ground = rd.y<-.0001 ? -ro.y/rd.y : 10000;
    int count = quality>.5 ? 104 : 54;
    float3 hit = march(ro,rd,min(ground,14),count);
    if (mode==3)
    {
        float cost=hit.z/count;
        return float4(saturate(float3(2.7*cost-1,1.7-abs(3.6*cost-1.65),1.2-2*cost)),1);
    }
    bool land = hit.y>0;
    if (!land && ground>40) return float4(mode==0||mode==4 ? horizon(rd) : float3(.025,.035,.05),1);
    float3 p = ro+rd*(land ? hit.x : ground);
    float3 n = land ? normalAt(p) : float3(0,1,0);
    if (mode==1) return float4(n*.5+.5,1);
    float vis = shadows>.5 ? visibility(p+n*.005,normalize(float3(-.69,.73,-.36))) : 1;
    if (mode==2) return float4(vis.xxx,1);
    float ao = land && useAO>.5 ? cavity(p,n) : 1;
    float3 c;
    [branch] if(land) c=surface(p,n,-rd,hit.y,vis,ao);
    else c=water(p,rd,vis);
    float fog = smoothstep(7,36,length(p-ro));
    return float4(lerp(c,horizon(rd),fog),1);
}
