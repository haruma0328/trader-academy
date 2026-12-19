
(function(){
  const buttons=[...document.querySelectorAll('#lessonNav button[data-view]')];
  const ids=new Set(buttons.map(b=>b.dataset.view));
  function addFooter(id){
    document.querySelectorAll('.ta-lab-page-footer').forEach(x=>x.remove());
    const section=document.getElementById(id); if(!section)return;
    const i=buttons.findIndex(b=>b.dataset.view===id);
    const footer=document.createElement('div'); footer.className='ta-lab-page-footer';
    footer.style.cssText='display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;align-items:center;margin:22px 0;padding:14px;border:1px solid var(--line,#E7D8C3);border-radius:14px;background:var(--panel,#FFFFFF)';
    const back=document.createElement('button'); back.type='button'; back.textContent='← 分析ラボ一覧へ戻る';
    back.textContent='← 実践分析ラボへ戻る'; back.addEventListener('click',()=>{if(window.TANavigation)window.TANavigation.restoreHome();else location.hash='#home';});
    footer.appendChild(back);
    const nav=document.createElement('div'); nav.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
    [[i-1,'← 前の分析ラボ'],[i+1,'次の分析ラボ →']].forEach(([n,label])=>{if(n<0||n>=buttons.length)return;const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>window.taLabGo(buttons[n].dataset.view));nav.appendChild(b)});
    footer.appendChild(nav); section.appendChild(footer);
  }
  function show(id){
    if(!ids.has(id))return false;
    const section=document.getElementById(id); if(!section)return false;
    if(typeof window.switchView!=='function')return false;
    window.switchView(id);
    document.querySelectorAll('.view').forEach(v=>v.classList.toggle('hidden',v.id!==id));
    document.querySelectorAll('#lessonNav button').forEach(b=>b.classList.toggle('active',b.dataset.view===id));
    document.body.classList.add('ta-route-mode');
    const header=document.getElementById('taRouteHeader');if(header)header.style.display='none';
    addFooter(id); window.scrollTo(0,0); return true;
  }
  window.taLabGo=function(id){if(!ids.has(id))return;if(location.hash!=='#lab/'+id)location.hash='#lab/'+id;show(id)};
  // Replace the app's generic lesson click handler for these 15 buttons directly.
  buttons.forEach(b=>{b.onclick=function(e){e.preventDefault();e.stopPropagation();window.taLabGo(b.dataset.view);};});
  function onHash(){const m=location.hash.match(/^#lab\/([A-Za-z0-9_-]+)$/);if(m)show(m[1]);}
  window.addEventListener('hashchange',onHash);
  onHash();
})();
