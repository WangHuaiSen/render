'use strict';
const geometryLessons={
 dot:{
  aim:'拖动橙色向量 L。看虚线落在 N 轴的哪一侧，再判断表面能否收到直射光。',
  dial:[['夹角',0,180,1,48,'°'],['L 的长度',.5,2,.05,1.5],['N 的长度',.5,2,.05,1]],
  task:'让两个向量长度都超过 1，同时让点积等于 0。',
  notes:['点积 N·L = |N| |L| cos θ。图上的黄色线是 L 在单位 N 方向上的有符号投影，仍需乘 |N| 才得到点积。','计算漫反射时先归一化两个方向，再将负值截为 0。试着在 60° 时改变两条向量的长度，观察原始点积和照明系数。'],
  hint:'拖动 L 改变方向与长度',link:['shader/toon','用点乘做卡通明暗']
 },
 matrix:{
  aim:'从同一个三角形出发，比较先旋转再平移和先平移再旋转。拖动画布可旋转。',
  dial:[['逆时针角度',-180,180,1,52,'°'],['水平平移',-2.5,2.5,.1,2],['统一缩放',.4,1.6,.1,1]],
  task:'将原始顶点 P = (1, 0) 先旋转后平移到 (2, 1)，保持缩放为 1。',
  notes:['这里用列向量，右侧的变换先执行。橙色使用 T·R·S，青色使用 R·T·S。先旋转时只转局部坐标，先平移时连平移量也会被旋转。','给点补 1、方向补 0。齐次矩阵最后一列的平移只影响点。转到 90°，看看两种顺序把点送到了哪里。'],
  hint:'橙色 T·R·S　青色 R·T·S',link:['build/points','投影模型顶点']
 },
 projection:{
  aim:'拖动右侧物体改变距离和高度，观察相机平面上的倒数缩放关系。',
  dial:[['相机距离 z',3,9,.1,6],['物体高度 h',.5,3,.1,2],['垂直视场角',30,100,1,55,'°']],
  task:'保持高 2、距离 6，将投影高度调到画面高度的约 1/3，允许 1% 偏差。',
  notes:['取正向距离 z，物体正对相机，中心落在光轴上。图上虚拟成像面离相机 2 个单位，投影高度为 2h/z。','成像面的全高是 4 tan(FOV/2)。所以画面占比为 h / [2z tan(FOV/2)]。超过 100% 的部分在可视区域之外。'],
  hint:'橙色物体　青色投影　虚线为视野边界',link:['build/points','写出透视除法']
 },
 tbn:{
  aim:'旋转切线基底，观察同一个切线空间向量怎样变成世界空间法线。拖动图形可转动基底。',
  dial:[['基底旋转',-180,180,1,32,'°'],['偏离表面法线',0,85,1,44,'°'],['切平面方位',-180,180,1,-35,'°']],
  task:'把橙色法线调到与表面法线重合，再转动基底，确认世界方向保持 (0, 0, 1)。',
  notes:['平面位于世界 XY，法线 N 固定为 +Z。T 和 B 在平面内一起旋转，满足 T × B = N。这里使用正交、右手基底。','法线贴图 RGB 先乘 2 再减 1，并归一化。把切线向量的三个分量分别乘 T、B、N，再相加，得到世界方向。图中显示的是三维方向的斜投影。'],
  hint:'青色 T　黄色 B　白色 N　橙色世界法线',link:['shader/normal','实操法线解码']
 }
};
function makeDiagram(canvas){
 const c=canvas.getContext('2d'),tau=Math.PI*2;
 c.scale(2,2);c.lineJoin='round';c.lineCap='round';
 const ink='#e5f5f2',mint='#64dec8',orange='#ff9860',gold='#f6d68b',gray='#87a4ad';
 function line(points,color=gray,w=2,dash=false,fill=''){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash?[7,7]:[]);c.stroke();c.setLineDash([]);
 }
 function arrow(p,q,color,w=4){
  const a=Math.atan2(q[1]-p[1],q[0]-p[0]);
  if(Math.hypot(q[1]-p[1],q[0]-p[0])<1)return;
  line([p,q],color,w);
  const tip=r=>[q[0]-15*Math.cos(a+r),q[1]-15*Math.sin(a+r)];
  line([tip(.42),q,tip(-.42)],color,w);
 }
 function dot(p,color,size=6){
  c.fillStyle=color;c.beginPath();c.arc(...p,size,0,tau);c.fill();
 }
 function label(txt,[x,y],color=ink,size=18,align='center'){
  c.font='550 '+size+'px "Avenir Next","PingFang SC",sans-serif';c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  c.lineWidth=5;c.strokeStyle='#112530';c.strokeText(txt,x,y);c.fillText(txt,x,y);
 }
 function clear(){
  c.fillStyle='#112530';c.fillRect(0,0,720,450);
  for(let x=0;x<720;x+=36)for(let y=9;y<450;y+=36)dot([x,y],'#ffffff28',1.2);
 }
 return function draw(mode,values){
  clear();
  const [a,b,d]=values,rad=Math.PI/180,C=Math.cos(a*rad),S=Math.sin(a*rad);
  const pair=vs=>'('+vs.map(v=>fmt(v,3)).join(', ')+')';
  if(mode==='dot'){
   const O=[360,326],l=[360+133*b*C,326-133*b*S],n=[360+133*d,326],proj=[l[0],326];
   line([[55,326],[665,326]],gray,1);
   c.beginPath();c.arc(...O,133*b,Math.PI,tau);c.strokeStyle='#58727f';c.lineWidth=1;c.stroke();
   c.beginPath();c.arc(...O,51,0,-a*rad,true);c.strokeStyle=gold;c.lineWidth=3;c.stroke();
   line([l,proj],gray,2,true);dot(proj,gold,5);
   arrow(O,n,mint);arrow(O,l,orange);
   line([[360,345],[proj[0],345]],gold,4);dot(O,ink);
   label('N',[n[0]+18,329],mint,22);label('L',[l[0],l[1]-24],orange,22);
   label(a+'°',[360+87*Math.cos(a*rad/2),299-66*Math.sin(a*rad/2)],gold);
   label('投影  '+fmt(b*C,3),[(360+l[0])/2,382],gold);
   return [['原始点积',fmt(b*d*C,4)],['单位方向点积',fmt(C,4)],['漫反射系数',fmt(Math.max(0,C),4)] ,'N · L = '+d+' × '+b+' × cos '+a+'°',a===90&&b>1&&d>1];
  }
  if(mode==='matrix'){
   const xy=([x,y])=>[360+49*x,225-49*y];
   for(let i=-7;i<=7;i++){
    line([xy([i,-5]),xy([i,5])],i?'#25414b':gray,1);line([xy([-8,i]),xy([8,i])],i?'#25414b':gray,1);
   }
   const tri=[[1,0],[0,.7],[-.48,-.56]];
   const first=tri.map(([x,y])=>[b+d*(C*x-S*y),d*(S*x+C*y)]);
   const second=first.map(([x,y])=>[x-b+b*C,y+b*S]);
   for(const [points,color,hue] of [[tri,gray,'#87a4ad17'],[second,mint,'#64dec828'],[first,orange,'#ff986033']]){
    line(points.map(xy),color,2.5,false,hue);dot(xy(points[0]),color,5);
   }
   label('原点',[330,247],gray,15);
   label('T·R·S  '+pair(first[0]),[24,28],orange,18,'left');
   label('R·T·S  '+pair(second[0]),[24,421],mint,18,'left');
   return [['橙色 P′',pair(first[0])],['青色 P″',pair(second[0])],['两点距离',fmt(Math.hypot(b*(1-C),b*S),3)],
    'T · R · S\n[ '+fmt(d*C)+'   '+fmt(-d*S)+'   '+b+' ]\n[ '+fmt(d*S)+'   '+fmt(d*C)+'   0 ]\n[ 0    0    1 ]',
    d===1&&Math.abs(first[0][0]-2)<.001&&Math.abs(first[0][1]-1)<.001];
  }
  if(mode==='projection'){
   const f=Math.tan(d*rad/2),O=[76,225],x=76+65*a,z=206,V=130*f,y=32.5*b,h=y*2/a;
   line([O,[700,225]],gray,1,true);
   for(const sign of [-1,1]){
    line([O,[700,225+sign*624*f]],gray,2,true);
    line([O,[x,225+sign*y]],gold,2);
   }
   line([[z,225-V],[z,225+V]],gray,6);
   line([[z,225-h],[z,225+h]],mint,7);dot(O,ink);
   line([[x,225-y],[x,225+y]],orange,8);dot([x,225-y],ink,5);
   label('相机',[65,258]);label('成像面',[z,225-Math.max(V,h)-27],mint);
   label('h = '+b,[x,225-y-27],orange);
   label('z = '+a,[x,225+y+30],gray);
   const ratio=b/(2*a*f);
   return [['成像面高度',fmt(4*f,3)],['投影高度',fmt(2*b/a,3)],['画面占比',fmt(ratio*100,2)+'%'],
    'h / (2z · tan(FOV / 2))',b===2&&a===6&&Math.abs(ratio-1/3)<.01];
  }
  const T=[C,S,0],B=[-S,C,0],N=[0,0,1];
  const local=[Math.sin(b*rad)*Math.cos(d*rad),Math.sin(b*rad)*Math.sin(d*rad),Math.cos(b*rad)];
  const world=[local[0]*C-local[1]*S,local[0]*S+local[1]*C,local[2]];
  const point=([x,y,z])=>[354+149*(x-.68*y),289-78*(.55*x+y)-178*z];
  const plane=(i,j)=>point([i*C-j*S,i*S+j*C,0]);
  for(let i=-1;i<=1.01;i+=.2){
   line([plane(i,-1),plane(i,1)],'#335662',1);line([plane(-1,i),plane(1,i)],'#335662',1);
  }
  const O=point([0,0,0]);
  line([O,point([world[0],world[1],0]),point(world)],gray,2,true);
  for(const [v,txt,col] of [[T,'T',mint],[B,'B',gold],[N,'N',ink],[world,'n',orange]]){
   const tip=point(v);arrow(O,tip,col,txt==='n'?5:3);
   label(txt,[tip[0]+(txt==='n'?17:-16),tip[1]-12],col,21);
  }
  dot(O,ink);label('世界坐标 XYZ',[25,29],gray,16,'left');
  return [['切线空间',pair(local)],['世界空间',pair(world)],['法线长度',fmt(Math.hypot(...world))],
   'n = T·x + B·y + N·z\nT = '+pair(T)+'\nB = '+pair(B),b===0];
 };
}
function openGeometry(){
 const id=unit.id,m=geometryLessons[id],ids=['a','b','c'];
 el('desk').innerHTML=`<div class="benchGrid"><section class="plot"><canvas width="1440" height="900" id="diagram" aria-label="${m.hint}，可用右侧滑杆调节"></canvas><div class="legendLine">${m.hint}</div></section>
 <section class="monitor"><div class="row"><h2>调节参数</h2><button id="again">重置</button></div>
 ${m.dial.map((def,i)=>slider(ids[i],...def)).join('')}<div id="numbers"></div><div id="equations"></div></section></div>`;
 lesson(m.aim,m.task+' <b id="verdict" role="status"></b>',m.notes,'','<a href="#'+m.link[0]+'">'+m.link[1]+' →</a>');
 const canvas=el('diagram'),draw=makeDiagram(canvas);
 function render(){
  const data=draw(id,ids.map(k=>+el(k).value)),pass=data.pop();
  el('equations').textContent=data.pop();
  el('numbers').innerHTML=data.map(([name,val])=>'<div class="row"><span>'+name+'</span><strong>'+val+'</strong></div>').join('');
  el('finish').disabled=!pass&&!doneUnit(unit.key);
  el('finish').title=pass?'已达到练习目标':'按下方练习要求调节参数';
  el('verdict').textContent=pass?'✓ 达到目标':'';
 }
 knobs(ids,render);
 el('again').onclick=()=>{ids.forEach((k,i)=>{retain({[k]:tune(k,m.dial[i][4])})});render()};
 function drag(e){
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*720,y=(e.clientY-r.top)/r.height*450;
  const angle=(x,y)=>Math.atan2(y,x)*180/Math.PI;
  const xy=id==='dot'?[angle(x-360,Math.max(0,326-y)),Math.hypot(x-360,Math.max(0,326-y))/133]:
   id==='projection'?[(x-76)/65,Math.abs(225-y)/32.5]:id==='tbn'?
   [angle((x-354)/149+.68*(289-y)/78,(289-y)/78-.55*(x-354)/149)]:[angle(x-360,225-y)];
  const v={};xy.forEach((val,i)=>v[ids[i]]=tune(ids[i],val));retain(v);render();
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag(e)};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))drag(e)};
 render();
}
