
const im143Key='ta_v143_impairment_analysis';
const im143FieldIds=['im143f1','im143f2','im143f3','im143f4','im143f5','im143f6','im143f7','im143f8'];
let im143Bound=false;
function impair143Init(){
 if(im143Bound)return;
 document.getElementById('im143Calc').addEventListener('click',im143Calc);
 document.getElementById('im143Reset').addEventListener('click',im143Reset);
 document.getElementById('im143PV').addEventListener('click',im143PV);
 document.getElementById('im143Save').addEventListener('click',im143Save);
 document.getElementById('im143Load').addEventListener('click',im143Load);
 document.getElementById('im143Export').addEventListener('click',im143Export);
 document.getElementById('im143Clear').addEventListener('click',im143Clear);
 document.getElementById('im143Grade').addEventListener('click',im143Grade);
 document.getElementById('im143QuizReset').addEventListener('click',im143QuizReset);
 document.querySelectorAll('#im143Checklist input').forEach(x=>x.addEventListener('change',im143Count));
 im143Count();im143Bound=true;
}
function im143N(id){return Number(document.getElementById(id).value)}
function im143Calc(){
 const carrying=im143N('im143Carrying'),fair=im143N('im143Fair'),use=im143N('im143Use'),out=document.getElementById('im143CalcResult');
 if(![carrying,fair,use].every(Number.isFinite)||carrying<0||fair<0||use<0){out.textContent='すべて0以上の数値を入力してください。';return;}
 const recover=Math.max(fair,use),loss=Math.max(0,carrying-recover);
 out.textContent='概念上の回収可能価額：'+recover.toLocaleString('ja-JP')+' 百万円（2つの評価額の高い方）。\\n帳簿価額との差：'+(carrying-recover).toLocaleString('ja-JP')+' 百万円。\\n'+(loss>0?'この単純例では帳簿価額が回収可能価額を上回っています。差額は '+loss.toLocaleString('ja-JP')+' 百万円です。':'この単純例では帳簿価額が回収可能価額を上回っていません。')+' 実際の減損認識・測定は適用基準に従って別途検討します。';
}
function im143Reset(){[['im143Carrying',1200],['im143Fair',850],['im143Use',980]].forEach(([id,v])=>document.getElementById(id).value=v);document.getElementById('im143CalcResult').textContent='架空の初期値に戻しました。';}
function im143PV(){
 const cash=im143N('im143Cash'),years=im143N('im143Years'),rate=im143N('im143Rate'),out=document.getElementById('im143PVResult');
 if(![cash,years,rate].every(Number.isFinite)||cash<0||!Number.isInteger(years)||years<1||years>20||rate<0||rate>100){out.textContent='キャッシュフローは0以上、年数は1〜20の整数、割引率は0〜100%で入力してください。';return;}
 const r=rate/100;let pv=0;for(let t=1;t<=years;t++)pv+=cash/Math.pow(1+r,t);
 out.textContent='一定額の年末キャッシュフローを仮定した現在価値：'+pv.toFixed(2)+' 百万円。\\n毎年 '+cash.toLocaleString('ja-JP')+' 百万円、'+years+' 年間、割引率 '+rate.toFixed(2)+' %という単純な仮定です。正式な使用価値の算定ではありません。';
}
function im143Count(){const n=document.querySelectorAll('#im143Checklist input:checked').length;document.getElementById('im143CheckCount').textContent='確認済み：'+n+' / 8（チェック数は確認作業の進捗であり、分析の完全性を保証しません）';}
function im143Read(){const d={};im143FieldIds.forEach(id=>d[id]=document.getElementById(id).value);return d}
function im143Save(){try{localStorage.setItem(im143Key,JSON.stringify(im143Read()));document.getElementById('im143Status').textContent='入力内容をこのブラウザに保存しました。';}catch(e){document.getElementById('im143Status').textContent='保存できませんでした。ブラウザの設定・保存容量を確認してください。';}}
function im143Load(){try{const d=JSON.parse(localStorage.getItem(im143Key)||'null');if(!d){document.getElementById('im143Status').textContent='保存データはありません。';return;}im143FieldIds.forEach(id=>document.getElementById(id).value=typeof d[id]==='string'?d[id]:'');document.getElementById('im143Status').textContent='保存内容を読み込みました。';}catch(e){document.getElementById('im143Status').textContent='保存内容を読み込めませんでした。';}}
function im143Clear(){im143FieldIds.forEach(id=>document.getElementById(id).value='');try{localStorage.removeItem(im143Key)}catch(e){}document.getElementById('im143Status').textContent='入力欄とこの教材の保存データを消去しました。';}
function im143Export(){const labels=['対象資産・資料・期間','減損の兆候','適用基準・資産グループ','帳簿価額・回収可能価額','将来キャッシュフローの前提','割引率・主要な仮定','不確実性・反対材料','暫定まとめ'];const d=im143Read();const body=labels.map((x,i)=>x+'\\n'+(d[im143FieldIds[i]]||'（未入力）')).join('\\n\\n');const blob=new Blob(['TRADER ACADEMY｜減損会計・資産価値の回収可能性分析\\n架空ケースによる学習用資料／投資助言ではありません\\n\\n'+body],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-impairment-analysis.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function im143Grade(){const keys=[1,2,0,1,2],ex=['兆候の把握と、その後の基準に沿った判定を区別します。','IFRSの回収可能価額は、処分コスト控除後の公正価値と使用価値の高い方という概念です。','将来キャッシュフローや割引率などの前提が重要です。','CGUは他から概ね独立したキャッシュインフローを生む最小の識別可能な単位です。','適用基準によって認識・測定・開示の仕組みが異なるため確認が必要です。'];let score=0;for(let i=1;i<=5;i++){const a=document.querySelector('input[name="im143q'+i+'"]:checked'),ok=!!a&&Number(a.value)===keys[i-1];if(ok)score++;document.getElementById('im143e'+i).textContent=(ok?'正解：':'確認：')+ex[i-1];}document.getElementById('im143QuizResult').textContent='5問中 '+score+' 問正解。これは学習内容の確認であり、実務能力や投資判断能力を証明するものではありません。';}
function im143QuizReset(){document.querySelectorAll('#im143Quiz input').forEach(x=>x.checked=false);for(let i=1;i<=5;i++)document.getElementById('im143e'+i).textContent='';document.getElementById('im143QuizResult').textContent='';}
