
/* TRADER ACADEMY: income taxes and deferred tax */
const v136Key='ta_v136_tax_effects';
const v136Fields=['v136f1','v136f2','v136f3','v136f4','v136f5','v136f6','v136f7','v136f8'];
function v136Init(){v136Load();}
function v136Num(id){const n=Number(document.getElementById(id).value);return Number.isFinite(n)?n:0;}
function v136Fmt(n){return Number(n).toLocaleString('ja-JP',{maximumFractionDigits:2});}
function v136Calc(){
 const diff=v136Num('v136Diff'),rate=v136Num('v136Rate'),type=document.getElementById('v136Type').value,recover=document.getElementById('v136Recover').value;
 if(diff<0||rate<0||rate>100){document.getElementById('v136CalcResult').textContent='差異額は0以上、税率は0〜100%で入力してください。';return;}
 const amount=diff*rate/100;
 const label=type==='dta'?'繰延税金資産の概念例':'繰延税金負債の概念例';
 document.getElementById('v136CalcResult').innerHTML='<b>'+label+'</b><p>一時差異：'+v136Fmt(diff)+' 万円</p><p>仮の税率：'+v136Fmt(rate)+'%</p><p>単純計算値：'+v136Fmt(amount)+' 万円</p><p>回収可能性の検討状況：'+recover+'</p><p class="muted">これは単純計算です。DTAの場合は回収可能性などの検討が必要であり、表示値がそのまま計上額になるわけではありません。DTLも適用基準や例外規定等の確認が必要です。</p>';
}
function v136RateCalc(){
 const pretax=v136Num('v136Pretax'),tax=v136Num('v136TaxExpense');
 if(pretax===0){document.getElementById('v136RateResult').textContent='税引前利益が0のため、実効税率を算出できません。';return;}
 const rate=tax/pretax*100;
 document.getElementById('v136RateResult').innerHTML='<b>単純計算の実効税率：'+v136Fmt(rate)+'%</b><p>税金費用 ÷ 税引前利益 × 100</p><p class="muted">税引前利益がマイナスの場合や税金費用の範囲が異なる場合、解釈には特に注意が必要です。企業の開示定義を確認してください。</p>';
}
function v136Reset(){[['v136Diff',500],['v136Rate',30]].forEach(x=>document.getElementById(x[0]).value=x[1]);document.getElementById('v136Type').value='dta';document.getElementById('v136Recover').value='未検討';v136Calc();}
function v136Read(){const d={};v136Fields.forEach(id=>d[id]=document.getElementById(id).value);return d;}
function v136Save(){try{localStorage.setItem(v136Key,JSON.stringify(v136Read()));document.getElementById('v136Status').textContent='このブラウザに保存しました。';}catch(e){document.getElementById('v136Status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';}}
function v136Load(){try{const raw=localStorage.getItem(v136Key);if(!raw){document.getElementById('v136Status').textContent='保存データはありません。';return;}const d=JSON.parse(raw);v136Fields.forEach(id=>{if(typeof d[id]==='string')document.getElementById(id).value=d[id];});document.getElementById('v136Status').textContent='保存内容を読み込みました。';}catch(e){document.getElementById('v136Status').textContent='保存データを読み込めませんでした。';}}
function v136Clear(){v136Fields.forEach(id=>document.getElementById(id).value='');try{localStorage.removeItem(v136Key);}catch(e){}document.getElementById('v136Status').textContent='入力とこの教材の保存データを消去しました。';}
function v136Export(){const d=v136Read(),labels=['税引前利益と税金費用の推移','実効税率と税率調整の主な要因','永久差異・一時差異の主な内容','繰延税金資産・負債の増減','繰延税金資産の回収可能性に関する開示','繰越欠損金・税率変更・税制要因','税金費用と実際の納税支出の差','不明点・追加資料・慎重な暫定まとめ'];const body=labels.map((x,i)=>x+'\\n'+(d[v136Fields[i]]||'（未入力）')).join('\\n\\n');const content='TRADER ACADEMY｜税効果会計・税金分析ワークシート\\n架空データを用いた学習用資料／税務・投資助言ではありません\\n\\n'+body;const blob=new Blob([content],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-tax-analysis.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function v136Grade(){const correct=[1,1,0,1,0],explain=['会計基準と税法のルールの違いなどで、会計利益と課税所得は異なる場合があります。','永久差異は将来も解消しない差異であり、一時差異とは区別されます。','将来課税所得などを踏まえた回収可能性の検討が重要です。','税率調整表、注記、過年度推移など複数の情報を確認します。','税金費用と実際の支払は計上時期や中間納付などで異なる場合があります。'];let score=0;for(let i=1;i<=5;i++){const a=document.querySelector('input[name="v136q'+i+'"]:checked');const ok=!!a&&Number(a.value)===correct[i-1];if(ok)score++;document.getElementById('v136e'+i).textContent=(ok?'正解：':'確認：')+explain[i-1];}document.getElementById('v136QuizResult').textContent='5問中 '+score+' 問正解。これは学習内容の確認であり、実際の税務・会計判断能力や投資判断能力を証明するものではありません。';}
function v136QuizReset(){document.querySelectorAll('#v136Quiz input').forEach(x=>x.checked=false);for(let i=1;i<=5;i++)document.getElementById('v136e'+i).textContent='';document.getElementById('v136QuizResult').textContent='';}
