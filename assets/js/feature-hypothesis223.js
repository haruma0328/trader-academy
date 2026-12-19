
function v223Init(){
 if(window.v223Ready)return;window.v223Ready=true;
 const ids=['v223Topic','v223Hypothesis','v223Metric','v223Period','v223Support','v223Reject','v223Counter','v223Evidence'];
 const $=id=>document.getElementById(id),key='ta_v223_hypothesis_lab';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(e){}
 function values(){
  const o={};ids.forEach(id=>o[id]=$(id).value);
  const st=document.querySelector('input[name="v223status"]:checked');o.status=st?st.value:'未検証';
  o.checks=[...$('v223Checklist').querySelectorAll('input')].map(x=>x.checked);
  o.bias=[1,2,3,4].map(n=>$('v223Bias'+n).checked);return o;
 }
 function apply(o){
  ids.forEach(id=>$(id).value=o[id]||'');
  if(o.status){const r=document.querySelector('input[name="v223status"][value="'+o.status+'"]');if(r)r.checked=true;}
  (o.checks||[]).forEach((v,i)=>{const x=$('v223Checklist').querySelectorAll('input')[i];if(x)x.checked=!!v;});
  (o.bias||[]).forEach((v,i)=>$('v223Bias'+(i+1)).checked=!!v);
  update();
 }
 function update(){
  const c=[...$('v223Checklist').querySelectorAll('input')];
  $('v223Progress').textContent=c.filter(x=>x.checked).length+' / '+c.length+' 項目を確認済み';
 }
 $('v223Assess').onclick=()=>{
  const required=['v223Topic','v223Hypothesis','v223Metric','v223Period','v223Support','v223Reject'];
  const missing=required.filter(id=>!$(id).value.trim());
  $('v223AssessResult').textContent=missing.length?'未入力の項目があります。テーマ・仮説・指標・期間・支持条件・不支持条件を具体化しましょう。':'必要な要素は入力されています。次に、指標が測定可能か、条件が事前に定義されているか、反証可能かを人の目で確認しましょう。';
 };
 $('v223Checklist').querySelectorAll('input').forEach(x=>x.addEventListener('change',update));
 $('v223Save').onclick=()=>{
  try{localStorage.setItem(key,JSON.stringify(values()));$('v223SaveStatus').textContent='保存しました。';}
  catch(e){$('v223SaveStatus').textContent='保存できませんでした。ブラウザの保存容量を確認してください。';}
 };
 $('v223Export').onclick=()=>{
  const o=values(),labels={'v223Topic':'テーマ','v223Hypothesis':'仮説','v223Metric':'観察指標','v223Period':'対象期間','v223Support':'支持条件','v223Reject':'不支持条件','v223Counter':'反証・代替説明','v223Evidence':'根拠・未確認事項'};
  const lines=['TRADER ACADEMY 仮説検証ログ','',...ids.map(id=>labels[id]+'：'+(o[id]||'未入力')),'証拠の状態：'+o.status,'再現性チェック：'+o.checks.filter(Boolean).length+'/7','思考の偏り点検：'+o.bias.filter(Boolean).length+'/4'];
  const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='TRADER-ACADEMY-hypothesis-log.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 $('v223Clear').onclick=()=>{
  ids.forEach(id=>$(id).value='');document.querySelector('input[name="v223status"][value="未検証"]').checked=true;
  $('v223Checklist').querySelectorAll('input').forEach(x=>x.checked=false);
  [1,2,3,4].forEach(n=>$('v223Bias'+n).checked=false);update();$('v223SaveStatus').textContent='入力欄をクリアしました。保存済みデータは残っています。';
 };
 if(saved&&Object.keys(saved).length)apply(saved);else update();
}
