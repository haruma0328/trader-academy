
(function(){
  const previousGo=window.taRouteGo;
  const course=document.getElementById('course');
  const landing=document.getElementById('taStageLanding');
  const header=document.getElementById('taRouteHeader');
  const current=document.getElementById('taRouteCurrent');
  const homeCatalog=document.getElementById('taHomeCatalog');
  if(!course||!landing||!header||!homeCatalog||typeof previousGo!=='function')return;

  const foundation=[
    ['01','株式市場の基礎','株式の意味、企業の資金調達、証券取引所、注文実務と税金、株価の基本を学びます。'],
    ['02','需給・出来高・流動性','買い手と売り手の需給、出来高、流動性、板と歩み値、信用残が価格形成に与える影響を学びます。'],
    ['03','チャート分析の基礎','ローソク足、4本値、トレンド、支持線・抵抗線、移動平均線と補助指標を学びます。'],
    ['04','応用チャート分析','チャートパターンとローソク足パターンの読み方を学びます。'],
    ['05','ファンダメンタルズ分析','売上・利益、EPS・PER・PBR、財務三表、決算資料の読み方を学びます。'],
    ['06','市場環境・セクター分析','株価指数、金利、為替、景気、セクターと資金循環、先物・SQとイベントリスクを学びます。'],
    ['07','分析手法・投資スタイル','投資スタイル、分析仮説、条件整理、複数時間軸での検証と検証の作法を学びます。'],
    ['08','リスク・資金管理','リスクリワード、損失額、ドローダウン、資金管理と期待値を学びます。'],
    ['09','企業・投資スタイル分析','企業特性、成長株・割安株、日本株・米国株、企業比較を学びます。'],
    ['10','総合分析・卒業課題','企業・チャート・市場分析を統合し、週次レビュー、シナリオ検証とレポート作成を行います。']
  ];
  const advanced=[
    ['11','企業価値評価・バリュエーション','企業価値と株主価値、評価倍率、DCFなどの評価手法を学びます。'],
    ['12','資本効率・資本配分・収益モデル','ROIC・WACC、経済的利益、資本配分、顧客単位の収益性を学びます。'],
    ['13','利益の質・会計情報の読み解き','会計方針、アクルーアル、キャッシュフロー、注記・セグメント情報を学びます。'],
    ['14','企業価値の源泉・競争優位性','無形資産、競争優位の持続性、財務データによる裏付けを学びます。'],
    ['15','統合分析・前提検証・レポート','分析前提の整合性、証拠の品質、追加調査、総合レポートを学びます。']
  ];
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function enterCourse(){
    document.body.classList.add('ta-route-mode');
    if(typeof switchView==='function')switchView('course');
    course.classList.remove('hidden');
    header.style.display='flex';
    landing.style.display='block';
    course.querySelectorAll('article.lesson').forEach(article=>{
      article.classList.remove('active');
      article.style.display='none';
    });
  }
  function renderCategory(kind){
    const isFoundation=kind==='foundation';
    const list=isFoundation?foundation:advanced;
    const title=isFoundation?'基礎レッスン':'応用レッスン';
    const range=isFoundation?'STAGE 01–10 · 全41レッスン':'テーマ 11–15 · 全5テーマ';
    enterCourse();
    landing.className='card ta-stage-landing ta-catalog-page';
    landing.innerHTML=
      '<div class="eyebrow">LEARNING PATH · '+(isFoundation?'FOUNDATION':'ADVANCED')+'</div>'+
      '<h1>'+title+' <span class="small muted">'+range+'</span></h1>'+
      '<p class="muted">'+(isFoundation?'株式市場の基礎から総合分析まで、10ステージ・全41レッスンを順番に学べます。':'基礎レッスン修了後に進む、企業分析の専門テーマをまとめた5テーマです。')+'</p>'+
      '<div class="ta-catalog-back"><button type="button" data-catalog-home>← コース選択へ戻る</button></div>'+
      '<div class="ta-stage-lessons">'+list.map(item=>
        '<button type="button" data-stage="'+item[0]+'"><b>'+(isFoundation?'STAGE ':'テーマ ')+item[0]+'</b><span>'+esc(item[1])+'</span><small>'+esc(item[2])+'</small><small>レッスンの小項目を見る →</small></button>'
      ).join('')+'</div>'+
      '<p class="small muted">レッスンを選ぶと、そのレッスンの小項目一覧に移動します。小項目を選択すると個別ページが開きます。</p>';
    current.textContent=title+'一覧';
    const crumb=header.querySelector('.ta-route-crumb button:nth-of-type(2)');
    if(crumb){crumb.textContent='コース選択';crumb.onclick=()=>{if(window.TANavigation){window.TANavigation.restoreHome();}else{window.taRouteGo('#home');}};} 
    const action=header.querySelector('.ta-route-actions button');
    if(action){action.textContent='コース選択へ戻る';action.onclick=()=>{if(window.TANavigation){window.TANavigation.restoreHome();}else{window.taRouteGo('#home');}};}
    landing.querySelector('[data-catalog-home]').addEventListener('click',()=>{if(window.TANavigation){window.TANavigation.restoreHome();}else{window.taRouteGo('#home');}});
    landing.querySelectorAll('[data-stage]').forEach(button=>{
      button.addEventListener('click',()=>window.taRouteGo('#stage/'+button.dataset.stage));
    });
    window.scrollTo(0,0);
  }
  function renderFromHash(){
    if(location.hash==='#catalog/foundation'){renderCategory('foundation');return true;}
    if(location.hash==='#catalog/advanced'){renderCategory('advanced');return true;}
    return false;
  }
  window.taRouteGo=function(hash){
    if(hash==='#catalog/foundation'||hash==='#catalog/advanced'){
      if(location.hash===hash){renderFromHash();return;}
      location.hash=hash;
      return;
    }
    previousGo(hash);
  };
  window.addEventListener('hashchange',renderFromHash);
  homeCatalog.querySelectorAll('[data-course-category]').forEach(button=>{
    button.addEventListener('click',()=>window.taRouteGo('#catalog/'+button.dataset.courseCategory));
  });
  if(renderFromHash())return;
})();
