'use strict';
(()=>{
 const {lessons,byId,docs,sections}=projectGuide;
 const $=s=>document.getElementById(s), esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const labels=['背景与问题','技术与做法','排查与验证','概念与自测'];
 const to=(id,i=0)=>'#'+id+'/'+i;
 const state=id=>learning.read(learning.view+'guide/'+id,{});
 const last=id=>{const x=state(id).stage;return Number.isInteger(x)&&x>=0&&x<=3?x:0};
 const passed=id=>learning.read(learning.prefix+'answer/guide/'+id,{})?.pass===true;
 const films={motion:'wind/motion',occlusion:'wind/neural',denoise:'denoise/ai',market:'lights/lights',gate:'gate/csm',halo:'orbit/night'};
 const captions=['最终目标是画出这座岛。先让窗口显示海绿色。','观察线框，栈桥、屋顶和叶片都由三角形拼成。','移动镜头时，模型数据可以留在原处。','留意栈桥桥面与下方支柱的遮挡。','看一看弯曲表面从亮到暗的过渡。','向阳的地面也会被树木遮挡。','后处理示例。观察金属高光和灯管的亮度差。','盯住旋转的叶片，留意刚刚露出来的墙面。','注意桶底紧挨木板的那一圈暗色。','比较墙面颗粒与雕像背后金环的细边。','固定同一条街，看哪些地方挤满了灯。','观察台阶上树叶边缘和远处横梁的影子。','观察金环的细亮线与外圈光晕。'];
 const diagrams=[['网页选中模型','文件接收完成','宿主执行导入','检查场景结果'],['输入 G、X、1','对象与选区','记录确认操作','逐步对照几何'],['对齐两套模型','找对应三角形','取 UV 或烘焙','检查引擎效果']];
 let active,stage;
 function remember(data){learning.put(learning.view+'guide/'+active.id,{...state(active.id),...data})}
 function directory(){
  const filter=$('findGuide').value.trim().toLowerCase().split(/\s+/);
  const list=lessons.filter(l=>filter.every(q=>[l.category===0?'directx direct3d 11 dx11 shader 图形 api 着色器 入门':'',sections[l.category],l.name,l.title,l.context,l.method,l.fault,l.terms.flat(),l.one,l.two].join(' ').toLowerCase().includes(q)));
  $('guideList').innerHTML=sections.map((group,i)=>{
   const g=list.filter(l=>l.category===i);
   return g.length?`<section><h3>${group}</h3>${g.map(l=>`<a href="${to(l.id,last(l.id))}" ${active.id===l.id?'aria-current="page"':''}><span>${l.name}</span><small>${passed(l.id)?'✓':l.time+'′'}</small></a>`).join('')}</section>`:''
  }).join('')||'<p>换个词试试，比如“阴影”。</p>';
  const n=lessons.filter(l=>passed(l.id)).length;
  $('passCount').textContent=n+' / '+lessons.length;$('guideProgress').value=n;
  const a=$('guideList').querySelector('[aria-current]'),listBox=$('guideList');
  if(a&&listBox.clientHeight&& (a.offsetTop<listBox.scrollTop||a.offsetTop+a.offsetHeight>listBox.scrollTop+listBox.clientHeight))listBox.scrollTop=a.offsetTop-listBox.clientHeight/2;
 }
 function intro(l){
  const view=l.category===2?`<ol class="conceptFlow">${diagrams[l.i-13].map(t=>`<li>${t}</li>`).join('')}</ol>`:
   `<figure><img src="../../images/${l.picture}.jpg" alt="${captions[l.i]}"><figcaption>${captions[l.i]}</figcaption></figure>`;
  const more=l.i===0?'<p class="firstTip">第一次学？沿着前七课走一遍，约 60 分钟。Mac 上可以直接做网页实验。运行原生 D3D11 工程需要 Windows。</p>':'';
  return `<div class="caseStart">${view}<div><h2>${l.category===2?'工作流示例':'项目背景'}</h2><p>${l.context}</p><h2>为什么要做这一步？</h2><p>${l.why}</p></div></div>${more}<div class="leadIn"><b>接下来要解决</b><span>${l.method}</span></div>`;
 }
 function plan(l){
  const examples=guideExamples[l.id].map(([src,code,why],j)=>`<section class="guideCode"><div><b>${esc(src)}</b><button type="button" data-copy="${j}">复制</button></div><pre tabindex="0"><code>${esc(code)}</code></pre><p>${esc(why)}</p></section>`).join('');
  return `<h2>${l.method}</h2><p>${l.one}</p><p>${l.two}</p>${examples}`;
 }
 function resources(l){
  const original=l.category===0?`<a href="../FirstLight/开始学习.html#0${l.i+1}">原课实验（WebGL）↗</a>`:films[l.id]?`<a href="../../index.html#film/${films[l.id]}">看项目视频与实测 ↗</a>`:'';
  const deep={motion:'code/index.html#motion/Temporal.hlsl/31',occlusion:'code/index.html#ao/Neural.hlsl/48',denoise:'code/index.html#denoise/gpu.js/98',market:'code/index.html#lights/market.js/486',gate:'interview/index.html#lights/gate-pcf',halo:'code/index.html#bloom/Pyramid.hlsl/34'}[l.id];
  const detail=deep?'<a href="../'+deep+'">'+(l.id==='gate'?'看 PCF 采样推导':'读项目源码')+' ↗</a>':'';
  const reading=l.reading.map(k=>`<a href="${docs[k][1]}" target="_blank" rel="noopener noreferrer">${docs[k][0]} ↗</a>`).join('');
  return `<section class="guideRefs"><h3>配套练习</h3><div>${original}${detail}<a href="atlas.html#topic/${l.topic}">知识点 ${l.topic} →</a>${l.category!==2?`<a href="index.html#${l.lab}">相关参数实验 →</a>`:''}</div>${reading?`<h3>联网阅读</h3><div>${reading}</div>`:''}</section>`;
 }
 function debug(l){
  return `<div class="fault"><small>${l.category===1?'项目中的难点':'排查示例'}</small><h2>${l.fault}</h2></div><div class="howfix"><section><h3>怎么定位</h3><p>${l.diagnose}</p></section><section><h3>怎么解决</h3><p>${l.repair}</p></section></div><div id="guideTry"></div><h3>怎样确认有效？</h3><p>${l.test}</p>${l.id==='motion'?'<details class="recall"><summary>还有一次故障，离线结果与 HLSL 为什么对不上？</summary><p>采样位置正好落在像素边界时，先除再乘可能把 5 算成 4.999999。向下取整就会读到相邻格子的深度，连旧色能否使用的判断都可能翻转。</p><p>统一为像素中心直接乘尺寸比、加偏移，再向下取整。重新采样训练后，在四个镜头的 299,300 个点上，NumPy 与 HLSL 最大通道差为 1 个色阶。这项检查只衡量两份实现是否一致。</p></details>':''}${l.category===1?'<small class="sourceHint">依据项目既有的对照记录。画质与耗时的测试条件见配套视频页，交互算例仅用于解释原理。</small>':''}`
 }
 function basics(l){
  return `<h2>这次用到的概念</h2><dl>${l.terms.map(([name,desc])=>`<dt>${name}</dt><dd>${desc}</dd>`).join('')}</dl><section class="gQuiz"><h3>${l.ask}</h3><div class="choices">${l.options.map((v,i)=>`<button data-pick="${i}">${v}</button>`).join('')}</div><p id="reply" role="status"></p></section><details class="recall"><summary>合上讲解，试着自己复盘</summary><label>原来哪里不够用？为什么选这个方法？碰到的第二个难点是什么？怎么证明解决了？<textarea id="recap" rows="4" maxlength="6000" placeholder="试着把这四句话连起来……"></textarea></label><small id="recapTip">在此浏览器中保存，可通过学习中心备份。</small></details>`;
 }
 function quiz(l,redo){
  const pick=(i,save)=>{
   const pass=i===l.key;
   document.querySelectorAll('[data-pick]').forEach(btn=>{btn.setAttribute('aria-pressed',Number(btn.dataset.pick)===i);btn.classList.toggle('miss',!pass)});
   $('reply').textContent=pass?'答对了。'+l.note:'再试一次。'+l.note;
   if(save){learning.answer('guide',l.id,pass,l.ask,l.options[i],l.options[l.key]+'。'+l.note,l.topic);directory()}
  };
  const prev=learning.read(learning.prefix+'answer/guide/'+l.id,{}),i=l.options.indexOf(prev.given);
  if(!redo&&i>=0)pick(i,false);
  document.querySelectorAll('[data-pick]').forEach(btn=>btn.onclick=()=>pick(+btn.dataset.pick,true));
  $('recap').value=typeof state(l.id).text==='string'?state(l.id).text:'';
  $('recap').oninput=()=>{remember({text:$('recap').value});$('recapTip').textContent=state(l.id).text===$('recap').value?'复盘笔记已保存在本机':'保存失败，请先复制文字。'};
 }
 function render(){
  const [id,n]=location.hash.slice(1).split('/');
  const lastGuide=learning.rows('recent/guide/').map(r=>r.key.split('/').pop()).find(k=>byId.has(k));
  const l=active=byId.get(id)||byId.get(lastGuide)||lessons[0];
  stage=n==='redo'?3:/^[0-3]$/.test(n)?+n:last(l.id);
  if(location.hash!==to(l.id,stage))history.replaceState(null,'',to(l.id,stage));
  remember({stage});learning.visit('guide',l.id,l.name);directory();
  $('guideSide').classList.remove('opened');$('showGuide').setAttribute('aria-expanded','false');
  document.title=l.name+' · 项目导学';
  $('gCrumb').textContent=sections[l.category]+'　/　'+l.name;
  $('gTime').textContent='约 '+l.time+' 分钟';
  $('gTitle').textContent=l.title;
  $('gSteps').innerHTML=labels.map((v,i)=>`<a href="${to(l.id,i)}" ${stage===i?'aria-current="step"':''}><small>0${i+1}</small>${v}</a>`).join('');
  $('gText').innerHTML=[intro,plan,debug,basics][stage](l);
  if(stage===2)guideLab(l.id,$('guideTry'));
  if(stage===3)quiz(l,n==='redo');
  if(stage===1)document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{
   const pre=b.parentElement.nextElementSibling;
   try{await navigator.clipboard.writeText(pre.innerText);b.textContent='已复制'}
   catch{const sel=getSelection();sel.selectAllChildren(pre);b.textContent='已选中，请手动复制'}
  });
  const next=lessons[l.i+1],prev=lessons[l.i-1];
  $('gTurn').innerHTML=`<a href="${stage?to(l.id,stage-1):prev?to(prev.id,3):'atlas.html#routes'}">← ${stage?labels[stage-1]:prev?'上一课':'学习路线'}</a><a class="go" href="${stage<3?to(l.id,stage+1):next?to(next.id):'center.html'}">${stage<3?labels[stage+1]:next?'下一课　'+next.name:'查看学习进度'}　→</a>`;
  $('gLinks').innerHTML=resources(l);
  scrollTo(0,0);
 }
 $('showGuide').onclick=()=>{const open=$('guideSide').classList.toggle('opened');$('showGuide').setAttribute('aria-expanded',open);if(open){directory();$('findGuide').focus()}};
 $('findGuide').oninput=directory;
 $('guideList').onclick=e=>{if(e.target.closest('a')){$('guideSide').classList.remove('opened');$('showGuide').setAttribute('aria-expanded','false')}};
 window.addEventListener('hashchange',render);window.addEventListener('pageshow',e=>{if(e.persisted)render()});render();
})();
