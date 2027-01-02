'use strict';
const $ = id=>document.getElementById(id);
const pad = n=>String(n).padStart(2,'0');
const esc = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const names=['基础','进阶','实战','面试'];
const units=[],all=[],lookup=new Map();
for(const line of [chaptersText,graphicsText,artText,applicationText].join('\n').trim().split('\n')){
 if(!line.trim())continue;
 if(line.startsWith('@')){
  const [title,lab,goal]=line.slice(1).split('|');
  units.push({title,lab,goal,id:pad(units.length+1),items:[],model:models[units.length]});
 }else{
  const [title,explain,ask,answer,refs]=line.split('|');
  const unit=units.at(-1),i=unit.items.length+1;
  const item={title,explain,ask,answer,refs:refs.split(' '),unit,id:unit.id+'-'+pad(i),i,stage:names[i<=5?0:i<=9?1:i<=12?2:3]};
  item.words=[unit.title,title,takeaways[item.id],explain,ask,answer,item.stage,...tutorials[item.id].explain,tutorials[item.id].troubleshoot,...item.refs.map(k=>referenceBook[k][0])].join(' ').toLowerCase();
  unit.items.push(item);all.push(item);lookup.set(item.id,item);
 }
}
for(const [key,[title,url]] of Object.entries(projectGuide.docs)){
 const ref='guide_'+key;
 referenceBook[ref]=['DX11 / HLSL · '+title,url,'入门教程'];
 for(const l of projectGuide.lessons)if(l.reading.includes(key)){
  const item=lookup.get(l.topic);
  if(item&&!item.refs.includes(ref))item.refs.push(ref);
 }
}
const storageKey='render.station.atlas.1', fresh=()=>({last:'01-01',done:[],review:[],notes:{},drills:{},mistakes:{},variants:{}});
let state=fresh(),mode='',active,filter='全部',available=true;
function isBackup(x){
 return x&&(!('variants' in Object(x))||(x.variants&&typeof x.variants==='object'&&!Array.isArray(x.variants)&&Object.entries(x.variants).every(([k,v])=>lookup.has(k)&&Number.isFinite(v?.target)&&[1,2].includes(v.column))))&&(!('mistakes' in Object(x))||x.mistakes&&typeof x.mistakes==='object'&&!Array.isArray(x.mistakes)&&Object.entries(x.mistakes).every(([id,v])=>lookup.has(id)&&typeof v==='string'))&&(!('drills' in Object(x))||x.drills&&typeof x.drills==='object'&&!Array.isArray(x.drills)&&Object.entries(x.drills).every(([k,v])=>lookup.has(k)&&['pass','retry'].includes(v)))&&lookup.has(x.last)&&['done','review'].every(k=>Array.isArray(x[k])&&x[k].every(id=>lookup.has(id)))&&
 x.notes&&typeof x.notes==='object'&&!Array.isArray(x.notes)&&Object.entries(x.notes).every(([k,v])=>lookup.has(k)&&typeof v==='string');
}
const sequences=learningPaths.map(p=>p[3].flatMap(phase=>phase[2].split(' ')));
let pathNo=null, forceDrill=false, syncTopic=()=>{};
function inPath(id,index){
 return index!==null&&sequences[index]?.includes(id);
}
function pathLink(id,index){
 return '#topic/'+id+(inPath(id,index)?'/path/'+index:'');
}
function pathBanner(index,idx){
 if(index===null)return '';
 const label=learningPaths[index][0];
 return '<div class="pathTrail"><a href="#routes/'+index+'">← '+esc(label)+'</a><small>路线 '+(idx+1)+' / '+sequences[index].length+'</small><a href="#topic/'+active.id+'">按章节学习</a></div>';
}
const atlasStore=studyStore(storageKey,fresh,isBackup,id=>lookup.has(id),data=>{
 state=data;displayProgress();
 if(mode==='topic')syncTopic();
 if(mode==='review')review();
 if(mode==='routes'){
  const seq=sequences[Number(location.hash.split('/')[1])||0]||sequences[0];
  document.querySelector('.pathHead span').textContent=seq.filter(id=>state.done.includes(id)).length+' / '+seq.length;
  for(const a of document.querySelectorAll('.phase a[data-topic]')){
   a.textContent=(state.done.includes(a.dataset.topic)?'✓ ':'')+lookup.get(a.dataset.topic).title;
  }
 }
});
state=atlasStore.load();
function persist(){
 available=atlasStore.save(state);
 $('storageHint').textContent=available?'学习记录保存在本机':'本机存储不可用，离开前请导出学习记录。';
}
const linkTo=item=>'#topic/'+item.id;
function count(unit){return unit.items.filter(i=>state.done.includes(i.id)).length}
function lastTopic(){
 const view=workspaceView.read('lastPath');
 const id=lookup.has(view.id)?view.id:state.last;
 return {id,index:inPath(id,view.index)?view.index:null};
}
function displayProgress(){
 $('tally').textContent=$('mTally').textContent=state.done.length+' / '+all.length;
 document.querySelector('progress').value=state.done.length;
 for(const u of units){
  const el=$('module'+u.id);
  el.querySelector('small').textContent=count(u)+'/'+u.items.length;
  el.classList.toggle('here',mode==='topic'&&u===active.unit);
  const first=u.items.find(i=>!state.done.includes(i.id))||u.items[0];
  el.href=linkTo(first);
 }
 const misses=Object.values(state.drills).filter(v=>v==='retry').length+learning.external().filter(a=>!a.pass).length;
 $('review').classList.toggle('pending',!!misses);$('review').title=misses?misses+' 道错题待复习':'复习本';
 $('routes').href=pathNo===null?'#routes':'#routes/'+pathNo;
 const last=lastTopic();
 $('home').href=pathLink(last.id,last.index);$('home').classList.toggle('hot',mode==='topic');
 $('routes').classList.toggle('hot',mode==='routes');
 $('lib').classList.toggle('hot',mode==='library');$('review').classList.toggle('hot',mode==='review');
 for(const a of document.querySelectorAll('nav a')){
  if(a.classList.contains('hot'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
}
$('modules').innerHTML=units.map((u,i)=>
 (i%4===0?'<h3>'+['入门与基础','着色与渲染','引擎与技术美术','工程与求职'][i/4]+'</h3>':'')+
 '<a id="module'+u.id+'"><span>'+u.id+'</span>'+u.title+'<small></small></a>').join('');
const external=k=>{
 const [name,url,type]=referenceBook[k];
 return '<a class="ref" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"><span>'+esc(name)+' ↗</span><small>'+type+'　'+new URL(url).hostname.replace(/^www\./,'')+'</small></a>';
};
const progressLabel=item=>state.done.includes(item.id)?'✓ 已掌握':'标记掌握';
function navRow(item){
 return '<a class="topicRow" href="'+linkTo(item)+'" data-row="'+item.id+'"><span>'+item.id.replace('-','.')+'</span><b>'+esc(item.title)+'</b><small>'+item.stage+'</small><em>'+(state.done.includes(item.id)?'✓':'›')+'</em></a>';
}
function makeGraph(u,view){
 const [title,label,lo,hi,step,initial,suffix,out,unit,fn,desc,lab,path,caption]=u.model;
 $('model').innerHTML='<div class="modelText"><div class="modelTag"><i></i>交互算例</div><h2>'+title+'</h2><p>'+desc+'</p><details><summary>查看 JavaScript 公式</summary><pre><code>'+esc(fn.toString())+'</code></pre></details></div>'+
 '<div class="instrument"><div class="row"><span>'+out+'</span><strong id="result"></strong></div><svg id="graph" viewBox="0 0 360 92" role="img" aria-label="'+title+'"></svg>'+
 '<div class="row"><label for="adjust">'+label+'</label><output id="value" for="adjust"></output></div><input type="range" id="adjust" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+initial+'"></div>';
 $('paths').innerHTML='<a href="index.html#'+lab+'">相关互动实验 →</a><a href="'+(path.startsWith('index.')?path:'../'+path)+'">'+caption+' →</a>';
 const n=Math.min(256,Math.round((hi-lo)/step)),sample=i=>fn(lo+step*Math.round((hi-lo)*i/n/step));
 const ys=Array.from({length:n+1},(_,i)=>sample(i)),ymin=Math.min(...ys),ymax=Math.max(...ys);
 const y=v=>80-68*(v-ymin)/(ymax-ymin||1),x=i=>10+340*i/n;
 const line=ys.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join(' ');
 $('graph').innerHTML='<defs><linearGradient id="fade" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#83deca" stop-opacity=".26"/><stop offset="1" stop-color="#83deca" stop-opacity="0"/></linearGradient></defs>'+
 [12,29,46,63,80].map(v=>'<path d="M10 '+v+'H350" stroke="#ffffff20"/>').join('')+
 (ymin<0&&ymax>0?'<path d="M10 '+y(0)+'H350" stroke="#f4c48a" stroke-dasharray="3 4"/>':'')+
 '<path d="'+line+'L350 82H10Z" fill="url(#fade)"/><path d="'+line+'" fill="none" stroke="#82d9c7" stroke-width="2.5"/><path id="guide" stroke="#ffb879" stroke-dasharray="3 3"/><circle id="probe" r="5" fill="#ffac65" stroke="#fff2cc" stroke-width="2"/>';
 $('adjust').oninput=()=>{
  const t=+$('adjust').value,v=fn(t),ratio=(t-lo)/(hi-lo),sx=10+340*ratio;
  $('adjust').style.setProperty('--pct',100*ratio+'%');
  $('probe').setAttribute('cx',sx);$('probe').setAttribute('cy',y(v));
  $('guide').setAttribute('d','M'+sx+' 10V82');
  $('value').textContent=t+suffix;$('result').textContent=Number(v.toFixed(4))+unit;
 };
 workspaceView.range($('adjust'),view.moduleX);
 $('adjust').oninput();
}
function topic(item){
 const u=item.unit, routeIndex=inPath(item.id,pathNo)?pathNo:null;
 const seq=routeIndex===null?all:sequences[routeIndex].map(id=>lookup.get(id));
 const idx=seq.indexOf(item),prev=seq[idx-1],next=seq[idx+1];
 const viewKey='topic/'+item.id,view=workspaceView.read(viewKey);
 function remember(changes){
  Object.assign(view,changes);workspaceView.write(viewKey,view);
 }
 const start=routeIndex===null?'#routes':'#routes/'+routeIndex;
 const finish=routeIndex===null?'<a href="#review">打开复习本 →</a>':'<a id="pathFinish" href="'+start+'">回到路线总览 →</a>';
 $('body').innerHTML=pathBanner(routeIndex,idx)+
 '<div class="chapter row"><h1 class="eyebrow">'+u.id+'　'+esc(u.title)+'<span>/</span>'+item.stage+'</h1>'+
 '<button id="toggleList" aria-expanded="false" aria-controls="chapterList">本章目录 <small>'+item.i+' / '+u.items.length+'</small><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button></div>'+
 '<section id="chapterList" hidden><p>'+esc(u.goal)+'</p><div id="stages">'+['全部',...names].map(t=>'<button aria-pressed="'+(filter===t)+'" data-stage="'+t+'">'+t+'</button>').join('')+'</div><div id="list"></div></section>'+
 '<section id="reading"><div class="row topicTitle"><h2 tabindex="-1">'+esc(item.title)+'</h2><button id="star"></button><button id="mark"></button></div>'+
 purpose.topic(item,tutorials[item.id],esc)+'<div id="depth"></div>'+
 '<div class="studyTabs" role="group" aria-label="知识点内容">'+
 [['code','逐行讲解'],['drill','练习'],['more','拓展'],['notes','笔记']].map(([key,label])=>'<button data-pane="'+key+'" aria-controls="pane-'+key+'">'+label+(key==='drill'?'<i id="quizDot"></i>':'')+'</button>').join('')+'</div>'+
 '<div class="pane" id="pane-code"></div><div class="pane" id="pane-drill" hidden>'+
 '<div class="ask"><strong>'+(item.stage==='实战'?'动手做':'想一想')+'</strong><p>'+esc(item.ask)+'</p><details id="answer"><summary>参考答案</summary><p>'+esc(item.answer)+'</p></details></div></div>'+
 '<div class="pane" id="pane-more" hidden><div id="experiments"></div><h3>延伸阅读</h3><div class="refGrid">'+item.refs.map(external).join('')+'</div>'+
 '<details id="moduleExtra" data-expand><summary>本章算例 · '+u.model[0]+'</summary><section id="model"></section><div id="paths"></div></details></div>'+
 '<div class="pane" id="pane-notes" hidden><div id="entry"><textarea maxlength="20000" id="note" aria-label="我的笔记" placeholder="记下推导或疑问…"></textarea><small id="noteState"></small></div></div>'+
 '<div class="endNav">'+(prev?'<a id="backTopic" href="'+pathLink(prev.id,routeIndex)+'">← 上一项</a>':'<a href="'+start+'">← 学习路线</a>')+
 (next?'<a id="advance" href="'+pathLink(next.id,routeIndex)+'">下一项 · '+esc(next.title)+' →</a>':finish)+'</div></section>';
 makeGraph(u,view);
 $('adjust').addEventListener('input',()=>remember({moduleX:+$('adjust').value}));
 if(state.drills[item.id]==='retry')view.variant=state.variants[item.id]||null;
 if(forceDrill){view.draft='';view.selection=null;view.pane='drill';remember(view)}
 const syncFlag=teach(item,view,remember);
 function list(){
  $('list').innerHTML=u.items.filter(i=>filter==='全部'||filter===i.stage).map(navRow).join('');
  const here=$('list').querySelector('[data-row="'+item.id+'"]');
  if(here)here.setAttribute('aria-current','page');
 }
 function directory(open){
  $('chapterList').hidden=!open;
  $('toggleList').setAttribute('aria-expanded',open);
  if(open)list();
 }
 $('toggleList').onclick=()=>directory($('chapterList').hidden);
 $('list').onclick=e=>{
  const a=e.target.closest('a');
  if(a?.dataset.row===item.id){directory(false);$('toggleList').focus()}
 };
 $('chapterList').onkeydown=e=>{if(e.key==='Escape'){directory(false);$('toggleList').focus()}};
 $('stages').onclick=e=>{
  const t=e.target.dataset.stage;if(!t)return;
  filter=t;
  for(const b of $('stages').children)b.setAttribute('aria-pressed',b.dataset.stage===t);
  list();
 };
 function showPane(name,save=true){
  if(save)remember({pane:name});
  for(const b of document.querySelectorAll('[data-pane]')){
   const selected=b.dataset.pane===name;
   b.setAttribute('aria-pressed',selected);
   $('pane-'+b.dataset.pane).hidden=!selected;
  }
 }
 document.querySelector('.studyTabs').onclick=e=>{
  const btn=e.target.closest('[data-pane]');if(!btn)return;
  showPane(btn.dataset.pane);
 };
 $('startDrill').onclick=()=>{
  showPane('drill');
  const row=document.querySelector('.studyTabs');
  row.querySelector('[data-pane="drill"]').focus({preventScroll:true});
  if($('pane-drill').getBoundingClientRect().bottom>innerHeight)row.scrollIntoView({block:'start'});
 };
 const initialPane=['code','drill','more','notes'].includes(view.pane)?view.pane:state.drills[item.id]==='retry'?'drill':'code';
 showPane(initialPane,false);reading.apply($('reading'));
 const extra=$('moduleExtra'), density=document.documentElement.dataset.view;
 if(view.density===density&&typeof view.expanded==='boolean')extra.open=view.expanded;
 extra.ontoggle=()=>remember({expanded:extra.open,density:document.documentElement.dataset.view});
 atlasStore.bind($('note'),item.id);
 const noteHint=()=>{
  const result=$('noteState');
  if(!available){result.textContent='请在关闭前导出备份';return}
  if(atlasStore.conflict(item.id)){
   result.textContent=$('note').value===state.notes[item.id]?'两份笔记已保留，可在这里合并。':'两份笔记已保留，刷新后可合并。';
  }else if(result.textContent)result.textContent='已保存到本机';
 };
 noteHint();
 const noteBadge=()=>document.querySelector('[data-pane="notes"]').classList.toggle('hasNote',Boolean(state.notes[item.id]));
 noteBadge();
 $('note').oninput=()=>{
  const text=$('note').value;
  if(text.trim())state.notes[item.id]=text;else delete state.notes[item.id];
  persist();noteBadge();$('noteState').textContent=available?'已保存到本机':'请在关闭前导出备份';noteHint();
 };
 function flagButtons(){
  $('mark').textContent=progressLabel(item);$('mark').setAttribute('aria-pressed',state.done.includes(item.id));
  const added=state.review.includes(item.id);
  $('star').innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(added?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m12 2 3.2 6.4 7.1 1-5.2 5 1.3 7.2-6.4-3.4-6.4 3.4 1.3-7.2-5.2-5 7.1-1Z"/></svg><span>'+(added?'已收藏':'收藏')+'</span>';
  $('star').title=added?'移出复习本':'加入复习本';$('star').setAttribute('aria-label',$('star').title);$('star').setAttribute('aria-pressed',added);
 }
 flagButtons();
 syncTopic=()=>{flagButtons();syncFlag();noteBadge();noteHint();if(!$('chapterList').hidden)list()};
 for(const [key,button] of [['done','mark'],['review','star']]){
  $(button).onclick=()=>{
   state[key]=state[key].includes(item.id)?state[key].filter(x=>x!==item.id):[...state[key],item.id];
   persist();displayProgress();flagButtons();if(!$('chapterList').hidden)list();
  };
 }
}
function searchExtras(q){
 const labs=stationSearch.rank(course,l=>stationSearch.labScore(l,q));
 const files=stationSearch.sources(q);
 const works=stationSearch.rank(workList,w=>{
  const text=stationSearch.norm(['进阶工坊',w.category,w.name,w.words,w.mode,w.id].join('|'));
  if(!q.every(k=>text.includes(k)))return 0;
  return stationSearch.norm(w.name).includes(q.join(''))?10:1;
 });
 function section(title,items,format){
  if(!items.length)return '';
  const rows=items.map(format);
  return '<section class="findGroup"><h3>'+title+' <small>'+rows.length+'</small></h3>'+rows.slice(0,3).join('')+
   (rows.length>3?'<details><summary>查看其余 '+(rows.length-3)+' 项</summary>'+rows.slice(3).join('')+'</details>':'')+'</section>';
 }
 const guideRows=projectGuide.lessons.filter(l=>{
  const index=stationSearch.norm([l.name,l.title,l.fault,l.method,l.terms.flat(),l.category===0?'Direct3D D3D11 DX11 HLSL 图形 API Shader':''].join('|'));
  return q.every(k=>index.includes(k));
 });
 const html=section('项目导学',guideRows,l=>'<a class="found" href="guide.html#'+l.id+'/0"><b>'+esc(l.name)+'</b><small>'+esc(l.title)+' →</small></a>')+section('互动实验',labs,l=>'<a class="found" href="index.html#'+l.id+'"><b>'+esc(l.title)+'</b><small>'+l.time+' 分钟 →</small></a>')+
  section('进阶工坊',works,w=>'<a class="found" href="'+w.href+'"><b>'+esc(w.name)+'</b><small>'+esc(w.category)+' →</small></a>')+
  section('原课程源码',files,f=>'<a class="found" href="../1vscode-lite/阅读器.html#'+f.ref+'"><b>'+esc(f.file)+'</b><small>'+esc(f.chapter)+' · '+esc(f.title)+(f.line?' · 第 '+f.line+' 行':'')+' →</small></a>');
 return html?'<div class="findExtras">'+html+'</div>':'';
}
function finder(library){
 const keys=Object.keys(referenceBook), viewKey=library?'library':'finder';
 const kinds=library?['全部',...new Set(Object.values(referenceBook).map(r=>r[2]))]:['全部',...names];
 const view=workspaceView.read(viewKey);
 $('body').innerHTML='<h1>'+(library?'资料库':'搜索知识点与源码')+'</h1>'+
 '<p class="intro">'+(library?keys.length+' 份参考资料 · 访问原站需要联网':'按名称、缩写、章节号或文件名查找。')+'</p>'+
 (library?'<a class="guideStart" href="guide.html#clear/0">图形 API 与 HLSL 入门　·　教程与项目代码 →</a>':'')+
 '<input id="query"  type="search" aria-label="搜索" placeholder="'+(library?'搜索资料名、主题或网站':'试试法线贴图、TBN、Chapter17 或 Renderer.cpp')+'"><div id="stages">'+kinds.map(t=>'<button data-kind="'+t+'">'+t+'</button>').join('')+'</div><div id="match"></div>';
 let kind=kinds.includes(view.kind)?view.kind:'全部';
 $('query').value=typeof view.query==='string'?view.query:'';
 function run(){
  const q=stationSearch.tokens($('query').value);
  workspaceView.write(viewKey,{kind,query:$('query').value});
  $('stages').querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.kind===kind));
  const extra=!library&&q.length&&kind==='全部'?searchExtras(q):'';
  const results=library?keys.filter(k=>{
   const [title,url,type]=referenceBook[k];
   if(kind!=='全部'&&type!==kind)return false;
   const text=stationSearch.norm([title,new URL(url).hostname,...all.filter(i=>i.refs.includes(k)).map(i=>[i.title,i.unit.title,stationSearch.aliases[i.id]].join(' '))].join('|'));
   return q.every(word=>text.includes(word));
  }):stationSearch.rank(all.filter(i=>kind==='全部'||i.stage===kind),i=>stationSearch.topicScore(i,q));
  const topicRows=()=>{
   const split=extra&&results.length>5;
   const head=(split?results.slice(0,5):results).map(navRow).join('');
   return head+(split?'<details class="moreRows"><summary>查看其余 '+(results.length-5)+' 个知识点</summary>'+results.slice(5).map(navRow).join('')+'</details>':'');
  };
  $('match').innerHTML='<p class="summary">'+results.length+(library?' 项资料':' 个知识点')+'</p>'+(results.length?
    library?'<div class="library">'+results.map(k=>{
      const related=all.filter(i=>i.refs.includes(k));
      const links=items=>items.map(i=>'<a href="'+linkTo(i)+'">'+esc(i.title)+'</a>').join('');
      const more=related.length>2?'<details data-expand><summary>另有 '+(related.length-2)+' 项</summary><div class="related">'+links(related.slice(2))+'</div></details>':'';
      return '<div class="source">'+external(k)+'<div class="related">'+links(related.slice(0,2))+'</div>'+more+'</div>';
    }).join('')+'</div>':topicRows():extra?'':'<p>没有匹配项，请换一个关键词或筛选条件。</p>')+extra;
  reading.apply($('match'));
 }
 $('query').oninput=run;$('stages').onclick=e=>{if(e.target.dataset.kind){kind=e.target.dataset.kind;run()}};
 run();if(!library)$('query').focus({preventScroll:true});
}
function review(){
 const retry=all.filter(i=>state.drills[i.id]==='retry'),correct=Object.values(state.drills).filter(v=>v==='pass').length;
 const marked=all.filter(i=>state.review.includes(i.id)||state.notes[i.id]||state.drills[i.id]==='retry').sort((a,b)=>Number(state.drills[b.id]==='retry')-Number(state.drills[a.id]==='retry')),remaining=all.filter(i=>!state.done.includes(i.id));
 const outside=learning.external(),misses=outside.filter(a=>!a.pass);
 const foreign=misses.map(a=>'<section class="reviewCard wrong"><div class="row"><b>'+esc(learning.linkedTitle(a))+'</b><a class="redo" href="'+esc(a.href)+'">重做 →</a></div><p class="wrongQuestion">'+esc(a.question)+'</p><p class="wrongInput">上次回答　'+esc(a.given)+'</p><details><summary>查看正确答案与提示</summary><p>'+esc(a.solution)+'</p></details></section>').join('');
 function card(item){
  const id=item.id,miss=state.drills[id]==='retry';
  const note=state.notes[id]?'<blockquote>'+esc(state.notes[id])+'</blockquote>':'';
  if(!miss)return '<section class="reviewCard">'+navRow(item)+'<p>'+esc(item.ask)+'</p><details data-expand><summary>核对答案与笔记</summary><p>'+esc(item.answer)+'</p>'+note+'</details></section>';
  const plan=tracePlan(item,state.variants[id]),saved=state.mistakes[id];
  return '<section class="reviewCard wrong">'+navRow(item)+
   '<div class="row"><b>换值练习</b><a class="redo" href="'+linkTo(item)+'/redo">重做 →</a></div>'+
   '<p class="wrongQuestion">'+drillPrompt(plan)+'</p>'+
   (saved!==undefined?'<p class="wrongInput">上次回答　'+esc(saved)+'</p>':'')+
   '<details><summary>查看正确答案与提示</summary><p>'+esc(plan.vars[plan.column-1])+' = '+esc(pretty(plan.expected))+'</p><p>'+esc(plan.t.explain[plan.column-1])+'</p></details>'+note+'</section>';
 }
 $('body').innerHTML='<h1>复习与笔记</h1><p class="intro">已答对 '+(correct+outside.length-misses.length)+' 题　·　待重做 '+(retry.length+misses.length)+' 题</p>'+foreign+
 (marked.length?marked.map(card).join(''):misses.length?'':'<p class="empty">还没有复习记录。收藏的知识点、笔记和错题会出现在这里。</p>')+
 '<div class="endNav"><button id="reviewBackup">导入或导出记录</button><a href="'+linkTo(remaining[0]||all[0])+'">'+(remaining.length?'继续未完成内容':'从头回顾')+' →</a></div>';
 reading.apply($('body'));
 $('reviewBackup').onclick=backup;
}
const compact=matchMedia('(max-width:940px)');
function side(open){
 $('outline').classList.toggle('open',open);$('veil').hidden=!open;
 document.querySelector('main').inert=open;document.querySelector('header').inert=open;
 if(open){$('hide').focus();document.querySelector('.here')?.scrollIntoView({block:'nearest'})}
}
$('browse').onclick=()=>side(true);$('hide').onclick=$('veil').onclick=()=>side(false);
$('outline').addEventListener('click',e=>{if(e.target.closest('a'))side(false)});
compact.onchange=()=>side(false);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('transfer').open)side(false)});
function route(initial=false){
 const [where,id,context,number]=location.hash.substring(1).split('/'),prior=active;
 active=lookup.get(id)||lookup.get(lastTopic().id)||all[0];
 mode=['review','library','find','routes'].includes(where)?where:'topic';
 pathNo=null;
 const redo=where==='topic'&&context==='redo';
 forceDrill=redo;
 if(mode==='topic'){
  const requested=!lookup.has(id)?workspaceView.read('lastPath').index:context==='path'&&/^[012]$/.test(number)?Number(number):null;
  if(inPath(active.id,requested))pathNo=requested;
  state.last=active.id;learning.visit('atlas',active.id,active.title);
  workspaceView.write('lastPath',{id:active.id,index:pathNo});
  const canonical=pathLink(active.id,pathNo);
  if(location.hash!==canonical)history.replaceState(null,'',canonical);
  if(active.unit!==prior?.unit||filter!==active.stage)filter='全部';
  topic(active);forceDrill=false;
  if(context==='notes'){document.querySelector('[data-pane="notes"]').click();$('note').focus()}
 }else if(mode==='review')review();else if(mode==='routes')routes(Number(id)||0);else finder(mode==='library');
 document.title=(mode==='topic'?active.title:$('body').querySelector('h1').textContent)+' · 学习工作站';
 persist();displayProgress();
 const nav=document.querySelector('.here');
 if(nav&&!compact.matches){
  const s=nav.getBoundingClientRect(),start=$('outline').querySelector('.sideTop').getBoundingClientRect().bottom;
  if(s.bottom>innerHeight-12||s.top<start)$('outline').scrollTop+=s.top-start-110;
 }
 if(redo)$('pane-drill').scrollIntoView({block:'center'});else window.scrollTo(0,0);
}
function backup(){$('msg').textContent='';$('transfer').showModal()}
$('backupOpen').onclick=$('backupBottom').onclick=backup;
$('dismiss').onclick=()=>$('transfer').close();
$('export').onclick=()=>{
 atlasStore.refresh();
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
 a.download='知识地图-学习记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
$('import').onclick=()=>$('upload').click();
$('upload').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const data=JSON.parse(await f.text());if(!isBackup(data))throw Error();
  for(const field of ['done','review'])state[field]=[...new Set([...state[field],...data[field]])];
  for(const [k,v] of Object.entries(data.drills||{}))if(!state.drills[k]||v==='pass'){
   state.drills[k]=v;if(data.variants?.[k])state.variants[k]=data.variants[k];else delete state.variants[k];
   if(v==='retry'&&data.mistakes?.[k]!==undefined)state.mistakes[k]=data.mistakes[k];
   else delete state.mistakes[k];
  }
  for(const [k,n] of Object.entries(data.notes)){
   if(!state.notes[k])state.notes[k]=n;
   else if(!state.notes[k].includes(n))state.notes[k]+='\n\n'+n;
  }
  persist();route();$('msg').textContent='已合并进度、复习标记和笔记。';
 }catch{$('msg').textContent='文件格式不匹配，请选择知识地图导出的记录。'}
 e.target.value='';
};
window.addEventListener('hashchange',()=>route());
route(true);
function routes(index){
 if(!learningPaths[index])index=0;
 const [name,title,goal,phases]=learningPaths[index]||learningPaths[0];
 const topics=phases.flatMap(p=>p[2].split(' '));
 const total=topics.filter(id=>state.done.includes(id)).length;
 $('body').innerHTML='<h1>学习路线</h1><a class="guideStart" href="guide.html#clear/0">从风车岛学图形 API 和 HLSL　·　7 课约 60 分钟 →</a>'+
 '<div id="stages">'+learningPaths.map(([label],i)=>'<button data-path="'+i+'" aria-pressed="'+(label===name)+'">'+label+'</button>').join('')+'</div>'+
 '<div class="pathHead"><h2>'+title+'</h2><span>'+total+' / '+topics.length+'</span></div><p class="routeIntro">'+goal+'</p>'+
 '<a class="projectEntry" href="practicum.html#'+['raster','light','burn'][index]+'">像素实战 · '+['给三角形贴上棋盘格','用两条射线画出球和投影','做一枚会溶解的徽章'][index]+' →</a>'+
 '<a class="workJump" href="workshop.html#'+['math/dot','build/buffer','ta/toon'][index]+'">进阶工坊 · '+['数学可视化','从零写渲染器','TA 项目库'][index]+' →</a>'+
 phases.map(([caption,story,ids,lab,task],i)=>'<section class="phase"><h3><small>'+pad(i+1)+'</small>　'+caption+'</h3><p>'+story+'</p><div class="related">'+
 ids.split(' ').map(id=>'<a data-topic="'+id+'" href="'+pathLink(id,index)+'">'+(state.done.includes(id)?'✓ ':'')+esc(lookup.get(id).title)+'</a>').join('')+
 '</div><details class="deliver disclose" data-expand><summary>阶段练习</summary><p>'+task+'</p><a href="index.html#'+lab+'">打开配套实验 →</a></details></section>').join('');
 reading.apply($('body'));
 $('stages').onclick=e=>{if(e.target.dataset.path!==undefined)location.hash='routes/'+e.target.dataset.path};
}

window.addEventListener('storage',e=>{
 if(e.key?.startsWith(learning.prefix+'answer/')){displayProgress();if(mode==='review')review()}
});
window.addEventListener('pageshow',e=>{if(e.persisted&&mode==='review')review()});
