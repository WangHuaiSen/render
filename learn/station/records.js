'use strict';

// Each lesson writes just the entries it changed. Old JSON snapshots are still
// readable and remain the format for import/export.
function studyStore(key, fresh, valid, known, onRemote){
 const prefix=key+'/', stamp=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 let base=fresh(), revisions=new Map(), failed=false, editor=null;
 const copy=s=>JSON.parse(JSON.stringify(s));
 function read(){
  const legacy=JSON.parse(localStorage.getItem(key)||'null');
  if(legacy!==null&&!valid(legacy))throw Error('Unrecognized progress data');
  const data={...fresh(),...legacy}, notes=new Map();
  for(const k of Object.keys(localStorage)){
   if(!k.startsWith(prefix))continue;
   const [field,id]=k.slice(prefix.length).split('/');
   if(!known(id))continue;
   const raw=localStorage.getItem(k);
   if(raw===null)continue;
   const value=JSON.parse(raw);
   if(field==='notes'&&typeof value==='string'){
    if(!notes.has(id))notes.set(id,[]);
    notes.get(id).push([k,value]);
   }else if(['done','review'].includes(field)&&Array.isArray(data[field])){
    if(value&&!data[field].includes(id))data[field].push(id);
    if(!value)data[field]=data[field].filter(x=>x!==id);
   }else if(field==='drills'&&data.drills&&['pass','retry'].includes(value?.status)){
    data.drills[id]=value.status;
    if(value.variant&&Number.isFinite(value.variant.target)&&[1,2].includes(value.variant.column))data.variants[id]=value.variant;
    else delete data.variants[id];
    if(value.status==='retry'&&typeof value.answer==='string')data.mistakes[id]=value.answer;
    else delete data.mistakes[id];
   }
  }
  for(const [id,entries] of notes){
   const parts=[...new Set(entries.sort(([a],[b])=>a.localeCompare(b)).map(r=>r[1]).filter(Boolean))];
   if(parts.length)data.notes[id]=parts.join('\n\n—— 另一标签页的笔记 ——\n\n');
   else delete data.notes[id];
  }
  revisions=notes;
  base=copy(data);
  return data;
 }
 function load(){try{return read()}catch{failed=true;return copy(base)}}
 function bind(el,id){
  editor={el,id,seen:revisions.get(id)||[]};
  el.value=base.notes[id]||'';
 }
 function save(data){
  try{
   if(failed){base=copy(data);return false}
   let changed=data.last!==base.last;
   for(const field of ['done','review']){
    if(!data[field])continue;
    const prev=new Set(base[field]), now=new Set(data[field]);
    for(const id of new Set([...prev,...now])){
     if(prev.has(id)===now.has(id))continue;
     localStorage.setItem(prefix+field+'/'+id,JSON.stringify(now.has(id)));changed=true;
    }
   }
   for(const [id,status] of Object.entries(data.drills||{})){
    const answer=data.mistakes?.[id];
    const variant=data.variants?.[id];
    if(status===base.drills[id]&&answer===base.mistakes[id]&&JSON.stringify(variant)===JSON.stringify(base.variants[id]))continue;
    localStorage.setItem(prefix+'drills/'+id,JSON.stringify({status,answer,variant}));changed=true;
   }
   for(const id of new Set([...Object.keys(data.notes),...Object.keys(base.notes)])){
    if(data.notes[id]===base.notes[id])continue;
    const editing=editor?.id===id&&editor.el.isConnected&&editor.el.value.trim()===(data.notes[id]||'').trim();
    const previous=editing?editor.seen:revisions.get(id)||[];
    // Only supersede revisions visible to this editor. Simultaneous edits in
    // another tab remain separate until someone edits the combined note.
    const next=prefix+'notes/'+id+'/'+stamp(), value=data.notes[id]||'';
    localStorage.setItem(next,JSON.stringify(value));
    for(const [old] of previous)localStorage.removeItem(old);
    if(editing)editor.seen=[[next,value]];
    changed=true;
   }
   const last=data.last;
   const freshData=read();
   if(changed){
    freshData.last=last;
    localStorage.setItem(key,JSON.stringify(freshData));
    base.last=last;
   }
   Object.assign(data,freshData);
   return true;
  }catch{failed=true;base=copy(data);return false}
 }
 function refresh(){
  if(failed)return;
  let data;
  try{data=read()}catch{failed=true;return}
  if(editor?.el.isConnected&&document.activeElement!==editor.el){
   bind(editor.el,editor.id);
  }
  onRemote(data);
 }
 let pending;
 window.addEventListener('storage',e=>{
  if(e.key!==key&&!e.key?.startsWith(prefix))return;
  clearTimeout(pending);pending=setTimeout(refresh,25);
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
 return {load,save,bind,refresh,conflict:id=>revisions.get(id)?.filter(r=>r[1]).length>1};
}

// In-progress controls are kept separately from notes so a slider never
// overwrites progress. A tab keeps its own position across a reload.
const workspaceView={
 read:id=>{
  const key='render.station.view.1/'+id;
  for(const store of ['sessionStorage','localStorage']){
   try{const v=JSON.parse(window[store].getItem(key));if(v&&typeof v==='object'&&!Array.isArray(v))return v}catch{}
  }
  return {};
 },
 write(id,value){
  const key='render.station.view.1/'+id;
  for(const store of ['sessionStorage','localStorage']){
   try{window[store].setItem(key,JSON.stringify(value))}catch{}
  }
 },
 range(el,v){
  if(Number.isFinite(v)&&v>=+el.min&&v<=+el.max)el.value=v;
  return +el.value;
 }
};
