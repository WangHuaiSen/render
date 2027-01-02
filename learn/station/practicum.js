'use strict';
const byId=id=>document.getElementById(id);
const canvas=byId('preview'), ids=Object.keys(projects);
let project, key, step, px, py, pixel, image, frame;
const compact=n=>typeof n==='number'?String(+n.toFixed(4)):n;
function rememberProject(){
 workspaceView.write('pixel/'+key,{...settings(),px,py});
}
function probe(){
 const info={};
 pixel((px+.5)/canvas.width,(py+.5)/canvas.height,info);
 const i=4*(py*canvas.width+px);
 const rgb=[...image.data.slice(i,i+3)].join(', ');
 byId('coords').textContent='('+px+', '+py+')';
 byId('sample').style.background='rgb('+rgb+')';
 byId('pixel').textContent=rgb;
 byId('target').style.left=100*(px+.5)/canvas.width+'%';
 byId('target').style.top=100*(py+.5)/canvas.height+'%';
 byId('probe').replaceChildren();
 for(const [label,v] of Object.entries(info)){
  const dt=document.createElement('dt'),dd=document.createElement('dd');
  dt.textContent=label;
  dd.textContent=Array.isArray(v)?v.map(compact).join(' / '):compact(v);
  byId('probe').append(dt,dd);
 }
}
function settings(){
 return {a:+byId('a').value,b:+byId('b').value,step,fault:byId('fault').checked};
}
function program(){
 const setup='const settings = '+JSON.stringify(settings(),null,2)+';';
 const call="drawFrame(document.getElementById('preview'), "+project.make.name+"(settings));";
 return [setup,project.make.toString(),drawFrame.toString(),call].join('\n\n');
}
function render(){
 cancelAnimationFrame(frame);
 pixel=project.make(settings());
 image=drawFrame(canvas,pixel);
 byId('sourceText').textContent=program();
 probe();
}
function adjust(){
 for(const id of ['a','b']){
  const r=byId(id);
  byId(id+'Value').textContent=r.value;
  r.style.setProperty('--pct',100*(r.value-r.min)/(r.max-r.min)+'%');
 }
 cancelAnimationFrame(frame);
 frame=requestAnimationFrame(render);
}
const guide={
 raster:['移动取样点，检查谁遮住了谁。','三个权重都不小于零，像素就在三角形内或边上。浅黄表示两层重叠。','两层同时覆盖时，留下距离更小的那层。图中越近的区域越亮。','先用顶点距离修正权重，再混合 UV。试着跳过这一步，观察格子怎样变形。'],
 light:['点选阴影里的地面，检查光线能否到达。','同一条射线上，最近的有效交点决定你看见的表面。','用红、绿、蓝分别显示法线的 X、Y、Z 分量。地面朝上，所以绿色最亮。','球若挡在地面和灯之间，即使地面朝向灯，也收不到这盏灯的直射光。'],
 burn:['调整阈值，看徽章从哪一侧开始消失。','大块噪声控制轮廓，小颗粒补充细节。三个尺度叠在一起，边缘更自然。','右侧的值更小，先被裁掉。白色代表仍然可见的部分。','只给切口内侧上色。改变烧边宽度会改变亮带，不会改变轮廓。']
};
function showStage(index){
 step=index;
 if(step!==2)byId('fault').checked=false;
 byId('takeaway').textContent=guide[key][step+1];
 const [,question,math,reason,verify]=project.stages[index];
 for(const [id,text] of Object.entries({question,math,reason,verify}))byId(id).textContent=text;
 [...byId('stages').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
 for(const [i,id] of ['a','b'].entries()){
  const param=byId(id), active=project.controls[i][5]<=step+1;
  param.disabled=!active;
  param.parentElement.title=active?'':'这个参数在后续步骤中使用';
  param.parentElement.style.opacity=active?'1':'.55';
 }
 render();
}
function openProject(reset=false){
 key=ids.includes(location.hash.slice(1))?location.hash.slice(1):ids[0];
 project=projects[key];learning.visit('pixel',key,project.title);
 document.querySelectorAll('.switch a').forEach(a=>{
  if(a.hash==='#'+key)a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current');
 });
 document.title=project.title+' · 像素实战';
 byId('projectTitle').textContent=project.title;
 byId('caseIntro').textContent={raster:'近处和远处的棋盘格应该有透视变化。为什么转一下镜头，格子却在表面游动？',light:'地面正对灯光，小球下方却应该是暗的。只算朝向会漏掉哪一步？',burn:'徽章消失时，亮边应该紧贴还没消失的部分。怎样让它不被一起裁掉？'}[key];
 byId('brief').innerHTML='<span class="quickOnly"></span><span class="fullOnly"></span>';
 byId('brief').firstChild.textContent=guide[key][0];
 byId('brief').lastChild.textContent=project.brief;
 byId('why').textContent=project.debug;
 byId('transfer').textContent=project.transfer;
 byId('bug').querySelector('span').textContent='模拟故障 · '+project.issue;
 byId('fault').checked=false;
 byId('controls').innerHTML=project.controls.map(([name,min,max,inc,val],i)=>{
  const id=i?'b':'a';
  return '<div><div class="row"><label for="'+id+'">'+name+'</label><output for="'+id+'" id="'+id+'Value"></output></div>'+
   '<input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+inc+'" value="'+val+'"></div>';
 }).join('');
 byId('stages').replaceChildren();
 project.stages.forEach(([name],i)=>{
  const btn=document.createElement('button');
  btn.innerHTML='<small>0'+(i+1)+'</small>'+name;btn.onclick=()=>{showStage(i);rememberProject()};
  byId('stages').append(btn);
 });
 byId('tasks').innerHTML=project.tasks.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('');
 byId('links').innerHTML=project.topics.map(([id,name])=>'<a href="atlas.html#topic/'+id+'">'+name+' ↗</a>').join('');
 byId('workLinks').innerHTML={raster:['build/buffer','debug/weave'],light:['math/dot','debug/shadow'],burn:['shader/burn','ta/burn']}[key].map(path=>{
  const unit=workList.find(item=>item.key===path);
  return '<a href="'+unit.href+'">'+unit.category+' · '+unit.name+' ↗</a>';
 }).join('');
 const next=ids[(ids.indexOf(key)+1)%ids.length];
 byId('nextProject').href='#'+next;
 byId('nextProject').textContent=projects[next].title+' →';
 byId('source').open=false;reading.apply();
 const view=reset?{}:workspaceView.read('pixel/'+key);
 [px,py]=project.pick;
 if(Number.isInteger(view.px)&&view.px>=0&&view.px<canvas.width)px=view.px;
 if(Number.isInteger(view.py)&&view.py>=0&&view.py<canvas.height)py=view.py;
 for(const id of ['a','b'])workspaceView.range(byId(id),view[id]);
 byId('fault').checked=view.fault===true;
 adjust();showStage([0,1,2].includes(view.step)?view.step:2);
 if(byId('fault').checked)byId('debugInfo').open=true;
}
canvas.addEventListener('click',e=>{
 const rect=canvas.getBoundingClientRect();
 px=Math.min(canvas.width-1,Math.max(0,Math.floor((e.clientX-rect.left)*canvas.width/rect.width)));
 py=Math.min(canvas.height-1,Math.max(0,Math.floor((e.clientY-rect.top)*canvas.height/rect.height)));
 probe();rememberProject();
});
canvas.addEventListener('keydown',e=>{
 const offset={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(!offset)return;
 e.preventDefault();
 px=Math.max(0,Math.min(canvas.width-1,px+offset[0]));
 py=Math.max(0,Math.min(canvas.height-1,py+offset[1]));
 probe();rememberProject();
});
byId('controls').oninput=()=>{adjust();rememberProject()};
byId('fault').onchange=()=>{showStage(2);rememberProject();byId('debugInfo').open=byId('fault').checked||document.documentElement.dataset.view==='full'};
byId('default').onclick=()=>{openProject(true);rememberProject()};
byId('recenter').onclick=()=>{[px,py]=project.pick;probe();rememberProject()};
byId('download').onclick=()=>{
 const html='<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>'+project.title+'</title><style>body{margin:5% auto;width:min(92%,850px);background:#11242b;color:#ecf1ec;font:16px/1.6 sans-serif}canvas{width:100%}button{cursor:pointer;font:inherit}label{display:block;margin:12px 0}input{accent-color:#fa8954}</style>'+
  '<h2>'+project.title+'</h2><canvas id="preview" width="500" height="300"></canvas>'+
  project.controls.map(([name,min,max,inc],i)=>'<label>'+name+' <input type="range" id="'+(i?'b':'a')+'" min="'+min+'" max="'+max+'" step="'+inc+'"><output></output></label>').join('')+
  '<select aria-label="步骤" id="stage">'+project.stages.map(([s])=>'<option>'+s+'</option>').join('')+'</select>'+
  '<label><input type="checkbox" id="fault">'+project.issue+'（第 3 步生效）</label><script>\n'+program()+'\n'+
  'const get=id=>document.getElementById(id);\n'+
  'for(const k of ["a","b"]){const r=get(k);r.value=settings[k];r.nextElementSibling.value=r.value;'+
  'r.oninput=()=>{settings[k]=+r.value;r.nextElementSibling.value=r.value;refresh()}}\n'+
  'get("stage").selectedIndex=settings.step;get("stage").onchange=e=>{settings.step=e.target.selectedIndex;refresh()};\n'+
  'get("fault").checked=settings.fault;get("fault").onchange=e=>{settings.fault=e.target.checked;refresh()};\n'+
  'function refresh(){drawFrame(get("preview"),'+project.make.name+'(settings))}\n</script></html>';
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='像素实战-'+project.title+'.html';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
};
window.addEventListener('hashchange',()=>{openProject();window.scrollTo(0,0)});
openProject();
