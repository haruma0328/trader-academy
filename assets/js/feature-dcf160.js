
let d160Bound=false;
function dcf160Init(){
 if(d160Bound)return;d160Bound=true;
 const $=id=>document.getElementById(id),n=id=>Number($(id).value);
 const f=x=>Number.isFinite(x)?x.toLocaleString('ja-JP',{maximumFractionDigits:2}):'—';
 let last=null;
 function model(fcf,growth,wacc,tg,netDebt){
  if(![fcf,growth,wacc,tg,netDebt].every(Number.isFinite)||fcf<=0||wacc<=0||tg<0||tg>=wacc)return null;
  const cash=[],pv=[];
  for(let y=1;y<=5;y++){const cf=fcf*Math.pow(1+growth/100,y-1);cash.push(cf);pv.push(cf/Math.pow(1+wacc/100,y));}
  const terminal=cash[4]*(1+tg/100)/((wacc-tg)/100);
  const pvTerminal=terminal/Math.pow(1+wacc/100,5);
  const explicit=pv.reduce((a,b)=>a+b,0),ev=explicit+pvTerminal;
  return {cash,pv,terminal,pvTerminal,explicit,ev,equity:ev-netDebt,tvRatio:ev!==0?pvTerminal/ev*100:null};
 }
 function read(){return model(n('d160Fcf'),n('d160Growth'),n('d160Wacc'),n('d160TerminalGrowth'),n('d160NetDebt'));}
 function calculate(){
  const m=read();
  if(!m){$('d160Output').textContent='入力値を確認してください。FCFFは0より大きく、WACCは0より大きく、永続成長率は0以上かつWACC未満にしてください。';$('d160TvExplain').textContent='有効なDCF計算後に表示します。';last=null;return;}
  last=m;
  const rows=m.cash.map((cf,i)=>'<tr><td>'+ (i+1)+'年目</td><td>'+f(cf)+'</td><td>'+f(m.pv[i])+'</td></tr>').join('');
  $('d160Output').innerHTML='<strong>簡便企業価値：'+f(m.ev)+'</strong><br>明示的予測期間の現在価値：'+f(m.explicit)+'<br>ターミナルバリュー（5年目時点）：'+f(m.terminal)+'<br>ターミナルバリューの現在価値：'+f(m.pvTerminal)+'<br>ネットデット等控除後の簡便株主価値：<strong>'+f(m.equity)+'</strong><table><thead><tr><th>期間</th><th>FCFF</th><th>現在価値</th></tr></thead><tbody>'+rows+'</tbody></table><div class="d160-muted">各金額は同一の任意通貨単位。税・リース・非事業用資産等の個別調整は簡略化しています。</div>';
  $('d160TvExplain').innerHTML='ターミナルバリュー現在価値の構成比：<strong>'+ (m.tvRatio===null?'算定不可':f(m.tvRatio)+'％')+'</strong><br><span class="d160-muted">企業価値に占める割合の簡便計算です。比率のみで評価の適否は判断できません。</span>';
 }
 $('d160Calc').addEventListener('click',calculate);
 ['d160Fcf','d160Growth','d160Wacc','d160TerminalGrowth','d160NetDebt'].forEach(id=>$(id).addEventListener('change',()=>{last=null;$('d160SensitivityOut').textContent='入力値が変更されました。再計算後に感応度表を作成してください。';}));
 $('d160Sensitivity').addEventListener('click',()=>{
  const base=read(),ws=n('d160WaccStep'),gs=n('d160GStep');
  if(!base||!Number.isFinite(ws)||!Number.isFinite(gs)||ws<=0||gs<=0||ws>5||gs>5){$('d160SensitivityOut').textContent='先に有効なDCFを計算し、変化幅を0より大きく5ポイント以下で入力してください。';return;}
  const w0=n('d160Wacc'),g0=n('d160TerminalGrowth');
  const wvals=[w0-ws,w0,w0+ws],gvals=[g0-gs,g0,g0+gs];
  let table='<table><thead><tr><th>WACC ＼ 永続成長率</th>'+gvals.map(x=>'<th>'+f(x)+'％</th>').join('')+'</tr></thead><tbody>';
  wvals.forEach(w=>{table+='<tr><th>'+f(w)+'％</th>';gvals.forEach(g=>{const m=model(n('d160Fcf'),n('d160Growth'),w,g,n('d160NetDebt'));table+='<td>'+(m?f(m.ev):'対象外')+'</td>';});table+='</tr>';});
  table+='</tbody></table><div class="d160-muted">表の数値は企業価値の簡便モデルです。「対象外」はWACC・永続成長率の条件を満たさない組み合わせです。</div>';
  $('d160SensitivityOut').innerHTML=table;
 });
 function count(){const c=$('d160Checks').querySelectorAll('input:checked').length;$('d160CheckCount').textContent='確認済み：'+c+' / 8';}
 $('d160Checks').addEventListener('change',count);
 const fields=['d160Target','d160Period','d160Assumption','d160Risk','d160Notes'],key='ta_v160_dcf_assumptions';
 const data=()=>{const o={};fields.forEach(id=>o[id]=$(id).value);return o;};
 try{const o=JSON.parse(localStorage.getItem(key)||'{}');fields.forEach(id=>{if(typeof o[id]==='string')$(id).value=o[id];});}catch(e){}
 $('d160Save').addEventListener('click',()=>{try{localStorage.setItem(key,JSON.stringify(data()));$('d160SaveStatus').textContent='保存しました（このブラウザー内のみ）。';}catch(e){$('d160SaveStatus').textContent='保存できませんでした。ブラウザーの保存設定を確認してください。';}});
 $('d160Export').addEventListener('click',()=>{
  const o=data(),txt=['TRADER ACADEMY｜DCF前提検証ワークシート','対象：'+o.d160Target,'期間：'+o.d160Period,'主要な前提：'+o.d160Assumption,'感応度・懸念点：'+o.d160Risk,'考察：'+o.d160Notes,'','学習用メモ。架空データと簡便モデルを使用。実在企業の価値評価・売買判断には使用しないこと。'].join('\\n');
  const blob=new Blob([txt],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-DCF-worksheet.txt';a.click();URL.revokeObjectURL(url);
 });
 $('d160Grade').addEventListener('click',()=>{
  let score=0;const qs=[...$('d160Quiz').querySelectorAll('.d160-q')];
  qs.forEach(q=>{const chosen=q.querySelector('input:checked'),ok=chosen&&Number(chosen.value)===Number(q.dataset.answer);if(ok)score++;const ex=q.querySelector('[data-explain]');ex.textContent=(ok?'正解：':'解説：')+ex.dataset.explain;});
  $('d160QuizResult').textContent='結果：'+score+' / 5問正解。理解度の振り返り用であり、実務能力や投資成果を証明するものではありません。';
 });
 count();calculate();
}
