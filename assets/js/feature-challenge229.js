
const v229Fields=['v229Hypothesis','v229Counter','v229Evidence','v229Conclusion'];
const v229CheckItems=[
 '事実と推測を区別した',
 '成長を支持する根拠と反対材料の両方を検討した',
 '数値の期間・定義・比較条件を確認した',
 '追加で必要な情報を具体的に挙げた',
 '情報不足や結論が変わる条件を明示した'
];
function v229Init(){
 try{const d=JSON.parse(localStorage.getItem('ta_v229_analysis_simulation')||'{}');v229Fields.forEach(id=>{const e=document.getElementById(id);if(e)e.value=typeof d[id]==='string'?d[id]:'';});}catch(e){}
 const host=document.getElementById('v229Checks');if(!host)return;host.replaceChildren();
 v229CheckItems.forEach((t,i)=>{const label=document.createElement('label');label.style.display='block';label.style.margin='8px 0';const c=document.createElement('input');c.type='checkbox';c.id='v229Check'+i;c.addEventListener('change',v229StoreChecks);label.append(c,document.createTextNode(' '+t));host.appendChild(label);});
 try{const a=JSON.parse(localStorage.getItem('ta_v229_checks')||'[]');a.forEach((v,i)=>{const e=document.getElementById('v229Check'+i);if(e)e.checked=!!v;});}catch(e){}
}
function v229Data(){const d={};v229Fields.forEach(id=>d[id]=document.getElementById(id)?.value||'');return d;}
function v229Save(){
 try{localStorage.setItem('ta_v229_analysis_simulation',JSON.stringify(v229Data()));v229StoreChecks();document.getElementById('v229Status').textContent='演習メモをこのブラウザに保存しました。';}
 catch(e){document.getElementById('v229Status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';}
}
function v229StoreChecks(){const a=v229CheckItems.map((_,i)=>!!document.getElementById('v229Check'+i)?.checked);try{localStorage.setItem('ta_v229_checks',JSON.stringify(a));}catch(e){}}
function v229Export(){
 const d=v229Data();const lines=['TRADER ACADEMY 分析シミュレーション','出力日：'+new Date().toLocaleString(),''];
 v229Fields.forEach((id,i)=>lines.push(['【仮説】','【反対意見】','【必要な情報】','【暫定結論】'][i],d[id]||'（未入力）',''));
 lines.push('【セルフチェック】');v229CheckItems.forEach((t,i)=>lines.push((document.getElementById('v229Check'+i)?.checked?'[✓] ':'[ ] ')+t));
 lines.push('','架空ケースを用いた教育用演習です。投資助言・売買推奨ではありません。');
 const url=URL.createObjectURL(new Blob([lines.join('\\n')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-analysis-simulation.txt';a.click();URL.revokeObjectURL(url);document.getElementById('v229Status').textContent='TXTファイルを作成しました。';
}
function v229Clear(){if(!confirm('この演習の入力内容とチェック状態を消去しますか？'))return;v229Fields.forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});v229CheckItems.forEach((_,i)=>{const e=document.getElementById('v229Check'+i);if(e)e.checked=false;});localStorage.removeItem('ta_v229_analysis_simulation');localStorage.removeItem('ta_v229_checks');document.getElementById('v229Status').textContent='この演習の記録を消去しました。';}
