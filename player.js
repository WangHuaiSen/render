'use strict';
const $=id=>document.getElementById(id);
const art=id=>'images/'+id+'.jpg';
const player=$('movie');
const index=new Map(projects.map(p=>[p.id,{...p,...selections[p.id]}]));
const links=new Map();
const number=n=>String(n).padStart(2,'0');
const time=n=>number(Math.floor(n/60))+':'+number(n%60);
let current,position=0,mode='film',started=false;
function path(p,i=0,m='film'){
 return '#film/'+p.id+'/'+p.clips[i][0]+(m==='compare'?'/compare':'');
}
function go(p,i=0,m='film',play=false,replace=false){
 const hash=path(p,i,m);
 if(hash!==location.hash) history[replace?'replaceState':'pushState'](null,'',hash);
 show(p,i,m,play);
}
function loadAddress(){
 const [,id,clip,view]=location.hash.slice(1).split('/');
 const p=index.get(id)||index.get('orbit');
 const i=Math.max(0,p.clips.findIndex(c=>c[0]===clip));
 show(p,i,view==='compare'&&p.pair?'compare':'film',false);
}
for (const p of index.values()){
 const a=document.createElement('a');
 a.className='tile';a.href=path(p);
 a.innerHTML='<span class="cover"><img alt=""><small></small></span><strong></strong><span class="name"></span>';
 const image=a.querySelector('img');
 image.loading=links.size>4?'lazy':'eager';image.src=art(p.poster);
 a.querySelector('small').textContent=p.clips.length>1?p.clips.length+' 段':time(p.clips[0][2]);
 a.querySelector('strong').textContent=p.title;
 a.querySelector('.name').textContent=p.short;
 a.onclick=e=>choose(e,p);
 links.set(p.id,a);
 $('list').appendChild(a);
}
function choose(e,p){
 if(e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return;
 e.preventDefault();
 go(p,0,'film',true);
 window.scrollTo({top:0,behavior:'instant'});
}
$('reel').onclick=e=>choose(e,index.get('reel'));
$('home').onclick=e=>{
 if(e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return;
 e.preventDefault();go(index.get('orbit'));window.scrollTo(0,0);
};
function setCopy(p,i){
 const key=p.clips[i][0];
 const c=mode==='compare'?p:{...p,...episodes[key]};
 $('stack').textContent=p.stack;
 $('title').textContent=p.title;
 $('line').textContent=mode==='compare'?p.pair[2]:c.line;
 $('stack').textContent=key==='seasons'?'WebGL 2  /  GLSL':p.stack;
 $('measure').textContent=c.measure;
 $('bars').replaceChildren();
 if(c.bars){
  const max=Math.max(...c.bars.map(([,v])=>Number(v)));
  for(const [label,val] of c.bars){
   const row=document.createElement('div');
   row.innerHTML='<span></span><i><b></b></i><span></span>';
   row.firstChild.textContent=label;
   row.querySelector('b').style.width=(100*Number(val)/max)+'%';
   row.lastChild.textContent=val+' '+(c.unit||'ms');
   $('bars').appendChild(row);
  }
 }
 $('detail').textContent=c.detail;
 $('memo').open=false;
 $('memo').hidden=!c.context;
 $('topic').textContent=c.bars?'测试条件':'实现细节';
 $('context').textContent=c.context||'';
}
function show(p,i,m,play){
 const changing=p!==current||position!==i;
 player.pause();
 if(changing&&player.hasAttribute('src')){
   player.removeAttribute('src');player.load();started=false;
 }
 current=p;position=i; mode=m;
 const compare=mode==='compare';
 const [key,title,duration]=p.clips[i];
 const src='videos/'+key+'.mp4';
 document.title=p.title+' · 渲染作品集';
 for(const [id,link] of links)link.setAttribute('aria-current',id===p.id?'true':'false');
 $('problem').hidden=true;
 $('raw').href=src;
 $('time').textContent=time(duration);
 $('start').setAttribute('aria-label','播放'+p.title+' · '+title);
 const cover=art(['day','graph','neural','motion'].includes(key)?key:p.poster);
 $('still').src=cover;player.poster=cover;
 player.setAttribute('aria-label',p.title+' · '+title);
 $('ab').hidden=!compare;player.hidden=compare||!started;$('start').hidden=compare||started;
 $('switch').hidden=!p.pair;
 $('compare').title=p.id==='wind'?'码头亮灯前后':p.id==='lights'?'灯市亮灯前后':'画面对比';
 $('film').setAttribute('aria-pressed',String(!compare));
 $('compare').setAttribute('aria-pressed',String(compare));
 $('part').parentElement.hidden=p.clips.length<2||compare;
 $('single').hidden=!compare&&p.clips.length>1;
 $('single').textContent=compare?'拖动分界线':title;
 $('part').replaceChildren(...p.clips.map((c,n)=>new Option(c[1]+'   '+time(c[2]),String(n))));
 $('part').value=String(i);
 if(compare){
  $('before').src=art(p.poster+'-a');$('after').src=art(p.poster+'-b');
  $('left').textContent=p.pair[0];$('right').textContent=p.pair[1];
  $('slider').value='50';adjust();
 }
 setCopy(p,i);
 if(play&&!compare)start();
}
function adjust(){
 $('ab').style.setProperty('--at',$('slider').value+'%');
 $('slider').setAttribute('aria-valuetext',$('left').textContent+'占 '+$('slider').value+'%');
}
function start(){
 if(!player.hasAttribute('src')) player.src=$('raw').href;
 $('start').hidden=true;player.hidden=false;started=true;
 player.play().catch(()=>{if(player.error)$('problem').hidden=false;});
}
player.onerror=()=>{if(player.hasAttribute('src'))$('problem').hidden=false;};
$('start').onclick=start;
$('slider').oninput=adjust;
$('part').onchange=()=>go(current,Number($('part').value),'film',true,true);
$('compare').onclick=()=>{if(mode==='film')go(current,position,'compare');};
$('film').onclick=()=>{if(mode==='compare')go(current,position,'film',true,true);else if(!started||player.paused)start();};
$('info').onclick=()=>{player.pause();$('about').showModal();};
$('about').onclick=e=>{
 if(e.target!==$('about'))return;
 const r=e.target.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
};
window.addEventListener('hashchange',loadAddress);
loadAddress();
