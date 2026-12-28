// 18 个输入特征 → 24 个 ReLU → RGB 残差。A、b 已在训练脚本中吸收标准化项。
window.createAI=function createAI(canvas,inputImageData,weights){
  const w=inputImageData.width,h=inputImageData.height;
  canvas.width=w;canvas.height=h;
  const g=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true,antialias:false,depth:false});
  if(!g||!g.getExtension('EXT_color_buffer_float'))throw Error('浏览器需要 WebGL 2 和浮点颜色缓冲区');
  const {A,b,B,c}=weights;
  if(A.length!==24||b.length!==24||B.length!==24||c.length!==3||
    A.some(row=>row.length!==18)||B.some(row=>row.length!==3))throw Error('网络参数维度不符');
  const number=x=>{if(!Number.isFinite(x))throw Error('网络参数含无效数值');return x.toExponential(11)};
  const rgb=v=>'vec3('+v.map(number).join(',')+')';
  const stages=[],textures=[],fbo=[];
  const vao=g.createVertexArray();
  const vs=`#version 300 es
    void main(){
      vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(v*2.-1.,0.,1.);
    }`;
  const pre=`#version 300 es
    precision highp float;
    precision highp int;
    precision highp sampler2D;
    uniform sampler2D src,s1,s2,s3;
    uniform float strength;
    layout(location=0)out vec4 out0;
    vec3 tap(sampler2D img,ivec2 p){
      return texelFetch(img,clamp(p,ivec2(0),textureSize(img,0)-1),0).rgb;
    }
    vec3 row3(sampler2D img,ivec2 p,int stepX,bool squared){
      vec3 a=tap(img,p-ivec2(stepX,0)),v=tap(img,p),d=tap(img,p+ivec2(stepX,0));
      if(squared){a*=a;v*=v;d*=d;}
      return (a+2.*v+d)*.25;
    }
    vec3 blur(sampler2D img,ivec2 p,int stride,bool squared){
      ivec2 dy=ivec2(0,stride);
      return .25*(row3(img,p-dy,stride,squared)+2.*row3(img,p,stride,squared)+row3(img,p+dy,stride,squared));
    }
    ivec2 imageCoord(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      return ivec2(p.x,textureSize(src,0).y-1-p.y);
    }
    vec4 encode(vec3 v){return vec4(floor(clamp(v,0.,1.)*255.+.5)/255.,1.);}
  `;
  function compile(fragment){
    const program=g.createProgram();
    try{
      for(const [kind,code] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,pre+fragment]]){
        let sh=g.createShader(kind);
        g.shaderSource(sh,code);g.compileShader(sh);g.attachShader(program,sh);g.deleteShader(sh);
        if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));
      }
      g.linkProgram(program);
      if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
      stages.push(program);g.useProgram(program);
      ['src','s1','s2','s3'].forEach((n,k)=>g.uniform1i(g.getUniformLocation(program,n),k));
      return program;
    }catch(e){g.deleteProgram(program);throw e;}
  }
  function tex(bytes){
    const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);textures.push(t);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
    g.texImage2D(g.TEXTURE_2D,0,bytes?g.RGBA8:g.RGBA32F,w,h,0,g.RGBA,bytes?g.UNSIGNED_BYTE:g.FLOAT,bytes||null);
    return t;
  }
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
  const input=tex(inputImageData.data),small=tex(),small2=tex(),mid=tex(),dev=tex();
  function target(...images){
    const f=g.createFramebuffer();fbo.push(f);g.bindFramebuffer(g.FRAMEBUFFER,f);
    const slots=images.map((t,i)=>{const id=g.COLOR_ATTACHMENT0+i;
      g.framebufferTexture2D(g.FRAMEBUFFER,id,g.TEXTURE_2D,t,0);return id;});
    g.drawBuffers(slots);
    if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('浮点附件写入不可用');
    return f;
  }
  const base=target(small),pass1=target(small,small2),pass2=target(mid,dev);
  const standard=compile('void main(){out0=vec4(blur(src,ivec2(gl_FragCoord.xy),1,false),1.);}');
  const finish=compile('void main(){out0=encode(blur(src,imageCoord(),1,false));}');
  const first=compile(`layout(location=1)out vec4 out1;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      out0=vec4(blur(src,p,1,false),1.);
      out1=vec4(blur(src,p,1,true),1.);
    }`);
  const second=compile(`layout(location=1)out vec4 out1;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      vec3 mean=blur(src,p,1,false);
      vec3 variance=blur(s1,p,1,false)-mean*mean;
      out0=vec4(mean,1.);
      out1=vec4(sqrt(max(variance,vec3(0.))),1.);
    }`);
  // 每个神经元做 6 个 vec3 点积。固定权重只编译一次，拖动滑块只改 strength。
  const neurons=A.map((row,i)=>{
    const dots=Array.from({length:6},(_,j)=>'dot(f'+j+','+rgb(row.slice(j*3,j*3+3))+')').join('+');
    return 'delta+='+rgb(B[i])+'*max(0.,'+dots+'+('+number(b[i])+'));';
  }).join('\n');
  const net=compile(`
    void direction(ivec2 p,ivec2 d,inout vec3 numer,inout float denom){
      vec3 mean=vec3(0.),power=vec3(0.);
      for(int i=-2;i<=2;i++){
        vec3 v=tap(src,p+i*d);mean+=v;power+=v*v;
      }
      mean*=.2;power*=.2;
      float k=1./(.006+max(0.,dot(power-mean*mean,vec3(1.))));
      numer+=mean*k*k;
      denom+=k*k;
    }
    void main(){
      ivec2 p=imageCoord();
      vec3 acc=vec3(0.);float den=0.;
      direction(p,ivec2(1,0),acc,den);
      direction(p,ivec2(0,1),acc,den);
      direction(p,ivec2(1,1),acc,den);
      direction(p,ivec2(-1,1),acc,den);
      vec3 f0=tap(src,p),f1=tap(s1,p),f2=tap(s2,p);
      vec3 f3=blur(s2,p,2,false),f4=tap(s3,p),f5=acc/den;
      vec3 delta=vec3(0.);
      ${neurons}
      out0=encode(f2+strength*(delta+${rgb(c)}));
    }`);
  const u=g.getUniformLocation(net,'strength');
  function draw(p,dest,...inputs){
    g.useProgram(p);g.bindFramebuffer(g.FRAMEBUFFER,dest);
    inputs.forEach((t,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);});
    g.drawArrays(g.TRIANGLES,0,3);
  }
  function run(strength=1){
    g.bindVertexArray(vao);g.viewport(0,0,w,h);
    g.disable(g.BLEND);g.disable(g.DEPTH_TEST);g.disable(g.DITHER);g.disable(g.SCISSOR_TEST);
    if(strength===0){
      draw(standard,base,input);draw(finish,null,small);
    }else{
      draw(first,pass1,input);draw(second,pass2,small,small2);
      g.useProgram(net);g.uniform1f(u,strength);
      draw(net,null,input,small,mid,dev);
    }
    return canvas;
  }
  function dispose(){
    textures.forEach(t=>g.deleteTexture(t));fbo.forEach(f=>g.deleteFramebuffer(f));
    stages.forEach(p=>g.deleteProgram(p));g.deleteVertexArray(vao);
  }
  return {run,dispose};
};
