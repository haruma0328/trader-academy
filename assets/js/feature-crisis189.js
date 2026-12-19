
(function(){
 const key='ta_v189_financial_crisis_stability_lab';
 const $=id=>document.getElementById(id);
 const caseText={
  credit:'融資先の返済能力が低下すると、信用コストや資本への影響が生じる可能性があります。融資先の分散、担保、引当、景気などによって影響は異なります。',
  liquidity:'短期間の資金流出は、支払いや決済に必要な流動性への圧力になります。資産の換金可能性、安定調達、資金繰り計画などを整理します。',
  market:'市場価格の変動は、保有資産・負債の価値や収益に影響する場合があります。評価方法、満期構成、ヘッジ、資本への影響を区別します。',
  operation:'重要なシステム障害は、決済や顧客サービスを妨げる可能性があります。事業継続計画、復旧体制、代替手段、関係機関との連携を確認します。'
 };
 const lensText={
  capital:'損失が資本に与える影響、資本の質、リスク集中、損失吸収の仕組みを区別して考えます。',
  liquidity:'必要な支払いに対応できる資金・換金可能資産・調達手段があるかを、時間軸も含めて整理します。',
  continuity:'決済や預金口座など重要なサービスが継続できるか、障害時の代替手段と復旧手順を確認します。',
  confidence:'情報の正確性・適時性、顧客や市場への説明、誤情報への対応、透明性の確保を考えます。'
 };
 const shockText={
  interbank:'取引先への信用不安 → 相手先の資金調達・決済への影響 → 他の取引先への波及。相互依存関係、代替可能性、集中度、監督・危機対応枠組みを確認します。',
  funding:'市場調達の困難化 → 資金繰りへの圧力 → 融資や市場取引への影響 → 企業・家計への波及。資金調達源の多様性、満期構成、流動性管理を整理します。',
  payments:'決済ネットワークの障害 → 送金・受払いの遅延 → 企業や家計の資金移動への影響。代替経路、復旧計画、関係機関間の連携が重要です。',
  confidence:'複数機関への信頼低下 → 資金流出や市場取引の縮小 → 流動性・資金調達への圧力。正確な情報、制度的な安全網、透明性のある対応が重要です。'
 };
 const questions=[
  {q:'金融危機の波及を考える際に適切なのはどれ？',a:['発端だけを見れば十分','金融機関・市場・企業・家計の相互関係も確認する','必ず同じ経路で広がる'],c:1,e:'金融システムは相互につながっており、直接・間接の影響を整理する必要があります。'},
  {q:'自己資本の主な役割として適切なのはどれ？',a:['損失を吸収する基盤になる','すべての損失を必ず防ぐ','預金金利を自動的に決める'],c:0,e:'自己資本は損失吸収力を支えますが、損失を完全に防ぐものではありません。'},
  {q:'預金保護制度について正しい考え方はどれ？',a:['世界中で同じ上限・条件が適用される','商品や口座の種類に関係なく必ず全額保護される','国・地域や預金の種類などで条件が異なる'],c:2,e:'適用範囲や上限などは法域や預金の種類によって異なります。公的な公式情報の確認が必要です。'},
  {q:'流動性リスクに最も関係するのはどれ？',a:['必要な支払いに適時対応できない可能性','会計帳簿の色','企業ロゴの変更'],c:0,e:'流動性は、支払いに必要な資金を適切な時点で確保できるかに関係します。'},
  {q:'システミックリスクの説明として適切なのはどれ？',a:['一つの企業の商品人気だけを指す','個別の問題が金融システム全体や実体経済へ重大な影響を及ぼす可能性','株価が毎日変動することだけを指す'],c:1,e:'相互依存や連鎖を通じて、金融システム全体に影響が広がる可能性を指します。'}
 ];
 let initialized=false;
 function renderQuiz(){
  $('c189Quiz').innerHTML=questions.map((q,i)=>'<div class="quiz-item"><p><b>Q'+(i+1)+'. '+q.q+'</b></p>'+q.a.map((a,j)=>'<label class="quiz-option"><input type="radio" name="c189q'+i+'" value="'+j+'"> '+a+'</label>').join('')+'<p class="small muted" id="c189exp'+i+'"></p></div>').join('');
 }
 function readFields(){return ['c189Case','c189Lens','c189Shock','c189Memo1','c189Memo2','c189Memo3'].reduce((o,id)=>{o[id]=$(id).value;return o;},{});}
 function writeFields(d){Object.keys(d||{}).forEach(id=>{if($(id))$(id).value=String(d[id]);});$('c189CaseDetail').textContent=caseText[$('c189Case').value]||caseText.credit;$('c189LensDetail').textContent=lensText[$('c189Lens').value]||lensText.capital;$('c189ShockMap').textContent=shockText[$('c189Shock').value]||shockText.interbank;}
 window.initCrisis189=function(){
  if(initialized)return;initialized=true;renderQuiz();
  $('c189Case').addEventListener('change',()=>{$('c189CaseDetail').textContent=caseText[$('c189Case').value]||caseText.credit;});
  $('c189Lens').addEventListener('change',()=>{$('c189LensDetail').textContent=lensText[$('c189Lens').value]||lensText.capital;});
  $('c189Shock').addEventListener('change',()=>{$('c189ShockMap').textContent=shockText[$('c189Shock').value]||shockText.interbank;});
  $('c189CheckQuiz').addEventListener('click',()=>{let score=0;questions.forEach((q,i)=>{const s=document.querySelector('input[name="c189q'+i+'"]:checked');const ok=!!s&&Number(s.value)===q.c;if(ok)score++;$('c189exp'+i).textContent=(ok?'正解：':'解説：')+q.e;});$('c189QuizResult').textContent='結果：'+score+' / '+questions.length+' 問正解。解説も読んで復習しましょう。';});
  $('c189Save').addEventListener('click',()=>{try{localStorage.setItem(key,JSON.stringify(readFields()));$('c189Status').textContent='このブラウザーに保存しました。';}catch(e){$('c189Status').textContent='保存できませんでした。ブラウザーの保存設定を確認してください。';}});
  $('c189Load').addEventListener('click',()=>{try{const raw=localStorage.getItem(key);if(!raw){$('c189Status').textContent='保存データはありません。';return;}writeFields(JSON.parse(raw));$('c189Status').textContent='保存内容を読み込みました。';}catch(e){$('c189Status').textContent='保存内容を読み込めませんでした。';}});
  $('c189Export').addEventListener('click',()=>{const d=readFields();const lines=['TRADER ACADEMY 学習メモ','教育用・架空ケース。実際の金融機関・預金・投資判断には使用しないでください。','ケース：'+d.c189Case,'確認観点：'+d.c189Lens,'ショック：'+d.c189Shock,'理解できたこと：'+d.c189Memo1,'追加で調べたいこと：'+d.c189Memo2,'重要だと思った仕組み：'+d.c189Memo3];const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-StudyMemo.txt';a.click();URL.revokeObjectURL(url);});
 };
})();
