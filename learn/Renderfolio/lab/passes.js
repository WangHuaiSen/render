// 每一组依次为原始语句与可以立即编译的改动。编号和课堂步骤一致。
const edits={
  13:['if (weights < 0.25) {\n  blurred = resampleAO();\n  return;\n}', 'if (weights < 0.0) {\n  blurred = resampleAO();\n  return;\n}'],
  8:['return n * 0.5 + 0.5;', 'return abs(n);'],
  9:['return tint * power * falloff;', 'return vec3(0.08, 0.65, 1.0)\n       * power * falloff;'],
  10:['return mix(vec3(0.04), base, m);', 'return vec3(0.04);'],
  11:['return max(0.0, facing - 0.065)\n       * fade;', 'return max(0.0, facing - 0.48)\n       * fade;'],
  12:['return spatial * depthGate\n       * normalGate;', 'return spatial;']
};
const geometryFS=`
  in vec3 vNormal, vColor;
  flat in float flag;
  uniform float metal,rough;
  layout(location=0) out vec4 colorOut;
  layout(location=1) out vec4 normalOut;
  layout(location=2) out vec4 materialOut;
  vec3 packNormal(vec3 n){
    EDIT8
  }
  void main(){
    vec2 mr=vec2(0.,.73);
    if(flag==2.)mr.y=.26;
    if(flag==5.)mr=vec2(.96,.20);
    if(flag==6.)mr=vec2(.85,.44);
    if(flag==7.)mr.y=.65;
    if(flag==8.)mr.y=.86;
    if(flag==9.)mr.y=.18;
    if(flag==5.||flag==6.){
      if(metal>=0.)mr.x=metal;
      if(rough>=0.)mr.y=rough;
    }
    colorOut=vec4(vColor,1.);
    normalOut=vec4(packNormal(normalize(vNormal)),1.);
    materialOut=vec4(mr,float(flag==3.),flag/255.);
  }`;
const gbRead=`
  in vec2 uv;
  uniform highp sampler2D depthMap,normalMap;
  uniform vec3 eye;
  uniform mat4 viewMatrix;
  uniform vec2 resolution;
  uniform float lens;
  vec2 atCenter(vec2 tc){return (floor(tc*resolution)+.5)/resolution;}
  vec3 N(vec2 tc){return normalize(texture(normalMap,tc).xyz*2.-1.);}
  float Z(vec2 tc){
    float d=texture(depthMap,tc).r;
    return .15*130./(130.-d*(130.-.15));
  }
  vec3 ray(vec2 tc){
    vec2 xy=(tc*2.-1.)*vec2(resolution.x/resolution.y,1.)/lens;
    return transpose(mat3(viewMatrix))*vec3(xy,-1.);
  }
  vec3 position(vec2 tc){return eye+Z(tc)*ray(tc);}
  float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}`;
const aoFS=`
  uniform float radius;
  out float occlusion;
  float contribute(float facing,float fade){
    EDIT11
  }
  void main(){
    vec2 q=atCenter(uv);
    float z=Z(q);
    if(z>42.){occlusion=1.;return;}
    vec3 n=N(q),p=position(q);
    float px=radius*.5*resolution.y*lens/z;
    float theta=6.283185*hash(floor(q*resolution)),a=0.;
    for(int i=0;i<16;i++){
      float t=(float(i)+.5)/16.;
      vec2 offset=vec2(cos(theta),sin(theta))*(px*t);
      theta+=2.399963;
      vec2 at=atCenter(q+offset/resolution);
      if(any(lessThan(at,vec2(0)))||any(greaterThanEqual(at,vec2(1))))continue;
      vec3 v=position(at)-p;
      float len=length(v);
      if(len<.0001||len>=radius)continue;
      float facing=dot(n,v/len);
      a+=contribute(facing,1.-len*len/(radius*radius));
    }
    occlusion=clamp(1.-a*(3.8/16.),0.,1.);
  }`;
