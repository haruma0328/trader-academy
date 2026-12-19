
(function(){
 const items=window.TA_CURRICULUM_LESSON_CATALOG;
 const course=document.getElementById('course');
 const stage=document.getElementById('taStageLanding');
 const header=document.getElementById('taRouteHeader');
 const current=document.getElementById('taRouteCurrent');
 const stageCrumb=header.querySelector('.ta-route-crumb button:nth-of-type(2)');
 const stageAction=header.querySelector('.ta-route-actions button');
 if(!course||!stage||!header||!current)return;
 const articles=items.map(x=>document.getElementById(x.target));
 const stageNames={
  '01':'株式市場の基礎','02':'需給・出来高・流動性','03':'チャート分析の基礎',
  '04':'応用チャート分析','05':'ファンダメンタルズ分析','06':'市場環境・セクター分析',
  '07':'分析手法・投資スタイル','08':'リスク・資金管理','09':'企業・投資スタイル分析',
  '10':'総合分析・卒業課題'
 };
 const routeFor=x=>'#lesson/'+x.stage+'-'+x.num;
 function stageItems(n){return items.filter(x=>x.stage===n)}
 function hideArticles(){articles.forEach(a=>{if(a){a.classList.remove('active');a.style.display='none'}})}
 function resetFooter(){document.querySelectorAll('.ta-route-footer').forEach(x=>x.remove())}  function goHome(){if(window.TANavigation){window.TANavigation.restoreHome();return;}location.hash='#home';} function setRouteMode(){
  document.body.classList.add('ta-route-mode');
  if(typeof switchView==='function')switchView('course');
  header.style.display='flex';
 }
 function renderStage(n){
  setRouteMode();hideArticles();stage.style.display='block';
  const group=stageItems(n);
  const title=stageNames[n]||'学習ステージ';
  let doneList=[];try{doneList=JSON.parse(localStorage.getItem('ta_v14_done')||'[]')}catch(e){}const doneInStage=group.filter(x=>doneList.includes(x.target)).length;stage.innerHTML='<div class="eyebrow">STAGE '+n+' · COURSE</div><h1>'+title+'</h1><p class="muted">学びたいレッスンを選択してください。選択したレッスンは独立したページで表示されます。</p><p class="small muted">このステージの完了：'+doneInStage+' / '+group.length+' レッスン</p><div class="ta-stage-lessons">'+group.map(x=>{const isDone=doneList.includes(x.target);return '<button type="button"'+(isDone?' class="is-done"':'')+' data-route="'+routeFor(x)+'"><b>Lesson '+x.num+(isDone?' <span class="ta-done-badge">✓ 完了</span>':'')+'</b><span>'+x.label.replace(/^\d{2}\s+/, '')+'</span><small>'+(isDone?'もう一度読む':'レッスンページを開く')+'</small></button>'}).join('')+'</div><p class="small muted">全41レッスンを個別ページで表示します。</p>';
  stage.querySelectorAll('[data-route]').forEach(b=>b.addEventListener('click',()=>taRouteGo(b.dataset.route)));
  current.textContent='STAGE '+n;
  if(stageCrumb)stageCrumb.onclick=()=>taRouteGo('#stage/'+n);
  if(stageAction)stageAction.onclick=()=>taRouteGo('#stage/'+n);
  window.scrollTo({top:0,behavior:'instant'});
 }
 function renderLesson(item){
  setRouteMode();stage.style.display='none';hideArticles();
  const article=document.getElementById(item.target);
  if(!article){renderStage(item.stage);return}
  article.style.display='block';article.classList.add('active');
  current.textContent=item.label;
  if(stageCrumb)stageCrumb.onclick=()=>taRouteGo('#stage/'+item.stage);
  if(stageAction)stageAction.onclick=()=>taRouteGo('#stage/'+item.stage);
  const index=items.indexOf(item);
  const footer=document.createElement('div');footer.className='ta-route-footer';
  const back=document.createElement('button');back.type='button';back.textContent='← STAGE '+item.stage+'一覧へ';back.onclick=()=>taRouteGo('#stage/'+item.stage);footer.appendChild(back);
  const right=document.createElement('div');right.style.display='flex';right.style.gap='10px';right.style.flexWrap='wrap';footer.appendChild(right);
  if(index>0){const prev=items[index-1];const b=document.createElement('button');b.type='button';b.textContent='← 前：'+prev.label;b.title='前のレッスンへ';b.onclick=()=>taRouteGo(routeFor(prev));right.appendChild(b)}
  if(index<items.length-1){const next=items[index+1];const b=document.createElement('button');b.type='button';b.className='ta-next-lesson';b.textContent='次：'+next.label+' →';b.title='次のレッスンへ';b.onclick=()=>taRouteGo(routeFor(next));right.appendChild(b)}
  article.after(footer);window.scrollTo({top:0,behavior:'instant'});
 }
 function render(){
  resetFooter();const hash=location.hash;
  if(hash==='#home'||hash===''){goHome();document.body.classList.remove('ta-route-mode');stage.style.display='none';header.style.display='none';hideArticles();return}
  const sm=hash.match(/^#stage\/(\d{2})$/);
  if(sm){renderStage(sm[1]);return}
  const lm=hash.match(/^#lesson\/(\d{2})-(\d{2})$/);
  if(lm){const item=items.find(x=>x.stage===lm[1]&&x.num===lm[2]);if(item){renderLesson(item);return}}
  document.body.classList.remove('ta-route-mode');
 }
 window.taRouteGo=function(hash){if(location.hash===hash){render();return}location.hash=hash};
 window.addEventListener('hashchange',render);
 // All 41 entries now open their own lesson page, not an inline section below the list.
 document.querySelectorAll('#lessonNav button[data-target]').forEach(b=>{
  const item=items.find(x=>x.target===b.dataset.target);if(item)b.onclick=()=>taRouteGo(routeFor(item));
 });
 // Entering the course from the main navigation opens the stage selector.
 document.querySelectorAll('#mainNav button[data-view="course"]').forEach(b=>b.addEventListener('click',e=>{
  e.preventDefault();e.stopImmediatePropagation();taRouteGo('#stage/01');
 },true));
 // Preserve the existing first-three prototype links and route all lesson actions consistently.
 document.querySelectorAll('[onclick*="taRouteGo(\'#stage/01\')"]').forEach(()=>{});
 if(location.hash==='#stage/01'||location.hash==='#lesson/01-01'||location.hash==='#lesson/01-02'||location.hash==='#lesson/01-03')render();
 else if(location.hash.startsWith('#stage/')||location.hash.startsWith('#lesson/'))render();
})();
