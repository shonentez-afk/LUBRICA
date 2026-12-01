"use strict";
function csvCell(v){return`"${String(v??"").replace(/"/g,'""')}"`}
function download(name,blob){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},200)}
let activeDatabaseFileHandle=null;
let activeDatabaseDirectoryHandle=null;
let fileAutosaveTimer=null;
// File writes are serialized per application session. Never queue a stale database snapshot.
let fileWriteTail=Promise.resolve(),activeFileSession=null,fileSessionEpoch=0;
function fileState(text){if(activeFileSession)activeFileSession.statusText=text;const el=$("#saveState");if(el)el.textContent=text}
function bindDatabaseFile(handle=null,baseline=null,directory=null){
  clearTimeout(fileAutosaveTimer);fileAutosaveTimer=null;fileSessionEpoch++;
  activeDatabaseFileHandle=handle;activeDatabaseDirectoryHandle=directory;
  activeFileSession=handle?{handle,baseline,lastSavedState:null,paused:false,reported:false,pauseReason:"",pauseSequence:0,statusText:""}:null;
  return activeFileSession;
}
function staleFileError(e){return ['InvalidStateError','NotReadableError'].includes(e?.name)||/state cached in an interface object|state had changed since it was read from disk/i.test(String(e?.message||e))}
function externalFileChange(){const e=new Error('JSON-файл изменён вне текущей сессии. Сохраните отдельную копию.');e.name='FileChangedError';return e}
function filePermissionError(e){return ['FileWritePermissionError','NotAllowedError','SecurityError'].includes(e?.name)}
function permissionRequired(){const e=new Error('Не выдано разрешение браузера на запись JSON.');e.name='FileWritePermissionError';return e}
async function fileWritePermission(handle,{request=false}={}){
  // Request directly inside the user gesture, before reading/normalizing large JSON or joining the write queue.
  // The timer is allowed to query only; it must never start a permission prompt.
  const mode={mode:'readwrite'};
  try{
    if(request&&typeof handle.requestPermission==='function')return (await handle.requestPermission(mode))==='granted';
    if(typeof handle.queryPermission==='function')return (await handle.queryPermission(mode))==='granted';
    return true; // Older implementations and handles without the permission API: createWritable remains the gate.
  }catch(e){if(filePermissionError(e)||e?.name==='AbortError')return false;throw e}
}
async function readDatabaseFileText(handle){
  try{return await (await handle.getFile()).text()}
  catch(e){if(!staleFileError(e))throw e;return await (await handle.getFile()).text()}
}
async function sameFile(a,b){if(a===b)return true;if(!a||!b)return false;if(typeof a.isSameEntry!=='function')return a.name===b.name;return await a.isSameEntry(b)}
async function writeDatabaseToHandle(db,handle,session,{manual=false}={}){
  const snapshot=JSON.stringify(db,null,2);
  const ensure=()=>{if(!session||session!==activeFileSession||session.handle!==handle)throw new Error('Сессия файла изменилась')};
  ensure();
  let data=snapshot;
  if(manual){const copy=JSON.parse(snapshot);copy.appVersion=APP_VERSION;copy.meta={...(copy.meta||{}),exportedAt:new Date().toISOString()};data=JSON.stringify(copy,null,2)}
  let attempted=false;
  for(let attempt=0;attempt<2;attempt++){
    ensure();let writable=null;
    try{
      const disk=await readDatabaseFileText(handle);ensure();
      // A failed close may already have committed: compare exact contents before retry.
      if(attempted&&disk===data){session.baseline=data;session.lastSavedState=snapshot;return true}
      if(disk!==session.baseline)throw externalFileChange();
      if(!manual&&(disk===data||session.lastSavedState===snapshot)){session.lastSavedState=snapshot;return true}
      if(!await fileWritePermission(handle))throw permissionRequired();ensure();
      writable=await handle.createWritable({mode:'exclusive'});ensure();
      if(await readDatabaseFileText(handle)!==session.baseline)throw externalFileChange();ensure();
      attempted=true;await writable.write(data);ensure();
      if(await readDatabaseFileText(handle)!==session.baseline)throw externalFileChange();ensure();
      await writable.close();writable=null;
      const saved=await readDatabaseFileText(handle);ensure();
      if(saved!==data)throw externalFileChange();
      session.baseline=data;session.lastSavedState=snapshot;return true;
    }catch(e){
      if(writable&&typeof writable.abort==='function')try{await writable.abort()}catch(_){}
      if(session!==activeFileSession)throw e;
      if(attempt===0&&staleFileError(e))continue;
      throw e;
    }
  }
}
async function pauseFileAutosave(session,e){
  if(session!==activeFileSession)return false;
  const reason=e?.name==='FileChangedError'?'conflict':filePermissionError(e)?'permission':'failure';
  // A later denied permission must not downgrade an existing conflict/failure into a resumable state.
  if(session.paused&&session.pauseReason&&session.pauseReason!=='permission'&&reason==='permission')return false;
  session.paused=true;session.pauseReason=reason;const seq=++session.pauseSequence;clearTimeout(fileAutosaveTimer);fileAutosaveTimer=null;
  const action=reason==='permission'?' · разрешите запись через «Сохранить JSON»':' · сохраните копию';
  const label=reason==='conflict'?'JSON изменён извне':reason==='permission'?'Нет разрешения на запись JSON':'Запись JSON приостановлена';
  fileState('● '+label+action);
  let recovered=false;
  try{const db=LubricaCore.State.getDatabase();if(db)recovered=!!(await LubricaCore.Storage?.saveRecovery?.(db,'file-autosave-failed'))}catch(_){}
  if(session!==activeFileSession||!session.paused||seq!==session.pauseSequence)return false;
  fileState((recovered?'● Автокопия обновлена':'● Изменения в памяти')+' · '+label+action);
  if(!session.reported){session.reported=true;console.warn('File autosave paused',e);
    const message=reason==='permission'?'Автосохранение в файл ожидает разрешения браузера. Нажмите «Сохранить JSON» и разрешите запись в текущий файл.':reason==='conflict'?'Автосохранение остановлено: JSON-файл изменён извне. Нажмите «Сохранить JSON» и выберите новый файл.':'Автосохранение в JSON-файл приостановлено: '+(e.message||e)+'. Нажмите «Сохранить JSON» и выберите новый файл.';
    window.LubricaSystem?.notify?.(message+' '+(recovered?'Автокопия обновлена.':'Надёжная автокопия не подтверждена.'),'warn',{module:'autosave',stack:e?.stack||''});
  }
  return false;
}
function queueFileSave(session=activeFileSession,{manual=false}={}){
  if(!session)return Promise.resolve(true);
  const run=async()=>{
    if(session!==activeFileSession||session.paused||LubricaCore.State.isDemo()!==false)return false;
    try{
      const db=LubricaCore.State.getDatabase();if(!db)return false;
      const report=window.LubricaCore?.DatabaseSafety?.inspect?.(db);if(report&&!report.ok)throw new Error('Сохранение остановлено: '+report.issues.join(' '));
      await writeDatabaseToHandle(db,session.handle,session,{manual});
      if(session===activeFileSession&&!session.paused)fileState('● '+(manual?'Сохранено':'Автосохранено')+' · '+session.handle.name);
      return session===activeFileSession&&!session.paused;
    }catch(e){return await pauseFileAutosave(session,e)}
  };
  const result=fileWriteTail.then(run,run);fileWriteTail=result.catch(()=>false);return result;
}
function preferredDatabaseName(db){const plant=String(db?.plants?.[0]?.name||'').trim(),project=String(db?.project?.name||'').trim();return ((!plant||/^завод$/i.test(plant))&&project&&!/^завод$/i.test(project))?project:(plant||project||'Рабочая база')}
function backupFileName(db){const base=safeDbFileName(preferredDatabaseName(db)).replace(/\.json$/i,'');const d=new Date(),pad=n=>String(n).padStart(2,'0');return `${base}_backup_${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.json`}
async function autosaveActiveFile(){if(window.LubricaCore?.State?.isDemo?.()!==false||!activeFileSession)return true;return queueFileSave()}
function scheduleFileAutosave(event){
  // General JSON import and recovery also activate databases. Detach the old file
  // synchronously, before the new database could be written to the previous file.
  if(event?.detail?.reason==='activate'||event?.detail?.reason==='demo-start'){bindDatabaseFile();return}
  if(window.LubricaCore?.State?.isDemo?.()!==false||!activeFileSession||activeFileSession.paused)return;
  fileState('● Изменения ожидают записи · '+activeFileSession.handle.name);
  clearTimeout(fileAutosaveTimer);fileAutosaveTimer=setTimeout(()=>{fileAutosaveTimer=null;autosaveActiveFile()},700)
}
window.addEventListener('lubrica:database-changed',scheduleFileAutosave);
async function createBackupJson(){if(window.LubricaCore?.State?.isDemo?.()!==false){toast('Бекап создаётся только для рабочей базы','warn');return}const db=LubricaCore.State.getDatabase();if(!db)return;download(backupFileName(db),new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));toast('Резервная копия JSON создана')}
function restoreBackupPicker(){const i=$("#backupJsonFileInput");if(i){i.value='';i.click()}}
async function restoreRecoverySession(){
  try{
    if(!window.LubricaCore?.State?.hasRecovery?.()){toast('Автокопия рабочей базы не найдена','warn');return}
    const meta=LubricaCore.Storage?.getRecoveryMeta?.();
    const label=meta?.savedAt?new Date(meta.savedAt).toLocaleString('ru-RU'):'неизвестное время';
    if(!confirm(`Восстановить рабочую базу из автокопии (${label})? Демонстрационная база будет закрыта.`))return;
    const snapshot=await LubricaCore.Storage?.loadRecovery?.();
    if(!snapshot){toast('Автокопия не найдена','warn');return}
    if(window.LubricaCore?.State?.isDemo?.()===false&&!(await prepareDatabaseSwitch()))return;
    const legacy=LubricaCore.State.activateDatabase(snapshot,'recovery');
    if(!legacy){toast('Автокопия не найдена','warn');return}
    state=legacy;bindDatabaseFile();selectedId=state.points?.[0]?.id||null;selectedRows.clear();scope='all';
    updateProjectName();renderAll();window.LubricaStructure?.render?.();toast('Рабочая база восстановлена из автокопии');
  }catch(e){toast(`Ошибка восстановления автокопии: ${e.message}`,'error')}
}
async function restoreBackupSelected(file){if(!file)return;try{const prepared=window.LubricaCore?.DatabaseSafety?.parseAndPrepare?LubricaCore.DatabaseSafety.parseAndPrepare(await file.text(),file.name):{database:JSON.parse(await file.text()),migrated:false,report:{warnings:[]}};if(!confirm('Восстановить рабочую базу из этой резервной копии? Текущий файл не будет перезаписан автоматически.'))return;if(window.LubricaCore?.State?.isDemo?.()===false&&!(await prepareDatabaseSwitch()))return;bindDatabaseFile();state=LubricaCore.State.activateDatabase(prepared.database,'backup');selectedId=state.points?.[0]?.id||null;selectedRows.clear();scope='all';updateProjectName();renderAll();window.LubricaStructure?.render?.();toast('Бекап восстановлен в рабочую сессию. Для записи на диск нажмите «Сохранить JSON».')}catch(e){toast(`Ошибка восстановления бекапа: ${e.message}`,'error')}}
function safeDbFileName(name){const x=String(name||'База карты смазки').trim().replace(/[\/:*?"<>|]+/g,'_').replace(/\s+/g,'_');return (x||'База_карты_смазки')+'.json'}
async function prepareDatabaseSwitch(){
  if(window.LubricaCore?.State?.isDemo?.()!==false)return true;
  try{clearTimeout(fileAutosaveTimer);fileAutosaveTimer=null;const disk=await autosaveActiveFile();await fileWriteTail;const recovery=await flushRecovery('database-switch');const archived=await LubricaCore.Storage?.archiveCurrent?.('database-switch');if(!disk||!recovery||!archived)return confirm('Не все защитные копии подтверждены. Сохраните отдельный JSON перед сменой базы. Всё равно продолжить?');return true}catch(e){console.warn('Database switch safety failed',e);window.LubricaSystem?.notify?.(`Не удалось завершить защитное сохранение перед сменой базы: ${e.message||e}`,'error',{module:'autosave',stack:e?.stack||''});return confirm('Не удалось полностью завершить защитное автосохранение. Всё равно продолжить?')}
}
async function restoreArchivedSession(){
  try{const db=await LubricaCore.Storage?.loadArchivedRecovery?.();if(!db){toast('Предыдущая рабочая сессия не найдена','warn');return}if(!confirm('Восстановить предыдущую рабочую сессию?'))return;if(window.LubricaCore?.State?.isDemo?.()===false&&!(await prepareDatabaseSwitch()))return;state=LubricaCore.State.activateDatabase(db,'archived-recovery');bindDatabaseFile();selectedId=state.points?.[0]?.id||null;selectedRows.clear();scope='all';updateProjectName();renderAll();window.LubricaStructure?.render?.();toast('Предыдущая рабочая сессия восстановлена')}catch(e){toast(`Ошибка восстановления: ${e.message}`,'error')}
}
async function createNewDatabase(){
  const proceed=()=>openAction("Новая база","Укажите название базы. После нажатия «Выбрать папку» приложение предложит каталог для хранения JSON-файла.",[{label:"Отмена",kind:"ghost"},{label:"Выбрать папку и создать",kind:"primary",run:async()=>{const name=$("#newDatabaseName")?.value.trim()||"Новая база";try{let dir=null,fileHandle=null,baseline=null;if(window.showDirectoryPicker){dir=await window.showDirectoryPicker({mode:'readwrite'});fileHandle=await dir.getFileHandle(safeDbFileName(name),{create:true});baseline=await readDatabaseFileText(fileHandle);if(baseline.length)throw new Error('Файл с таким названием уже существует. Выберите другое название базы.')}const db=LubricaCore.Database.createEmpty(name);db.rules=clone(defaultRules);state=LubricaCore.State.activateDatabase(db,'new');selectedId=null;selectedRows.clear();scope="all";const session=bindDatabaseFile(fileHandle,baseline,dir),saved=fileHandle?await queueFileSave(session,{manual:true}):false;updateProjectName();renderAll();$$(`.main-view`).forEach(v=>v.classList.toggle("active",v.id==="structureView"));$$(`.rail-item`).forEach(b=>b.classList.toggle("active",b.dataset.view==="structureView"));window.LubricaStructure?.render?.();toast(saved?`Создана база ${fileHandle.name}`:'Новая база открыта. Для записи на диск используйте «Сохранить JSON».');return true}catch(err){if(err?.name==='AbortError')return false;toast(`Не удалось создать базу: ${err.message}`,"error");return false}}}],`<label>Название базы<input id="newDatabaseName" value="Новая база" autofocus></label><small class="field-help">В Chrome/Edge можно выбрать папку и сразу создать JSON. В других браузерах будет доступно обычное сохранение файла.</small>`);
  const db=window.LubricaCore?.State?.getDatabase?.();const hasData=window.LubricaCore?.State?.isDemo?.()===false;if(hasData)openAction("Создать новую базу?","Текущая база будет заменена в приложении. Сохраните её при необходимости.",[{label:"Отмена",kind:"ghost"},{label:"Продолжить",kind:"danger",run:async()=>{if(await prepareDatabaseSwitch())proceed();return true}}]);else proceed();
}
async function openJsonPicker(){
  const switching=window.LubricaCore?.State?.isDemo?.()===false,epoch=fileSessionEpoch;
  if(switching&&!confirm('Открыть другую базу? Текущая рабочая база будет предварительно автосохранена.'))return;
  // Open the picker while user activation still exists. Do not await the old session's disk/recovery writes first.
  if(window.showOpenFilePicker){
    let h;
    try{[h]=await window.showOpenFilePicker({multiple:false,types:[{description:'JSON база LUBRICA',accept:{'application/json':['.json']}}]})}
    catch(e){if(e?.name==='AbortError')return;console.warn(e)}
    if(h){
      try{
        if(epoch!==fileSessionEpoch)return;
        let granted=false;
        try{granted=await fileWritePermission(h,{request:true})}catch(e){console.warn('JSON write permission unavailable',e)}
        if(epoch!==fileSessionEpoch)return;
        if(switching&&!(await prepareDatabaseSwitch()))return;
        if(epoch!==fileSessionEpoch)return;
        const raw=await readDatabaseFileText(h);if(epoch!==fileSessionEpoch)return;
        await openJsonSelected({name:h.name,text:async()=>raw},h,{writeGranted:granted});
      }catch(e){toast('Ошибка открытия JSON: '+(e.message||e),'error')}
      return;
    }
  }
  if(epoch!==fileSessionEpoch)return;
  const input=$("#jsonFileInput");if(!input)return;input.value="";input.click();
}
async function openJsonSelected(file,handle=null,{writeGranted=true}={}){
  if(!file)return false;
  try{
    const epoch=fileSessionEpoch,raw=await file.text();
    if(epoch!==fileSessionEpoch)return false;
    // The fallback HTML input has no write handle; preserve the old session before activating the selected database.
    if(!handle&&window.LubricaCore?.State?.isDemo?.()===false&&!(await prepareDatabaseSwitch()))return false;
    if(epoch!==fileSessionEpoch)return false;
    await handleFiles([{name:file.name,text:async()=>raw}]);
    const session=bindDatabaseFile(handle,handle?raw:null);
    if(session&&!writeGranted)await pauseFileAutosave(session,permissionRequired());
    if(session&&session!==activeFileSession)return false;
    updateProjectName();window.LubricaStructure?.render?.();
    toast(handle?(writeGranted?'JSON-база открыта · автосохранение в файл включено':'JSON-база открыта без разрешения на запись. Нажмите «Сохранить JSON» для разрешения.'):'JSON-база открыта · изменения сохраняются локально; «Сохранить JSON» выберет файл',handle&&!writeGranted?'warn':undefined);
    return true;
  }catch(err){toast(`Ошибка открытия JSON: ${err.message}`,"error");return false}
}
async function exportJson(options={}){
  if(window.LubricaCore?.State?.isDemo?.()!==false){toast('Сначала создайте новую рабочую базу или откройте JSON','warn');return}
  const current=window.LubricaCore?.State?.getDatabase?.();if(!current){toast('Рабочая база недоступна','error');return}
  const old=activeFileSession,asCopy=options?.asCopy===true;
  if(old&&!asCopy&&(!old.paused||old.pauseReason==='permission')){
    let granted=false;
    try{granted=await fileWritePermission(old.handle,{request:true})}catch(e){console.warn('JSON write permission unavailable',e)}
    if(old!==activeFileSession)return;
    if(old.paused&&old.pauseReason!=='permission'){toast('Запись остановлена. Нажмите «Сохранить JSON» и выберите новый файл.','warn');return}
    if(!granted){
      await pauseFileAutosave(old,permissionRequired());
      if(old!==activeFileSession||!old.paused||old.pauseReason!=='permission')return;
      // A new button press provides fresh activation for the Save As picker.
      if(typeof openAction==='function')openAction('Нет разрешения на запись','Изменения остаются в рабочей сессии. Разрешите запись в текущий файл при следующем сохранении или сохраните отдельную копию.',[{label:'Отмена',kind:'ghost'},{label:'Сохранить копию JSON',kind:'primary',run:()=>exportJson({asCopy:true})}]);
      else toast('Нет разрешения на запись JSON. Разрешите запись или сохраните копию.','warn');
      return;
    }
    if(old.paused){old.paused=false;old.pauseReason='';old.pauseSequence++;old.reported=false}
    const ok=await queueFileSave(old,{manual:true});
    if(ok)toast('База сохранена: '+old.handle.name);
    else if(old===activeFileSession)toast(old.pauseReason==='permission'?'Разрешите запись через «Сохранить JSON».':'Запись остановлена. Нажмите «Сохранить JSON» повторно и выберите новый файл.','warn');
    return;
  }
  const report=window.LubricaCore?.DatabaseSafety?.inspect?.(current);if(report&&!report.ok){toast('Сохранение остановлено: '+report.issues.join(' '),'error');return}
  const epoch=fileSessionEpoch,copyName=(old?.paused||asCopy)?backupFileName(current):safeDbFileName(preferredDatabaseName(current));
  try{
    if(window.showSaveFilePicker){
      const handle=await window.showSaveFilePicker({suggestedName:copyName,types:[{description:'JSON база LUBRICA',accept:{'application/json':['.json']}}]});
      if(!handle||epoch!==fileSessionEpoch)return;
      if(old&&(old.paused||asCopy)&&await sameFile(handle,old.handle)){toast('Выберите другой JSON-файл, чтобы сохранить обе версии базы.','warn');return}
      const baseline=await readDatabaseFileText(handle);
      if(epoch!==fileSessionEpoch)return;
      const session=bindDatabaseFile(handle,baseline);if(await queueFileSave(session,{manual:true}))toast('База сохранена: '+handle.name);
      return;
    }
  }catch(err){if(err?.name==='AbortError')return;toast(`Не удалось выбрать файл: ${err.message}. Сохраняется отдельная копия.`,'warn')}
  if(epoch!==fileSessionEpoch)return;
  const db=JSON.parse(JSON.stringify(LubricaCore.State.getDatabase()));
  db.appVersion=APP_VERSION;db.meta={...(db.meta||{}),exportedAt:new Date().toISOString()};
  download(copyName,new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));toast('JSON-копия подготовлена');
}
