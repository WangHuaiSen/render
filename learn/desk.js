'use strict';
const lessonsById = new Map([["wind/day",{"step":"base/7","desc":"叶片投影与阴影图复用","practice":"FirstLight/开始学习.html#07"}],["wind/island",{"step":"defer/7","desc":"按距离排除照不到的灯","practice":"FirstLight-II/开始学习.html#10"}],["wind/graph",{"step":"graph/1","desc":"一帧里的绘制顺序","practice":"FirstLight-III/开始学习.html#13"}],["wind/neural",{"step":"ao/3","desc":"桶底阴影的采样误差","practice":"training/#ao"}],["wind/motion",{"step":"tsr/5","desc":"叶片边缘的重投影与拖影","practice":"training/#motion"}],["wind/base-notes",{"step":"base/3","desc":"顶点怎样组成三角形","practice":"FirstLight/开始学习.html#03"}],["wind/pbr-notes",{"step":"defer/8","desc":"粗糙度怎样改变高光","practice":"FirstLight-II/开始学习.html#08"}],["wind/graph-notes",{"step":"graph/9","desc":"法线的存储与解码","practice":"FirstLight-III/开始学习.html#15"}],["lights/lights",{"step":"lights/4","desc":"灯光列表溢出时的处理","practice":"1vscode-lite/进阶课.html#lights","source":"lights/market.js"}],["lights/deferred",{"step":"lights/1","desc":"从屏幕位置找到附近的灯","practice":"1vscode-lite/Lumen/deferred/实验.html"}],["lights/overflow",{"step":"lights/4","desc":"街角变暗的原因","practice":"1vscode-lite/进阶课.html#lights","source":"lights/market.js"}],["gate/csm",{"step":"csm/4","desc":"三级阴影图如何衔接","practice":"1vscode-lite/Lumen/csm/实验.html"}],["orbit/night",{"step":"orbit/3","desc":"在三种尺寸上合成光晕","practice":"Renderfolio/lab/live.html#orbit","source":"bloom/Pyramid.hlsl"}],["orbit/orbit",{"step":"orbit/1","desc":"沿视线寻找金属环表面","practice":"Renderfolio/lab/live.html#orbit"}],["tide/tide",{"step":"sea/3","desc":"用波面法线计算倒影","practice":"Renderfolio/lab/live.html#tide"}],["crane/ink",{"step":"ink/3","desc":"从法线变化找折痕","practice":"1vscode-lite/Lumen/ink/实验.html"}],["hall/ssao",{"step":"hall/4","desc":"放大遮蔽图时保留衣褶边缘","practice":"1vscode-lite/Lumen/ssao/实验.html"}],["denoise/ai",{"step":"denoise/3","desc":"高斯滤波后的颜色修正","practice":"training/#denoise"}],["journey/journey",{"step":"cpu/1","desc":"星仪、海面与回廊的光路","practice":"1vscode-lite/优化实验.html"}],["journey/seasons",{"step":"lights/1","desc":"灯市、石廊、山门与纸鹤","practice":"1vscode-lite/Lumen/放映厅.html"}],["reel/reel",{"step":"first/1","desc":"八个场景的代码索引","practice":"index.html#works"}]]);
const byId = new Map(films.map(([id,name,img,len,intro,cues,opts])=>[id,{id,name,img,len,intro,cues,opts,...lessonsById.get(id)}]));
const topics = [
 ['wind','风车岛'],['lights','灯市与山门'],['orbit','星仪光环'],['ai','AI 训练'],['effect','反射、描边与遮蔽'],['film','短片']
];
const lessonPath = '1vscode-lite/实现精读.html#';
const paths = {
 'journey/journey':[['金属反光','orbit/1'],['海面反射','sea/3'],['回廊采样','reader:reel/gallery_scene.py/37'],['构建 BVH','cpu/1']],
 'journey/seasons':[['分块光照','lights/1'],['环境光遮蔽','hall/4'],['级联阴影','csm/4'],['折痕与描边','ink/3']],
 'reel/reel':[['星仪与风车岛','orbit/1'],['山门、纸鹤与石廊','csm/4'],['回廊与海面','denoise/3'],['夜景与灯市','lights/4']]
};
const names = ['从三角形到阴影','延迟光照与 PBR','渲染图与法线压缩','神经遮蔽修正','时序重建'];
const $ = id => document.getElementById(id);
const time = t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
const groupOf = f => trainIds[f.id]?'ai':f.id.startsWith('wind/')?'wind':/^(lights|gate)/.test(f.id)?'lights':f.id.startsWith('orbit/')?'orbit':paths[f.id]?'film':'effect';
const cover = f => '../images/'+f.img+'.jpg';
function card(f,custom){
 return `<a href="#clip/${f.id}"><img src="${cover(f)}" alt="" loading="lazy"><strong>${custom||f.name}<small>${time(f.len)}</small></strong><span>${f.desc}</span></a>`;
}
function paintScene() {
 const r=Number($('radius').value),x=331-50*r;
 $('ballShape').setAttribute('r',50*r);
 $('hit').setAttribute('transform','translate('+x+' 106)');
 $('ray').setAttribute('d','M81 106H'+x);
 $('dist').setAttribute('x',(x+81)/2);
 $('dist').textContent=Number((5-r).toFixed(1))+' 米';
 $('radiusText').textContent=r+' 米';
}
$('radius').oninput=paintScene;
$('sphereLink').onclick=()=>{try{sessionStorage.setItem('render.radius',$('radius').value)}catch{}};
paintScene();
$('features').innerHTML=card(byId.get('wind/island'),'实时渲染 · 风车岛')+card(byId.get('lights/lights'),'分块光照 · 千灯测试')+
 '<a href="training/"><img src="../images/ai.jpg" alt=""><strong>AI 训练与推理</strong><span>回廊降噪、桶底阴影与叶片拖影</span></a>';
