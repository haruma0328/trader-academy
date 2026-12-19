
(function(){
 const memoKey='ta_v215_market_structure_memo';
 const $=id=>document.getElementById(id);
 function init(){
  if(!$('v215Calc')||$('v215Calc').dataset.bound)return;
  $('v215Calc').addEventListener('click',()=>{
   const bid=Number($('v215Bid').value),ask=Number($('v215Ask').value);
   if(!Number.isFinite(bid)||!Number.isFinite(ask)||bid<=0||ask<=0||ask<bid){
    $('v215SpreadResult').textContent='入力を確認してください。価格は正の数で、売り気配は買い気配以上にしてください。';return;
   }
   const spread=ask-bid,mid=(ask+bid)/2,ratio=mid?spread/mid*100:0;
   $('v215SpreadResult').textContent='スプレッド：'+spread.toFixed(4)+' ／ 中間値：'+mid.toFixed(4)+' ／ 中間値比：'+ratio.toFixed(3)+'%';
  });
  $('v215ImpactCalc').addEventListener('click',()=>{
   const order=Number($('v215Order').value),depth=Number($('v215Depth').value);
   if(!Number.isFinite(order)||!Number.isFinite(depth)||order<=0||depth<=0||order>100000||depth>100000){
    $('v215ImpactResult').textContent='1以上100,000以下の数値を入力してください。';return;
   }
   const ratio=order/depth*100;
   $('v215ImpactResult').textContent='仮想注文規模 ÷ 市場の厚み：'+ratio.toFixed(2)+'%。これは概念理解用の比率で、実際の価格変化率ではありません。';
  });
  $('v215Grade').addEventListener('click',()=>{
   const correct=['b','b','b'];let score=0;
   correct.forEach((a,i)=>{if(document.querySelector('input[name="v215q'+(i+1)+'"]:checked')?.value===a)score++;});
   const notes=[
    'スプレッドは最良売り気配と最良買い気配の差です。',
    '売買高だけで流動性は判断できません。スプレッドや板の厚みなども確認します。',
    '表示された注文は変更・取消されることがあり、約定を保証しません。'
   ];
   $('v215QuizResult').innerHTML='<b>得点：'+score+'/3</b><ol>'+notes.map(x=>'<li>'+x+'</li>').join('')+'</ol>';
  });
  $('v215Save').addEventListener('click',()=>{
   try{localStorage.setItem(memoKey,$('v215Memo').value);$('v215Status').textContent='この端末のブラウザに保存しました。';}
   catch(e){$('v215Status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';}
  });
  $('v215Load').addEventListener('click',()=>{
   try{const v=localStorage.getItem(memoKey);if(v===null){$('v215Status').textContent='保存データがありません。';return;}
    $('v215Memo').value=v;$('v215Status').textContent='保存内容を読み込みました。';}
   catch(e){$('v215Status').textContent='保存内容を読み込めませんでした。';}
  });
  $('v215Export').addEventListener('click',()=>{
   const blob=new Blob(['TRADER ACADEMY｜市場構造学習メモ\n\n'+$('v215Memo').value+'\n\n※教育用メモです。投資助言ではありません。'],{type:'text/plain;charset=utf-8'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-Market-Structure-Notes.txt';a.click();URL.revokeObjectURL(url);
  });
  $('v215Calc').dataset.bound='1';
 }
 window.v215Init=init;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
