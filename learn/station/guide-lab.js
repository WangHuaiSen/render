'use strict';
// Interactive calculations, not a browser compiler for D3D11.
function guideLab(id,root){
 const configs={
 clear:['红色分量',0,1,.01,.06,'未显示','提交画面'],
 triangle:['提交顶点',2,3,1,2,'顶点渐变','固定红色'],
 mesh:['顶点编号',0,6,1,2,'步长 36','步长 40'],
 depth:['桥面深度',.1,.9,.01,.3,'关闭深度','深度 LESS'],
 light:['夹角（度）',0,180,1,60,'方向颠倒','指向光源'],
 sun:['叶片转角',0,90,1,35,'复用旧影','同步转动'],
 post:['曝光倍数',.1,2,.05,.5,'提前截断','保留 HDR'],
 motion:['旧帧深度',7.5,10.5,.01,7.5,'混合旧色','检查深度'],
 occlusion:['预测修正量',-.2,.2,.01,-.06,'原始暗度','加上残差'],
 denoise:['对照','ai-a','ai-b','单条光路','神经降噪'],
 market:['对照','grid','heat','街景','灯表负载'],
 gate:['对照','csm-a','csm-b','关闭投影','三级阴影'],
 halo:['单点亮度',0,5,.05,2,'先缩图','先提亮'],
 bridge:['已收分块',0,3,1,2,'等待导入','模拟导入'],
 record:['沿 X 移动',0,4,1,1,'对象模式','顶点模式'],
 transfer:['B 点权重',0,.75,.05,.25,'取最大权重角点','重心插值']
 };
 const cfg=configs[id],pair=cfg[0]==='对照',names=cfg.slice(-2);
 let mode=0,swap=false;
 root.innerHTML=`<div class="gDemo"><div class="visual">${pair?'<img alt="项目对照图">':'<canvas width="660" height="328" aria-label="可调参数示意图"></canvas>'}</div><div class="controls"><small>${pair?'项目原图对照':'交互算例　/　浏览器模拟'}</small><div class="gChoices">${names.map((v,i)=>`<button data-mode="${i}">${v}</button>`).join('')}</div>
 ${pair?'':`<label>${cfg[0]} <b></b><input type="range" min="${cfg[1]}" max="${cfg[2]}" step="${cfg[3]}" value="${cfg[4]}"></label>`}
 ${id==='depth'?'<button id="swapOrder">交换绘制顺序</button>':''}<output aria-live="polite"></output></div></div>`;
 const buttons=root.querySelectorAll('[data-mode]'),input=root.querySelector('input'),out=root.querySelector('output'),ctx=root.querySelector('canvas')?.getContext('2d');
 const blue='#65d4c4',orange='#ffa572',white='#f8f6e9',gray='#486467';
 function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 function label(x,y,s,c=white,size=25){ctx.fillStyle=c;ctx.font='500 '+size+'px "PingFang SC",sans-serif';ctx.textAlign='center';ctx.fillText(s,x,y)}
 function draw(){
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===mode));
  if(pair){
   root.querySelector('img').src='../../images/'+cfg[mode+1]+'.jpg';
   out.textContent={market:['观察街中央的密集灯群。','玫红色标出候选灯超过 128 盏的区域。这里回退到全灯计算。'],gate:['只看石阶本来的颜色。','对照树枝与横梁在台阶上投下的阴影。'],denoise:['看左侧墙上的亮暗颗粒。','检查金环是否保留，再看雕像脸部的细节损失。']}[id][mode];return;
  }
  const x=+input.value,fix=n=>n.toFixed(2),shade=t=>'hsl(41 85% '+(9+79*t)+'%)';
  root.querySelector('label b').textContent=input.value;
  rect(0,0,660,328,'#102d32');
  const compare=(a,b,ca,cb,la,lb)=>{rect(40,62,276,180,ca);rect(344,62,276,180,cb);label(178,285,la+'  '+a);label(482,285,lb+'  '+b)};
  let s;
  switch(id){
   case 'clear':{
    const col='rgb('+Math.round(x*255)+',60,70)';
    compare('','',col,mode?col:'#07161a','后台缓冲','窗口');
    s=mode?'颜色更新后提交，窗口看到新画面。':'只改后台缓冲，窗口还看不到这一帧。';break
   }
   case 'triangle':{
    if(x===3){
     const pix=ctx.getImageData(0,0,660,328);
     for(let y=28;y<=273;y++)for(let u=88;u<=572;u++){
      const a=1-(y-28)/245,b=(1-a+(u-330)/242)/2,c=1-a-b;
      if(Math.min(a,b,c)<0)continue;
      const i=(y*660+u)*4;
      pix.data[i]=mode?255:a*255;pix.data[i+1]=mode?0:b*255;pix.data[i+2]=mode?0:c*255;
     }
     ctx.putImageData(pix,0,0);
    }
    label(330,308,'Draw('+x+', 0)',white);s=x<3?'只有两个顶点，无法组成一个三角形。把数量调到 3。':mode?'覆盖区域没变，像素着色器统一返回红色。':'三个顶点组成一个三角形，内部颜色按位置插值。';break
   }
   case 'mesh':{
    const p=x*(mode?40:36);
    for(let i=0;i<7;i++){rect(43+i*82,115,79,65,i===x?blue:gray);label(81+i*82,156,String(i),white)}
    rect(43+p*2.05,95,5,111,orange);label(330,65,'读取位置 '+p+' B',orange);
    label(330,268,'应在 '+x*40+' B',blue);
    s='第 '+x+' 号顶点相差 '+(x*40-p)+' 字节。'+(mode?'记录边界对齐。':'编号越大，错位越明显。');break
   }
   case 'depth':{
    const top=()=>rect(100,105,460,84,blue),leg=()=>rect(270,39,120,238,orange);
    const back=mode?x<.7||x===.7&&!swap:swap;
    if(back){leg();top()}else{top();leg()}
    label(330,309,swap?'先画桥桩，再画桥面':'先画桥面，再画桥桩');
    s='青色桥面 '+fix(x)+'，橙色桥桩 0.70。交叠区显示'+(back?'桥面。':'桥桩。')+(x===.7&&mode?'相等时先通过的保留。':'');break
   }
   case 'light':{
    const a=(mode?x:180-x)*Math.PI/180,w=Math.max(0,Math.cos(a));
    rect(140,216,380,63,shade(w));rect(328,66,4,152,blue);
    ctx.beginPath();ctx.moveTo(330,216);ctx.lineTo(330+178*Math.sin(a),216-100*Math.cos(a));ctx.strokeStyle=orange;ctx.lineWidth=7;ctx.stroke();
    label(120,50,'法线 N',blue);label(528,50,'光向 L',orange);s='直射项 '+w.toFixed(3)+'。'+(mode?'只看直射贡献，不含环境光。':'方向颠倒会把朝阳面当成背光面。');break
   }
   case 'sun':{
    for(const i of [0,1]){
     ctx.save();ctx.translate(176+310*i,140);ctx.rotate((i&&!mode?0:x)*Math.PI/180);
     for(let j=0;j<4;j++){rect(-6,-6,113,24,i?orange:blue);ctx.rotate(Math.PI/2)}
     ctx.restore();
    }
    label(176,294,'叶片姿态',blue);label(486,294,'阴影遍姿态',orange);s='两遍的转角差为 '+(mode?0:x)+'°。这里对比的是投影之前的姿态。';break
   }
   case 'post':{
    const tone=v=>{v*=x;return Math.min(1,v*(2.51*v+.03)/(v*(2.43*v+.59)+.14))},a=tone(1),b=tone(mode?4:1);
    compare(fix(a),fix(b),shade(a),shade(b),'墙面','灯窗');s='简化计算只保留曝光与 film 曲线。'+(mode?'输入分别为 1 和 4。':'两处输入都被截到 1。');break
   }
   case 'motion':{
    const d=Math.abs(x-10),ok=!mode||Math.round(d*100)<11;
    rect(100,38,460,244,'#f1cc99');if(ok){ctx.save();ctx.translate(330,164);ctx.rotate(-.45);rect(-200,-27,400,54,'#5238208f');ctx.restore()}
    s='深度差 '+fix(d)+'，阈值 0.11。'+(ok?'保留历史。暗条表示旧色贡献。':'拒绝旧色，当前墙面显露。');break
   }
   case 'occlusion':{
    const a=.36+(mode?x:0);
    compare(fix(a),'0.28',shade(1-a),shade(.72),'修正后暗度','参考暗度');s='绝对误差 '+fix(Math.abs(a-.28))+'。打开残差修正，试着把误差降到 0。';break
   }
   case 'halo':{
    const y=mode?Math.max(0,x-.88)/4:Math.max(0,x/4-.88);
    const g=ctx.createRadialGradient(330,164,0,330,164,158);
    g.addColorStop(0,'rgba(255,180,70,'+Math.min(1,y*3)+')');g.addColorStop(1,'#ffb44600');
    rect(0,0,660,328,g);rect(324,103,12,122,white);s='阈值 0.88，进入泛光的亮度为 '+y.toFixed(3)+'。中心线只是位置标记。';break
   }
   case 'bridge':{
    const p=[0,4,8,10][x];rect(55,133,550,46,gray);rect(55,133,p*55,46,blue);label(330,95,p+' / 10 MiB');label(330,243,x<3?'分块未齐':mode?'宿主已确认':'等待宿主');
    s=x<3?'文件未收齐，不能开始导入。':mode?'示例已收到导入成功回报。':'文件已收齐，仍需等待导入结果。';break
   }
   case 'record':{
    const a=mode?0:x,b=mode?2+x:2;
    rect(80,180,500,3,gray);rect(80+a*80,95,6,108,orange);rect(80+(a+b)*80,130,9,73,blue);
    label(181,55,'原点 '+a,orange);label(474,55,'局部位置 '+b,blue);label(330,270,'世界位置 '+(a+b));s='顶点的世界位置相同，变化的却是'+(mode?'局部坐标。':'对象原点。');break
   }
   case 'transfer':{
    const y=.25,w=[.75-x,x,y],chosen=w.indexOf(Math.max(...w)),u=mode?x:+(chosen===1),v=mode?y:+(chosen===2);
    ctx.beginPath();ctx.moveTo(135,263);ctx.lineTo(530,263);ctx.lineTo(135,40);ctx.closePath();ctx.fillStyle=gray;ctx.fill();
    label(109,277,'A');label(555,277,'B');label(107,48,'C');rect(129+x*395,257-y*223,12,12,orange);rect(130+u*395,258-v*223,10,10,blue);
    s='UV = ('+fix(u)+', '+fix(v)+')。固定 C 权重为 0.25。'+(mode?'随位置连续变化。':'选最大权重的角点，颜色可能跳变。');break
   }
  }
  out.textContent=s;
 }
 buttons.forEach(b=>b.onclick=()=>{mode=+b.dataset.mode;draw()});
 if(input)input.oninput=draw;
 if(id==='depth')root.querySelector('#swapOrder').onclick=()=>{swap=!swap;draw()};
 draw();
}
