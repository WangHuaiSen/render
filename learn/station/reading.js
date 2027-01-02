'use strict';
// Reading preferences are separate from lessons, answers and progress.
const reading = (() => {
 const key='render.station.density.1', root=document.documentElement;
 const buttons=document.querySelectorAll('#density button');
 function apply(scope=document){
  scope.querySelectorAll('details[data-expand]').forEach(el=>el.open=root.dataset.view==='full');
 }
 function select(view){
  root.dataset.view=view==='full'?'full':'quick';
  buttons.forEach(button=>button.setAttribute('aria-pressed',button.dataset.view===root.dataset.view));
  apply();
 }
 function restore(){
  let mode='quick';
  try{mode=localStorage.getItem(key)}catch{}
  if(mode!==root.dataset.view)select(mode);
 }
 buttons.forEach(button=>button.onclick=()=>{
  const view=button.dataset.view;
  select(view);
  try{localStorage.setItem(key,view)}catch{}
 });
 restore();
 window.addEventListener('pageshow',e=>{if(e.persisted)restore()});
 window.addEventListener('storage',e=>{if(e.key===key)restore()});
 return {apply};
})();

const focusToggle=document.getElementById('focusMode');
if(focusToggle){
 const topBar=document.querySelector('header .top');
 topBar.append(focusToggle);
 function changeFocus(value){
  document.body.classList.toggle('focusStudy',value);
  focusToggle.setAttribute('aria-pressed',String(value));focusToggle.textContent=value?'退出专注':'专注';
  if(value)window.scrollTo(0,0);
 }
 focusToggle.onclick=()=>changeFocus(!document.body.classList.contains('focusStudy'));
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open],#lab.large'))changeFocus(false);
 });
}
