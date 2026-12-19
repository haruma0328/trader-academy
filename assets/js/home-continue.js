(function(){
  "use strict";
  var button=document.getElementById('taContinueButton');
  var label=document.getElementById('taContinueLabel');
  var progress=document.getElementById('taContinueProgress');
  var fill=document.getElementById('taContinueBarFill');
  if(!button||!label||!progress)return;
  var catalog=window.TA_CURRICULUM_LESSON_CATALOG||[];
  var total=catalog.length||41;
  function readDone(){
    try{
      var done=JSON.parse(localStorage.getItem('ta_v14_done')||'[]');
      return Array.isArray(done)?done:[];
    }catch(e){return [];}
  }
  function render(){
    var done=readDone();
    var doneCount=catalog.filter(function(x){return done.indexOf(x.target)>=0;}).length;
    var next=catalog.find(function(x){return done.indexOf(x.target)<0;});
    progress.textContent='進捗 '+doneCount+' / '+total+' レッスン';
    if(fill)fill.style.width=(total?Math.round(doneCount/total*100):0)+'%';
    if(!next){
      label.textContent='全'+total+'レッスン完了';
      button.textContent='復習・卒業課題へ →';
      button.dataset.route='#home';
      button.dataset.view='review';
      return;
    }
    delete button.dataset.view;
    button.dataset.route='#lesson/'+next.stage+'-'+next.num;
    if(doneCount===0){
      label.textContent='学習を始める';
      button.textContent='レッスン'+next.num+'から始める →';
    }else{
      label.textContent='続きから学ぶ';
      button.textContent='レッスン'+next.num+'「'+next.label.replace(/^\d{2}\s+/,'')+'」へ →';
    }
  }
  button.addEventListener('click',function(){
    if(button.dataset.view&&typeof switchView==='function'){switchView(button.dataset.view);return;}
    var route=button.dataset.route||'#lesson/01-01';
    if(typeof window.taRouteGo==='function')window.taRouteGo(route);
    else location.hash=route;
  });
  render();
  window.addEventListener('hashchange',render);
  window.addEventListener('storage',render);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)render();});
})();

(function(){
  "use strict";
  var btn=document.createElement('button');
  btn.type='button';
  btn.className='ta-back-to-top';
  btn.textContent='↑ トップへ';
  btn.setAttribute('aria-label','ページの先頭へ戻る');
  btn.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'});});
  document.body.appendChild(btn);
  var ticking=false;
  function update(){
    btn.classList.toggle('show',window.scrollY>600);
    ticking=false;
  }
  window.addEventListener('scroll',function(){
    if(!ticking){ticking=true;window.requestAnimationFrame(update);}
  },{passive:true});
  update();
})();