for(const [id,label] of Object.entries(chapters)){
 const a=document.createElement('a');
 a.href='1vscode-lite/阅读器.html#'+id+(id==='Chapter04'?'/Sphere.cpp/16':id==='Chapter02'?'/Common.h/20':'');
 a.textContent=id.slice(7).replace('_','.')+'　'+label.replace('补充 · ','');
 $(Number(id.slice(7,9))>=23?'extensions':'chapters').append(a);
}
$('stages').innerHTML=names.map((name,i)=>`<a href="FirstLight${['','-II','-III','-IV','-V'][i]}/开始学习.html">0${i+1}　${name}</a>`).join('');
function lastRead(){
 try {
  const [ch,file,line] = JSON.parse(localStorage.getItem('render.study.reader')||'[]');
  if (!ch || !file || !Number.isInteger(line))return;
  $('last').textContent='上次读到　'+ch+' / '+file+' 第 '+line+' 行 →';
  $('last').href='1vscode-lite/阅读器.html#'+[ch,file,line].map(encodeURIComponent).join('/');
  $('lastRead').hidden=false;
 }catch{}
}
function detail(f){
 const v=$('screen');
 v.poster=cover(f);
 v.src='../videos/'+(f.opts.file||f.id.split('/')[1])+'.mp4';
 $('title').textContent=f.name;
 $('why').textContent=f.intro;
 $('up').href='#works/'+groupOf(f);
 $('share').href='../#film/'+f.id;
 const parts=paths[f.id];
 $('timelist').innerHTML=f.cues.map(([t,n])=>`<button data-time="${t}"><small>${time(t)}</small> ${n}</button>`).join('');
 const training=trainIds[f.id];
 const key = training==='motion'?'motion/study.py':training?training+'/train.py':f.source;
 const codeLink = step=>step.startsWith('reader:')?'1vscode-lite/阅读器.html#'+step.slice(7):lessonPath+step;
 const relatedSteps = parts ? parts.map(([n,step],i)=>`<a href="${codeLink(step)}">${time(f.cues[i][0])}　${n} →</a>`).join('') : '';
 $('actions').innerHTML=(parts ? '<h2>按镜头读代码</h2>'+relatedSteps :
  `<a class="primary" href="${training?f.practice:codeLink(f.step)}">${training?'训练记录与单像素实验':f.desc} →</a>` +
  (key?`<a href="code/#${key}">读 ${key.split('/')[1]} →</a>`:'')+
  `<a href="${training?codeLink(f.step):f.practice}">${training?'推理代码':'动手实验'} →</a>`);
  const interview={'wind/motion':'wind/pair','wind/island':'wind/frame-flow','wind/graph':'wind/graph-cull','wind/graph-notes':'wind/oct-normal','lights/lights':'lights/market-frame','gate/csm':'lights/gate-split','orbit/night':'orbit/frame'}[f.id];
  if(interview)$('actions').insertAdjacentHTML('beforeend','<a href="interview/index.html#'+interview+'">练习这段项目的面试追问 →</a>');
  if(f.id==='reel/reel'){
  const scenes=[[['星仪','orbit/1'],['风车岛','base/3']],[['山门','csm/4'],['纸鹤','ink/3'],['石廊','hall/4']],[['回廊','denoise/3'],['潮汐灯塔','sea/3']],[['夜岛','graph/1'],['灯市','lights/4'],['光环','orbit/3']]];
  $('actions').innerHTML='<h2>按场景读代码</h2>'+scenes.map((list,i)=>`<div class="sceneRow"><small>${time(f.cues[i][0])}</small>${list.map(([name,step])=>`<a href="${codeLink(step)}">${name} ↗</a>`).join('')}</div>`).join('');
 }
}
$('timelist').onclick=event=>{
 const b=event.target.closest('button');
 if(!b)return;
 const v=$('screen');
 v.currentTime=Number(b.dataset.time);v.play().catch(()=>{});
 if(v.getBoundingClientRect().top<0)v.scrollIntoView({block:'start'});
};
function render(){
 const [section,...rest]=location.hash.slice(1).split('/');
 const f=section==='clip' && byId.get(rest.join('/'));
 const which=f?'detail':['course','works'].includes(section)?section:'home';
 const v=$('screen');v.pause();
 if(v.hasAttribute('src')){v.removeAttribute('src');v.load()}
 for(const id of ['home','course','works','detail'])$(id).hidden=id!==which;
 document.title=(f?f.name:which==='works'?'作品与代码':which==='course'?'原课程':'渲染自习室')+' · FortuneRenderer';
 if(which==='home')lastRead();
 if(f)detail(f);
 if(which==='works'){
  const cat=topics.some(([k])=>k===rest[0])?rest[0]:'all';
  $('filters').innerHTML=[['all','全部 21 段'],...topics].map(([key,name])=>`<a href="#works/${key}" ${cat===key?'aria-current="page"':''}>${name}</a>`).join('');
  $('gallery').innerHTML=Array.from(byId.values()).filter(item=>cat==='all'||groupOf(item)===cat).map(item=>card(item)).join('');
 }
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',render);
window.addEventListener('pageshow',lastRead);
render();
