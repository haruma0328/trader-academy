
function v192Num(id){const el=document.getElementById(id);return el?Number(el.value):NaN}
function v192Fmt(n){return Number.isFinite(n)?n.toLocaleString('ja-JP',{maximumFractionDigits:2}):'—'}
function v192CalcROIC(){
 const nopat=v192Num('v192-nopat'),capital=v192Num('v192-capital'),wacc=v192Num('v192-wacc'),box=document.getElementById('v192-roic-result');
 if(![nopat,capital,wacc].every(Number.isFinite)||capital<=0||wacc<0){box.textContent='NOPATは数値、投下資本は0より大きい数値、WACCは0%以上で入力してください。';return}
 const roic=nopat/capital*100,spread=roic-wacc,economic=nopat-capital*wacc/100;
 box.textContent='ROIC（簡略値）：'+v192Fmt(roic)+'%\\nWACC：'+v192Fmt(wacc)+'%\\nROIC − WACC：'+v192Fmt(spread)+'ポイント\\n経済的利益（概算）：'+v192Fmt(economic)+' 百万円\\n\\n※入力した架空データによる機械的な計算です。単年度の数値だけで企業の価値や経営の良否を断定できません。';
}
function v192CalcIncremental(){
 const cap=v192Num('v192-incremental-capital'),nopat=v192Num('v192-incremental-nopat'),wacc=v192Num('v192-incremental-wacc'),box=document.getElementById('v192-incremental-result');
 if(![cap,nopat,wacc].every(Number.isFinite)||cap<=0||wacc<0){box.textContent='追加投資額は0より大きく、WACCは0%以上の有効な数値を入力してください。';return}
 const roic=nopat/cap*100;
 box.textContent='増分ROIC（簡略値）：'+v192Fmt(roic)+'%\\n比較用WACC：'+v192Fmt(wacc)+'%\\n差：'+v192Fmt(roic-wacc)+'ポイント\\n\\nこの値は追加NOPATと追加投資額だけを使った単純計算です。投資期間やキャッシュフローの時期、リスク等は反映していません。';
}
function v192GradeQuiz(){
 const ans={v192q1:'b',v192q2:'a',v192q3:'b',v192q4:'b',v192q5:'b'};let score=0;
 Object.entries(ans).forEach(([n,a])=>{const x=document.querySelector('input[name="'+n+'"]:checked');if(x&&x.value===a)score++});
 document.getElementById('v192-quiz-result').textContent='正解：'+score+' / 5\\n'+(score===5?'全問正解です。資本効率と資本配分の基本を整理できています。':'解説と各設問を見直し、ROIC・WACC・資本配分の関係を復習しましょう。')+'\\n\\n学習理解度の確認であり、投資能力や将来成果を示すものではありません。';
}
function v192Payload(){
 const ids=['v192-nopat','v192-capital','v192-wacc','v192-incremental-capital','v192-incremental-nopat','v192-incremental-wacc','v192-case-memo','v192-memo'];const d={};
 ids.forEach(id=>{const e=document.getElementById(id);if(e)d[id]=e.value});
 d.answers={};for(let i=1;i<=5;i++){const e=document.querySelector('input[name="v192q'+i+'"]:checked');d.answers['v192q'+i]=e?e.value:''}return d;
}
function v192Save(){try{localStorage.setItem('ta_v192_capital_allocation_lab',JSON.stringify(v192Payload()));document.getElementById('v192-status').textContent='このブラウザーに学習データを保存しました。';}catch(e){document.getElementById('v192-status').textContent='保存できませんでした。';}}
function v192Load(){try{const d=JSON.parse(localStorage.getItem('ta_v192_capital_allocation_lab')||'null');if(!d){document.getElementById('v192-status').textContent='保存データはありません。';return}Object.keys(d).forEach(k=>{if(k==='answers')return;const e=document.getElementById(k);if(e)e.value=d[k]});if(d.answers)Object.entries(d.answers).forEach(([n,v])=>{if(v){const e=document.querySelector('input[name="'+n+'"][value="'+v+'"]');if(e)e.checked=true}});document.getElementById('v192-status').textContent='保存データを読み込みました。';}catch(e){document.getElementById('v192-status').textContent='読み込みに失敗しました。';}}
function v192Export(){const d=v192Payload(),lines=['TRADER ACADEMY 学習メモ','資本配分・ROIC・WACC分析ラボ','',...Object.entries(d).filter(([k])=>k!=='answers').map(([k,v])=>k+': '+v),'','理解度チェック回答：',...Object.entries(d.answers).map(([k,v])=>k+': '+(v||'未回答')),'','教育目的の例示であり、投資助言・売買推奨ではありません。'];const blob=new Blob([lines.join('\\n')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-capital-allocation-notes.txt';a.click();URL.revokeObjectURL(url);}
function initCapital192(){if(!window.v192Initialized){window.v192Initialized=true;v192CalcROIC();v192CalcIncremental();}}