// 低分辨率没有采到细边时，复用原本那 16 个采样点的算法。
const resampleFS=aoFS.replace('out float occlusion;', '')
  .replace('void main()', 'float resampleAO()')
  .replace('occlusion=1.;return;', 'return 1.;')
  .replace('occlusion=clamp', 'return clamp');
const filterFS=resampleFS+`
  uniform highp sampler2D rawMap;
  uniform float weight;
  out float blurred;
  float sampleWeight(float spatial,float depthGate,float normalGate){
    EDIT12
  }
  void main(){
    vec2 low=vec2(textureSize(rawMap,0)),cell=uv*low;
    vec2 mid=floor(cell)+.5;
    float z=Z(uv);
    if(z>42.){blurred=1.;return;}
    vec3 n=N(uv);
    float sum=0.,weights=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 here=clamp(mid+vec2(i,j),vec2(.5),low-.5);
      vec2 q=atCenter(here/low),delta=here-cell;
      float spatial=exp2(-dot(delta,delta));
      float depthGate=exp2(-weight*abs(Z(q)-z)*19.);
      float normalGate=pow(max(.0001,dot(n,N(q))),12.*weight);
      float w=sampleWeight(spatial,depthGate,normalGate);
      weights+=w;sum+=w*texture(rawMap,here/low).r;
    }
    EDIT13
    blurred=weights>1.e-5?sum/weights:1.;
  }`;
const postFS=`
  in vec2 uv;
  uniform highp sampler2D source;
  uniform int view,stage;
  uniform float exposure,rangeScale,zoom;
  out vec4 frag;
  void main(){
    vec3 c=texture(source,.5+(uv-.5)/zoom).rgb;
    if(stage==8||(view>=1&&view<=6)||view==9||view==10||view==11){
      frag=vec4(c,1.);return;
    }
    vec2 p=uv*2.-1.;
    c*=rangeScale*exposure*max(.6,1.-.12*dot(p,p));
    c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
    frag=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
  }`;
