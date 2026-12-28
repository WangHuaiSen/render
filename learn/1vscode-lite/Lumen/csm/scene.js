// 山门秋照 · WebGL 2 / 级联阴影
window.createScene=function(gl){
 'use strict';
 const G=gl, {cos,sin,abs,min,max}=Math,TAU=2*Math.PI;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const mul=(a,b)=>a.map(x=>x*b),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u],unit=a=>mul(a,1/Math.hypot(...a));
 const up=[0,1,0],axis=[1,0,0];
 let seed=744628;
 function rand(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 const r=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)],tint=(c,a=.88,b=1.12)=>mul(c,r(a,b));
 const center=z=>.91*sin(z*.16)-.22,slope=.056;
 function hill(x,z){const d=max(0,abs(x-center(z))-2.5);return z*slope-.13+d*(.16+.09*sin(.49*z+.31*x)+.05*sin(z*.9+x))}
 const buffers=[],batches=[],textures=[],programs=new Set();
 const ash=[.38,.34,.30],stone=[.48,.46,.41],red=[.84,.18,.067],iron=[.16,.135,.124],gold=[1,.67,.21],bark=[.24,.16,.123];
 let data=[];
 function v(p,n,c,k,u,w){data.push(...p,...n,...c,k,u,w)}
 function quad(a,b,c,d,col,k=0,f=up){
   v(a,f,col,k,0,0);v(b,f,col,k,1,0);v(c,f,col,k,1,1);v(a,f,col,k,0,0);v(c,f,col,k,1,1);v(d,f,col,k,0,1)
 }
 function tri(a,b,c,col,k=0,f=up){v(a,f,col,k,0,0);v(b,f,col,k,0,0);v(c,f,col,k,0,0)}
 function box(x,y,z,w,h,d,c,k=0){
   let a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,i=z-d/2,j=z+d/2;
   quad([a,t,i],[b,t,i],[b,t,j],[a,t,j],c,k);
   quad([a,l,i],[b,l,i],[b,l,j],[a,l,j],c,k,[0,-1,0]);
   for(let s of [-1,1]){
     let q=s<0?i:j,p=s<0?a:b;
     quad([a,l,q],[b,l,q],[b,t,q],[a,t,q],c,k,[0,0,s]);
     quad([p,l,i],[p,l,j],[p,t,j],[p,t,i],c,k,[s,0,0]);
   }
 }
 function tube(a,b,ra,rb,c,count=7,k=1){
   const dir=unit(sub(b,a)),xx=unit(cross(dir,abs(dir[1])>.9?axis:up)),yy=cross(dir,xx);
   const radial=i=>add(mul(xx,cos(i*TAU/count)),mul(yy,sin(i*TAU/count)));
   for(let i=0;i<count;i++){
     let p=radial(i),q=radial(i+1),A=add(a,mul(p,ra)),B=add(a,mul(q,ra)),C=add(b,mul(q,rb)),D=add(b,mul(p,rb));
     v(A,p,c,k,0,0);v(B,q,c,k,1,0);v(C,q,c,k,1,1);v(A,p,c,k,0,0);v(C,q,c,k,1,1);v(D,p,c,k,0,1)
   }
 }
 function rock(x,y,z,w,h,d,c){
   let q=[],t=[];
   for(let i=0;i<6;i++){
     let a=i*TAU/6,b=r(.84,1.15);
     q.push([x+w*cos(a)*b,y-h*.22,z+d*sin(a)*b]);t.push([x+w*cos(a)*b*.68,y+h*r(.49,.79),z+d*sin(a)*b*.68])
   }
   for(let i=0;i<6;i++){
     const j=(i+1)%6;
     quad(q[i],t[i],t[j],q[j],tint(c),0,unit(cross(sub(t[i],q[i]),sub(q[j],q[i]))));
     tri(t[i],[x,y+h,z],t[j],tint(c))
   }
 }
 function flush(){
   let lo=[1e5,1e5,1e5],hi=[-1e5,-1e5,-1e5];
   for(let i=0;i<data.length;i+=12)for(let j=0;j<3;j++){lo[j]=min(lo[j],data[i+j]);hi[j]=max(hi[j],data[i+j])}
   let buf=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,buf);G.bufferData(G.ARRAY_BUFFER,new Float32Array(data),G.STATIC_DRAW);
   buffers.push(buf);batches.push({buf,m:mul(add(lo,hi),.5),e:mul(sub(hi,lo),.5),count:data.length/12});data=[];
 }
 function gate(z){
   const x=center(z),y=z*slope,P=(a,b,c)=>[x+a,y+b,z+c];
   const B=(a,b,d,w,h,l,c)=>box(...P(a,b,d),w,h,l,c,1);
   for(const s of [-1,1]){
     const p=t=>P(s*(2.04-.037*t),t,0);
     for(let [a,b,c,d,col] of [[-.2,.15,.43,.43,ash],[.15,.25,.38,.38,iron],[.25,.82,.31,.30,iron],[.82,.88,.31,.31,gold],[.88,4.85,.30,.25,red],[4.85,5.12,.34,.34,iron]])tube(p(a),p(b),c,d,col,20);
     B(s*1.86,4.05,0,.54,.085,.65,iron);B(s*2.27,4.36,-.045,.095,.35,.18,gold);B(s*2.56,4.225,0,.055,.31,.31,iron)
   }
   B(0,4.225,0,5.12,.29,.285,red);B(0,4.73,0,.3,.91,.20,red);
   B(0,4.69,-.22,.6,1,.12,gold);B(0,4.69,-.29,.53,.92,.1,iron);
   for(let i=0;i<3;i++)B(0,4.5+i*.19,-.35,.105,.105,.03,gold);
   for(const [yy,w,h,d,col] of [[5.22,3.04,.25,.55,red],[5.385,3.23,.085,.7,gold],[5.56,3.32,.29,.74,iron]]){
     const A=(a,b,c)=>P(a*w,yy+.285*a**4+b*h/2,c*d/2);
     for(let j=-9;j<9;j++)for(let s of [-1,1]){
       const t=j/9,u=(j+1)/9;
       quad(A(t,-1,s),A(u,-1,s),A(u,1,s),A(t,1,s),col,1,[0,0,s]);
       quad(A(t,s,-1),A(u,s,-1),A(u,s,1),A(t,s,1),col,1,[0,s,0]);
     }
   }
   const line=t=>P(t*.157,3.61+.4*(t/12)**2,-.12);
   for(let j=-12;j<12;j++){
     tube(line(j),line(j+1),.029,.029,[.79,.58,.32],6);
     if(j%3===0&&j!==-12)for(let i=0;i<4;i++)box(...add(line(j),[(i%2)*.044,-(.052+.061*i),0]),.087,.072,.009,[.95,.89,.76])
   }
 }
 function lantern(x,y,z){
   const B=(h,w,d,c,k=0)=>box(x,y+h,z,w,d,w,c,k),P=t=>[x,y+t,z];
   B(.015,.63,.18,ash);B(.17,.52,.17,stone);
   tube(P(.2),P(.88),.15,.11,ash,8,0);B(.91,.51,.14,stone);B(1.15,.335,.36,[1,.61,.15],3);
   for(let i of [-1,1])for(let j of [-1,1])box(x+.17*i,y+1.15,z+.17*j,.07,.41,.07,ash);
   B(1.37,.62,.10,ash);tube(P(1.4),P(1.63),.43,.11,stone,8,0);B(1.66,.16,.08,iron);rock(...P(1.7),.09,.17,.09,ash)
 }
 const colors=[[.92,.24,.04],[.99,.57,.048],[.65,.18,.054]];
 for(let j=-8;j<64;j++){
   for(let i=-16;i<16;i++){
     const t=(u,v)=>[u,hill(u,v),v];
     quad(t(i,j),t(i,j+1),t(i+1,j+1),t(i+1,j),tint([.324,.299,.16]))
   }
   const x=center(j+.5),y=(j+.5)*slope;
   const edges=j%2?[-1.82,r(-.27,.27),1.82]:[-1.82,r(-.8,-.42),r(.42,.8),1.82];
   for(let i=1;i<edges.length;i++)box(x+.5*(edges[i-1]+edges[i]),y-.108,j+.5,edges[i]-edges[i-1]-.023,.22,.985,tint([.60,.565,.503],.85,1.08));
   for(let s of [-1,1]){
     box(x+s*1.967,y-.063,j+.5,.29,.26,.975,tint(stone));
     if(j%2===0&&j<43){
       const rail=t=>[center(t)+2.62*s,slope*t,t],p=rail(j);
       box(...add(p,[0,.36,0]),.127,1.23,.127,red,1);box(...add(p,[0,.992,0]),.164,.077,.164,iron,1);
       for(let h of [.39,.8])tube(add(p,[0,h,0]),add(rail(j+2),[0,h,0]),.066,.066,red,6)
     }
     if(j%6===1&&j<39)lantern(x+s*2.34,y-.08,j+.5);
     for(let k=0;k<3;k++){
       let z=j+rand(),xx=x+s*r(2.86,7.1),size=r(.15,1.05);
       rock(xx,hill(xx,z),z,size,size*r(.58,1.22),size*.86,tint(pick([ash,[.314,.34,.165]])))
     }
     for(let k=0;k<(j<18?57:13);k++){
       let z=j+rand(),xx=center(z)+s*r(2.1,7.8),p=[xx,hill(xx,z)-.02,z],h=r(.13,.62);
       let col=tint(pick([[.58,.55,.19],[.72,.48,.09],[.35,.38,.107],[.76,.26,.06]]));
       for(let l=0;l<3;l++){const a=r(0,TAU),d=[.054*cos(a),0,.054*sin(a)];tri(add(p,d),sub(p,d),add(p,[r(-.26,.26),h,r(-.22,.22)]),col,4)}
     }
     if(j<28)for(let k=0;k<36;k++){
       let z=j+rand(),xx=x+s*(1.81-1.8*rand()**2),p=[xx,y+.005,z],size=r(.012,.059);
       const angle=r(0,TAU),h=[size*sin(angle),.001,size*cos(angle)],w=[-h[2]*.6,.003,h[0]*.6];
       quad(add(p,h),add(p,w),sub(p,h),sub(p,w),tint(pick(colors)),4)
     }
   }
   if(j%8===7)flush()
 }
 for(let z of [7,19,31,47]){gate(z);flush()}

 const leaves=document.createElement('canvas');
 leaves.width=leaves.height=256;
 const d=leaves.getContext('2d');
 for(let i=0;i<223;i++){
   const t=r(0,TAU),a=112*Math.sqrt(rand());
   d.save();d.translate(128+cos(t)*a,128+sin(t)*a);d.rotate(r(0,TAU));
   const shade=Math.floor(r(135,255));d.fillStyle='rgb('+shade+','+shade+','+shade+')';
   d.beginPath();d.moveTo(-r(5,15),0);d.lineTo(-3,-r(5,13));d.lineTo(r(8,19),-3);d.lineTo(3,r(6,13));d.fill();d.restore();
 }
 const leafTexture=G.createTexture();textures.push(leafTexture);
 G.activeTexture(G.TEXTURE0);G.bindTexture(G.TEXTURE_2D,leafTexture);
 G.texImage2D(G.TEXTURE_2D,0,G.RGBA,G.RGBA,G.UNSIGNED_BYTE,leaves);G.generateMipmap(G.TEXTURE_2D);
 function crown(p,size,c,num){
   for(let k=0;k<num;k++){
     const t=r(0,TAU),rad=size*r(.1,.93);
     const q=add(p,[rad*cos(t),size*r(-.4,.4),rad*sin(t)]);
     const scale=r(.51,.91)*size,t2=r(-1.42,1.42);
     const a=mul([cos(t2),r(-.45,.45),sin(t2)],scale),b=mul([r(-.42,.42),r(.26,.81),r(-.64,.64)],scale);
     const n=unit([.33*cos(t),r(.18,1),.33*sin(t)]);
     quad(sub(sub(q,a),b),add(sub(q,b),a),add(add(q,a),b),add(sub(q,a),b),tint(c,.8,1.15),2,n)
   }
 }
 function tree(x,z,height,rad,near){
   const base=[x,hill(x,z)-.29,z];
   const color=pick([[.82,.19,.014],[.97,.37,.018],[1,.58,.065],[.70,.104,.014],[.92,.245,.015]]);
   const bend=r(-1.02,1.02);
   const stem=t=>add(base,[t*bend+.14*sin(t*7),t*height,.33*sin(t*5)]);
   for(let i=0;i<5;i++)tube(stem(i*.2),stem(i*.2+.2),rad*(1-.17*i),rad*(.83-.17*i),bark,near?9:6,1);
   for(let i=0;i<(near?9:4);i++){
     const p=stem(r(.35,.84)),a=i*2.399+z,w=r(.18,.39)*height;
     const q=add(p,[.55*w*sin(a),w*r(.45,.77),.55*w*cos(a)]);
     tube(p,q,rad*.48,rad*.21,bark,5);
     for(let j=0;j<(near?3:2);j++){
       const b=a+r(-.84,.84),tip=add(q,[.52*w*sin(b),r(.3,1.66),.54*w*cos(b)]);
       tube(q,tip,rad*.22,.027,bark,4);crown(tip,r(.93,1.68),tint(color,.7,1.16),near?4:3)
     }
   }
   crown(stem(1),2.5,color,11)
 }
 for(let side of [-1,1])for(let j=-5;j<54;j+=5){
   const z=j+r(-.58,.58);
   tree(center(z)+side*r(3.49,5.35),z,r(7.5,11.4),r(.21,.44),j<17);
   for(let k=0;k<(side<0?1:2);k++)tree(side*r(10.8,15),z+r(-2.3,2.3),r(8,16),r(.19,.44),false);
   flush()
 }
 const vao=G.createVertexArray();G.bindVertexArray(vao);
 function bind(batch){
   G.bindBuffer(G.ARRAY_BUFFER,batch.buf);
   [3,3,3,1,2].forEach((num,i)=>{G.enableVertexAttribArray(i);G.vertexAttribPointer(i,num,G.FLOAT,false,48,[0,12,24,36,40][i])});
   G.drawArrays(G.TRIANGLES,0,batch.count);
 }
 const res=1024;
 const maps=G.createTexture();textures.push(maps);
 G.activeTexture(G.TEXTURE1);G.bindTexture(G.TEXTURE_2D_ARRAY,maps);
 G.texStorage3D(G.TEXTURE_2D_ARRAY,1,G.DEPTH_COMPONENT24,res,res,3);
 for(const key of [G.TEXTURE_MIN_FILTER,G.TEXTURE_MAG_FILTER])G.texParameteri(G.TEXTURE_2D_ARRAY,key,G.LINEAR);
 for(const key of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T])G.texParameteri(G.TEXTURE_2D_ARRAY,key,G.CLAMP_TO_EDGE);
 G.texParameteri(G.TEXTURE_2D_ARRAY,G.TEXTURE_COMPARE_MODE,G.COMPARE_REF_TO_TEXTURE);
 G.texParameteri(G.TEXTURE_2D_ARRAY,G.TEXTURE_COMPARE_FUNC,G.LEQUAL);
 const fbo=G.createFramebuffer();
 G.bindFramebuffer(G.FRAMEBUFFER,fbo);G.drawBuffers([G.NONE]);G.readBuffer(G.NONE);
 G.framebufferTextureLayer(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,maps,0,0);
 if(G.checkFramebufferStatus(G.FRAMEBUFFER)!==G.FRAMEBUFFER_COMPLETE)throw Error('深度数组无法绑定');
 G.bindFramebuffer(G.FRAMEBUFFER,null);
 function link(vs,fs){
   const program=G.createProgram();
   try{
     for(const [type,source] of [[G.VERTEX_SHADER,vs],[G.FRAGMENT_SHADER,fs]]){
       let sh=G.createShader(type);G.shaderSource(sh,'#version 300 es\nprecision highp float;\nprecision highp int;\n'+source);
       G.compileShader(sh);
       if(!G.getShaderParameter(sh,G.COMPILE_STATUS)){let msg=G.getShaderInfoLog(sh);G.deleteShader(sh);throw Error(msg)}
       G.attachShader(program,sh);G.deleteShader(sh);
     }
     G.linkProgram(program);
     if(!G.getProgramParameter(program,G.LINK_STATUS))throw Error(G.getProgramInfoLog(program));
     programs.add(program);return program;
   }catch(err){G.deleteProgram(program);throw err}
 }
 const pos='layout(location=0) in vec3 p;layout(location=3) in float k;layout(location=4) in vec2 uv;out vec2 tex;flat out int id;\n';
 const depth=link(pos+'uniform mat4 light;void main(){tex=uv;id=int(k);gl_Position=light*vec4(p,1);}',
   'in vec2 tex;flat in int id;uniform sampler2D leaves;void main(){if(id==2&&texture(leaves,tex).a<.45)discard;}');
 const sky=link('out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(uv,1,1);}',
   'in vec2 uv;out vec4 color; float h(float a){return fract(sin(a)*471.32);} float m(float x){float i=floor(x);return mix(h(i),h(i+1.),smoothstep(.0,1.,fract(x)));}void main(){float t=clamp(uv.y,0.,1.);vec3 c=mix(vec3(1,.8,.56),vec3(.53,.72,.83),t); for(int j=0;j<3;j++){float i=float(j);float x=uv.x+i*5.;float edge=m(x*4.)*.25+m(x*12.)*.06+m(x*75.)*.035+m(x*180.)*.017-.088*i-.025; vec3 haze=mix(vec3(.97,.77,.52),vec3(.51,.55,.62),smoothstep(-.5,1.,uv.x));c=mix(c,mix(c,haze,.52+i*.20),1.-smoothstep(edge-.003,edge+.003,uv.y));}color=vec4(c,1);}');
 const sceneVS=pos+'layout(location=1) in vec3 n;layout(location=2) in vec3 albedo;out vec3 normal,base,world;out float dist;uniform mat4 view;void main(){tex=uv;id=int(k);normal=n;base=albedo;world=p;gl_Position=view*vec4(p,1);dist=gl_Position.w;}';
 const snippets=[
   ['接收面偏移','float bias = 0.00022 + texel * slope * 0.013;',
   '倾斜表面的相邻深度不同。按斜率调整偏移，减少石板上错误的自遮挡。','把 0.00022 换成 0.008，看柱脚的影子怎样离开底座。'],
   ['级联交接','float fade = smoothstep(split * 0.88, split, dist);',
   '接近当前层的远端时，再查下一层的阴影，混合两次可见性。','把 0.88 改到 0.999，打开级联配色，观察交界线。'],
   ['天光补光','vec3 ambient = vec3(0.37, 0.44, 0.59);',
   '树荫下仍有天空的漫反射。这里只让阴影衰减直射光，保留暗部细节。','把三个分量都改成 0.08，对比阴影里的瓦顶与石板。']
 ];
 const sources=snippets.map(s=>s[1]);
 function fragment(src){return `
in vec3 normal,base,world;
in float dist;
in vec2 tex;
flat in int id;
uniform int mode;
uniform bool fast;
uniform mat4 light[3];
uniform vec3 spans;
uniform vec3 sun,eye;
uniform vec3 cuts;
uniform highp sampler2DArrayShadow maps;
uniform sampler2D leaves;
out vec4 color;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float pcf(vec2 uv, float layer, float ref){
 float sum=0.;
 if(!fast){
   for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++)
     sum+=texture(maps,vec4(uv+vec2(i,j)/1024.,layer,ref));
 }else{
   vec2 pixel=uv*1024.-.5, a=floor(pixel)+.5,f=fract(pixel);
   vec2 low=2.-f,high=1.+f;
   vec2 offsets[4]=vec2[4](-3.+1./low,vec2(-.5),vec2(1.5),3.+f/high);
   vec2 weights[4]=vec2[4](low,vec2(2.),vec2(2.),high);
   for(int i=0;i<4;i++)for(int j=0;j<4;j++){
     vec2 q=(a+vec2(offsets[i].x,offsets[j].y))/1024.;
     sum+=weights[i].x*weights[j].y*texture(maps,vec4(q,layer,ref));
   }
 }
 return sum/49.;
}
float visibility(int level,vec3 n){
 float slope=1.-clamp(dot(n,sun),0.,1.);
 float texel=spans[level]/1024.;
 vec3 pos=world+n*(.55*texel*slope);
 vec3 q=(light[level]*vec4(pos,1)).xyz*.5+.5;
 if(any(greaterThan(abs(q-.5),vec3(.499))))return 1.;
 ${src[0]}
 return pcf(q.xy,float(level),q.z-bias);
}
void main(){
 vec3 albedo=base;
 if(id==2){
   vec4 leaf=texture(leaves,tex);if(leaf.a<.45)discard;
   albedo*=.5+.66*leaf.r;
 }
 vec3 n=normalize(normal);
 float nl=max(0.,dot(n,sun));
 if(id==2)nl=.66+.34*abs(dot(n,sun));
 int layer=dist<cuts.x?0:dist<cuts.y?1:2;
 if(mode==3)layer=2;
 float split=cuts[layer];
 ${src[1]}
 float vis=1.;
 if(mode!=1&&dist<cuts.z){
   vis=visibility(layer,n);
   if(layer<2&&fade>0.)vis=mix(vis,visibility(layer+1,n),fade);
 }
 if(id==0){
   vec2 st=world.xz+world.y*vec2(.3,.74);
   float detail=noise(st*3.)*.3+noise(st*17.)*.24+noise(st*94.)*.21;
   albedo*=.57+detail;
   float moss=smoothstep(.65,.89,noise(st*1.65)*.7+noise(st*6.)*.3);
   albedo=mix(albedo,vec3(.32,.35,.11),moss*.84);
 }
 if(id==1)albedo*=.87+.22*noise(vec2(world.x*28.+world.z*23.,world.y*.94));
 ${src[2]}
 vec3 col=albedo*(ambient*(.63+.37*max(n.y,0.))+vec3(1.44,1.06,.6)*nl*vis);
 if(id==2)col+=albedo*vec3(.41,.31,.29);
 if(id==3){
   float paper=.93+.08*noise(tex*37.);
   col=vec3(1.35,.87,.33)*paper;
 }
 float lampz=6.*floor((world.z-1.5)/6.+.5)+1.5;
 float lampx=.91*sin(lampz*.16)-.22;
 vec3 gap=vec3(abs(world.x-lampx)-2.34,world.y-1.07-lampz*.056,world.z-lampz);
 col+=vec3(.26,.12,.031)*exp(-dot(gap,gap)*2.25)*step(1.,lampz)*step(lampz,39.);
 
 if(mode==2){
   vec3 masks[3]=vec3[3](vec3(.045,.84,.92),vec3(1,.58,.095),vec3(.9,.2,.4));
   vec3 mask=mix(masks[layer],masks[min(2,layer+1)],fade);
   col=mask*(.25+.46*nl*vis+.44*dot(col,vec3(.333)));
 }
 float fog=1.-exp(-.031*max(0.,dist-2.));
 vec3 haze=mix(vec3(.60,.567,.565),vec3(1.16,.88,.58),smoothstep(-.5,.54,dot(sun,normalize(world-eye))));
 col=mix(col,haze,fog*(mode==2?.39:1.));
 col=pow(max(col,0.),vec3(.84));
 color=vec4(col,1);
}`}

  
  let program=link(sceneVS,fragment(sources));
  const edit=snippets.map(([label,source,why,attempt],i)=>({label,source,why,try:attempt,apply(s){
    const pending=sources.slice(); pending[i]=s;
    const next=link(sceneVS,fragment(pending));
    G.deleteProgram(program);programs.delete(program);program=next;sources[i]=s;
  }}));
  const sun=unit([-.87,.51,.104]);
  const lx=unit(cross(up,sun)),ly=cross(sun,lx);
  function mat(a,b,c,d) {
    return a.flatMap((v,i)=>[v,b[i],c[i],d[i]]);
  }
  function row(direction,eye,scale){
    return [...mul(direction,scale),-scale*dot(direction,eye)];
  }
  const clipped=(batch,m)=>{
    for(let j=0;j<3;j++)for(let sign of [1,-1]){
      let q=m[15]+sign*m[12+j];
      for(let i=0;i<3;i++){
        const k=m[4*i+3]+sign*m[4*i+j];q+=k*batch.m[i]+abs(k)*batch.e[i];
      }
      if(q<-.05)return true;
    }
    return false;
  }
  function draw({time=0,mode=0,fast=true}={}){
    const W=G.drawingBufferWidth,H=G.drawingBufferHeight;
    const t=sin(time*.13-.95),z=-3.5+3.7*t;
    const eye=[center(z)*.65+.37*sin(time*.33+.9),1.67+z*slope,z];
    const at=[center(z+10),2.23+(z+10)*slope,z+10];
    const f=unit(sub(at,eye)),u=unit(cross(up,f)),v=cross(f,u);
    const near=.12,far=70,fy=.568,fx=fy*W/H;
    const depthAxis=row(f,eye,(far+near)/(far-near));depthAxis[3]-=2*near*far/(far-near);
    const view=mat(row(u,eye,1/fx),row(v,eye,1/fy),depthAxis,row(f,eye,1));
    const cuts=[8.6,21,60],spans=[],matrices=[];
    G.enable(G.DEPTH_TEST);G.depthFunc(G.LESS);G.depthMask(true);
    G.disable(G.BLEND);G.disable(G.CULL_FACE);G.disable(G.SCISSOR_TEST);
    G.bindVertexArray(vao);
    G.activeTexture(G.TEXTURE0);G.bindTexture(G.TEXTURE_2D,leafTexture);
    G.activeTexture(G.TEXTURE1);G.bindTexture(G.TEXTURE_2D_ARRAY,null);
    G.bindFramebuffer(G.FRAMEBUFFER,fbo);G.viewport(0,0,res,res);
    G.useProgram(depth);
    G.clearDepth(1);
    for(let layer=0;layer<3;layer++){
      const start=layer?cuts[layer-1]*.84:near,end=cuts[layer];
      const points=[];
      for(let dist of [start,end])for(let a of [-1,1])for(let b of [-1,1]){
        points.push(add(eye,mul(add(add(f,mul(u,a*fx)),mul(v,b*fy)),dist)));
      }
      const bounds=dir=>{const p=points.map(q=>dot(q,dir));return [min(...p),max(...p)]};
      const [x0,x1]=bounds(lx),[y0,y1]=bounds(ly);
      const span=Math.ceil(max(x1-x0,y1-y0)*1.16);
      spans.push(span);
      const step=span/16;
      const X=Math.round(.5*(x0+x1)/step)*step;
      const Y=Math.round(.5*(y0+y1)/step)*step;
      const m=mat([...mul(lx,2/span),-X*2/span],[...mul(ly,2/span),-Y*2/span],
        [...mul(sun,-1/72),0],[0,0,0,1]);
      matrices.push(...m);
      if(mode===1||(mode===3&&layer!==2))continue;
      
      G.framebufferTextureLayer(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,maps,0,layer);
      G.clear(G.DEPTH_BUFFER_BIT);
      G.uniformMatrix4fv(G.getUniformLocation(depth,'light'),false,m);
      for(const b of batches)if(!clipped(b,m))bind(b);
    }
    G.bindFramebuffer(G.FRAMEBUFFER,null);G.viewport(0,0,W,H);
    G.clear(G.DEPTH_BUFFER_BIT);G.disable(G.DEPTH_TEST);G.useProgram(sky);G.drawArrays(G.TRIANGLES,0,3);
    G.enable(G.DEPTH_TEST);
    G.depthFunc(G.LEQUAL);
    if(fast) {
      G.colorMask(false,false,false,false);
      G.useProgram(depth);G.uniformMatrix4fv(G.getUniformLocation(depth,'light'),false,view);
      for(const b of batches)if(!clipped(b,view))bind(b);
      G.colorMask(true,true,true,true);G.depthFunc(G.EQUAL);
    }
    G.useProgram(program);
    const loc=name=>G.getUniformLocation(program,name);
    G.bindTexture(G.TEXTURE_2D_ARRAY,maps);G.uniform1i(loc('maps'),1);
    G.uniformMatrix4fv(loc('view'),false,view);G.uniformMatrix4fv(loc('light[0]'),false,matrices);
    G.uniform3fv(loc('spans'),spans);G.uniform3fv(loc('sun'),sun);G.uniform3fv(loc('eye'),eye);
    G.uniform3fv(loc('cuts'),cuts);G.uniform1i(loc('mode'),mode);G.uniform1i(loc('fast'),fast?1:0);
    for(const b of batches)if(!clipped(b,view))bind(b);
    G.depthFunc(G.LESS);G.bindVertexArray(null);
  }
  function dispose(){
    for(const p of programs)G.deleteProgram(p);
    for(const buf of buffers)G.deleteBuffer(buf);
    for(const tex of textures)G.deleteTexture(tex);
    G.deleteVertexArray(vao);G.deleteFramebuffer(fbo);
  }
  return {draw,edit,dispose};
};



