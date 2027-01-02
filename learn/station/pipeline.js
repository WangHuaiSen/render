'use strict';
// This is the same software renderer the student sees and downloads.
function blocks(canvas,stage,angle,dist,sun,swapped=false){
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
 const image=ctx.createImageData(w,h),rgba=image.data;
 const depth=new Float32Array(w*h).fill(Infinity);
 let painted=0,hidden=0;
 function put(x,y,r,g,b){
  if(x<0||x>=w||y<0||y>=h)return;
  const i=4*(y*w+x);
  rgba[i]=r;rgba[i+1]=g;rgba[i+2]=b;rgba[i+3]=255;
 }
 // 1. A vertical gradient and a grid of pixel marks.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const t=1-y/h,grid=x%36===0&&y%36===0?29:0;
  put(x,y,11+9*t+grid,29+23*t+grid,42+24*t+grid);
 }
 const rad=Math.PI/180,co=Math.cos(angle*rad),si=Math.sin(angle*rad);
 const pitch=.43,cp=Math.cos(pitch),sp=Math.sin(pitch);
 function rotate(x,y,z){
  const d=si*x+co*z;
  return [co*x-si*z,cp*y-sp*d,sp*y+cp*d];
 }
 function project(vertex,uv){
  const [x,y,z]=rotate(...vertex);
  const distance=dist-z,k=h*1.1/distance;
  return {x:w/2+k*x,y:h/2-k*y,q:1/distance,u:uv[0],v:uv[1]};
 }
 function segment(a,b,color){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y))));
  for(let i=0;i<=n;i++){
   const t=i/n;
   put(Math.round(a.x+(b.x-a.x)*t),Math.round(a.y+(b.y-a.y)*t),...color);
  }
 }
 function edge(a,b,x,y){
  return (b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);
 }
 function visible(x,y,q){
  const index=y*w+x,d=1/q;
  if(d>=depth[index])return false;
  depth[index]=d;
  return true;
 }
 function texture(a,b,c,r,s,t,q){
  const u=(r*a.u*a.q+s*b.u*b.q+t*c.u*c.q)/q;
  const v=(r*a.v*a.q+s*b.v*b.q+t*c.v*c.q)/q;
  const tile=(Math.floor(6*u)+Math.floor(6*v))%2;
  return Math.min(u,v,1-u,1-v)<.027?1.12:tile?.68:.94;
 }
 function lambert(normal){
  const [x,y,z]=rotate(...normal);
  const L=[Math.sin(sun*rad)*.8,.6,Math.cos(sun*rad)*.8];
  return .30+.83*Math.max(0,x*L[0]+y*L[1]+z*L[2]);
 }
 function triangle(a,b,c,rgb,normal){
  if(stage===1){
   for(const p of [a,b,c])for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)
    if(i*i+j*j<=10)put(Math.round(p.x)+i,Math.round(p.y)+j,...rgb);
   return;
  }
  if(stage===2){
   segment(a,b,rgb);segment(b,c,rgb);segment(c,a,rgb);return;
  }
  const area=edge(a,b,c.x,c.y);
  if(Math.abs(area)<.0001)return;
  const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)));
  const x1=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
  const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)));
  const y1=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
  const light=stage>=6?lambert(normal):1;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const r=edge(b,c,x+.5,y+.5)/area;
   const s=edge(c,a,x+.5,y+.5)/area;
   const t=1-r-s;
   if(Math.min(r,s,t)<0)continue;
   const q=r*a.q+s*b.q+t*c.q;
   if(stage>=4&&!visible(x,y,q)){hidden++;continue}
   const value=light*(stage>=5?texture(a,b,c,r,s,t,q):1);
   put(x,y,rgb[0]*value,rgb[1]*value,rgb[2]*value);
   painted++;
  }
 }
 // Eight corners and six faces per box. Each face uses two triangles.
 const faces=[
  [[4,5,6,7],[0,0,1]],[[1,0,3,2],[0,0,-1]],
  [[0,4,7,3],[-1,0,0]],[[5,1,2,6],[1,0,0]],
  [[3,7,6,2],[0,1,0]],[[0,1,5,4],[0,-1,0]]
 ];
 const scene=[
  [-.71,-.26,.68,1.33,1.44,1.33,[239,119,65]],
  [.71,-.47,.68,1.33,1.02,1.33,[254,212,144]],
  [.71,.42,-.72,1.33,2.8,1.33,[98,209,180]],
  [-.71,.04,-.72,1.33,2.04,1.33,[89,155,194]],
  [0,-1.12,0,3.44,.28,3.44,[91,132,144]]
 ];
 if(swapped)scene.reverse();
 if(stage===0){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const ix=Math.floor(16*x/w)-4,iy=Math.floor(10*y/h)-3;
   const mark=[126,66,90,126][iy];
   if(mark&&(mark>>ix&1)&&ix>=0&&ix<8)put(x,y,100+15*iy,221,191);
  }
 }else for(const [x,y,z,sx,sy,sz,color] of scene){
  const corners=Array.from({length:8},(_,i)=>[
   x+([1,2,5,6].includes(i)?.5:-.5)*sx,
   y+((i&2)?.5:-.5)*sy,z+((i&4)?.5:-.5)*sz
  ]);
  for(const [face,normal] of faces){
   // 面朝向相机的条件为 dot(normal, eye - corner) > 0。
   const n=rotate(...normal),p=rotate(...corners[face[0]]);
   if(stage>=3&&n[2]*(dist-p[2])-n[0]*p[0]-n[1]*p[1]<=0)continue;
   const [a,b,c,d]=face.map((v,i)=>project(corners[v],[[0,0],[1,0],[1,1],[0,1]][i]));
   triangle(a,b,c,color,normal);triangle(a,c,d,color,normal);
  }
 }
 ctx.putImageData(image,0,0);
 return {painted,hidden,parts:[put,project,segment,triangle,visible,texture,lambert].map(f=>f.toString())};
}
const buildSteps=[
 ['先分配颜色缓冲，将一个小图案直接写入像素。','画布是 720 × 450。计算坐标 (2, 1) 对应的红色通道下标。','每个像素连续放 R、G、B、A 四个字节。先跳过完整的 y 行，再走 x 列，最后乘以 4。','将 put 内的红蓝两个通道交换后重新运行，比较图案与背景。','720 × 1 + 2 指向像素编号，乘 4 后得到 2888。',2888],
 ['将五块积木的角点变换到观察空间，再投到屏幕。','保持相机朝向不变。顶点位于原点，距离从 6 变成 12，投影缩放系数会变成原来的多少倍？','旋转先于投影。当前相机朝 −Z 观察，距离 d = dist − z。焦距固定为画布高度的 1.1 倍，投影后的 y 需要反向。','把 k 的分母改成常数，再旋转场景，检查近大远小的关系。','k 与 d 成反比，距离翻倍后缩放系数减半，填 0.5。',.5],
 ['按索引连接顶点。每个四边形都能拆成两个三角形。','五个长方体都提交六个面，每个面分成两个三角形。总共提交几个三角形？','每个三角形连接三条边。沿变化较大的轴每次走大约一个像素，同时线性插值另一个坐标。这一步没有深度测试。','在 triangle 的线框分支中去掉一条边，观察哪些边被相邻三角形补上。','5 × 6 × 2 = 60，线框阶段也画背面。',60],
 ['用三个边函数判断像素中心是否落在三角形内部。','一个点的前两个重心权重是 0.2 和 0.35。第三个权重是多少？','在三角形的包围盒内逐像素扫描。用有向子面积除以总面积，三个权重都不小于 0 就保留这个样本。此时后画的面可能盖住前面的面。','切换绘制顺序观察错误遮挡。再将写入颜色替换为三个权重分别乘 255，检查顶点附近的渐变。','三个权重之和是 1，所以第三个是 0.45。',.45],
 ['为每个像素保留最近的表面。试着交换绘制顺序。','同一像素依次收到距离为 6、3、5 的三个片元。最终保存的距离是多少？','深度初值是无穷大。屏幕线性插值得到的是距离的倒数 q，先取 1/q 再做更小者胜出的比较。','打开倒序绘制。与上一步比较，正常情况下可见颜色一致，拒绝写入的次数可以变化。','先写入 6，再以 3 替换。5 更远，最终保留 3。',3],
 ['用 1/d 修正 UV 插值，给每个面铺上棋盘材质。','线段两端的 u 是 0 与 1，距离为 1 与 3。屏幕中点处校正后的 u 是多少？','顶点分别提供 u/d、v/d、1/d。先用屏幕重心权重插值这三项，再除以插值后的 1/d。纹理网格随几何体透视缩短。','去掉 texture 中 u 的深度权重和除法，保留 v 的计算，改变相机角度看两轴的差别。','分子是 1/6，分母是 2/3，相除为 0.25。',.25],
 ['给每个面计算漫反射，合成最终画面。','这里的亮度系数为 0.30 + 0.83 × max(0, N·L)。法线背光时系数是多少？','模型只有刚体旋转，面法线直接旋转即可。光向量的水平长度为 0.8，竖直分量为 0.6，已经归一化。最后用面亮度调制棋盘颜色。','把环境项改成 0，比较背光面。再试着加入一盏反方向的补光。打印或导出两张静帧对比。','负点积被截为 0，只保留 0.30 的环境项。',.3]
];
function openPipeline(){
 const step=unit.index,[aim,task,why,modify,solution,expected]=buildSteps[step];
 const params=workspaceView.read('blocks/view');
 el('desk').innerHTML=`<div class="stepper">${workList.filter(r=>r.mode==='build').map((r,i)=>`<a href="#${r.key}" ${i===step?'aria-current="step"':''}>${i+1} · ${['缓冲','投影','线框','填充','深度','纹理','光照'][i]}</a>`).join('')}</div>
 <div class="benchGrid">
 <section class="plot"><canvas width="720" height="450" id="result" aria-label="软光栅器绘制的积木"></canvas><div class="legendLine"><span id="stats"></span><button id="still">保存 PNG ↓</button></div></section>
 <div class="monitor"><div class="row"><h2>场景参数</h2><button id="default">重置</button></div>
 ${slider('angle','模型旋转',-180,180,1,32,'°')+slider('dist','相机距离',6,12,.1,7.2)+slider('sun','光源方位',-180,180,1,-40,'°')}
 <label class="toggle"><input id="swap" type="checkbox"> 倒序绘制物体</label>
 <p id="limits"></p><button class="ink" id="bundle">下载可运行源码 ↓</button></div></div>`;
 lesson(aim,task,[why,'改码实验　'+modify,'源码是教学用 JavaScript。场景预设在相机前方，省略近裁剪面处理，按面法线与观察方向剔除背面，光照直接作用于显示颜色。'],
 `<details open><summary>本步函数</summary><pre id="partSource" tabindex="0"></pre></details>
 <details><summary>展开完整渲染器</summary><pre id="sourceAll" tabindex="0"></pre></details>`,
 '<a href="practicum.html#raster">检查像素 →</a><a href="#debug/weave">检查贴图 →</a>');
 el('guide').querySelector('.assignmentRow').insertAdjacentHTML('afterend',
 '<form class="checkRow"><input id="number" aria-label="计算结果" placeholder="填写数值" inputmode="decimal" required><button class="ink">核对</button><span id="feedback" role="status"></span></form>');
 const form=document.querySelector('.checkRow');
 if(step===0){
  const side=document.querySelector('.monitor');
  side.querySelector('h2').textContent='像素取样';
  side.querySelectorAll('.dial,.toggle').forEach(e=>e.hidden=true);
  el('limits').insertAdjacentHTML('beforebegin',
   slider('sx','列 x',0,719,1,338)+slider('sy','行 y',0,449,1,208)+
   '<div id="equations"></div>');
  el('result').style.cursor='crosshair';
 }
 el('number').value=session.answer??'';
 form.onsubmit=e=>{
  e.preventDefault();const raw=el('number').value.trim(),ok=raw!==''&&Math.abs(Number(raw)-expected)<.00001;
  if(!raw||!Number.isFinite(Number(raw))){el('feedback').textContent='请输入数值。';return}
  learning.answer('work',unit.key,ok,task,raw,solution,unit.topic);
  retain({answer:raw});el('feedback').textContent=ok?'✓ 正确。'+solution:'再试试。'+why;
  markDone(ok);if(!ok)el('feedback').append(' 已加入复习本。');
 };
 const canvas=el('result'),ids=['angle','dist','sun'];
 el('swap').checked=params.swap===true;
 const args=()=>[step,...ids.map(id=>+el(id).value),el('swap').checked];
 function sample(){
  const x=+el('sx').value,y=+el('sy').value,offset=4*(y*720+x);
  const pixel=canvas.getContext('2d').getImageData(x,y,1,1).data;
  el('equations').textContent='4 × ('+y+' × 720 + '+x+') = '+offset+'\nRGBA   '+pixel.join('  ');
  const node=el('focusPixel');
  node.style.left=(x+.5)/7.2+'%';node.style.top=(y+.5)/4.5+'%';
 }
 if(!step){
  const holder=document.createElement('div');holder.className='pixelLayer';canvas.before(holder);
  holder.append(canvas);holder.insertAdjacentHTML('beforeend','<i id="focusPixel"></i>');
  knobs(['sx','sy'],sample);
  canvas.onclick=e=>{
   const r=canvas.getBoundingClientRect();
   retain({sx:tune('sx',Math.floor((e.clientX-r.left)*720/r.width)),sy:tune('sy',Math.floor((e.clientY-r.top)*450/r.height))});
   sample();
  };
 }
 function render(){
  const {painted,hidden,parts}=blocks(canvas,...args());
  el('stats').textContent=step<3?['720 × 450 · RGBA 8 位','5 组顶点 · 40 个角点','60 个三角形 · 线框'][step]:'写入 '+painted+' 次　深度拒绝 '+hidden+' 次';
  el('partSource').textContent=parts[step];if(!step)sample();
 }
 el('sourceAll').textContent=blocks.toString();
 el('limits').textContent=!step?'点选画面或拖动滑杆，观察每次移动一个像素时，下标的变化。':step<3?'填充后可交换绘制顺序，光照在最后一步开启。':step<6?'对照倒序绘制的结果。最后一步可调光源。':'可独立调整相机、物体和光源。';
 function changed(){
  ids.forEach(id=>params[id]=tune(id));params.swap=el('swap').checked;
  workspaceView.write('blocks/view',params);render();
 }
 ids.forEach((id,i)=>{
  tune(id,params[id]);el(id).oninput=changed;
  el(id).disabled=step===0||(i===2&&step<6);
  el(id).closest('.dial').classList.toggle('inactive',el(id).disabled);
 });
 el('swap').disabled=step<3;el('swap').onchange=changed;
 el('default').onclick=()=>{if(!step){retain({sx:tune('sx',338),sy:tune('sy',208)});sample();return}ids.forEach(id=>el(id).value=el(id).defaultValue);el('swap').checked=false;changed()};
 el('still').onclick=()=>grab(canvas,'blocks-'+step);
 const collect=document.createElement('button');collect.id='collect';collect.className='basic collect';collect.textContent='存入作品集';el('bundle').after(collect);
 collect.onclick=()=>{if(learning.saveArt(canvas,unit,blocks.toString(),args()))collect.textContent='✓ 已存入作品集'};
 el('bundle').onclick=()=>{
  const article=buildSteps.map((s,i)=>'<option value="'+i+'">'+(i+1)+' · '+workList.filter(r=>r.mode==='build')[i].name+'</option>').join('');
  saveFile('blocks.html',`<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>从零写渲染器</title>
<style>body{background:#112530;color:white;max-width:900px;margin:5vh auto;padding:10px;font:16px/1.8 sans-serif}canvas{display:block;width:100%}select,button{font:inherit}label{display:inline-block;margin:8px}</style>
<select>${article}</select><canvas width="720" height="450"></canvas><div></div><label><input type="checkbox">倒序绘制</label>
<script>
${blocks.toString()}
const cfg=${JSON.stringify(args())},sel=document.querySelector('select');
const draw=()=>blocks(document.querySelector('canvas'),...cfg);
sel.value=cfg[0];sel.onchange=()=>{cfg[0]=+sel.value;draw()};
[['旋转',-180,180,1],['距离',6,12,.1],['灯光',-180,180,1]].forEach(([name,min,max,step],i)=>{
 const l=document.createElement('label'),r=document.createElement('input');
 Object.assign(r,{type:'range',min,max,step,value:cfg[i+1]});
 r.oninput=()=>{cfg[i+1]=+r.value;draw()};l.append(name,r);document.querySelector('div').append(l);
});
const flip=document.querySelector('[type=checkbox]');flip.checked=cfg[4];flip.onchange=()=>{cfg[4]=flip.checked;draw()};draw();
</script></html>`,'text/html');
 };
 render();
}
