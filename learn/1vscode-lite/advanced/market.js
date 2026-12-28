// 灯市  /  WebGL 2
// 手工搭出的网格一次写入颜色、发光强度、法线与粗糙度。光照阶段只读这些面和深度。
window.createMarket = function createMarket(gl) {
  const {PI,sin,cos,sqrt,abs,min,max,floor,pow}=Math, tau=PI*2;
  const norm=v=>{const s=Math.hypot(...v);return v.map(n=>n/s)};
  const cross=([a,b,c],[u,v,w])=>[b*w-c*v,c*u-a*w,a*v-b*u];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub=(a,b)=>a.map((k,i)=>k-b[i]);
  let seed=2195;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const data=[],lights=[];
  const light=(x,y,z,r,color)=>lights.push([x,y,z,r,...color,0]);
  const paint=(r,g,b,kind=0,power=0)=>[r,g,b,kind,power];
  const dark=paint(.145,.111,.12,1),beam=paint(.37,.178,.116,1), ochre=paint(.75,.202,.084,1);
  const tile=paint(.17,.21,.25,2), slate=paint(.39,.395,.42,8);
  const red=paint(.98,.16,.046,4,2.1), honey=paint(1,.59,.19,4,2.4), metal=paint(.9,.63,.246,0);
  const silk=paint(.97,.53,.215,6,.74);
  function face(a,b,c,d,n,m) {
    data.push(...a,...n,...m,0,0,...b,...n,...m,1,0,...c,...n,...m,1,1,
              ...a,...n,...m,0,0,...c,...n,...m,1,1,...d,...n,...m,0,1);
  }
  function box(x,y,z,w,h,d,m){
    const a=x-w*.5,b=x+w*.5,c=y-h*.5,e=y+h*.5,f=z-d*.5,g=z+d*.5;
    face([a,c,f],[b,c,f],[b,e,f],[a,e,f],[0,0,-1],m);
    face([b,c,g],[a,c,g],[a,e,g],[b,e,g],[0,0,1],m);
    face([b,c,f],[b,c,g],[b,e,g],[b,e,f],[1,0,0],m);
    face([a,c,g],[a,c,f],[a,e,f],[a,e,g],[-1,0,0],m);
    face([a,e,f],[b,e,f],[b,e,g],[a,e,g],[0,1,0],m);
    face([b,c,f],[a,c,f],[a,c,g],[b,c,g],[0,-1,0],m);
  }
  function rod(a,b,r,m,k=4){
    const v=norm(sub(b,a)), u=norm(cross(v,abs(v[1])>.98?[1,0,0]:[0,1,0])), w=cross(u,v);
    const point=(p,ang)=>p.map((x,i)=>x+r*(u[i]*cos(ang)+w[i]*sin(ang)));
    for(let i=0;i<k;i++){
      const ai=tau*i/k, aj=tau*(i+1)/k;
      face(point(a,ai),point(a,aj),point(b,aj),point(b,ai),norm(sub(point(a,(ai+aj)/2),a)),m);
    }
  }
  function lantern(x,y,z,r,m) {
    const k=r>.2?18:14,t=r>.2?15:9;
    for(let i=0;i<k;i++)for(let j=0;j<t;j++){
      const a=tau*i/k,b=tau*(i+1)/k,c=PI*(j/t-.5),d=PI*((j+1)/t-.5);
      const p=(u,v)=>[x+r*cos(u)*cos(v),y+r*sin(v)*1.28,z+r*sin(u)*cos(v)];
      const push=(u,v)=>data.push(...p(u,v),cos(u)*cos(v),sin(v),sin(u)*cos(v),...m,u,v);
      push(a,c);push(b,c);push(b,d);push(a,c);push(b,d);push(a,d);
    }
    for(const s of [-1,1])box(x,y+s*1.20*r,z,r*.83,r*.19,r*.83,dark);
    rod([x,y-1.2*r,z],[x,y-1.85*r,z],r*.054,ochre);
  }
  // 石板的水迹和缝隙在材质阶段生成，几何只留路沿和台阶。
  face([-8,0,-5],[8,0,-5],[8,0,60],[-8,0,60],[0,1,0],paint(.39,.425,.47,3));
  const labels=['松風茶寮','三日月','山海酒肆','花見茶屋','深夜食堂','雨巷','夜食麵館','白梅','朝霧','玉露'];
  const atlas=document.createElement('canvas');atlas.width=labels.length*128;atlas.height=512;
  const ink=atlas.getContext('2d');
  ink.fillStyle='#000'; ink.fillRect(0,0,atlas.width,atlas.height);
  ink.fillStyle='#fff'; ink.font='bold 93px KaiTi,STKaiti,SimSun,serif'; ink.textAlign='center';ink.textBaseline='middle';
  labels.forEach((s,i)=>Array.from(s).forEach((c,j)=>ink.fillText(c,128*i+64,256+(j-(s.length-1)*.5)*109)));
  for(const s of [-1,1]){
    for(let j=0;j<9;j++) {
      const z=2.1+j*4.22+(s<0?.28:0);
      const x=3.54+random()*.19;
      const y=5.23+random()*1.2;
      const c=paint(.41+.12*random(),.22+.10*random(),.17,1);
      box(s*(x+1.5),y/2,z,3,y,4.21,c);
      box(s*(x-.36),.1,z,.97,.20,4.21,slate);
      box(s*(x-.76),.047,z,.49,.094,4.21,slate);
      const style=(j*5+(s>0?1:0))%3;
      const windowColor=style===0?paint(.22,.85,1,6,.41):style===1?paint(1,.49,.178,6,.72):paint(.98,.34,.12,6,.45);
      for (const level of [0,1]){
        const bottom=level?3.35:.42,top=level?y-.38:2.42;
        const center=(bottom+top)*.5,h=top-bottom;
        box(s*(x-.035),center,z,.048,h,3.71,level&&j%3===0?dark:windowColor);
        for(let k=0;k<=16;k++){
          const width = k%4===0?.094:.022;
          box(s*(x-.094),center,z-1.88+k*.235,.105,h+.108,width,k%4===0?beam:dark);
        }
        for(let k=0;k<=5;k++) box(s*(x-.119),bottom+k*h/5,z,.07,k%5===0?.095:.033,3.96,dark);
        for(const q of [-1,1])box(s*(x-.135),center,z+q*2.03,.174,h+.72,.18,beam);
        const lip=top+.22, reach=level?1.18:.93;
        box(s*(x-.395),lip,z,1.16,.19,4.35,dark);
        face([s*(x-reach),lip+.06,z-2.23],[s*(x+.3),lip+.61,z-2.23],
             [s*(x+.3),lip+.61,z+2.23],[s*(x-reach),lip+.06,z+2.23],norm([-s*.42,1,0]),tile);
        box(s*(x-reach),lip+.034,z,.108,.124,4.51,beam);
        for(let k=-6;k<=6;k++){
          const zz=z+k*.317;
          box(s*(x-.44),lip-.13,zz,1.12,.1,.094,beam);
        }
      }
      if(j%2===0) {
        box(s*(x-.365),3.3,z,.68,.145,4.25,dark);
        box(s*(x-.693),3.91,z,.104,.109,4.22,beam);
        for(let k=-8;k<=8;k++)box(s*(x-.687),3.62,z+k*.24,.065,.62,.048,beam);
      }
      const sz=z+.91;
      const sx=s*(x-1.01), sy=3.95;
      const mode=(2*j+(s>0?1:0))%labels.length;
      const sign=mode%3===0?paint(.22,.89,1,5,mode):mode%3===1?paint(1,.275,.11,5,mode):paint(1,.79,.46,5,mode);
      box(s*(x-.56),sy+1.04,sz,1.48,.07,.079,dark);
      box(sx,sy,sz,.64,2.02,.205,dark);
      face([sx-.276,sy-.96,sz-.105],[sx+.276,sy-.96,sz-.105],[sx+.276,sy+.96,sz-.105],[sx-.276,sy+.96,sz-.105],[0,0,-1],sign);
      const tint=sign.slice(0,3).map(k=>k*k*1.91);
      light(sx-s*.215,sy,sz-.22,2.76,tint);
      for(let k=0;k<2;k++){
        const lz=z+(k?1.55:-1.07),lx=s*(x-1.095),ly=2.07+random()*.125;
        rod([lx,ly,lz],[lx,2.7,lz],.018,dark);
        const lamp=(j+2*k+(s>0?1:0))%4?red:honey;
        lantern(lx,ly,lz,k?.195:.253,lamp);
        light(lx,ly,lz,4.32,lamp===red?[4.83,.32,.09]:[5.8,2.67,.65]);
      }
      // 小井灯、堆叠木箱与店铺脚下的阴影面。
      const fz=z-.45, fx=s*(x-.95);
      if((j+(s>0?1:0))%2===0){
        box(fx,.49,fz,.43,.69,.42,silk);
        for(const q of [.16,.814])box(fx,q,fz,.58,.093,.59,dark);
        for(const a of [-1,1])for(const b of [-1,1])box(fx+a*.219,.49,fz+b*.21,.039,.69,.036,dark);
        light(fx-s*.155,.491,fz,2.23,[2.9,1.12,.34]);
      }else{
        box(fx,.27,fz,.42,.36,.64,c);
        for(const q of [.135,.425])box(fx,q,fz,.47,.04,.68,beam);
      }
      box(s*2.55,.003,z,.12,.016,4.19,dark);
    }
  }
  for(let j=0;j<5;j++){
    const z=6.63+j*6.38,high=5.14+(j%3)*.42;
    for(let k=0;k<3;k++){
      const path=i=>{const u=i/18;return [(u-.5)*7.3,high+k*.53-((k===0?1.31:.54)+j%2*.21)*sin(u*PI),z+k*.29+u*.52]};
      for(let i=0;i<18;i++)rod(path(i),path(i+1),k?.009:.018,dark);
      if(k===0)for(const i of [3,6,9,12,15]){
        const [x,y,lz]=path(i), lamp=(i/3+j)%3===0?honey:red;
        rod([x,y,lz],[x,y-.29,lz],.012,dark);
        lantern(x,y-.367,lz,.19,lamp);
        light(x,y-.367,lz,6.75,lamp===red?[3.4,.337,.094]:[4.66,1.69,.32]);
      }
    }
  }
  // 远塔出檐由逐段抬高的曲面描边。
  function tower(X,Z,Y,scale){
    const b=(x,y,z,w,h,d,c)=>box(X+x*scale,Y+y*scale,Z+z*scale,w*scale,h*scale,d*scale,c);
    const p=(x,y,z)=>[X+scale*x,Y+scale*y,Z+scale*z];
    b(0,2,0,5.8,4,5,ochre);
    for(let l=0;l<5;l++){
      const r=4.7-l*.56,y=4.4+l*2.59;
      b(0,y-.25,0,r*1.13,2.4,r*1.13,ochre);
      b(0,y,0,r*1.14,.97,r*1.14,silk);
      for(let k=-6;k<=6;k++)b(r*k*.09,y,-r*.59,.092,1.26,.17,beam);
      b(0,y-.68,0,r*1.39,.23,r*1.39,ochre);
      for(let k=0;k<4;k++){
        const q=(u,v)=>{const d=r*(1-v*.55),h=y+.57+.58*pow(abs(u),3)*(1-v)+1.66*v;
          return p(d*(u*cos(k*PI*.5)+sin(k*PI*.5)),h,d*(u*sin(k*PI*.5)-cos(k*PI*.5)))};
        for(let i=-12;i<12;i++){
          let a=q(i/12,0),d=q((i+1)/12,0);
          face(a,d,q((i+1)/12,1),q(i/12,1),[0,1,0],tile);
          rod(a,d,.095*scale,ochre);
        }
      }
    }
    rod(p(0,15,0),p(0,20,0),scale*.094,metal);
    for(let i=0;i<6;i++)b(0,17+i*.36,0,.12*(6-i),.104,.12*(6-i),metal);
  }
  tower(.32,43,0,1.085);
  for(let i=0;i<40;i++){
    const x=(random()-.5)*52,h=1.6+random()*7;
    box(x,h*.5,44+random()*9,2.1,h,1.8,tile);
  }
  const vert = `#version 300 es
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 albedo;
  layout(location=3) in vec2 props;
  layout(location=4) in vec2 uv;
  uniform vec3 eye;
  uniform mat3 basis;
  uniform vec4 lens;
  out vec3 P,N,C;
  flat out vec2 K;
  out vec2 tex;
  void main(){
    P=position;N=normal;C=albedo;K=props;tex=uv;
    vec3 q=(position-eye)*basis;
    gl_Position=vec4(q.xy*lens.xy, q.z*lens.z-lens.w, q.z);
  }`;
  const noiseCode=`
  float hash(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 f=fract(p),i=floor(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
      mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }`;
  const geom=`#version 300 es
  precision highp float;
  in vec3 P,N,C;
  flat in vec2 K;
  in vec2 tex;
  uniform sampler2D wording;
  uniform float time;
  layout(location=0) out vec4 baseGlow;
  layout(location=1) out vec4 normalRough;
  ${noiseCode}
  void main(){
    int type=int(K.x+.5);
    float rough=.83,glow=K.y;
    vec3 base=C,n=normalize(N);
    vec2 uv=P.xz+P.y*vec2(.58,.16);
    if(type==1){
      vec2 q=vec2(P.z+P.x,P.y);
      float vein=noise(q*vec2(36.,2.4)+.72*noise(q*2.2));
      base*=.74+vein*.41+noise(q*82.)*.088;
    }else if(type==2){
      float roof=.5+.5*cos((P.x+P.z)*41.);
      base*=.74+.42*roof;
      rough=.49;
    }else if(type==3){
      vec2 block=P.xz*vec2(1.26,2.32);
      block.x+=.5*mod(floor(block.y),2.);
      block+=vec2(noise(P.xz*10.),noise(P.xz*17.))*.022;
      vec2 edge=(.5-abs(fract(block)-.5))*vec2(.79,.43);
      vec2 cell=floor(block);
      float margin=min(edge.x,edge.y);
      float groove=smoothstep(.002,.018,margin);
      float stain=noise(P.xz*1.62)*.63+noise(P.xz*7.4)*.29+noise(P.xz*38.)*.08;
      float water=smoothstep(.29,.54,stain);
      base*=mix(.39,.81,groove)*(.68+.46*hash(cell)+noise(P.xz*49.)*.13);
      base*=1.-.24*water;
      base*=1.-smoothstep(1.9,3.5,abs(P.x))*.58;
      float ripple=noise(P.xz*vec2(18.,118.)+vec2(0.,time*1.3));
      float ridges=noise(P.xz*vec2(5.,37.));
      float rim=(1.-smoothstep(.003,.026,margin))*.22;
      vec2 nxy=vec2(hash(cell),hash(cell+12.))-.5;
      nxy*=.096*(1.-.71*water);
      nxy+=vec2(ripple-.5,ridges-.5)*vec2(.053,.152);
      nxy+=rim*sign(fract(block)-.5);
      n=normalize(vec3(nxy.x,1.,nxy.y));
      rough=mix(.62,.24,water)*(.84+.3*ripple);
    }else if(type==4){
      float ribs=sin(tex.y*24.);
      float weave=noise(tex*32.);
      float hem=smoothstep(.01,.04,abs(abs(tex.y)-.88));
      float falloff=1.-N.y*N.y;
      base*=(.911+.079*ribs+.084*(weave-.5))*(.49+.51*hem);
      base.g+=.113*falloff*falloff;
      base.b+=.046*falloff;
      glow*=.032+1.32*falloff*falloff;
    }else if(type==5){
      float ink=texture(wording,vec2((K.y+tex.x)/10.,1.-tex.y)).r;
      float border=step(.431,abs(tex.x-.5))+step(.479,abs(tex.y-.5));
      bool negative=mod(K.y,3.)<.5;
      float lit=negative?max(ink,min(1.,border)):1.-max(ink,min(1.,border));
      base=mix(vec3(.077,.063,.059),C,lit);
      glow=lit*(negative?2.83:1.39);
    }else if(type==6){
      float cloud=noise(uv*1.54);
      base*=.85+.15*noise(uv*92.);
      glow*=.54+cloud*.88;
    }else if(type==8){
      base*=.64+.26*noise(uv*4.)+.16*noise(uv*84.);
    }
    baseGlow=vec4(base,glow*.25);
    normalRough=vec4(n*.5+.5,rough);
  }`;
  const screenVS=`#version 300 es
  void main() {
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(p*2.-1.,0.,1.);
  }`;
  const snippets=[
    {label:'灯光衰减',source:'float edge = max(1.0 - d2 / (radius * radius), 0.0);\nfloat falloff = edge * edge / (0.36 + d2);',
     why:'d2 是灯与表面距离的平方。用平滑权重把光强压到零，分块剔除半径之外的灯时就不会出现亮度断层。',
     try:'把 edge * edge 改成 edge，让暖光覆盖更大范围。观察路沿和灯笼下方。'},
    {label:'雨后石板',source:'float exponent = mix(224.0, 10.0, rough);\nfloat shine = pow(max(dot(n, H), 0.0), exponent);',
     why:'高光由法线和半程向量的夹角决定。水迹区域更平整，亮片更集中，石缝和干燥处更粗糙。',
     try:'把 224.0 改为 32.0，观察石板上的反光如何变宽。'},
    {label:'远处的雾',source:'float fog = 1.0 - exp(-0.024 * distanceToEye);',
     why:'用观察距离衰减直达镜头的光。远处的屋檐混入夜空颜色，近处的灯笼保留对比度。',
     try:'把 0.024 改为 0.063，观察塔楼和街巷尽头。'}
  ];
  const lightFS=(sources)=>`#version 300 es
  precision highp float;
  precision highp sampler2D;
  precision highp usampler2D;
  precision highp int;
  uniform int lightCount,tileSide,capacity;
  uniform vec3 eye;
  uniform mat3 basis;
  uniform vec4 lens;
  uniform vec2 sizePx;
  uniform int mode,nx;
  uniform sampler2D albedoBuf;
  uniform sampler2D normalBuf;
  uniform sampler2D depthBuf;
  uniform usampler2D lightList;
  uniform sampler2D lampTable;
  // 一行 2048 个整数。取余得到列，整除得到行。
  int readList(int offset){
    return int(texelFetch(lightList,ivec2(offset % 2048,offset / 2048),0).r);
  }
  uniform bool fast;
  uniform float time;
  out vec4 outColor;
  ${noiseCode}
  vec3 sky(vec3 dir){
    vec3 tint=mix(vec3(.082,.27,.46),vec3(.003,.021,.088),smoothstep(.014,.492,dir.y));
    float d=length(dir-normalize(vec3(.124,.441,1.)));
    vec2 p=dir.xy*vec2(3.,18.)+vec2(time*.02,0.);
    float clouds=noise(p)*.63+noise(p*2.15)*.25+noise(p*4.11)*.12;
    return tint*(.56+.87*clouds)+vec3(.89,.93,.99)*(.45*exp(-10.*d)+1.8*(1.-smoothstep(.049,.05,d)));
  }
  vec3 lightPoint(vec3 position,vec3 n,vec3 V,vec3 diffuse,float rough,int id){
    vec4 lamp=texelFetch(lampTable,ivec2(0,id),0);
    vec3 delta=lamp.xyz-position;
    float d2=dot(delta,delta),radius=lamp.w;
    ${sources[0]}
    vec3 L=delta*inversesqrt(max(d2,.00001));
    vec3 H=normalize(L+V);
    float nl=max(dot(n,L),0.0);
    ${sources[1]}
    float grazing=1.-max(dot(n,V),0.);
    float specGain=mix(67.,.017,smoothstep(.15,.74,rough))*(.41+.72*grazing*grazing);
    float rayD=max(0.,dot(delta,V));
    vec3 offRay=delta-rayD*V;
    float axisD2=dot(offRay,offRay);
    float soft=max(0.,1.-axisD2/(radius*radius));
    float halo=.00178*soft*soft/(.054+axisD2);
    float ground=(1.-smoothstep(.03,.12,position.y));
    float gain=.66+.73*ground;
    return texelFetch(lampTable,ivec2(1,id),0).rgb*(falloff*nl*(diffuse*gain+shine*specGain)+halo);
  }
  vec3 mapColor(vec3 x){
    x=max(x,vec3(0.));
    x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
    return pow(clamp(x,0.,1.),vec3(.4545));
  }
  void main(){
    ivec2 pixel=ivec2(gl_FragCoord.xy);
    vec2 uv=gl_FragCoord.xy/sizePx;
    vec3 ray=basis*vec3((uv*2.-1.)/lens.xy,1.);
    float z=texelFetch(depthBuf,pixel,0).r;
    vec4 N=texelFetch(normalBuf,pixel,0);
    vec4 A=texelFetch(albedoBuf,pixel,0);
    vec3 n=normalize(N.xyz*2.-1.);
    if(mode==2){outColor=vec4(z>=1.?vec3(.025,.045,.07):n*.5+.5,1.);return;}
    ivec2 tile=pixel/tileSide;
    int group=tile.x+tile.y*nx;
    int base=group*(capacity+1);
    int candidates=(fast || mode==3) ? readList(base) : lightCount;
    bool overflow=candidates>capacity;
    if(mode==3){
      float f=float(candidates)/max(5.,.55*float(lightCount));
      vec3 tint=mix(vec3(.016,.074,.17),vec3(.027,.79,.88),smoothstep(0.,.62,f));
      tint=mix(tint,vec3(1.,.61,.15),smoothstep(.57,1.04,f));
      vec2 cell=mod(gl_FragCoord.xy,float(tileSide));
      float wire=1.-step(1.,min(cell.x,cell.y));
      if(overflow)tint=vec3(1.,.047,.625);
      outColor=vec4(tint*(.42+.72*dot(A.rgb,vec3(.3,.58,.12)))+wire*.11,1.);
      return;
    }
    vec3 c;
    if(z>=1.0) c=sky(normalize(ray));
    else{
      float viewZ=lens.w/(lens.z-(z*2.-1.));
      vec3 P=eye+ray*viewZ;
      vec3 V=normalize(-ray);
      vec3 diffuse=A.rgb*A.rgb;
      float rough=N.w;
      c=diffuse*(vec3(.098,.208,.369)*(.57+.43*n.y)+(mode==1?.10:4.)*A.a);
      if(mode==0) {
        // 一块装不下时重新查所有的灯，否则那些落在表外的灯会变成黑块。
        if(fast && !overflow){
          for(int i=0;i<candidates;++i) {
            int id=readList(base+1+i);
            c+=lightPoint(P,n,V,diffuse,rough,id);
          }
        }else{
          for(int i=0;i<lightCount;++i)c+=lightPoint(P,n,V,diffuse,rough,i);
        }
      }
      float distanceToEye=length(ray)*viewZ;
      ${sources[2]}
      c=mix(c,vec3(.016,.079,.177),fog);
    }
    float frame=dot(uv-.5,uv-.5);
    outColor=vec4(mapColor(c*(1.18-.83*frame)),1.);
  }`;
  function compile(vs,fs){
    const p=gl.createProgram();
    try{
      for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const sh=gl.createShader(kind);
        gl.shaderSource(sh,source);gl.compileShader(sh);gl.attachShader(p,sh);gl.deleteShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      }
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      return p;
    }catch(err){gl.deleteProgram(p);throw err;}
  }
  const material=compile(vert,geom);
  const sources=snippets.map(s=>s.source);
  let lighting=compile(screenVS,lightFS(sources));
  const edit=snippets.map((s,i)=>({...s,apply(next){
    const trial=sources.slice();trial[i]=next;
    const fresh=compile(screenVS,lightFS(trial));
    gl.deleteProgram(lighting);lighting=fresh;sources[i]=next;
  }}));
  const buffers=[gl.createBuffer()],mesh=gl.createVertexArray(),tri=gl.createVertexArray();
  gl.bindVertexArray(mesh);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);
  const vertexCount=data.length/13;
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  data.length=0;
  let offset=0;
  [3,3,3,2,2].forEach((n,i)=>{
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,13*4,offset*4);gl.enableVertexAttribArray(i);offset+=n;
  });
  gl.bindVertexArray(null);
  const textures=Array.from({length:6},()=>gl.createTexture()),target=gl.createFramebuffer();
  const [albedo,normal,depth,lists,sign,lampTable]=textures;
  function bind(unit,tex){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);}
  function setup(tex,filter=gl.NEAREST){
    bind(0,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  setup(sign,gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  // 第 0 列存位置和半径，第 1 列存 RGB。换灯数或布局时才更新。
  const lampData=new Float32Array(1000*8);
  let lastCount=0,lastLayout=false;
  setup(lampTable);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,2,1000,0,gl.RGBA,gl.FLOAT,null);
  function configureLights(count,crowded){
    if(count===lastCount && crowded===lastLayout)return;
    lastCount=count;lastLayout=crowded;
    for(let id=0;id<count;id++){
      // 保留原场景的 88 盏灯。较小档位均匀抽取，额外的灯沿街分布。
      const source=lights[count<88 ? floor(id*88/count) : id%88];
      const offset=id*8;
      lampData.set(source,offset);
      if(!crowded && id<88)continue;
      // 固定序列确保两条路径拿到一模一样的位置，密集布局用来触发溢出。
      const a=id*.618033989%1,b=id*.414213562%1,c=id*.754877666%1;
      lampData[offset]   =crowded ? (a-.5)*2 : (id%2?1:-1)*(1.25+1.4*a);
      lampData[offset+1] =crowded ? 1.15+1.4*b : .4+4.6*b;
      lampData[offset+2] =crowded ? 10+3*c : 4+34*c;
      lampData[offset+3] =crowded ? 2.2+1.3*b : 1.35+1.75*c;
      const factor=crowded ? min(1,28/count) : .16;
      for(let k=4;k<=6;k++)lampData[offset+k]*=factor;
    }
    bind(4,lampTable);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,2,count,gl.RGBA,gl.FLOAT,lampData.subarray(0,count*8));
  }
  let width,height,nx,ny,indices,stride,side;
  function resize(w,h){
    width=w;height=h;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    for(let i=0;i<2;i++){
      setup(textures[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,textures[i],0);
    }
    setup(depth);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('无法写入几何缓冲区');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  // 每块第一个数记真实灯数，后面最多写 capacity 个编号。
  const listWidth=2048;
  function resizeList(tile,capacity){
    const columns=Math.ceil(width/tile),rows=Math.ceil(height/tile);
    if(columns===nx && rows===ny && tile===side && capacity+1===stride)return;
    nx=columns;ny=rows;side=tile;stride=capacity+1;
    const heightNeeded=Math.ceil(nx*ny*stride/listWidth);
    if(heightNeeded>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error('灯表太大，请增大分块尺寸。');
    indices=new Uint16Array(listWidth*heightNeeded);
    setup(lists);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R16UI,listWidth,heightNeeded,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,null);
  }
  function buildList(eye,right,up,forward,lens,count){
    let total=0,peak=0,overflow=0;
    indices.fill(0);
    // 投影包围球的两条切线。若球跨过相机平面，或灯在身后仍可能贡献光晕，保守地保留它。
    function bounds(x,z,r,scale,span){
      if(z<=r+.001)return [0,floor(span/side)];
      const t=sqrt(max(0,x*x+z*z-r*r)),m=.5*span*scale/(z*z-r*r);
      return [floor(((x*z-r*t)*m+.5*span-1)/side),floor(((x*z+r*t)*m+.5*span+1)/side)];
    }
    for(let id=0;id<count;id++){
      const k=id*8, r=lampData[k+3];
      const p=[lampData[k]-eye[0],lampData[k+1]-eye[1],lampData[k+2]-eye[2]];
      const z=dot(p,forward);
      const [a,b]=bounds(dot(p,right),z,r,lens[0],width);
      const [c,d]=bounds(dot(p,up),z,r,lens[1],height);
      for(let y=max(0,c);y<=min(ny-1,d);y++)for(let x=max(0,a);x<=min(nx-1,b);x++){
        const base=(x+y*nx)*stride;
        const size=++indices[base];
        if(size<stride)indices[base+size]=id;
        else if(size===stride)overflow++;  // 只在第一次装不下时给此块计一次。
        total++;peak=max(peak,size);
      }
    }
    return {avg:total/(nx*ny),max:peak,overflow,tiles:nx*ny};
  }
  let lastView=null;
  // 使用最近一次 draw 的参数，多次建表。计时内不调用 WebGL，也不重新分配灯表。
  function timeLists(repeats=32){
    if(!lastView)throw Error('请先调用 draw。');
    if(!Number.isInteger(repeats)||repeats<=0)throw Error('重复数必须为正整数。');
    const start=performance.now();
    for(let n=0;n<repeats;n++)buildList(...lastView);
    return (performance.now()-start)/repeats;
  }
  function assignLights(){
    const start=performance.now();
    const summary=buildList(...lastView);
    const cpuMs=performance.now()-start;
    bind(3,lists);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,listWidth,indices.length/listWidth,gl.RED_INTEGER,gl.UNSIGNED_SHORT,indices);
    return {...summary,cpuMs,bytes:indices.byteLength};
  }
  const locations=new WeakMap();
  function draw({time=6,mode=0,fast=true,count=88,tile=32,crowded=false,capacity=128}={}){
    if(!Number.isInteger(count)||count<1||count>1000)throw Error('灯数必须在 1 到 1000 之间。');
    if(![8,16,32,64].includes(tile)||![16,32,64,128].includes(capacity))throw Error('分块尺寸或容量超出范围。');
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    if(w!==width||h!==height)resize(w,h);
    const eye=[.39*sin(time*.38-.97),1.29+.145*sin(time*.31),.224*time];
    const front=norm([-.036*sin(time*.38-.97),.063+.024*cos(time*.32),1]),right=norm(cross([0,1,0],front)),up=cross(front,right);
    const basis=[...right,...up,...front];
    const near=.14,far=95;
    const lens=[1.84*h/w,1.84,(far+near)/(far-near),2*near*far/(far-near)];
    configureLights(count,crowded);
    resizeList(tile,capacity);
    lastView=[eye,right,up,front,lens,count];
    const stats=fast||mode===3 ? assignLights()
                              : {cpuMs:0,avg:count,max:count,overflow:0,tiles:nx*ny,bytes:0};
    gl.viewport(0,0,w,h);
    gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true);gl.colorMask(true,true,true,true);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    function activate(p){
      gl.useProgram(p);
      if(!locations.has(p))locations.set(p,new Map());
      const cache=locations.get(p);
      const u=name=>{
        if(!cache.has(name))cache.set(name,gl.getUniformLocation(p,name));
        return cache.get(name);
      };
      gl.uniform3fv(u('eye'),eye);gl.uniformMatrix3fv(u('basis'),false,basis);
      gl.uniform4fv(u('lens'),lens);gl.uniform1f(u('time'),time);return u;
    }
    let u=activate(material);gl.bindVertexArray(mesh);
    bind(0,sign);gl.uniform1i(u('wording'),0);
    gl.drawArrays(gl.TRIANGLES,0,vertexCount);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(tri);
    u=activate(lighting);
    ['albedoBuf','normalBuf','depthBuf','lightList'].forEach((name,i)=>{bind(i,textures[i]);gl.uniform1i(u(name),i);});
    bind(4,lampTable);gl.uniform1i(u('lampTable'),4);
    gl.uniform2f(u('sizePx'),w,h);gl.uniform1i(u('mode'),mode);gl.uniform1i(u('fast'),fast?1:0);
    gl.uniform1i(u('nx'),nx);gl.uniform1i(u('tileSide'),tile);
    gl.uniform1i(u('capacity'),capacity);gl.uniform1i(u('lightCount'),count);
    gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null);
    return stats;
  }
  // 故障演示只替换这两行，保留同一套数据、贴图和相机。
  function demonstrateLoss(enabled){
    let source=lightFS(sources);
    if(enabled) {
      source=source.replace('if(fast && !overflow){','if(fast){')
                   .replace('i<candidates;++i','i<min(candidates,capacity);++i');
    }
    const next=compile(screenVS,source);
    gl.deleteProgram(lighting);lighting=next;
  }
  function dispose(){
    buffers.forEach(b=>gl.deleteBuffer(b));
    textures.forEach(t=>gl.deleteTexture(t));gl.deleteFramebuffer(target);
    gl.deleteVertexArray(mesh);gl.deleteVertexArray(tri);gl.deleteProgram(material);gl.deleteProgram(lighting);
  }
  return {draw,timeLists,edit,dispose,demonstrateLoss,lightCount:lights.length,triangles:vertexCount/3};
};
