
/* TRADER ACADEMY: revenue recognition and contract accounting */
const v135Key='ta_v135_revenue_contracts';
const v135Fields=['v135f1','v135f2','v135f3','v135f4','v135f5','v135f6','v135f7','v135f8'];
function v135Init(){v135Load();}
function v135Num(id){const n=Number(document.getElementById(id).value);return Number.isFinite(n)?n:0;}
function v135Fmt(n){return Number(n).toLocaleString('ja-JP',{maximumFractionDigits:2});}
function v135Calc(){
 const total=v135Num('v135Total'),ssps=[v135Num('v135Ssp1'),v135Num('v135Ssp2'),v135Num('v135Ssp3')];
 if(total<0||ssps.some(x=>x<0)){document.getElementById('v135CalcResult').textContent='金額は0以上で入力してください。';return;}
 const sum=ssps.reduce((a,b)=>a+b,0);
 if(sum===0){document.getElementById('v135CalcResult').textContent='独立販売価格の合計が0のため、配分を計算できません。';return;}
 const names=['導入支援','年間利用','研修'];
 let table='<table class="v135-table"><thead><tr><th>履行義務の例</th><th>独立販売価格の比率</th><th>配分額（万円）</th></tr></thead><tbody>';
 ssps.forEach((x,i)=>{const ratio=x/sum;table+='<tr><td>'+names[i]+'</td><td>'+v135Fmt(ratio*100)+'%</td><td>'+v135Fmt(total*ratio)+'</td></tr>';});
 table+='</tbody></table>';
 document.getElementById('v135CalcResult').innerHTML='<b>単純配分結果</b><p>独立販売価格の合計：'+v135Fmt(sum)+' 万円</p><p>契約対価：'+v135Fmt(total)+' 万円</p>'+table+'<p class="muted">この例は相対比率による単純計算です。契約固有の事実、変動対価、割引の配分、適用基準などは反映していません。</p>';
}
function v135Reset(){[['v135Total',120],['v135Ssp1',30],['v135Ssp2',100],['v135Ssp3',20]].forEach(x=>document.getElementById(x[0]).value=x[1]);v135Calc();}
function v135Read(){const d={};v135Fields.forEach(id=>d[id]=document.getElementById(id).value);return d;}
function v135Save(){try{localStorage.setItem(v135Key,JSON.stringify(v135Read()));document.getElementById('v135Status').textContent='このブラウザに保存しました。';}catch(e){document.getElementById('v135Status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';}}
function v135Load(){try{const raw=localStorage.getItem(v135Key);if(!raw){document.getElementById('v135Status').textContent='保存データはありません。';return;}const d=JSON.parse(raw);v135Fields.forEach(id=>{if(typeof d[id]==='string')document.getElementById(id).value=d[id];});document.getElementById('v135Status').textContent='保存内容を読み込みました。';}catch(e){document.getElementById('v135Status').textContent='保存データを読み込めませんでした。';}}
function v135Clear(){v135Fields.forEach(id=>document.getElementById(id).value='');try{localStorage.removeItem(v135Key);}catch(e){}document.getElementById('v135Status').textContent='入力とこの教材の保存データを消去しました。';}
function v135Export(){const d=v135Read(),labels=['主な商品・サービスと契約形態','履行義務の識別と充足時期','取引価格・変動対価・値引き','複数履行義務への配分方法','売掛金・契約資産・契約負債の変化','売上高と請求・入金・営業CFの関係','会計方針・見積り・判断上の不確実性','追加確認事項・別の仮説・暫定まとめ'];const body=labels.map((x,i)=>x+'\\n'+(d[v135Fields[i]]||'（未入力）')).join('\\n\\n');const content='TRADER ACADEMY｜収益認識・契約会計ワークシート\\n架空データを用いた学習用資料／投資助言ではありません\\n\\n'+body;const blob=new Blob([content],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-revenue-recognition.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function v135Grade(){const correct=[1,0,1,1,0],explain=['入金と収益認識は別です。履行義務の充足状況などを確認します。','契約負債は、対価を受け取った一方で履行が残る場合などに生じます。','複数の履行義務には独立販売価格などを基礎に配分を検討します。','契約資産・売掛金・入金条件・季節性など複数の要因を確認します。','契約条件、履行義務、適用基準、事実関係を確認する必要があります。'];let score=0;for(let i=1;i<=5;i++){const a=document.querySelector('input[name="v135q'+i+'"]:checked');const ok=!!a&&Number(a.value)===correct[i-1];if(ok)score++;document.getElementById('v135e'+i).textContent=(ok?'正解：':'確認：')+explain[i-1];}document.getElementById('v135QuizResult').textContent='5問中 '+score+' 問正解。これは学習内容の確認であり、実際の会計判断能力や投資判断能力を証明するものではありません。';}
function v135QuizReset(){document.querySelectorAll('#v135Quiz input').forEach(x=>x.checked=false);for(let i=1;i<=5;i++)document.getElementById('v135e'+i).textContent='';document.getElementById('v135QuizResult').textContent='';}
