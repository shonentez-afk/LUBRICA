(function(global){
  'use strict';
  const Core=global.LubricaCore=global.LubricaCore||{};
  let database=null;
  let mode='demo';
  let source='demo';

  function notify(reason='change'){
    try{global.dispatchEvent(new CustomEvent('lubrica:database-changed',{detail:{database,mode,source,reason}}))}catch(e){}
  }
  function startDemo(fallbackLegacy){
    database=Core.Database.fromLegacy(fallbackLegacy);
    mode='demo';source='demo';
    notify('demo-start');
    return Core.Database.toLegacy(database);
  }
  function loadLegacy(fallbackLegacy){return startDemo(fallbackLegacy)}
  function saveLegacy(legacy){
    database=Core.Database.syncLegacy(database,legacy);
    if(mode==='work')Core.Storage.saveRecovery(database,'edit');
    notify('edit');
    return database;
  }
  function toDatabase(legacy){return Core.Database.fromLegacy(legacy)}
  function reconcileRuntimeBindings(){
    try{return global.LubricaComponentBinding?.reconcileDatabase?.(database)||null}catch(e){console.warn('Component binding reconciliation failed',e);return null}
  }
  function setDatabase(db){
    database=Core.Database.normalize(db);
    reconcileRuntimeBindings();
    if(mode==='work')Core.Storage.saveRecovery(database,'update');
    notify('update');
    return Core.Database.toLegacy(database);
  }
  // R9: check the fully normalized detached candidate before replacing the live database.
  function applyCheckedDatabase(next,expectedSnapshot,validate){
    if(mode!=='work'||!database||JSON.stringify(database)!==expectedSnapshot)throw new Error('Рабочая база изменилась после предпросмотра.');
    if(typeof validate!=='function')throw new Error('Отсутствует проверка транзакции.');
    const prepared=Core.Database.normalize(next);
    global.LubricaComponentBinding?.reconcileDatabase?.(prepared);
    const result=validate(database,prepared);
    if(!result?.ok)throw new Error((result?.issues||['Проверка транзакции не пройдена.']).join('; '));
    if(JSON.stringify(database)!==expectedSnapshot)throw new Error('Исходная база изменилась во время подготовки.');
    const legacy=Core.Database.toLegacy(prepared);
    database=prepared;
    try{Core.Storage.saveRecovery(database,'r9-checked-transaction')}catch(e){console.warn('Recovery save failed',e);global.LubricaApp?.showToast?.('Пакет применён в памяти. Сохраните JSON вручную.','warn');}
    notify('update');
    return legacy;
  }
  function activateDatabase(db,newSource='json'){
    database=Core.Database.normalize(db);
    mode='work';source=newSource||'work';
    reconcileRuntimeBindings();
    Core.Storage.saveRecovery(database,'activate');
    notify('activate');
    return Core.Database.toLegacy(database);
  }
  async function restoreRecovery(){
    const db=await Core.Storage.loadRecovery();
    if(!db)return null;
    return activateDatabase(db,'recovery');
  }
  function getDatabase(){return database}
  function getMode(){return mode}
  function getSource(){return source}
  function isDemo(){return mode!=='work'}
  function hasRecovery(){return Core.Storage.hasRecovery()}
  Core.State={loadLegacy,startDemo,saveLegacy,toDatabase,setDatabase,applyCheckedDatabase,activateDatabase,restoreRecovery,getDatabase,getMode,getSource,isDemo,hasRecovery};
})(window);
