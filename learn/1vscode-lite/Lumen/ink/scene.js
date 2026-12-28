// 风过群山 · WebGL 2
window.createScene=function(gl){
 const V='#version 300 es\n',pixel=V+'precision highp float;\nprecision highp sampler2D;\n';
 const tri=V+'out vec2 uv; void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}';
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function program(v,f){
  const p=gl.createProgram();let shaders=[];
  try{for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const q=gl.createShader(type);shaders.push(q);gl.shaderSource(q,src);gl.compileShader(q);
   if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));
   gl.attachShader(p,q);
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p}catch(e){gl.deleteProgram(p);throw e}finally{shaders.forEach(q=>gl.deleteShader(q))}
 }
 const noise=`
 float hash(vec2 p){vec3 r=fract(p.xyx*vec3(.1031,.1030,.0973));r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
 float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*noise(p);p=mat2(1.86,.92,-.92,1.86)*p+1.6;a*=.5;}return v;}
 `;
 const sky=program(tri,pixel+noise+`
 in vec2 uv;out vec4 col;
 void main(){
  vec2 p=vec2((uv.x-.5)*1.77778,uv.y);
  float rag=fbm(p*vec2(10,66))-.5;
  float grain=fbm(p*vec2(23.,28.));
  vec3 cream=vec3(1.,.903,.729);
  vec3 c=mix(cream,vec3(.975,.69,.518),smoothstep(.29,1.17,p.y+rag*.17));
  c+=.056*(grain-.5)+.12*rag;
  vec2 d=p-vec2(-.436,.625);
  c=mix(c,mix(vec3(.964,.369,.178),vec3(.846,.145,.102),smoothstep(-.2,.15,d.y)),1.-smoothstep(.179,.18,length(d)+.0017*rag));
  float cloud=fbm(p*vec2(1.65,17)+vec2(.6,4)*rag);
  c=mix(c,cream,.64*smoothstep(.535,.81,cloud+.12*rag));
  for(int k=0;k<6;k++){
    float j=float(k);
    float x=p.x*(3.1+j*.41)+13.8*j;
    float r=fbm(vec2(x,5.35+j*.7));
    float ridge=.44-j*.089+(.41-j*.016)*(r-.52)+.26*abs(p.x+.14)*abs(p.x+.14)+rag*.02;
    float dist=ridge-p.y;
    float haze=smoothstep(.012,.19,dist+.039*rag);
    vec3 ink=mix(vec3(.69,.53,.46),vec3(.045,.126,.175),pow(j*.2,.83));
    ink+=.084*(fbm(p*vec2(47,19)+8.*j)-.4);
    c=mix(c,mix(ink,cream,haze*(.70-.092*j)),smoothstep(-.001,.001,dist)*(.76+.048*j));
  }
  c+=.045*(hash(floor(uv*vec2(2200,1300)))-.5);
  col=vec4(c,1.);
 }`);
 // 一次建好折纸的三角面，顶点第五个分量决定左右翼。
 const geom=[];
 const face=(a,b,c,k,side=0)=>{for(let v of [a,b,c])geom.push(...v,k,side)};
 const M=[0,.26,0],D=[0,-.22,0],front=[-.68,.012,0],tail=[.67,.008,0];
 const head=[-1.05,.63,0],neck=[-.96,.512,0],nose=[-1.40,.4,0],rear=[1.34,.57,0];
 for(let s of [-1,1]){
  let l=[-.29,-.09,.18*s],r=[.29,-.09,.18*s],cheek=[-1.01,.565,.047*s],lip=[-.531,.012,.078*s],u=[.535,.027,.06*s];
  face(M,front,l,0);face(M,l,r,1);face(M,r,tail,0);face(front,D,l,2);face(l,D,r,3);face(r,D,tail,2);
  face(front,head,lip,1);face(head,lip,cheek,0);face(lip,cheek,neck,2);face(cheek,nose,head,4);face(cheek,nose,neck,3);face(lip,l,front,0);face(front,neck,lip,3);
  face(tail,rear,u,1);face(u,rear,r,0);face(u,r,tail,3);
  let root=[-.36,-.015,s*.125],back=[.39,-.012,s*.135],joint=[.025,.084,s*.54],fold=[.42,.02,s*.68],tip=[.7,.09,s*1.665];
  face(l,r,root,3,s);face(r,root,back,2,s);
  face(back,root,joint,3,s);face(back,joint,fold,5,s);face(joint,fold,tip,5,s);
  face(root,joint,tip,4,s);
  face(back,fold,[.56,-.035,s*.56],0,s);face(fold,tip,[.56,-.035,s*.56],1,s);
 }
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geom),gl.STATIC_DRAW);
 for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===0?3:1,gl.FLOAT,false,20,[0,12,16][i]);}
 const vs=V+`
 layout(location=0) in vec3 a; layout(location=1) in float m; layout(location=2) in float side;
 uniform float t;uniform vec4 bird;uniform float seed;
 flat out float mat;out vec3 pos;out vec3 local;
 mat2 rot(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
 void main(){vec3 p=a;float h=t*1.86+seed;
 if(side!=0.){p.z-=side*.145;p.zy=rot(side*(.42+.56*sin(h)))*p.zy;p.z+=side*.145;}
 p.xz=rot(-.59+.165*sin(.43*t+seed))*p.xz;
 p.zy=rot(.387+.212*cos(.92*t+seed))*p.zy;
 p.xy=rot(.075*sin(h+.4))*p.xy;
 mat=m;pos=p;local=a;float depth=1.+p.z*.065;
 vec2 xy=p.xy*bird.z/depth+bird.xy+bird.z*vec2(.073*sin(.61*t+seed),.104*sin(h-1.57));
 gl_Position=vec4(xy*vec2(.5625,1.),bird.w+p.z*.15*bird.z,1.);
 }`;
 const fs=pixel+noise+`
 flat in float mat;in vec3 pos;in vec3 local;layout(location=0)out vec4 color; layout(location=1)out vec4 edges;
 uniform float seed;uniform float t;uniform int mode;
 void main(){
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  float nl=dot(n,normalize(vec3(-.72,.69,.39)));
  vec3 c;
  if(mode==1)c=vec3(.78,.75,.69)*(.63+.37*nl);
  else {
  vec3 base=vec3(1.,.934,.758);
  if(mat==1.)base=vec3(1.,.80,.554);
  if(mat==2.)base=vec3(.224,.289,.34);
  if(mat==3.)base=vec3(.072,.135,.205);
  if(mat==4.)base=vec3(.95,.192,.092);
  if(mat==5.)base=vec3(.69,.106,.092);
  // TONES
  c=base*tone+(1.-tone)*vec3(.09,.116,.177);
  vec2 st=(local.xz+vec2(.11,.17))*12.;
  if(mat>3.){
    float row=floor(st.y);vec2 f=vec2(fract(st.x+row*.5)-.5,fract(st.y));
    float r=length(vec2(f.x,f.y*.73));
    float gold=(1.-smoothstep(.023,.068,abs(fract(r*3.5)-.45)))*smoothstep(.05,.35,abs(local.z));
    c=mix(c,vec3(1.,.77,.365),.54*gold);
  }
  c=mix(c,vec3(.83,.585,.376),.45*(1.-smoothstep(.0,.025,abs(abs(local.z)-1.41))));
  }
  color=vec4(c,1.);edges=vec4(n*.5+.5,gl_FragCoord.z);
 }`;
 const resolve=pixel+`
 in vec2 uv;out vec4 result;uniform sampler2D stage,shade,normal;
 uniform vec2 size;uniform float t;uniform int mode;
 float contrast(vec4 c,vec2 s){vec4 b=texture(normal,uv+s);return max(2.*abs(b.w-c.w),length(c.xyz-b.xyz));}
 float hash(vec2 p){vec3 h=fract(p.xyx*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
 void main(){
 vec4 surface=texture(shade,uv);vec4 n=texture(normal,uv);
 vec3 c=texture(stage,uv).rgb;
 if(mode==1)c=mix(vec3(.756,.751,.71),vec3(dot(c,vec3(.333))),.54);
 c=mix(c,surface.rgb,surface.a);
 // STROKE
 vec2 dx=vec2(radius/size.x,0.),dy=vec2(0.,radius/size.y);
 float e=max(max(contrast(n,dx),contrast(n,-dx)),max(contrast(n,dy),contrast(n,-dy)));
 float edge=smoothstep(.21,.45,e);
 vec3 line=vec3(.106,.122,.164);
 if(mode==2){result=vec4(mix(vec3(.995,.914,.765),line,edge),1.);return;}
 if(mode==0)c=mix(c,line,edge*.95);
 if(mode!=1){
    vec2 q=uv*vec2(32,18)+vec2(.55*t,.91*t);
    vec2 id=floor(q);float r=hash(id);vec2 dir=fract(q)-.5;
    dir.x+=.16*sin(t*1.5+40.*r);float a=25.*r+t;
    dir=mat2(cos(a),sin(a),-sin(a),cos(a))*dir;
    float speck=step(.80,r)*(1.-smoothstep(.028,.046,length(dir*vec2(.55,1.68))));
    c=mix(c,vec3(1.,.84,.46),speck*.9);
    c+=(hash(gl_FragCoord.xy)-.5)*.024;
 }
 result=vec4(c,1.);
 }`;
 const edit=[
 {label:'色阶',source:'float tone = nl > 0.38 ? 1.0 : (nl > -0.26 ? 0.76 : 0.50);',why:'把连续的明暗值分为三档。翅膀翻转时，受光面会整块变色，像纸上换了一层颜料。',try:'把 0.38 改成 0.85，亮面会收窄。改成 float tone = 0.85; 可抹去明暗分界。'},
 {label:'墨线',source:'float radius = max(0.85, size.y / 780.0);',why:'比较邻近像素的法线和深度。深度差找外轮廓，法线差找同一只纸鹤的折痕。',try:'把 780.0 改成 280.0 加粗线条，或把整个右侧改为 0.0 去掉墨线。'}
 ];
 let birds,last;
 edit.forEach((e,i)=>{e.apply=s=>{const fresh=i===0?program(vs,fs.replace('// TONES',()=>s)):program(tri,resolve.replace('// STROKE',()=>s));const old=i?last:birds;if(old)gl.deleteProgram(old);if(i)last=fresh;else birds=fresh;};e.apply(e.source)});
 let w,h,bg,birdF,cache=false;
 function drop(f){if(!f)return;for(let a of f.tex)gl.deleteTexture(a);if(f.depth)gl.deleteRenderbuffer(f.depth);gl.deleteFramebuffer(f.fbo)}
 function target(count){
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  const tex=[],attachments=[];let depth;
  for(let j=0;j<count;j++){
   const q=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,q);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
   for(const x of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,x,gl.CLAMP_TO_EDGE);
   for(const x of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,x,gl.NEAREST);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+j,gl.TEXTURE_2D,q,0);tex.push(q);attachments.push(gl.COLOR_ATTACHMENT0+j);
  }
  if(count>1){depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);}
  gl.drawBuffers(attachments);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('画布创建失败');return {fbo,tex,depth}
 }
 const loc=(p,n)=>gl.getUniformLocation(p,n);
 function draw({time:t=0,mode=0,fast=true}){
  gl.bindVertexArray(vao);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  if(w!==gl.drawingBufferWidth||h!==gl.drawingBufferHeight){
   w=gl.drawingBufferWidth;h=gl.drawingBufferHeight;drop(bg);drop(birdF);bg=target(1);birdF=target(2);cache=false
  }
  gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);
  if(!fast||!cache){
   gl.bindFramebuffer(gl.FRAMEBUFFER,bg.fbo);gl.useProgram(sky);gl.drawArrays(gl.TRIANGLES,0,3);cache=true
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,birdF.fbo);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clearDepth(1);
  gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);gl.clearBufferfv(gl.COLOR,1,[.5,.5,.5,1]);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(birds);gl.uniform1i(loc(birds,'mode'),mode);gl.uniform1f(loc(birds,'t'),t);
  function bird(x,y,sc,z,s){gl.uniform4f(loc(birds,'bird'),x,y,sc,z);gl.uniform1f(loc(birds,'seed'),s);gl.drawArrays(gl.TRIANGLES,0,geom.length/5)}
  bird(.195-.113*Math.sin(.35*t),.025+.06*Math.cos(t*.64),.66,-.6,0);
  bird(-1.27-.19*Math.sin(t*.43),-.11+.075*Math.sin(t*.78),.20,-.1,1.5);
  bird(1.46-.066*Math.cos(.36*t),.09+.071*Math.sin(t),.147,.13,2.4);
  for(let j=0;j<8;j++)bird(-.71-.17*j-.062*t,.787+.019*j+.035*Math.sin(.78*t+3.5*j),.078-.005*j,.35+.05*j,3.17*j+.6);
  gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(last);
  [bg.tex[0],...birdF.tex].forEach((x,j)=>{gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(gl.TEXTURE_2D,x);gl.uniform1i(loc(last,['stage','shade','normal'][j]),j)});
  gl.uniform1f(loc(last,'t'),t);gl.uniform2f(loc(last,'size'),w,h);gl.uniform1i(loc(last,'mode'),mode);gl.drawArrays(gl.TRIANGLES,0,3);
 }
 return {draw,edit,dispose(){drop(bg);drop(birdF);for(let p of [sky,birds,last])gl.deleteProgram(p);gl.deleteVertexArray(vao);gl.deleteBuffer(buf)}}
};

