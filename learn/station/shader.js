'use strict';
// Also included in the exported viewer. Only GLSL is accepted by the editor.
function makeCanvas(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('当前浏览器未开启 WebGL 2。可下载片元源码，或在支持 WebGL 2 的浏览器打开本页。');
 const vertex=`#version 300 es
 void main(){
   vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
   gl_Position=vec4(p,0.,1.);
 }`;
 let prog,locations;
 function compile(src){
  const parts=[],candidate=gl.createProgram();
  try{
   for(const [type,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,src]]){
    const part=gl.createShader(type);parts.push(part);
    gl.shaderSource(part,text);gl.compileShader(part);
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(part)||'编译未通过');
    gl.attachShader(candidate,part);
   }
   gl.linkProgram(candidate);
   if(!gl.getProgramParameter(candidate,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(candidate)||'链接未通过');
   gl.useProgram(candidate);
   if(prog)gl.deleteProgram(prog);
   prog=candidate;
   locations=['uSize','uTime','uTint','uA','uB'].map(k=>gl.getUniformLocation(prog,k));
  }catch(e){gl.deleteProgram(candidate);throw e}
  finally{parts.forEach(part=>gl.deleteShader(part))}
 }
 function draw({a,b,tint,time}){
  if(!prog||gl.isContextLost())return;
  const [size,t,col,x,y]=locations;
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.uniform2f(size,canvas.width,canvas.height);
  gl.uniform1f(t,time);gl.uniform1f(x,a);gl.uniform1f(y,b);
  gl.uniform3fv(col,tint.slice(1).match(/../g).map(v=>parseInt(v,16)/255));
  gl.drawArrays(gl.TRIANGLES,0,3);
 }
 function dispose(){
  if(prog)gl.deleteProgram(prog);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
 }
 return {compile,draw,dispose};
}
function standaloneShader(name,source,settings){
 const data=JSON.stringify([source,settings]).replaceAll('<','\\u003c');
 return `<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title>
 <style>body{margin:0;color:#f2f3ee;background:#071520;font:16px/1.7 sans-serif}main{max-width:1100px;margin:4vh auto;width:94%}canvas{width:100%}button{font:inherit;padding:5px 16px}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>
 <main><h1>${name}</h1><canvas width="960" height="600"></canvas><p id="message"></p><button></button><details><summary>片元源码与参数</summary><pre></pre></details></main>
 <script>
 ${makeCanvas.toString()}
 const [src,cfg]=${data};
 document.querySelector('pre').textContent=JSON.stringify(cfg,null,2)+'\\n'+src;
 const btn=document.querySelector('button');
 try{
  const gpu=makeCanvas(document.querySelector('canvas'));gpu.compile(src);
  let clock=performance.now(),frameId;
  function frame(now){
   if(!cfg.paused)cfg.time+=(now-clock)*.001;
   gpu.draw(cfg);clock=now;if(!cfg.paused)frameId=requestAnimationFrame(frame);
  }
  function label(){btn.textContent=cfg.paused?'播放':'暂停'}
  btn.onclick=()=>{cancelAnimationFrame(frameId);cfg.paused=!cfg.paused;label();if(!cfg.paused){clock=performance.now();frameId=requestAnimationFrame(frame)}};
  label();frame(clock);
 }catch(e){document.getElementById('message').textContent=e.message;btn.disabled=true}
 </script></html>`;
}
const taBrief={
 toon:['为一组道具建立统一的三档明暗。让主光转动时，高光仍与底色分离。','在两种主色下各保存一张静帧，再用同一视角输出连续转光演示。','先用点乘生成灰阶，钳制后分档，再用半程向量生成高光遮罩。分别把档数、主色和高光阈值暴露为材质参数。',['能数出亮、中、暗三档底色','高光大小可调且不改变色阶位置','轮廓在亮色和暗色背景上可读']],
 burn:['为道具退场制作一枚可控的消散徽章。进度控制轮廓，宽度只控制余烬。','输出完整、半消散和仅剩碎片三张对照图。说明遮罩与发光各用了哪一段数值。','在材质中采样噪声并减去进度，用差值的正负驱动裁切。同一差值用平滑阶跃做内侧发光，避免先裁掉亮边。',['进度为 0 时徽章完整','固定阈值，调整亮边时缺口位置不变','进度为 1 时没有残留亮点']],
 rim:['为防御技能制作能量护盾。中心要能看清角色，边缘在低亮度场景中仍需可辨。','输出常态、脉冲和受击配色三种方案。用同一时间点比较边缘厚度。','用世界空间法线和指向相机的方向做点乘，取反后做幂运算。叠加由高度和时间生成的扫描条，接入自发光。球心透光效果需在引擎中另接透明度。',['指数增大时亮边变窄','扫描速度为 0 时条纹静止','主色切换后仍能看清球内网格']]
};
function highlight(text){
 const pattern=/(\/\/[^\n]*|#[^\n]*|\b(?:float|int|vec[234]|mat[234]|uniform|void|bool|if|else|for|return|precision|highp|out|in|const|break)\b|\b[A-Za-z_]\w*(?=\s*\()|\b(?:u[A-Z]\w*|gl_\w+)\b|(?:\d+\.\d*|\.\d+|\b\d+\b))/g;
 return text.split(pattern).map((v,i)=>{
  if(i%2===0)return safe(v);
  const cls=v.startsWith('//')?'comment':/^[.\d]/.test(v)?'num':/^(u[A-Z]|gl_)/.test(v)?'uniform':/^(vec|mat|int|uniform|void|float|if|else|precision|out|in|return|highp|bool|const|for|#)/.test(v)?'key':'fun';
  return '<span class="'+cls+'">'+safe(v)+'</span>';
 }).join('');
}
// Poses store parameters, not screenshots. Thumbnails and the contact sheet
// both go through the project's own shader at the stored time.
function compareLooks(mat,canvas,read,gpu,apply,source,base){
 const looks=Array.from({length:3},(_,i)=>session.looks?.[i]||null);
 const section=document.createElement('details');
 section.className='lookPanel';section.open=looks.some(Boolean);
 section.innerHTML='<summary>作品对照 · 保存三版参数</summary><p>把当前画面存到任意一格。调出时会暂停在保存的时间点，三格存满后可导出对照图。</p>'+
  '<div class="lookList">'+looks.map((_,i)=>'<div><canvas width="400" height="250" aria-label="方案 '+(i+1)+' 预览"></canvas><small></small><div class="row"><button>存入 '+(i+1)+'</button><button>调出</button></div></div>').join('')+'</div>'+
  '<button class="ink" id="sheet">导出三版对照 PNG ↓</button>';
 el('desk').append(section);
 const rows=[...section.querySelector('.lookList').children];
 function describe(info){return mat.a[0]+' '+info.a+'  ·  '+mat.b[0]+' '+info.b}
 function sync(){
  rows.forEach((row,i)=>{
   const info=looks[i],c=row.querySelector('canvas'),ctx=c.getContext('2d');
   if(info){
    gpu.draw(info,info.source??base);ctx.drawImage(canvas,0,0,c.width,c.height);
   }else{
    ctx.fillStyle='#e5eeea';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#54766a';
    ctx.font='24px sans-serif';ctx.textAlign='center';ctx.fillText('方案 0'+(i+1),200,132);
   }
   row.querySelector('small').textContent=info?describe(info):'尚未保存';
   const [store,show]=row.querySelectorAll('button');
   store.onclick=()=>{
    if(looks[i]&&!confirm('用当前画面覆盖方案 0'+(i+1)+'？'))return;
    looks[i]={...read(),source};retain({looks});sync();
   };
   show.disabled=!info;show.onclick=()=>{
    if((info.source??base)!==source&&!confirm('这份方案使用另一版代码。调出时会保留现有草稿，并切换到当时的代码和参数。'))return;
    apply(info);
   };
  });
  gpu.draw(read());el('sheet').disabled=!looks.every(Boolean);
 }
 el('sheet').onclick=()=>{
  const out=document.createElement('canvas');out.width=2544;out.height=758;
  const ctx=out.getContext('2d');
  ctx.fillStyle='#10212b';ctx.fillRect(0,0,out.width,out.height);
  ctx.fillStyle='#ecf5ef';ctx.font='600 42px sans-serif';ctx.fillText(unit.name,48,68);
  ctx.fillStyle='#90b0ab';ctx.font='25px sans-serif';ctx.textAlign='right';ctx.fillText('材质方案对照   /   GLSL ES 3.00',2496,65);ctx.textAlign='left';
  looks.forEach((info,i)=>{
   const x=48+i*824;
   gpu.draw(info,info.source??base);ctx.drawImage(canvas,x,106,800,500);
   ctx.fillStyle=info.tint;ctx.fillRect(x,646,25,25);
   ctx.fillStyle='#edf3f1';ctx.font='600 28px sans-serif';ctx.fillText('0'+(i+1)+'    '+describe(info),x+44,668);
   ctx.fillStyle='#adc5c4';ctx.font='23px monospace';ctx.fillText(info.tint.toUpperCase()+'    '+info.time.toFixed(2)+' s',x+44,714);
  });
  gpu.draw(read());grab(out,unit.id+'-variants');
 };
 sync();
}

function openShader(){
 const ta=unit.mode==='ta',id=unit.id,mat=materials[id],brief=taBrief[id];
 const base=uniforms+mat.code;
 const book=versionBook(id,base),old=book.initial();
 let draft=ta?old.working:old.text,prior=old.working,disk=book.disk,dirty=false,historyPanel;
 const redoAcceptance=ta&&((session.accepted??base)!==draft);
 if(redoAcceptance){
  retain({checks:[false,false,false],accepted:draft});markDone(false);
 }
 let paused=session.paused??matchMedia('(prefers-reduced-motion: reduce)').matches;
 let time=Number.isFinite(session.time)?session.time:1.2,frame=0,delay,stamp=0,alive=true,gpu;
 const read=()=>({a:+el('a').value,b:+el('b').value,tint:el('tint').value,paused,time});
 const controls=`<div class="uniforms">${slider('a',...mat.a)}${slider('b',...mat.b)}
 <label class="colorLabel">主色<input type="color" id="tint" aria-label="材质主色" value="${mat.tint}"></label></div>`;
 const editor=`<div class="editBox">
 <div class="editBar"><b><i></i>${id}.frag</b><button id="historyBtn">版本</button><button id="undoCode">还原示例</button><button id="run" title="⌘ / Ctrl + Enter">▷ 运行</button></div>
 <div class="editor"><pre id="nums" aria-hidden="true"></pre><pre id="paintCode" aria-hidden="true"></pre><textarea id="code" aria-label="GLSL 片元着色器源码" wrap="off" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
 <div class="compileLine"><span role="status" id="report"></span><button id="jump" hidden>定位</button><span id="cache"></span></div></div>`;
 const client=ta?`<div class="client"><h2>项目要求</h2><p>${brief[0]}</p>
 <h2>验收清单</h2><small id="edition"></small>${brief[3].map((v,i)=>`<label><input type="checkbox" id="check${i}">${v}</label>`).join('')}
 <div class="deliverable"><b>作品集交付</b><p>${brief[1]}</p></div>
 <a id="openCode" href="#shader/${id}">在 Shader 编程中继续修改 →</a><small>参数与编辑器同步，使用本页最后编译成功的版本。</small><p role="status" id="report"></p></div>`:'';
 const viewer=`<section class="viewer"><div class="movie"><canvas width="800" height="500" id="gpu" aria-label="${unit.name} 实时画面"></canvas><strong id="noGL" hidden></strong>
 <span class="gpuTag">WebGL 2</span><button id="shot" title="保存当前画面">保存 PNG ↓</button></div>
 <div class="timeline"><button id="play"></button><input aria-label="时间轴，单位秒" type="range" min="0" max="30" step="0.01" id="time"><output id="clock"></output></div>${controls}</section>`;
 el('desk').innerHTML=`<div class="twins">${ta?viewer+client:editor+viewer}</div>
 <div class="tools"><button id="resetParams">重置参数</button><button id="collect" class="basic">存入作品集</button><button id="saveFrag">下载 .frag ↓</button><button class="ink" id="showcase">导出独立演示 ↓</button></div>`;
 if(!ta){
  const full=document.createElement('button');full.id='compareFull';full.className='basic';full.textContent='全屏对照';
  el('resetParams').after(full);
  full.onclick=async()=>{
   const desk=el('desk');
   if(document.fullscreenElement===desk){await document.exitFullscreen();return}
   if(desk.classList.contains('screenCompare')){desk.classList.remove('screenCompare');full.textContent='全屏对照';return}
   try{await desk.requestFullscreen()}catch{desk.classList.add('screenCompare');full.textContent='退出全屏'}
  };
 }
 function fullLabel(){if(!ta&&el('compareFull'))el('compareFull').textContent=document.fullscreenElement?'退出全屏':'全屏对照'}
 function closeFull(e){if(e.key==='Escape'&&el('desk').classList.contains('screenCompare')){el('desk').classList.remove('screenCompare');fullLabel()}}
 document.addEventListener('fullscreenchange',fullLabel);
 document.addEventListener('keydown',closeFull);
 const context=ta?'<details data-expand><summary>移植到引擎材质</summary><p>'+brief[2]+'</p><p>演示导出当前参数、动画状态和完整 GLSL 源码。引擎内需重新接线并验证色彩和混合设置。</p></details>':
 '<details><summary>输入变量与快捷键</summary><p>uA 和 uB 对应从左到右的两个滑杆，uTint 是主色，uTime 是秒数，uSize 是画布宽高。编辑后自动编译，也可以按 ⌘ / Ctrl + Enter。片元输出为 frag。</p><p>导出的 .frag 是 GLSL ES 3.00 源码，运行时需要传入上述变量。独立 HTML 包含运行程序和当前参数，可以离线打开。</p></details>';
 const next=ta?'':brief?'<a href="#ta/'+id+'">TA 项目验收 →</a>':id==='normal'?'<a href="#math/tbn">切线空间基底 →</a><a href="#debug/groove">诊断凹凸反向 →</a>':'';
 lesson(ta?'调整材质，逐条验收，再输出可独立播放的作品。':mat.aim,mat.goal,mat.notes,context,next);
 const canvas=el('gpu'),report=el('report'),box=el('code'),cache=el('cache');
 if(ta){
  el('edition').textContent=(redoAcceptance?'代码已更新，请重新验收。':'')+(draft===base?'原始示例':'自定义代码')+(old.text!==old.working?' · 有未编译的草稿':'');
 }
 function status(){if(cache)cache.textContent=disk?'本机草稿':'请下载保存'}
 function otherEditor(e){
  if(!ta||e.key!==learning.code+id+'.working'||!e.newValue||e.newValue===draft)return;
  const note=el('edition');
  note.textContent='另一页有新代码。';
  const button=document.createElement('button');button.textContent='载入并重新验收';
  button.onclick=()=>{book.initial(true);openWork()};
  note.append(button);
 }
 window.addEventListener('storage',otherEditor);
 function paint(){gpu?.draw(read())}
 function clock(){
  el('play').textContent=paused?'▷ 播放':'Ⅱ 暂停';
  el('clock').textContent=time.toFixed(2)+' s';
  const horizon=Math.max(30,Math.ceil(time/30)*30);
  el('time').max=horizon;el('time').value=time;el('time').style.setProperty('--pct',time/horizon*100+'%');
 }
 function tick(now){
  if(!alive||paused||!gpu)return;
  if(now-stamp>=1000/30){
   if(stamp)time+=Math.min(.1,(now-stamp)/1000);
   stamp=now;clock();paint();
  }
  frame=requestAnimationFrame(tick);
 }
 function schedule(){
  cancelAnimationFrame(frame);stamp=0;clock();paint();
  if(!paused&&gpu)frame=requestAnimationFrame(tick);
 }
 function syncParams(){
  retain(read());
  if(brief){
   const sibling='work/'+(ta?'shader':'ta')+'/'+id;
   workspaceView.write(sibling,{...workspaceView.read(sibling),...read()});
  }
 }
 function change(){syncParams();paint()}
 knobs(['a','b'],change);
 if(/^#[a-f0-9]{6}$/i.test(session.tint))el('tint').value=session.tint;
 el('tint').oninput=change;
 el('play').onclick=()=>{paused=!paused;schedule();retain(read())};
 el('time').oninput=e=>{time=+e.target.value;paused=true;schedule();retain(read())};
 el('resetParams').onclick=()=>{
  tune('a',mat.a[4]);tune('b',mat.b[4]);el('tint').value=mat.tint;time=1.2;schedule();retain(read());
 };
 el('collect').onclick=()=>{
  paint();
  if(learning.saveArt(canvas,unit,draft,read())){
   el('collect').textContent='✓ 已入集';
   el('keep').innerHTML='已保存，前往 <a href="center.html#works">我的作品集 →</a>';
  }
 };
 el('shot').onclick=()=>{paint();grab(canvas,id+'-'+time.toFixed(2))};
 el('saveFrag').onclick=()=>saveFile(id+'.frag',draft);
 el('showcase').onclick=()=>saveFile(id+'.html',standaloneShader(unit.name,draft,read()),'text/html');
 function errorState(e){
  report.classList.add('bad');report.textContent=e.message;
  el('collect').disabled=el('showcase').disabled=true;
  if(!box)return;
  const match=/(?:ERROR:\s*)?\d+:(\d+)/i.exec(e.message);
  el('jump').hidden=!match;
  if(match){
   const n=Math.max(1,Number(match[1]));
   el('jump').textContent='第 '+n+' 行';
   el('jump').onclick=()=>{
    const lines=box.value.split('\n'),start=lines.slice(0,n-1).reduce((a,b)=>a+b.length+1,0);
    box.focus();box.setSelectionRange(start,start+(lines[n-1]||'').length);
    box.scrollTop=Math.max(0,(n-4)*23);
   };
  }
 }
 function compile(reason){
  clearTimeout(delay);
  if(!gpu)return;
  try{
   gpu.compile(draft);paint();
   report.classList.remove('bad');
   report.textContent=ta?'':'✓ 编译通过';
   el('collect').disabled=el('showcase').disabled=false;
   if(box){
    el('jump').hidden=true;
    prior=draft;
    if(dirty||reason){
     disk=book.write(draft,prior,reason);dirty=false;status();historyPanel?.populate();
    }
   }
  }catch(e){
   errorState(e);
   if(box&&reason){disk=book.write(draft,prior,reason);status()}
   historyPanel?.populate();
   if(box)report.textContent='画面保留上次结果 · '+e.message;
  }
 }
 function init(){
  try{
   gpu=makeCanvas(canvas);el('noGL').hidden=true;el('shot').disabled=false;
   gpu.compile(base);
   if(prior!==base&&prior!==draft)try{gpu.compile(prior)}catch{}
   compile();
  }catch(e){
   errorState(e);el('noGL').textContent=e.message;el('noGL').hidden=false;el('shot').disabled=true;
  }
  if(ta)document.querySelectorAll('.client input').forEach(b=>b.disabled=!gpu||report.classList.contains('bad'));
  schedule();
 }
 canvas.addEventListener('webglcontextlost',e=>{
  if(!alive)return;
  e.preventDefault();cancelAnimationFrame(frame);gpu=null;
  el('noGL').textContent='绘图环境中断，等待恢复。';el('noGL').hidden=false;el('shot').disabled=true;
 });
 canvas.addEventListener('webglcontextrestored',()=>{if(alive)init()});
 if(ta){
  const boxes=Array.from(document.querySelectorAll('.client input'));

  boxes.forEach((input,i)=>{
   input.checked=session.checks?.[i]===true;
   input.onchange=()=>{retain({checks:boxes.map(ch=>ch.checked),accepted:draft});markDone(boxes.every(ch=>ch.checked))};
  });
  el('openCode').onclick=syncParams;
 }else{
  box.value=draft;
  function mirror(){
   el('nums').textContent=draft.split('\n').map((_,i)=>i+1).join('\n');
   el('paintCode').innerHTML=highlight(draft)+'\n';scroll();
  }
  function scroll(){
   el('nums').scrollTop=box.scrollTop;
   el('paintCode').scrollTop=box.scrollTop;el('paintCode').scrollLeft=box.scrollLeft;
  }
  box.onscroll=scroll;
  box.oninput=()=>{
   draft=box.value;mirror();
   dirty=true;disk=book.write(draft,prior);
   status();clearTimeout(delay);
   if(gpu){report.textContent='正在编译…';report.classList.remove('bad');el('jump').hidden=true;el('collect').disabled=el('showcase').disabled=true}
   delay=setTimeout(compile,380);
  };
  box.onkeydown=e=>{
   if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();compile('手动运行')}
   if(e.key==='Tab'&&!e.shiftKey&&box.selectionStart!==box.selectionEnd){e.preventDefault();box.setRangeText(box.value.slice(box.selectionStart,box.selectionEnd).replace(/^/gm,'  '),box.selectionStart,box.selectionEnd,'end');box.oninput()}
  };
  function restore(code){
   if(code===draft)return;
   if(!disk&&!confirm('当前草稿还未保存，仍然切换代码？'))return;
   book.fork();box.value=code;box.scrollTop=box.scrollLeft=0;box.oninput();compile('恢复版本');
  }
  historyPanel=versionPanel(book,base,box,restore);
  el('run').onclick=()=>compile('手动运行');
  el('undoCode').onclick=()=>{
   if(draft!==base&&!confirm('用原始示例替换这份代码草稿？可先下载 .frag 备份。'))return;
   restore(base);
  };
  mirror();status();
 }
 init();
 let boundSource=draft;
 if(ta&&gpu&&!report.classList.contains('bad'))compareLooks(mat,canvas,read,{draw:(info,source=draft)=>{
  if(!gpu)return;
  if(source!==boundSource){gpu.compile(source);boundSource=source}
  gpu.draw(info);
 }},info=>{
  tune('a',info.a);tune('b',info.b);el('tint').value=info.tint;
  paused=true;time=info.time;schedule();syncParams();
  const code=info.source??base;
  if(draft!==code&&book.write(code,code,'作品对照'))openWork();
 },draft,base);
 function keep(){
  if(dirty&&gpu)compile();
  syncParams();
 }
 window.addEventListener('pagehide',keep);
 return ()=>{keep();historyPanel?.stop();window.removeEventListener('storage',otherEditor);
  document.removeEventListener('fullscreenchange',fullLabel);document.removeEventListener('keydown',closeFull);
  window.removeEventListener('pagehide',keep);alive=false;cancelAnimationFrame(frame);clearTimeout(delay);gpu?.dispose()};
}
