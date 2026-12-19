
(function(){
 const grid=document.querySelector('#taHomeCatalog .ta-area-grid');
 if(!grid||grid.dataset.hierarchicalV9==='1')return;
 const cards=[...grid.querySelectorAll(':scope > .ta-area-card')];
 if(cards.length!==3)return;
 grid.dataset.hierarchicalV9='1';
 const catalog=document.getElementById('taHomeCatalog');
 // Remove duplicated home-only intro/progress chrome; those features remain reachable in Learning Support.
 const host=catalog.closest('.card.span8');if(host){[...host.children].forEach(el=>{if(el!==catalog)el.hidden=true;});}
 const homeGrid=catalog.closest('.grid');if(homeGrid){const side=homeGrid.querySelector(':scope > .card.span4');if(side)side.hidden=true;}
 const hub=document.createElement('div');hub.id='taAreaHubV9';hub.setAttribute('aria-label','メインメニュー');
 const detail=document.createElement('div');detail.id='taAreaDetailV9';detail.hidden=true;
 const back=document.createElement('button');back.type='button';back.className='ta-hub-back';back.textContent='← メインメニューへ戻る';
 back.addEventListener('click',showHome);
 detail.appendChild(back);
 const configs=[
  {route:'curriculum',kicker:'01 · LEARNING CURRICULUM',title:'メインカリキュラム',desc:'全41レッスン・10ステージ。基礎から応用テーマまで順番に学べます。'},
  {route:'lab',kicker:'02 · PRACTICAL ANALYSIS',title:'実践分析ラボ',desc:'統合分析・調査レポート、市場・マクロリスク、企業価値評価などの分析分野。'},
  {route:'support',kicker:'03 · LEARNING SUPPORT',title:'学習サポート',desc:'学習進捗、理解度、復習、用語・学習計画に関する機能。'},
 ];
 function showHome(){if(window.TANavigation){window.TANavigation.restoreHome();return;}document.body.classList.remove('ta-v9-area-page');detail.hidden=true;hub.hidden=false;grid.classList.remove('ta-v9-detail');cards.forEach(c=>c.classList.remove('ta-v9-active'));window.scrollTo(0,0);}
 function showArea(index){document.body.classList.add('ta-v9-area-page');hub.hidden=true;detail.hidden=false;grid.classList.add('ta-v9-detail');cards.forEach((c,i)=>c.classList.toggle('ta-v9-active',i===index));detail.appendChild(grid);window.scrollTo(0,0);}
 /* Area pages own a hash route (#area/curriculum etc.) so browser
    back/forward returns here instead of leaving the app. */
 function openArea(index){const hash='#area/'+configs[index].route;if(location.hash===hash){showArea(index);}else{location.hash=hash;}}
 function areaIndexFromHash(){const m=location.hash.match(/^#area\/(curriculum|lab|support)$/);return m?configs.findIndex(c=>c.route===m[1]):-1;}
 window.taShowArea=function(route){const i=configs.findIndex(c=>c.route===route);if(i>=0)showArea(i);return i>=0;};
 configs.forEach((cfg,i)=>{const b=document.createElement('button');b.type='button';b.className='ta-hub-entry';b.innerHTML='<span class="ta-area-kicker"></span><strong></strong><small></small><span class="ta-hub-cta">このエリアを開く →</span>';b.querySelector('.ta-area-kicker').textContent=cfg.kicker;b.querySelector('strong').textContent=cfg.title;b.querySelector('small').textContent=cfg.desc;b.addEventListener('click',()=>openArea(i));hub.appendChild(b);});
 catalog.insertBefore(hub,grid);catalog.appendChild(detail);
 // Move the original area grid into the detail container without rebuilding or deleting its contents.
 detail.appendChild(grid);grid.classList.add('ta-v9-detail');
  /* Only restore home on a home/empty hash; a deep link (#lesson/...,
     #view/..., #lab/...) must survive reload and browser back/forward. */
  const initialArea=areaIndexFromHash();
  if(initialArea>=0)showArea(initialArea);
  else if(!location.hash||location.hash==='#home')showHome();
 window.addEventListener('hashchange',()=>{const i=areaIndexFromHash();if(i>=0){showArea(i);}else if(location.hash==='#home'||location.hash==='' ){showHome();}});
})();
