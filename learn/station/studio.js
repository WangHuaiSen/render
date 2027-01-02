'use strict';
const $=id=>document.getElementById(id);
const paths={
 note:'M5 3h14v18H5z M3 7h4 M3 12h4 M3 17h4 M10 8h5 M10 12h5',
 write:'M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8 M9 15l1-4L19 2l3 3-9 9z',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
 list:'M4 6h16M4 12h16M4 18h16',x:'M5 5l14 14M5 19L19 5',
 expand:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
 shrink:'M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5',
 reset:'M4 4v6h6 M4 10a8 8 0 1 1 1.8 7.5',
 left:'M20 12H4m6-6-6 6 6 6',right:'M4 12h16m-6-6 6 6-6 6',down:'M6 9l6 6 6-6',
 check:'M4 12l5 5L20 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',
 cube:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5',
 brush:'M10 14C13 8 20 2 22 2c0 3-6 10-12 13 M10 15c2 5-4 7-8 6 4-2 1-6 5-7q2-1 3 1z',
 box:'M3 7h18v14H3z M7 7V4h10v3 M3 12h18 M10 12v2h4v-2',
 layers:'M12 3l10 5-10 5L2 8z M2 12l10 5 10-5M2 16l10 5 10-5',
 theory:'M12 6C9 3 5 4 2 4v15q7-1 10 2 3-3 10-2V4c-3 0-7-1-10 2z M12 6v15',
 code:'M7 6l-6 6 6 6 M17 6l6 6-6 6 M14 3l-4 18',
 quiz:'M9 3h6v4H9z M9 5H5v16h14V5h-4 M9 14l2 2 4-5',
 link:'M8 16l8-8 M9 8l3-3a5 5 0 1 1 7 7l-3 3 M15 16l-3 3a5 5 0 1 1-7-7l3-3'
};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const number=l=>String(course.indexOf(l)+1).padStart(2,'0');
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const storage='render.station.v1',find=id=>course.find(l=>l.id===id);
let saved=true,state={notes:{},done:[],last:''},track='全部',current,tab=0,swatch=0,closed=new Set(),filtered=[],values=[],responses={};
function valid(data){
 return data&&data.notes&&typeof data.notes==='object'&&!Array.isArray(data.notes)&&
 Object.entries(data.notes).every(([k,v])=>find(k)&&typeof v==='string')&&
 Array.isArray(data.done)&&data.done.every(id=>find(id))&&(!data.last||find(data.last));
}
const labStore=studyStore(storage,()=>({notes:{},done:[],last:''}),valid,find,data=>{
 state=data;
 catalog();
 if($('notes').open){
  records();
  if(labStore.conflict(current.id))$('saved').textContent='两份笔记均已保留，重新打开可核对';
 }
});
state=labStore.load();
function rememberLab(){
 const view={values,tab,swatch,answer:responses[current.id]};
 if(current.id==='particles')view.paused=paint.paused();
 workspaceView.write('lab/'+current.id,view);
}
function save(){
 saved=labStore.save(state);
 $('status').textContent=saved?'进度与笔记已保存在本机':'浏览器未允许本地存储。关闭页面前，请在「我的笔记」中导出备份。';
 $('saved').textContent=saved?(labStore.conflict(current.id)?'两份笔记均已保留，重新打开可核对':'已保存到本机'):'仅当前页面有效，请导出';
}
function catalog(){
 const q=$('search').value.trim().toLowerCase();
 $('tracks').innerHTML=['全部','图形学','渲染','TA'].map(t=>'<button aria-pressed="'+(t===track)+'">'+t+'</button>').join('');
 $('progress').innerHTML='<strong>'+state.done.length+'</strong> / '+course.length;
 document.querySelector('progress').value=state.done.length;
 const terms=stationSearch.tokens(q);
 filtered=stationSearch.rank(course.filter(l=>track==='全部'||l.track===track),l=>stationSearch.labScore(l,terms));
 $('catalog').innerHTML=groups.map(([name,shape],i)=>{
  const items=filtered.filter(l=>l.group===i);
  if(!items.length)return '';
  const opened=!closed.has(i);
  return '<section class="group"><button data-index="'+i+'" aria-expanded="'+opened+'">'+icon(shape)+name+icon('down')+'</button><div '+(opened?'':'hidden')+'>'+
   items.map(l=>'<a class="unit" href="#'+l.id+'" '+(l===current?'aria-current="page"':'')+'><span>'+number(l)+'</span>'+l.title+(state.done.includes(l.id)?icon('check'):'')+'</a>').join('')+'</div></section>';
 }).join('')||'<p>没找到相关课程。</p><button class="link" id="clear">清除筛选</button>';
 const list=filtered.includes(current)?[...filtered].sort((a,b)=>a.group-b.group):course,idx=list.indexOf(current);
 const next=list[idx+1];
 $('prev').disabled=idx===0;
 $('prev').onclick=()=>go(list[idx-1]);
 $('next').innerHTML=next?'下一课 · '+next.title+icon('right'):'返回学习目录'+icon('list');
 $('next').onclick=next?()=>go(next):()=>{clearFilters();$('side').scrollTop=0;openSide();$('search').focus()};
 const done=state.done.includes(current.id);
 $('done').innerHTML=icon('check')+(done?'已完成':'标记完成');
 $('done').setAttribute('aria-pressed',done);
 $('done').title=done?'取消完成标记':'标记本课已完成';
}
function clearFilters(){track='全部';$('search').value='';closed.clear();catalog()}
$('search').oninput=()=>{closed.clear();catalog()};
$('tracks').onclick=e=>{if(e.target.matches('button')){track=e.target.textContent;closed.clear();catalog()}};
$('catalog').onclick=e=>{
 const el=e.target.closest('button,a');if(!el)return;
 if(el.id==='clear')return clearFilters();
 if(el.tagName==='A'){closeSide();return}
 const idx=+el.dataset.index;
 if(closed.has(idx))closed.delete(idx);else closed.add(idx);
 el.setAttribute('aria-expanded',!closed.has(idx));el.nextElementSibling.hidden=closed.has(idx);
};
$('done').onclick=()=>{
 const id=current.id;
 state.done=state.done.includes(id)?state.done.filter(k=>k!==id):[...state.done,id];
 save();catalog();
};
const small=matchMedia('(max-width:940px)');
function openSide(){
 if(!small.matches)return;
 $('side').classList.add('open');$('veil').hidden=false;$('closeSide').focus();
 document.querySelector('main').inert=true;document.querySelector('header').inert=true;
}
function closeSide(){
 $('side').classList.remove('open');$('veil').hidden=true;
 document.querySelector('main').inert=false;document.querySelector('header').inert=false;
}
small.onchange=closeSide;
$('menu').onclick=openSide;$('veil').onclick=$('closeSide').onclick=closeSide;
function display(i){
 const [,lo,hi,step,,unit]=current.controls[i],val=values[i],n=String(step).split('.')[1]?.length||0;
 if(current.id==='budget'&&!i)return 2**val+' px';
 return val.toFixed(n)+unit;
}
function update(remember=true){
 current.controls.forEach(([,lo,hi],i)=>{
  $('control'+i).style.setProperty('--pct',(values[i]-lo)/(hi-lo)*100+'%');
  $('out'+i).textContent=display(i);$('control'+i).setAttribute('aria-valuetext',display(i));
 });
 document.querySelectorAll('.swatches button').forEach((el,i)=>el.setAttribute('aria-pressed',swatch===i));
 paint.set(current.id,values,swatch);
 if(remember)rememberLab();
}
const colorNames=['陶橙','暖金','松绿','湖蓝','瓷白'];
function reset(view=null){
 values=current.controls.map(v=>v[4]);swatch=0;
 $('sliders').innerHTML=current.controls.map(([name,min,max,step,v],i)=>
  '<div><div class="row"><label for="control'+i+'">'+name+'</label><output id="out'+i+'" for="control'+i+'"></output></div><input id="control'+i+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></div>').join('')+
  (paint.shaded.includes(current.id)?'<div class="row palette">材质底色<div class="swatches">'+paint.colors.map((col,i)=>'<button style="--c:'+col+'" aria-label="'+colorNames[i]+'" title="'+colorNames[i]+'" data-color="'+i+'"></button>').join('')+'</div></div>':'');
 current.controls.forEach((_,i)=>{
  const input=$('control'+i);
  values[i]=workspaceView.range(input,view?.values?.[i]);
  input.oninput=e=>{values[i]=+e.target.value;update()};
 });
 if(paint.shaded.includes(current.id)&&Number.isInteger(view?.swatch)&&paint.colors[view.swatch])swatch=view.swatch;
 $('scene').setAttribute('aria-label',current.title+'。'+current.goal+' 可通过实验参数调节。');
 update(false);
 if(current.id==='particles'){
  const pause=view?.paused??matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(typeof pause==='boolean'&&paint.paused()!==pause)$('play').click();
 }
 if(!view)rememberLab();
}
$('reset').onclick=()=>reset();
$('legend').addEventListener('click',e=>{if(e.target.id==='play')rememberLab()});
$('sliders').onclick=e=>{if(e.target.dataset.color!==undefined){swatch=+e.target.dataset.color;update()}};
function expand(on){
 $('lab').classList.toggle('large',on);$('expand').innerHTML=icon(on?'shrink':'expand');
 $('expand').title=on?'缩小实验':'放大实验';$('expand').setAttribute('aria-label',$('expand').title);
 document.querySelectorAll('header,aside,main > :not(#lab)').forEach(el=>el.inert=on);
}
$('expand').onclick=()=>expand(!$('lab').classList.contains('large'));
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('notes').open){
  if($('side').classList.contains('open')){closeSide();$('menu').focus()}
  if($('lab').classList.contains('large'))expand(false);
 }
});
const highlights={
 "dot": [
  "拖动光源，看白点处的明暗。",
  "正面受光最亮。夹角增至 60°，白点的直射漫反射降至一半，90° 时归零。"
 ],
 "camera": [
  "拉远相机，再调视场角。",
  "视场角不变时，同一平面到相机的距离翻倍，画面中的宽度减半。"
 ],
 "raster": [
  "放大网格，比较三角形的斜边。",
  "一个像素里有 4 个采样点，只有 1 个落在三角形内，覆盖率就是 25%。"
 ],
 "depth": [
  "交换深度，观察两块重叠的地方。",
  "这里深度值越小越靠前。两者相等时，先画的橙色留下。"
 ],
 "uv": [
  "转动偏移，观察球面接缝和两极。",
  "UV 决定从纹理的哪个位置取色。靠近两极时，同样多的格子挤在更短的弧上。"
 ],
 "rough": [
  "调高粗糙度，看高光怎样散开。",
  "表面越粗糙，微小表面的朝向越分散。高光因此变宽，峰值降低。"
 ],
 "sample": [
  "增加采样数，再切换随机种子。",
  "圆内点数的比例可以估算面积比。独立样本增加到 4 倍，标准误差通常减半。"
 ],
 "shadow": [
  "加宽光源，看阴影边缘怎样变化。",
  "只看得到部分光源的区域叫半影。其他条件相同时，光源越宽，过渡带越宽。"
 ],
 "color": [
  "把饱和度调到零，再切换底色。",
  "在线性 sRGB 中，绿色通道的亮度权重约为红色的 3.4 倍。相同通道强度下，纯绿转灰更亮。"
 ],
 "toon": [
  "减少色阶，再调亮部面积。",
  "把连续亮度分段，每一段只用一种明度。两档色阶就能得到清晰的明暗分界。"
 ],
 "dissolve": [
  "提高阈值，看亮边沿哪里移动。",
  "噪声低于阈值的地方被裁掉。刚高于阈值的一小段保留下来，形成亮边。"
 ],
 "particles": [
  "固定发射速率，把粒子寿命翻倍。",
  "持续发射达到稳定状态后，若没有额外销毁，寿命翻倍会让同屏粒子数大约翻倍。"
 ],
 "normal": [
  "把凹凸强度调到零，再慢慢加大。",
  "法线贴图改变光照计算用的法线。凹凸感变强时，球的轮廓仍然是圆的。"
 ],
 "instance": [
  "调节父材质，看哪颗球保持不变。",
  "A 和 C 跟随父级粗糙度。B 有独立设置，父级的改动不会影响它的粗糙度。"
 ],
 "pixels": [
  "移动探针，找出像素的内存地址。",
  "按行存储时，先跳过整行，再数列。每行 16 个像素，坐标 (5, 3) 对应下标 53。"
 ],
 "budget": [
  "调整贴图尺寸，把显存控制在 128 MiB 内。",
  "宽和高同时翻倍，像素数就是原来的 4 倍。相同格式下，基础层的显存占用也变为 4 倍。"
 ],
 "lights": [
  "切换分块数量，数一数中央块里的灯。",
  "只计算影响范围碰到当前块的灯。块越小，候选灯通常越少，建表也更费时。"
 ],
 "ao": [
  "拉近两面墙，看地面还能看到多少天空。",
  "墙挡住的方向越多，地面接收到的环境光就越少。橙色射线表示被墙拦住的方向。"
 ],
 "history": [
  "调高重投影误差，观察叶片边缘。",
  "上一帧的位置没对齐，旧轮廓就会混进新画面。历史权重越高，重影越明显。"
 ],
 "bloom": [
  "调高阈值，对比光环和周围的光晕。",
  "把超过阈值的亮部模糊后叠回原图，就得到泛光。阈值越高，参与扩散的亮部越少。"
 ]
};
const tabs=[['theory','原理'],['code','代码'],['quiz','练习'],['link','资料']];
$('tabs').innerHTML=tabs.map(([shape,title],i)=>'<button data-tab="'+i+'">'+icon(shape)+title+'</button>').join('');
$('tabs').onclick=e=>{const t=e.target.closest('button');if(t){tab=+t.dataset.tab;article();rememberLab()}};
function article(){
 const l=current,body=$('lesson');
 $('tabs').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',i===tab));
 const local='<a class="link" href="../'+l.path+'">'+l.link+icon('right')+'</a>';
 if(tab===0){
  const formula=escapeHTML(l.formula).split('     ').map(s=>'<span>'+s+'</span>').join('');
  body.innerHTML='<div class="digest"><div><h2>'+l.question+'</h2><p>'+highlights[l.id][1]+'</p></div>'+
   '<div class="equation">'+formula+'</div></div>'+
   '<details data-expand class="disclose"><summary>原理与示例</summary><div class="prose"><p>'+l.text+'</p><p>'+l.example+'</p>'+local+'</div></details>';
 }else if(tab===1){
  body.innerHTML='<div class="row"><h2>'+l.lang+' · 核心片段</h2><button id="copy">复制代码</button></div><pre><code>'+escapeHTML(l.code)+'</code></pre><p>'+l.walk+'</p>'+local;
  $('copy').onclick=async e=>{
   const btn=e.currentTarget;
   try{await navigator.clipboard.writeText(l.code);btn.textContent='已复制'}catch{
    const range=document.createRange();range.selectNodeContents(body.querySelector('code'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
    btn.textContent='已选中，请手动复制';
   }
  };
 }else if(tab===2){
  body.innerHTML='<h2>动手试试</h2><p>'+l.task+'</p><details><summary>对照实验结果</summary><p>'+l.check+'</p></details><h3>自测　'+l.quiz+'</h3>'+l.options.map((o,i)=>'<button class="option" data-answer="'+i+'">'+'ABC'[i]+'　'+o+'</button>').join('')+'<p id="answer" role="status"></p>';
  const extra=fieldwork[l.id];
  if(extra){
   const [title,first,second,criteria]=extra;
   body.insertAdjacentHTML('beforeend','<details class="assignment disclose" data-expand><summary>'+title+'</summary><ol><li>'+first+'</li><li>'+second+'</li></ol><p><b>验收目标　</b>'+criteria+'</p>'+local+'</details>');
  }
  const show=i=>{
   const yes=i===l.answer;
   $('answer').textContent=(yes?'回答正确。':'再试一次。')+l.why;$('answer').classList.toggle('good',yes);
   body.querySelectorAll('.option').forEach((button,j)=>button.setAttribute('aria-pressed',j===i));
  };
  body.querySelectorAll('.option').forEach(el=>el.onclick=()=>{const pick=+el.dataset.answer;show(responses[l.id]=pick);rememberLab();
    learning.answer('lab',l.id,pick===l.answer,l.quiz,l.options[pick],l.options[l.answer]+'。'+l.why,deepLessons[l.id][0].slice(0,5));
    if(pick!==l.answer)$('answer').append(' 已加入复习本。')});
  if(l.id in responses)show(responses[l.id]);
 }else{
  body.innerHTML='<h2>站内课程</h2>'+local+'<h3>外部资料</h3>'+[...l.refs].map(key=>{
   const [name,url,intro]=sources[key];return '<a class="link" target="_blank" rel="noopener noreferrer" href="'+url+'">'+name+' ↗</a><p>'+intro+'</p>';
  }).join('');
 }
 reading.apply(body);
}
function records(){
 $('records').replaceChildren();
 for(const l of course){
  if(!state.notes[l.id])continue;
  const btn=document.createElement('button'),snippet=document.createElement('small');
  btn.textContent=number(l)+'　'+l.title;snippet.textContent=state.notes[l.id];btn.append(snippet);
  btn.onclick=()=>{if(l!==current){history.pushState(null,'','#'+l.id);render()}edit()};
  $('records').append(btn);
 }
}
function edit(){
 $('noteTitle').textContent=number(current)+'　'+current.title;
 labStore.bind($('memo'),current.id);records();
 $('saved').textContent=!saved?'仅当前页面有效，请导出':labStore.conflict(current.id)?'两份笔记已保留，可在这里合并':'已保存到本机';
 if(!$('notes').open)$('notes').showModal();
 $('memo').focus();
}
$('book').onclick=$('write').onclick=()=>{$('fileStatus').textContent='';edit()};
$('close').onclick=()=>$('notes').close();
$('memo').oninput=()=>{
 if($('memo').value.trim())state.notes[current.id]=$('memo').value;else delete state.notes[current.id];
 save();records();
};
$('capture').onclick=()=>{
 const log=current.controls.map(([label],i)=>label+' '+display(i));
 if(paint.shaded.includes(current.id))log.push(colorNames[swatch]);
 $('memo').value+=($('memo').value?'\n':'')+log.join('，')+' → '+$('readout').innerText.replace(/\n/g,' ')+'\n';
 $('memo').oninput();$('memo').focus();
};
$('backup').onclick=()=>{
 labStore.refresh();
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
 a.download='渲染自习室-学习记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
$('restore').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const data=JSON.parse(await f.text());if(!valid(data))throw new Error();
  state.done=[...new Set([...state.done,...data.done])];
  for(const [key,n] of Object.entries(data.notes)){
   if(!state.notes[key])state.notes[key]=n;
   else if(!state.notes[key].includes(n))state.notes[key]+='\n\n'+n;
  }
  save();catalog();edit();$('fileStatus').textContent='已合并进度和笔记，保留了原有内容。';
 }catch{$('fileStatus').textContent='无法读取备份，请选择工作站导出的 JSON 文件。'}
 e.target.value='';
};
function go(l){if(l)location.hash=l.id}
const deepLessons={
 dot:['02-02 点乘与夹角','06-02 Lambert 漫反射','light'],
 camera:['02-06 齐次坐标','04-02 裁剪与透视除法','raster'],
 raster:['02-10 重心坐标','04-03 光栅化与覆盖','raster'],
 depth:['04-04 深度与混合','07-02 球体求交','raster'],
 uv:['05-04 纹理与采样器','04-06 透视正确插值','raster'],
 rough:['06-07 微表面分布 D','06-08 几何遮蔽 G'],
 sample:['07-06 蒙特卡洛积分','07-07 重要性采样'],
 shadow:['03-07 软硬边与光源尺寸','07-04 阴影射线','light'],
 color:['03-09 线性工作流','03-11 曝光对照','light'],
 toon:['03-02 明度与素描','10-04 卡通明暗'],
 dissolve:['05-08 程序噪声','10-10 溶解与烧边','burn'],
 particles:['11-02 连续与瞬时发射','11-03 生命周期曲线'],
 normal:['10-02 切线空间法线','12-04 高低模烘焙'],
 instance:['09-03 UE5 材质节点','10-01 材质分层','burn'],
 pixels:['01-02 数组与行跨度','01-10 调试越界','raster'],
 budget:['13-04 显存与带宽','12-12 批量校验与回退'],
 lights:['08-05 前向与延迟','16-10 渲染开发模拟题'],
 ao:['08-07 SSAO 与 SSR','16-08 系统设计追问'],
 history:['08-10 TAA 与抖动','15-07 时序超分辨率'],
 bloom:['08-12 后处理与色调映射','03-11 曝光对照','burn']
};
function connectLessons(id){
 const [first,second,project]=deepLessons[id];
 const names={raster:'光栅化',light:'光线追踪',burn:'TA 溶解'};
 $('goDeeper').innerHTML='<b>相关练习</b>'+[first,second].map(entry=>'<a href="atlas.html#topic/'+entry.slice(0,5)+'">'+entry.slice(6)+'</a>').join('')+
  (project?'<a href="practicum.html#'+project+'">像素实战 · '+names[project]+' →</a>':'')+workLinks('lab',id);
}
function render(){
 const [target,intent]=location.hash.slice(1).split('/'),route=find(target);
 current=route||find(state.last)||course[0];closed.delete(current.group);
 const view=workspaceView.read('lab/'+current.id);
 tab=Number.isInteger(view.tab)&&tabs[view.tab]?view.tab:0;
 if(Number.isInteger(view.answer)&&current.options[view.answer]!==undefined)responses[current.id]=view.answer;
 learning.visit('lab',current.id,current.title);
 if(intent==='redo'){tab=2;delete responses[current.id]}
 if(!route||intent)history.replaceState(null,'','#'+current.id);
 if($('lab').classList.contains('large'))expand(false);
 state.last=current.id;save();
 $('title').textContent=current.title;document.title=current.title+' · 学习工作站';
 $('category').textContent='第 '+number(current)+' 课　/　'+groups[current.group][0];
 $('duration').innerHTML=icon('clock')+'约 '+current.time+' 分钟';
 $('goal').innerHTML=purpose.lab(current);reading.apply($('goal'));
 catalog();reset(view);article();connectLessons(current.id);window.scrollTo(0,0);
 if(intent==='redo')$('tabs').scrollIntoView({block:'start'});
 if($('notes').open||intent==='notes')edit();
 const active=$('catalog').querySelector('[aria-current]');
 if(active){const box=active.getBoundingClientRect(),side=$('side').getBoundingClientRect();
  const start=$('side').querySelector('.sideTop').getBoundingClientRect().bottom;
  if(box.bottom>Math.min(side.bottom,innerHeight)-16||box.top<start+36)$('side').scrollTop+=box.top-start-98}
}
window.onhashchange=render;
render();
