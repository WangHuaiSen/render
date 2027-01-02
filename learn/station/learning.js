'use strict';
// Notes keep their original storage format. Everything here is station-specific.
const learning=(()=>{
 const prefix='render.learn.2/',view='render.station.view.1/',badge='render.work.done.1/',code='render.work.glsl.1/';
 const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 function raw(key){try{return localStorage.getItem(key)}catch{return null}}
 function read(key,fallback=null){
  try{return JSON.parse(raw(key))??fallback}catch{return fallback}
 }
 function put(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true}
  catch{warn();return false}
 }
 function warn(){
  let n=document.getElementById('storeWarning');
  if(!n){
   n=document.createElement('div');n.id='storeWarning';n.setAttribute('role','alert');
   document.body.prepend(n);
  }
  n.textContent='本机存储不可用或空间不足。最新修改可能未保存，请先下载当前代码和作品。';
 }
 function rows(group){
  try{return Object.keys(localStorage).filter(k=>k.startsWith(prefix+group)).map(key=>({key,...read(key,{})})).sort((a,b)=>b.when-a.when||b.key.localeCompare(a.key))}
  catch{return []}
 }
 function visit(kind,id,name){
  put(prefix+'recent/'+kind+'/'+id,{when:Date.now(),name});
 }
 function link(kind,id,redo=false){
  if(kind==='guide')return 'guide.html#'+id+(redo?'/redo':'');
  if(kind==='atlas')return 'atlas.html#topic/'+id+(redo?'/redo':'');
  if(kind==='lab')return 'index.html#'+id+(redo?'/redo':'');
  if(kind==='hot')return 'hot.html#'+id+(redo?'/redo':'');
  if(kind==='pixel')return 'practicum.html#'+id;
  return 'workshop.html#'+id+(redo?'/redo':'');
 }
 function answer(kind,id,pass,question,given,solution,topic){
  const k=prefix+'answer/'+kind+'/'+id,prev=read(k,{});
  put(k,{when:Date.now(),pass,question,given:String(given),solution,topic,errors:(prev.errors||0)+Number(!pass),tries:(prev.tries||0)+1});
 }
 function attempts(){
  return rows('answer/').map(r=>{
   const [,kind,...parts]=r.key.slice(prefix.length).split('/'),id=parts.join('/');
   return {...r,kind,id,href:link(kind,id,true)};
  });
 }
 function external(){
  const data=attempts().filter(a=>a.kind!=='atlas');
  // Older versions stored the last lab/build answer only in the view.
  if(typeof course!=='undefined')for(const l of course){
   const n=read(view+'lab/'+l.id)?.answer;
   if(!Number.isInteger(n)||!l.options[n]||data.some(a=>a.kind==='lab'&&a.id===l.id))continue;
   data.push({kind:'lab',id:l.id,pass:n===l.answer,question:l.quiz,given:l.options[n],solution:l.options[l.answer]+'。'+l.why,
    topic:workList.find(w=>w.lab===l.id)?.topic,href:link('lab',l.id,true)});
  }
  for(const u of workList.filter(u=>u.mode==='build')){
   const input=read(view+'work/'+u.key)?.answer;
   if(!input||data.some(a=>a.kind==='work'&&a.id===u.key))continue;
   const row=buildSteps[u.index];
   data.push({kind:'work',id:u.key,pass:Math.abs(Number(input)-row[5])<.00001,question:row[1],given:input,solution:row[4],topic:u.topic,href:link('work',u.key,true)});
  }
  return data;
 }
 function linkedTitle(r){
  if(r.kind==='guide')return '项目导学 · '+(projectGuide.byId.get(r.id)?.name||r.id);
  if(r.kind==='hot')return '力扣热题 · '+(hotById.get(r.id)?.title||r.id);
  if(r.kind==='lab')return '互动实验 · '+(course.find(l=>l.id===r.id)?.title||'自测');
  const u=workList.find(w=>w.key===r.id);
  return u?u.category+' · '+u.name:'进阶工坊';
 }
 function complete(k){
  if(raw(badge+k)!=='yes')return false;
  if(k.startsWith('ta/')){
   const v=read(view+'work/'+k,{});
   if(v.checks?.length!==3||!v.checks.every(c=>c===true))return false;
   const id=k.split('/')[1],text=raw(code+id+'.working');
   if(v.accepted!==undefined)return v.accepted===(text??v.accepted);
   return typeof materials==='undefined'||!text||text===uniforms+materials[id].code;
  }
  return true;
 }
 function saveArt(canvas,unit,source,params){
  const title=prompt('为这份作品命名。会保存此刻的画面、参数和源码。',unit.name);
  if(!title?.trim())return;
  const preview=document.createElement('canvas');preview.width=360;preview.height=Math.round(360*canvas.height/canvas.width);
  preview.getContext('2d').drawImage(canvas,0,0,preview.width,preview.height);
  const data={when:Date.now(),name:title.trim().slice(0,80),unit:unit.key,source,params,image:preview.toDataURL('image/jpeg',.83)};
  if(put(prefix+'art/'+uid(),data))document.getElementById('keep').textContent='已存入作品集 · '+data.name;
  return data;
 }
 return {prefix,badge,view,code,raw,read,put,rows,visit,answer,attempts,external,linkedTitle,link,complete,saveArt,uid,warn};
})();
