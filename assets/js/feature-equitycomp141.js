
const e141Key='ta_v141_equity_compensation';
const e141FieldIds=['e141f1','e141f2','e141f3','e141f4','e141f5','e141f6','e141f7','e141f8'];
let e141Bound=false;
function e141Init(){
 if(e141Bound)return;
 document.getElementById('e141Calc').addEventListener('click',e141Calc);
 document.getElementById('e141Reset').addEventListener('click',e141Reset);
 document.getElementById('e141Save').addEventListener('click',e141Save);
 document.getElementById('e141Load').addEventListener('click',e141Load);
 document.getElementById('e141Export').addEventListener('click',e141Export);
 document.getElementById('e141Clear').addEventListener('click',e141Clear);
 document.getElementById('e141Grade').addEventListener('click',e141Grade);
 document.getElementById('e141QuizReset').addEventListener('click',e141QuizReset);
 document.querySelectorAll('#e141Checklist input').forEach(x=>x.addEventListener('change',e141Count));
 e141Count();e141Bound=true;
}
function e141Value(id){return Number(document.getElementById(id).value)}
function e141Calc(){
 const profit=e141Value('e141Profit'),base=e141Value('e141BaseShares'),extra=e141Value('e141ExtraShares'),out=document.getElementById('e141CalcResult');
 if(![profit,base,extra].every(Number.isFinite)||profit<0||base<=0||extra<0){out.textContent='利益は0以上、基本株式数は0より大きく、追加株式数は0以上の数値を入力してください。';return;}
 const basic=profit/base,diluted=profit/(base+extra),change=(diluted/basic-1)*100;
 out.textContent='単純計算による基本EPS相当：'+basic.toFixed(3)+' 円相当／株。追加株式を単純加算した場合：'+diluted.toFixed(3)+' 円相当／株。差：'+(diluted-basic).toFixed(3)+' 円相当／株（約 '+change.toFixed(2)+' %）。これは架空の単純化した算数例であり、正式なEPS計算ではありません。';
}
function e141Reset(){[['e141Profit',900],['e141BaseShares',300],['e141ExtraShares',15]].forEach(([id,v])=>document.getElementById(id).value=v);document.getElementById('e141CalcResult').textContent='架空の初期値に戻しました。';}
function e141Count(){const n=document.querySelectorAll('#e141Checklist input:checked').length;document.getElementById('e141CheckCount').textContent='確認済み：'+n+' / 8（チェック数は確認作業の進捗であり、分析の完全性を保証しません）';}
function e141Read(){const d={};e141FieldIds.forEach(id=>d[id]=document.getElementById(id).value);return d}
function e141Save(){try{localStorage.setItem(e141Key,JSON.stringify(e141Read()));document.getElementById('e141Status').textContent='入力内容をこのブラウザに保存しました。';}catch(e){document.getElementById('e141Status').textContent='保存できませんでした。ブラウザの設定・保存容量を確認してください。';}}
function e141Load(){try{const d=JSON.parse(localStorage.getItem(e141Key)||'null');if(!d){document.getElementById('e141Status').textContent='保存データはありません。';return;}e141FieldIds.forEach(id=>document.getElementById(id).value=typeof d[id]==='string'?d[id]:'');document.getElementById('e141Status').textContent='保存内容を読み込みました。';}catch(e){document.getElementById('e141Status').textContent='保存内容を読み込めませんでした。';}}
function e141Clear(){e141FieldIds.forEach(id=>document.getElementById(id).value='');try{localStorage.removeItem(e141Key)}catch(e){}document.getElementById('e141Status').textContent='入力欄とこの教材の保存データを消去しました。';}
function e141Export(){const labels=['対象資料・期間','報酬制度の種類・決済方法','付与・権利確定・失効の状況','費用認識と損益への影響','株式数・潜在株式への影響','EPS・希薄化に関する確認','不明点・反対材料','暫定まとめ'];const d=e141Read();const body=labels.map((x,i)=>x+'\\n'+(d[e141FieldIds[i]]||'（未入力）')).join('\\n\\n');const blob=new Blob(['TRADER ACADEMY｜株式報酬・希薄化分析\\n架空ケースによる学習用資料／投資助言ではありません\\n\\n'+body],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-equity-compensation.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function e141Grade(){const keys=[1,0,2,1,0],ex=['費用認識と株式交付の時期は一致しない場合があります。','潜在株式の種類・条件・対象期間・希薄化への影響を確認します。','希薄化後EPSは適用基準に従って潜在株式等の影響を考慮します。','制度の目的・条件・実際の成果は分けて確認します。','費用・株式数・EPS・制度目的を分けて確認することが重要です。'];let score=0;for(let i=1;i<=5;i++){const a=document.querySelector('input[name="e141q'+i+'"]:checked'),ok=!!a&&Number(a.value)===keys[i-1];if(ok)score++;document.getElementById('e141e'+i).textContent=(ok?'正解：':'確認：')+ex[i-1];}document.getElementById('e141QuizResult').textContent='5問中 '+score+' 問正解。これは学習内容の確認であり、実務能力や投資判断能力を証明するものではありません。';}
function e141QuizReset(){document.querySelectorAll('#e141Quiz input').forEach(x=>x.checked=false);for(let i=1;i<=5;i++)document.getElementById('e141e'+i).textContent='';document.getElementById('e141QuizResult').textContent='';}
