cbuffer Frame : register(b0) {
    float2 resolution; float seconds; float yaw;
    float mode; float shadows; float useAO; float bloom;
    float exposure; float quality; float preset; float pad;
};
float4 VSMain(uint id : SV_VertexID) : SV_Position {
    float2 uv = float2((id << 1) & 2, id & 2);
    return float4(uv * float2(2,-2) + float2(-1,1), 0, 1);
}

// Cape of Glass
float hash(float2 p) {
    float3 h=frac(p.xyx*float3(.1031,.11369,.13787));
    h += dot(h,h.yzx+19.19);
    return frac((h.x+h.y)*h.z);
}
float noise(float2 p) {
    float2 i=floor(p), a=frac(p);
    a=a*a*(3-2*a);
    return lerp(lerp(hash(i),hash(i+float2(1,0)),a.x),
                lerp(hash(i+float2(0,1)),hash(i+1),a.x),a.y);
}
float fb(float2 p) {
    float s=0,w=.5;
    [unroll] for (int j=0;j<5;j++) {
        s+=w*noise(p);
        p=mul(float2x2(1.64,1.23,-1.23,1.64),p)+21.4;
        w*=.5;
    }
    return s;
}
float3 palette(float3 day,float3 blue) {return lerp(day,blue,saturate(preset));}
float2 sun() {return float2(-.67,.205-.19*saturate(preset));}
float edge(float d) {return 1-smoothstep(-1.1/resolution.y,1.1/resolution.y,d);}
float rect(float2 p,float2 c,float2 r) {
    float2 v=abs(p-c)-r;
    return edge(max(v.x,v.y));
}
float3 skies(float2 p) {
    float y=max(p.y,0),r=distance(p,sun());
    float3 low=palette(float3(1.42,.36,.10),float3(.32,.091,.118));
    float3 high=palette(float3(.026,.099,.21),float3(.003,.015,.064));
    float3 sky=lerp(low,high,smoothstep(.0,.96,y));
    float3 hot=palette(float3(1,.4,.068),float3(.5,.13,.08));
    sky+=hot*(1.25*exp(-r*2.9)+1.4*exp(-r*8));
    float2 uv = float2(p.x*1.65-.031*seconds, y*5.8+3.5+p.x*.6);
    float cloud=fb(uv+fb(uv*.59)*1.25);
    float a=smoothstep(.39,.66,cloud)*smoothstep(.02,.27,y);
    float3 dark=palette(float3(.101,.053,.105),float3(.011,.018,.044));
    float3 hem=palette(float3(1,.25,.09),float3(.1,.04,.047));
    sky=lerp(sky,dark+hem*(1.24-saturate(y))*smoothstep(.72,.38,cloud),a*.94);
    sky+=hot*(.23+noise(uv*float2(7,61))*.12)*exp(-r*2.8);
    float disk=1-smoothstep(.133,.136,r);
    sky+=palette(float3(13,6,1.4),float3(.53,.13,.067))*disk*(1-.87*a);

    float2 cell=p*53;
    float twinkle=1-smoothstep(.0,.077,length(frac(cell)-.5));
    sky+=smoothstep(.985,1,hash(floor(cell)))*twinkle*smoothstep(.32,.71,y)*(1-a)*preset;
    return sky;
}
float3 tower(float3 c,float2 p) {
    float2 b=p-float2(.76,.59);
    float x=abs(b.x), y=b.y;
    float3 dark=float3(.009,.013,.026);
    float3 lamp=palette(float3(1,.48,.16),float3(1,.59,.2));
    if (x<.22 && abs(y)<.46) {
        float radius=.047-.068*y;
        float l=pow(saturate(.27-b.x/radius*.63),1.8);
        float3 white=palette(float3(.11,.13,.16),float3(.041,.071,.124));
        float3 body=white + palette(float3(1,.46,.19),float3(.23,.144,.095))*l;
        if ((y<-.155 && y>-.222) || y>-.09) body*=float3(.64,.076,.045);
        c=lerp(c,body,rect(b,float2(0,-.221),float2(radius,.171)));
        float bar=rect(b,float2(0,-.05),float2(.084,.01));
        bar+=rect(b,float2(0,-.012),float2(.082,.002));
        bar+=rect(b,float2(0,-.03),float2(.081,.018))*edge(abs(frac(b.x*62.5+.5)-.5)*.016-.0015);
        bar+=rect(b,float2(0,-.002),float2(.046,.04));
        bar+=rect(b,float2(0,.036),float2(.061,.005));
        bar+=rect(b,float2(0,.052),float2(.056-(y-.036)*1.56,.017));
        bar+=rect(b,float2(0,.084),float2(.002,.02));
        bar+=rect(b,float2(-.135,-.36),float2(.069,.086));
        bar+=rect(b,float2(-.135,-.268),float2(.078,.009));
        c=lerp(c,dark,saturate(bar));
        c+=rect(b,float2(-.133,-.296),float2(.041,.008))*step(.5,frac(b.x*43))*lamp*1.8;
        c=lerp(c,lamp*4,rect(b,float2(0,0),float2(.041,.026))*edge(abs(frac(b.x*42+.5)-.5)*.024-.01));
        c=lerp(c,dark,rect(b,float2(-.02,-.202),float2(.007,.102))*step(.56,frac(y*15)));
    }
    float phase=seconds*.87;
    float h=sin(phase), face=cos(phase);
    float range=length(b);
    float width=.014+.071*x;
    float along=b.x*h;
    float beam=exp(-((y+.029*x)/width)*((y+.029*x)/width))*exp(-x*1.24);
    beam*=smoothstep(-.022,.049,along)*(1-smoothstep(1.29,2.1,x/(.09+abs(h))));
    float glint=pow(saturate(face),28);
    c+=lamp*((.14+.45*preset)*beam+(.72+glint*3.4)*exp(-range*24));
    c+=lamp*glint*.82*exp(-abs(y)*190-x*4);
    return c;
}
float3 coast(float2 p) {
    float3 c=skies(p);
    [unroll] for (int i=0;i<3;i++) {
        float m=fb(float2(p.x*(2+1.45*i),i*12.65+.21));
        float ridge=pow(saturate(m),1.7)*(.32+.26*smoothstep(.51,1.81,abs(p.x)))-.037*i;
        float3 hills=palette(float3(.043,.028,.077),float3(.017,.031,.076));
        float3 mist=palette(float3(.95,.27,.12),float3(.12,.11,.19));
        float haze=(.44-.145*i)*exp(-p.y*3)*(.6+.75*exp(-abs(p.x+.65)*1.9));
        c=lerp(c,hills*(1-.31*i)+mist*haze,edge(p.y-ridge));
    }
    c=tower(c,p);
    if (p.x>-.24 && p.y<.55) {
        float jag=fb(float2(p.x*11,31));
        float cutoff=.284*exp(-abs(p.x-.77)*2.84)+.29*smoothstep(1.21,2.04,p.x);
        float d=p.y-cutoff-(jag-.41)*.144-.036+.182*(1-smoothstep(.04,.61,p.x));
        float2 uv=float2(p.x-p.y*.58,p.y);
        float g=fb(uv*float2(45,15));
        float3 rock=float3(.006,.011,.023)+float3(.018,.024,.03)*g;
        rock+=palette(float3(.29,.104,.041),float3(.042,.056,.071))*smoothstep(.48,.74,g)*exp(min(0,d*14));
        c=lerp(c,rock,edge(d));
    }

    float flock=fmod(seconds*.118,5.3)-1.23;
    [unroll] for(int k=0;k<5;k++){
        float t=seconds*3.9+.73*k;
        float2 q=p-float2(flock-.077*k,.52+.044*sin(k*4.31)+.042*sin(.26*t));
        q.x*=(1.+.22*k);
        float v=abs(q.x)/.034;
        float wing=sin(v*1.8)*(.008+.014*sin(t));
        float w=abs(q.y-wing);
        c=lerp(c,float3(.014,.014,.031),edge(max(abs(q.x)-.033,w-.0028*(1-.78*v))));
    }
    float foam=.022*exp(-abs(p.y)*82);
    return c+foam;
}

