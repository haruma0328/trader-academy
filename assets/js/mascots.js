/* TRADER ACADEMY mascots: Yousen-kun (point / positive) & Inen-chan (caution / risk) */
(function(){
"use strict";
function yousenSvg(){return '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="110" viewBox="0 0 80 110" role="img" aria-label="陽線くん"><line x1="38" y1="6" x2="38" y2="104" stroke="#1E2A3A" stroke-width="5" stroke-linecap="round"/><rect x="14" y="22" width="48" height="70" rx="14" fill="#2EC4A6" stroke="#1E2A3A" stroke-width="4"/><rect x="14" y="22" width="48" height="18" rx="9" fill="#25A98C"/><circle cx="29" cy="56" r="4" fill="#1E2A3A"/><circle cx="47" cy="56" r="4" fill="#1E2A3A"/><path d="M30 68 Q38 76 47 68" fill="none" stroke="#1E2A3A" stroke-width="4" stroke-linecap="round"/><circle cx="21" cy="66" r="5" fill="#FFB3A0"/><circle cx="55" cy="66" r="5" fill="#FFB3A0"/><path d="M62 70 Q74 62 76 48" fill="none" stroke="#1E2A3A" stroke-width="6" stroke-linecap="round"/><circle cx="76" cy="45" r="6" fill="#FFD93D" stroke="#1E2A3A" stroke-width="3"/></svg>'}
function inenSvg(){return '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="110" viewBox="0 0 80 110" role="img" aria-label="陰線ちゃん"><line x1="38" y1="6" x2="38" y2="104" stroke="#1E2A3A" stroke-width="5" stroke-linecap="round"/><rect x="14" y="22" width="48" height="70" rx="14" fill="#FF8FA3" stroke="#1E2A3A" stroke-width="4"/><rect x="14" y="74" width="48" height="18" rx="9" fill="#F26D85"/><path d="M38 14 L24 4 Q16 12 26 18 Z M38 14 L52 4 Q60 12 50 18 Z" fill="#FFD93D" stroke="#1E2A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="38" cy="14" r="5" fill="#FF6B4A" stroke="#1E2A3A" stroke-width="3"/><path d="M23 50 L33 54 M53 50 L43 54" stroke="#1E2A3A" stroke-width="3.5" stroke-linecap="round"/><circle cx="29" cy="60" r="4" fill="#1E2A3A"/><circle cx="47" cy="60" r="4" fill="#1E2A3A"/><path d="M24 55 l-4-3 M52 55 l4-3" stroke="#1E2A3A" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="72" r="4" fill="none" stroke="#1E2A3A" stroke-width="3.5"/><circle cx="21" cy="69" r="5" fill="#FFC2CE"/><circle cx="55" cy="69" r="5" fill="#FFC2CE"/><path d="M62 70 Q74 66 75 54" fill="none" stroke="#1E2A3A" stroke-width="6" stroke-linecap="round"/><circle cx="75" cy="51" r="6" fill="#fff" stroke="#1E2A3A" stroke-width="3"/></svg>'}
function mascot(kind,bubble,floatCls){
 var span=document.createElement('span');
 span.className='ta-mascot'+(floatCls?' ta-mascot-float':'');
 span.setAttribute('data-ta-mascot',kind);
 span.innerHTML=(kind==='inen'?inenSvg():yousenSvg())+(bubble?'<span class="ta-mascot-bubble">'+bubble+'</span>':'');
 return span;
}
window.taMascotSvg={yousen:yousenSvg,inen:inenSvg};
function decorate(){
 document.querySelectorAll('[data-ta-intro]').forEach(function(el){
   if(!el.innerHTML)el.innerHTML=el.getAttribute('data-ta-intro')==='inen'?inenSvg():yousenSvg();
 });
 /* lesson workshop labels: Yousen-kun points at the exercise */
 document.querySelectorAll('.workshop-label').forEach(function(el){
   if(el.querySelector('.ta-mascot'))return;
   el.insertBefore(mascot('yousen',''),el.firstChild);
 });
 /* callouts: caution/risk -> Inen-chan, point -> Yousen-kun */
 document.querySelectorAll('.callout').forEach(function(el){
   if(el.querySelector(':scope > .ta-mascot'))return;
   var t=el.textContent||'';
   if(/注意|リスク|反証|慎重|落とし穴/.test(t))el.insertBefore(mascot('inen','',true),el.firstChild);
   else if(/ポイント|重要|コツ|覚えて/.test(t))el.insertBefore(mascot('yousen','',true),el.firstChild);
 });
 /* quiz / check feedback */
 document.querySelectorAll('.feedback.show,[id$="Feedback"]:not(.hidden)').forEach(function(el){
   var t=(el.textContent||'').trim();
   if(!t)return;
   var kind=null,bubble='';
   if(/全問正解|正解！|正解です/.test(t)){kind='yousen';bubble='その調子！'}
   else if(/不正解|解説を確認|未回答/.test(t)){kind='inen';bubble='解説を一緒に見よう'}
   if(!kind)return;
   var cur=el.querySelector(':scope > .ta-mascot');
   if(cur&&cur.getAttribute('data-ta-mascot')===kind)return;
   if(cur)cur.remove();
   el.insertBefore(mascot(kind,bubble,true),el.firstChild);
 });
 /* case study result + refutation notes */
 document.querySelectorAll('.mini > h3').forEach(function(h){
   if(!/結果：選択問題/.test(h.textContent||''))return;
   var box=h.parentElement;
   if(box.querySelector(':scope > .ta-mascot-note'))return;
   var m=(h.textContent||'').match(/(\d+)\s*\/\s*2/);
   var full=m&&m[1]==='2';
   var note=document.createElement('div');
   note.className='ta-mascot-note';
   note.appendChild(mascot(full?'yousen':'inen',''));
   var p=document.createElement('p');
   p.innerHTML=full?'<b>陽線くん：</b>事実と解釈を分けられたね。反証条件も自分の言葉で言えるか確認しよう。':'<b>陰線ちゃん：</b>惜しい。解説の反証条件（何が起きたら見立てが崩れるか）をチェックしてね。';
   note.appendChild(p);
   box.insertBefore(note,h.nextSibling);
 });
 /* empty review list */
 document.querySelectorAll('#reviewTerms p.muted').forEach(function(el){
   if(!/復習リストは空/.test(el.textContent||''))return;
   if(el.querySelector('.ta-mascot'))return;
   el.insertBefore(mascot('yousen','まずは確認テストへ！'),el.firstChild);
 });
}
var timer=null;
function schedule(){clearTimeout(timer);timer=setTimeout(decorate,120)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule);else schedule();
new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
})();
