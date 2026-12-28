'use strict';
const lessons = {
 denoise:{
  name:'降噪时，怎么保住雕像背后的金环？',cover:'ai',film:'denoise/ai',
  lead:'单条光路画出来的墙面全是噪点。用高斯滤波抹平颗粒，细金环也糊了。让网络学习补回两者之间的色差。',
  src:'denoise/train.py/43',lesson:'1vscode-lite/阅读器.html#ai/train.py/49',
  steps:[
    ['配对','锁定相机，每个像素先追踪 1 条光路，再追踪 64 条。把后一张当作目标。'],
    ['输入','从第一张图提取原色、三种尺度的平滑颜色、局部波动和沿线条方向的平均色。每项各有 RGB 三个数，共 18 个。'],
    ['留出机位','训练只用两个 512 × 288 机位，共 294,912 个像素。训练结束后，再用第三个 2K 机位检验。']
  ],
  train:'每批取 1,024 个像素。把网络预测的 RGB 修正量加到 5 × 5 高斯底图上，与目标图逐通道比较。Adam 根据均方误差更新 531 个参数。',
  score:'训练均方误差',selected:22,why:'按计划训练 22 轮，保留最后一轮。这里只记录了训练误差，换机位后的表现要另看。',
  calc:'18 个输入经过 24 个神经元，得到红、绿、蓝三项修正量。把强度拉到零，就能看到高斯底图原来的颜色。',
  columns:['滤波方法','PSNR ↑','降噪耗时'],values:[['单样本输入','17.71 dB','—'],['高斯滤波','24.10 dB','0.486 ms'],['网络降噪','29.38 dB','2.128 ms']],
  result:'金环的轮廓更清楚了。相对高斯滤波，PSNR 提高 5.28 dB，降噪多用 1.642 ms。PSNR 越高，图像越接近 64 条光路的目标。',
  limit:'只验证了这座回廊的新机位。训练图已转成 8 位显示颜色，换到 HDR 阶段需要重新采集样本。',
  setup:'WebGL 2，预热 10 次，测 40 次。只计降噪，不含光线追踪。'
 },
 ao:{
  name:'木桶下面那圈阴影，采四次够吗？',cover:'barrel',film:'wind/neural',
  lead:'采样少，木板和桶底交界处会漏掉一部分遮挡。先用传统滤波估算暗度，再让网络判断该加深还是减淡。',
  src:'ao/train.py/31',lesson:'FirstLight-IV/开始学习.html#20',
  steps:[
    ['配对','固定时间和机位。用 4 次采样做输入，用 64 次采样加双边滤波得到目标暗度。'],
    ['输入','看同一位置周围的九个像素。按深度和法线判断哪些来自同一表面，提取暗度均值、波动、深度等八项特征。'],
    ['按机位划分','24 个训练机位各取 24,000 个像素。另用 6 个机位选择权重，再用 6 个没看过的机位做整帧测试。']
  ],
  train:'用目标暗度减去常规滤波的暗度，把差值放大 8 倍再训练。每批 2,048 个样本，Adam 用平滑绝对误差更新 81 个参数，减弱少量极端误差的影响。',
  score:'验证暗度平均绝对误差',selected:38,why:'第 38 轮在 144,000 个验证像素上误差最低。继续训练两轮没有改善，因此导出了第 38 轮的权重。',
  calc:'八项特征经过八个神经元，输出一个暗度修正量。着色器用 1 减去修正后的暗度，得到可见度。数值越大，这里越亮。',
  columns:['遮蔽方案','RGB 误差 ↓','整帧耗时'],values:[['16 次','0.241','1.288 ms'],['4 次','0.637','1.093 ms'],['4 次加网络','0.474','1.155 ms']],
  result:'从 16 次降到 4 次，先省下 0.195 ms。用一部分时间做修正，成片误差比普通 4 次采样低了 25.58%，仍高于 16 次。',
  limit:'这里对六个测试机位的全图 RGB 求平均。训练曲线只衡量选出的遮蔽样本，数值不能直接相减。',
  setup:'Direct3D 11，预热 12 组，交替测 90 组。误差按 0 至 255 色阶计算。'
 },
 motion:{
  name:'叶片转走后，墙上为什么还留着影子？',cover:'motion',film:'wind/motion',
  lead:'上一帧是叶片，这一帧已经露出白墙。先用深度检查排除错位，再由网络决定剩下的旧颜色能用多少。',
  src:'motion/study.py/71',lesson:'FirstLight-V/开始学习.html#26',
  steps:[
    ['配对','用 720p 当前帧和传统时序的历史帧做输入。另画一张同一时刻的原生 2K 图作为目标。'],
    ['对齐','按叶片转速倒推上一帧的位置。取像素偏移、邻域反差、历史色差、运动幅度等八项特征。'],
    ['按轨迹划分','16 条训练轨迹混合均匀采样和高反差采样，共 524,288 个样本。另留 4 条轨迹选择权重、4 条轨迹测试。']
  ],
  train:'网络输出历史权重和细节增益。把它们代入融合公式，再比较重建颜色和原生颜色。每批 2,048 个像素，Adam 用平滑绝对误差和越界惩罚更新 134 个参数。',
  score:'验证颜色平均绝对误差',selected:32,why:'36 轮里，第 32 轮在 131,072 个验证像素上表现最好。正式测试时，两种算法都读取各自上一帧的结果。',
  calc:'八项特征经过十二个神经元，得到两个数。保留网络给出的细节增益，只改变旧颜色的比例，观察结果与原生图相差多少。',
  columns:['输出 2K','RGB 误差 ↓','整帧耗时'],values:[['原生 2K','目标','1.0990 ms'],['双线性','2.676','0.3903 ms'],['传统时序','2.333','0.5167 ms'],['神经时序','2.127','0.5669 ms']],
  result:'少画像素省下了大部分时间。相同的 720p 输入下，网络比传统时序多用 0.0502 ms，平均颜色误差降低 8.81%。',
  limit:'画质共测四段风车岛镜头、48 帧。叶片按固定转轴计算运动，骨骼动画和粒子需要其他运动信息。',
  setup:'Direct3D 11，三条计时轨迹各预热 8 组，测 48 组。误差按 0 至 255 色阶计算。'
 }
};
const $=id=>document.getElementById(id);
const tabs=Array.from($('steps').children);
let key, lesson, model, stage;
function route(){
 const [id,n]=location.hash.slice(1).split('/');
 key=Object.prototype.hasOwnProperty.call(lessons,id)?id:'denoise';
 stage=['1','2','3','4'].includes(n)?Number(n)-1:0;
 lesson=lessons[key];model=models[key];
 document.querySelectorAll('nav a').forEach(a=>{
   if(a.hash==='#'+key)a.setAttribute('aria-current','page');
   else a.removeAttribute('aria-current');
 });
 $('name').textContent=lesson.name;
 document.title=lesson.name+' · AI 训练实验';
 $('lead').textContent=lesson.lead;
 $('cover').src='../../images/'+lesson.cover+'.jpg';
 $('video').href='../../#film/'+lesson.film;
 $('src').href='../code/index.html#'+lesson.src;
 $('lesson').href='../'+lesson.lesson;
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(i===stage)));
 $('back').hidden=!stage;$('forward').hidden=stage===3;
 $('back').textContent='← '+(tabs[stage-1]?.textContent||'');
 $('forward').textContent=(tabs[stage+1]?.textContent||'')+' →';
 [showSamples,showCurve,showPixel,showTest][stage]();
}
function go(i){location.hash=key+'/'+(i+1)}
tabs.forEach((t,i)=>t.onclick=()=>go(i));
$('back').onclick=()=>go(stage-1);
$('forward').onclick=()=>go(stage+1);
function showSamples(){
 $('panel').innerHTML='<dl>'+lesson.steps.map(([t,v])=>`<dt>${t}</dt><dd>${v}</dd>`).join('')+'</dl>';
}
function showCurve(){
 const arr=model.curve, min=Math.min(...arr),max=Math.max(...arr);
 const x=i=>4+i*392/(arr.length-1), y=v=>7+92*(max-v)/(max-min);
 $('panel').innerHTML=`<h3>${lesson.score} ↓</h3><p>${lesson.train}</p>
 <svg viewBox="0 0 400 106" role="img" aria-label="逐轮误差，纵轴放大至本次记录的最小和最大值">
 <path d="M4 7H396 M4 53H396 M4 99H396" stroke="#dedcd6" stroke-dasharray="4 4"/>
 <polyline points="${arr.map((v,i)=>x(i)+','+y(v)).join(' ')}" stroke="#344c48" stroke-width="2" fill="none"/>
 <path id="cursor" stroke="#ad3d20"/><circle id="point" r="4" fill="#ad3d20"/></svg>
 <div class="pair"><label for="epoch" id="round"></label><output id="score"></output></div>
 <input type="range" id="epoch" min="1" max="${arr.length}" value="${lesson.selected}">
 <small>纵轴范围　${min.toFixed(6)} 至 ${max.toFixed(6)}　·　拖动查看每轮记录</small>
 <p>${lesson.why}</p>`;
 function update(){
  const i=Number($('epoch').value)-1;
  $('round').textContent='第 '+(i+1)+' / '+arr.length+' 轮';
  $('score').textContent=arr[i].toFixed(6);
  $('cursor').setAttribute('d','M'+x(i)+' 7V99');
  $('point').setAttribute('cx',x(i));$('point').setAttribute('cy',y(arr[i]));
 }
 $('epoch').oninput=update;update();
}
function table(headers,rows){
 return '<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function showTest(){
 $('panel').innerHTML=`<h3>${key==='denoise'?'新机位验证':'整帧测试'}</h3>${table(lesson.columns,lesson.values)}<p>${lesson.result}</p><p class="fine">${lesson.limit}</p><details><summary>测试条件</summary><p class="fine">RTX 5060 Laptop，2560 × 1440，首轮 GPU 时间中位数。${lesson.setup}</p></details>`;
}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
const dot=(u,v)=>u.reduce((acc,value,i)=>acc+value*v[i],0);
function infer(kind,net,s){
 const h=net.W.map((w,i)=>Math.max(0,dot(w,s.features)+net.b[i]));
 if(kind==='ao'){
  const delta=dot(h,net.V)+net.c;
  return {value:1,base:[s.ao[1]],target:[s.ao[3]],record:[s.ao[2]],
    evalAt:t=>[1-clamp(s.features[0]+t*delta)],explain:'预测暗度修正量 '+delta.toFixed(5)};
 }
 const out=net.c.map((bias,j)=>bias+h.reduce((a,v,i)=>a+v*net.V[i][j],0));
 if(kind==='motion'){
  const weight=clamp(out[0],0,.92)*s.accepted, gain=clamp(out[1],-.2,.9);
  return {value:weight,base:s.rgb[2],target:s.rgb[0],record:s.rgb[3],
    evalAt:t=>s.now.map((v,i)=>v+t*s.accepted*(s.past[i]-v)+gain*s.high[i]),
    explain:s.accepted?'历史权重 '+weight.toFixed(4)+'，细节增益 '+gain.toFixed(4):'深度或可见性检查未通过，历史权重锁为零。'};
 }
 return {value:1,base:s.rgb[0],target:s.rgb[2],record:s.rgb[1],
    evalAt:t=>out.map((d,i)=>s.features[6+i]+t*d),
    explain:'RGB 修正量（色阶）　'+out.map(v=>(255*v).toFixed(1)).join('，')};
}
const color=(pred,t)=>pred.evalAt(t).map(v=>Math.round(255*clamp(v)));
function showPixel(){
 $('panel').innerHTML=`<p>${lesson.calc}</p><div class="controls" id="samples">${model.samples.map((s,i)=>'<button>'+['改善的点','变差的点','拒绝历史'][i]+'</button>').join('')}</div>
 <div id="coordinates" class="fine"></div><div id="results"></div>
 <div class="pair"><label for="mix">${key==='motion'?'历史权重':'修正强度'}　<output id="value"></output></label><button class="reset" id="reset">恢复网络输出</button></div>
 <input id="mix" type="range" min="0" step="0.00001" max="${key==='motion'?'.92':'1'}">
 <p id="explain" class="fine"></p><details><summary>查看这次推理的输入</summary><p class="fine" id="input"></p></details>`;
 const buttons=Array.from($('samples').children);
 function choose(i){
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  const s=model.samples[i], pred=infer(key,model.net,s);
  $('coordinates').textContent=({ao:'测试机位 34',motion:'全岛测试轨迹',denoise:'回廊验证机位'})[key]+'　像素 ('+(s.pos||s.xy).join(', ')+')';
  $('input').textContent=s.features.map(x=>x.toFixed(5)).join('，')+'。浏览器用导出的权重重新计算，结果可能因精度而相差一个色阶。';
  $('explain').textContent=pred.explain;
  const mix=$('mix');
  mix.disabled=s.accepted===0;
  function update(t){
   $('value').textContent=t.toFixed(4);
   const row=(label,rgb)=>{
    const values=rgb.length===1?Array(3).fill(rgb[0]):rgb;
    const err=rgb.reduce((a,v,i)=>a+Math.abs(v-pred.target[i]),0)/rgb.length;
    return [label,`<i style="background:rgb(${values.join(',')})"></i>`+rgb.join(' '),err.toFixed(2)];
   };
   $('results').innerHTML=table(['方法',key==='ao'?'可见度':'RGB','平均绝对误差'],[
    row(({ao:'4 次采样',motion:'传统时序',denoise:'高斯滤波'})[key],pred.base),
    row(t===pred.value?'网络输出':'调节后',color(pred,t)),row('目标',pred.target)
   ]);
  }
  mix.oninput=()=>update(Number(mix.value));
  $('reset').onclick=()=>{mix.value=pred.value;update(pred.value)};
  $('reset').onclick();
 }
 buttons.forEach((b,i)=>b.onclick=()=>choose(i));
 choose(0);
}
window.addEventListener('hashchange',route);
route();
