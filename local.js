// File-based notebooks, with IndexedDB recovery. No network storage.
let currentId=null,currentHandle=null,selectedNoteFolder=null,portableFolderFiles=[],pendingWrites=Promise.resolve(true),installPrompt,baseline=null,dirty=false,folderItems=[],noteChoices=new Map(),opening=false,currentSourceKey=null;
const cloudIndicator=(text,type='')=>{$('cloud-indicator').textContent=text;$('cloud-indicator').className=type};
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('english-note-local-v1',1);r.onupgradeneeded=()=>{r.result.createObjectStore('notes',{keyPath:'id'});r.result.createObjectStore('settings')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function dbAction(store,method,args=[],write=false){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(store,write?'readwrite':'readonly');const req=tx.objectStore(store)[method](...args);tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
function snapshot(){const m={};for(const k of ['text','notes','orphans','draft','fileName','size','layoutVersion'])if(model[k]!==undefined)m[k]=model[k];return JSON.parse(JSON.stringify(m))}
function fileName(){return (model.fileName||'英文ノート').replace(/[\\/:*?"<>|]/g,'_').replace(/\.json$/i,'')+'.json'}
// Local durability must not depend on permissions or a removable/cloud-backed file.
let saveTimer,editVersion=0,storedVersion=0;
const externalWrites=new Map();
function updateRecord(id,fn){return new Promise(async(resolve,reject)=>{let db;try{db=await openDB();const tx=db.transaction('notes','readwrite'),store=tx.objectStore('notes'),req=store.get(id);let result=null;req.onsuccess=()=>{if(req.result){result=fn(req.result);if(result)store.put(result)}};tx.oncomplete=()=>{db.close();resolve(result)};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error)}}catch(err){db?.close();reject(err)}})}
function syncExternal(record){
 const {id,handle,data}=record;
 if(!handle)return Promise.resolve(true);
 const raw=JSON.stringify(data,null,2);
 const job=(externalWrites.get(id)||Promise.resolve()).catch(()=>{}).then(async()=>{
  let latest=await dbAction('notes','get',[id]);
  if(!latest||latest.revision!==record.revision)return true;
  const report=(message,type='ok')=>{if(currentId===id&&editVersion===storedVersion)cloudIndicator(message,type)};
  try{
   if(await handle.queryPermission({mode:'readwrite'})!=='granted'){report('端末に保存済み・元ファイルの権限なし');return false}
   const actual=await(await handle.getFile()).text();
   if(actual!==latest.baseline&&actual!==raw){report('端末に保存済み・元ファイル変更','error');return false}
   if(actual!==raw){const w=await handle.createWritable();await w.write(raw);await w.close()}
   const saved=await updateRecord(id,r=>({...r,baseline:raw,dirty:r.revision!==record.revision}));
   if(saved&&currentId===id){baseline=raw;if(saved.revision===record.revision&&editVersion===storedVersion){dirty=false;report('保存済み')}}
   return true;
  }catch(e){
   if(e.name==='NotFoundError'){const saved=await updateRecord(id,r=>r.revision===record.revision?{...r,handle:null,baseline:null,dirty:true}:null);if(saved&&currentId===id){currentHandle=null;baseline=null;report('元ファイルがありません。端末に保存済み')}}
   else report('端末に保存済み・元ファイルへの保存失敗','error');
   return false;
  }
 }).catch(error=>{console.warn(error);return false});
 externalWrites.set(id,job);job.finally(()=>{if(externalWrites.get(id)===job)externalWrites.delete(id)});
 return job;
}
function enqueue(){
 if(!currentId)return Promise.resolve(true);
 const id=currentId,version=editVersion,data=snapshot(),record={id,updated:Date.now(),data,handle:currentHandle,baseline,dirty:true,sourceKey:currentSourceKey,revision:crypto.randomUUID()};
 cloudIndicator('保存中…');
 pendingWrites=pendingWrites.catch(()=>false).then(async()=>{
  try{
   const saved=await updateRecord(id,r=>({...record,baseline:r.baseline!==undefined?r.baseline:record.baseline}));
   if(!saved)throw Error('ノートの端末内コピーが見つかりません');
   if(currentId===id){storedVersion=version;cloudIndicator('端末に保存済み','ok')}
   syncExternal(saved);
   return true;
  }catch(e){if(currentId===id)cloudIndicator('端末への保存失敗：'+e.message,'error');return false}
 });
 return pendingWrites;
}
window.cloudEdited=()=>{dirty=true;editVersion++;cloudIndicator('編集中');clearTimeout(saveTimer);saveTimer=setTimeout(enqueue,300)};
async function flushChanges(){
 clearTimeout(saveTimer);
 if(!currentId)return true;
 await pendingWrites.catch(()=>false);
 // An untouched or already locally saved notebook always permits navigation.
 while(editVersion!==storedVersion){if(!await enqueue())return false;clearTimeout(saveTimer)}
 return true;
}
function download(){const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=currentHandle?.name||fileName();a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);cloudIndicator('端末に保存済み・元ファイルを置換してください','ok')}
async function saveCloud(){
 try{
  if(!currentId)return false;
  if(currentHandle){const perm=await currentHandle.requestPermission({mode:'readwrite'});if(perm!=='granted'){if(await flushChanges())download();return true}}
  else if(window.showSaveFilePicker){
   const handle=await showSaveFilePicker({suggestedName:fileName(),types:[{description:'英文ノート',accept:{'application/json':['.json']}}]});
   const actual=await(await handle.getFile()).text();
   if(actual&&actual!==JSON.stringify(snapshot(),null,2)&&!confirm('選んだファイルを現在のノートで置き換えますか？'))return false;
   currentHandle=handle;baseline=actual;
   await updateRecord(currentId,r=>({...r,handle,baseline:actual}));
  }
  if(!await flushChanges())return false;
  if(!currentHandle){download();return true}
  if(!await enqueue())return false;
  const job=externalWrites.get(currentId);
  if(job&&!await job){if($('cloud-indicator').textContent.includes('元ファイル変更'))alert('外部で変更されたため上書きしていません。端末内の内容は保持されています。');else download()}
  return true;
 }catch(e){if(e.name!=='AbortError')cloudIndicator('保存失敗：'+e.message,'error');return false}
}
async function activate(data,id,handle=null,base=null,isDirty=false,sourceKey=null,revision=null){if(!valid(data))throw Error('ノート形式が正しくありません');currentId=id;currentHandle=handle;currentSourceKey=sourceKey;baseline=base;dirty=isDirty;editVersion=storedVersion=0;pendingWrites=Promise.resolve(true);receiveNative(structuredClone(data));model.cloudId=id;await dbAction('notes','put',[{id,data:snapshot(),handle,baseline,dirty:isDirty,updated:Date.now(),sourceKey,revision:revision||crypto.randomUUID()}],true);await dbAction('settings','put',[id,'last'],true);cloudIndicator(isDirty||!handle?'端末に保存済み':'保存済み','ok');await refreshChoices()}
async function sameEntry(a,b){try{return !!(a&&b&&await a.isSameEntry(b))}catch{return false}}
async function matchingRecord(handle,file){const records=await dbAction('notes','getAll');for(const r of records){if(handle&&r.handle&&await sameEntry(r.handle,handle))return r;if(!handle&&!r.handle&&r.sourceKey===file.name+':'+file.size+':'+file.lastModified)return r}return null}
async function importFile(file,handle=null){if(opening)return;opening=true;try{const raw=await file.text(),data=JSON.parse(raw);if(!valid(data))throw Error('英文ノートのJSON形式ではありません。個別ノートを選んでください。');if(currentId&&!await flushChanges())return;const saved=await matchingRecord(handle,file);data.fileName=data.fileName||file.name;let chosen=data,base=raw,isDirty=false;if(saved&&saved.dirty&&JSON.stringify(saved.data)!==JSON.stringify(data)){if(raw===saved.baseline||confirm('端末に未反映の編集があります。端末版を開きますか？（キャンセルでファイル版）')){chosen=saved.data;base=saved.baseline;isDirty=true}else await dbAction('notes','put',[{...saved,id:crypto.randomUUID(),handle:null,baseline:null,dirty:true}],true)}const id=saved?.id||crypto.randomUUID();await activate(chosen,id,handle,base,isDirty,handle?null:file.name+':'+file.size+':'+file.lastModified);if(!handle){const r=await dbAction('notes','get',[id]);r.sourceKey=file.name+':'+file.size+':'+file.lastModified;await dbAction('notes','put',[r],true)}await refreshChoices()}finally{opening=false}}
async function newCloudNote(){if(currentId&&!await flushChanges())return;const name=prompt('ノートの名前','新しいノート');if(name===null)return;const data={text:'',draft:'',notes:[],orphans:[],size:18,layoutVersion:2,fileName:name.trim()||'新しいノート'};await activate(data,crypto.randomUUID(),null,null,true);$('edit-source').click()}
async function readFolder(){folderItems=[];if(selectedNoteFolder){for await(const [name,handle] of selectedNoteFolder.entries())if(handle.kind==='file'&&/\.json$/i.test(name))folderItems.push({name,handle})}else for(const f of portableFolderFiles)if(/\.json$/i.test(f.name))folderItems.push({name:f.webkitRelativePath||f.name,file:f});folderItems.sort((a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true}))}
async function refreshChoices(){const records=await dbAction('notes','getAll');const select=$('note-select'),recent=$('recent-notes');noteChoices=new Map();select.replaceChildren(new Option('ノートを選択',''));recent.replaceChildren();let selected='';for(let i=0;i<folderItems.length;i++){const item=folderItems[i],key='folder:'+i;let record=null;if(item.handle){for(const r of records)if(r.handle&&await sameEntry(r.handle,item.handle)){record=r;break}}else record=records.find(r=>r.sourceKey===item.file.name+':'+item.file.size+':'+item.file.lastModified);noteChoices.set(key,{item,record});select.add(new Option(item.name,key));if(record?.id===currentId)selected=key}
for(const r of records.sort((a,b)=>b.updated-a.updated)){if(!Array.from(noteChoices.values()).some(v=>v.record?.id===r.id)){const key='local:'+r.id;noteChoices.set(key,{record:r});select.add(new Option(r.data.fileName+'（端末）',key));if(r.id===currentId)selected=key}if(recent.children.length<15){const b=document.createElement('button');b.textContent='最近：'+r.data.fileName;b.onclick=()=>{openRecord(r,true).catch(e=>cloudIndicator(e.message,'error'));$('open-panel').hidden=true};recent.append(b)}}select.value=selected}
// A previously opened notebook already has a durable copy. Opening that
// copy never asks for disk permissions or waits on the original file.
// "ファイルを開く" can explicitly reload a newer external copy.
async function openRecord(r){
 if(!r||opening)return;
 opening=true;
 try{
  if(!await flushChanges())return;
  const latest=await dbAction('notes','get',[r.id]);
  if(!latest)return;
  await activate(latest.data,latest.id,latest.handle||null,latest.baseline??null,latest.dirty??true,latest.sourceKey??null,latest.revision??null);
 }finally{opening=false}
}
$('note-select').onchange=async()=>{if($('note-select').disabled)return;$('note-select').disabled=true;try{const v=noteChoices.get($('note-select').value);if(!v){await closeCurrentNote();return}try{if(v.record)await openRecord(v.record,true);else if(v.item)await importFile(v.item.file||await v.item.handle.getFile(),v.item.handle||null)}catch(e){cloudIndicator(e.message,'error')}finally{await refreshChoices()}}finally{$('note-select').disabled=false}};
$('open-folder').onclick=async()=>{try{if(!window.showDirectoryPicker){$('note-folder').click();return}selectedNoteFolder=await showDirectoryPicker({mode:'readwrite'});portableFolderFiles=[];await dbAction('settings','put',[selectedNoteFolder,'folder'],true);await dbAction('settings','delete',['portable-folder'],true);await readFolder();await refreshChoices();cloudIndicator('フォルダを開きました')}catch(e){if(e.name!=='AbortError')cloudIndicator(e.message,'error')}};
$('note-folder').onchange=async e=>{try{if(e.target.files.length){selectedNoteFolder=null;portableFolderFiles=Array.from(e.target.files);await dbAction('settings','put',[portableFolderFiles.map(file=>({file,path:file.webkitRelativePath||file.name})),'portable-folder'],true);await dbAction('settings','delete',['folder'],true);await readFolder();await refreshChoices()}}catch(e){cloudIndicator(e.message,'error')}finally{e.target.value=''}};
$('open-json').onclick=async()=>{try{if(window.showOpenFilePicker){const [h]=await showOpenFilePicker({types:[{description:'英文ノート',accept:{'application/json':['.json']}}]});await importFile(await h.getFile(),h)}else $('note-file').click()}catch(e){if(e.name!=='AbortError')cloudIndicator(e.message,'error')}};
$('import-copy').onclick=()=>$('note-file').click();
$('note-file').onchange=async e=>{try{if(e.target.files[0])await importFile(e.target.files[0])}catch(e){cloudIndicator(e.message,'error')}finally{e.target.value=''}};
$('rename-note').onclick=()=>{if(!currentId)return;const name=prompt('ノート名（ファイル名は変更しません）',model.fileName);if(name?.trim()){model.fileName=name.trim();title();persist();refreshChoices()}};
$('open-menu').onclick=()=>{$('open-panel').hidden=!$('open-panel').hidden;$('more-panel').hidden=true};$('more-menu').onclick=()=>{$('more-panel').hidden=!$('more-panel').hidden;$('open-panel').hidden=true};document.addEventListener('click',e=>{if(!e.target.closest('.menu-wrap')||e.target.closest('.menu-panel button')){$('open-panel').hidden=true;$('more-panel').hidden=true}});
$('close-annotation').onclick=()=>{reset();layout()};$('settings-menu').onclick=()=>$('settings-dialog').showModal();$('close-settings').onclick=()=>$('settings-dialog').close();$('batch-menu').onclick=()=>$('batch-file').click();

function showEmptyNote(){currentId=null;currentHandle=null;currentSourceKey=null;baseline=null;dirty=false;editVersion=storedVersion=0;pendingWrites=Promise.resolve(true);receiveNative({text:'',draft:'',notes:[],orphans:[],size:18,layoutVersion:2,fileName:'名称未設定'});cloudIndicator('未選択');}
async function closeCurrentNote(){clearTimeout(saveTimer);if(currentId&&!await flushChanges()){if(!confirm('端末への保存に失敗しました。編集を破棄して閉じますか？'))return;}await dbAction('settings','delete',['last'],true);showEmptyNote();await refreshChoices()}
async function deleteCurrentNote(){if(!currentId)return;const id=currentId,name=model.fileName||'このノート';if(!confirm('「'+name+'」の端末内コピーを削除します。元のJSONファイルやGoogle Driveには影響しません。削除しますか？'))return;clearTimeout(saveTimer);await pendingWrites.catch(()=>{});await dbAction('notes','delete',[id],true);await dbAction('settings','delete',['last'],true);showEmptyNote();await refreshChoices();cloudIndicator('端末内コピーを削除しました','ok')}
async function resetLocalNotes(){if(!confirm('端末内のノート・履歴・フォルダ参照を削除します。元のJSONやGoogle Driveは削除しません。初期化しますか？'))return;clearTimeout(saveTimer);await pendingWrites.catch(()=>{});showEmptyNote();selectedNoteFolder=null;portableFolderFiles=[];folderItems=[];legacyNote=null;localStorage.removeItem('english-margin-v1');await dbAction('notes','clear',[],true);await dbAction('settings','clear',[],true);await refreshChoices();if((await dbAction('notes','getAll')).length)throw Error('端末データが残っています');$('restore-last').checked=false;cloudIndicator('端末データを初期化しました','ok')}
$('close-current-note').onclick=()=>closeCurrentNote().catch(e=>cloudIndicator(e.message,'error'));
$('delete-local-note').onclick=()=>deleteCurrentNote().catch(e=>cloudIndicator(e.message,'error'));
$('reset-local-notes').onclick=()=>resetLocalNotes().catch(e=>cloudIndicator(e.message,'error'));
$('restore-last').onchange=async e=>{await dbAction('settings','put',[e.target.checked,'restore-last'],true);cloudIndicator(e.target.checked?'前回のノートを次回から復元':'起動時の自動復元をオフにしました','ok')};
(async()=>{try{$('restore-last').checked=await dbAction('settings','get',['restore-last'])===true}catch(e){console.warn(e)}})();

window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});$('install-app').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else $('install-dialog').showModal()};$('close-install').onclick=()=>$('install-dialog').close();
(async()=>{try{const h=await dbAction('settings','get',['folder']);if(h&&await h.queryPermission({mode:'read'})==='granted')selectedNoteFolder=h;else {const saved=await dbAction('settings','get',['portable-folder'])||[];portableFolderFiles=saved.map(x=>{if(x.file){const f=new File([x.file],x.file.name,{type:x.file.type,lastModified:x.file.lastModified});Object.defineProperty(f,'webkitRelativePath',{value:x.path});return f}return x})}await readFolder();const id=await dbAction('settings','get',['last']);const r=id&&await dbAction('notes','get',[id]);if(r&&valid(r.data)&&await dbAction('settings','get',['restore-last'])===true)await openRecord(r);else if(!id&&legacyNote&&valid(legacyNote)&&await dbAction('settings','get',['restore-last'])===true)await activate(legacyNote,crypto.randomUUID(),null,null,true);await refreshChoices()}catch(e){cloudIndicator('復元できません：'+e.message,'error')}})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(console.warn);

