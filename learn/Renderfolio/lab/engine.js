function createEngine(canvas, mesh) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl) throw Error('当前浏览器没有启用 WebGL 2');
  const hdr=!!gl.getExtension('EXT_color_buffer_float');
  const S=2048, W=canvas.width, H=canvas.height;
  const DEG=Math.PI/180, unit=a=>a.map(v=>v/Math.hypot(...a));
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  function mul(a,b){
    return b.map((_,i)=>[0,1,2,3].reduce((s,j)=>s+a[j*4+i%4]*b[i-i%4+j],0));
  }
  function look(eye,target){
    const z=unit(eye.map((v,i)=>v-target[i])), x=unit(cross([0,1,0],z)),y=cross(z,x);
    return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  }
  function projection(fov){
    const f=1/Math.tan(fov*DEG/2), n=.15, b=130;
    return [f*H/W,0,0,0, 0,f,0,0, 0,0,(b+n)/(n-b),-1, 0,0,2*b*n/(n-b),0];
  }
  const sun=unit([-5,8,4]), center=[0,2.63,0];
  const light=mul([1/9,0,0,0, 0,1/9,0,0, 0,0,-2/54.9,0, 0,0,-55.1/54.9,1],
    look(center.map((x,i)=>x+sun[i]*20),center));

  const head='#version 300 es\nprecision highp float;\nprecision highp int;\n';
  function link(vs,fs){
    const program=gl.createProgram();
    try{
      for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const shader=gl.createShader(type);
        gl.shaderSource(shader, head+src); gl.compileShader(shader);
        gl.attachShader(program,shader); gl.deleteShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      return program;
    } catch(e){gl.deleteProgram(program);throw e}
  }
  const quad=`
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(uv*2.-1.,0,1);
    }`;
  // 两个视角公用这段动画，避免叶片转了，地上的影子还停在原处。
  const move=`
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 albedo;
    layout(location=3) in float kind;
    uniform float seconds;
    uniform mat4 light, camera;
    mat2 spin(){
      float a=.45-seconds*.52;
      return mat2(cos(a),sin(a),-sin(a),cos(a));
    }
    vec3 animated(){
      vec3 p=pos;
      if(kind==1.)p.xy=spin()*(p.xy-vec2(0.,4.6))+vec2(0.,4.6);
      return p;
    }`;
  const shadow=link(move+'void main(){gl_Position=light*vec4(animated(),1.);}','void main(){}');
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const count=mesh.byteLength/40;
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
  for(let k=0;k<4;k++){
    gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,k===3?1:3,gl.FLOAT,false,40,k*12);
  }
  gl.bindVertexArray(null);
  // 每个阶段明确声明自己的输出，避免在同一次绘制里既写入又采样。
  function raster(w,h,formats,depth=false) {
    const f=gl.createFramebuffer(), colors=[];
    gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    function attach(format,slot){
      const tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex); gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,tex,0);
      return tex;
    }
    formats.forEach((format,i)=>colors.push(attach(format,gl.COLOR_ATTACHMENT0+i)));
    const z=depth?attach(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT):null;
    gl.drawBuffers(colors.length?colors.map((_,i)=>gl.COLOR_ATTACHMENT0+i):[gl.NONE]);
    if(!colors.length)gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('创建渲染目标失败');
    return {w,h,f,colors,z};
  }
  const sunMap=raster(S,S,[],true);
  const gb=raster(W,H,[gl.RGBA8,hdr?gl.RGBA16F:gl.RGBA8,gl.RGBA8],true);
  const fullAO=raster(W,H,[gl.R8]),halfAO=raster(W>>1,H>>1,[gl.R8]),smoothAO=raster(W,H,[gl.R8]);
  const lit=raster(W,H,[hdr?gl.RGBA16F:gl.RGBA8]);
  const meshVS=move+`
    out vec3 vNormal, vColor;
    flat out float flag;
    void main(){
      vNormal=normal;
      if(kind==1.)vNormal.xy=spin()*vNormal.xy;
      flag=kind;vColor=albedo;
      gl_Position=camera*vec4(animated(),1.);
    }`;
  const post=link(quad,postFS);
  const programs={};
  const sources={geometry:[meshVS,geometryFS],obscure:[quad,gbRead+aoFS],
                 filter:[quad,gbRead+filterFS],resolve:[quad,gbRead+lightingFS]};
  const editing={8:'geometry',9:'resolve',10:'resolve',11:'obscure',12:'filter',13:'filter'};
  const saved=Object.fromEntries(Object.keys(edits).map(k=>[k,edits[k][0]]));
  function apply(n,code){
    const id=editing[n], [vs,fs]=sources[id];
    const next=link(vs,fs.replace(/EDIT(\d+)/g,(_,k)=>n==k?code:saved[k]));
    if(programs[id])gl.deleteProgram(programs[id]);
    programs[id]=next;saved[n]=code;
  }
  for(const k of [8,9,11,12])apply(k,saved[k]);
  const cache=new WeakMap();
  let mapTime=NaN;
  function draw({stage=12,time=0,yaw=28,pitch=12,fov=37,distance=17.8,aim=2.63,x=0,z=0,
                 zoom=1,split=.5,view=0,day=.12,power=1,ao=1,radius=.68,metal=-1,rough=-1,
                 exposure=1,full=false,weight=1,material=1,diagnostic=2}={}){
    const a=yaw*DEG,b=pitch*DEG, target=[x,aim,z];
    const eye=[x+Math.sin(a)*Math.cos(b)*distance,aim+Math.sin(b)*distance,z+Math.cos(a)*Math.cos(b)*distance];
    const viewMat=look(eye,target), camera=mul(projection(fov),viewMat);
    function use(program,dst,textures={}){
      gl.bindFramebuffer(gl.FRAMEBUFFER,dst?.f||null);gl.viewport(0,0,dst?.w||W,dst?.h||H);
      gl.useProgram(program);
      if(!cache.has(program))cache.set(program,new Map());
      const all=cache.get(program);
      const at=k=>{if(!all.has(k))all.set(k,gl.getUniformLocation(program,k));return all.get(k)};
      for(const [k,v] of Object.entries({stage,view,diagnostic}))gl.uniform1i(at(k),v);
      for(const [k,v] of Object.entries({seconds:time,zoom,split:.5+(split-.5)/zoom,day,power,ao,radius,metal,rough,
         exposure,weight,material,rangeScale:hdr?1:12,lens:1/Math.tan(fov*DEG/2),orbit:distance}))gl.uniform1f(at(k),v);
      gl.uniform3fv(at('eye'),eye);gl.uniform3fv(at('toSun'),sun);
      gl.uniform2f(at('resolution'),W,H);
      gl.uniformMatrix4fv(at('light'),false,light);gl.uniformMatrix4fv(at('camera'),false,camera);
      gl.uniformMatrix4fv(at('viewMatrix'),false,viewMat);
      let i=0;
      for(const [name,t] of Object.entries(textures)){
        gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(at(name),i++);
      }
    }
    function screen(program,dst,textures){use(program,dst,textures);gl.drawArrays(gl.TRIANGLES,0,3)}
    gl.enable(gl.DEPTH_TEST);gl.bindVertexArray(vao);
    if(stage>8&&mapTime!==time){
      use(shadow,sunMap);gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,count);mapTime=time;
    }
    use(programs.geometry,gb);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,count);
    gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
    const read={depthMap:gb.z,normalMap:gb.colors[1]};
    const raw=stage===12&&!full?halfAO:fullAO;
    if(stage>=11){
      screen(programs.obscure,raw,read);
      if(stage===12){
        screen(programs.filter,smoothAO,{...read,rawMap:raw.colors[0]});
        if(!full&&[7,8,9].includes(view))screen(programs.obscure,fullAO,read);
      }
    }
    screen(programs.resolve,lit,{...read,albedoMap:gb.colors[0],paramsMap:gb.colors[2],
      shadowMap:sunMap.z,rawMap:raw.colors[0],smoothMap:smoothAO.colors[0],baselineMap:fullAO.colors[0]});
    screen(post,null,{source:lit.colors[0]});
  }
  return {draw,apply,hdr,count,gl};
}

