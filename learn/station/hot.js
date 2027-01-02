'use strict';
(()=>{
 const el=id=>document.getElementById(id);
 const set=(id,text)=>{el(id).textContent=text};
 const groups=[...new Set(hotIndex.map(q=>q.group))];
 const levels={'简单':'easy','中等':'medium','困难':'hard'};
 const statusKey=learning.prefix+'answer/hot/';
 let current,filter='all',visible=[],attempts=new Map(),step=0,dirty=false;
 const store=studyStore(hotKey,hotFresh,hotValid,id=>hotById.has(id),next=>{
  state=next;
  if(current){renderList();noteLabel();progress()}
 });
 let state=store.load();
 function save(){
  state.last=current.id;
  if(!store.save(state)){dirty=true;learning.warn();return false}
  return true;
 }
 function noteLabel(){
  set('savedHot',dirty?'未能保存':store.conflict(current.id)?'已保留多份笔记':state.notes[current.id]?'已保存':'');
 }
 for(const group of groups)el('topicHot').add(new Option(group,group));
 const menu=el('browseHot');
 function toggle(open){
  menu.setAttribute('aria-expanded',String(open));
  set('browseHot','力扣热题 100　·　'+(open?'收起题单 ↑':'打开题单 ↓'));
  if(open)renderList(true);
 }
 menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true');
 function progress(){
  const done=state.done.includes(current.id);
  el('hotProgress').value=state.done.length;
  set('solvedCount',state.done.length+' / '+hotIndex.length);
  el('markHot').setAttribute('aria-pressed',String(done));
  set('markHot',done?'✓ 原题已完成':'标记原题已完成');
  el('markHot').title=done?'点击撤销完成标记':'独立解题后点此记录';
  const record=attempts.get(current.id);
  set('previousHot',record?(record.pass?'✓ 已答对':'待重做')+' · '+record.tries+' 次':'');
 }
 function match(q,search){
  const done=state.done.includes(q.id);
  return (!el('topicHot').value||q.group===el('topicHot').value)&&(!el('levelHot').value||q.level===el('levelHot').value)&&
    (filter==='all'||filter==='demo'&&walks[q.id]||filter==='todo'&&!done||filter==='done'&&done||filter==='retry'&&attempts.get(q.id)?.pass===false)&&
    (!search||(/^#?\d+$/.test(search)?q.id===search.replace('#',''):
    [q.title,q.slug,q.group,hotLessons[q.id].hint,hotLessons[q.id].task].join(' ').toLowerCase().includes(search)));
 }
 function renderList(reveal=false){
  attempts=new Map(learning.rows('answer/hot/').map(a=>[a.key.slice(statusKey.length),a]));
  const query=el('queryHot').value.trim().toLowerCase();
  visible=hotIndex.filter(q=>match(q,query));
  const list=el('hotList'),offset=list.scrollTop;
  const fragment=document.createDocumentFragment();
  for(const group of groups){
   const inGroup=visible.filter(q=>q.group===group);
   if(!inGroup.length)continue;
   const heading=document.createElement('h3');
   heading.textContent=group+'　'+inGroup.length;fragment.append(heading);
   for(const q of inGroup){
    const a=document.createElement('a');
    a.href='#'+q.id;
    if(q===current)a.setAttribute('aria-current','true');
    const fail=attempts.get(q.id)?.pass===false,done=state.done.includes(q.id);
    const status=fail?'待重做':done?'已完成':q.level;
    a.className=fail?'retry':done?'solved':levels[q.level];
    for(const value of [q.id,q.title,status]){
     const span=document.createElement('span');span.textContent=value;a.append(span);
    }
    a.title=q.title+' · '+q.level+(done?' · 已完成':'')+(fail?' · 自测待重做':'');
    a.onclick=()=>{toggle(false);if(location.hash===a.hash)window.scrollTo(0,0)};
    fragment.append(a);
   }
  }
  if(!visible.length){
   const empty=document.createElement('p');
   empty.textContent=filter==='retry'?'当前筛选下没有待重做的自测。':'没有匹配的题目，请调整筛选。';
   fragment.append(empty);
  }
  list.replaceChildren(fragment);
  list.scrollTop=offset;
  const selected=list.querySelector('a[aria-current]');
  if(selected&&reveal){
   const box=list.getBoundingClientRect(),row=selected.getBoundingClientRect();
   if(row.top<box.top||row.bottom>box.bottom)list.scrollTop+=row.top-box.top-list.clientHeight/3;
  }
  for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
  set('foundHot',new Set(visible.map(q=>q.group)).size+' 个专题 · '+visible.length+' 题');
  for(const [id,dir] of [['beforeHot',-1],['afterHot',1]]){
   const dest=neighbor(dir);
   el(id).disabled=!dest;
   el(id).title=dest?dest.title:'当前筛选已到尽头';
  }
  progress();
 }
 function neighbor(dir){
  const pos=hotIndex.indexOf(current);
  return dir>0?visible.find(q=>hotIndex.indexOf(q)>pos):visible.slice().reverse().find(q=>hotIndex.indexOf(q)<pos);
 }
 function reset(){
  for(const id of ['queryHot','levelHot','topicHot'])el(id).value='';
  filter='all';renderList(true);
 }
 for(const id of ['queryHot','levelHot','topicHot'])el(id).oninput=()=>{renderList();el('hotList').scrollTop=0};
 for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;renderList();el('hotList').scrollTop=0};
 el('clearHot').onclick=reset;
 for(const [id,dir] of [['beforeHot',-1],['afterHot',1]])el(id).onclick=()=>{
  const q=neighbor(dir);if(q)location.hash=q.id;
 };
 el('markHot').onclick=()=>{
  const id=current.id;
  state.done=state.done.includes(id)?state.done.filter(k=>k!==id):[...state.done,id];
  save();renderList();
 };
 el('noteHot').oninput=e=>{
  const value=e.target.value;
  if(value.trim())state.notes[current.id]=value;else delete state.notes[current.id];
  save();noteLabel();
 };
 el('tryHot').onsubmit=e=>{
  e.preventDefault();
  const value=el('responseHot').value.trim().normalize('NFKC').replace('−','-');
  const result=el('feedbackHot');
  if(!/^[+-]?\d+$/.test(value)){
   result.className='miss';result.textContent='请填写一个整数。';return;
  }
  const q=hotLessons[current.id],pass=Number(value)===q.answer;
  const solution=q.answer+'。'+q.why;
  learning.answer('hot',current.id,pass,q.quiz,value,solution);
  result.className=pass?'hit':'miss';
  result.textContent=pass?'答对了。'+q.why:'再试一次。'+q.why;
  if(!pass)el('responseHot').select();
  renderList();
 };
 el('copyHot').onclick=async()=>{
  const q=current;
  let ok=false;
  try{await navigator.clipboard.writeText(hotLessons[q.id].cpp);ok=true}catch{
   const range=document.createRange();range.selectNodeContents(el('cppHot'));
   const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
   try{ok=document.execCommand('copy')}catch{}
   if(ok)sel.removeAllRanges();
  }
  if(q===current)set('copyHot',ok?'已复制':'已选中，请手动复制');
 };
 function code(text){
  const dest=el('cppHot');
  dest.replaceChildren();
  for(const [i,word] of text.split(/(\b(?:class|public|int|auto|double|long|bool|char|vector|string|void|return|if|else|while|for|new|true|false|const|nullptr|break|continue|struct)\b)/g).entries()){
   if(i%2===0)dest.append(word);
   else{const k=document.createElement('span');k.textContent=word;dest.append(k)}
  }
 }
 const cost=s=>s.split('，').map(p=>{
  const [,label='',expr]=p.match(/^(?:(平均|单次|上界|查询|插入) )?(.+)$/);
  return (label?label+' ':'')+'O('+expr+')';
 }).join('，');
 function terms(q){
  return ({49:'n 为单词数，k 为最长词长。',23:'n 为总节点数，k 为链表数。',207:'V 为课程数，E 为先修关系数。',208:'L 为本次查询或插入的词长。',79:'m、n 为行列数，L 为单词长度。',239:'k 为窗口长度。',51:'n 为棋盘边长。',22:'n 为括号对数。',230:'h 为树高，k 为目标排名。'})[q.id]||
   (q.group==='二叉树'&&hotLessons[q.id].space==='h'?'h 为树高。':q.group==='矩阵'?'n 为列数，m 为行数。':'');
 }
 function openQuestion(){
  const [id,mode]=location.hash.slice(1).split('/');
  current=hotById.get(id)||hotById.get(state.last)||hotIndex[0];
  if(!hotById.has(id))history.replaceState(null,'','#'+current.id);
  const q=hotLessons[current.id];
  save();learning.visit('hot',current.id,current.title);
  document.title=current.title+' · 力扣热题 100';
  set('groupHot',current.group);set('numHot','#'+current.id);
  set('badgeHot',current.level);el('badgeHot').className=levels[current.level];
  set('titleHot',current.title);set('taskHot',q.task);set('hintHot',q.hint);
  set('timeHot',cost(q.time));set('spaceHot',cost(q.space));set('termsHot',terms(current));
  el('goHot').href='https://leetcode.cn/problems/'+current.slug+'/';
  set('askHot',q.quiz);el('responseHot').value='';el('responseHot').inputMode=q.answer<0?'text':'numeric';set('feedbackHot','');
  set('copyHot','复制代码');code(q.cpp);
  el('codeHot').open=false;el('notesHot').open=mode==='notes';
  store.bind(el('noteHot'),current.id);noteLabel();
  step=0;paint();
  toggle(false);renderList(true);
  if(mode==='redo'||mode==='notes'){
   const target=el(mode==='redo'?'responseHot':'noteHot');
   target.focus({preventScroll:true});target.scrollIntoView({block:'center'});
  }else window.scrollTo(0,0);
 }
 // Each frame represents a decision on a separate example, before the quiz.
 const walks={
  1:['哈希表查找 · 目标和 9','5 1 8 6',[
   ['0','','读到 5，需要 4。表里还没有 4，记下 5 的下标 0。'],
   ['1','0','读到 1，需要 8。没有命中，把 1 和下标 1 存入表。'],
   ['2','1','读到 8，表里已有 1。下标 1 和 2 正好配对，停止查找。']]],
  11:['移动较短的一侧','1 5 2 4 3',[
   ['04','','短边 1 × 宽度 4 = 4，移动左指针。'],['14','','短边 3 × 宽度 3 = 9，移动右指针。'],['13','','短边 4 × 宽度 2 = 8，当前最佳仍为 9。'],['12','','最后一对面积只有 2，最大面积为 9。']]],
  3:['不重复的窗口','a b c b d',[
   ['0','','从下标 0 开始，窗口长度为 1。'],['2','01','加入 b、c，窗口 abc 的长度是 3。'],['3','2','再次遇到 b，左端越过旧 b。窗口缩到 cb。'],['4','23','加入 d 得到 cbd，最长长度仍为 3。']]],
  560:['前缀和计数 · 目标 2','1 1 0 2',[
   ['0','','前缀和 1，需要旧前缀 -1。未找到。'],['1','0','当前和 2，空前缀和为 0。找到第一段。'],['2','01','加 0 后和仍为 2。第二段也从头开始。'],['3','','当前和 4，前缀和 2 出现过两次，又得到两段，共 4 段。']]],
  53:['延长还是重开','-3 4 -1 2 -5',[
   ['0','','先选 -3，必须至少选一项。'],['1','','4 大于 -3 + 4，从 4 重新开始。'],['2','1','接上 -1 得 3，仍比单选 -1 好。'],['3','12','再接上 2 得 5，刷新最大值。'],['4','123','接上 -5 后只剩 0，历史最佳仍是中间三项之和 5。']]],
  48:['顺时针旋转 · 每行两格','1 2 3 4',[
   ['12','','原矩阵按行展开为 1、2 和 3、4。先看主对角线两侧的 2 和 3。'],['12','','转置后两行变为 1、3 和 2、4。','1 3 2 4'],['03','','分别反转每一行，得到 3、1 和 4、2。','3 1 4 2']]],
  206:['保存后继，再反转','3 → 5 → 8',[
   ['0','','记住后继 5，让 3 指向空。'],['2','0','记住后继 8，让 5 指向 3。','3 ← 5 → 8'],['4','02','让 8 指向 5。新头是 8，从右往左读。','3 ← 5 ← 8']]],
  94:['中序遍历 · 根为 4','2 4 6',[
   ['1','','先把根 4 入栈，再访问它的左子树。'],['0','','左孩子 2 没有更左的孩子。访问 2。'],['1','0','弹出根 4 并访问，转向右子树。'],['2','01','访问右孩子 6，输出 2、4、6。']]],
  994:['两侧同时传播','坏 鲜 鲜 鲜 鲜 坏',[
   ['05','','把两端的坏橘子同时加入初始队列。'],['14','05','第 1 分钟，两侧分别感染相邻一格。','坏 坏 鲜 鲜 坏 坏'],['23','0145','第 2 分钟，中间两格同时被感染。','坏 坏 坏 坏 坏 坏']]],
  46:['回溯 · 交换最后两项','1 2 3',[
   ['0','','先固定 1，剩余两项可选。'],['2','01','选 2 再选 3，记录排列 [1, 2, 3]。'],['12','0','撤销 3 和 2，只保留 1。'],['2','01','改为先选 3，得到 [1, 3, 2]。再回退，换首项尝试。','1 3 2']]],
  35:['二分插入 · 目标 6','1 3 5 7 9',[
   ['2','0134','区间 [0, 5)，中点值 5 太小，左端移到 3。'],['4','3','区间 [3, 5)，中点值 9 足够大，右端收缩到 4。'],['3','','中点值 7 也足够大，左右端在下标 3 汇合。']]],
  20:['匹配栈顶','( [ ] )',[
   ['0','','读入左圆括号，压入期待的右圆括号。'],['1','0','读入左方括号，栈顶改为右方括号。'],['2','1','方括号匹配，弹出栈顶。'],['3','0','圆括号也匹配，栈空且扫描完成。']]],
  215:['最小堆 · 找第 2 大','5 2 7 1',[
   ['1','0','先放入 5 和 2，此刻堆顶是 2。'],['2','0','加入 7，弹出最小的 2。留下 5 和 7。'],['3','02','加入 1 又立即弹出。最终堆顶 5 是第二大。']]],
  121:['沿途记录最低价','7 2 5 1 6',[
   ['0','','最低价从 7 开始，利润为 0。'],['1','','最低价降到 2。'],['2','1','若今天卖出，利润 5 − 2 = 3。'],['3','','最低价降到 1，已见最佳利润仍为 3。'],['4','3','今天卖出的利润为 6 − 1 = 5，超过此前的 3。']]],
  70:['从前两阶推到下一阶','1 1 · · ·',[
   ['01','','第 0 阶和第 1 阶各有一种走法。'],['2','01','第 2 阶共有 1 + 1 = 2 种。','1 1 2 · ·'],['3','12','第 3 阶共有 1 + 2 = 3 种。','1 1 2 3 ·'],['4','23','第 4 阶共有 2 + 3 = 5 种。','1 1 2 3 5']]],
  62:['滚动数组 · 三行四列','1 1 1 1',[
   ['0123','','第一行每一格都只能从左侧到达，起点计一种。'],['1','0','第二行第二格，来自上方 1 种、左侧 1 种。','1 2 1 1'],['23','1','继续从左往右累加，第二行末格共有 4 种。','1 2 3 4'],['3','2','第三行末格来自上方 4 种、左侧 6 种，共 10 种。','1 3 6 10']]],
  136:['异或消去成对数字','3 5 3',[
   ['0','','从 0 出发，与 3 异或得到 3。'],['1','0','二进制 011 与 101 异或得到 110，也就是 6。'],['2','0','6 再与 3 异或得到 5。两个 3 恰好抵消。']]]
 };
 function paint(){
  const demo=walks[current.id];
  el('walk').hidden=!demo;if(!demo)return;
  const [name,values,frames]=demo,[active,seen,message,row=values]=frames[step];
  set('walkName',name);set('frame',(step+1)+' / '+frames.length);
  el('tape').replaceChildren(...row.split(' ').map((v,i)=>{
   const cell=document.createElement('span');cell.textContent=v;
   cell.className=active.includes(i)?'active':seen.includes(i)?'seen':'';return cell;
  }));
  set('whyStep',message);el('prevFrame').disabled=step===0;
  set('nextFrame',step===frames.length-1?'从头看 ↺':'下一步 →');
 }
 el('nextFrame').onclick=()=>{step=(step+1)%walks[current.id][2].length;paint()};
 el('prevFrame').onclick=()=>{step=Math.max(0,step-1);paint()};
 window.addEventListener('hashchange',openQuestion);
 window.addEventListener('storage',e=>{if(e.key?.startsWith(statusKey))renderList()});
 window.addEventListener('pageshow',e=>{if(e.persisted)renderList()});
 openQuestion();
})();
