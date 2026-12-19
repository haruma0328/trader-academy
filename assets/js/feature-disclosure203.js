
// Ver.203: corporate disclosure and investor-relations reading lab.
function v203Checklist(){
 const done=Array.from({length:7},(_,i)=>document.getElementById('v203-c'+(i+1))).filter(e=>e&&e.checked).length;
 document.getElementById('v203-check-result').textContent='確認済み：'+done+' / 7 項目\n'+(done===7?'全観点を確認しました。原本・注記・対象範囲も照合しましょう。':'未確認の観点は、資料不足か未確認かを区別して記録しましょう。');
}
function v203Grade(){
 const ans={v203q1:'b',v203q2:'b',v203q3:'b'};let score=0;
 Object.entries(ans).forEach(([n,a])=>{const e=document.querySelector('input[name="'+n+'"]:checked');if(e&&e.value===a)score++});
 document.getElementById('v203-quiz-result').textContent='正解：'+score+' / 3\n'+(score===3?'全問正解です。開示資料の読み分けと検証の基本を整理できています。':'解説：期間・定義・集計範囲の照合、目標と実績の確認、検証可能な質問が重要です。')+'\n学習理解度の確認であり、投資能力や将来成果を示すものではありません。';
}
function v203Payload(){
 const ids=['kpi','questions','verifiability','docs','facts','gaps','hypotheses','followup'];
 const d={};ids.forEach(k=>{const e=document.getElementById('v203-'+k);if(e)d['v203-'+k]=e.value});
 d.checks={};for(let i=1;i<=7;i++)d.checks['v203-c'+i]=document.getElementById('v203-c'+i).checked;
 d.answers={};for(let i=1;i<=3;i++){const e=document.querySelector('input[name="v203q'+i+'"]:checked');d.answers['v203q'+i]=e?e.value:''}
 return d;
}
function v203Save(){
 try{localStorage.setItem('ta_v203_disclosure_ir_lab',JSON.stringify(v203Payload()));document.getElementById('v203-status').textContent='学習データをこのブラウザーに保存しました。'}
 catch(e){document.getElementById('v203-status').textContent='保存できませんでした。ブラウザーの保存設定を確認してください。'}
}
function v203Load(){
 try{const d=JSON.parse(localStorage.getItem('ta_v203_disclosure_ir_lab')||'null');if(!d){document.getElementById('v203-status').textContent='保存データはありません。';return}
 Object.keys(d).forEach(k=>{if(k==='checks'||k==='answers')return;const e=document.getElementById(k);if(e)e.value=d[k]});
 if(d.checks)Object.entries(d.checks).forEach(([k,v])=>{const e=document.getElementById(k);if(e)e.checked=!!v});
 if(d.answers)Object.entries(d.answers).forEach(([n,v])=>{if(v){const e=document.querySelector('input[name="'+n+'"][value="'+v+'"]');if(e)e.checked=true}});
 v203Checklist();document.getElementById('v203-status').textContent='保存データを読み込みました。';
 }catch(e){document.getElementById('v203-status').textContent='保存データを読み込めませんでした。'}
}
function v203Export(){
 const d=v203Payload(),lines=['TRADER ACADEMY 学習メモ','企業情報開示・IR資料読解・説明責任分析ラボ',''];
 Object.entries(d).forEach(([k,v])=>lines.push(k+'：'+(typeof v==='object'?JSON.stringify(v):v)));
 lines.push('','※架空事例を用いた教育目的の学習記録です。投資助言・売買推奨ではありません。');
 const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='TRADER-ACADEMY-Disclosure-IR.txt';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
