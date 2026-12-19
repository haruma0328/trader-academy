
let bound179=false;
function cashFlow179Init(){
 if(bound179)return;bound179=true;
 const $=id=>document.getElementById(id),key='ta_v179_cash_flow_working_capital';
 const ids=['cf179Name','cf179Revenue','cf179Cogs','cf179NetIncome','cf179Dep','cf179ArB','cf179ArE','cf179InvB','cf179InvE','cf179ApB','cf179ApE','cf179Cfi','cf179Cff','cf179Days','cf179Insight','cf179Risk','cf179Caveat'];
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('ja-JP',{maximumFractionDigits:1}):'—';
 const num=id=>Number($(id).value);
 const vals=()=>({revenue:num('cf179Revenue'),cogs:num('cf179Cogs'),netIncome:num('cf179NetIncome'),dep:num('cf179Dep'),arB:num('cf179ArB'),arE:num('cf179ArE'),invB:num('cf179InvB'),invE:num('cf179InvE'),apB:num('cf179ApB'),apE:num('cf179ApE'),cfi:num('cf179Cfi'),cff:num('cf179Cff'),days:num('cf179Days')});
 const valid=x=>Object.values(x).every(Number.isFinite)&&x.revenue>0&&x.cogs>0&&x.dep>=0&&x.arB>=0&&x.arE>=0&&x.invB>=0&&x.invE>=0&&x.apB>=0&&x.apE>=0&&x.days>=1&&x.days<=366;
 const state={};
 function row(label,b,e,impact){const tr=document.createElement('tr');[label,fmt(b),fmt(e),fmt(e-b),fmt(impact)].forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.appendChild(td);});return tr;}
 function render(){
  const x=vals(),status=$('cf179InputStatus');
  if(!valid(x)){status.textContent='入力値を確認してください。売上高・売上原価は0より大きく、残高・非資金費用は0以上、日数は1〜366で入力してください。';return false;}
  const dAr=x.arE-x.arB,dInv=x.invE-x.invB,dAp=x.apE-x.apB;
  const cfo=x.netIncome+x.dep-dAr-dInv+dAp;
  const nwcB=x.arB+x.invB-x.apB,nwcE=x.arE+x.invE-x.apE,delta=nwcE-nwcB;
  const cashChange=cfo+x.cfi+x.cff;
  $('cf179Cfo').textContent=fmt(cfo);$('cf179NwcB').textContent=fmt(nwcB);$('cf179NwcE').textContent=fmt(nwcE);$('cf179NwcDelta').textContent=fmt(delta);$('cf179CashChange').textContent=fmt(cashChange);
  $('cf179Direction').textContent=cfo>0?'プラス':cfo<0?'マイナス':'ゼロ';
  $('cf179Explain').textContent='簡易営業CFは '+fmt(cfo)+'。運転資本は '+fmt(delta)+' 増加（正の場合）／減少（負の場合）しました。投資CF・財務CFも含めた簡易現金増減は '+fmt(cashChange)+' です。利益と現金の差は、非資金費用や回収・在庫・支払タイミングなどから生じます。';
  const body=$('cf179Bridge');body.replaceChildren();
  body.appendChild(row('売掛金',x.arB,x.arE,-dAr));body.appendChild(row('棚卸資産',x.invB,x.invE,-dInv));body.appendChild(row('買掛金',x.apB,x.apE,dAp));
  const avgAr=(x.arB+x.arE)/2,avgInv=(x.invB+x.invE)/2,avgAp=(x.apB+x.apE)/2;
  const dso=avgAr/x.revenue*x.days,dio=avgInv/x.cogs*x.days,dpo=avgAp/x.cogs*x.days,ccc=dso+dio-dpo;
  $('cf179Dso').textContent=fmt(dso)+' 日';$('cf179Dio').textContent=fmt(dio)+' 日';$('cf179Dpo').textContent=fmt(dpo)+' 日';$('cf179Ccc').textContent=fmt(ccc)+' 日';
  status.textContent='計算しました。各数値は入力した架空データに基づく簡易計算です。';
  Object.assign(state,{cfo,nwcB,nwcE,delta,cashChange,dso,dio,dpo,ccc});
  return true;
 }
 function snapshot(){const o={};ids.forEach(id=>o[id]=$(id).value);return o;}
 function restore(o){ids.forEach(id=>{if(o&&Object.prototype.hasOwnProperty.call(o,id))$(id).value=o[id];});render();}
 $('cf179Calc').addEventListener('click',render);
 $('cf179Reset').addEventListener('click',()=>{const defaults={cf179Name:'青葉精密（架空企業）',cf179Revenue:1200000,cf179Cogs:720000,cf179NetIncome:90000,cf179Dep:30000,cf179ArB:140000,cf179ArE:190000,cf179InvB:110000,cf179InvE:150000,cf179ApB:80000,cf179ApE:105000,cf179Cfi:-65000,cf179Cff:20000,cf179Days:365};Object.entries(defaults).forEach(([id,v])=>$(id).value=v);['cf179Insight','cf179Risk','cf179Caveat'].forEach(id=>$(id).value='');render();});
 $('cf179Save').addEventListener('click',()=>{if(!render())return;try{localStorage.setItem(key,JSON.stringify(snapshot()));$('cf179SaveStatus').textContent='この端末のブラウザーに保存しました。';}catch(e){$('cf179SaveStatus').textContent='保存できませんでした。ブラウザー設定を確認してください。';}});
 $('cf179Load').addEventListener('click',()=>{try{const raw=localStorage.getItem(key);if(!raw){$('cf179SaveStatus').textContent='保存データはありません。';return;}restore(JSON.parse(raw));$('cf179SaveStatus').textContent='保存内容を読み込みました。';}catch(e){$('cf179SaveStatus').textContent='保存内容を読み込めませんでした。';}});
 $('cf179Export').addEventListener('click',()=>{if(!render())return;const x=vals();const lines=['TRADER ACADEMY 学習レポート','企業名: '+$('cf179Name').value,'売上高: '+fmt(x.revenue),'売上原価: '+fmt(x.cogs),'当期純利益: '+fmt(x.netIncome),'非資金費用: '+fmt(x.dep),'営業CF（簡易）: '+fmt(state.cfo),'運転資本（期首）: '+fmt(state.nwcB),'運転資本（期末）: '+fmt(state.nwcE),'運転資本増減: '+fmt(state.delta),'投資CF: '+fmt(x.cfi),'財務CF: '+fmt(x.cff),'現金増減（簡易）: '+fmt(state.cashChange),'DSO: '+fmt(state.dso)+'日','DIO: '+fmt(state.dio)+'日','DPO: '+fmt(state.dpo)+'日','CCC: '+fmt(state.ccc)+'日','気づき: '+$('cf179Insight').value,'追加論点: '+$('cf179Risk').value,'計算の前提・限界: '+$('cf179Caveat').value,'','注意: 架空データを使った教育用の簡易モデルです。実在企業の予測・投資判断には使用できません。'];const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-cashflow-study.txt';a.click();URL.revokeObjectURL(url);$('cf179SaveStatus').textContent='TXTファイルを出力しました。';});
 $('cf179Grade').addEventListener('click',()=>{const answers=['a','b','c','a','b'];let score=0,missing=0;answers.forEach((v,i)=>{const el=document.querySelector('input[name="cf179q'+(i+1)+'"]:checked');if(!el)missing++;else if(el.value===v)score++;});$('cf179QuizResult').textContent=missing?'未回答が '+missing+' 問あります。':'正解 '+score+' / 5 問。利益と現金の違いを、自分の言葉でも説明してみましょう。';});
 render();
}
