
const fx142Key='ta_v142_fx_analysis';
const fx142FieldIds=['fx142f1','fx142f2','fx142f3','fx142f4','fx142f5','fx142f6','fx142f7','fx142f8'];
let fx142Bound=false;
function fx142Init(){
 if(fx142Bound)return;
 document.getElementById('fx142Calc').addEventListener('click',fx142Calc);
 document.getElementById('fx142Reset').addEventListener('click',fx142Reset);
 document.getElementById('fx142Sensitivity').addEventListener('click',fx142Sensitivity);
 document.getElementById('fx142Save').addEventListener('click',fx142Save);
 document.getElementById('fx142Load').addEventListener('click',fx142Load);
 document.getElementById('fx142Export').addEventListener('click',fx142Export);
 document.getElementById('fx142Clear').addEventListener('click',fx142Clear);
 document.getElementById('fx142Grade').addEventListener('click',fx142Grade);
 document.getElementById('fx142QuizReset').addEventListener('click',fx142QuizReset);
 document.querySelectorAll('#fx142Checklist input').forEach(x=>x.addEventListener('change',fx142Count));
 fx142Count();fx142Bound=true;
}
function fx142N(id){return Number(document.getElementById(id).value)}
function fx142Calc(){
 const amount=fx142N('fx142Amount'),a=fx142N('fx142RateA'),b=fx142N('fx142RateB'),out=document.getElementById('fx142CalcResult');
 if(![amount,a,b].every(Number.isFinite)||amount<0||a<=0||b<=0){out.textContent='外貨金額は0以上、レートは0より大きい数値を入力してください。';return;}
 const x=amount*a,y=amount*b,d=y-x,p=x===0?0:d/x*100;
 out.textContent='レートAでの換算額：'+Math.round(x).toLocaleString('ja-JP')+' 円。\\nレートBでの換算額：'+Math.round(y).toLocaleString('ja-JP')+' 円。\\n単純換算額の差：'+Math.round(d).toLocaleString('ja-JP')+' 円（A比 '+p.toFixed(2)+' %）。同じ外貨金額を異なるレートで換算した算数例です。';
}
function fx142Reset(){[['fx142Amount',1000000],['fx142RateA',140],['fx142RateB',150]].forEach(([id,v])=>document.getElementById(id).value=v);document.getElementById('fx142CalcResult').textContent='架空の初期値に戻しました。';}
function fx142Sensitivity(){
 const sales=fx142N('fx142Sales'),costs=fx142N('fx142Costs'),rate=fx142N('fx142SensitivityRate'),out=document.getElementById('fx142SensitivityResult');
 if(![sales,costs,rate].every(Number.isFinite)||sales<0||costs<0||rate<=0){out.textContent='売上・コストは0以上、レートは0より大きい数値を入力してください。';return;}
 const net=sales-costs;
 out.textContent='外貨建て売上とコストの単純差額：'+net.toLocaleString('ja-JP')+' USD。\\n同一レートでの円換算差額：'+Math.round(net*rate).toLocaleString('ja-JP')+' 円。\\nこのモデルは同一通貨・同一レートでの単純比較です。実際の営業利益・為替差損益・キャッシュフローを示すものではありません。';
}
function fx142Count(){const n=document.querySelectorAll('#fx142Checklist input:checked').length;document.getElementById('fx142CheckCount').textContent='確認済み：'+n+' / 8（チェック数は確認作業の進捗であり、分析の完全性を保証しません）';}
function fx142Read(){const d={};fx142FieldIds.forEach(id=>d[id]=document.getElementById(id).value);return d}
function fx142Save(){try{localStorage.setItem(fx142Key,JSON.stringify(fx142Read()));document.getElementById('fx142Status').textContent='入力内容をこのブラウザに保存しました。';}catch(e){document.getElementById('fx142Status').textContent='保存できませんでした。ブラウザの設定・保存容量を確認してください。';}}
function fx142Load(){try{const d=JSON.parse(localStorage.getItem(fx142Key)||'null');if(!d){document.getElementById('fx142Status').textContent='保存データはありません。';return;}fx142FieldIds.forEach(id=>document.getElementById(id).value=typeof d[id]==='string'?d[id]:'');document.getElementById('fx142Status').textContent='保存内容を読み込みました。';}catch(e){document.getElementById('fx142Status').textContent='保存内容を読み込めませんでした。';}}
function fx142Clear(){fx142FieldIds.forEach(id=>document.getElementById(id).value='');try{localStorage.removeItem(fx142Key)}catch(e){}document.getElementById('fx142Status').textContent='入力欄とこの教材の保存データを消去しました。';}
function fx142Export(){const labels=['対象資料・期間','取引通貨・機能通貨・表示通貨','海外売上・地域構成','外貨建てコスト・債権債務','換算レート・会計上の影響','海外事業の換算・感応度','反対材料・未確認事項','暫定まとめ'];const d=fx142Read();const body=labels.map((x,i)=>x+'\\n'+(d[fx142FieldIds[i]]||'（未入力）')).join('\\n\\n');const blob=new Blob(['TRADER ACADEMY｜外貨建取引・為替換算・為替リスク分析\\n架空ケースによる学習用資料／投資助言ではありません\\n\\n'+body],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-fx-analysis.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function fx142Grade(){const keys=[1,1,0,2,1],ex=['取引通貨・機能通貨・表示通貨の意味と換算方向を確認します。','数量・価格・地域・為替換算などを分けて確認します。','取引時・決算時・決済時の時点とレートが重要です。','機能通貨・表示通貨・適用基準と注記を確認します。','売上・コストの通貨、数量・価格、契約条件も確認します。'];let score=0;for(let i=1;i<=5;i++){const a=document.querySelector('input[name="fx142q'+i+'"]:checked'),ok=!!a&&Number(a.value)===keys[i-1];if(ok)score++;document.getElementById('fx142e'+i).textContent=(ok?'正解：':'確認：')+ex[i-1];}document.getElementById('fx142QuizResult').textContent='5問中 '+score+' 問正解。これは学習内容の確認であり、実務能力や投資判断能力を証明するものではありません。';}
function fx142QuizReset(){document.querySelectorAll('#fx142Quiz input').forEach(x=>x.checked=false);for(let i=1;i<=5;i++)document.getElementById('fx142e'+i).textContent='';document.getElementById('fx142QuizResult').textContent='';}
