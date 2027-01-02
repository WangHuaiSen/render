'use strict';
// Only the packaged functions run. User input is a numeric slider or a quiz answer.
const lessonLinks={
 '01-02':'pixels','01-10':'pixels','01-12':'raster','02-02':'dot','02-05':'camera','02-10':'raster','02-11':'sample','02-13':'dot',
 '03-02':'toon','03-03':'color','03-04':'camera','03-06':'dot','03-07':'shadow','03-09':'color','03-10':'rough','03-11':'color',
 '04-01':'camera','04-02':'camera','04-03':'raster','04-04':'depth','04-05':'raster','04-06':'uv','04-08':'normal',
 '05-01':'dot','05-02':'camera','05-04':'uv','05-05':'dissolve','05-06':'uv','05-10':'uv','05-11':'normal','05-12':'dot',
 '06-01':'dot','06-02':'dot','06-03':'rough','06-07':'rough','06-10':'instance','06-13':'color',
 '07-04':'shadow','07-06':'sample','07-07':'sample','07-11':'shadow','07-12':'sample',
 '08-05':'lights','08-06':'shadow','08-07':'ao','08-10':'history','08-12':'bloom','09-03':'instance','09-04':'instance','09-10':'rough',
 '10-01':'instance','10-02':'normal','10-04':'toon','10-10':'dissolve','10-11':'dot',
 '11-01':'particles','11-02':'particles','11-03':'particles','11-04':'particles','11-06':'uv','11-09':'budget','11-12':'particles',
 '12-03':'uv','12-04':'normal','12-05':'normal','12-07':'budget','12-12':'budget','13-04':'budget','13-08':'budget','14-03':'budget',
 '15-01':'history','15-06':'ao','15-07':'history','15-11':'history','16-04':'dissolve','16-08':'ao','16-10':'lights','16-11':'particles'
};
function projectLink(id){
 const options=[
  ['raster','光栅化与透视校正','01-02 02-03 02-06 02-10 04-01 04-02 04-03 04-04 04-06 05-01 05-04 12-03'],
  ['light','求交、法线与阴影','02-01 02-02 03-06 03-09 04-08 06-01 06-02 07-01 07-02 07-04 08-12'],
  ['burn','溶解材质与烧边','05-05 05-07 05-08 09-03 09-04 09-09 10-01 10-10 16-04']
 ];
 const matched=options.find(([, ,ids])=>ids.split(' ').includes(id));
 return matched?'<a class="projectEntry" href="practicum.html#'+matched[0]+'">像素实战 · '+matched[1]+' →</a>':'';
}
const pretty=v=>typeof v==='number'?String(+v.toFixed(5)):typeof v==='string'?v:JSON.stringify(v,(_,n)=>typeof n==='number'?+n.toFixed(5):n);
const exerciseNames={pixels:'像素缓冲',raster:'三角形覆盖',dot:'球面光照',camera:'相机投影',sample:'随机采样',toon:'卡通色阶',color:'色彩曝光',shadow:'软阴影',rough:'粗糙度',depth:'深度测试',uv:'UV 棋盘格',normal:'法线贴图',dissolve:'溶解材质',instance:'材质实例',lights:'灯市分块',ao:'环境遮蔽',history:'时序重建',bloom:'泛光',particles:'粒子发射',budget:'纹理预算'};
function tracePlan(item,variant){
 const t=tutorials[item.id], [min,max,initial,standard,step]=t.range;
 const lines=t.run.toString().split('\n').slice(1,3).map(line=>line.trim());
 const vars=lines.map(line=>line.split(' ')[1]);
 const frames=Array.from({length:Math.round((max-min)/step)+1},(_,i)=>{
  const x=+(min+step*i).toFixed(8);return [x,...t.run(x)];
 });
 const target=frames.some(f=>f[0]===variant?.target)?variant.target:standard;
 const column=[1,2].includes(variant?.column)?variant.column:({'02-07':1,'07-05':1,'07-09':1})[item.id]||2;
 const choices=[...new Set(frames.map(row=>pretty(row[column])))];
 const expected=t.run(target)[column-1];
 return {t,min,max,initial,target,step,lines,vars,frames,column,choices,expected};
}
function plotTrace(plan,x){
 const {frames,column,min,max,step,vars}=plan;
 const index=Math.round((x-min)/step);
 const values=frames.map(p=>p[column]);
 const at=i=>12+336*i/(values.length-1);
 const cx=at(index);
 const numeric=values.every(v=>typeof v==='number');
 const vector=Array.isArray(values[0])&&values[0].length>=2&&values[0].length<=3&&
  values.every(v=>Array.isArray(v)&&v.length===values[0].length&&v.every(Number.isFinite));
 let chart='';
 if(vector){
  const lo=Math.min(...values.flat()),hi=Math.max(...values.flat());
  const y=v=>hi===lo?47:80-67*(v-lo)/(hi-lo);
  const palette=['#8adcc4','#ffc480','#d6b7ff'];
  chart=[13,35,58,80].map(h=>'<path stroke="#ffffff21" d="M12 '+h+'H348"/>').join('')+
   '<path stroke="#f2f4ed" stroke-dasharray="3 3" d="M'+cx+' 9V81"/>';
  values[0].forEach((_,j)=>{
   const line=values.map((v,i)=>(i?'L':'M')+at(i).toFixed(2)+' '+y(v[j]).toFixed(2)).join(' ');
   chart+='<path fill="none" stroke="'+palette[j]+'" stroke-width="2.2" d="'+line+'"/>'+
    '<circle cx="'+cx+'" cy="'+y(values[index][j])+'" r="4" fill="'+palette[j]+'" stroke="#112a2e"/>';
  });
  $('traceSvg').innerHTML=chart;
  $('traceSvg').setAttribute('aria-label',vars[column-1]+' 各分量随输入 x 变化，采用相同的纵轴范围');
  $('chartText').innerHTML=values[index].map((n,j)=>'<span style="color:'+palette[j]+'">'+vars[column-1]+'['+j+'] '+pretty(n)+'</span>').join('　');
  return;
 }
 if(numeric){
  const lo=Math.min(...values),hi=Math.max(...values);
  const y=v=>hi-lo<1e-10?47:80-67*(v-lo)/(hi-lo);
  const line=values.map((v,i)=>(i?'L':'M')+at(i).toFixed(2)+' '+y(v).toFixed(2)).join(' ');
  chart=[13,35,58,80].map(h=>'<path stroke="#ffffff21" d="M12 '+h+'H348"/>').join('')+
   '<path fill="#94e4cc19" d="'+line+'L348 80H12Z"/><path stroke="#8adcc4" fill="none" stroke-width="2.2" d="'+line+'"/>'+
   '<path stroke="#ffb574" stroke-dasharray="3 3" d="M'+cx+' 9V81"/><circle cx="'+cx+'" cy="'+y(values[index])+'" r="5" fill="#ffa764" stroke="#fff0ce" stroke-width="2"/>';
  if(values.length<35)chart+=values.map((v,i)=>i===index?'':'<circle fill="#a6dfcf" cx="'+at(i)+'" cy="'+y(v)+'" r="2.6"/>').join('');
 }else{
  const unique=[...new Set(values.map(pretty))];
  const sw=336/values.length;
  chart=values.map((v,i)=>'<rect x="'+(12+sw*i)+'" y="27" width="'+Math.max(.2,sw-.8)+'" height="36" rx="1" fill="'+('hsl('+(168+137.5*unique.indexOf(pretty(v)))%360+' 57% 69%)')+'"/>').join('')+
   '<path stroke="white" fill="white" d="M'+(12+sw*(index+.5))+' 18l-4-7h8Z"/>';
 }
 $('traceSvg').innerHTML=chart;
 $('traceSvg').setAttribute('aria-label',numeric?vars[column-1]+' 随输入 x 的变化。显示采样点间的连线。':'各个输入对应的结果分区，白色标记代表当前输入。');
 $('chartText').textContent=numeric?''+vars[column-1]+' 取值 '+pretty(Math.min(...values))+' ～ '+pretty(Math.max(...values)):''+vars[column-1]+' · '+new Set(values.map(pretty)).size+' 种结果';
}
function grayCompare(x,[ratio,integer]){
 const labels=['浮点除法','整数除法'];
 $('traceSvg').setAttribute('aria-label','浮点灰度 '+pretty(ratio)+'，整数灰度 '+integer);
 $('traceSvg').innerHTML=[ratio,integer].map((n,i)=>{
  const shade=Math.round(n*255);
  return '<g transform="translate('+(8+i*176)+' 7)"><rect width="166" height="80" rx="8" stroke="#ffffff40" fill="rgb('+[shade,shade,shade].join(',')+')"/>'+
   '<text x="83" y="32" text-anchor="middle" font-size="13" fill="'+(n>.49?'#001514':'white')+'">'+labels[i]+'</text>'+
   '<text x="83" y="57" text-anchor="middle" font-size="17" font-family="monospace" fill="'+(n>.49?'#001514':'white')+'">'+pretty(n)+'</text></g>';
 }).join('');
 $('chartText').textContent=x+' ÷ 255　·　灰度对比';
}
function lessonCode(t,x){
 return 'const example = function '+t.run.toString()+';\nconsole.log(example('+String(x)+'));';
}
// Color only the literal tokens. Text copied from the code stays identical.
function markCode(line){
 const tokens=line.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|\.\d+|\*\*|=>|===|!==|<=|>=|&&|\|\||\?\?|./gu)||[];
 return tokens.map(token=>{
  const text=esc(token);
  if(/^(const|new|true|false|null|return)$/.test(token))return '<b class="keyword">'+text+'</b>';
  if(/^\d|^\.\d/.test(token))return '<span class="literal">'+text+'</span>';
  if(/^['"]/.test(token))return '<span class="word">'+text+'</span>';
  if(/^([,;?+*/\-]|\*\*|=>|&&|\|\|)$/.test(token))return text+'<wbr>';
  if(token==='.')return '<wbr>.';
  return text;
 }).join('');
}
function measureLine(i,value){
 const out=$('trace'+i), display=pretty(value);
 const box=out.parentElement;
 const many=Array.isArray(value)&&display.length>40;
 let summary=box.querySelector('button');
 if(many){
  if(!summary){
   summary=document.createElement('button');
   summary.setAttribute('aria-controls',out.id);
   summary.onclick=()=>{
    out.hidden=!out.hidden;
    summary.setAttribute('aria-expanded',!out.hidden);
   };
   box.insertBefore(summary,out);
   out.hidden=true;
  }
  summary.textContent=value.length+' 项';
  summary.setAttribute('aria-expanded',!out.hidden);
 }else{
  summary?.remove();out.hidden=false;
 }
 out.textContent=display;
}
function drillPrompt({t,target,vars,column,expected}){
 return esc(t.label)+'为 <b>'+target+'</b> 时，<b>'+vars[column-1]+'</b>'+(typeof expected==='number'?' 是多少？':' 的结果是什么？');
}
function teach(item,view,remember){
 const id=item.id,plan=tracePlan(item,view.variant);
 const {t,min,max,initial,target,step,lines,vars,frames,column,choices,expected}=plan;
 const lab=lessonLinks[id],goal=vars[column-1],numeric=typeof expected==='number';
 const solved=()=>state.drills[id]==='pass';
 const box=$('depth');
 box.innerHTML='<div class="bench">'+
  '<div class="traceControls"><div><div class="row"><label for="traceX">'+esc(t.label)+' <i>x</i></label><output for="traceX" id="displayX"></output></div>'+
  '<input type="range" id="traceX" min="'+min+'" max="'+max+'" step="'+step+'" value="'+initial+'"><div class="row limits"><span>'+min+'</span><span>'+max+'</span></div>'+
  '<div class="traceResult"><span id="varName"></span><strong id="traceOut"></strong></div></div>'+
  '<div class="miniPlot"><svg id="traceSvg" viewBox="0 0 360 94" role="img"></svg><div id="chartText"></div></div></div>'+
  '<button id="restoreX" title="重置输入"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4v6h6M4 10a8 8 0 1 1 1.8 7.5"/></svg>重置</button></div>';
 $('pane-code').innerHTML='<div class="row walkhead"><span>JavaScript</span><button id="copyExample">复制示例</button></div>'+
  lines.map((line,i)=>'<div class="traceLine"><div class="sourceLine"><span>0'+(i+1)+'</span><code>'+markCode(line)+'</code></div><div class="measured"><output id="trace'+i+'" aria-label="'+vars[i]+'"></output></div><p>'+esc(t.explain[i])+'</p></div>').join('')+
  '<div id="copyHelp" hidden><textarea readonly aria-label="完整示例代码"></textarea></div>'+
  '<div class="walkBottom"><details class="debugNote disclose" data-expand><summary>排错提示</summary><p>'+esc(t.troubleshoot)+'</p></details><button id="startDrill">试一题 →</button></div>';
 $('pane-drill').insertAdjacentHTML('afterbegin','<div class="testPanel"><div class="row"><h3>换个数试试</h3><span id="testFlag"></span></div><p>'+drillPrompt(plan)+'</p>'+
  (numeric?'<form id="tryValue"><input type="text" autocomplete="off" inputmode="decimal" placeholder="可保留 4 位小数" aria-label="输入计算结果" required><button>核对结果</button></form>':'<div id="answers"></div>')+
  '<div role="status" id="testResponse"></div><div class="drillTools"><button id="inspectTarget">代入上方算例 ↑</button><button id="simpleDrill">练第一步</button><button id="randomDrill">换一道题 ↻</button></div></div>');
 $('experiments').innerHTML=(lab?'<a class="labLink" href="index.html#'+lab+'">互动实验 · '+exerciseNames[lab]+' →</a>':'')+projectLink(id)+workLinks('topic',id);
 function paint(){
  const x=+$('traceX').value,values=t.run(x);
  $('traceX').style.setProperty('--pct',100*(x-min)/(max-min)+'%');
  $('displayX').textContent=x;
  $('varName').textContent=vars[1]+' =';
  $('traceOut').textContent=pretty(values[1]);
  values.forEach((value,i)=>measureLine(i,value));
  if(id==='01-01')grayCompare(x,values);else plotTrace(plan,x);$('copyHelp').hidden=true;$('copyExample').textContent='复制示例';
 }
 workspaceView.range($('traceX'),view.x);
 const updateTrace=()=>{paint();remember({x:+$('traceX').value})};
 $('traceX').oninput=updateTrace;
 $('restoreX').onclick=()=>{$('traceX').value=initial;updateTrace()};
 $('copyExample').onclick=async e=>{
  const btn=e.currentTarget;
  const source=lessonCode(t,+$('traceX').value);
  try{await navigator.clipboard.writeText(source);btn.textContent='已复制'}
  catch{const field=$('copyHelp').querySelector('textarea');$('copyHelp').hidden=false;field.value=source;field.select();btn.textContent='已选中，请手动复制'}
 };
 relatedTopics(item);
 function changeQuestion(basic){
  const col=basic?1:2;
  const alternatives=c=>frames.filter(f=>f[0]!==target&&pretty(f[c])!==pretty(t.run(target)[c-1]));
  const targetColumn=alternatives(col).length?col:3-col;
  const choices=alternatives(targetColumn);
  if(!choices.length)return;
  const row=choices[Math.floor(Math.random()*choices.length)];
  remember({pane:'drill',draft:'',selection:null,variant:{target:row[0],column:targetColumn}});
  topic(item);$('pane-drill').scrollIntoView({block:'center'});
 }
 $('simpleDrill').onclick=()=>changeQuestion(true);
 $('randomDrill').onclick=()=>changeQuestion(false);
 $('simpleDrill').hidden=[1,2].some(c=>new Set(frames.map(f=>pretty(f[c]))).size<2);
 function flag(){
  $('quizDot').className=state.drills[id]||'';
  const failed=state.drills[id]==='retry',saved=state.variants[id];
  for(const b of [$('simpleDrill'),$('randomDrill')]){
   b.disabled=failed;b.title=failed?'答对这题后再换题，复习本会保留本题。':'';
  }
  $('testFlag').textContent=solved()&&(!view.variant&&!saved||saved?.target===target&&saved?.column===column)?'✓ 已答对':state.drills[id]==='retry'?'待复习':'';
 }
 function respond(ok,given){
  if(ok)delete state.mistakes[id];else state.mistakes[id]=given;
  state.variants[id]={target,column};
  learning.answer('atlas',id,ok,$('pane-drill').querySelector('.testPanel p').textContent,given,pretty(expected),id);
  state.drills[id]=ok?'pass':'retry';persist();flag();displayProgress();
  $('testResponse').classList.toggle('ok',ok);
  const values=t.run(target);
  $('testResponse').textContent=ok?'正确。代入 '+target+' 后，'+vars[0]+' = '+pretty(values[0])+'，'+vars[1]+' = '+pretty(values[1])+'。':
   (column===1?'先看第 1 行。'+t.explain[0]:'先核对 '+vars[0]+' = '+pretty(values[0])+'。'+t.explain[1])+' 已加入错题。';
 }
 if(numeric){
  const field=$('tryValue').querySelector('input');
  field.maxLength=80;
  if(typeof view.draft==='string')field.value=view.draft;
  field.oninput=()=>remember({draft:field.value});
  $('tryValue').onsubmit=e=>{
   e.preventDefault();
   const input=e.target.querySelector('input').value.trim().replace('−','-');
   if(!input||!Number.isFinite(Number(input))){$('testResponse').textContent='请输入有效数字。';return}
   remember({draft:input});respond(Math.abs(Number(input)-expected)<.000051,input);
  };
 }else{
  const right=pretty(expected),others=choices.filter(c=>c!==right);
  const options=others.slice(0,2);
  const pos=(Number(item.unit.id)*7+item.i*5)%(options.length+1);
  options.splice(pos,0,right);
  options.forEach(v=>{
   const b=document.createElement('button');b.textContent=v;
   if(view.selection===v)b.setAttribute('aria-pressed','true');
   b.onclick=()=>{remember({selection:v});for(const btn of $('answers').children)btn.setAttribute('aria-pressed',btn===b);respond(v===right,v)};
   $('answers').append(b);
  });
 }
 $('inspectTarget').onclick=()=>{
  $('traceX').value=target;updateTrace();$('traceX').focus({preventScroll:true});box.scrollIntoView({block:'start'});
 };
 flag();paint();return flag;
}

// Add prerequisites and applications without expanding the main reading pane.
function relatedTopics(item){
 const chains=[
  '02-01 02-02 02-03 02-04 02-06 04-01 04-02 04-03 04-04 04-06',
  '02-01 02-03 02-04 02-07 05-04 10-02 12-04 12-05',
  '02-02 06-02 06-04 06-05 06-06 06-07 06-08 06-09',
  '02-10 04-03 04-04 04-05 08-10 15-07',
  '05-01 05-04 05-08 10-10 11-02 11-03',
  '07-01 07-02 07-04 07-05 07-06 07-07 07-08',
  '13-01 13-02 13-04 13-09 13-10 16-10'
 ].map(group=>group.split(' '));
 const road=chains.find(c=>c.includes(item.id))||item.unit.items.map(i=>i.id);
 const pos=road.indexOf(item.id);
 const links=(label,ids)=>ids.length?'<div><b>'+label+'</b>'+ids.map(k=>'<a href="'+linkTo(lookup.get(k))+'">'+esc(lookup.get(k).title)+' ↗</a>').join('')+'</div>':'';
 const pre=item.id==='10-02'?['02-01','02-03','02-04','02-07','05-04']:road.slice(Math.max(0,pos-2),pos);
 $('experiments').insertAdjacentHTML('afterend','<div class="relatedTopics">'+links('先复习',pre)+links('接着学',road.slice(pos+1,pos+3))+'</div>');
}
