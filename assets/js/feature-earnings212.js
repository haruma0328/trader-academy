
(function(){
 const key='ta_v212_earnings_surprise_expectations_lab';
 const $=id=>document.getElementById(id);
 const number=id=>Number($(id).value);
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('ja-JP',{maximumFractionDigits:2}):'—';
 function calc(){
  const pairs=[
   {name:'売上高',e:number('v212SalesExpected'),a:number('v212SalesActual')},
   {name:'営業利益',e:number('v212ProfitExpected'),a:number('v212ProfitActual')}
  ];
  if(pairs.some(x=>!Number.isFinite(x.e)||!Number.isFinite(x.a)||x.e<0||x.a<0)){
   $('v212SurpriseOutput').textContent='0以上の有効な数値を入力してください。';return;
  }
  const lines=pairs.map(x=>{
   const diff=x.a-x.e,rate=x.e===0?'予想値が0のため算出不可':fmt(diff/x.e*100)+'%';
   return '<b>'+x.name+'：</b>差額 '+fmt(diff)+' 百万円 ／ 乖離率 '+rate;
  });
  $('v212SurpriseOutput').innerHTML=lines.join('<br>')+'<br><span class="small muted">この比較は入力した予想値を基準とする単純計算です。予想の信頼性、業績の持続性、財務全体の評価は別途確認が必要です。</span>';
 }
 function init(){
  if(!$('v212CalcSurprise')||$('v212CalcSurprise').dataset.bound)return;
  $('v212CalcSurprise').addEventListener('click',calc);
  $('v212CaseGrade').addEventListener('click',()=>{
   const a=document.querySelector('input[name="v212case"]:checked')?.value;
   $('v212CaseOutput').textContent=a==='b'
    ?'正解です。利益の予想比だけで結論を出さず、利益の内訳・運転資本・キャッシュフロー・会社見通しを合わせて点検することが重要です。'
    :'もう一度考えてみましょう。決算は複数の指標と将来見通しを組み合わせ、利益の質や一時要因も確認して読み解きます。';
  });
  $('v212Save').addEventListener('click',()=>{
   const data={checks:[...document.querySelectorAll('#v212Checklist input')].map(x=>x.checked)};
   try{localStorage.setItem(key,JSON.stringify(data));$('v212Status').textContent='この端末のブラウザに保存しました。';}
   catch(e){$('v212Status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';}
  });
  $('v212Load').addEventListener('click',()=>{
   try{const d=JSON.parse(localStorage.getItem(key)||'null');if(!d){$('v212Status').textContent='保存データがありません。';return;}
    [...document.querySelectorAll('#v212Checklist input')].forEach((x,i)=>x.checked=!!d.checks?.[i]);
    $('v212Status').textContent='保存内容を読み込みました。';
   }catch(e){$('v212Status').textContent='保存内容を読み込めませんでした。';}
  });
  $('v212Export').addEventListener('click',()=>{
   const done=[...document.querySelectorAll('#v212Checklist input')].filter(x=>x.checked).map(x=>x.value);
   const content=['TRADER ACADEMY｜決算サプライズ・市場期待学習メモ','','チェック済み項目：',...(done.length?done:['（チェックなし）']),'','重要ポイント：実績・市場予想・会社予想を区別し、利益の質、キャッシュフロー、一時要因、将来見通しを合わせて確認する。','','※架空教材の学習メモです。投資助言・株価予測ではありません。'].join('\n');
   const blob=new Blob([content],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-Earnings-Notes.txt';a.click();URL.revokeObjectURL(url);
  });
  $('v212CalcSurprise').dataset.bound='1';
  calc();
 }
 window.v212Init=init;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
