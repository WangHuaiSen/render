'use strict';
const paint = (() => {
 const canvas=document.getElementById('scene'), c=canvas.getContext('2d');
 const pi=Math.PI, tau=pi*2, rad=pi/180, {sin,cos,sqrt,abs,max,min,floor}=Math;
 const orange='#ff965d', mint='#81ded0', gold='#ffda80', ink='#eff6f5';
 const clamp=(x,a=0,b=1)=>max(a,min(b,x));
 const colors=['#e56b36','#e8bd65','#46b3a6','#7399d3','#e4e0d6'];
 const shaded=['dot','rough','uv','normal','instance','color','toon','dissolve'];
 let W,H,dpr,id,a,b,color,frame,anchor,drag=false,lastDraw=0,clock=0,paused=false;
 const off=document.createElement('canvas'), oc=off.getContext('2d');
 const meta=document.getElementById('readout'), legend=document.getElementById('legend');
 function text(t,x,y,fill=ink,size=13,align='center'){
  c.fillStyle=fill;c.textAlign=align;c.textBaseline='middle';
  c.font='500 '+size+'px Menlo, "PingFang SC", sans-serif';c.fillText(t,x,y);
 }
 function line(x,y,X,Y,col,width=1,dash=[]){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=width;c.strokeStyle=col;c.setLineDash(dash);c.stroke();c.setLineDash([]);
 }
 function disc(x,y,r,col){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()}
 function poly(pts,col,edge,width=1){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  if(col){c.fillStyle=col;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
 }
 function arrow(x,y,X,Y,col){
  const t=Math.atan2(Y-y,X-x);
  line(x,y,X,Y,col,2);
  poly([[X,Y],[X-10*cos(t-.4),Y-10*sin(t-.4)],[X-10*cos(t+.4),Y-10*sin(t+.4)]],col);
 }
 function glow(x,y,rx,ry,col){
  c.save();c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
 }
 function read(key,v,sub){
  const output='<div class="row"><span>'+key+'</span><strong>'+v+'</strong></div><small>'+sub+'</small>';
  if(meta.innerHTML!==output)meta.innerHTML=output;
 }
 const fmt=x=>(abs(x)<.00001?0:x).toFixed(3);
 const pct=x=>(100*x).toFixed(1)+'%';
 function rng(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 }
 function background(floorPlane){
  let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#112129');g.addColorStop(.72,'#243840');g.addColorStop(1,'#112027');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  glow(W*.44,H*.42,W*.7,H*.76,'#52797f4a');
  const h=floorPlane?H*.72:H,grid=clamp(H/10,24,46);
  for(let x=W/2%grid;x<W;x+=grid)line(x,0,x,h,'#cce7e811');
  for(let y=h;y>0;y-=grid)line(0,y,W,y,'#cce7e811');
  if(floorPlane){
   for(let j=-28;j<=28;j++)line(W/2+j*grid*.61,h,W/2+j*grid*2,H,'#b4d9db1c');
   for(let j=1;j<=6;j++)line(0,h+(H-h)*(j/6)**1.6,W,h+(H-h)*(j/6)**1.6,'#b4d9db17');
  }
 }
 // The orthographic sphere uses positive Y up. N and the X axis span the light's orbit.
 const lut=Uint8ClampedArray.from({length:4097},(_,i)=>255*(i/4096)**(1/2.2));
 function rgb(hex){return [1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255)**2.2)}
 function ball(cx,cy,r,base,rough){
  const len=Math.ceil(min(680,r*2*dpr)),s=len*.5;
  off.width=off.height=len;
  const im=oc.createImageData(len,len),p=im.data;
  let [R,G,B]=rgb(base);
  const angle=(id==='dot'?a:id==='rough'?b:46)*rad;
  const lx=-sin(angle),ly=.8*cos(angle),lz=.6*cos(angle),inv=1/sqrt(2+2*lz);
  const strength=id==='dot'?b:1,exp=id==='color'?2**a:1,alpha=rough**4;
  let kept=0,total=0;
  if(id==='color'){
   const y=.2126*R+.7152*G+.0722*B;
   R=y+(R-y)*b;G=y+(G-y)*b;B=y+(B-y)*b;
  }
  for(let j=0,k=0;j<len;j++){
   const y=1-(j+.5)/s;
   for(let i=0;i<len;i++,k+=4){
    const x=(i+.5)/s-1,z2=1-y*y-x*x;
    if(z2<=0)continue;
    total++;
    const z=sqrt(z2);
    let nx=x,ny=y,nz=z,tint=1,edge=0;
    if(id==='uv'){
     const u=.5+Math.atan2(x,z)/tau,v=.5-Math.asin(y)/pi;
     tint=((floor((u*a+b)*12)+floor(v*a*6))&1)?.16:1;
    }
    if(id==='normal'){
     const q=max(1e-6,sqrt(1-y*y)),tx=z/q,tz=-x/q;
     const u=Math.atan2(x,z)*b,v=Math.asin(y)*b;
     const du=a*cos(u)*sin(v),dv=a*sin(u)*cos(v),scale=1/sqrt(1+du*du+dv*dv);
     nx=(x+tx*du+tz*y*dv)*scale;ny=(y+q*dv)*scale;nz=(z+tz*du-tx*y*dv)*scale;
    }
    if(id==='dissolve'){
     const noise=.5+.21*sin(7*x+3*cos(5*y))+.14*cos(13*y+4*x)+.09*sin(32*x-25*y+cos(y*22))+.045*cos(74*y+39*x);
     if(noise<a)continue;
     edge=+(noise-a<b);
    }
    kept++;
    const nl=nx*lx+ny*ly+nz*lz,nh=max(0,(nl+nz)*inv);
    const diff=max(0,nl),view=clamp(1-z),rim=view*view*view;
    const granular=(((i*1597334677^j*3812015801)>>>8)&255)/255-.5;
    let light=.055+.065*(y+1)+.94*diff*strength+.034*granular;
    let spec=(nh**40*.19+nh**9*.09)*strength;
    if(id==='rough'||id==='instance'){
     const D=alpha/(pi*(nh*nh*(alpha-1)+1)**2);
     spec=.99*(1-1/(1+.12*D))*diff;
    }
    const bounce=max(0,-y)**4;
    let red=R*light*tint+spec+rim*.105+bounce*.065;
    let green=G*light*tint+spec*.89+rim*.155+bounce*.028;
    let blue=B*light*tint+spec*.71+rim*.19+bounce*.012;
    if(id==='toon'){
     const v=min(a-1,floor(clamp(nl+b)*a))/(a-1);
     red=R*(.13+.87*v);green=G*(.13+.87*v);blue=B*(.13+.87*v);
    }
    if(id==='color'){
     red=R*light+spec;green=G*light+spec;blue=B*light+spec;
    }
    p[k]=edge?255:lut[clamp(red*exp)*4096|0];
    p[k+1]=edge?213:lut[clamp(green*exp)*4096|0];
    p[k+2]=edge?97:lut[clamp(blue*exp)*4096|0];
    p[k+3]=255*min(1,z2*s*.6);
   }
  }
  if(id!=='dissolve'){
   glow(cx+r*.53*sin(angle),cy+r*.91,r*1.48,r*.23,'#04090deb');
   glow(cx,cy+r*.96,r*.73,r*.11,'#03070bfb');
  }
  oc.putImageData(im,0,0);c.drawImage(off,cx-r,cy-r,r*2,r*2);
  return kept/max(total,1);
 }
 function sphere(){
  const dot=id==='dot',r=min(H*(dot?.285:.342),W*(dot?.252:.32)),x=W*(dot?.535:.5),y=dot?H*.602:H*.535;
  if(id==='instance'){
   for(let k=0;k<3;k++){
    const rr=min(W*.14,H*.26),xx=W*(k+1)/4+(k-1)*W*.065;
    ball(xx,H*.51,rr,k===2?colors[2]:color,k===1?b:a);
    text('ABC'[k]+'  '+(k===1?b:a).toFixed(2),xx,H*.51+rr+25,ink,12);
   }
   read('继承粗糙度','A · C','B 单独覆盖粗糙度，C 单独覆盖底色');return;
  }
  const kept=ball(x,y,r,color,a);
  if(dot){
   const theta=a*rad,sx=x,sy=y-.8*r,d=min(1.52*r,(sy-21)/.8),dx=-sin(theta),dy=-.8*cos(theta);
   const X=sx+d*dx,Y=sy+d*dy,L=cos(theta);
   anchor={x:sx,y:sy,X,Y};
   c.beginPath();c.ellipse(sx,sy,d,.8*d,0,-pi/2-rad*135,-pi/2);
   c.setLineDash([4,5]);c.lineWidth=1;c.strokeStyle='#ffe0a370';c.stroke();c.setLineDash([]);
   arrow(sx,sy,sx,sy-.88*r,mint);text('N',sx+15,sy-.88*r,mint,15);
   c.beginPath();c.ellipse(sx,sy,.46*r,.368*r,0,-pi/2-theta,-pi/2);c.strokeStyle=gold;c.lineWidth=1.5;c.stroke();
   arrow(sx,sy,sx+d*.84*dx,sy+d*.84*dy,gold);
   disc(sx,sy,4.5,'white');
   glow(X,Y,38,38,'#ffc1459c');disc(X,Y,9,gold);disc(X,Y,6,'#fff4b2');
   for(let k=0;k<8;k++)line(X+13*cos(k*pi/4),Y+13*sin(k*pi/4),X+17*cos(k*pi/4),Y+17*sin(k*pi/4),gold,1.7);
   text('L',X-23,Y+10,gold,15);
   if(a>29)text(a+'°',sx-.75*r*sin(theta/2),sy-.61*r*cos(theta/2),ink,13);
   read('点乘值 N · L',fmt(L),'直射系数 = '+fmt(max(0,L)*b));
  }else if(id==='rough')read('微表面参数 α',fmt(a*a),'α = 粗糙度²');
  else if(id==='uv')read('完整经线一周',12*a+' 格','纬向共 '+6*a+' 格');
  else if(id==='normal')read('最大偏转角',(Math.atan(a)/rad).toFixed(1)+'°','几何轮廓保持不变');
  else if(id==='color')read('曝光倍率',fmt(2**a)+'×','在线性空间计算，再做显示编码');
  else if(id==='toon')read('第一条分界',fmt(1/a-b),'N · L 达到此值时进入第二档');
  else read('保留面积',pct(kept),'按可见圆盘内的像素数统计');
 }
 function camera(){
  const f=H*.5/Math.tan(b*rad/2),w=1.5*f/(a-.75),d=1.5*f/(a+.75);
  const pts=size=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[W/2+size*x/2,H*.52+size*y/2]);
  const back=pts(d),front=pts(w);
  poly(back,'#60cfc066',mint,2);
  front.forEach(([x,y],i)=>line(x,y,...back[i],ink,1.5));
  poly(front,'#ed723e30',orange,2);
  read('前后宽度比',(w/d).toFixed(2)+'×','近面 '+Math.round(w)+' px · 远面 '+Math.round(d)+' px');
 }
 function raster(){
  const step=W/a,rows=floor(H/step),y0=(H-rows*step)/2;
  const pts=[[.18*W,.77*H],[.55*W,.18*H],[.84*W,.69*H]];
  let hit=0;
  for(let i=0;i<a;i++)for(let j=0;j<rows;j++){
   let n=0;
   for(let u=0;u<b;u++)for(let v=0;v<b;v++){
    const x=(i+(u+.5)/b)*step,y=(j+(v+.5)/b)*step+y0;
    if(pts.every(([X,Y],k)=>{const [s,t]=pts[(k+1)%3];return (s-X)*(y-Y)-(t-Y)*(x-X)>=0}))n++;
   }
   c.fillStyle=n?'rgba(248,129,66,'+n/(b*b)+')':'#87aea517';c.fillRect(i*step,j*step+y0,step-.85,step-.85);
   hit+=+(n>0);
  }
  c.setLineDash([5,4]);poly(pts,null,'#fff5ce');c.setLineDash([]);
  read('每像素测试',b*b+' 次','覆盖 '+hit+' 个像素 · 共 '+a*rows*b*b+' 次测试');
 }
 function depth(){
  const draw=right=>{
   let s=right?-1:1;
   poly([[W*(.5-.36*s),H*.74],[W*(.5-.13*s),H*.19],[W*(.5+.22*s),H*.76]],right?'#379d95':'#e57040',right?mint:gold,2);
   text((right?b:a).toFixed(2),W*(.5-.21*s),H*.61,'#fff',16);
  };
  draw(a<=b);draw(a>b);
  read('重叠区颜色',a<=b?'橙色':'青色',a===b?'深度相同，先写入者保留':'通过深度 = '+min(a,b).toFixed(2));
 }
 function sample(){
  const next=rng(b),r=min(H*.34,W*.37);let hit=0;
  c.save();c.translate(W/2,H*.52);c.strokeStyle='#b2c8ca';c.strokeRect(-r,-r,2*r,2*r);
  c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  for(let i=0;i<a;i++){const x=next()*2-1,y=next()*2-1,inside=x*x+y*y<=1;hit+=+inside;disc(x*r,y*r,1.85,inside?mint:orange)}
  c.restore();read('π 估计值',fmt(4*hit/a),hit+' 点命中 · 绝对误差 '+fmt(abs(4*hit/a-pi)));
 }
 function shadow(){
  const s=min(W/11,H*.12),x=W/2,y=H*.8,h=y-b*s,l=y-5*s;
  for(let j=0;j<4;j++){
   const u=x+a*s*(j<2?-.5:.5),v=x+(j%2?s:-s);
   line(u,l,v,h,'#ffda80a0');line(v,h,u+(v-u)*5/(5-b),y,'#ffda8070',1,[3,3]);
  }
  line(x-a*s/2,l,x+a*s/2,l,gold,8);line(x-s,h,x+s,h,ink,9);
  glow(x,l,a*s,30,'#ffcc614c');
  for(let i=0;i<W;i++){
   let hits=0;
   for(let j=0;j<128;j++)hits+=+(abs((i-x)*(1-b/5)+((j+.5)/128-.5)*a*s*b/5)<s);
   c.fillStyle='rgba(255,213,145,'+(1-hits/128)+')';c.fillRect(i,y,1,16);
  }
  read('单侧过渡宽度',(a*b/(5-b)).toFixed(2)+' m','光源高度 5 m · 遮挡宽度 2 m');
 }
 function particles(){
  let count=Math.round(a*b),next=rng(3);
  glow(W*.5,H*.82,W*.4,H*.26,'#ff792a44');
  c.globalCompositeOperation='lighter';
  for(let i=0;i<count;i++){
   const age=((clock/b+i/count)%1)*b;
   const x=W*.5+(next()-.5)*age*W*.31,y=H*(.82-age*(.35+next()*.22)+.11*age*age);
   const size=1+next()*2;
   c.globalAlpha=1-age/b;glow(x,y,size*4,size*4,'#ff6b274a');disc(x,y,size,gold);
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  line(W*.44,H*.83,W*.56,H*.83,orange,3);
  read('稳态数量','≈ '+count,'速率 × 寿命 · '+(paused?'已暂停':'播放中'));
 }
 function pixels(){
  let s=min(W/18,H/12),x=(W-16*s)/2,y=H*.52-4*s;
  for(let i=0;i<16;i++)for(let j=0;j<8;j++){
   c.fillStyle=i===a&&j===b?orange:i===a||j===b?'#558d8c':'#36555b';
   c.fillRect(x+i*s,y+j*s,s-2,s-2);
  }
  text(a,x+(a+.5)*s,y-14,gold);text(b,x-10,y+(b+.5)*s,gold);
  read('像素下标',16*b+a,'RGBA8 字节偏移 = '+4*(16*b+a));
 }
 function budget(){
  const mip=(4**(a+1)-1)/3*4*b/1048576,main=4**a*4*b/1048576,w=W*.76,x=W*.12;
  const scale=max(160,mip*1.06),y=H*.52;
  c.fillStyle='#ffffff17';c.fillRect(x,y-12,w,24);c.fillStyle=mint;c.fillRect(x,y-12,w*main/scale,24);
  c.fillStyle=orange;c.fillRect(x+w*main/scale,y-12,w*(mip-main)/scale,24);
  const marker=x+w*128/scale;line(marker,y-30,marker,y+30,gold,2);
  text('128 MiB',max(marker,50),y-48,gold);
  text(2**a+' × '+2**a+'   /   '+b+' 张',W/2,y+60,ink,15);
  read('总占用',Number(mip.toFixed(2))+' MiB',mip>128?'超预算 '+(mip-128).toFixed(2)+' MiB':'预算内 · 剩余 '+(128-mip).toFixed(2)+' MiB');
 }
 function lights(){
  const s=W/b,cols=floor(b/2),x=cols*s,y=H/2-s/2,next=rng(24);let count=0;
  for(let i=0;i<a;i++){
   const u=next()*W,v=next()*H,r=H*(.03+.10*next()),ok=(u-clamp(u,x,x+s))**2+(v-clamp(v,y,y+s))**2<=r*r;
   count+=+ok;disc(u,v,2,ok?orange:mint);c.beginPath();c.arc(u,v,r,0,tau);c.strokeStyle=ok?'#ff995da8':'#81ded032';c.stroke();
  }
  for(let i=0;i<b;i++)line(i*s,0,i*s,H,'#ffffff50');
  for(let v=y%s;v<H;v+=s)line(0,v,W,v,'#ffffff50');
  c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(x,y,s,s);
  read('中央块候选',count+' / '+a,'排除了 '+pct(1-count/a)+' 的灯');
 }
 function ao(){
  const s=min(W/10,H*.14),x=W/2,y=H*.77,w=a*s/2,probe=x-w*.6;
  function rays(px,show){
   let hit=0;
   for(let i=0;i<32;i++){
    const t=(i+.5)*pi/32,dx=cos(t),dy=-sin(t),d=(x+(dx>0?w:-w)-px)/dx;
    const ok=d<=b*s&&-d*dy<3*s,l=ok?d:b*s;
    hit+=+ok;if(show)line(px,y,px+l*dx,y+l*dy,ok?orange:mint,1.3);
   }
   return 1-hit/32;
  }
  for(let i=x-w;i<x+w;i++){c.fillStyle='rgba(255,245,218,'+rays(i,false)+')';c.fillRect(i,y,1,14)}
  for(const i of [x-w,x+w])line(i,y,i,y-3*s,ink,5);
  const f=rays(probe,true);disc(probe,y,4,gold);read('探针可见比例',pct(f),'32 条射线 · '+(1-f)*32+' 条被挡');
 }
 function history(){
  const r=min(W*.35,H*.31);
  c.save();c.translate(W/2,H*.49);
  poly([[-.035*r,0],[.035*r,0],[.12*r,r*1.15],[-.12*r,r*1.15]],'#69848b');
  c.globalCompositeOperation='lighter';
  for(const old of [true,false]){
   c.save();c.globalAlpha=old?a:1-a;c.rotate(-.26+(old?-b*rad:0));
   for(let i=0;i<4;i++){
    c.rotate(pi*.5);
    poly([[0,0],[r*.15,-r*.9],[0,-r],[-r*.12,-r*.34]],'#ec8544','#ffc065');
   }c.restore();
  }
  c.restore();disc(W/2,H*.49,.095*r,gold);
  read('当前帧权重',pct(1-a),'历史 '+pct(a)+' · 残留角差 '+b+'°');
 }
 function bloom(){
  const r=min(W*.3,H*.31);
  c.save();c.translate(W/2,H*.5);c.globalCompositeOperation='lighter';
  const values=[.7,1.6,2.6];
  values.forEach((v,i)=>{
   c.beginPath();c.ellipse(0,0,r*(.72+i*.19),r*.38,i*1.15,0,tau);
   c.strokeStyle=[mint,orange,gold][i];c.lineWidth=2+i;c.globalAlpha=.28*v;c.stroke();
   if(v>a){
    c.filter='blur('+b*dpr+'px)';c.lineWidth=5+i*2;
    for(let k=0;k<3;k++){c.globalAlpha=min(1,(v-a)*.7);c.stroke()}
    c.filter='none';
   }
  });c.restore();
  read('参与泛光',values.filter(v=>v>a).length+' / 3','环亮度 0.7 · 1.6 · 2.6');
 }
 const renderers={camera,raster,depth,sample,shadow,particles,pixels,budget,lights,ao,history,bloom};
 function draw(){
  if(!id||!W)return;
  c.setTransform(dpr,0,0,dpr,0,0);c.lineWidth=1;
  background(shaded.includes(id));
  if(shaded.includes(id))sphere();else renderers[id]();
 }
 function resize(){
  W=canvas.clientWidth;H=canvas.clientHeight;dpr=min(2,window.devicePixelRatio||1);
  canvas.width=W*dpr;canvas.height=H*dpr;draw();
 }
 new ResizeObserver(resize).observe(canvas);
 function tick(time){
  if(id!=='particles'||paused)return;
  if(time-lastDraw>32){clock+=min(.1,(time-lastDraw)/1000);lastDraw=time;draw()}
  frame=requestAnimationFrame(tick);
 }
 function play(){
  cancelAnimationFrame(frame);paused=!paused;
  document.getElementById('play').textContent=paused?'继续播放':'暂停动画';draw();
  if(!paused)frame=requestAnimationFrame(tick);
 }
 const captions={
  dot:['法线 N','光照 L','拖动光源'],camera:['远面','近面'],sample:['圆内','圆外'],
  lights:['排除','候选'],ao:['可见','遮挡'],budget:['主层','其余 mip'],depth:['后绘制','先绘制']
 };
 function set(key,values,swatch){
  if(id!==key){
   cancelAnimationFrame(frame);id=key;anchor=null;drag=false;
   canvas.classList.toggle('drag',id==='dot');
   const [first,second,hint]=captions[id]||[];
   legend.innerHTML=first?'<b style="--c:'+mint+'">'+first+'</b><b style="--c:'+(id==='dot'?gold:orange)+'">'+second+'</b>'+(hint?'<span>↔　'+hint+'</span>':''):'';
   if(id==='particles'){
    paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
    legend.innerHTML='<button id="play" style="pointer-events:auto">'+(paused?'继续播放':'暂停动画')+'</button>';
    document.getElementById('play').onclick=play;
    if(!paused)frame=requestAnimationFrame(tick);
   }
  }
  [a,b]=values;color=colors[swatch];draw();
 }
 function move(e){
  if(!anchor||!drag)return;
  const box=canvas.getBoundingClientRect(),dx=anchor.x-e.clientX+box.left,dy=(anchor.y-e.clientY+box.top)/.8;
  const slider=document.getElementById('control0');
  slider.value=clamp(Math.round(Math.atan2(max(dx,0),dy)/rad),0,135);
  slider.dispatchEvent(new Event('input'));
 }
 canvas.onpointerdown=e=>{
  if(id!=='dot'||!anchor)return;
  drag=true;canvas.setPointerCapture(e.pointerId);move(e);
 };
 canvas.onpointermove=move;
 canvas.onlostpointercapture=()=>drag=false;
 return {set,colors,shaded,paused:()=>paused};
})();
