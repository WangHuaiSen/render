'use strict';
const el=id=>document.getElementById(id);
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(v,p=2)=>String(+Number(v).toFixed(p));
const pad2=v=>String(v).padStart(2,'0');
const art=[
 'M8 6 2 12l6 6m8-12 6 6-6 6M14 3l-4 18',
 'M3 3v18h18M3 21 18 6M11 6h7v7M3 13a8 8 0 0 1 8 8',
 'M12 2 2.5 7.5v10L12 23l9.5-5.5v-10ZM12 23V13L2.5 7.5M12 13l9.5-5.5M7 5l10 5.5',
 'M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0ZM17 17l5 5M6 11h2l2-4 2 7 1.5-3H16',
 'M3 8h18v13H3ZM8 8V4h8v4M3 12l9 3 9-3M12 14v3'
];
let stopWork=()=>{},unit,session;
const badgeKey=k=>'render.work.done.1/'+k;
const doneUnit=learning.complete;
function updateCount(){
 const rows=workList.filter(r=>r.mode===unit.mode),done=doneUnit(unit.key);
 if(el('assessed'))el('assessed').textContent=done?'✓ 已完成':unit.mode==='ta'?'验收 '+(session.checks||[]).filter(Boolean).length+' / 3':unit.mode==='debug'?'修复后完成':'答对后完成';
 el('finish').textContent=done?'✓ 已完成':'标记完成';
 el('finish').setAttribute('aria-pressed',done);
 el('count').textContent=unit.category+'　'+rows.filter(r=>doneUnit(r.key)).length+' / '+rows.length+' 已完成';
 [...el('choose').options].forEach((opt,i)=>opt.textContent=pad2(i+1)+'　'+rows[i].name+(doneUnit(rows[i].key)?'　✓':''));
}
function markDone(done=true){
 if(unit.mode==='ta'&&done&&!(session.checks?.length===3&&session.checks.every(Boolean)))return;
 try{localStorage.setItem(badgeKey(unit.key),done?'yes':'no');updateCount()}
 catch{el('keep').textContent='浏览器未允许存储，进度无法保留。'}
}
function retain(values){
 Object.assign(session,values);workspaceView.write('work/'+unit.key,session);
}
function saveFile(name,data,type='text/plain'){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:type+';charset=utf-8'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function grab(canvas,name){canvas.toBlob(blob=>{if(blob)saveFile(name+'.png',blob)})}
function slider(id,title,min,max,step,value,suffix=''){
 return `<div class="dial"><div class="row"><label for="${id}">${title}</label><output for="${id}" id="${id}Out"></output></div>
 <input type="range" id="${id}" aria-label="${title}" data-end="${suffix}" min="${min}" max="${max}" step="${step}" value="${value}"></div>`;
}
function tune(id,value){
 const r=el(id);if(Number.isFinite(value))r.value=value;
 r.style.setProperty('--pct',100*(r.value-r.min)/(r.max-r.min)+'%');
 el(id+'Out').textContent=r.value+r.dataset.end;
 return +r.value;
}
function knobs(ids,onChange){
 for(const id of ids){
  tune(id,session[id]);
  el(id).oninput=()=>{retain({[id]:tune(id)});onChange()};
 }
}
function lesson(aim,goal,explain,extra='',more=''){
 el('aim').textContent=aim;
 el('guide').innerHTML=`<div class="assignmentRow"><b>动手试试</b><span>${goal}</span></div>
 <details data-expand><summary>原理与验证</summary>${explain.map(x=>'<p>'+x+'</p>').join('')}</details>${extra}
 <div class="connect"><b>继续探索</b><a href="atlas.html#topic/${unit.topic}">知识点 ${unit.topic.replace('-','.')} ↗</a><a href="index.html#${unit.lab}">配套实验 ↗</a>${more}</div>`;
}
function openWork(){
 stopWork();stopWork=()=>{};
 const [mode,id,intent]=location.hash.slice(1).split('/');
 const before=workspaceView.read('work/last');
 const key=mode?mode+'/'+(id||before[mode]||''):before.key;
 unit=workList.find(r=>r.key===key)||workList.find(r=>r.mode===mode)||workList[0];
 if(location.hash!=='#'+unit.key)history.replaceState(null,'','#'+unit.key);
 workspaceView.write('work/last',{...before,key:unit.key,[unit.mode]:unit.id});
 session=workspaceView.read('work/'+unit.key);
 learning.visit('work',unit.key,unit.name);
 if(intent==='redo'){
  delete session.answer;delete session.choice;delete session.fixed;
 }
 el('modes').innerHTML=workIndex.map(([k,name],i)=>`<a href="#${k}" ${k===unit.mode?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${art[i]}"/></svg>${name}</a>`).join('');
 const rows=workList.filter(r=>r.mode===unit.mode);
 el('choose').setAttribute('aria-label','切换'+unit.category+'练习');
 el('choose').innerHTML=rows.map(r=>`<option value="${r.key}"></option>`).join('');
 el('choose').value=unit.key;
 el('heading').textContent=unit.name;
 document.title=unit.name+' · '+unit.category+' · 进阶工坊';
 for(const [target,n] of [['back',-1],['forward',1]]){
  const next=workList[(workList.indexOf(unit)+n+workList.length)%workList.length];
  const label=next.mode===unit.mode?next.name:next.category+' · '+next.name;
  el(target).textContent=n===1?label+' →':'← '+label;
  el(target).href='#'+next.key;
 }
 updateCount();
 el('finish').disabled=false;el('finish').title='';
 if(document.fullscreenElement===el('desk'))document.exitFullscreen().catch(()=>{});
 el('desk').classList.remove('screenCompare');
 el('finish').hidden=['debug','build'].includes(unit.mode);
 if(unit.mode==='ta')el('finish').disabled=true;
 el('assessed')?.remove();
 if(el('finish').hidden||unit.mode==='ta'){
  const tag=document.createElement('span');tag.id='assessed';tag.setAttribute('role','status');
  el('finish').after(tag);
 }
 el('keep').textContent='工坊进度与参数保存在当前浏览器，换设备前可在学习中心备份。';
 try{localStorage.getItem('render.work')}catch{el('keep').textContent='浏览器未允许存储，请及时下载作品。'}
 el('desk').className=unit.mode;
 el('desk').replaceChildren();el('guide').replaceChildren();
 const run={shader:openShader,math:()=>openGeometry(),build:()=>openPipeline(),debug:()=>openDiagnosis(),ta:openShader}[unit.mode];
 stopWork=run()||(()=>{});
 updateCount();reading.apply(el('guide'));
 window.scrollTo(0,0);
}
el('choose').onchange=e=>location.hash=e.target.value;
el('finish').onclick=()=>{if(!['ta','debug','build'].includes(unit.mode)&&!el('finish').disabled)markDone(!doneUnit(unit.key))};
window.addEventListener('storage',e=>{if(e.key?.startsWith('render.work.done.1/'))updateCount()});
window.addEventListener('hashchange',openWork);
openWork();
