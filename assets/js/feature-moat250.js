
(function(){
const KEY='ta_v250_moat_sustainability';
const ids=['Company','Source','Reason','Threat','Metric','Short','Mid','Long','Falsify','Caveat'];
const $=id=>document.getElementById('v250'+id);
let data={};
function read(){ids.forEach(k=>data[k]=$ (k)?.value||'')}
function load(){try{data=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){data={}}}
function render(){const box=$('Summary');if(!box)return;const a=data;box.innerHTML='<b>対象：</b>'+esc(a.Company||'未入力')+'<br><b>優位性：</b>'+esc(a.Source||'未選択')+'<br><b>短期：</b>'+esc(a.Short||'未設定')+'　<b>中期：</b>'+esc(a.Mid||'未設定')+'　<b>長期：</b>'+esc(a.Long||'未設定')+'<br><b>検証の焦点：</b>'+esc(a.Metric||'未入力')+'<br><b>反証条件：</b>'+esc(a.Falsify||'未入力')}
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
window.v250Init=function(){load();ids.forEach(k=>{if($(k))$(k).value=data[k]??''});render()};
window.v250Save=function(){read();try{localStorage.setItem(KEY,JSON.stringify(data));$('Status').textContent='保存しました。';render()}catch(e){$('Status').textContent='保存できませんでした。ブラウザーの保存容量を確認してください。'}};
window.v250Sample=function(){data={Company:'サンプル工業（架空）',Source:'乗り換えコスト',Reason:'顧客の既存業務との連携が深く、移行時に教育・検証コストが発生する',Threat:'標準化が進み、移行支援サービスが普及すると乗り換え負担が低下する',Metric:'顧客維持率、解約理由、導入後の利用範囲、粗利率',Short:'維持される可能性',Mid:'一部弱まる可能性',Long:'判断材料不足',Falsify:'解約率の継続上昇、競合製品への移行事例の増加、価格改定後の顧客離れ',Caveat:'架空の仮説。実際には顧客別データと競合情報が必要'};ids.forEach(k=>{if($(k))$(k).value=data[k]});render()};
window.v250Export=function(){read();const lines=['TRADER ACADEMY 競争優位性の持続性分析','',...ids.map(k=>k+'：'+(data[k]||'')),'','※学習用の仮説整理であり、投資助言・将来予測ではありません。'];const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TRADER-ACADEMY-Moat-Analysis.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
window.v250Reset=function(){if(!confirm('この分析メモをリセットしますか？'))return;data={};try{localStorage.removeItem(KEY)}catch(e){}ids.forEach(k=>{if($(k))$(k).value=''});render();$('Status').textContent='リセットしました。'};
})();
