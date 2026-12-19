
const c139Key='ta_v139_contingent_risks';
const c139FieldIds=['c139F1','c139F2','c139F3','c139F4','c139F5','c139F6','c139F7','c139F8'];
let c139Bound=false;
function c139Init(){
 if(c139Bound)return;
 document.getElementById('c139Calc').addEventListener('click',c139Calc);
 document.getElementById('c139CalcReset').addEventListener('click',c139CalcReset);
 document.getElementById('c139Save').addEventListener('click',c139Save);
 document.getElementById('c139Load').addEventListener('click',c139Load);
 document.getElementById('c139Export').addEventListener('click',c139Export);
 document.getElementById('c139Clear').addEventListener('click',c139Clear);
 document.getElementById('c139Grade').addEventListener('click',c139Grade);
 document.getElementById('c139QuizReset').addEventListener('click',c139QuizReset);
 document.querySelectorAll('#c139Checklist input').forEach(x=>x.addEventListener('change',c139CountChecks));
 c139CountChecks();c139Bound=true;
}
function c139N(id){const x=Number(document.getElementById(id).value);return Number.isFinite(x)?x:NaN}
function c139Calc(){
 const a=c139N('c139Opening'),b=c139N('c139Add'),u=c139N('c139Use'),r=c139N('c139Reverse'),out=document.getElementById('c139CalcResult');
 if([a,b,u,r].some(x=>!Number.isFinite(x)||x<0)){out.textContent='各項目は0以上の数値で入力してください。';return}
 const end=a+b-u-r;
 if(end<0){out.textContent='計算結果がマイナスになりました。入力値と項目の意味を確認してください。';return}
 out.textContent='期末残高：'+end.toLocaleString('ja-JP')+' 百万円（期首 '+a+' ＋ 繰入 '+b+' − 使用 '+u+' − 戻入 '+r+'）。これは架空データの計算例です。';
}
function c139CalcReset(){[['c139Opening',48],['c139Add',22],['c139Use',15],['c139Reverse',5]].forEach(([id,v])=>document.getElementById(id).value=v);document.getElementById('c139CalcResult').textContent='架空の初期値に戻しました。';}
function c139CountChecks(){const n=document.querySelectorAll('#c139Checklist input:checked').length;document.getElementById('c139CheckCount').textContent='確認済み：'+n+' / 8（チェック数は確認作業の進捗であり、リスク網羅の保証ではありません）';}
function c139Read(){const d={};c139FieldIds.forEach(id=>d[id]=document.getElementById(id).value);return d}
function c139Save(){try{localStorage.setItem(c139Key,JSON.stringify(c139Read()));document.getElementById('c139Status').textContent='入力内容をこのブラウザに保存しました。';}catch(e){document.getElementById('c139Status').textContent='保存できませんでした。ブラウザの設定・保存容量を確認してください。';}}
function c139Load(){try{const d=JSON.parse(localStorage.getItem(c139Key)||'null');if(!d){document.getElementById('c139Status').textContent='保存データはありません。';return}c139FieldIds.forEach(id=>document.getElementById(id).value=typeof d[id]==='string'?d[id]:'');document.getElementById('c139Status').textContent='保存内容を読み込みました。';}catch(e){document.getElementById('c139Status').textContent='保存内容を読み込めませんでした。';}}
function c139Clear(){c139FieldIds.forEach(id=>document.getElementById(id).value='');try{localStorage.removeItem(c139Key)}catch(e){}document.getElementById('c139Status').textContent='入力欄とこの教材の保存データを消去しました。';}
function c139Export(){const labels=['対象資料・分析期間','対象となる義務・事象','会計上の分類と根拠','金額・時期・見積り前提','引当金の増減','決算日後の事象・開示','不確実性・未確認事項','暫定まとめ'];const d=c139Read();const body=labels.map((x,i)=>x+'\\n'+(d[c139FieldIds[i]]||'（未入力）')).join('\\n\\n');const blob=new Blob(['TRADER ACADEMY｜偶発債務・引当金・簿外リスク分析\\n架空ケースによる学習用資料／個別の会計助言ではありません\\n\\n'+body],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-contingent-risk-analysis.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function c139Grade(){const keys=[0,1,2,0,1],ex=['引当金は認識要件を満たす場合に計上されます。','設備購入などの契約上の約束はコミットメントの例です。','保証先・期間・履行条件などを確認します。','発生日と決算日時点の状況との関係を確認します。','認識・測定・開示の違いと情報の限界が重要です。'];let score=0;for(let i=1;i<=5;i++){const a=document.querySelector('input[name="c139q'+i+'"]:checked'),ok=!!a&&Number(a.value)===keys[i-1];if(ok)score++;document.getElementById('c139e'+i).textContent=(ok?'正解：':'確認：')+ex[i-1];}document.getElementById('c139QuizResult').textContent='5問中 '+score+' 問正解。これは学習内容の確認であり、実務能力や投資判断能力を証明するものではありません。';}
function c139QuizReset(){document.querySelectorAll('#c139Quiz input').forEach(x=>x.checked=false);for(let i=1;i<=5;i++)document.getElementById('c139e'+i).textContent='';document.getElementById('c139QuizResult').textContent='';}
