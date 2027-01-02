'use strict';
const get=id=>document.getElementById(id);
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const catalogue=new Map();
let group=0,idx=0,heading='';
for(const line of [chaptersText,graphicsText,artText,applicationText].join('\n').split('\n')){
 if(!line.trim())continue;
 if(line.startsWith('@')){heading=line.slice(1).split('|')[0];group++;idx=0;continue}
 const id=[group,++idx].map(v=>String(v).padStart(2,'0')).join('-');
 catalogue.set(id,{id,title:line.split('|')[0],heading});
}
const content=get('content'),message=get('message');
const date=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
function download(name,data,type='text/plain'){
 const a=document.createElement('a');
 a.download=name;a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:type+';charset=utf-8'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000);
}
// Orthographic wireframe, generated locally so the overview works offline.
function drawOrbit(){
 const c=get('wire').getContext('2d');
 c.scale(2,2);c.translate(192,110);c.rotate(-.32);
 for(let x=-240;x<235;x+=18)for(let y=-210;y<200;y+=18){
  c.fillStyle='#cff8ed30';c.fillRect(x,y,1.4,1.4);
 }
 const faces=[],n=56,m=20,tau=2*Math.PI;
 function point(i,j){
  const a=i*tau/n,b=j*tau/m,r=107+34*Math.cos(b),h=29*Math.sin(3*a)+34*Math.sin(b);
  return [r*Math.cos(a),r*Math.sin(a)*.55+h*.835,h*.55-r*Math.sin(a)*.835];
 }
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const pts=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
  faces.push({pts,d:pts.reduce((s,p)=>s+p[2]/4,0),i});
 }
 for(const {pts,d,i} of faces.sort((a,b)=>a.d-b.d)){
  c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();
  const light=Math.min(1,.43+d/310);
  c.fillStyle='hsl(172,46%,'+(11+light*15)+'%)';c.fill();
  c.lineWidth=.9;c.strokeStyle=i>43&&i<50?'#ffc08c':'rgba(144,239,212,'+(.13+light)+')';c.stroke();
 }
}
function row(label,hint,href){
 return `<a class="hubRow" href="${safe(href)}"><div><b>${safe(label)}</b><small>${safe(hint)}</small></div><span>→</span></a>`;
}
function overview(){
 const {map,labs,hot}=archive.summaries(),outside=learning.external(),tries=learning.attempts();
 const weak=outside.filter(r=>!r.pass).map(r=>({title:learning.linkedTitle(r),hint:r.question,href:r.href}));
 for(const [id,status] of Object.entries(map.drills))if(status==='retry'){
  const item=catalogue.get(id);
  weak.push({title:item.title,hint:item.heading+' · 换值练习',href:learning.link('atlas',id,true)});
 }
 const recent=learning.rows('recent/').map(r=>{
  const [,kind,...parts]=r.key.slice(learning.prefix.length).split('/'),id=parts.join('/');
  return {name:r.name,id,kind,href:learning.link(kind,id),when:r.when};
 });
 const labels={guide:'项目导学',hot:'力扣热题',work:'进阶工坊',lab:'互动实验',pixel:'像素实战',atlas:'知识地图'};
 const start=recent[0]||(labs.last?{kind:'lab',name:course.find(l=>l.id===labs.last)?.title,href:learning.link('lab',labs.last)}:
  {kind:'atlas',id:map.last,name:catalogue.get(map.last).title,href:learning.link('atlas',map.last)});
 const last=learning.read(learning.view+'lastPath',{});
 if(start.kind==='atlas'&&start.id===last.id&&Number.isInteger(last.index))start.href+='/path/'+last.index;
 const steps=workList.filter(w=>learning.complete(w.key)).length;
 const counts=[['知识点掌握',map.done.length,catalogue.size,'atlas.html'],['互动实验',labs.done.length,course.length,'index.html'],['工坊练习',steps,workList.length,'workshop.html'],['力扣热题',hot.done.length,hotIndex.length,'hot.html']];
 const topics=[...catalogue.values()];
 const retryRows=weak.slice(0,3).map(w=>row(w.title,w.hint,w.href)).join('');
 const weights=new Map();
 for(const a of tries){
  if(!a.errors||!catalogue.has(a.topic))continue;
  weights.set(a.topic,(weights.get(a.topic)||0)+a.errors);
 }
 const review=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([id,n])=>row(catalogue.get(id).title,'累计答错 '+n+' 次 · '+catalogue.get(id).heading,learning.link('atlas',id))).join('');
 const completed=projectGuide.lessons.filter(l=>learning.read(learning.prefix+'answer/guide/'+l.id,{})?.pass).length;
 const upcoming=projectGuide.lessons.find(l=>!learning.read(learning.prefix+'answer/guide/'+l.id,{})?.pass);
 const guideRow=row('项目导学　'+completed+' / '+projectGuide.lessons.length,upcoming?'下一课 · '+upcoming.name:'全部课程已答对，可重看项目','guide.html#'+(upcoming?.id||'clear'));
 const routes=learningPaths.map(([name,, ,phases],n)=>{
  const sequence=phases.flatMap(p=>p[2].split(' ')),next=sequence.find(id=>!map.done.includes(id));
  return row(name,next?'下一项 · '+catalogue.get(next).title:'已掌握本路线全部知识点',next?'atlas.html#topic/'+next+'/path/'+n:'atlas.html#routes/'+n);
 }).join('');
 const next=topics.find(t=>!map.done.includes(t.id)&&t.id!==start.id);
 content.innerHTML=`<div class="hubTop"><section class="resume">
 <div><small>${recent.length?'接着上次学':'进入课程'}　/　${labels[start.kind]}</small><h2>${safe(start.name)}</h2>
 <a href="${safe(start.href)}">${recent.length?'继续学习':'打开课程'}　→</a></div>
 <canvas id="wire" width="768" height="440" aria-hidden="true"></canvas></section>
 <section class="metrics">${counts.map(([label,count,total,href])=>`<a href="${href}"><div class="row"><b>${label}</b><span>${count} <small>/ ${total}</small></span></div><progress max="${total}" value="${count}" aria-label="${label}"></progress></a>`).join('')}</section></div>
 <div class="hubGrid">
 <section><div class="row"><h2>待重做 <em>${weak.length}</em></h2><a href="atlas.html#review">复习本 →</a></div>
 ${retryRows||'<p>还没有待重做的题。下次答错时，可在这里回到原题。</p>'+(next?row(next.title,'下一个未掌握的知识点',learning.link('atlas',next.id)):'')}</section>
 <section><div class="row"><h2>按路线继续</h2><a href="atlas.html#routes">全部路线 →</a></div>${guideRow}${routes}</section>
 <section><h2>容易出错的知识点</h2>${review||'<p>根据实际答题记录统计，重做答对后仍保留历史次数。</p>'}</section>
 <section><h2>最近学习</h2>${recent.slice(0,4).map(r=>row(r.name,labels[r.kind]+' · '+date(r.when),r.href)).join('')||'<p>打开知识点、实验、热题或工坊后会自动记录。</p>'}</section>
 </div>`;
 drawOrbit();
}
function works(){
 const entries=learning.rows('art/'),ids=workList.filter(r=>r.mode==='shader');
 const saved=ids.map(r=>[r,learning.rows('code/'+r.id+'/')]).filter(([r,rows])=>rows.length||learning.raw(learning.code+r.id)!==null);
 content.innerHTML=`<div class="row sectionTitle"><h2>已保存作品 <em>${entries.length}</em></h2><a href="workshop.html">进入工坊 →</a></div>
 <div class="gallery"></div><section class="drafts"><h2>代码草稿与版本</h2>
 ${saved.map(([r,rows])=>row(r.name,(rows.length||1)+' 个保存版本'+(rows.length?' · '+date(rows[0].when):''),r.href)).join('')||'<p>修改 Shader 后会自动保存草稿。进入编辑器，点「版本」对照过去的改动。</p>'}</section>`;
 const {map,labs,hot}=archive.summaries();
 const notes=Object.entries(hot.notes).map(([id,n])=>row('力扣 · '+hotById.get(id).title,n,'hot.html#'+id+'/notes')).join('')+
 Object.entries(labs.notes).map(([id,n])=>row(course.find(l=>l.id===id)?.title,n,'index.html#'+id+'/notes')).join('')+
 Object.entries(map.notes).map(([id,n])=>row(catalogue.get(id).title,n,learning.link('atlas',id)+'/notes')).join('');
 if(notes)content.insertAdjacentHTML('beforeend','<section class="drafts"><h2>实验记录与学习笔记</h2>'+notes+'</section>');
 const gallery=content.querySelector('.gallery');
 if(!entries.length)gallery.innerHTML='<div class="emptyWork"><h2>把第一次渲染留在这里</h2><p>在 Shader 编程、TA 项目或软渲染器课程中点「存入作品集」。每份作品都单独保留画面、源码和当时的参数。</p><a class="action" href="workshop.html#shader/orbit">试做云海行星 →</a></div>';
 for(const record of entries){
  const unit=workList.find(r=>r.key===record.unit);
  if(!unit)continue;
  const build=unit.mode==='build',tile=document.createElement('section');
  const img=new Image();img.src=record.image;img.alt=record.name;tile.append(img);
  tile.insertAdjacentHTML('beforeend',`<div class="artBody"><h2>${safe(record.name)}</h2>
  <small>${unit.category} · ${date(record.when)}</small><div class="artTools"><button data-edit>继续修改</button><button data-img>存 PNG</button><button data-code>源码</button><button data-remove>移除</button></div></div>`);
  tile.querySelector('[data-img]').onclick=()=>{
   const canvas=document.createElement('canvas');canvas.width=build?720:800;canvas.height=build?450:500;
   try{
    let gpu;
    if(build)blocks(canvas,...record.params);
    else{gpu=makeCanvas(canvas);gpu.compile(record.source);gpu.draw(record.params)}
    canvas.toBlob(blob=>{if(blob)download(record.name+'.png',blob);gpu?.dispose()});
   }catch{message.textContent='未能重新绘制。可以下载源码，或在支持 WebGL 2 的环境中打开。'}
  };
  tile.querySelector('[data-code]').onclick=()=>download(record.name+(build?'.js':'.frag'),build?record.source+'\n// blocks(canvas, ...'+JSON.stringify(record.params)+')':record.source);
  tile.querySelector('[data-edit]').onclick=()=>{
   if(build){
    const [,angle,dist,sun,swap]=record.params;workspaceView.write('blocks/view',{angle,dist,sun,swap});
   }else{
    const book=versionBook(unit.id,uniforms+materials[unit.id].code);book.initial();
    if(!book.write(record.source,record.source,'作品集副本'))return;
    for(const mode of ['ta','shader']){
     const key='work/'+mode+'/'+unit.id;
     workspaceView.write(key,{...workspaceView.read(key),...record.params,paused:true});
    }
   }
   location.href=unit.href;
  };
  tile.querySelector('[data-remove]').onclick=()=>{
   if(!confirm('从作品集移除「'+record.name+'」？编辑器里的代码版本会保留。'))return;
   try{localStorage.removeItem(record.key);works()}catch{learning.warn()}
  };
  gallery.append(tile);
 }
}
function backup(){
 content.innerHTML=`<div class="hubGrid backupGrid"><section><h2>整站备份</h2>
 <p>包含知识地图、力扣热题进度、笔记、错题、互动实验、像素实战参数、工坊进度、Shader 版本、TA 方案和作品集。</p>
 <div id="summary"></div><button class="action" id="pack">下载整站备份</button>
 <p>备份只包含此浏览器能读取的学习记录。网站和原课程文件请另存离线包。</p></section>
 <section><h2>恢复学习记录</h2><p>选择自己导出的 JSON 文件，先核对内容再合并。笔记和代码版本会保留，同名作品可并存。遇到冲突时，本机练习记录和已占用的方案位置优先。</p>
 <label class="picker">选择备份文件<input type="file" accept=".json" id="loadFile"></label>
 <div id="incoming"></div><button id="recover" class="action" hidden>确认合并</button></section></div>
 <div class="connectOld">旧版单项备份仍可在 <a href="atlas.html#review">知识地图复习本</a> 或 <a href="index.html">互动实验的「我的笔记」</a> 中导入。</div>`;
 function summary(){
  try{get('summary').textContent=archive.count(archive.pack())}
  catch{get('summary').textContent='部分数据无法读取，请先单独保存源码和笔记。'}
 }
 summary();
 get('pack').onclick=()=>{
  try{const data=archive.pack();download('学习工作站-'+data.created.slice(0,10)+'.json',JSON.stringify(data,null,2),'application/json');summary();message.textContent='已生成整站备份。'}
  catch{message.textContent='备份失败，请检查本机存储。'}
 };
 let pending;
 get('loadFile').onchange=async e=>{
  pending=null;get('recover').hidden=true;message.textContent='';get('incoming').textContent='';
  const file=e.target.files[0];if(!file)return;
  try{
   pending=archive.verify(JSON.parse(await file.text()));
   get('incoming').textContent=archive.count(pending);get('recover').hidden=false;
  }catch{message.textContent='文件不完整或格式不符。未更改本机记录。'}
  e.target.value='';
 };
 get('recover').onclick=()=>{
  if(!pending)return;
  try{
   const skip=archive.merge(pending);pending=null;get('recover').hidden=true;summary();
   message.textContent='已合并学习记录。'+(skip?'保留了 '+skip+' 项本机设置或记录。':'')+'请刷新已经打开的课程页。';
  }catch(e){message.textContent=e.message}
 };
}
function openCenter(){
 const hash=location.hash.slice(1),key=['works','backup'].includes(hash)?hash:'overview';
 for(const a of document.querySelectorAll('#hub a')){
  if(a.hash==='#'+key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 message.textContent='';({overview,works,backup})[key]();
}
window.addEventListener('hashchange',openCenter);
window.addEventListener('pageshow',e=>{if(e.persisted)openCenter()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&location.hash!=='#backup')openCenter()});
openCenter();
