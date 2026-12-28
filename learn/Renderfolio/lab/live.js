'use strict';
const el=id=>document.getElementById(id), c=el('result')
const key=['tide','island'].includes(location.hash.slice(1))?location.hash.slice(1):'orbit'
const isRing=key==='orbit',islandLab=key==='island'
const units={
 orbit:[
 ['泛光','为什么亮环外面还有一层光？','先保留超过阈值的亮度，把它分散到周围像素，再叠回金环。试着把 0.84 改成 0.0，亮线还在，外沿会变清晰。','base += glow * 0.84;','base += glow * 0.0;','看底座上的光圈。同一处高亮先扩散、后压缩亮度，光晕才不会在显示前被截掉。'],
 ['多级泛光','为什么要用三张大小不同的图？','小图上的一个像素覆盖原图的一片区域。用半宽图保住灯芯，再用八分之一和十六分之一宽的图铺开光晕。三项权重加起来等于 1，避免重复加亮。','return .09 * core + .64 * haloLight\n       + .27 * haze;','return core;','试改后只留下灯芯。再改成 return haze;，观察那条细环能向外扩散多远。'],
 ['光环粗细','金环是怎样画出来的？','把到圆心的平面距离减去大半径，就知道离圆周还有多远。再算到圆周的三维距离，减去管子半径，便能判断点在环里还是环外。','return length(vec2(length(p.xy)-radius,p.z))-wire;','return length(vec2(length(p.xy)-radius,p.z))\n       - wire * 2.8;','把每条环的管子加粗。切到法线视图，看看截面如何变圆。'],
 ['黄金材质','为什么转动时亮斑会跑？','金属会反射周围的光。表面越粗糙，微小镜面的朝向越分散，亮斑也就铺得越开。把粗糙度从 0.22 提到 0.68。','base=gold; rough=.22; metal=.93;','base=gold; rough=.68; metal=.93;','选择日景，盯住金环的上半圈。切到法线视图可以单独观察表面朝向。']],
 tide:[
 ['海面反射','为什么远处的水面更亮？','视线贴近水面时，菲涅耳反射会变强。这里用 F 控制倒影的比例。把它改成零，就能单看海水本身的颜色。','float F=.021+.979*pow(1.-saturate(-dot(n,v)),5.);','float F = 0.0;','看太阳正下方的水面。倒影来自反射方向上的天空和岸线，关掉它后，水波还在。'],
 ['风浪','倒影为什么是碎的？','不同方向的波叠在一起，水面朝向处处不同。同一个太阳在这些小斜面上留下许多亮点。把波幅从 0.067 改到 0.008 看看。','float freq=1.28,amp=.067, speed=1.15;','float freq=1.28,amp=.008, speed=1.15;','切换法线画面。颜色越接近，说明水面斜率越接近，倒影就越完整。'],
 ['远处闪烁','为什么远处要少画几层波？','靠近海平线，一个像素覆盖的海面更大。细波比这个范围还小时，相机一动就会忽明忽暗。所以让高频波逐渐淡出。','float weight=1.-smoothstep(.6,3.14,freq*footprint);','float weight = 1.0;','打开播放，观察远处亮点的跳动。为了看清原因，试改后所有短波都参与计算。']],
 island:[
 ['点光源','一盏灯要算多少次？','先将看得见的表面信息存进纹理，光照阶段再读取它们。离灯越远，衰减系数越小。修改返回值，让八盏灯都发出蓝光。',9,'看屋门和码头。法线视图中每种颜色代表一个朝向，光照可以直接复用这些数据。'],
 ['金属','黄铜和陶罐为什么不一样？','非金属正视反射率常取 0.04。金属的反射带有自身颜色，所以用金属度 m 混合两者。强制返回灰色，看铜环怎样失去金色反光。',10,'看铜环亮斑和木桶边缘。这个实验只改基础反射率，几何和光源都固定。'],
 ['遮挡','怎样避免把地板误判为遮挡物？','附近的点要明显高出切平面，才可能挡住天空。把阈值从 0.065 调高到 0.48，更多邻点会被排除，接触处变亮。',11,'黑白图中越暗，表示这个位置越难看到天空。观察码头木板和木桶接触处。'],
 ['导向滤波','为什么栏杆旁会有暗边？','半尺寸遮挡图需要放大。只看屏幕距离会把远处的暗像素分给栏杆。深度和法线权重能排除这些邻点，试着删掉两项权重观察轮廓。',12,'比较木桶、铜环和背景之间的边缘。左右对比见作品页。'],
 ['细边补样','没有可用的邻点，怎么办？','九个样本都不像当前这根木梁时，不能直接拿后面的墙代替它。总权重低于 0.25，就在当前位置补算一次遮挡。试改为零，会跳过这步。',13,'切到遮挡图，观察前景边缘。改成 50.0 会让全部像素补样，能看清屏幕空间采样原本的噪点。']]
}[key]
const name={island:'风车岛',orbit:'星仪 · 光环',tide:'潮汐灯塔'}[key]
document.title=name+' · 代码实验室';el('title').textContent=name
el('film').href='../../../videos/'+(isRing?'night':key)+'.mp4';el('back').href='../../index.html#works'
el('source').href=islandLab?'passes.js':isRing?'Orbit.hlsl':'Sea.hlsl'
c.style.backgroundImage='url(../assets/'+key+'.jpg)'
function load(file){return new Promise((ok,bad)=>{const script=document.createElement('script');script.src=file;script.onload=ok;script.onerror=()=>bad(Error('未找到 '+file));document.body.appendChild(script)})}
function studio(){
 const g=c.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
 if(!g)throw Error('未启用 WebGL 2，请使用支持硬件加速的浏览器。')
 const floating=!!g.getExtension('EXT_color_buffer_float')
 const hdr=floating?1:12
 function target(w,h){
  const f=g.createFramebuffer(),tx=g.createTexture()
  g.bindTexture(g.TEXTURE_2D,tx)
  g.texStorage2D(g.TEXTURE_2D,1,floating?g.RGBA16F:g.RGBA8,w,h)
  for(const v of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,v,g.CLAMP_TO_EDGE)
  for(const v of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,v,g.LINEAR)
  g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tx,0)
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('颜色缓冲不可用')
  return {f,tx,w,h}
 }
 const a=target(c.width,c.height),b=target(c.width/2,c.height/2)
 const vert=`#version 300 es
 out vec2 uv;
 void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`
 const pre=`#version 300 es
 precision highp float;
 precision highp sampler2D;
 in vec2 uv;out vec4 outputColor;
 uniform float seconds,mode,preset,yaw,shadows;
 uniform vec2 resolution;
 uniform sampler2D sceneImage,halo;
 const float quality=1.,useAO=1.,PI=3.14159265;
 const vec3 center=vec3(0.,1.62,0.);
 float saturate(float f){return clamp(f,0.,1.);}
 vec3 saturate(vec3 x){return clamp(x,0.,1.);}
 `+'const float scaleHDR='+hdr+'.; const float pad='+(isRing?'.4':'0.')+';\n'
 function link(frag){
  const p=g.createProgram()
  try{
   for(const [src,type] of [[vert,g.VERTEX_SHADER],[pre+frag,g.FRAGMENT_SHADER]]){
    const shader=g.createShader(type);g.shaderSource(shader,src);g.compileShader(shader)
    g.attachShader(p,shader);g.deleteShader(shader)
    if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
   }
   g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
   return p
  }catch(e){g.deleteProgram(p);throw e}
 }
 const levels=[2,4,8,16].map(k=>target(c.width/k,c.height/k))
 const four=`vec3 four(sampler2D t, vec2 stepUV){
   vec2 d=stepUV*vec2(-1,1);
   return .25*(texture(t,uv+stepUV).rgb+texture(t,uv-stepUV).rgb+
            texture(t,uv+d).rgb+texture(t,uv-d).rgb);
 }`
 const down=link(four+`void main(){
    outputColor=vec4(four(sceneImage,1./vec2(textureSize(sceneImage,0))),1.);
 }`)
 const extract=link(`vec3 bright(vec2 q){
  vec3 x=texture(sceneImage,q).rgb*scaleHDR;
  float peak=max(x.r,max(x.g,x.b));
  return x*saturate((peak-.88)/max(peak,.001));
 }
 void main(){
  vec2 d=.35/resolution,e=vec2(-d.x,d.y);
  outputColor=vec4((bright(uv+d)+bright(uv-d)+bright(uv+e)+bright(uv-e))/(4.*scaleHDR),1.);
 }`)
 const mergeSrc=four+`
 uniform sampler2D farLevel;
 vec3 combine(vec3 core,vec3 haloLight,vec3 haze){
   // MIX
 }
 void main(){
   vec3 core=texture(sceneImage,uv).rgb;
   vec3 nearLight=four(halo,4.4/resolution);
   vec3 farLight=four(farLevel,16./resolution);
   outputColor=vec4(combine(core,nearLight,farLight),1.);
 }`
 const finalSrc=`void main(){
 vec3 base=texture(sceneImage,uv).rgb*scaleHDR;
 if(mode>0.){outputColor=vec4(base,1.);return;}
 vec3 glow=texture(halo,uv).rgb*scaleHDR;
 // GLOW
 vec2 v=uv*2.-1.;base*=1.-.115*dot(v,v);
 vec3 x=max(base,vec3(0.));
 vec3 film=saturate(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14));
 outputColor=vec4(pow(film,vec3(1./2.2)),1.);
 }`
 let scene,post,merge,savedSrc
 function apply(i,code){
  let src=window.shaderText
  if(!(isRing&&i<2)){
   if(!src.includes(units[i][3]))throw Error('没有找到代码位置')
   src=src.replace(units[i][3],()=>code)
  }
  const next=savedSrc===src?scene:link(src+`
    void main(){
    vec4 p=vec4(gl_FragCoord.x,resolution.y-gl_FragCoord.y,0.,1.);
    outputColor=vec4(scene(p).rgb/scaleHDR,1.);
    }`)
  let compiled,combine
  try{
   combine=link(mergeSrc.replace('// MIX',()=>isRing&&i===1?code:'return .09*core+.64*haloLight+.27*haze;'))
   compiled=link(finalSrc.replace('// GLOW',()=>isRing&&i===0?code:'base += glow * 0.84;'))
  }catch(e){
   if(combine)g.deleteProgram(combine)
   if(scene!==next)g.deleteProgram(next)
   throw e
  }
  if(scene&&scene!==next)g.deleteProgram(scene)
  if(post){g.deleteProgram(post);g.deleteProgram(merge)}
  scene=next;savedSrc=src;post=compiled;merge=combine
 }
 function draw(t,id){
  let mode=(isRing?[0,0,1,2,3]:[0,0,1,2])[id]
  function pass(p,out,inputs){
   g.bindFramebuffer(g.FRAMEBUFFER,out?.f||null);g.viewport(0,0,out?.w||c.width,out?.h||c.height);g.useProgram(p)
   const loc=n=>g.getUniformLocation(p,n)
   for(let [k,v] of Object.entries({mode,preset:isRing?(id===1?0:2):(id===1?1:0),seconds:t,yaw:isRing?-.145+.21*Math.sin(t*.37):.08,shadows:1}))g.uniform1f(loc(k),v)
   g.uniform2f(loc('resolution'),c.width,c.height)
   inputs.forEach((r,j)=>{g.activeTexture(g.TEXTURE0+j);g.bindTexture(g.TEXTURE_2D,r.tx);g.uniform1i(loc(['sceneImage','halo','farLevel'][j]),j)})
   g.drawArrays(g.TRIANGLES,0,3)
  }
  pass(scene,a,[])
  if(!mode){
   pass(extract,levels[0],[a])
   for(let k=1;k<4;k++)pass(down,levels[k],[levels[k-1]])
   pass(merge,b,[levels[0],levels[2],levels[3]])
  }
  pass(post,null,[a,b])
 }
 return {draw,apply}
}
let engine,index=0,t=isRing?3.25:5.4,playing=false,last=0,frameID=0
function status(msg,bad=false){el('status').textContent=msg;el('status').classList.toggle('error',bad)}
function draw(){
 const view=el('view').selectedIndex
 el('time').value=t;el('sec').textContent=t.toFixed(1)+' s'
 if(islandLab){
 const stage=Math.min(12,units[index][3])
 const opts=stage===9?{day:.06}:{x:2.97,aim:1.54,z:4.14,distance:3.52,pitch:14,day:.35,yaw:15}
 engine.draw({stage,time:t,...opts,view:[0,2,stage===11?5:stage===12?6:1][view]})
 }else engine.draw(t,view)
}
function tick(now){
 if(!playing)return
 if(!document.hidden&&now-last>40){t=(t+Math.min(120,now-last)*.001)%20;last=now;draw()}
 frameID=requestAnimationFrame(tick)
}
function change(i){
 index=i
 const u=units[i]
 el('q').textContent=u[1];el('why').textContent=u[2];el('guide').textContent=u[u.length-1]
 el('code').value=islandLab?edits[u[3]][0]:u[3]
 el('source').href=islandLab?'passes.js':isRing?(i===1?'Pyramid.hlsl':i?'Orbit.hlsl':'Post.hlsl'):'Sea.hlsl'
 el('view').innerHTML=(islandLab?['成片','法线',i>1?'遮挡图':'底色']:isRing?['夜景','日景','法线','投影','步数']:['日景','夜景','水面法线','浪尖']).map(x=>'<option>'+x+'</option>').join('')
 el('view').selectedIndex=isRing&&i===3?1:islandLab&&i>1?2:0
 Array.from(el('units').children).forEach((b,j)=>b.classList.toggle('active',i===j))
 if(islandLab)for(let n of [9,10,11,12,13])engine.apply(n,edits[n][n===13&&i!==4?1:0])
 apply()
}
function apply(){
 try{engine.apply(islandLab?units[index][3]:index,el('code').value);draw();status('编译通过，画面已更新。')}
 catch(e){status('编译失败，保留上次画面。\n'+e.message,true)}
}
async function init(){
 if(innerWidth>850){c.width=2560;c.height=1440}
 status('正在编译着色器…')
 el('pixel').textContent=c.width+' × '+c.height
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 if(islandLab){
  await Promise.all(['passes.js','engine.js','mesh.js'].map(load));engine=createEngine(c,window.island)
 }else{await load((isRing?'orbit':'sea')+'-gl.js');engine=studio()}
 units.forEach((u,i)=>{let b=document.createElement('button');b.textContent=u[0];b.onclick=()=>change(i);el('units').append(b)})
 el('time').oninput=e=>{t=+e.target.value;draw()}
 el('play').onclick=()=>{playing=!playing;el('play').textContent=playing?'暂停':'播放';cancelAnimationFrame(frameID);if(playing)frameID=requestAnimationFrame(tick)}
 el('view').onchange=draw;el('apply').onclick=apply
 el('sample').onclick=()=>{let u=units[index];el('code').value=islandLab?edits[u[3]][1]:u[4];apply()}
 el('undo').onclick=()=>change(index)
 el('code').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();apply()}}
 change(0)
}
init().catch(e=>{c.style.visibility='hidden';c.parentElement.style.background='url(../assets/'+key+'.jpg) center top / contain no-repeat';status(e.message+'　可打开上方短片。',true)})
window.onhashchange=()=>location.reload()
