// 两条路径使用相同的相机、几何、灯光和输出尺寸。只切换候选灯表。
window.marketBench = (() => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  function stats(values) {
    const a = [...values].sort((x,y)=>x-y);
    const n = a.length;
    return { median:(a[(n-1)>>1]+a[n>>1])/2, p95:a[Math.ceil(n*.95)-1], samples:values };
  }
  function images(gl,engine,settings) {
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    function read(fast) {
      const info=engine.draw({...settings,fast,mode:0});
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('显卡没有完成整张图的读回。');
      return {pixels,info};
    }
    const all=read(false), tile=read(true);
    let changed=0,max=0,sum=0,magnitude=0;
    for(let p=0;p<all.pixels.length;p+=4) {
      let error=0;
      for(let c=p;c<p+3;c++) {
        const d=Math.abs(all.pixels[c]-tile.pixels[c]);
        sum+=d;magnitude+=all.pixels[c];error=Math.max(error,d);
      }
      if(error>0)changed++;
      max=Math.max(error,max);
    }
    if(!magnitude)throw Error('读回的原图为空，请重新加载页面。');
    const {cpuMs,...candidates}=tile.info;
    return {candidates,error:{pixels:w*h,changed,max,mean:sum/(3*w*h)}};
  }
  async function measure(gl,engine,settings,{rounds=24,warmup=6,onProgress=()=>{},abort=()=>false}={}) {
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(dbg?dbg.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    function check() {
      if(abort())throw Error('已停止本次测量。');
      if(gl.isContextLost()||gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)
        throw Error('测量时画布状态改变。请保持尺寸不变再试。');
    }
    const metrics=images(gl,engine,settings);
    const tiny=new Uint8Array(4), flushPixel=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,tiny);
    const paths=[[],[]],host=[[],[]],lists=[];
    const draw=method=>engine.draw({...settings,fast:!!method,mode:0});
    for(let i=0;i<warmup;i++){draw(0);draw(1)}
    flushPixel();
    if(engine.timeLists){
      engine.timeLists(3);
      const repeats=settings.count>256?12:32;
      for(let i=0;i<7;i++)lists.push(engine.timeLists(repeats));
      metrics.listBuild={...stats(lists),repeats};
    }
    if(timer)gl.getParameter(timer.GPU_DISJOINT_EXT);
    // 没有查询扩展时，两个版本都强制读回一像素，单列为往返时间。
    for(let start=0;start<rounds;start+=3) {
      check();
      const queries=[];
      try{
        for(let i=start;i<Math.min(rounds,start+3);i++){
          for(const method of i%2?[1,0]:[0,1]){
            const q=timer?gl.createQuery():null;
            if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
            const t=performance.now();
            const data=draw(method);
            if(q)gl.endQuery(timer.TIME_ELAPSED_EXT);
            else flushPixel();
            const elapsed=performance.now()-t;
            host[method].push(elapsed);
            if(q)queries.push({q,method});
            else paths[method].push(elapsed);
            if(method&&!engine.timeLists)lists.push(data.cpuMs);
          }
        }
        if(timer){
          gl.flush();
          const end=performance.now()+30000;
          while(!gl.getQueryParameter(queries.at(-1).q,gl.QUERY_RESULT_AVAILABLE)){
            check();if(performance.now()>end)throw Error('GPU 计时超时，请降低灯数后重测。');
            await wait(8);
          }
          if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('GPU 时钟中断。本轮数据已舍弃，请重测。');
          for(const {q,method} of queries){
            const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
            if(!(ms>0 && Number.isFinite(ms)))throw Error('GPU 未返回有效耗时。');
            paths[method].push(ms);
          }
        }
        if(gl.getError()!==gl.NO_ERROR)throw Error('绘制时显卡报错，本轮不记入成绩。');
        onProgress(paths[0].length,rounds);
      }finally{queries.forEach(({q})=>gl.deleteQuery(q))}
      await wait(8);
    }
    check();
    if(paths.some(x=>x.length!==rounds))throw Error('记录不完整。');
    if(!metrics.listBuild)metrics.listBuild={...stats(lists),repeats:1};
    return {settings,width,height,gpu,clock:timer?'GPU timer':'draw + 1px readback',
      rounds,warmup,...metrics,all:stats(paths[0]),tiled:stats(paths[1]),
      submissionOrReadback:host.map(stats)};
  }
  return {images,measure};
})();
