
function v194Num(id){const e=document.getElementById(id);return e?Number(e.value):NaN}
function v194Fmt(n){return Number.isFinite(n)?n.toLocaleString('ja-JP',{maximumFractionDigits:2}):'—'}
function v194CalcCashQuality(){
 const ni=v194Num('v194-net-income'),cfo=v194Num('v194-cfo'),box=document.getElementById('v194-cash-quality-result');
 if(!Number.isFinite(ni)||!Number.isFinite(cfo)){box.textContent='有効な数値を入力してください。';return}
 const gap=ni-cfo,ratio=ni>0?cfo/ni*100:null;
 box.textContent='純利益：'+v194Fmt(ni)+' 百万円\\n営業キャッシュフロー：'+v194Fmt(cfo)+' 百万円\\n純利益 − 営業CF：'+v194Fmt(gap)+' 百万円\\n営業CF／純利益：'+(ratio===null?'参考比率の算出対象外（純利益が0以下）':v194Fmt(ratio)+'%')+'\\n\\n※差額の原因は運転資本・非現金費用・税金支払・一時要因などに分解して確認します。';
}
function v194CalcAccrual(){
 const ni=v194Num('v194-accrual-ni'),cfo=v194Num('v194-accrual-cfo'),begin=v194Num('v194-assets-begin'),end=v194Num('v194-assets-end'),box=document.getElementById('v194-accrual-result');
 if([ni,cfo,begin,end].some(x=>!Number.isFinite(x))||begin<0||end<0||(begin+end)<=0){box.textContent='有効な数値を入力してください。総資産は0以上で、期首・期末の合計は0より大きい必要があります。';return}
 const accrual=ni-cfo,avg=(begin+end)/2,ratio=accrual/avg*100;
 box.textContent='簡易総アクルーアル：'+v194Fmt(accrual)+' 百万円\\n平均総資産：'+v194Fmt(avg)+' 百万円\\n簡易アクルーアル比率：'+v194Fmt(ratio)+'%\\n\\n※純利益と営業CFの差を平均総資産で割る教材用の簡略指標です。単独で会計処理の適否を判定しません。';
}
function v194UpdateChecklist(){
 const ids=['v194-check1','v194-check2','v194-check3','v194-check4','v194-check5'];
 const done=ids.filter(id=>document.getElementById(id).checked).length;
 document.getElementById('v194-checklist-result').textContent='確認済み：'+done+' / '+ids.length+' 項目\\n'+(done===ids.length?'すべての確認項目に目を通しました。実際の分析では根拠資料と複数期間の確認も大切です。':'未確認の項目も含め、注記・数値・事業背景を組み合わせて確認しましょう。');
}
function v194GradeQuiz(){
 const ans={v194q1:'a',v194q2:'a',v194q3:'b',v194q4:'b',v194q5:'a'};let score=0;
 Object.entries(ans).forEach(([n,a])=>{const e=document.querySelector('input[name="'+n+'"]:checked');if(e&&e.value===a)score++});
 document.getElementById('v194-quiz-result').textContent='正解：'+score+' / 5\\n'+(score===5?'全問正解です。利益と現金、会計方針の関係を整理できています。':'各設問を見直し、利益の質と会計上の見積もりの考え方を復習しましょう。')+'\\n\\n学習理解度の確認であり、投資能力や将来成果を示すものではありません。';
}
function v194Payload(){
 const ids=['v194-net-income','v194-cfo','v194-accrual-ni','v194-accrual-cfo','v194-assets-begin','v194-assets-end','v194-case-memo','v194-memo'],d={};
 ids.forEach(id=>{const e=document.getElementById(id);if(e)d[id]=e.value});
 d.checks={};for(let i=1;i<=5;i++)d.checks['v194-check'+i]=document.getElementById('v194-check'+i).checked;
 d.answers={};for(let i=1;i<=5;i++){const e=document.querySelector('input[name="v194q'+i+'"]:checked');d.answers['v194q'+i]=e?e.value:''}return d;
}
function v194Save(){try{localStorage.setItem('ta_v194_earnings_quality_lab',JSON.stringify(v194Payload()));document.getElementById('v194-status').textContent='このブラウザーに学習データを保存しました。';}catch(e){document.getElementById('v194-status').textContent='保存できませんでした。';}}
function v194Load(){try{const d=JSON.parse(localStorage.getItem('ta_v194_earnings_quality_lab')||'null');if(!d){document.getElementById('v194-status').textContent='保存データはありません。';return}Object.keys(d).forEach(k=>{if(k==='answers'||k==='checks')return;const e=document.getElementById(k);if(e)e.value=d[k]});if(d.checks)Object.entries(d.checks).forEach(([id,v])=>{const e=document.getElementById(id);if(e)e.checked=!!v});if(d.answers)Object.entries(d.answers).forEach(([n,v])=>{if(v){const e=document.querySelector('input[name="'+n+'"][value="'+v+'"]');if(e)e.checked=true}});v194UpdateChecklist();document.getElementById('v194-status').textContent='保存データを読み込みました。';}catch(e){document.getElementById('v194-status').textContent='読み込みに失敗しました。';}}
function v194Export(){const d=v194Payload(),lines=['TRADER ACADEMY 学習メモ','利益の質・会計方針・アクルーアル分析ラボ','',...Object.entries(d).filter(([k])=>k!=='answers'&&k!=='checks').map(([k,v])=>k+': '+v),'','チェックリスト：',...Object.entries(d.checks).map(([k,v])=>k+': '+(v?'確認済み':'未確認')),'','理解度チェック回答：',...Object.entries(d.answers).map(([k,v])=>k+': '+(v||'未回答')),'','教育目的の例示であり、投資助言・売買推奨ではありません。'];const blob=new Blob([lines.join('\\n')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-earnings-quality-notes.txt';a.click();URL.revokeObjectURL(url);}
function initQuality194(){if(!window.v194Initialized){window.v194Initialized=true;v194CalcCashQuality();v194CalcAccrual();v194UpdateChecklist();document.querySelectorAll('#quality194 input[type=checkbox]').forEach(e=>e.addEventListener('change',v194UpdateChecklist));}}
