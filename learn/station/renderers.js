'use strict';
// 三个独立的像素程序。u 和 v 在 [0,1] 内，原点在左上角。
// 只有检查指定像素时才会传入 log。最终的 RGB 数值在 0～255 之间。
function rasterizer({a: far, b: plane, step, fault}) {
  // 1. 两个三角形已经投影到屏幕。用有向子面积除以总面积。
  function bary(A, B, C) {
    const edge = (p, q, x, y) =>
      (q[0]-p[0])*(y-p[1]) - (q[1]-p[1])*(x-p[0]);
    const area = edge(A, B, C[0], C[1]);
    return (x, y) => {
      const r = edge(B, C, x, y) / area;
      const s = edge(C, A, x, y) / area;
      return [r, s, 1-r-s];
    };
  }
  const cloth = bary([.09,.83], [.38,.09], [.94,.66]);
  const card = bary([.21,.23], [.81,.15], [.63,.91]);
  return (x, y, log) => {
    const [r, s, t] = cloth(x,y);
    const inside = Math.min(r,s,t) >= 0;
    const other = Math.min(...card(x,y)) >= 0;
    if (log) {
      log['棋盘重心 λ'] = [r,s,t];
      log['覆盖'] = inside ? (other ? '两层' : '棋盘') : (other ? '色片' : '背景');
    }
    if (step === 0 && (inside || other))
      return inside ? (other ? [255,225,170] : [103,202,185]) : [247,119,81];

    // 2. 正向相机距离等于裁剪空间 w。其倒数在屏幕上可以线性插值。
    const invW = r/1 + s/2 + t/far;
    const z = inside ? 1/invW : Infinity;
    const front = other && plane < z;
    if (log) {
      log['棋盘距离'] = inside ? z : '—';
      log['可见层'] = front ? '色片' : inside ? '棋盘' : '背景';
    }
    if (!inside && !other) {
      const grid = x*20%1 < .025 || y*12%1 < .025 ? 8 : 0;
      return [15+grid,32+12*y+grid,43+15*y+grid];
    }
    if (step === 1) {
      const gray = 255 / (front ? plane : z);
      return [gray,gray,gray];
    }
    if (front) return [250-38*y, 101+85*x, 65+40*y];

    // 3. 三个顶点 UV 分别为 (0,0)、(0.5,1)、(1,0)。
    const u = fault ? s*.5+t : (.5*s/2 + t/far) / invW;
    const v = fault ? s : (s/2) / invW;
    const dark = (Math.floor(u*12) + Math.floor(v*9)) % 2;
    if (log) log['插值 UV'] = [u,v];
    return dark ? [37,130+50*v,137] : [181+60*u,230,201];
  };
}

function sphereScene({a: lightX, b: power, step, fault}) {
  // 1. 单位射线与球求交。把二次方程系数中的 2 提出来。
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const unit = a => { const n=Math.sqrt(dot(a,a)); return a.map(v=>v/n); };
  const move = (p,d,t) => p.map((v,i)=>v+d[i]*t);
  const eye = [0,1.43,4.6], light = [lightX,4,2.5];
  const balls = [
    {c:[-.63,.98,0], r:.98, color:[.9,.22,.08]},
    {c:[.82,.56,.52], r:.56, color:[.05,.56,.55]}
  ];
  function hit(origin, d, ball) {
    const oc = sub(origin, ball.c), h = dot(oc,d);
    const delta = h*h-dot(oc,oc)+ball.r*ball.r;
    if (delta < 0) return Infinity;
    const near = -h-Math.sqrt(delta), far = -h+Math.sqrt(delta);
    return near > .0001 ? near : far > .0001 ? far : Infinity;
  }
  return (u,v,log) => {
    const d = unit([(u-.5)*5/3, .5-v-.15, -1]);
    let t = d[1] < 0 ? -eye[1]/d[1] : Infinity;
    let obj = null;
    for (const ball of balls) {
      const next = hit(eye,d,ball);
      if (next < t) { t = next; obj = ball; }
    }
    if (log) {
      log['命中物'] = !isFinite(t) ? '天空' : obj ? (obj===balls[0]?'橘球':'青球') : '地面';
      log['射线距离 t'] = isFinite(t) ? t : '—';
    }
    if (!isFinite(t)) return [33+65*v,57+85*v,77+80*v];
    if (step === 0) return [140,240,220].map(c=>c*3/t);

    // 2. 求命中点与单位外法线。将有符号的方向映射为可见颜色。
    const p = move(eye,d,t);
    const n = obj ? unit(sub(p,obj.c)) : [0,1,0];
    if (log) log['法线 N'] = n;
    if (step === 1) return n.map(x=>(x+1)*127.5);

    // 3. 偏移起点防止自相交。只有遮挡物在线段内才算阴影。
    const start = move(p,n,.0005);
    const toLight = sub(light,start), L = unit(toLight);
    const dist2 = dot(toLight,toLight);
    const blocked = balls.some(ball=>hit(start,L,ball)<Math.sqrt(dist2));
    const cosine = Math.max(0,dot(n,L));
    const direct = blocked && !fault ? 0 : power*cosine/(Math.PI*dist2);
    if (log) {
      log['余弦 / 遮挡'] = [cosine, Number(blocked)];
      log['直接光系数'] = direct;
    }
    const tile = (Math.floor(p[0])+Math.floor(p[2])) & 1;
    const albedo = obj ? obj.color : tile ? [.32,.41,.46] : [.49,.59,.61];
    // 简化环境补光，最后做 sRGB 编码。远处地板渐隐。
    const fog = Math.min(1,Math.max(0,(t-7)/24));
    return albedo.map((base,i)=>{
      const c = Math.min(1,base*(direct+.067));
      const srgb = c<=.0031308 ? 12.92*c : 1.055*c**(1/2.4)-.055;
      return 255*srgb*(1-fog)+[56,87,105][i]*fog;
    });
  };
}

