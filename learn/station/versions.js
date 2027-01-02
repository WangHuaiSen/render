'use strict';
// Write to a fresh key on each editor opening. Another tab never overwrites
// an in-progress branch. The two legacy keys are only compatibility mirrors.
function versionBook(id,base){
 const {read,put,raw,uid,rows,prefix}=learning;
 const root='code/'+id+'/',draftKey=learning.code+id,goodKey=draftKey+'.working',cursor=prefix+'cursor/'+id;
 let writable='',updated=0,branch='',disk=true;
 const list=()=>rows(root);
 function point(key){
  branch=key;
  try{sessionStorage.setItem(cursor,key)}catch{}
 }
 function snapshot(text,working,label){
  const key=prefix+root+uid();
  const ok=put(key,{text,working,label,when:Date.now()});
  if(!ok)disk=false;
  return ok?key:'';
 }
 function initial(latest=false){
  let stored=list();
  if(!stored.length){
   const text=raw(draftKey),good=raw(goodKey);
   if(text!==null||good&&good!==base){
    snapshot(text??good,good??base,'升级前的草稿');stored=list();
   }
  }
  let here;try{here=sessionStorage.getItem(cursor)}catch{}
  const row=(!latest&&stored.find(v=>v.key===here))||stored[0];
  point(row?.key||'');
  return {text:row?.text??raw(draftKey)??base,working:row?.working??raw(goodKey)??base};
 }
 function write(text,working,reason='自动保存'){
  if(!writable||Date.now()-updated>60000)writable=prefix+root+uid();
  const when=Date.now();
  disk=put(writable,{text,working,label:reason,when});
  if(disk){
   point(writable);updated=when;
   try{
    localStorage.setItem(draftKey,text);localStorage.setItem(goodKey,working);
   }catch{disk=false;learning.warn()}
  }
  if(reason!=='自动保存')writable='';
  return disk;
 }
 function fork(){writable=''}
 function newer(){const top=list()[0];return top&&top.key!==branch&&top.text!==read(branch)?.text}
 return {list,initial,write,fork,newer,get current(){return branch},get disk(){return disk}};
}
function lineChanges(oldText,newText){
 const a=oldText.split('\n'),b=newText.split('\n');
 let start=0,suffix=0;
 while(start<Math.min(a.length,b.length)&&a[start]===b[start])start++;
 while(suffix<Math.min(a.length,b.length)-start&&a[a.length-1-suffix]===b[b.length-1-suffix])suffix++;
 if(start===a.length&&start===b.length)return '两份代码相同。';
 const diff=[...a.slice(start,a.length-suffix).map(s=>'− '+s),...b.slice(start,b.length-suffix).map(s=>'+ '+s)];
 return '从第 '+(start+1)+' 行起，− 所选版本，+ 当前草稿\n'+diff.join('\n');
}
function versionPanel(book,base,editor,restore){
 const section=document.createElement('details');
 section.className='versions';section.id='revisions';
 section.innerHTML='<summary>代码版本</summary><div class="versionBody"><div class="versionBar"><select aria-label="选择历史版本"></select><button id="restoreRevision" class="basic">恢复为新草稿</button><button id="getRevision" class="basic">下载此版</button></div><pre tabindex="0"></pre><small>每次重新打开编辑器后首次修改都会单独保存。点「运行」可保留一个版本。恢复时会保留当前草稿。</small></div>';
 el('desk').append(section);
 const pick=section.querySelector('select'),diff=section.querySelector('pre'),summary=section.querySelector('summary');
 let versions=[];
 const show=()=>{
  const selected=versions[pick.selectedIndex];
  if(!selected)return;
  diff.textContent=lineChanges(selected.text,editor.value);
  el('restoreRevision').disabled=editor.value===selected.text;
 };
 function populate(){
  const selected=versions[pick.selectedIndex]?.key;
  versions=[...book.list(),{key:'original',text:base,label:'原始示例'}];
  summary.textContent='代码版本 · '+versions.length+(book.newer()?'　有另一份草稿':'');
  pick.replaceChildren();
  versions.forEach((v,i)=>{
   const date=v.when?new Date(v.when).toLocaleString('zh-CN',{hour12:false})+'　':'';
   const opt=new Option(date+v.label+(v.key===book.current?' · 本页':'')+(v.working!==undefined&&v.text!==v.working?' · 待编译':''),String(i));
   pick.add(opt);
  });
  let idx=versions.findIndex(v=>v.key===selected);
  if(idx<0)idx=versions.findIndex(v=>v.text!==editor.value);
  pick.selectedIndex=Math.max(0,idx);show();
 }
 function changed(e){if(e.key?.startsWith(learning.prefix+'code/'+unit.id+'/'))populate()}
 el('getRevision').onclick=()=>saveFile(unit.id+'-version.frag',versions[pick.selectedIndex].text);
 el('restoreRevision').onclick=()=>{
  const target=versions[pick.selectedIndex].text;
  restore(target);populate();editor.focus({preventScroll:true});
 };
 el('historyBtn').onclick=()=>{section.open=true;populate();section.scrollIntoView({block:'center'})};
 pick.onchange=show;section.ontoggle=()=>{if(section.open)populate()};
 window.addEventListener('storage',changed);populate();
 return {populate,stop(){window.removeEventListener('storage',changed)}};
}
