'use strict';
// These helpers are included verbatim in each editable fragment shader.
const uniforms=`#version 300 es
precision highp float;
uniform vec2 uSize;  // 画布像素
uniform float uTime; // 秒
uniform vec3 uTint;  // 主色
uniform float uA, uB;
out vec4 frag;
`;
const glNoise=`
float hash(vec2 p){
  vec3 k = fract(p.xyx * vec3(.1031,.1030,.0973));
  k += dot(k, k.yzx + 33.33);
  return fract((k.x+k.y)*k.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
  float n=0., a=.52;
  for (int i=0;i<5;i++){
    n+=a*noise(p);
    p=mat2(1.7,-1.1,1.1,1.7)*p + 3.7;
    a*=.5;
  }
  return n;
}`;
const glSphere=`
vec2 screen(){
  return (2.*gl_FragCoord.xy-uSize)/uSize.y;
}
vec3 surface(vec2 p){
  return vec3(p,sqrt(max(0.,1.-dot(p,p))));
}`;
const materials={
 orbit:{
  tint:'#52dbc6',a:['云带密度',2,16,.5,7],b:['环面倾角',.12,.6,.01,.29],
  aim:'用球面和椭圆画出行星。改动代码，实时观察云带与环面的变化。',
  goal:'把 uB 调到 0.15，再改动 light 的第一个分量，观察环带的前后关系与明暗交界。',
  notes:['屏幕坐标按高度归一化。球内用 z = √(1 − x² − y²) 重建朝向相机的一面，点乘决定照明。','将环面短轴除以倾角参数，再计算半径。球体以内只保留下半圈，形成前后遮挡。上方的星点和云带由不同频率的噪声生成。'],
  code:`// 云海行星 · 试着把光源移到右边
float hash(vec2 p);
float cloud(vec2 p);
vec2 screen();
vec3 surface(vec2 p);

void main(){
  vec2 p = screen();
  vec3 light = normalize(vec3(-.8,.63,.44));
  vec2 q = mat2(.959,-.284,.284,.959)*p;
  vec2 v = q/.594;
  float r = length(v);
  vec3 n = surface(v);

  // 星幕和大气辉光
  vec3 sky = vec3(.025,.061,.11);
  sky += vec3(.02,.08,.11)*cloud(p*2.5);
  sky += uTint*.25*exp(-4.*abs(r-1.));
  vec2 tile = p*65.;
  float star = hash(floor(tile));
  float d = length(fract(tile)-.5);
  sky += smoothstep(.966,1.,star)
       * exp(-95.*d*d)*vec3(1.,.92,.71);

  // 纬度带随时间流动
  vec2 uv = vec2(n.x+uTime*.047,n.y);
  float f = cloud(uv*3.7);
  float lat = uv.y + .22*(f-.5);
  float w = cloud(vec2(uv.x*2.,lat*uA*3.));
  vec3 sea = mix(vec3(.025,.15,.25),uTint,
                 smoothstep(.22,.64,w));
  sea = mix(sea,vec3(1.,.76,.51),
            smoothstep(.58,.77,w));
  float sun = max(0.,dot(n,light));
  vec3 col = sea*(.125+sun*1.02);
  col += uTint*.57*pow(1.-n.z,3.);
  float h = length(vec2(q.x,q.y/uB));
  if(q.y>0.) col *= .69+.31*smoothstep(.06,.13,abs(h-.96));
  col = mix(sky,col,1.-smoothstep(.992,1.,r));

  // 环带只在球前方或轮廓外出现
  float band = smoothstep(.79,.815,h)
             * (1.-smoothstep(1.28,1.31,h));
  band *= .55+.45*sin(h*151.+.7*sin(h*50.));
  band += .65*exp(-55000.*pow(abs(h-1.36),2.));
  band *= smoothstep(.0,.013,abs(h-1.12));
  if(q.y < 0. || r>=1.){
    vec3 dust=mix(vec3(.92,.47,.27),
                  vec3(1.,.93,.73),.5+.5*sin(h*49.));
    col=mix(col,dust,clamp(band,0.,1.));
  }
  frag=vec4(col,1.);
}`+glSphere+glNoise
 },
 uv:{
  tint:'#3ac8b7',a:['横向格数',2,24,1,10],b:['远端压缩',0,3,.05,1.3],
  aim:'把连续的 UV 分成格子，对照线性取样和远处压缩的效果。',
  goal:'将 uB 减到 0，再把 mod 的除数改为 3.0，看周期怎样变化。',
  notes:['每格先用 floor 得到整数编号，两个编号之和的奇偶决定底色。fract 用于画格子边界。','这里用 1 + (0.5 − y) · uB 调整坐标。上端的分母小，单位屏幕距离跨过的格子更多。'],
  code:`// 棋盘格 · 远端收缩
void main(){
  vec2 p=(gl_FragCoord.xy-.5*uSize)/uSize.y;
  float w=max(.06,1.+(.5-p.y)*uB);
  vec2 uv=p*uA/w;
  uv.y+=uTime*.16;
  vec2 cell=floor(uv);
  float odd=mod(cell.x+cell.y,2.);
  vec2 edge=abs(fract(uv)-.5);
  float grid=smoothstep(.465,.49,max(edge.x,edge.y));
  vec3 col=mix(uTint,vec3(.036,.12,.17),odd);
  col=mix(col,vec3(.92,.87,.66),grid*.64);
  frag=vec4(col,1.);
}`
 },
 normal:{
  tint:'#30b6ce',a:['法线强度',0,2,.02,.88],b:['光源方位',-180,180,1,43],
  aim:'用同心波纹生成切线空间法线。改变照明方向，观察反光沿水面移动。',
  goal:'把 n.y 改成 −n.y，观察上下两侧的高光，再将 uA 归零作为平面基准。',
  notes:['这里用径向高度 sin(k·r − t) 的梯度模拟表面起伏，省略波数系数并交给强度控制。法线经过 RGB 编码再解码。','几何体是一张正对相机的平面，T、B、N 正好与视图的三个轴重合。换成曲面时需要用对应的基底转换方向。'],
  code:`// 平面上的法线贴图 · y 分量控制上下方向
void main(){
  vec2 p=(2.*gl_FragCoord.xy-uSize)/uSize.y;
  vec2 g=vec2(0.);
  for(int i=0;i<3;i++){
    float a=float(i)*2.094;
    vec2 d=p-.68*vec2(cos(a),sin(a));
    float r=max(length(d),.0001);
    g+=d/r*cos(22.*r-2.*uTime)/(1.+2.*r);
  }
  vec3 rgb=normalize(vec3(-g,1.))*.5+.5;
  vec3 n=rgb*2.-1.;
  n=normalize(vec3(n.x*uA,n.y*uA,n.z));
  float a=radians(uB);
  vec3 L=normalize(vec3(cos(a),sin(a),.55));
  vec3 H=normalize(L+vec3(0,0,1));
  float spec=pow(max(0.,dot(n,H)),55.);
  vec3 water=uTint*(.14+.72*max(0.,dot(n,L)));
  frag=vec4(water+vec3(1.,.94,.8)*spec,1.);
}`
 },
 toon:{
  tint:'#64d5bf',a:['色阶数量',2,7,1,3],b:['高光大小',.01,.3,.01,.095],
  aim:'把连续明暗压成清晰的色块，单独控制高光和轮廓。',
  goal:'固定三档明暗，把高光大小从 0.03 调到 0.18，观察色块边界是否移动。',
  notes:['把漫反射强度乘档数并取整，封顶在档数减一，再归一化。高光由半程向量另算，不参与分档。','轮廓取自屏幕圆的半径。它适合这个正视球体，模型描边可改用外扩几何或屏幕空间边缘。'],
  code:`// 三色青瓷 · 色阶与高光分开
vec2 screen();
vec3 surface(vec2 p);
void main(){
  vec2 p=screen();
  vec3 bg=vec3(.07,.14,.19)+p.y*.042;
  vec2 s=(p+vec2(-.08,.76))*vec2(1.5,9.);
  bg*=1.-.74*exp(-dot(s,s));
  vec2 v=p/.75;
  vec3 n=surface(v);
  vec3 l=normalize(vec3(-.8+.3*sin(uTime),.65,.42));
  float d=max(0.,dot(n,l));
  float tone=min(uA-1.,floor(d*uA))/(uA-1.);
  vec3 ink=vec3(.018,.066,.102);
  vec3 c=mix(ink,uTint,.22+.78*tone);
  float spec=dot(n,normalize(l+vec3(0,0,1)));
  c=mix(c,vec3(1.,.95,.77),step(1.-uB,spec));
  c+=vec3(.13,.18,.17)*step(n.z,.32);
  c=mix(c,ink,smoothstep(.974,.983,length(v)));
  frag=vec4(mix(c,bg,smoothstep(.995,1.,length(v))),1.);
}`+glSphere
 },
 burn:{
  tint:'#ff883b',a:['消散进度',0,1,.01,.38],b:['亮边宽度',.005,.18,.005,.062],
  aim:'将花形徽章裁成碎片。用同一张噪声控制消散位置和内侧亮边。',
  goal:'只改 uB，检查消失的部分是否保持不变。再把进度从 0 拉到 1。',
  notes:['遮罩值与阈值做差，负值归入背景。仅正值中靠近 0 的一小段会发光。','噪声固定在图案坐标上，时间只改变火光的亮度。这样可以独立检查造型与动画。'],
  code:`// 鎏金花章 · 距离场和噪声
float cloud(vec2 p);
void main(){
  vec2 p=(2.*gl_FragCoord.xy-uSize)/uSize.y;
  float r=length(p);
  float a=atan(p.y,p.x+.00001);
  vec3 bg=vec3(.028,.068,.119)+uTint*.08*exp(-3.*r);
  float mask=cloud(p*3.7)*.67+(.5-p.x*.5)*.33;
  float delta=mask-uA;
  float shell=.76+.052*cos(12.*a);
  if(r>shell || delta<0.){
    frag=vec4(bg,1.);
    return;
  }
  float petal=.36+.16*cos(8.*a);
  float line=min(abs(r-petal),abs(r-.645));
  line=min(line,abs(r-.115));
  float gold=1.-smoothstep(.01,.017,min(line,shell-r));
  vec3 jade=vec3(.02,.38,.38)*(.6+.5*mask+.16*sin(16.*a));
  vec3 base=mix(jade,vec3(1.,.77,.4),gold);
  float heat=1.-smoothstep(0.,uB,delta);
  vec3 fire=uTint*(1.15+.19*sin(4.*uTime))+heat*.34;
  frag=vec4(mix(base,fire,heat),1.);
}`+glNoise
 },
 rim:{
  tint:'#72e4ff',a:['边缘指数',.5,8,.1,3.4],b:['扫描速度',0,2,.05,.48],
  aim:'让轮廓发亮，再叠加一道沿球面上行的扫描波。',
  goal:'固定时间，将 uA 从 1 改到 6。比较球心、半径中点和外圈的亮度。',
  notes:['视线固定为 (0,0,1)，所以 N·V 就是 n.z。用 (1 − N·V) 的幂控制边缘宽度，这是风格化近似。','扫描线在球面高度上循环。提高速度只改变相位，保持宽度参数不动。'],
  code:`// 脉冲护盾 · 边缘与扫描分层
vec2 screen();
vec3 surface(vec2 p);
void main(){
  vec2 p=screen()/.8;
  vec3 n=surface(p);
  float rim=pow(max(0.,1.-n.z),uA);
  float h=fract((n.y+1.)*.5-uTime*uB);
  float pulse=exp(-h*18.);
  vec2 uv=vec2(atan(n.x,n.z+.001)*.8,asin(clamp(n.y,-1.,1.)));
  vec2 f=abs(fract(uv*6.)-.5);
  float grid=smoothstep(.465,.5,max(f.x,f.y));
  vec3 bg=vec3(.02,.046,.101);
  float r=length(p);
  vec3 c=bg+uTint*(.075+rim+grid*.22+pulse*.85);
  c+=vec3(.9,.98,1.)*rim*rim;
  c=mix(c,bg,smoothstep(.99,1.,r));
  c+=uTint*.3*exp(-12.*abs(r-1.));
  frag=vec4(c,1.);
}`+glSphere
 }
};
