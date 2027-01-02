'use strict';
// The archive covers only the learning station, even when several offline
// projects share this browser origin. Never replay arbitrary storage keys.
const archive=(()=>{
 const {prefix,code,badge,view,raw}=learning;
 const atlas='render.station.atlas.1',lab='render.station.v1';
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const str=v=>typeof v==='string',uid=v=>/^[a-z0-9-]+$/.test(v);
 const work=k=>workList.some(w=>w.key===k);
 const topics=k=>catalogue.has(k),labs=k=>course.some(l=>l.id===k);
 const shader=k=>work('shader/'+k);
 function ensure(test){if(!test)throw Error('备份格式不匹配或数据损坏，未导入。')}
 const kinds={guide:id=>projectGuide.byId.has(id),hot:id=>hotById.has(id),lab:labs,atlas:topics,work,pixel:id=>['light','raster','burn'].includes(id)};
 const known=k=>{
  const [kind,...rest]=k.split('/');
  return Object.hasOwn(kinds,kind)&&kinds[kind](rest.join('/'));
 };
 function checkRecord(v,key){
  const ok=key===atlas?topics:labs;
  ensure(object(v)&&object(v.notes)&&Object.entries(v.notes).every(([id,n])=>ok(id)&&str(n)));
  ensure(Array.isArray(v.done)&&v.done.every(ok)&&(!v.last||ok(v.last)));
  if(key===atlas){
   ensure(ok(v.last)&&Array.isArray(v.review)&&v.review.every(ok));
   for(const [field,valid] of [['drills',x=>['retry','pass'].includes(x)],['mistakes',str],['variants',x=>object(x)&&Number.isFinite(x.target)&&[1,2].includes(x.column)]]){
    ensure(object(v[field]??{})&&Object.entries(v[field]??{}).every(([id,x])=>ok(id)&&valid(x)));
   }
  }
  return true;
 }
 function load(key){
  const map=key===atlas;
  const fresh=()=>map?{last:'01-01',done:[],review:[],drills:{},mistakes:{},variants:{},notes:{}}:{last:'',done:[],notes:{}};
  return studyStore(key,fresh,v=>checkRecord(v,key),map?topics:labs,()=>{});
 }
 let mapStore,labStore,hotStore;
 function summaries(){
  mapStore??=load(atlas);labStore??=load(lab);
  hotStore??=studyStore(hotKey,hotFresh,hotValid,id=>hotById.has(id),()=>{});
  return {map:mapStore.load(),labs:labStore.load(),hot:hotStore.load()};
 }
 function scope(k){
  if(k.startsWith(view)){
   const id=k.slice(view.length);
   return ['lastPath','finder','library','blocks/view','work/last'].includes(id)||
    (id.startsWith('topic/')?topics(id.slice(6)):known(id));
  }
  if(k.startsWith(prefix)){
   const [type,key,version,...tail]=k.slice(prefix.length).split('/');
   if(type==='art')return uid(key)&&!!key&&!version;
   if(type==='code')return shader(key)&&!!version&&uid(version)&&!tail.length;
   if(type==='recent'||type==='answer')return known([key,version,...tail].join('/'));
   return false;
  }
  if(k.startsWith(code))return shader(k.slice(code.length).replace(/\.working$/,''));
  if(k.startsWith(badge))return work(k.slice(badge.length));
  return k==='render.station.density.1';
 }
 function pose(v){
  return object(v)&&[v.time,v.a,v.b].every(Number.isFinite)&&/^#[0-9a-f]{6}$/i.test(v.tint)&&typeof v.paused==='boolean'&&(v.source===undefined||str(v.source));
 }
 function validate(k,value){
  ensure(scope(k)&&str(value));
  if(k.startsWith(code))return;
  if(k.startsWith(badge))return ensure(['yes','no'].includes(value));
  if(k==='render.station.density.1')return ensure(['quick','full'].includes(value));
  const v=JSON.parse(value);
  ensure(object(v));
  if(k.startsWith(view)){
   if(k.startsWith(view+'guide/'))ensure(Number.isInteger(v.stage)&&v.stage>=0&&v.stage<4&&(v.text===undefined||str(v.text)));
   if(v.checks!==undefined)ensure(Array.isArray(v.checks)&&v.checks.length===3&&v.checks.every(x=>typeof x==='boolean'));
   if(v.looks!==undefined)ensure(Array.isArray(v.looks)&&v.looks.length===3&&v.looks.every(x=>x===null||pose(x)));
   if(v.accepted!==undefined)ensure(str(v.accepted));
   if(v.variant!=null)ensure(object(v.variant)&&Number.isFinite(v.variant.target)&&[1,2].includes(v.variant.column));
   if(k===view+'lastPath')ensure(v.index==null||[0,1,2].includes(v.index));
   return;
  }
  ensure(Number.isFinite(v.when));
  if(k.startsWith(prefix+'code/'))ensure([v.text,v.working,v.label].every(str));
  if(k.startsWith(prefix+'recent/'))ensure(str(v.name));
  if(k.startsWith(prefix+'answer/'))ensure([v.question,v.given,v.solution].every(str)&&typeof v.pass==='boolean'&&Number.isInteger(v.errors)&&Number.isInteger(v.tries));
  if(k.startsWith(prefix+'art/')){
   ensure(work(v.unit)&&str(v.name)&&str(v.source)&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.image));
   ensure(v.unit.startsWith('build/')?Array.isArray(v.params)&&v.params.length===5&&v.params.slice(0,4).every(Number.isFinite)&&typeof v.params[4]==='boolean':pose(v.params));
  }
 }
 function pack(){
  const keys=Object.keys(localStorage).filter(scope),entries={};
  for(const k of keys){const v=raw(k);if(v!==null){validate(k,v);entries[k]=v}}
  const data=summaries();
  if(raw(hotKey))ensure(hotValid(JSON.parse(raw(hotKey))));
  if(raw(atlas))checkRecord(JSON.parse(raw(atlas)),atlas);
  if(raw(lab))checkRecord(JSON.parse(raw(lab)),lab);
  return {app:'render-study-station',version:2,created:new Date().toISOString(),...data,entries};
 }
 function verify(data){
  ensure(object(data)&&data.app==='render-study-station'&&data.version===2&&object(data.entries));
  checkRecord(data.map,atlas);checkRecord(data.labs,lab);
  if(data.hot!==undefined)ensure(hotValid(data.hot));
  for(const [k,v] of Object.entries(data.entries))validate(k,v);
  return data;
 }
 function count(data){
  const keys=Object.keys(data.entries),n=p=>keys.filter(k=>k.startsWith(p)).length;
  const looks=keys.filter(k=>k.startsWith(view+'work/ta/')).reduce((a,k)=>a+(JSON.parse(data.entries[k]).looks?.filter(Boolean).length||0),0);
  return [keys.filter(k=>k.startsWith(view+'guide/')&&JSON.parse(data.entries[k]).text).length+Object.keys(data.map.notes).length+Object.keys(data.labs.notes).length+Object.keys(data.hot?.notes||{}).length+' 篇笔记',(data.hot?.done.length||0)+' 道热题已完成',n(prefix+'code/')+' 个代码版本',looks+' 个材质方案',n(prefix+'art/')+' 件作品'].join('　·　');
 }
 function merge(data){
  verify(data);
  const changes=new Map(),local=summaries();
  const add=(k,v)=>changes.set(k,JSON.stringify(v));
  function progress(key,old,next){
   if(!raw(key))old.last=next.last||old.last;
   for(const prop of ['done','review']){
    for(const id of (key===hotKey&&prop==='review'?[]:next[prop])||[])if(!old[prop].includes(id)){old[prop].push(id);add(key+'/'+prop+'/'+id,true)}
   }
   for(const [id,text] of Object.entries(next.notes)){
    const previous=old.notes[id]||'';
    if(!text||previous===text||previous.split(/\n\n—— [^\n]+ ——\n\n/).includes(text))continue;
    const hasParts=Object.keys(localStorage).some(k=>k.startsWith(key+'/notes/'+id+'/'));
    old.notes[id]=previous?previous+'\n\n—— 导入的笔记 ——\n\n'+text:text;
    add(key+'/notes/'+id+'/'+learning.uid(),hasParts?text:old.notes[id]);
   }
   if(key===atlas)for(const [id,status] of Object.entries(next.drills||{})){
    if(old.drills[id])continue;
    old.drills[id]=status;
    const variant=next.variants?.[id],answer=next.mistakes?.[id];
    if(variant)old.variants[id]=variant;
    if(status==='retry'&&answer!==undefined)old.mistakes[id]=answer;
    add(key+'/drills/'+id,{status,variant,answer});
   }
   add(key,old);
  }
  progress(atlas,local.map,data.map);progress(lab,local.labs,data.labs);
  if(data.hot)progress(hotKey,local.hot,data.hot);
  // Older installs can have just the two string keys with no version rows.
  // Keep both sources on a merge, even before the first editor visit.
  for(const {id} of workList.filter(w=>w.mode==='shader')){
   const key=code+id,root=prefix+'code/'+id+'/';
   const localText=raw(key),imported=data.entries[key];
   if(localText===null||imported===undefined||localText===imported)continue;
   const all=[...learning.rows('code/'+id+'/'),...Object.entries(data.entries).filter(([k])=>k.startsWith(root)).map(([,v])=>JSON.parse(v))];
   for(const [text,good,label] of [[localText,raw(key+'.working'),'本机原稿'],[imported,data.entries[key+'.working'],'备份草稿']]){
    if(!all.some(r=>r.text===text))add(root+learning.uid(),{when:Date.now(),text,working:good||uniforms+materials[id].code,label});
   }
  }
  let skipped=0;
  for(const [k,v] of Object.entries(data.entries)){
   const existing=raw(k);
   if(existing===v)continue;
   if(existing===null){changes.set(k,v);continue}
   if(k.startsWith(prefix+'code/')||k.startsWith(prefix+'art/')){
    const root=k.slice(0,k.lastIndexOf('/')+1);
    if(!Object.keys(localStorage).some(key=>key.startsWith(root)&&raw(key)===v))changes.set(root+learning.uid(),v);
   }else if(k.startsWith(view+'guide/')){
    const old=JSON.parse(existing),inc=JSON.parse(v);
    if(!old.text&&inc.text)add(k,{...old,text:inc.text});
    else skipped++;
   }else if(k.startsWith(view+'work/ta/')){
    const old=JSON.parse(existing),inc=JSON.parse(v);
    old.looks??=[null,null,null];
    for(const look of inc.looks||[]){
     if(!look||old.looks.some(l=>JSON.stringify(l)===JSON.stringify(look)))continue;
     const free=old.looks.indexOf(null);
     if(free>=0)old.looks[free]=look;else skipped++;
    }
    add(k,old);
   }else if(k.startsWith(badge)&&v==='yes'&&!k.startsWith(badge+'ta/'))changes.set(k,v);
   else skipped++;
  }
  // Roll back the writes of this import only, including a quota failure.
  const saved=[];
  try{
   for(const [k,v] of changes){
    const prev=raw(k);
    if(prev===v)continue;
    localStorage.setItem(k,v);saved.push([k,prev,v]);
   }
  }catch{
   for(const [k,prev,written] of saved.reverse()){
    if(raw(k)!==written)continue;
    if(prev===null)localStorage.removeItem(k);else localStorage.setItem(k,prev);
   }
   throw Error('浏览器空间不足或不允许保存，已撤回本次写入。');
  }
  for(const [k] of saved)if(k.startsWith(view))try{sessionStorage.removeItem(k)}catch{}
  return skipped;
 }
 return {pack,verify,merge,summaries,count};
})();