const lightingFS=`
  out vec4 frag;
  uniform highp sampler2D albedoMap,paramsMap,shadowMap,rawMap,smoothMap,baselineMap;
  uniform int stage,view,diagnostic;
  uniform vec3 toSun;
  uniform float day,power,split,ao,seconds,rangeScale,material,orbit;
  uniform mat4 light;
  const float pi=3.14159265;
  const vec4 lights[8]=vec4[8](
    vec4(.78,2.02,1.29,2.35),vec4(0,3.32,1.18,1.8),
    vec4(1.32,2.08,.04,1.85),vec4(-1.15,2.08,.78,1.85),
    vec4(-2.91,1.96,2.01,2.65),vec4(3.87,1.98,.99,2.7),
    vec4(1.39,1.38,4.98,2.9),vec4(2.26,1.78,3.36,2.3));
  const vec3 tints[8]=vec3[8](
    vec3(1,.41,.105),vec3(1,.52,.17),vec3(1,.41,.13),vec3(1,.47,.12),
    vec3(1,.36,.085),vec3(.12,.60,1),vec3(.12,.60,1),vec3(1,.46,.115));
  vec3 tintLight(vec3 tint,float falloff){
    EDIT9
  }
  vec3 reflectance(vec3 base,float m){
    EDIT10
  }
  vec3 fresnel(vec3 f0,float nh){
    return f0+(1.-f0)*pow(1.-clamp(nh,0.,1.),5.);
  }
  vec3 surface(vec3 base,vec3 n,vec3 v,vec3 l,float m,float r,bool pbr){
    float nl=max(0.,dot(n,l));
    if(nl<=0.)return vec3(0.);
    if(!pbr)return base*nl/pi;
    vec3 h=normalize(v+l);
    float nv=max(dot(n,v),.001),nh=max(dot(n,h),0.);
    float a=max(.002,r*r),a2=a*a;
    float x=nh*nh*(a2-1.)+1.;
    float D=a2/(pi*x*x);
    float k=(r+1.)*(r+1.)*.125;
    float G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
    vec3 F=fresnel(reflectance(base,m),dot(v,h));
    return ((1.-F)*(1.-m)*base/pi+D*G*F/max(.0001,4.*nv*nl))*nl;
  }
  float visibility(vec3 p,float ndl){
    vec4 clip=light*vec4(p,1.);
    vec3 q=clip.xyz/clip.w*.5+.5;
    if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 1.;
    float z=q.z-.00065*(1.+2.*(1.-ndl)),sum=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      float nearest=texture(shadowMap,q.xy+vec2(x,y)/2048.).r;
      sum+=z<=nearest ? 1.:0.;
    }
    return sum/9.;
  }
  vec3 skyColor(vec3 dir){
    float t=smoothstep(-.08,.15,dir.y);
    vec3 dusk=mix(vec3(.49,.114,.083),vec3(.008,.018,.093),pow(t,.51));
    return mix(dusk,mix(vec3(.85,.74,.63),vec3(.075,.31,.65),t),day);
  }
  // 仅近似远处天空、海岸和两片亮云的反射，没有屏幕空间反射或预滤波立方体。
  vec3 panorama(vec3 dir,float r){
    float rim=smoothstep(-.14-r*.6,.1+r*.6,dir.y);
    vec3 upper=mix(vec3(1.22,.62,.24),vec3(.29,.56,1.08),smoothstep(.02,.65,dir.y));
    vec3 lower=vec3(.04,.026,.038)+vec3(.045,.09,.15)*abs(dir.y);
    vec3 env=mix(lower,upper,rim)*(.67+.39*day);
    env+=vec3(4.7,3.52,2.81)*pow(max(0.,dot(dir,normalize(vec3(-.52,.79,.31)))),mix(80.,3.,r))*pow(1.-r,2.);
    env+=vec3(.72,1.17,2.26)*pow(max(0.,dot(dir,normalize(vec3(.56,.45,-.52)))),mix(46.,2.,r))*pow(1.-r,2.);
    return mix(env,vec3(.22,.215,.25),r*r);
  }
  vec3 rawView(int mode,vec3 base,vec3 n,vec4 props,float z){
    if(z>=129.)return vec3(.015,.044,.068);
    if(mode==2)return texture(normalMap,uv).rgb;
    if(mode==3)return vec3(1.-smoothstep(max(.15,orbit-6.5),orbit+8.,z));
    if(mode==4)return props.rgb;
    return base;
  }
  void main(){
    float z=Z(uv);
    vec3 base=texture(albedoMap,uv).rgb;
    vec3 n=N(uv),rd=normalize(ray(uv));
    vec4 props=texture(paramsMap,uv);
    int kind=int(round(props.a*255.));
    bool before=view==8 || (view==7&&uv.x<split);
    if(stage==8||(view>=1&&view<=4)){
      int mode=stage==8&&(view==0||view>=7)?(before?1:diagnostic):view;
      frag=vec4(rawView(mode,base,n,props,z),1.);return;
    }
    float raw=texture(rawMap,uv).r,smoothed=texture(smoothMap,uv).r;
    float result=stage==11?raw:smoothed;
    // 浅灰色的统一材质，只留下朝向和环境遮挡，便于排查接触阴影。
    if(view==11){
      if(z>129.){frag=vec4(.165,.19,.25,1.);return;}
      float fill=.58+.22*n.y+.1*max(0.,dot(n,toSun));
      float factor=uv.x<split?1.:max(.13,1.-ao*(1.-result));
      frag=vec4(vec3(.96,.98,1.)*fill*factor,1.);return;
    }
    if(view==5||view==6||view==9||view==10){
      float v=view==5?raw:view==6?result:view==10?(uv.x<split?1.:raw):(uv.x<split?texture(baselineMap,uv).r:smoothed);
      frag=vec4(vec3(clamp(1.-(1.-v)*ao,0.,1.)),1.);return;
    }
    vec3 sky=skyColor(rd);
    if(z>129.){frag=vec4(sky/rangeScale,1.);return;}
    vec3 p=eye+z*ray(uv),v=-rd;
    float dst=distance(p,eye);
    float energy=(stage==9&&before)?0.:1.;
    bool pbr=stage>=10&&!(stage==10&&before)&&material>.5;
    float m=props.r,r=props.g;
    base=pow(base,vec3(2.2));
    float ambientVisibility=1.;
    if(stage==11&&!before)ambientVisibility=raw;
    if(stage==12)ambientVisibility=before?texture(baselineMap,uv).r:smoothed;
    ambientVisibility=max(.04,1.-(1.-ambientVisibility)*ao);
    float wave=0.;
    if(kind==2){
      vec2 q=p.xz;
      float swell=sin(dot(q,vec2(.9,1.3))+seconds*.8)+sin(q.x*1.9+q.y*.37);
      float chop=sin(q.x*5.3-q.y*3.1+seconds+swell)*sin(q.x*1.2+q.y*1.4);
      float a=sin(dot(q,vec2(2.4,5.7))+seconds*1.5+swell*1.2+chop*.4);
      float b=sin(dot(q,vec2(1.1,-9.3))+seconds*2.1+a-swell*.75+chop*.8);
      wave=smoothstep(1.39,2.13,a+b+.32*chop);
      n=normalize(n+vec3(.033*a,0,.025*b+.017*chop)*(1.-.92*smoothstep(8.,31.,dst)));
    }
    vec3 skyFill=mix(vec3(.072,.107,.26),vec3(.41,.54,.69),day);
    vec3 floorFill=mix(vec3(.038,.019,.045),vec3(.19,.16,.15),day);
    vec3 ambience=base*mix(floorFill,skyFill,n.y*.5+.5);
    if(kind==1)ambience+=base*vec3(.13,.14,.18)*(1.-day);
    if(pbr){
      vec3 F=fresnel(reflectance(base,m),dot(n,v));
      vec3 env=panorama(reflect(-v,n),r);
      if(kind==2)env*=mix(.43,.12,smoothstep(12.,39.,dst));
      ambience=ambience*(1.-m)*(1.-F)+env*F*(1.-.6*r);
    }
    float sun=visibility(p,max(0.,dot(n,toSun)));
    vec3 sunlight=mix(vec3(.27,.14,.22),vec3(4.2,3.6,2.8),day);
    vec3 direct=surface(base,n,v,toSun,m,r,pbr)*sun*sunlight;
    for(int k=0;k<8;k++){
      vec3 d=lights[k].xyz-p;
      float d2=dot(d,d),rad=lights[k].w;
      if(d2>=rad*rad)continue;
      float w=1.-d2/(rad*rad);
      float falloff=w*w*6.2/(.16+d2);
      vec3 radiance=tintLight(tints[k],falloff)*energy;
      direct+=surface(base,n,v,normalize(d),m,r,pbr)*radiance;
    }
    vec3 c=ambientVisibility*ambience+direct;
    if(kind==2){
      float rim=pow(1.-max(0.,v.y),4.);
      c=mix(c,mix(vec3(.055,.086,.21),vec3(.42,.66,.77),day),rim*.56);
      c+=vec3(.55,.81,1.)*wave*(.04+.10*day)*(1.-smoothstep(17.,44.,dst));
    }
    if(kind==3)c=base*(2.6+power*energy*1.6);
    if(kind==4)c=mix(c,mix(vec3(.044,.04,.093),vec3(.21,.3,.5),day),.47);
    c=mix(c,mix(vec3(.135,.075,.16),vec3(.47,.67,.72),day),smoothstep(19.,66.,dst)*.84);
    c=mix(c,sky,smoothstep(63.,84.,dst));
    frag=vec4(max(c,vec3(0.))/rangeScale,1.);
  }`;

