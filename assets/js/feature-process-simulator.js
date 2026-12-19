

/* ==================== Ver.92 Analysis Process Simulator ==================== */
const v92Data={
 a:{name:'青空デジタル',intro:'法人向け業務ソフトを提供する架空企業。顧客数と売上の変化を複数の資料から確認します。',evidence:[
  {title:'資料1｜事業概要',body:'青空デジタルは法人向け業務ソフトを提供しています。主な収益源は月額利用料です。契約は年間更新が中心で、導入時には初期設定支援も行います。'},
  {title:'資料2｜架空の業績データ',body:'前期：売上高 100億円、営業利益 12億円。今期：売上高 118億円、営業利益 10.6億円。売上高は増加していますが、営業利益は減少しています。'},
  {title:'資料3｜補足情報',body:'今期は新サービスの開発費と顧客サポート人員の増加がありました。資料には、これらの費用が一時的か継続的かを判断できる詳細な内訳はありません。'}
 ]},
 b:{name:'北斗製作所',intro:'産業用部品を製造する架空企業。設備投資と資金の流れを整理します。',evidence:[
  {title:'資料1｜事業概要',body:'北斗製作所は産業用部品を製造しています。工場設備を使用し、複数の取引先へ製品を納入しています。'},
  {title:'資料2｜架空の業績・CFデータ',body:'今期の営業利益は 8億円、営業キャッシュフローは 5億円、投資キャッシュフローは -9億円です。前期の投資キャッシュフローは -3億円でした。'},
  {title:'資料3｜補足情報',body:'今期は生産設備の更新を実施したと説明されています。ただし、更新による生産能力・品質・将来費用への影響を示す詳細データは提示されていません。'}
 ]},
 c:{name:'みなと生活企画',intro:'生活関連サービスを複数展開する架空企業。事業構成と一時的要因を切り分けます。',evidence:[
  {title:'資料1｜事業概要',body:'みなと生活企画は日用品販売と生活支援サービスを展開しています。事業ごとに収益構造や季節性が異なります。'},
  {title:'資料2｜架空の業績データ',body:'今期の全社売上高は 150億円（前期比 +5%）、営業利益は 9億円（前期比 -10%）です。全社合計の数値だけでは、事業別の変化は分かりません。'},
  {title:'資料3｜補足情報',body:'今期には店舗改装に伴う費用と、一部サービスの利用増加があったと説明されています。事業別利益や費用の継続性を判断する資料は不足しています。'}
 ]}
};
let v92Current='a',v92Revealed=0,v92Loaded=false;
const v92Fields=['v92Facts','v92Interpret','v92Alternative','v92Counter','v92Unknown','v92Conclusion'];
function v92Init(){
 if(!v92Loaded){
  document.querySelectorAll('#v92Cases [data-case]').forEach(b=>b.addEventListener('click',()=>v92Select(b.dataset.case)));
  document.getElementById('v92Reveal').addEventListener('click',v92Reveal);
  document.getElementById('v92Reset').addEventListener('click',()=>{v92Revealed=0;v92Render();});
  document.getElementById('v92Save').addEventListener('click',v92Save);
  document.getElementById('v92Export').addEventListener('click',v92Export);
  document.getElementById('v92Transfer').addEventListener('click',v92Transfer);
  v92Loaded=true;
 }
 v92Restore();
 v92Render();
}
function v92Select(id){
 v92Save(false);
 v92Current=id;v92Revealed=0;
 v92Fields.forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
 document.querySelectorAll('#v92Checks input').forEach(x=>x.checked=false);
 v92Restore();
 v92Render();
}
function v92Key(){return 'ta_v92_process_simulator';}
function v92All(){
 try{return JSON.parse(localStorage.getItem(v92Key())||'{}');}catch(e){return {};}
}
function v92Restore(){
 const d=v92All()[v92Current];if(!d)return;
 v92Fields.forEach(id=>{const el=document.getElementById(id);if(el)el.value=d[id]||'';});
 document.querySelectorAll('#v92Checks input').forEach(x=>x.checked=(d.checks||[]).includes(x.value));
 v92Revealed=Math.max(v92Revealed,Math.min(3,d.revealed||0));
}
function v92Render(){
 const c=v92Data[v92Current];
 document.querySelectorAll('#v92Cases [data-case]').forEach(b=>b.classList.toggle('active',b.dataset.case===v92Current));
 document.getElementById('v92CaseStatus').textContent=c.name+'｜'+c.intro;
 document.querySelectorAll('#v92Steps span').forEach((x,i)=>x.classList.toggle('done',i<v92Revealed));
 const box=document.getElementById('v92Evidence');
 if(!v92Revealed){box.innerHTML='<p class="v92-muted">「次の資料を確認」を押して、資料を1つずつ読み進めましょう。</p>';}
 else{
  box.innerHTML=c.evidence.slice(0,v92Revealed).map(e=>'<div class="v92-evidence"><b>'+e.title+'</b><div>'+e.body+'</div></div>').join('');
  if(v92Revealed===3)box.innerHTML+='<p class="v92-muted">すべての資料を確認しました。結論を急がず、資料にない情報も整理してみましょう。</p>';
 }
 document.getElementById('v92Reveal').disabled=v92Revealed>=3;
 document.getElementById('v92Reveal').textContent=v92Revealed>=3?'資料はすべて確認済み':'次の資料を確認';
}
function v92Reveal(){if(v92Revealed<3){v92Revealed++;v92Render();}}
function v92Save(show=true){
 const all=v92All(),d={};
 v92Fields.forEach(id=>d[id]=document.getElementById(id)?.value||'');
 d.revealed=v92Revealed;
 d.checks=[...document.querySelectorAll('#v92Checks input:checked')].map(x=>x.value);
 d.updatedAt=new Date().toLocaleString();
 all[v92Current]=d;
 try{localStorage.setItem(v92Key(),JSON.stringify(all));if(show)document.getElementById('v92SaveStatus').textContent='保存しました（端末内）';return true;}
 catch(e){if(show)document.getElementById('v92SaveStatus').textContent='保存できませんでした。ブラウザの保存容量を確認してください。';return false;}
}
function v92Export(){
 v92Save(false);
 const c=v92Data[v92Current],labels=['確認できる事実','事実から考えられる解釈','別の仮説・別の説明','反証材料','不足している情報','不確実性を含めた暫定まとめ'];
 const lines=['TRADER ACADEMY｜分析プロセスメモ','ケース：'+c.name,'資料確認数：'+v92Revealed+'/3',''];
 v92Fields.forEach((id,i)=>lines.push('【'+labels[i]+'】\n'+(document.getElementById(id).value||'（未記入）')+'\n'));
 lines.push('【セルフチェック】');
 document.querySelectorAll('#v92Checks input').forEach(x=>lines.push((x.checked?'[✓] ':'[ ] ')+x.parentElement.textContent.trim()));
 lines.push('','※架空データによる学習用メモです。投資判断や売買の推奨ではありません。');
 const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='TRADER-ACADEMY-'+v92Current+'-analysis.txt';a.click();URL.revokeObjectURL(url);
}
function v92Transfer(){
 const text='【分析プロセス｜'+v92Data[v92Current].name+'】\n'+
  '事実：'+document.getElementById('v92Facts').value+'\n'+
  '解釈：'+document.getElementById('v92Interpret').value+'\n'+
  '別仮説：'+document.getElementById('v92Alternative').value+'\n'+
  '反証：'+document.getElementById('v92Counter').value+'\n'+
  '不足情報：'+document.getElementById('v92Unknown').value+'\n'+
  '暫定まとめ：'+document.getElementById('v92Conclusion').value;
 if(typeof r69Read==='function'&&typeof r69Set==='function'){
  const current=r69Read();
  const target=document.getElementById('r69Risk')||document.getElementById('r69Missing')||document.getElementById('r69Business');
  if(target){target.value=(target.value?target.value+'\n\n':'')+text;if(typeof r69Set==='function')r69Set('ta_v69_report_draft',r69Read());}
  switchView('report69');
  alert('分析レポートの下書きに追記しました。内容を確認してください。');
 }else{
  alert('分析レポート機能を読み込めませんでした。分析メモのTXT出力をご利用ください。');
 }
}

