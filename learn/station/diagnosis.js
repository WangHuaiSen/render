'use strict';
// option text and feedback are paired so each distraction teaches a check.
const faults={
 groove:{
  symptom:'光从上方照来，同一枚浮雕的上、下亮边却正好相反。左右方向基本一致。',
  answers:[
   ['把切线方向 X 取反','红通道控制沿切线的变化。它翻转的是左右，不会修正上下亮边。'],
   ['对齐副切线方向，翻转 Y','两张图的法线使用相反的副切线方向。只调整一次绿通道，检查亮边是否回到了上方。'],
   ['提高光照强度','能量变大时所有受光处一起变亮，亮边位置不会交换。']
  ],correct:1,patch:'n.y = -n.y',test:'换成正上方的光，再换正侧光。上下反转的错误在第一种情况下最明显。',more:['math/tbn','旋转切线基底']
 },
 cast:{
  symptom:'同一束斜光下，原来平整的底板整体过亮，浮雕暗部也消失了。',
  answers:[
   ['增加纹理分辨率','底板本应是常量法线，增加采样密度无法纠正方向偏移。'],
   ['降低材质反射率','压暗底色只能遮住症状，转动光源后错误仍会出现。'],
   ['将 RGB 解码到有符号方向','平坦法线存储为 (0.5, 0.5, 1)。若直接归一化，法线会朝右上倾斜。解码后应为 (0, 0, 1)。']
  ],correct:2,patch:'N = normalize(rgb * 2.0 - 1.0)',test:'将水纹法线的强度设为零，验证表面平坦时不会出现定向波纹。',more:['shader/normal','检查解码代码']
 },
 weave:{
  symptom:'三角形顶点没有移动，但远端的格子和近端一样宽。沿斜面看，格子像贴在屏幕上。',
  answers:[
   ['用 1/w 做透视校正','屏幕重心权重不能直接插值透视投影前的 UV。先插值 UV/w 和 1/w，再把两者相除。'],
   ['提高纹理过滤等级','过滤能减轻闪烁，无法修复取样位置本身的系统偏移。'],
   ['翻转整个纹理的 V 轴','翻转只会改变方向，远处的格子仍不会收窄。']
  ],correct:0,patch:'uv = interp(uv / w) / interp(1 / w)',test:'在像素实战中把右顶点距离推远，对比模拟故障开启前后的格子密度。',more:['build/uv','查看插值函数']
 },
 shadow:{
  symptom:'球体亮暗正常，却像飘在地板上。留意地板上本该被挡住的光。',
  answers:[
   ['增加环境补光','补光会继续提亮被挡住的地方，阴影轮廓仍然缺失。'],
   ['把所有法线反向','法线控制表面朝向，无法判断从地板到灯的路上是否遇到球。'],
   ['限制阴影射线的有效距离并测试遮挡','检查从受光点到光源这一段是否被球挡住。被遮挡时只去掉直接光，保留环境光。']
  ],correct:2,patch:'direct = blocked ? 0 : direct',test:'左右移动灯光，检查阴影方向。若物体在光源后方，它不应产生这盏灯的遮挡。',more:['practicum.html#light','移动光源验证']
 },
 edge:{
  symptom:'徽章的缺口与参考图吻合，沿着缺口本应发亮的金色细线却消失了。',
  answers:[
   ['重新生成随机噪声','轮廓已经一致。重新生成噪声会改变缺口位置。'],
   ['将发光区放在保留的一侧','保留条件是场值减阈值不小于零。如果给差值反号，发光区就落在已被裁掉的部分。'],
   ['把阈值减半','这会改变消散进度，不能让被裁掉的像素重新贡献亮边。']
  ],correct:1,patch:'edge = 1 - smoothstep(0, width, field - cutoff)',test:'固定阈值逐步增加亮边宽度，确认轮廓不随之移动。',more:['ta/burn','制作消散徽章']
 },
 gamma:{
  symptom:'黑白两端一致，中间调明显偏暗。测试图给出同一组线性灰阶。',
  answers:[
   ['在输出端进行一次 sRGB 编码','将线性值直接写入按 sRGB 显示的通道会让中间调变暗。线性 0.18 应编码为约 0.461。'],
   ['整体曝光翻倍','整体乘 2 会让高光截断，不能还原正确的中间调。'],
   ['对线性数据再次做 sRGB 解码','重复解码会继续压低中灰值。先核对纹理和目标缓冲各自执行的转换。']
  ],correct:0,patch:'outRGB = linearToSRGB(linearRGB)',test:'检查输出目标是否已经自动编码。这里用普通 8 位 Canvas 模拟，生产管线应避免在硬件自动编码之前重复转换。',more:['index.html#color','查看色彩实验']
 }
};
function faultFrame(id,wrong){
 if(id==='weave')return rasterizer({a:7,b:4.7,step:2,fault:wrong});
 if(id==='shadow')return sphereScene({a:-2.5,b:55,step:2,fault:wrong});
 if(id==='edge')return burnMaterial({a:.44,b:.069,step:2,fault:wrong});
 if(id==='gamma')return (u,v)=>{
  const linear=v<.4?u:v<.75?Math.floor(u*9)/8:.18;
  const srgb=linear<=.0031308?12.92*linear:1.055*linear**(1/2.4)-.055;
  const byte=255*(wrong?linear:srgb);
  return [byte,byte,byte];
 };
 return (u,v)=>{
  const x=(u-.5)*5/3,y=.5-v,r=Math.hypot(x,y);
  if(r>.431)return [14+10*v,35+14*v,47+18*v];
  const a=Math.atan2(y,x);
  const h=(p,q)=>{
   const d=Math.hypot(p,q),wave=Math.cos(6*Math.atan2(q,p));
   return .09*Math.exp(-1400*(d-.37)**2)+.13*Math.exp(-380*(d-.203-.088*wave)**2)+.14*Math.exp(-380*d*d);
  };
  let X=(h(x-.002,y)-h(x+.002,y))/.004,Y=(h(x,y-.002)-h(x,y+.002))/.004,Z=1;
  if(wrong&&id==='groove')Y=-Y;
  if(wrong&&id==='cast'){const len=Math.hypot(X,Y,Z);X+=len;Y+=len;Z+=len}
  const diffuse=Math.max(0,(.27*X+.85*Y+.452*Z)/Math.hypot(X,Y,Z));
  const gold=r>.333||r<.078||Math.abs(r-.203-.088*Math.cos(6*a))<.034;
  return (gold?[251,183,95]:[54,154,156]).map(v=>v*(.22+diffuse*.95));
 };
}
function openDiagnosis(){
 const id=unit.id,task=faults[id];
 el('desk').innerHTML=`<div class="benchGrid">
 <div class="plot"><div class="compare"><canvas id="reference" width="600" height="360" aria-label="正确画面"></canvas><canvas id="faulty" width="600" height="360" aria-label="待诊断画面"></canvas><i id="split"></i><span>参考</span><span id="wrongLabel">待修复</span></div>
 <div class="scanner"><label for="wipe">移动分界线</label><input id="wipe" type="range" min="0" max="100" value="50"><button id="compareAll">全图对比</button></div></div>
 <section class="monitor"><h2>你会先改哪一步？</h2><div class="choices">${task.answers.map(([text],i)=>`<button aria-pressed="false" data-choice="${i}"><b>${String.fromCharCode(65+i)}</b>${text}</button>`).join('')}</div>
 <p id="why" role="status"></p><code id="patch" hidden></code><button class="ink" id="repair" disabled>应用修复</button></section></div>`;
 lesson(task.symptom,'将分界线拖到两端，比较同一个位置。选择原因，应用修复，再检查左右是否一致。',
 [task.test,'左侧是参考结果，右侧重新计算当前设置。点击全图对比可以在两次完整绘制之间来回切换。'],'',
 '<a href="'+(task.more[0].includes('.html')?'':'#')+task.more[0]+'">'+task.more[1]+' →</a>');
 if(id==='gamma')el('aim').textContent+=' 下排为 18% 线性灰。';
 const wipe=el('wipe'),panel=document.querySelector('.compare'),patch=el('patch');
 let selected=Number.isInteger(session.choice)&&task.answers[session.choice]?session.choice:-1;
 let fixed=selected===task.correct&&session.fixed===true;
 const ref=el('reference'),bad=el('faulty');
 drawFrame(ref,faultFrame(id,false));
 function split(value){
  wipe.value=value;const n=+wipe.value;
  panel.style.setProperty('--split',n+'%');wipe.style.setProperty('--pct',n+'%');
  panel.querySelector('span').hidden=n<15;
  el('wrongLabel').hidden=n>83;
  el('split').hidden=n===0||n===100;
  retain({split:n});
  el('compareAll').textContent=n===0?'看参考图':n===100?'看当前图':'全图对比';
 }
 function update(){
  const ok=selected===task.correct;
  el('why').textContent=fixed?'✓ 修复后两侧输出一致。可以撤回修复，再看一遍差异。':
   selected<0?'先观察，再选择一个排查方向。':task.answers[selected][1];
  el('why').className=ok?'pass':'';
  patch.textContent=task.patch;patch.hidden=!ok;
  el('repair').disabled=!ok;el('repair').textContent=fixed?'撤回修复':'应用修复';
  el('wrongLabel').textContent=fixed?'已修复':'待修复';
  el('finish').disabled=!fixed&&!doneUnit(unit.key);
  el('finish').title='应用修复后自动记录完成';
  for(const b of document.querySelectorAll('[data-choice]')){
   b.disabled=fixed;b.setAttribute('aria-pressed',+b.dataset.choice===selected);
  }
  retain({choice:selected,fixed});
 }
 function paint(){drawFrame(bad,faultFrame(id,!fixed));update()}
 document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{selected=+b.dataset.choice;
  if(selected!==task.correct){
   learning.answer('work',unit.key,false,task.symptom,task.answers[selected][0],task.answers[task.correct].join('。'),unit.topic);
   markDone(false);
  }
  update()});
 el('repair').onclick=()=>{fixed=!fixed;if(fixed){
   learning.answer('work',unit.key,true,task.symptom,task.answers[selected][0],task.answers[selected][1],unit.topic);markDone();
  }split(50);paint()};
 el('compareAll').onclick=()=>split(+wipe.value===0?100:0);
 wipe.oninput=()=>split(+wipe.value);
 function move(e){const r=panel.getBoundingClientRect();split(Math.round((e.clientX-r.left)*100/r.width))}
 panel.onpointerdown=e=>{panel.setPointerCapture(e.pointerId);move(e)};
 panel.onpointermove=e=>{if(panel.hasPointerCapture(e.pointerId))move(e)};
 split(session.split??50);paint();
}