// Filter wavelengths shorter than a single pixel.
float3 oceanNormal(float2 p,float footprint) {
    float2 slope=0;
    float2 dir=normalize(float2(.45,1));
    float freq=1.28,amp=.067, speed=1.15;
    float2 distort=float2(noise(p*.57+seconds*.13),noise(p*1.8-seconds*.21));
    p+=distort*.34;
    [unroll] for(int j=0;j<12;j++) {
        float phase=dot(dir,p)*freq+seconds*speed+2.1*j;
        float s,c;sincos(phase,s,c);
        float weight=1-smoothstep(.6,3.14,freq*footprint);
        slope+=dir*(amp*c*(.92+.48*s)*weight);
        dir=mul(float2x2(-.762,.648,-.648,-.762),dir);
        freq*=1.574; speed*=1.256; amp*=.924;
    }
    return normalize(float3(-slope.x*.68,1,-slope.y));
}
float4 PSMain(float4 pixel:SV_Position):SV_Target {
    float2 uv=(float2(pixel.x,resolution.y-pixel.y)*2-resolution)/resolution.y;
    float2 p=uv+float2(yaw,.115+.014*sin(seconds*.64));
    if(p.y>=0) return float4((mode==1 || mode==2) ? float3(.034,.049,.078) : coast(p),1);
    float z=(2.4+.19*sin(seconds*.98))/max(-p.y,.001);
    float2 pos=float2(z*p.x*.61+seconds*.34,z*1.4-seconds*.19);
    float3 n=oceanNormal(pos,z*1.51/resolution.y);
    if(mode==1)return float4(n*.5+.5,1);
    if(mode==2){
        float k=saturate(.5+n.z*2.35-n.x*1.2);
        float3 cold=lerp(float3(.017,.068,.15),float3(.046,.68,.73),min(1,k*1.54));
        return float4(lerp(cold,float3(1,.95,.82),smoothstep(.66,1,k)),1);
    }
    float3 v=normalize(float3(p.x,p.y,1.67));
    float3 ray=reflect(v,n);
    float2 r=ray.xy/max(.52,ray.z)*1.67;
    r.y=max(.006,abs(r.y));
    float F=.021+.979*pow(1-saturate(-dot(n,v)),5);
    float3 deep=palette(float3(.004,.043,.074),float3(.002,.018,.045));
    float3 water=deep*(.89+1.21*n.z+.11*noise(pos));
    if(shadows>.5) {
        float3 reflected=coast(r);
        float3 haze=palette(float3(.34,.092,.038),float3(.052,.031,.066));
        haze+=palette(float3(.8,.32,.11),float3(.06,.02,.028))*exp(-abs(p.x+.67)*3);
        water=lerp(water,lerp(haze,reflected,smoothstep(.0,.074,-p.y)),F*.84);
    }
    water+=palette(float3(.42,.155,.063),float3(.069,.075,.119))*exp(p.y*17)*.5;
    return float4(water,1);
}



