
(function(){
  const modules=window.TA_ANALYSIS_LAB_CATALOG;
  const course=document.getElementById('course');
  const landing=document.getElementById('taStageLanding');
  const header=document.getElementById('taRouteHeader');
  const current=document.getElementById('taRouteCurrent');
  const homeCatalog=document.getElementById('taHomeCatalog');
  if(!course||!landing||!header||!current)return;
  const oldGo=window.taRouteGo;
  const allLabs=modules.flatMap(m=>m.labs.map((l,i)=>({id:l[0],title:l[1],desc:l[2],module:m,index:i})));
  const byId=id=>allLabs.find(x=>x.id===id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function routeMode(){document.body.classList.add('ta-route-mode');if(typeof switchView==='function')switchView('course');header.style.display='flex';}
  function hideCourseArticles(){course.querySelectorAll('article.lesson').forEach(a=>{a.classList.remove('active');a.style.display='none';});}
  function navLine(parentText,backRoute){
    const n=document.createElement('div');n.className='ta-route-navline';
    n.innerHTML='<div class="ta-crumbs"><button type="button" data-back="#home">トップ</button><span>›</span><span>'+esc(parentText)+'</span></div><button type="button" data-back="'+backRoute+'">一覧へ戻る</button>';
    n.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>window.taRouteGo(b.dataset.back)));
    return n;
  }
  function renderModule(id){
    const m=modules.find(x=>x.id===id);if(!m)return;
    routeMode();hideCourseArticles();landing.style.display='block';
    landing.innerHTML='<div class="eyebrow">LESSON '+m.id+' · COURSE OVERVIEW</div><h1>'+esc(m.title)+'</h1><p class="muted">'+esc(m.desc)+'</p>'+navLine(m.title,'#home').outerHTML+'<div class="ta-curriculum-grid">'+m.labs.map((l,i)=>'<button type="button" class="ta-lab-card" data-lab="'+l[0]+'"><span class="ta-module-kicker">LESSON '+m.id+'-'+String(i+1).padStart(2,'0')+'</span><strong>'+esc(l[1])+'</strong><small>'+esc(l[2])+'</small><small>個別レッスンを開く →</small></button>').join('')+'</div><p class="small muted">各小項目を選択すると、解説・既存の分析機能を含む独立したページに移動します。</p>';
    landing.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>window.taRouteGo(b.dataset.back)));
    landing.querySelectorAll('[data-lab]').forEach(b=>b.addEventListener('click',()=>window.taRouteGo('#lab/'+b.dataset.lab)));
    current.textContent='LESSON '+m.id+' '+m.title;
    const crumb=header.querySelector('.ta-route-crumb button:nth-of-type(2)');if(crumb)crumb.onclick=()=>window.taRouteGo('#home');
    const action=header.querySelector('.ta-route-actions button');if(action)action.onclick=()=>window.taRouteGo('#home');
    window.scrollTo(0,0);
  }
  function renderLab(id){
    const item=byId(id);if(!item)return;
    document.body.classList.add('ta-route-mode');
    document.body.classList.remove('ta-v9-area-page','ta-module-mode');
    if(course)course.classList.add('hidden');
    /* body.ta-route-mode forces #course display:block, so explicitly hide
       the stage landing and lesson articles or they stack under the lab. */
    hideCourseArticles();
    if(landing)landing.style.display='none';
    if(header)header.style.display='flex';
    document.querySelectorAll('main .view').forEach(v=>v.classList.add('hidden'));
    if(typeof switchView==='function')switchView(id);
    const view=document.getElementById(id);if(!view)return;
    view.querySelectorAll('.ta-lab-route-header,.ta-lab-route-footer').forEach(x=>x.remove());
    const bar=navLine(item.module.title,'#stage/'+item.module.id);bar.classList.add('ta-lab-route-header');
    view.insertBefore(bar,view.firstChild);
    const footer=document.createElement('div');footer.className='ta-route-footer ta-lab-route-footer';
    const back=document.createElement('button');back.type='button';back.textContent='← レッスン'+item.module.id+'の小項目一覧へ';back.onclick=()=>window.taRouteGo('#stage/'+item.module.id);footer.appendChild(back);
    const controls=document.createElement('div');controls.className='ta-route-nextprev';
    const list=item.module.labs;const i=list.findIndex(x=>x[0]===id);
    if(i>0){const b=document.createElement('button');b.type='button';b.textContent='← 前の小項目';b.onclick=()=>window.taRouteGo('#lab/'+list[i-1][0]);controls.appendChild(b);}
    if(i<list.length-1){const b=document.createElement('button');b.type='button';b.textContent='次の小項目 →';b.onclick=()=>window.taRouteGo('#lab/'+list[i+1][0]);controls.appendChild(b);}
    footer.appendChild(controls);view.appendChild(footer);
    current.textContent=item.module.id+'-'+String(i+1).padStart(2,'0')+' '+item.title;
    window.scrollTo(0,0);
  }
  function renderHome(){
    document.body.classList.remove('ta-route-mode');
    document.querySelectorAll('main .view').forEach(v=>v.classList.add('hidden'));
    const oldCourse=document.getElementById('course');if(oldCourse)oldCourse.classList.add('hidden');
    if(homeCatalog)homeCatalog.style.display='block';
    window.scrollTo(0,0);
  }
  function render(){
    const h=location.hash||'#home';
    if(h==='#home'){renderHome();return;}
    const sm=h.match(/^#stage\/(1[1-5])$/);if(sm){renderModule(sm[1]);return;}
    const lm=h.match(/^#lab\/([A-Za-z0-9]+)$/);if(lm){renderLab(lm[1]);return;}
    if(h.startsWith('#stage/')||h.startsWith('#lesson/')){if(oldGo)oldGo(h);return;}
  }
  window.taRouteGo=function(h){if(location.hash===h){render();return;}location.hash=h;};
  window.addEventListener('hashchange',render);
  if(homeCatalog)homeCatalog.querySelectorAll('[data-open-stage]').forEach(b=>b.addEventListener('click',()=>window.taRouteGo('#stage/'+b.dataset.openStage)));
  if(location.hash==='#home'||location.hash==='')renderHome();else render();
})();
