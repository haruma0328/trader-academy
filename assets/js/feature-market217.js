
(function(){
 const key='ta_v217_market_comparison_notes';
 const $=id=>document.getElementById(id);
 function init(){
  if(!$('v217Convert')||$('v217Convert').dataset.bound)return;
  $('v217Convert').addEventListener('click',()=>{
   const amount=Number($('v217Amount').value),rate=Number($('v217Rate').value);
   if(!Number.isFinite(amount)||!Number.isFinite(rate)||amount<0||rate<=0){
    $('v217ConvertResult').textContent='金額は0以上、換算レートは0より大きい数値を入力してください。';return;
   }
   const result=amount*rate;
   $('v217ConvertResult').textContent='換算結果：'+result.toLocaleString('ja-JP',{maximumFractionDigits:2})+' 百万円（入力された架空レートによる計算）';
  });
  $('v217Grade').addEventListener('click',()=>{
   const answers=['b','b','b','b'];let score=0;
   answers.forEach((a,i)=>{if(document.querySelector('input[name="v217q'+(i+1)+'"]:checked')?.value===a)score++;});
   const notes=[
    '通貨だけでなく、決算期・会計基準・事業構成などもそろえて比較します。',
    '米国東部時間を確認し、夏時間・標準時間の切り替えに注意します。',
    '指数は構成銘柄や算出方法が異なるため、対象範囲を確認します。',
    '資料名が違っても、目的と内容を確認すれば共通の観点で比較できます。'
   ];
   $('v217QuizResult').innerHTML='<b>得点：'+score+'/4</b><ol>'+notes.map(x=>'<li>'+x+'</li>').join('')+'</ol>';
  });
  const fields=['v217Compare','v217Japan','v217Us','v217Caveat'];
  $('v217Save').addEventListener('click',()=>{
   const data={};fields.forEach(id=>data[id]=$(id).value);
   try{localStorage.setItem(key,JSON.stringify(data));$('v217Status').textContent='比較ノートをこの端末のブラウザに保存しました。';}
   catch(e){$('v217Status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';}
  });
  $('v217Load').addEventListener('click',()=>{
   try{const data=JSON.parse(localStorage.getItem(key)||'null');if(!data){$('v217Status').textContent='保存データがありません。';return;}
    fields.forEach(id=>$(id).value=typeof data[id]==='string'?data[id]:'');
    $('v217Status').textContent='保存した比較ノートを読み込みました。';
   }catch(e){$('v217Status').textContent='保存内容を読み込めませんでした。';}
  });
  $('v217Export').addEventListener('click',()=>{
   const labels=['比較したいテーマ','日本側で確認した事実・資料','米国側で確認した事実・資料','比較上の注意点・未確認事項'];
   const lines=['TRADER ACADEMY｜日本株・米国株 比較ノート',''];
   fields.forEach((id,i)=>lines.push(labels[i]+'：',$(id).value,''));
   lines.push('※教育用ノートです。個別の投資助言ではありません。');
   const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-Market-Comparison.txt';a.click();URL.revokeObjectURL(url);
  });
  $('v217Convert').dataset.bound='1';
 }
 window.v217Init=init;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
