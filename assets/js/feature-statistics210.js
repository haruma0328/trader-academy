
(function(){
 const key='ta_v210_statistics_data_literacy_lab';
 const $=id=>document.getElementById(id);
 const nums=s=>String(s||'').split(/[,\s、，]+/).map(x=>x.trim()).filter(Boolean).map(Number);
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('ja-JP',{maximumFractionDigits:4}):'計算できません';
 function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function stats(){
  const a=nums($('v210Data').value);
  if(a.length<2||a.some(x=>!Number.isFinite(x))){$('v210StatsOutput').textContent='有効な数値を2個以上入力してください。';return;}
  const sorted=[...a].sort((x,y)=>x-y),sum=a.reduce((x,y)=>x+y,0),mean=sum/a.length;
  const median=sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
  const variance=a.reduce((z,x)=>z+(x-mean)**2,0)/a.length;
  $('v210StatsOutput').innerHTML='<b>データ数：</b>'+a.length+'<br><b>平均：</b>'+fmt(mean)+'<br><b>中央値：</b>'+fmt(median)+'<br><b>最小値：</b>'+fmt(sorted[0])+'<br><b>最大値：</b>'+fmt(sorted[sorted.length-1])+'<br><b>範囲：</b>'+fmt(sorted.at(-1)-sorted[0])+'<br><b>母分散：</b>'+fmt(variance)+'<br><b>母標準偏差：</b>'+fmt(Math.sqrt(variance));
 }
 function change(){
  const a=Number($('v210Start').value),b=Number($('v210End').value),m=Number($('v210Months').value);
  if(!Number.isFinite(a)||!Number.isFinite(b)||a===0||!Number.isInteger(m)||m<1){$('v210ChangeOutput').textContent='開始値（0以外）・終了値・1以上の整数の経過月数を入力してください。';return;}
  const r=b/a-1,annual=(1+r)**(12/m)-1;
  $('v210ChangeOutput').innerHTML='<b>期間変化率：</b>'+fmt(r*100)+'%<br><b>複利年率換算：</b>'+fmt(annual*100)+'%<br><span class="small muted">単純な数学的換算です。期間が短い場合や値動きが不規則な場合、代表性には特に注意が必要です。</span>';
 }
 function corr(){
  const x=nums($('v210X').value),y=nums($('v210Y').value);
  if(x.length<2||x.length!==y.length||x.some(v=>!Number.isFinite(v))||y.some(v=>!Number.isFinite(v))){$('v210CorrOutput').textContent='XとYに同じ個数（2個以上）の数値を入力してください。';return;}
  const mx=x.reduce((a,b)=>a+b,0)/x.length,my=y.reduce((a,b)=>a+b,0)/y.length;
  const xx=x.reduce((a,b)=>a+(b-mx)**2,0),yy=y.reduce((a,b)=>a+(b-my)**2,0),xy=x.reduce((a,b,i)=>a+(b-mx)*(y[i]-my),0);
  if(!xx||!yy){$('v210CorrOutput').textContent='どちらかの変数が一定のため、相関係数を計算できません。';return;}
  const r=xy/Math.sqrt(xx*yy);
  $('v210CorrOutput').innerHTML='<b>ピアソンの相関係数：</b>'+fmt(r)+'<br><span class="small muted">この値は入力したサンプル内の線形な関連性を要約します。因果関係、将来の再現性、統計的有意性を単独で示すものではありません。</span>';
 }
 function init(){
  if(!$('v210CalcStats')||$('v210CalcStats').dataset.bound)return;
  $('v210CalcStats').addEventListener('click',stats);
  $('v210UseExample').addEventListener('click',()=>{$('v210Data').value='4, 5, 5, 6, 20';stats();});
  $('v210CalcChange').addEventListener('click',change);
  $('v210Corr').addEventListener('click',corr);
  $('v210Grade').addEventListener('click',()=>{
   const ans=['b','a','b'];let score=0;ans.forEach((v,i)=>{if(document.querySelector('input[name="v210q'+(i+1)+'"]:checked')?.value===v)score++;});
   const explain=['相関は関連性を表します。因果を示すには追加の設計・検証が必要です。','成功例だけを残すと、途中で失敗・退出した対象が見えなくなる生存者バイアスが生じます。','標準偏差は平均からの散らばりの大きさを表します。'];
   $('v210QuizOutput').innerHTML='<b>得点：'+score+'/3</b><ol>'+explain.map(x=>'<li>'+x+'</li>').join('')+'</ol>';
  });
  $('v210Save').addEventListener('click',()=>{
   const data={checks:[...document.querySelectorAll('#v210Checklist input')].map(x=>x.checked),data:$('v210Data').value,x:$('v210X').value,y:$('v210Y').value};
   try{localStorage.setItem(key,JSON.stringify(data));$('v210Status').textContent='この端末のブラウザに保存しました。';}catch(e){$('v210Status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';}
  });
  $('v210Load').addEventListener('click',()=>{
   try{const d=JSON.parse(localStorage.getItem(key)||'null');if(!d){$('v210Status').textContent='保存データがありません。';return;}
    [...document.querySelectorAll('#v210Checklist input')].forEach((x,i)=>x.checked=!!d.checks?.[i]);
    $('v210Data').value=d.data||$('v210Data').value;$('v210X').value=d.x||$('v210X').value;$('v210Y').value=d.y||$('v210Y').value;
    $('v210Status').textContent='保存内容を読み込みました。';
   }catch(e){$('v210Status').textContent='保存内容を読み込めませんでした。';}
  });
  $('v210Export').addEventListener('click',()=>{
   const checks=[...document.querySelectorAll('#v210Checklist input')].filter(x=>x.checked).map(x=>x.value);
   const content=['TRADER ACADEMY｜統計・確率・データリテラシー学習メモ','','記述統計データ：'+$('v210Data').value,'変数X：'+$('v210X').value,'変数Y：'+$('v210Y').value,'','データ品質チェック：',...(checks.length?checks:['（チェックなし）']),'','※架空教材の学習メモです。投資助言・将来予測ではありません。'].join('\n');
   const blob=new Blob([content],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-Data-Literacy-Notes.txt';a.click();URL.revokeObjectURL(url);
  });
  $('v210CalcStats').dataset.bound='1';
  stats();change();corr();
 }
 window.v210Init=init;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
