
function v197Get(id){const e=document.getElementById(id);return e?Number(e.value):NaN}
function v197Fmt(x){return Number.isFinite(x)?x.toLocaleString('ja-JP',{maximumFractionDigits:2}):'—'}
function v197Calculate(){
 const ids=['revenue','growth','cogs','sga','da','tax','dso','dio','dpo','capex','base-nwc','cash'];
 const x={};ids.forEach(k=>x[k]=v197Get('v197-'+k));
 const box=document.getElementById('v197-result');
 if(Object.values(x).some(v=>!Number.isFinite(v))){box.textContent='すべての入力欄に有効な数値を入力してください。';return}
 if(x.revenue<0||x.cogs<0||x.sga<0||x.da<0||x.tax<0||x.tax>100||x.dso<0||x.dio<0||x.dpo<0||x.capex<0||x['base-nwc']<0||x.cash<0||x.growth<=-100||x.dso>365||x.dio>365||x.dpo>365){box.textContent='入力範囲を確認してください。売上・費用・日数・現金は0以上、税率は0〜100%、成長率は-100%超、回転日数は365日以下で入力します。';return}
 if(x.cogs+x.sga>100){box.textContent='売上原価率と販管費率の合計が100%を超えています。簡易モデルの前提を確認してください。';return}
 const rev=x.revenue*(1+x.growth/100),cogs=rev*x.cogs/100,sga=rev*x.sga/100,ebit=rev-cogs-sga-x.da;
 const tax=Math.max(0,ebit)*x.tax/100,net=ebit-tax,ebitda=ebit+x.da;
 const ar=rev*x.dso/365,inv=cogs*x.dio/365,ap=cogs*x.dpo/365,nwc=ar+inv-ap;
 const deltaNwc=nwc-x['base-nwc'],ocf=net+x.da-deltaNwc,fcf=ocf-x.capex,cashEnd=x.cash+fcf;
 const rows=[
  '【簡易予測PL】','売上高：'+v197Fmt(rev)+' 百万円','売上原価：'+v197Fmt(cogs)+' 百万円','販管費：'+v197Fmt(sga)+' 百万円','EBITDA（概算）：'+v197Fmt(ebitda)+' 百万円','営業利益（EBIT）：'+v197Fmt(ebit)+' 百万円','税金（簡易仮定）：'+v197Fmt(tax)+' 百万円','税引後利益（利息等省略）：'+v197Fmt(net)+' 百万円','',
  '【運転資本の概算】','売掛金：'+v197Fmt(ar)+' 百万円','棚卸資産：'+v197Fmt(inv)+' 百万円','買掛金：'+v197Fmt(ap)+' 百万円','運転資本：'+v197Fmt(nwc)+' 百万円','運転資本増減：'+v197Fmt(deltaNwc)+' 百万円','',
  '【簡易CF・現金】','営業CF概算：'+v197Fmt(ocf)+' 百万円','設備投資：'+v197Fmt(x.capex)+' 百万円','フリーCF概算：'+v197Fmt(fcf)+' 百万円','期末現金概算：'+v197Fmt(cashEnd)+' 百万円',
  cashEnd<0?'注意：この単純仮定では期末現金がマイナスです。資金調達・投資時期・前提を追加検討する必要があります。':'期末現金は0以上です。ただし、実際の資金繰りを保証するものではありません。',
  '※利息・借入返済・配当・税金支払時期などを省略した教育用概算です。'
 ];
 box.textContent=rows.join('\\n');
}
function v197Reset(){
 const defaults={revenue:10000,growth:8,cogs:55,sga:25,da:300,tax:30,dso:45,dio:60,dpo:40,capex:450,'base-nwc':900,cash:1200};
 Object.entries(defaults).forEach(([k,v])=>{document.getElementById('v197-'+k).value=v});
 v197Calculate();
}
function v197Checklist(){
 const done=[1,2,3,4,5,6].filter(i=>document.getElementById('v197-check'+i).checked).length;
 document.getElementById('v197-check-result').textContent='確認済み：'+done+' / 6 項目\\n'+(done===6?'全項目を確認しました。モデルの前提と出力を改めて照合しましょう。':'未確認項目を残したまま結論を急がず、モデルの根拠を整理しましょう。');
}
function v197Grade(){
 const ans={v197q1:'a',v197q2:'b',v197q3:'b',v197q4:'a',v197q5:'b'};let score=0;
 Object.entries(ans).forEach(([n,a])=>{const e=document.querySelector('input[name="'+n+'"]:checked');if(e&&e.value===a)score++});
 document.getElementById('v197-quiz-result').textContent='正解：'+score+' / 5\\n'+(score===5?'全問正解です。3表のつながりを整理できています。':'各設問の解説と3表の関係を復習しましょう。')+'\\n学習理解度の確認であり、投資能力や将来成果を示すものではありません。';
}
function v197Data(){
 const ids=['revenue','growth','cogs','sga','da','tax','dso','dio','dpo','capex','base-nwc','cash'];
 const d={};ids.forEach(k=>d['v197-'+k]=document.getElementById('v197-'+k).value);
 d['v197-memo']=document.getElementById('v197-memo').value;d['v197-next']=document.getElementById('v197-next').value;
 d.checks={};for(let i=1;i<=6;i++)d.checks['v197-check'+i]=document.getElementById('v197-check'+i).checked;
 d.answers={};for(let i=1;i<=5;i++){const e=document.querySelector('input[name="v197q'+i+'"]:checked');d.answers['v197q'+i]=e?e.value:''}
 return d;
}
function v197Save(){
 try{localStorage.setItem('ta_v197_forecast_model_lab',JSON.stringify(v197Data()));document.getElementById('v197-status').textContent='学習データをこのブラウザーに保存しました。'}
 catch(e){document.getElementById('v197-status').textContent='保存できませんでした。ブラウザーの保存設定を確認してください。'}
}
function v197Load(){
 try{const d=JSON.parse(localStorage.getItem('ta_v197_forecast_model_lab')||'null');if(!d){document.getElementById('v197-status').textContent='保存データはありません。';return}
 Object.keys(d).forEach(k=>{if(k==='checks'||k==='answers')return;const e=document.getElementById(k);if(e)e.value=d[k]});
 if(d.checks)Object.entries(d.checks).forEach(([k,v])=>{const e=document.getElementById(k);if(e)e.checked=!!v});
 if(d.answers)Object.entries(d.answers).forEach(([n,v])=>{if(v){const e=document.querySelector('input[name="'+n+'"][value="'+v+'"]');if(e)e.checked=true}});
 v197Calculate();document.getElementById('v197-status').textContent='保存データを読み込みました。';
 }catch(e){document.getElementById('v197-status').textContent='保存データを読み込めませんでした。'}
}
function v197Export(){
 const d=v197Data(),lines=['TRADER ACADEMY 学習メモ','予測財務諸表・3表モデル構築ラボ',''];
 Object.keys(d).filter(k=>k.startsWith('v197-')).forEach(k=>lines.push(k+'：'+d[k]));
 lines.push('','チェックリスト：'+Object.values(d.checks).filter(Boolean).length+'/6','','※教育目的の学習記録です。予測値は前提に依存し、将来実績を保証しません。');
 const blob=new Blob(['\\ufeff'+lines.join('\\n')],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='TRADER-ACADEMY-Forecast-Model.txt';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
function initForecast197(){const e=document.getElementById('v197-result');if(e&&!e.dataset.ready){v197Calculate();e.dataset.ready='1';}}
