
(function(){
 const nav=document.getElementById('mainNav');
 const byId=id=>nav&&nav.querySelector('button[data-view="'+CSS.escape(id)+'"]');
 const learningIds=new Set(['dashboard','coach','account','mastery','practice','glossary','review','capstone','conceptmap245']);
 const adminIds=new Set(['masterDashboard284']);
 const recommendOrder=['chartatlas','casestudy','simulator','chartlab','scenario42','companylab','integratedlab'];
 const labGroups=[
  {name:'まずここから（おすすめ）',test:/^(chartatlas|casestudy|simulator|chartlab|scenario42|companylab|integratedlab)\b/},
  {name:'企業価値評価・財務モデリング',test:/valuation|dcf|wacc|roic|eva|sotp|bridge|forecast|sensitivity|break.?even|capitalreturn/i},
  {name:'財務諸表・会計・利益の質',test:/account|financial|threeStatement|earnings|audit|forensic|quality|segment|tax|debt|consolidation|equitymethod|fairvalue|impair|provision|lease|benefits|contingent|covenant|closeprocess|cashflow|anomaly|disclosure/i},
  {name:'事業・企業分析・競争優位性',test:/business|customer|pricing|marketing|competitive|industry|growth|moat|strategy|innovation|human|supply|inventory|service|management|capex|turnaround|lifecycle/i},
  {name:'市場・マクロ・リスク',test:/market|macro|sector|global|liquidity|banking|crisis|portfolio|behavior|risk|benchmark|statistics|participant|institutional/i},
  {name:'統合分析・調査・レポート',test:/integrated|report|compare|case|source|research|hypothesis|decision|evidence|review|synthesis|scenario|iteration|intelligence|assessment|artifact|workflow|longitudinal|resilience|assumption|peerreview|robust|advantage|crosscompany/i}
 ];
 const learningBox=document.getElementById('taLearningLinks');
 const adminBox=document.getElementById('taAdminLinks');
 const labsBox=document.getElementById('taLabGroups');
 if(!nav||!learningBox||!adminBox||!labsBox)return;
 function makeLink(btn){const b=document.createElement('button');b.type='button';b.className='ta-module-link';b.textContent=btn.textContent.trim();b.addEventListener('click',()=>openExisting(btn));return b;}
 function openExisting(btn){const id=btn.dataset.view;if(!id)return;document.body.classList.remove('ta-route-mode','ta-v9-area-page');document.body.classList.add('ta-module-mode');btn.click();const view=document.getElementById(id);if(view){let bar=view.querySelector(':scope > .ta-v8-backbar');if(!bar){bar=document.createElement('div');bar.className='ta-v8-backbar';const back=document.createElement('button');back.type='button';back.textContent='← メインメニューへ戻る';back.addEventListener('click',()=>{if(window.TANavigation)window.TANavigation.restoreHome();else location.hash='#home';});const note=document.createElement('span');note.textContent='現在のページを保持したまま、メインメニューへ戻れます。';bar.append(back,note);view.insertBefore(bar,view.firstChild);}}window.scrollTo(0,0);}
 const buttons=[...nav.querySelectorAll('button[data-view]')].sort((a,b)=>{const ia=recommendOrder.indexOf(a.dataset.view),ib=recommendOrder.indexOf(b.dataset.view);return (ia<0?99:ia)-(ib<0?99:ib);});
 buttons.forEach(btn=>{const id=btn.dataset.view;if(id==='course')return;if(learningIds.has(id)){learningBox.appendChild(makeLink(btn));return;}if(adminIds.has(id)){adminBox.appendChild(makeLink(btn));return;}let group=labGroups.find(g=>g.test.test(id+' '+btn.textContent));if(!group)group={name:'その他の分析ツール',test:null};let node=[...labsBox.children].find(x=>x.dataset.group===group.name);if(!node){node=document.createElement('div');node.className='ta-link-group';node.dataset.group=group.name;const h=document.createElement('h4');h.textContent=group.name;const list=document.createElement('div');list.className='ta-link-list';node.append(h,list);labsBox.appendChild(node);}node.querySelector('.ta-link-list').appendChild(makeLink(btn));});
 // The old full navigation remains in the document as the authoritative route registry.
 // Hide it from the learner-facing page; each visible entry invokes its original button.
 nav.setAttribute('aria-hidden','true');
})();