function burnMaterial({a: threshold, b: width, step, fault}) {
  // 1. 给整数格点确定性赋值，用三次曲线平滑插值。
  const mix = (x,y,t) => x+(y-x)*t;
  const smooth = t => t*t*(3-2*t);
  function hash(x,y) {
    const h = Math.sin(127.1*x+311.7*y)*43758.5453;
    return h-Math.floor(h);
  }
  function noise(x,y) {
    const i = Math.floor(x), j = Math.floor(y);
    const tx = smooth(x-i), ty = smooth(y-j);
    return mix(mix(hash(i,j),hash(i+1,j),tx),
               mix(hash(i,j+1),hash(i+1,j+1),tx),ty);
  }
  return (u,v,log) => {
    const x = (u-.5)*5/3, y = v-.5;
    const n = .56*noise(7*u,4.2*v)+.29*noise(14*u,8.4*v)+.15*noise(42*u,25.2*v);
    const field = .55*n+.45*(.5-x);
    if (log) { log['噪声 n'] = n; log['溶解场 f'] = field; }
    if (step === 0) return [255*n,255*n,255*n];

    // 2. 用极坐标画一枚带花瓣轮廓的徽章。正值表示保留。
    const r = Math.hypot(x,y), angle = Math.atan2(y,x);
    const wave = Math.cos(12*angle);
    const rim = .406+.028*wave;
    const delta = field-threshold;
    const keep = r<=rim && delta>=0;
    if (log) {
      log['f − 阈值'] = delta;
      log['状态'] = r>rim ? '轮廓外' : keep ? '保留' : '已裁掉';
    }
    if (step === 1) return keep ? [215,246,230] : [14,31,42];
    if (!keep) return [13+8*v,27+16*v,39+22*v];

    // 3. 只在保留区的内侧做发光带。故障模式把烧边算到裁掉的一侧。
    const distance = fault ? -delta : delta;
    const heat = distance<0 ? 0 : 1-smooth(Math.min(1,distance/width));
    if (log) log['烧边强度'] = heat;
    const gold = rim-r<.013 || Math.abs(r-.314)<.006 ||
      Math.abs(r-.136-.08*Math.cos(6*angle))<.011 || r<.036;
    const base = gold ? [248,191,105] : [20+17*wave,91+80*n,101+58*n];
    const hot = [255,80+159*heat,24+117*heat];
    return base.map((c,i)=>mix(c,hot[i],Math.min(1,heat*1.8)));
  };
}

// 以像素中心为采样点，按 RGBA 顺序写入浏览器的图像缓冲。
function drawFrame(canvas,pixel) {
  const ctx=canvas.getContext('2d'), {width:w,height:h}=canvas;
  const image=ctx.createImageData(w,h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const rgb=pixel((x+.5)/w,(y+.5)/h);
    const i=4*(y*w+x);
    image.data[i]=rgb[0]; image.data[i+1]=rgb[1];
    image.data[i+2]=rgb[2]; image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  return image;
}
