'use strict';
function lab(main,key,item){
 const id=item.id, el=i=>document.getElementById(i), val=i=>+el(i).value, on=i=>el(i).checked;
 const box=(title,fields,run,src,kind='手算示例')=>{
  main.innerHTML='<div class="lab"><h3>'+title+'</h3>'+fields+'<div id="result" aria-live="polite"></div></div><p class="caption">'+kind+(src?'　<a class="inline" href="../'+src+'" target="_blank" rel="noopener">查看原始记录 ↗</a>':'')+'</p>';
  function refresh(){
   main.querySelectorAll('input[type=range]').forEach(e=>el(e.id+'Out').textContent=e.value);
   el('result').innerHTML=run();
  }
  main.querySelector('.lab').addEventListener('input',refresh);refresh();
 };
 const slider=(id,n,a,b,v,s=1)=>'<label>'+n+' <input type="range" id="'+id+'" min="'+a+'" max="'+b+'" step="'+s+'" value="'+v+'"><output id="'+id+'Out"></output></label>';
 const toggle=(id,n,c=false)=>'<label><input type="checkbox" id="'+id+'" '+(c?'checked':'')+'>'+n+'</label>';
 const pick=(id,n,opts)=>'<label>'+n+'<select id="'+id+'">'+opts.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select></label>';
 const big=s=>'<div class="total">'+s+'</div>';
 const bar=(label,n,top,unit=' ms',d=3)=>'<div class="barrow"><span>'+label+'</span><div><i style="width:'+100*n/top+'%"></i></div><b>'+n.toFixed(d)+unit+'</b></div>';
 const pair=(labels,ab,unit=' ms',d=3)=>ab.map((x,i)=>bar(labels[i],x,Math.max(...ab),unit,d)).join('');
 const gain=([a,b])=>((1-b/a)*100).toFixed(2)+'%';
 const dir='FirstLight-V/measurements/',gdir='FirstLight-III/measurements/';
 if(key==='wind'){
  if(['frame-flow','graph-cull'].includes(id))return box('换一个输出，哪些步骤还要跑？',pick('target','想看的画面',['完整画面','只看法线']),()=>{
   const k=val('target')?'normal':'graph',a=records.graphs[k];
   return big(a.length+' 个 Pass')+a.join(' → ')+'<p>'+(val('target')?'只需几何信息。查看器直接读 surface 和 depth，阴影和光照都可以跳过。':'第三阶段的渲染图到 Post 结束。第五阶段在这一帧之后又做了时序重建。')+' <a class="inline" target="_blank" rel="noopener" href="../'+gdir+k+'.json">依赖记录 ↗</a></p>';
  },null,'取自 FirstLight 第三阶段实际执行的渲染图。');
  if(id==='oct-normal')return box('负 Z 极点折到哪里？',toggle('bad','把 sideOf 换成 sign')+toggle('plus','输入改为正 Z'),()=>{
   const z=on('plus')?1:-1,r=z<0&&!on('bad')?1:.5;
   return big('RG = ('+r+', '+r+')')+'解码方向为 '+(r===1?'负 Z':'正 Z')+'。'+(z<0&&r===.5?'sign(0) 等于 0，南北两极编码到了同一点。':'把两个正负方向都试一遍，留意折叠处如何处理零。');
  },null,'按着色器公式计算，省略 UNORM8 的量化误差。');
  if(id==='gbuffer-test')return box('通道省了一半，时间呢？',pick('stage','计时范围',['整帧','几何','光照']),()=>{
   const ab=records.gbuf[['frame','Geometry','Lighting'][val('stage')]];
   return pair(['旧布局','压缩后'],ab)+big('耗时降低 '+gain(ab))+'2K 单套颜色附件从 56.25 MiB 减到 28.125 MiB。读写量和显存容量是两个不同的指标。';
  },gdir+'nvidia.csv','RTX 5060 Laptop · 首轮 GPU 中位数');
  if(id==='motion')return box('转动一帧，叶尖实际走多远？',slider('fps','每秒帧数',15,120,30,5)+slider('rad','距轮轴的距离',0,4,2,.1),()=>{
    const a=.52/val('fps');
    return big('回转 '+a.toFixed(5)+' 弧度，位移 '+(2*val('rad')*Math.sin(a/2)).toFixed(5))+'角速度固定为 0.52 弧度每秒。把距离调成 0，轮轴中心就不会随叶片移动。这里算的是世界空间弦长。';
  });
  if(id==='reject')return box('深度检查会让历史通过吗？',slider('depth','历史深度',8,12,8,.01),()=>{
   const z=Math.abs(val('depth')-10)/.11;
   return big('dz = '+z.toFixed(3)+'　'+(z<1-1e-10?'保留历史':'拒绝历史'))+'旧相机下预期深度 10，容差为 0.11。试一下 9.88 和 9.90。这里假定坐标在画面内、历史有效。';
  });
  if(['mix','baseline','pair'].includes(id))return box('拿一个颜色通道试算',slider('w','历史权重',0,.92,.6,.01)+slider('g','细节增益',-.2,.9,.2,.01)+toggle('deny','墙面刚露出来，拒绝历史'),()=>{
   const w=on('deny')?0:val('w'),g=val('g');
   return big('100 + '+w+' × 20 + '+g+' × 5 = '+(100+w*20+g*5).toFixed(2))+'假设原生颜色是 110，当前绝对误差为 '+Math.abs(100+w*20+g*5-110).toFixed(2)+'。试着找到两组不同的系数，让结果同样接近 110。';
  },null,'教学算例。当前色 100，裁剪后历史色 120，细节为 5。');
  if(['samples','split'].includes(id))return box('从轨迹数算到样本数',pick('set','集合',['训练 · 16 条','验证 · 4 条'])+slider('warm','每条预热帧数',0,15,8)+slider('edge','每帧高反差抽样数',0,4096,2048,512),()=>{
   const n=val('set')?4:16,frames=16-val('warm'),m=2048+val('edge');
   return big(n+' × '+frames+' × '+m+' = '+(n*frames*m).toLocaleString('en-US')+' 条')+'每条轨迹共 16 帧，每帧另有 2,048 个全图样本。'+(frames===8&&m===4096?'这与实际采样配置相同。':'当前是改动参数后的推算，没有重新训练。');
  },'FirstLight-V/model/train.json','按 study.py 的抽样方式计算。');
  if(id==='network')return box('隐藏层加宽要多少参数？',slider('hidden','隐藏单元',4,32,12),()=>{
   const n=val('hidden');return big('8 × '+n+' + '+n+' + '+n+' × 2 + 2 = '+(11*n+2))+'中间两项分别是隐藏层偏置和输出层权重。实际只测了 12 个隐藏单元的版本。';
  });
  if(['backprop','optim'].includes(id))return box('只算一个颜色分量，权重应该往哪边调？',slider('w','原始权重',-.3,1.3,.6,.01)+slider('target','目标颜色',.3,.65,.45,.01)+toggle('cut','深度检查拒绝历史'),()=>{
   const w=val('w'),wc=Math.min(.92,Math.max(w,0)),delta=on('cut')?0:.2,e=.4+wc*delta-val('target'),grad=(wc===w?e*delta/Math.hypot(e,.012):0)+.02*(w-wc);
   return big('梯度 '+grad.toFixed(5)+'　'+(Math.abs(grad)<1e-9?'保持不动':grad>0?'减小权重':'增大权重'))+'当前色 0.4，历史色 0.6，细节为零。截断后权重为 '+wc+'，颜色误差为 '+e.toFixed(3)+'。把权重推过 0.92，看看越界惩罚。';
  },null,'单样本、单通道的局部导数。实际训练会合并 RGB 和批内各样本的贡献，再由 Adam 更新网络。');
  if(id==='epoch')return box('如果只保存最后一轮会怎样？',slider('ep','轮次',1,36,32),()=>{
   const a=records.curve,i=val('ep')-1,best=Math.min(...a),hi=Math.max(...a);
   const point=(x,y)=>[9+462*x/(a.length-1),101-(y-best)/(hi-best)*90];
   const [x,y]=point(i,a[i]);
   return '<svg viewBox="0 0 480 115" role="img" aria-label="36 轮验证误差，最低在第 32 轮"><polyline fill="none" stroke="#175f52" stroke-width="2" points="'+a.map((v,k)=>point(k,v).join(',')).join(' ')+'"/><circle fill="#a23d24" cx="'+x+'" cy="'+y+'" r="5"/></svg>'+big('验证 MAE　'+a[i].toFixed(6))+'比最小值高 '+(a[i]-best).toFixed(6)+'。曲线纵轴范围 '+best.toFixed(4)+' 到 '+hi.toFixed(4)+'，刻度从最低误差起算。';
  },'FirstLight-V/model/train.json','36 轮真实验证记录。拖动只查看已有结果。');
  if(id==='export')return box('把标准化折进第一层',slider('x','输入 x',0,1,.45,.01)+toggle('skip','故意漏掉偏置修正'),()=>{
   const x=val('x');
   return big('训练端 '+((x-.4)/.2*2+.1).toFixed(3)+'　导出端 '+(x*10+.1-(on('skip')?0:4)).toFixed(3))+'均值 0.4，标准差 0.2，权重 2，偏置 0.1。新权重是 10，新偏置应为 0.1 − 4。';
  });
  if(id==='alignment')return box('向下取整能把深度读到隔壁去',toggle('round','加入极小的负误差',true),()=>{
   const x=12-(on('round') ? .000001 : 0);return big('floor('+x.toFixed(6)+') = '+Math.floor(x))+'假设第 11 格画的是叶片，深度为 8，第 12 格画的是墙，深度为 10。现在读到的是'+(x<12?'叶片。':'墙面。');
  },dir+'quality.json','边界示例。真实核对点数为 299,300。');
  if(id==='quality')return box('把平均值拆到每段镜头',pick('scene','机位',['全部 48 帧','全岛','叶片','码头','门口'])+pick('metric','指标',['颜色误差','帧间误差变化']),()=>{
   const a=records.quality[['all','island','sails','dock','gate'][val('scene')]][val('metric')];
   return pair(['手写融合','网络融合'],a.slice(1),'',5)+big('相对手写规则降低 '+gain(a.slice(1)))+'先减后除，以手写方案为分母。每个机位用 12 帧计算颜色误差、11 对相邻帧计算帧间误差变化。';
  },dir+'quality.csv','同场景四条轨迹 · RGB 色阶 0 至 255');
  if(id==='timing')return box('换一块显卡，结论还成立吗？',pick('gpu','计时记录',['RTX 首轮','RTX 复测','核显首轮','核显复测'])+pick('base','对照方案',['手写时序','原生 2K','双线性']),()=>{
   const k=['nvidia','nvidia-repeat','intel','intel-repeat'][val('gpu')],a=records.timings[k],i=[2,0,1][val('base')];
   return pair([['原生 2K','双线性','手写时序'][i],'网络时序'],[a[i],a[3]],' ms',4)+big('整帧相差 '+(a[3]>a[i]?'+':'')+(a[3]-a[i]).toFixed(4)+' ms')+(i===0?'原生 2K 需要绘制四倍像素。':'两者都从 720p 重建。')+' <a class="inline" target="_blank" rel="noopener" href="../'+dir+k+'.csv">这轮 CSV ↗</a>';
  },null,'每个方案取 144 次整帧 GPU 耗时的中位数，再相减。');
  if(id==='failure')return box('把两个参数分别换回去',pick('ex','叶片镜头',['模型更差','模型更好','拒绝历史'])+toggle('handW','换回手写历史权重')+toggle('handG','换回手写细节增益'),()=>{
   const e=records.proof[[1,0,2][val('ex')]],r=e.rgb,mae=i=>r[i].reduce((s,x,j)=>s+Math.abs(x-r[0][j]),0)/3;
   const w=e.accepted*(on('handW') ? .16+.64*Math.min(1,e.features[0]*1.45) : e.params[0]),g=on('handG') ? .12 : e.params[1];
   const rgb=e.now.map((x,i)=>Math.round(255*Math.max(0,Math.min(1,x+(e.past[i]-x)*w+e.high[i]*g))));
   const diff=rgb.reduce((s,x,i)=>s+Math.abs(x-r[0][i]),0)/3;
   return big('坐标 ('+e.pos.join(', ')+')')+pair(['手写实测','网络实测'],[mae(2),mae(3)],'',2)+'原生 RGB ('+r[0].join(', ')+')。历史'+(e.accepted?'有效。':'被拒绝。')+
    big('试算 RGB ('+rgb.join(', ')+')，误差 '+diff.toFixed(2))+'权重 '+w.toFixed(3)+'，增益 '+g.toFixed(3)+'。这里固定了网络路径的历史颜色。即使两个系数都换回去，结果也可能和手写版有差异，因为两条路径上一帧的输出不同。';
  },dir+'quality.json','第 17 帧的实际抽查点。条形长度表示绝对误差，越短越好。');
 }
 if(key==='lights'){
  const l='1vscode-lite/advanced/measurements.json',c='1vscode-lite/Lumen/csm/gpu.csv';
  if(id==='market-bounds')return box('灯心越界，影响范围也越界了吗？',slider('center','灯心横坐标',2560,2700,2600,5)+slider('radius','投影半径',1,150,80),()=>{
   const left=val('center')-val('radius'),n=Math.max(0,80-Math.floor(left/32));
   return big('最左端 '+left+' px，需保留 '+n+' 列')+'假设画面宽 2560，灯的投影右端一直覆盖或超出右边界。实际还要检查上下范围和近裁剪面。';
  },null,'屏幕右缘的一维示意。将区间右端视为延伸到画面外。');
  if(id==='market-overflow')return box('灯表刚好满时要不要回退？',slider('count','候选灯数',120,136,129)+toggle('drop','试试直接截断'),()=>{
   const count=val('count'),fallback=!on('drop')&&count>128;
   return big('这一块要检查 '+(fallback?1000:Math.min(128,count))+' 盏灯')+(fallback?'回退时从头遍历，不再重复累加灯表。':count>128?'有 '+(count-128)+' 盏候选灯被丢弃，可能漏光。':'没有溢出，只读块内灯表。');
  },l,'单块示例。候选灯超过 128 盏才算溢出。');
  if(id.startsWith('market'))return box('别把两次优化的基线混在一起',pick('capacity','比较',['逐灯与分块 · 容量 128','分块 · 容量 64 与 128']),()=>{
   const [a,b]=records.lights,cap=val('capacity'),nums=[cap?a[4]:b[3],b[4]];
   return pair([cap?'64 盏':'逐灯',cap?'128 盏':'分块'],nums,' ms',2)+big('GPU 绘制降低 '+gain(nums))+(cap?'溢出块从 '+a[1]+' 个降至 '+b[1]+' 个，索引纹理从 '+a[2]+' 增至 '+b[2]+' KiB。':'CPU 建表另需 '+b[5].toFixed(3)+' ms。逐灯与分块比较的是同一张 2K 画面。');
  },l,'第 6 秒固定机位 · 每组 24 对 · 1,000 盏灯');
  if(['gate-split','gate-stability'].includes(id))return box('跨过第一条级联分界',slider('d','相机前向深度（米）',7,9,8,.01),()=>{
   const t=Math.max(0,Math.min(1,(val('d')-8.6*.88)/(8.6*.12))),w=t*t*(3-2*t);
   return bar('近层',(1-w)*100,100,'%',1)+bar('中层',w*100,100,'%',1)+'中层从 7.224 米开始覆盖，7.568 米开始混合，到 8.6 米完全切换。混合使用 smoothstep。';
  },null,'按项目实际分界和混合公式计算。');
  if(id==='gate-pcf')return box('合并前后，权重总和会变吗？',slider('f','小数偏移',0,1,.25,.01),()=>{
   const f=val('f');return big([2-f,2,2,1+f].map(n=>n.toFixed(2)).join(' + ')+' = 7')+'第一组在两个相邻纹素之间偏移 '+(1/(2-f)).toFixed(4)+'，乘回组权重后得到 '+(1-f).toFixed(2)+' 和 1。两个方向各分四组，总计 16 次比较采样。';
  },null,'一维权重示例。x、y 两个方向的归一化分母相乘为 49。');
  return box('这 72 对样本能回答什么？',pick('ask','想验证',['两项一起开','只改 PCF','只加深度预绘']),()=>{
   if(val('ask'))return big('缺少这一组对照')+'现有记录只有两项都关和两项都开。还应补两种单独开启的配置，固定机位，轮换顺序，分段计时。';
   return pair(['两项都关','两项都开'],records.shadow)+big('整帧降低 '+gain(records.shadow))+'两边每帧都重新绘制三级阴影图。';
  },c,'1080p · 两种配置共 144 行记录 · GPU 中位数');
 }
 if(key==='orbit'){
  const dir='OrbitBloom/records/';
  if(['frame','march'].includes(id))return box('离表面越近，步子还要迈多大？',slider('dist','到平面的距离',.1,5,1,.1)+slider('mul','步长倍数',.1,1.5,.8,.1),()=>{
   const d=val('dist'),m=val('mul');
   return big('走 '+(d*m).toFixed(2)+'，剩余 '+(d-d*m).toFixed(2))+(m>1?'已经跨过平面。薄壳可能被跳过。':m===1?'刚好落在平面上。':'还有一段距离，需要继续采样。');
  },null,'理想平面、垂直入射的手算例子。星仪的真实距离场和步长见代码。');
  if(['spiral','extract'].includes(id))return box('暗背景会把亮线平均掉吗？',slider('peak','四点中唯一的亮度',0,6,2,.1),()=>{
   const x=val('peak'),a=Math.max(0,x/4-.88),b=Math.max(0,x-.88)/4;
   return bar('先平均',a,1.5,'',3)+bar('先提亮',b,1.5,'',3)+big('亮度差 '+(b-a).toFixed(3))+'另外三点全黑，阈值为 0.88。先把四点平均，细亮线就可能达不到阈值。';
  },null,'单通道示例，用来解释提取次序。原来实际走的是双半径螺旋采样。');
  if(id==='pyramid')return box('四张中间纹理要占多少显存？',pick('size','分辨率',['2560 × 1440','1920 × 1080','3840 × 2160']),()=>{
   const [w,h]=[[2560,1440],[1920,1080],[3840,2160]][val('size')];
   return big(([2,4,8,16].reduce((s,d)=>s+Math.ceil(w/d)*Math.ceil(h/d),0)*8/1048576).toFixed(2)+' MiB')+'每像素 8 字节，宽高分别缩到 1/2、1/4、1/8 和 1/16，奇数尺寸向上取整。两版共用的目标不重复算。';
  },null,'按 RGBA16F 计算的纹理净容量，未计驱动对齐。');
  if(id==='timing')return box('换段计时范围，降幅有多大？',pick('section','计时范围',['整帧','仅泛光','场景绘制']),()=>{
   const a=records.bloom[['frame','bloom','scene'][val('section')]];
   return pair(['螺旋采样','多级泛光'],a)+big('相对旧版'+(a[1]>a[0]?'增加 ':'减少 ')+Math.abs(parseFloat(gain(a)))+'%')+'两组分别取中位数。场景绘制代码没有更换，不能把它的波动算作泛光提速。';
  },dir+'gpu.csv','2K · 80 对 GPU 计时');
  return box('平均只差一个色阶，局部呢？',pick('pose','机位',records.pics.map(p=>p.pose)),()=>{
   const a=records.pics[val('pose')];
   return big('平均差 '+Number(a.rgb_mae_255).toFixed(3)+'　最大差 '+a.max_255)+'至少有一个颜色通道差值超过 12 的像素占 '+(a.pixels_over12/3686400*100).toFixed(2)+'%。换几个机位再看。';
  },dir+'quality.csv','5 个机位的 2K 图像对照 · 色阶 0 至 255');
 }
}
