const $=id=>document.getElementById(id)
const ico=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const byId=id=>works.find(w=>w.id===id)
const clock=val=>{const sec=Math.floor(val);return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
}
const lab=w=>'lab/'+(['island','orbit','tide'].includes(w.id)?'live.html#'+w.id:w.id+'.html')
const dialog=$('detail'),content=$('content')
let stopMotion=()=>{}
function startScene(){
 const c=$('paper'),hold=$('hold'),box=$('land')
 const fallback=()=>{c.hidden=hold.hidden=true;$('renderType').textContent='场景静帧'}
 try{
 const gl=c.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'})
 if(!gl)return fallback()
 const scene=landscape(gl)
 let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,inside=true,last=0,t=.22,rid=0
 function frame(now){
  if(now-last>32){t+=Math.min(.052,(now-last)*.00065);last=now;scene.draw({time:t})}
  rid=requestAnimationFrame(frame)
 }
 function sync(){
  cancelAnimationFrame(rid)
  if(playing&&inside&&!document.hidden&&!dialog.open&&!c.hidden)rid=requestAnimationFrame(frame)
  hold.title=playing?'暂停动画':'播放动画';hold.setAttribute('aria-label',hold.title);hold.innerHTML=ico(playing?'pause':'play')
 }
 function resize(){
  const d=Math.min(devicePixelRatio||1,2,2560/c.clientWidth,1300/c.clientHeight)
  c.width=Math.round(c.clientWidth*d);c.height=Math.round(c.clientHeight*d);scene.draw({time:t})
 }
 resize();sync()
 stopMotion=sync
 new ResizeObserver(resize).observe(c.parentNode)
 new IntersectionObserver(([entry])=>{inside=entry.isIntersecting;sync()}).observe(box)
 document.addEventListener('visibilitychange',sync)
 hold.onclick=()=>{playing=!playing;sync()}
 c.addEventListener('webglcontextlost',()=>{fallback();sync()})
 }catch(e){console.warn(e.message);fallback()}
}
function filter(i=0){
 const list=works.filter(w=>!i||w.group.includes(i))
 $('total').textContent=String(list.length).padStart(2,'0')
 $('gallery').innerHTML=list.map(w=>`<a href="#${w.id}" class="item"><span class="cover"><img src="assets/${w.id}.jpg" alt=""><span class="length">${ico("play")} ${clock(w.time)}</span></span><h3 class="line">${w.name}${ico("up")}</h3><p>${w.tech}</p></a>`).join('')
 document.querySelectorAll('#works .filters button').forEach((b,j)=>{b.setAttribute('aria-pressed',j===i);b.onclick=()=>filter(j)})
}
function performancePage(i=0){
 const {rows,note}=tests[i]
 $('devices').innerHTML=tests.map((d,j)=>'<button aria-pressed="'+(j===i)+'">'+d.label+'</button>').join('')
 Array.from($('devices').children).forEach((b,j)=>b.onclick=()=>{performancePage(j);$('devices').children[j].focus({preventScroll:true})})
 $('meters').innerHTML=rows.map(([id,name,a,b,r])=>{
 let max=Math.max(+a,+b)
 return '<div class="metric"><div><a href="#'+id+'">'+byId(id).name+ico('up')+'</a><small>'+name+'</small></div><div class="bars" aria-hidden="true"><span style="width:'+100*a/max+'%"></span><span style="width:'+100*b/max+'%"></span></div><div class="num">'+a+' → '+b+' ms</div><div class="rate">'+(r.includes('dB')?r:'−'+r+'%')+'</div></div>'}).join('')+'<p class="notes">'+note+'</p>'
}
const video=id=>'<video src="media/'+id+'.mp4" poster="assets/'+(id==='reel'||id==='night'?'orbit':id)+'.jpg" playsinline controls muted preload="metadata" aria-label="'+(byId(id)?.name||'影片')+'"></video>'
const title=(name,tabs='')=>'<div class="dhead line"><h2 id="modalTitle">'+name+'</h2>'+tabs+'<button class="close" aria-label="关闭">'+ico('close')+'</button></div>'
function play(at){
 const v=dialog.querySelector('video');if(!v)return
 if(at!=null)v.currentTime=at
 v.play().catch(()=>{})
}
function setView(w,mode,autoplay=true){
 const zoom=mode==='fix',compare=mode==='pair'||zoom,ring=w.id==='orbit'
 const prefix=zoom?(ring?'glow':'edge'):w.id
 const pair=zoom?(ring?['螺线采样','多级泛光']:['半尺寸','细边补样']):w.pair
 const ext=zoom?'.png':'.jpg'
 const clip=mode==='day'?'day':mode==='film'&&ring?'night':w.id
 dialog.querySelectorAll('.tabs button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.tab===mode))
 const previous=dialog.querySelector('video')
 if(previous)previous.pause()
 dialog.querySelector('.player').innerHTML=compare?
 '<div class="diff"><img alt="'+pair[1]+'" src="assets/'+prefix+'-b'+ext+'"><img alt="'+pair[0]+'" src="assets/'+prefix+'-a'+ext+'"><input aria-label="拖动分界线查看对比" type="range" min="0" max="100" value="50"><i></i><span>'+pair[0]+'</span><span>'+pair[1]+'</span></div>':video(clip)
 dialog.querySelector('.player').classList.toggle('pixel',zoom&&!ring)
 const detailText=ring?'放大看白色小球下方的金环。两边都开着泛光，右侧的碎亮点更少。':'取码头横梁上沿的 128 × 72 像素放大。看绿木板前的白线，补样后更接近全尺寸结果。'
 $('guide').textContent=zoom?detailText:mode==='old'?'从日景到月夜，观察金属高光、投影和原来的泛光。':compare?w.extra:mode==='day'?'第一阶段的白天全景。沿着风车的叶片看投影扫过屋顶，再看水面反光。':w.guide
 if(compare){
  const slider=dialog.querySelector('input')
  slider.oninput=()=>slider.parentElement.style.setProperty('--cut',slider.value+'%')
 }else if(autoplay)play()
}
function showWork(w,mode){
 const ex=w.id==='orbit'||w.id==='island'
 const nav='<div class="tabs" role="group" aria-label="展示方式"><button data-tab="film">'+(w.id==='island'?'港湾夜景':w.id==='orbit'?'夜景新片':'作品短片')+'</button>'+(w.id==='island'?'<button data-tab="day">白天全景</button>':w.id==='orbit'?'<button data-tab="old">原片</button>':'')+'<button data-tab="pair">拖动对比</button>'+(ex?'<button data-tab="fix">'+(w.id==='orbit'?'优化前后':'细边补样')+'</button>':'')+'</div>'
 const files=w.links||[['逐帧计时',w.id+'.csv'],['WebGL 源码',w.id+'.js']]
 const repair=w.id==='island'?'<p class="meta">单独复测了细边补样。半尺寸图漏掉一像素宽的横梁时，如果九个邻点的权重合计低于 0.25，就按当前像素重新采 16 点。五个机位中，任一颜色通道误差超过 8 的像素从 9,286 减到 4,538。102 组轮换计时，全尺寸 11.083 ms，半尺寸 8.047 ms，补样 9.571 ms。<a target="_blank" href="assets/edge-full.png">查看全尺寸采样的同一区域 ↗</a></p>':''
 const bench=w.links?'':' 设备为 RTX 5060 Laptop，1920 × 1080，各测 72 帧。'
 content.innerHTML=title(w.name,nav)+'<div class="player"></div><div class="info"><div class="line"><p id="guide"></p><a class="textlink" href="'+lab(w)+'" target="_blank" rel="noopener">'+(w.id==='ai'?'试降噪':'改代码')+' '+ico('up')+'</a></div><details><summary>实现难点与性能记录</summary><div class="study"><p><strong>遇到的问题</strong>'+w.issue+'</p><p><strong>处理方法</strong>'+w.fix+'</p></div><p class="meta">'+w.score+bench+'</p>'+repair+'<div class="links">'+files.map(([label,file])=>'<a download href="lab/'+file+'">'+label+' ↓</a>').join('')+'</div></details></div>'
 dialog.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{setView(w,b.dataset.tab);dialog.scrollTop=0})
 setView(w,mode==='compare'?'pair':mode==='fix'&&ex?'fix':mode==='data'&&ex?'fix':'film')
 const info=dialog.querySelector('details')
 if(mode==='data')info.open=true
 info.ontoggle=()=>{if(info.open)dialog.scrollTop=dialog.scrollHeight}
}
function openPage(id,mode){
 if(id==='labs'){
 content.innerHTML=title('代码实验室')+'<div class="labs">'+works.map(w=>'<a target="_blank" rel="noopener" href="'+lab(w)+'"><img src="assets/'+w.id+'.jpg" alt=""><div>'+w.name+'<small>'+w.lab+'</small></div>'+ico('up')+'</a>').join('')+'</div>'
 }else if(id==='reel'){
 content.innerHTML=title('作品混剪')+'<div class="player">'+video('reel')+'</div><div class="info"><div class="jump">'+chapters.map(([s,label])=>'<button data-second="'+s+'"><span>'+clock(s)+(s%1?'.'+Math.floor(s*10+.01)%10:'')+'</span>'+label+'</button>').join('')+'</div></div>'
 dialog.querySelectorAll('[data-second]').forEach(b=>b.onclick=()=>play(+b.dataset.second))
 play()
 }else if(byId(id))showWork(byId(id),mode)
 else{if(dialog.open)dialog.close();return}
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0;stopMotion()
 dialog.querySelector('.close').onclick=exit
}
function syncHash(){openPage(...location.hash.slice(1).split('/'))}
function exit(){
 if(history.state?.modal)history.back()
 else{history.replaceState(null,'',location.href.split('#')[0]);dialog.close()}
}
dialog.addEventListener('cancel',e=>{e.preventDefault();exit()})
dialog.addEventListener('click',e=>{if(e.target===dialog)exit()})
dialog.addEventListener('close',()=>{dialog.querySelector('video')?.pause();content.innerHTML='';stopMotion()})
document.addEventListener('click',e=>{
 const b=e.target.closest('a,button');if(!b||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
 const id=b.dataset.show||b.hash?.slice(1)
 if(!(byId(id)||id==='labs'||id==='reel'))return
 e.preventDefault()
 const mode=b.closest('.metric')?'/data':''
 history.pushState({modal:true},'','#'+id+mode);syncHash()
})
window.addEventListener('hashchange',syncHash)
filter();performancePage();syncHash();startScene()
