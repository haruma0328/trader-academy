
(function(){
'use strict';
const KEY='ta_v303_user_guide';
const $=id=>document.getElementById(id);
const guides=[
 {cat:'start',title:'最初に確認すること',tags:'初めて 起動 ナビゲーション',body:'画面上部のナビゲーションボタンから学習テーマを選びます。選択した画面が表示されない場合は、ページを再読み込みし、別の画面へ移動してから再度選択してください。'},
 {cat:'start',title:'学習を進める基本手順',tags:'学習 進捗 講座',body:'興味のあるテーマを選び、解説を読み、練習問題やケーススタディに取り組みます。正解数だけでなく、根拠を自分の言葉で説明できるかを振り返ると理解を確認しやすくなります。'},
 {cat:'start',title:'画面内の入力欄・ボタン',tags:'入力 ボタン フォーム',body:'入力欄には画面の説明に沿って学習メモや仮定値を入力します。実行・保存・出力ボタンは、表示された機能の範囲で利用してください。入力前に対象の画面と項目名を確認しましょう。'},
 {cat:'study',title:'チャート分析ラボの使い方',tags:'チャート テクニカル ローソク足',body:'チャートは価格変動の見方を学ぶ教材です。期間、値動き、出来高などの説明を確認し、複数の情報を組み合わせて読み取る練習をします。教材上のパターンだけで将来の値動きを断定しないでください。'},
 {cat:'study',title:'ファンダメンタルズ学習の進め方',tags:'財務 決算 売上 利益',body:'売上高、利益、キャッシュフロー、財務状態などを個別に確認したうえで、数値の背景や一時的要因も考えます。単一指標だけで企業の価値や将来を決めつけないことが重要です。'},
 {cat:'study',title:'ケーススタディ・演習の使い方',tags:'演習 ケーススタディ クイズ',body:'設問を読み、選択肢や入力欄に回答し、解説で考え方を振り返ります。実在企業を連想する場合も、教材内の数値・条件は学習用の仮定として扱ってください。'},
 {cat:'study',title:'用語を調べる',tags:'用語集 PER ROE EPS 流動性',body:'専門用語は、定義だけでなく「何を測る指標か」「どのような限界があるか」も確認します。同じ用語でも業種や会計基準、計算方法により比較しにくい場合があります。'},
 {cat:'data',title:'ブラウザ内への保存',tags:'保存 localStorage ローカル',body:'保存ボタンがある画面では、画面の案内に従って保存します。多くのローカル保存機能はブラウザの保存領域を利用します。ブラウザや端末をまたいだ自動同期を前提にしないでください。'},
 {cat:'data',title:'JSON・CSVの出力',tags:'JSON CSV エクスポート ダウンロード',body:'出力ボタンを押すと、対応するデータをファイルとして保存できます。JSONは構造化データの保管・再利用向け、CSVは表計算ソフトでの確認向けです。出力後はファイル名、保存先、内容を確認してください。'},
 {cat:'data',title:'保存データが見つからない場合',tags:'データ 消えた 保存 復元',body:'同じブラウザ・端末・利用環境か確認し、サイトデータやローカルストレージを消去していないか確認します。以前にエクスポートしたファイルがあれば、その内容を確認してください。アプリが自動で失われたデータを復元できるとは限りません。'},
 {cat:'trouble',title:'ページが表示されない・途中で止まる',tags:'表示 読み込み 白い画面 エラー',body:'ページを再読み込みし、ブラウザを最新版に更新して再確認します。拡張機能が表示に影響する場合は、利用環境の設定を確認してください。未保存の入力がある場合、再読み込み前に内容を控えてください。'},
 {cat:'trouble',title:'ナビゲーションを押しても切り替わらない',tags:'ボタン ナビゲーション 切替',body:'一度別の画面を選び、再度目的の画面を選択します。反応しない場合はページを再読み込みします。複数タブで同じアプリを開いている場合は、最新のタブで操作しているか確認してください。'},
 {cat:'trouble',title:'JSON・CSVがダウンロードできない',tags:'出力 ダウンロード ファイル ブラウザ',body:'ブラウザのダウンロード制限や保存先設定を確認し、ダウンロード一覧にファイルがないか確認します。組織・学校などの管理端末では、管理ポリシーによりダウンロードが制限される場合があります。'},
 {cat:'trouble',title:'レイアウトが崩れる・スマートフォンで見づらい',tags:'画面 レイアウト スマホ モバイル',body:'ブラウザの表示倍率を標準付近に戻し、画面幅を広げて再確認します。横幅の大きい表は横スクロールが必要な場合があります。ブラウザの互換表示や古いバージョンも確認してください。'},
 {cat:'trouble',title:'一部のデータや項目が空欄',tags:'空欄 データ 未入力 欠損',body:'その機能に入力・保存済みデータがあるか、表示対象の条件が正しいかを確認します。教材のサンプル項目と、ユーザーが入力した記録を区別してください。空欄を実際の数値ゼロと解釈しないでください。'},
 {cat:'safety',title:'学習データを安全に扱う',tags:'個人情報 プライバシー セキュリティ',body:'メモや出力ファイルに氏名、連絡先、口座情報、認証情報などの機微情報を記載しないでください。共有端末では利用後にファイルや保存内容の扱いを確認してください。'},
 {cat:'safety',title:'教材の数値と実際の市場情報を区別する',tags:'投資助言 リスク 市場データ',body:'教材内の数値・企業例・シナリオは、特に明記がない限り学習用の例です。リアルタイム性、正確性、将来の結果を保証するものではありません。学習内容を個別の売買判断に直結させないでください。'}
];
const faqs=[
 ['このアプリは実際の株式注文ができますか？','いいえ。学習用アプリであり、証券会社への接続や注文執行を行う機能ではありません。'],
 ['学習の進捗は別の端末にも自動で同期されますか？','自動同期を保証していません。保存方式は各機能によって異なり、ブラウザ内に保存されるデータは同じ環境での利用が基本です。'],
 ['保存した内容が消えた場合、必ず復元できますか？','必ず復元できるとは限りません。過去にエクスポートしたバックアップがある場合は、そのファイルを確認してください。'],
 ['チャートや財務指標の結果は将来の値動きを示しますか？','いいえ。教材は分析方法を学ぶためのもので、将来の値動きや成果を予測・保証するものではありません。'],
 ['問い合わせ先や外部サポート窓口はありますか？','このガイドには運営者の連絡先情報は登録されていません。利用環境の管理者や、アプリの提供元から案内された窓口を確認してください。']
];
function esc(x){return String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(){
 const q=($('g303Search').value||'').trim().toLowerCase(), cat=$('g303Category').value;
 const found=guides.filter(g=>(cat==='all'||g.cat===cat)&&(!q||(g.title+' '+g.tags+' '+g.body).toLowerCase().includes(q)));
 $('g303Results').innerHTML=found.length?found.map(g=>`<details class="mini" style="margin:9px 0"><summary><b>${esc(g.title)}</b> <span class="pill">${({start:'はじめての操作',study:'学習機能',data:'保存・データ出力',trouble:'トラブル対応',safety:'安全な学習'}[g.cat])}</span></summary><p>${esc(g.body)}</p></details>`).join(''):'<p class="muted">該当するガイドがありません。検索語やカテゴリを変更してください。</p>';
 $('g303Faq').innerHTML=faqs.map(([q,a])=>`<details class="mini" style="margin:8px 0"><summary><b>${esc(q)}</b></summary><p>${esc(a)}</p></details>`).join('');
}
function read(){try{const d=JSON.parse(localStorage.getItem(KEY)||'{}');$('g303Notes').value=d.notes||'';$('g303Status').textContent=d.savedAt?'保存データを読み込みました（'+d.savedAt+'）。':'保存済みメモはありません。';}catch(e){$('g303Status').textContent='保存データを読み込めませんでした。';}}
function save(){try{const d={version:'303',savedAt:new Date().toISOString(),notes:$('g303Notes').value};localStorage.setItem(KEY,JSON.stringify(d));$('g303Status').textContent='メモをこのブラウザに保存しました。';}catch(e){$('g303Status').textContent='保存できませんでした。ブラウザの保存設定・空き容量を確認してください。';}}
function download(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportText(){const lines=['TRADER ACADEMY ユーザー操作ガイド','',...guides.map(g=>'['+g.cat+'] '+g.title+'\n'+g.body), '', 'FAQ',...faqs.map(([q,a])=>q+'\n'+a)];download('TRADER-ACADEMY-User-Guide.txt',lines.join('\n\n'),'text/plain;charset=utf-8');}
function exportJson(){let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}download('TRADER-ACADEMY-Guide-and-Notes.json',JSON.stringify({version:'303',exportedAt:new Date().toISOString(),guides,faqs,userNotes:$('g303Notes').value||saved.notes||''},null,2),'application/json');}
$('g303Search').addEventListener('input',render);$('g303Category').addEventListener('change',render);
$('g303Save').addEventListener('click',save);$('g303Load').addEventListener('click',read);
$('g303ExportTxt').addEventListener('click',exportText);$('g303ExportJson').addEventListener('click',exportJson);
window.g303Init=function(){render();read();};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',window.g303Init);else window.g303Init();
})();
