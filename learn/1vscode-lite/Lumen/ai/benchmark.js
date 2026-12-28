// 两条路径共享输入纹理。计时只包住一次 run，不包含编译、图片读回或编码。
window.measureAI=async function measureAI(canvas,engine,progress=()=>{}){
  const g=canvas.getContext('webgl2');
  const timer=g.getExtension('EXT_disjoint_timer_query_webgl2');
  const debug=g.getExtension('WEBGL_debug_renderer_info');
  if(!timer)throw Error('浏览器未开放 WebGL 2 时间查询，已跳过计时。');
  const gpu=g.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:g.RENDERER);
  const warmup=10, rounds=40, copies=1;
  const samples=[[],[]], sleep=ms=>new Promise(done=>setTimeout(done,ms));
  const all={gpu,width:canvas.width,height:canvas.height,clock:'EXT_disjoint_timer_query_webgl2',bench:{warmup,rounds,copies,disjoint:false}};
  for(let i=0;i<warmup;i++){engine.run(0);engine.run(1)}
  g.finish();g.getParameter(timer.GPU_DISJOINT_EXT);
  // 分组取回，不让驱动同时挂起过多 GPU 查询。
  for(let chunk=0;chunk<rounds;chunk+=8){
    const qs=[];
    try{
      for(let j=chunk;j<Math.min(chunk+8,rounds);j++)for(const mode of (j%2?[1,0]:[0,1])){
        const q=g.createQuery();qs.push({q,mode});
        g.beginQuery(timer.TIME_ELAPSED_EXT,q);
        for(let i=0;i<copies;i++)engine.run(mode);
        g.endQuery(timer.TIME_ELAPSED_EXT);
      }
      g.flush();
      const deadline=performance.now()+10000;
      while(!g.getQueryParameter(qs.at(-1).q,g.QUERY_RESULT_AVAILABLE)){
        if(g.isContextLost()||performance.now()>deadline)throw Error('GPU 计时未完成。');
        await sleep(8);
      }
      if(g.getParameter(timer.GPU_DISJOINT_EXT))throw Error('图形时钟已中断，本次记录作废。');
      for(const {q,mode} of qs){
        if(!g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE))throw Error('计时结果不完整。');
        const dt=g.getQueryParameter(q,g.QUERY_RESULT)*1e-6/copies;
        if(!Number.isFinite(dt)||dt<=0)throw Error('GPU 时间查询异常。');
        samples[mode].push(dt);
      }
      if(g.getError()!==g.NO_ERROR)throw Error('GPU 运行出现错误。');
      progress(samples[0].length,rounds);
    }finally{for(const {q} of qs)g.deleteQuery(q)}
  }
  for(const [index,name] of ['baseline','model'].entries()){
    const s=samples[index].slice().sort((x,y)=>x-y);
    if(s.length!==rounds)throw Error('计时轮数不符。');
    all.bench[name]={median_ms:(s[19]+s[20])/2,p95_ms:s[37],samples_ms:samples[index]};
  }
  return all;
}
