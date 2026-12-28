'use strict';
const lessons = {
 denoise:{
  name:"金环的边缘",cover:'ai',film:'denoise/ai',
  lead:"高斯滤波去掉了墙上大部分噪点，也模糊了雕像背后的金环。我把滤波后的图当作底图，网络只需算出每个像素的红、绿、蓝各要改多少。",
  src:'denoise/train.py/43',lesson:'1vscode-lite/阅读器.html#ai/train.py/49',
  steps:[["同一机位，两张图", "相机不动，把回廊渲染两遍。第一遍每个像素只追踪 1 条光路，第二遍追踪 64 条。训练时，用第二张图的颜色减去第一张滤波后的颜色。"], ["沿着金环取样", "金环很细，沿着环看，颜色却是连续的。噪点很少这样连成一条线。因此，输入里还包含沿线条方向采样得到的平均颜色。"], ["换个角度再测", "我只用两个机位训练，留出第三个机位，看看换个角度后金环还清不清楚。"]],
  dataTitle:"输入的 18 个数",data:"两组训练图的分辨率都是 512 × 288，共 294,912 个像素。每个像素取原色、三种尺度的平滑颜色、局部标准差和沿线条方向的平均色。六组 RGB，一共 18 个数。",
  parameters:"网络有 18 个输入、24 个隐藏单元和 3 个输出，共 531 个参数。每批取 1,024 个像素，用 Adam 更新权重。高斯滤波窗口为 5 × 5。",
  train:"把网络给出的修正值加到高斯滤波后的颜色上，再和 64 次采样的图比较。曲线记录的是每轮训练的 RGB 均方误差。",
  score:"训练误差（MSE）",selected:22,why:"训练在第 22 轮结束。曲线只反映两个训练机位的情况，第三个机位的画质见「实测结果」。",
  columns:['滤波方法','PSNR ↑','降噪耗时'],values:[['单样本输入','17.71 dB','—'],['高斯滤波','24.10 dB','0.486 ms'],['网络降噪','29.38 dB','2.128 ms']],
  result:"换到第三个机位，金环的边缘清楚了，雕像脸上的细节仍有损失。和高斯滤波相比，PSNR 提高了 5.28 dB，降噪多花了 1.642 ms。",
  limit:"PSNR 越高，结果越接近 64 次采样的画面。这里只换了机位，场景没换。训练用的是 8 位图像，换到 HDR 管线需要重新取样。",
  setup:'WebGL 2，预热 10 次，测 40 次。只计降噪，不含光线追踪。'
 },
 ao:{
  name:"木桶底下那圈阴影",cover:'barrel',film:'wind/neural',
  lead:"每个像素只采四次，桶底的阴影就会一块亮、一块暗。我试着用周围几个像素的信息，估算这里该暗多少。",
  src:'ao/train.py/31',lesson:'FirstLight-IV/开始学习.html#20',
  steps:[["桶底为什么会偏亮", "木桶紧贴着木板。四个采样点只要偏出去一点，就可能都落在木板上，漏掉桶壁对光线的遮挡。"], ["用什么作对照", "固定时间和机位，再画一张。这次每个像素采 64 次，用双边滤波保留桶底的边缘。两张图的暗度差就是训练目标。"], ["按机位分组", "同一张图里的相邻像素往往很像。如果随机拆开，模型在测试时就可能碰到和训练时几乎一样的样本。所以同一机位的所有像素都归在同一组。"]],
  dataTitle:"机位与采样数",data:"训练用 24 个机位，每个机位取 24,000 个像素。另用 6 个机位挑选权重，最后在其余 6 个机位上测试整幅画面。每个样本从 3 × 3 邻域提取暗度、深度等八项特征。",
  parameters:"训练时把目标暗度和滤波结果的差放大 8 倍。网络有 81 个参数，每批取 2,048 个样本。Adam 按平滑绝对误差更新权重，减少极端样本的影响。",
  train:"偏亮和偏暗的像素放在一起求平均，误差会互相抵消。这里先取暗度差的绝对值，再对 144,000 个验证像素求平均。",
  score:"验证集的暗度误差",selected:38,why:"训练跑了 40 轮。最后两轮的误差都比第 38 轮高，所以我把第 38 轮的权重写进了着色器。",
  columns:['遮蔽方案','RGB 误差 ↓','整帧耗时'],values:[['16 次采样','0.241','1.288 ms'],['4 次采样','0.637','1.093 ms'],['4 次采样 + 网络','0.474','1.155 ms']],
  result:"在四次采样的基础上加这一步，每帧多花 0.062 ms，平均颜色误差从 0.637 降到 0.474。直接采 16 次更准，每帧还要多花 0.133 ms。",
  limit:"表中算的是六个测试机位整幅画面的 RGB 误差。曲线只统计验证样本的暗度误差，两者的单位不同。",
  setup:'Direct3D 11，预热 12 组，交替测 90 组。误差按 0 至 255 色阶计算。'
 },
 motion:{
  name:"叶片转过去了，墙上还拖着一道暗边",cover:'motion',film:'wind/motion',
  lead:"上一帧这里是叶片，这一帧露出了白墙。着色器发现两帧的深度对不上，就丢掉旧颜色。只有通过检查的像素，才需要网络判断该保留多少。",
  src:'motion/study.py/71',lesson:'FirstLight-V/开始学习.html#26',
  steps:[["同一帧画两遍", "一遍画 720p，用来重建。另一遍直接画 2K，作为这次重建的目标。两次渲染时，相机和叶片的位置都相同。"], ["上一帧的叶片在哪儿", "镜头在动，叶片也在转。光算相机的位移，叶片边缘就会错位。还得按转速把叶片往回转一帧，才能找到对应的颜色。"], ["用另一段镜头测试", "同一段镜头里的相邻帧太像了。训练、挑选权重和测试各用不同的相机轨迹。"]],
  dataTitle:"训练数据与特征",data:"16 条训练轨迹共取 524,288 个样本，既覆盖整幅画面，也在明暗反差大的边缘多取一些。输入包括位置偏移、局部反差、两帧色差和运动幅度等八项特征。另留 4 条轨迹选权重、4 条做测试。",
  parameters:"训练读取传统时序算法生成的历史帧。网络有 134 个参数，每批取 2,048 个像素，用 Adam 优化平滑绝对误差，同时惩罚超出范围的输出。实测时每种算法都读取自己上一帧的结果。",
  train:"网络给出两个数，分别控制上一帧颜色的占比和细节增强的幅度。把这两个数代回着色器的混合公式，就能算出重建颜色和原生 2K 差多少。",
  score:"验证集的颜色误差",selected:32,why:"36 轮中，第 32 轮在 131,072 个验证像素上的平均误差最低。测试用了这一轮的权重。",
  columns:['输出 2K','RGB 误差 ↓','整帧耗时'],values:[['原生 2K','目标','1.0990 ms'],['双线性','2.676','0.3903 ms'],['传统时序','2.333','0.5167 ms'],['神经时序','2.127','0.5669 ms']],
  result:"从 720p 开始画，两种重建方法都比原生 2K 快。与传统时序相比，网络每帧多花 0.0502 ms，平均颜色误差降低了 8.81%。",
  limit:"画质测试用了风车岛的四段镜头，共 48 帧。这里可以按固定转轴推算叶片的位置，骨骼动画和粒子还需要各自的运动信息。",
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
 $('practice').href='../interview/index.html#wind/'+(key==='motion'?['pair','epoch','mix','quality'][stage]:'frame-flow');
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
 $('panel').innerHTML='<dl>'+lesson.steps.map(([t,v])=>`<dt>${t}</dt><dd>${v}</dd>`).join('')+'</dl><details><summary>'+lesson.dataTitle+'</summary><p class="fine">'+lesson.data+'</p></details>';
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
 <small>纵轴　${min.toFixed(6)} 至 ${max.toFixed(6)}</small>
 <p>${lesson.why}</p><details><summary>网络与训练参数</summary><p class="fine">${lesson.parameters}</p></details>`;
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
 $('panel').innerHTML=`<h3>${key==='denoise'?'第三个机位的降噪结果':'整帧画质与耗时'}</h3>${table(lesson.columns,lesson.values)}<p>${lesson.result}</p><details><summary>测试条件与适用范围</summary><p class="fine">${lesson.limit}</p><p class="fine">RTX 5060 Laptop，2560 × 1440，首轮 GPU 时间中位数。${lesson.setup}</p></details>`;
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
    explain:s.accepted?'历史权重 '+weight.toFixed(4)+'，细节增益 '+gain.toFixed(4):'深度或可见性检查未通过，不使用上一帧的颜色。'};
 }
 return {value:1,base:s.rgb[0],target:s.rgb[2],record:s.rgb[1],
    evalAt:t=>out.map((d,i)=>s.features[6+i]+t*d),
    explain:'RGB 修正量（色阶）　'+out.map(v=>(255*v).toFixed(1)).join('，')};
}
const color=(pred,t)=>pred.evalAt(t).map(v=>Math.round(255*clamp(v)));
function sampleNote(pred, rgb, s, t) {
 const target=pred.target, base=pred.base;
 if(key==='ao'){
   const [v]=rgb, [goal]=target;
   const diff=Math.abs(v-goal), old=Math.abs(base[0]-goal);
   if(v===base[0])return '当前可见度回到了四次采样的结果。数值越大，像素越亮。';
   if(!diff)return '这个点的可见度正好是 '+goal+'，和目标值相同。';
   const detail=diff<old?'误差从 '+old+' 降到了 '+diff+'。':diff>old?'误差从 '+old+' 增至 '+diff+'。':'和原来相差同样多。';
   const predicted=t===pred.value;
   if(base[0]>goal && v>base[0])return '目标是 '+goal+'，四次采样得到的 '+base[0]+' 已经偏亮了。'+(predicted?'网络又把它提到 ':'现在调到 ')+v+'，'+detail;
   return '这个点原本'+(base[0]<goal?'偏暗':'偏亮')+'，可见度是 '+base[0]+'，目标是 '+goal+'。'+(predicted?'网络修正到 ':'现在调到 ')+v+'，'+detail;
 }
 if(key==='motion' && s.accepted===0){
   return '两帧的深度或可见性对不上，着色器丢弃了上一帧的颜色。历史权重固定为 0。';
 }
 const diff=target.map((v,i)=>Math.abs(v-rgb[i])-Math.abs(v-base[i]));
 const j=diff.reduce((best,x,i)=>Math.abs(x)>Math.abs(diff[best])?i:best,0);
 if(!diff[j])return key==='denoise'?'这里的误差与高斯滤波相同。把修正强度调到 1，可以恢复网络算出的结果。':'这次调节后的三通道误差和传统时序相同。';
 const channel=['红','绿','蓝'][j];
 const goal=key==='denoise'?'64 次采样':'原生 2K';
 return channel+'色通道的目标值是 '+target[j]+'（'+goal+'）。'+(key==='denoise'?'高斯滤波':'传统时序')+'算出 '+base[j]+'，'+(t===pred.value?'网络修正到 ':'现在调到 ')+rgb[j]+'，'+(diff[j]<0?'更接近目标。':'离目标更远了。');
}
function showPixel(){
 $('panel').innerHTML=`<p id="note"></p><div class="controls" id="samples">${model.samples.map((s,i)=>'<button>'+['误差减小','误差增大','丢弃上一帧'][i]+'</button>').join('')}</div>
 <div id="coordinates" class="fine"></div><div id="results"></div>
 <div class="pair"><label for="mix">${key==='motion'?'历史权重':'修正强度'}　<output id="value"></output></label><button class="reset" id="reset">恢复原值</button></div>
 <input id="mix" type="range" min="0" step="0.00001" max="${key==='motion'?'.92':'1'}">
 <p id="explain" class="fine"></p><details><summary>查看这次推理的输入</summary><p class="fine" id="input"></p></details>`;
 const buttons=Array.from($('samples').children);
 function choose(i){
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  const s=model.samples[i], pred=infer(key,model.net,s);
  $('coordinates').textContent=({ao:'机位 34',motion:'全岛镜头',denoise:'回廊第三个机位'})[key]+'　像素 ('+(s.pos||s.xy).join(', ')+')';
  $('input').textContent=s.features.map(x=>x.toFixed(5)).join('，')+'。浏览器用导出的权重重新计算，结果可能因精度而相差一个色阶。';
  $('explain').textContent=pred.explain;
  const mix=$('mix');
  mix.disabled=s.accepted===0;
  function update(t){
   $('value').textContent=t.toFixed(4);
   const rgb=color(pred,t);
   $('note').textContent=sampleNote(pred,rgb,s,t);
   const row=(label,rgb)=>{
    const values=rgb.length===1?Array(3).fill(rgb[0]):rgb;
    const err=rgb.reduce((a,v,i)=>a+Math.abs(v-pred.target[i]),0)/rgb.length;
    return [label,`<i style="background:rgb(${values.join(',')})"></i>`+rgb.join(' '),err.toFixed(2)];
   };
   $('results').innerHTML=table(['方法',key==='ao'?'可见度':'RGB','平均绝对误差'],[
    row(({ao:'4 次采样',motion:'传统时序',denoise:'高斯滤波'})[key],pred.base),
    row(t===pred.value?'网络输出':'调节后',rgb),row('目标',pred.target)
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
