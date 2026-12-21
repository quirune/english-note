// Import translations into the current local notebook.
function normalizedAnchor(text){let value='',indices=[];let space=false;for(let i=0;i<text.length;i++){let c=text[i];if(/\s/.test(c)){if(!space&&value.length){value+=' ';indices.push(i)}space=true;continue}space=false;c=c.replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[–—]/g,'-');value+=c;indices.push(i)}if(value.endsWith(' ')){value=value.slice(0,-1);indices.pop()}return {value,indices}}
function planBatch(doc,batch){
 if(!batch||batch.targetName!==doc.fileName||!Array.isArray(batch.sections))throw new Error('対象ノート名と追加データを確認してください。');
 const source=normalizedAnchor(doc.text),additions=[],skipped=[],missing=[],sections=[];
 for(const section of batch.sections){const anchor=normalizedAnchor(section.sentence).value;const first=source.value.indexOf(anchor);if(!anchor||first<0||source.value.indexOf(anchor,first+1)>=0){missing.push(section.sentence);continue}const sectionStart=source.indices[first],sectionEnd=source.indices[first+anchor.length-1]+1;sections.push({start:sectionStart,end:sectionEnd});let cursor=0;
  for(const part of section.parts){if(typeof part.english!=='string'||typeof part.japanese!=='string'||!part.japanese.trim())throw new Error('和訳データの形式が正しくありません');const phrase=normalizedAnchor(part.english).value;const at=anchor.indexOf(phrase,cursor);if(!phrase||at<0){missing.push(part.english);continue}cursor=at+phrase.length;const start=source.indices[first+at],end=source.indices[first+at+phrase.length-1]+1;
   if([...doc.notes,...additions].some(n=>n.top&&start<n.end&&end>n.start)){skipped.push(part.english);continue}
   additions.push({start,end,top:part.japanese,bottom:'',pos:{top:{x:0,y:0},bottom:{x:0,y:0}},importBatch:batch.batchId||'translation'})
  }
 }
 const gaps=[];const ranges=[...doc.notes,...additions].filter(n=>n.top);
 for(const section of sections){let start=null;for(let i=section.start;i<=section.end;i++){const covered=i===section.end||ranges.some(n=>i>=n.start&&i<n.end);if(!covered&&start===null)start=i;if(covered&&start!==null){const text=doc.text.slice(start,i);if(/[A-Za-z0-9]/.test(text))gaps.push(text.trim());start=null}}}
 return {additions,skipped,missing,gaps,sectionCount:sections.length}
}
let pendingBatch=null;
function batchReport(plan){return ['対象：'+model.fileName,'追加予定：'+plan.additions.length+'件','既存和訳を優先：'+plan.skipped.length+'箇所','一致しない英文：'+plan.missing.length+'箇所','和訳の空白：'+plan.gaps.length+'箇所',...(plan.missing.length?['\n一致しない英文：',...plan.missing]:[]),...(plan.gaps.length?['\n和訳の空白：',...plan.gaps]:[])].join('\n')}
$('batch-import').onclick=()=>$('batch-file').click();
$('batch-close').onclick=()=>$('batch-dialog').close();
$('batch-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(!await flushChanges())return;const payload=JSON.parse(await file.text());const plan=planBatch(model,payload);pendingBatch={payload,id:model.cloudId,text:model.text};$('batch-report').value=batchReport(plan);$('batch-apply').disabled=!plan.additions.length;if(!$('batch-dialog').open)$('batch-dialog').showModal()}catch(error){cloudIndicator(error.message,'error')}finally{e.target.value=''}};
$('batch-apply').onclick=async()=>{if(!pendingBatch||model.cloudId!==pendingBatch.id||model.text!==pendingBatch.text){$('batch-report').value='対象のノートが変わりました。もう一度データを選んでください。';return}const plan=planBatch(model,pendingBatch.payload);if(!plan.additions.length)return;$('batch-apply').disabled=true;model.notes.push(...plan.additions);model.cloudDirty=true;render();window.cloudEdited();if(await flushChanges()){$('batch-report').value=batchReport({...plan,additions:[]})+'\n\n✓ '+plan.additions.length+'件の和訳を追加し、端末に保存しました。';cloudIndicator('✓ '+plan.additions.length+'件の和訳を追加して端末に保存しました','ok');pendingBatch=null}else $('batch-report').value='追加した和訳は画面に残っています。保存の案内を確認してください。'};
