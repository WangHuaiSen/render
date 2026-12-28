'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pad=n=>String(n).padStart(2,'0');
const projects={
 wind:['风车岛','实时渲染与 AI 训练','island'],
 lights:['灯市与山门','千灯光照与级联阴影','market'],
 orbit:['星仪','距离场与泛光','orbit']
};
const flow={
 wind:[['几何与光照','frame-flow'],['运动与遮挡','motion'],['训练样本','pair'],['反向传播','backprop'],['误差与耗时','quality']],
 lights:[['几何缓冲','market-frame'],['筛灯','market-bounds'],['灯表溢出','market-overflow'],['三级阴影','gate-split'],['性能归因','gate-evidence']],
 orbit:[['距离场','march'],['提取亮部','extract'],['多级泛光','pyramid'],['整帧耗时','timing'],['局部误差','quality']]
};
const mem={}; let persistent=true;
function read(k,def=''){
 if(Object.hasOwn(mem,k))return mem[k];
 try{return localStorage.getItem('render.practice.v1.'+k)??def}catch{persistent=false;return def}
}
function keep(k,v){
 mem[k]=v;
 try{localStorage.setItem('render.practice.v1.'+k,v)}catch{persistent=false}
}
let key,item,index,tab,questions,current,marks,checks,previousKey;
try{marks=new Set(JSON.parse(read('marked','[]')))}catch{marks=new Set()}
function media(){
 if(key==='wind')return item.phase==='管线'?['graph','wind/graph-notes','island']:['motion','wind/motion','island'];
 if(key==='lights')return item.phase==='山门'?['csm','gate/csm','gate']:['grid','lights/lights','market'];
 return ['orbit','orbit/night','orbit'];
}
function controls(){
 $('bookmark').textContent=marks.has(current)?'★ 已标记':'☆ 待复习';
 $('bookmark').setAttribute('aria-pressed',marks.has(current));
 $('review').textContent='待复习'+(marks.size?' '+marks.size:'');
 const list=[];
 for(const [k,data] of Object.entries(lessons))for(const [i,q] of data.entries()){
  const url=k+'/'+q.id;
  if(marks.has(url))list.push('<a href="#'+url+'">'+projects[k][0]+'　'+pad(i+1)+'　'+esc(q.short)+'</a>');
 }
 $('marked').innerHTML=list.join('')||'遇到讲不清的题，点题目右上角的星号，下次可以从这里接着练。';
 document.querySelectorAll('#outline a').forEach(a=>a.querySelector('em').textContent=marks.has(a.hash.slice(1))?'★':'');
}
function goTarget(hash){if(location.hash===hash)route();else location.hash=hash}
$('bookmark').onclick=()=>{if(marks.has(current))marks.delete(current);else marks.add(current);keep('marked',JSON.stringify([...marks]));controls()};
$('review').onclick=()=>$('saved').showModal();
$('close').onclick=()=>$('saved').close();
$('marked').onclick=e=>{if(e.target.closest('a'))$('saved').close()};
$('jump').onchange=e=>goTarget('#'+e.target.value);
function route(){
 const [p,id,t]=location.hash.slice(1).split('/');
 key=Object.hasOwn(lessons,p)?p:'wind';
 questions=lessons[key];
 index=Math.max(0,questions.findIndex(x=>x.id===id));
 item=questions[index];tab=['talk','code','lab'].includes(t)?t:'try';
 current=key+'/'+item.id;
 const changed=previousKey!==current;
 previousKey=current;
 document.title=item.short+' · '+projects[key][0]+'项目面试';
 const [cover,film,arch]=media();
 $('cover').src='../../images/'+cover+'.jpg';
 $('movie').href=$('filmSmall').href='../../#film/'+film;
 $('map').href=$('mapSmall').href='../1vscode-lite/项目架构.html#'+arch;
 $('projects').innerHTML=Object.entries(projects).map(([k,[name,subtitle]])=>{
  const last=read('at.'+k,lessons[k][0].id);
  return '<a href="#'+k+'/'+(lessons[k].some(x=>x.id===last)?last:lessons[k][0].id)+'" '+(key===k?'aria-current="page"':'')+'><span>'+name+'</span><small><span class="wide">'+subtitle+' · </span>'+lessons[k].length+' 问</small></a>';
 }).join('');
 keep('at.'+key,item.id);
 $('projects').querySelector('[aria-current]').href='#'+current;
 const phases=[...new Set(questions.map(x=>x.phase))];
 $('outline').innerHTML=phases.map(name=>{
  const group=questions.filter(q=>q.phase===name);
  return '<details '+(item.phase===name?'open':'')+'><summary>'+name+'<small>'+group.length+' 问　⌄</small></summary>'+group.map(q=>
  '<a href="#'+key+'/'+q.id+'" '+(q===item?'aria-current="step"':'')+'><i>'+pad(questions.indexOf(q)+1)+'</i>'+esc(q.short)+'<em></em></a>').join('')+'</details>';
 }).join('');
 $('jump').innerHTML=phases.map(name=>'<optgroup label="'+name+'">'+questions.filter(q=>q.phase===name).map(q=>'<option value="'+key+'/'+q.id+'">'+pad(questions.indexOf(q)+1)+' '+esc(q.short)+'</option>').join('')+'</optgroup>').join('');
 $('jump').value=current;
 $('crumb').textContent=item.phase+'　'+pad(index+1)+' / '+questions.length;
 $('question').textContent=item.q;
 const prev=questions[index-1],next=questions[index+1];
 const keys=Object.keys(projects),after=keys[(keys.indexOf(key)+1)%keys.length];
 $('prev').hidden=!prev;
 if(prev)$('prev').href='#'+key+'/'+prev.id;
 $('next').href=next?'#'+key+'/'+next.id:'#'+after+'/'+lessons[after][0].id;
 $('next').textContent=next?'追问 · '+next.short+' →':(after==='wind'?'回到风车岛':'下个项目 · '+projects[after][0])+' →';
 controls();
 renderTab();
 if(changed)window.scrollTo(0,0);
 if(!changed&&$('card').getBoundingClientRect().top<0)$('card').scrollIntoView();
}
function switchTab(t){goTarget('#'+current+(t==='try'?'':'/'+t))}
$('tabs').onclick=e=>{if(e.target.dataset.tab)switchTab(e.target.dataset.tab)};
function lineMarkup(s){
 const parts=s.split(/(\/\/.*$|# .*$|\b(?:float[234]?|int|return|if|def|for|else|const|void|bool|auto|in|let|vec[234]|struct|class|uint|for|while|discard)\b|\b\d+(?:\.\d+)?\b)/g);
 return parts.map((v,i)=>i%2?'<span class="'+(/^(\/\/|# )/.test(v)?'comment':/^\d/.test(v)?'num':'kw')+'">'+esc(v)+'</span>':esc(v)).join('');
}
function snippet(s){
 const filename=s.path.split('/').pop();
 const motion=s.path.startsWith('FirstLight-V/')&&['Dataset.cpp','Sequence.cpp','Temporal.hlsl','study.py','evaluate.py'].includes(filename);
 const link=motion?'../code/index.html#motion/'+filename+'/'+s.start:'../'+s.path;
 const label=motion?'定位到这行 ↗':'源文件 ↗';
 const indent=Math.min(...s.lines.filter(x=>x.trim()).map(x=>x.search(/\S/)));
 return '<div class="code"><div class="row"><h3>'+esc(filename)+'　'+s.start+'–'+s.end+'</h3><a href="'+link+'" target="_blank" rel="noopener">'+label+'</a></div><p>'+esc(s.note)+'</p><pre tabindex="0"><code>'+s.lines.map((sLine,k)=>'<span class="line"><i>'+(s.start+k)+'</i><span>'+lineMarkup(sLine.slice(indent))+'</span></span>').join('')+'</code></pre></div>';
}
function answerLinks(){
 const a=[];
 if(key==='wind'&&item.phase!=='管线'){
  const n=['epoch','optim','backprop'].includes(item.id)?2:['mix','baseline','network','failure','reject'].includes(item.id)?3:['timing','quality'].includes(item.id)?4:1;
  a.push(['AI 训练实验','../training/index.html#motion/'+n]);
  a.push(['时序重建课堂','../FirstLight-V/开始学习.html#'+(item.id==='motion'?'24':item.id==='reject'?'25':n===4?'27':'26')]);
 }else if(key==='wind')a.push(['渲染图与法线','../FirstLight-III/开始学习.html#'+(['oct-normal','gbuffer-test'].includes(item.id)?'15':'13')]);
 else if(key==='lights')a.push(item.phase==='灯市'?['千灯实验','../1vscode-lite/进阶课.html#lights']:['级联阴影实验','../1vscode-lite/Lumen/csm/实验.html']);
 else a.push(['泛光源码与实测','../Renderfolio/lab/OrbitBloom.zip']);
 return a.map(([txt,url])=>'<a target="_blank" rel="noopener" href="'+url+'">'+txt+' ↗</a>').join('');
}
function renderTab(){
 const main=$('content'),draft=read('note.'+current);
 document.querySelectorAll('#tabs button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.tab===tab));
 const links='<div class="links"><a target="_blank" rel="noopener" href="'+$('map').getAttribute('href')+'">项目架构 ↗</a>'+answerLinks()+'</div>';
 if(tab==='try'){
  const map=index===0?'<div class="flow">'+flow[key].map(([label,id])=>'<a href="#'+key+'/'+id+'">'+label+'</a>').join('<span>→</span>')+'</div>':'';
  main.innerHTML=map+'<label for="draft" class="hint">试着用一分钟讲给面试官听，也可以写下关键词。</label><textarea id="draft" placeholder="写下你的思路…" rows="4"></textarea><div class="row"><button class="primary" id="show">对照回答</button><span class="muted" id="status"></span></div><details class="more"><summary>想不起来？看一个提示</summary><p>'+esc(item.checks[0])+'</p></details>'+links;
  $('draft').value=draft;
  const update=()=>{$('status').textContent=!persistent?'当前页面暂存':$('draft').value?'已保存在本机':'仅本机可见'};
  $('draft').oninput=()=>{keep('note.'+current,$('draft').value);update()};update();
  $('show').onclick=()=>switchTab('talk');
 }else if(tab==='talk'){
  main.innerHTML=(draft.trim()?'<details class="more" open><summary>我的回答</summary><p>'+esc(draft)+'</p></details>':'')+
    '<p class="answer">'+esc(item.answer)+'</p><div class="explain"><h3>再往下讲</h3><p>'+esc(item.why)+'</p></div><div class="note">'+esc(item.trap)+'</div><h3>我能讲清楚吗？</h3>'+
    item.checks.map((s,i)=>'<label class="check"><input type="checkbox" data-i="'+i+'" '+(read('ok.'+current+'.'+i)==='1'?'checked':'')+'>'+esc(s)+'</label>').join('')+
    '<div class="links"><button data-go="code">看对应代码 →</button><button data-go="lab">核对计算 →</button>'+answerLinks()+'</div>';
  main.querySelectorAll('input').forEach(el=>el.onchange=()=>keep('ok.'+current+'.'+el.dataset.i,el.checked?'1':'0'));
 }else if(tab==='code'){
  const wrap=read('wrap',innerWidth<730?'1':'0')==='1';
  main.innerHTML='<label class="check wrap-code"><input type="checkbox" id="fold" '+(wrap?'checked':'')+'>长行自动换行</label>'+item.snips.map(snippet).join('')+'<div class="links"><button data-go="talk">← 回到回答</button><button data-go="lab">核对计算 →</button>'+answerLinks()+'</div>';
  main.classList.toggle('fold',wrap);
  $('fold').onchange=()=>{main.classList.toggle('fold',$('fold').checked);keep('wrap',$('fold').checked?'1':'0')};
 }else{
  lab(main,key,item);
  main.insertAdjacentHTML('beforeend','<div class="links"><button data-go="talk">← 回到回答</button><button data-go="code">读对应代码 →</button>'+answerLinks()+'</div>');
 }
 main.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>switchTab(b.dataset.go));
}
window.addEventListener('hashchange',route);
route();
