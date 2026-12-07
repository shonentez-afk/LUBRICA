(function(global){
'use strict';
// R9.7 bridge. The native route engine is the sole source of grouping,
// readiness, IDs, revisions and validation. This coordinator can create new
// drafts and optionally append ready unassigned tasks to unlocked drafts.
// It never activates, archives, schedules, changes norms or rewrites history.
const arr=v=>Array.isArray(v)?v:[],str=v=>String(v??'').trim(),clone=v=>JSON.parse(JSON.stringify(v));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),byId=a=>new Map(arr(a).map(x=>[str(x.id),x]));
const plans=new WeakMap();
function fail(message){return{ok:false,errors:[str(message)]};}
function deps(){return {E:global.LubricaRouteEngine,A:global.LubricaRouteAutoGrouping,M:global.LubricaRouteAutomation,S:global.LubricaCore?.State,Safe:global.LubricaCore?.DatabaseSafety};}
function stable(a,b){if(eq(a,b))return true;if(!a||!b)return false;const x=clone(a),y=clone(b);if(x.componentBinding&&y.componentBinding){delete x.componentBinding.updatedAt;delete y.componentBinding.updatedAt}return eq(x,y);}
function guard(before,after,selected){
 const {E,A,M,Safe}=deps(),issues=[],oldRoutes=byId(before.routes),newRoutes=byId(after.routes),oldRevisions=byId(before.routeRevisions),newRevisions=byId(after.routeRevisions);
 const byKey=new Map(selected.map(x=>[x.key,x])),allowedRoutes=new Set(),origOwnership=A.ownership(before),ready=M.eligible(before);
 for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
  if(k==='routes'||k==='routeRevisions'||k==='meta')continue;
  if(k==='lubricationPoints'){
   const a=byId(before[k]),b=byId(after[k]);if(a.size!==b.size||[...a].some(([id,p])=>!stable(p,b.get(id))))issues.push('Изменены физические точки');
  }else if(!eq(before[k],after[k]))issues.push('Изменено защищённое поле '+k);
 }
 const meta=x=>{const m={...(x||{})};delete m.updatedAt;return m};if(!eq(meta(before.meta),meta(after.meta)))issues.push('Изменены защищённые метаданные');
 for(const [id,r] of oldRoutes){
  const n=newRoutes.get(id),g=byKey.get(A.routeKey(r));if(!n){issues.push('Удалён маршрут '+id);continue;}
  if(eq(r,n))continue;
  if(!g||g.action!=='update'||g.routeId!==id||r.status!=='draft'||n.status!=='draft'||r.source!=='auto'||origOwnership.locked.has(id)||!eq(n.taskIds,g.taskIds)){
   issues.push('Изменён защищённый маршрут '+id);continue;
  }
  const keep=x=>{const y={...x};for(const k of ['taskIds','updatedAt','automationContent','revision','revisionUpdatedAt'])delete y[k];return y;};
  if(!eq(keep(r),keep(n))||arr(r.taskIds).some(t=>!arr(n.taskIds).includes(t)))issues.push('Изменены параметры или удалены задания '+id);
  allowedRoutes.add(id);
 }
 for(const [id,r] of newRoutes){
  if(oldRoutes.has(id))continue;
  const g=byKey.get(A.routeKey(r));if(!g||g.action!=='create'||r.status!=='draft'||r.source!=='auto'||!eq(r.taskIds,g.taskIds))issues.push('Непредусмотренный маршрут '+id);
  else allowedRoutes.add(id);
 }
 const currentOwnership=A.ownership(after),validation=E.validationContext(after);
 for(const id of allowedRoutes){
  const r=newRoutes.get(id),g=byKey.get(A.routeKey(r)),original=oldRoutes.get(id),adds=arr(r.taskIds).filter(x=>!arr(original?.taskIds).includes(x));
  if(!r.taskIds.length||!g||!E.validateRoute(id,after,validation).valid)issues.push('Проверка состава '+id+' не пройдена');
  if((currentOwnership.byGroup.get(g?.key)||[]).length!==1)issues.push('Дубли группы '+id);
  for(const t of adds){const k=str(t);if(!ready.ok||!ready.valid.has(k)||origOwnership.owners.has(k)||origOwnership.excluded.has(k)||origOwnership.reserved.has(k)||(currentOwnership.owners.get(k)||[]).length!==1)issues.push('Нельзя назначить '+k+' в '+id);}
 }
 for(const g of selected){const ids=[...allowedRoutes].filter(id=>A.routeKey(newRoutes.get(id))===g.key);if(ids.length!==1)issues.push('Не выполнено выбранное действие '+g.name);}
 for(const [id,r] of oldRevisions)if(!eq(r,newRevisions.get(id)))issues.push('Изменена историческая ревизия '+id);
 for(const [id,r] of newRevisions)if(!oldRevisions.has(id)&&!allowedRoutes.has(str(r.routeId)))issues.push('Непредусмотренная ревизия '+id);
 const safe=Safe.inspect(after),oldWarn=new Set(Safe.inspect(before).warnings||[]);if(!safe.ok)issues.push(...safe.issues);for(const w of safe.warnings||[])if(!oldWarn.has(w))issues.push(w);
 return{ok:issues.length===0,issues:[...new Set(issues)]};
}
function preview(input,options={}){
 try{
  const {E,A,M,Safe}=deps();if(!input||!E||!A||!M||!Safe)throw Error('Штатный механизм маршрутов недоступен.');
  const check=Safe.inspect(input);if(!check.ok)throw Error(check.issues.join('; '));
  const snapshot=JSON.stringify(input),d=clone(input),scope={lineId:str(options.lineId),areaId:str(options.areaId),activateReady:false,applyOrder:false};
  const all=E.previewAutoGrouping(scope,d);if(!all.ok)throw Error(all.reason||all.message||'Анализ групп не выполнен');
  const own=A.ownership(d),routes=byId(d.routes),eligible=M.eligible(d);if(!eligible.ok)throw Error('Инженерный контроль недоступен');
  const unassigned=id=>!own.owners.has(str(id))&&!own.excluded.has(str(id))&&!own.reserved.has(str(id));
  const selected=[],deferred=[];
  for(const g of arr(all.groups)){
   const r=routes.get(str(g.routeId)),adds=arr(g.addTaskIds),pureAdds=adds.length>0&&adds.every(unassigned)&&!arr(g.removeTaskIds).length;
   if(g.action==='create'&&pureAdds&&g.nextStatus==='draft')selected.push(g);
   else if(g.action==='update'&&options.extendDrafts===true&&r?.status==='draft'&&r.source==='auto'&&g.nextStatus==='draft'&&!own.locked.has(str(r.id))&&pureAdds)selected.push(g);
   else if(g.action!=='none'&&(adds.length||arr(g.removeTaskIds).length||g.action==='archive'||g.action==='blocked'))deferred.push({key:g.key,name:g.name,action:g.action,routeId:g.routeId,addCount:adds.length,removeCount:arr(g.removeTaskIds).length,reason:g.reason||'Существующий маршрут защищён. Для изменения используйте штатный мастер маршрутов.'});
  }
  let working=d;
  if(selected.length){
   const request={...scope,groupKeys:selected.map(g=>g.key)},scoped=E.previewAutoGrouping(request,d);
   if(!scoped.ok)throw Error(scoped.reason||'Повторная проверка групп не выполнена');
   const expected=new Map(selected.map(g=>[g.key,g]));
   const actions=arr(scoped.groups).filter(g=>['create','update','archive'].includes(g.action));
   if(actions.length!==selected.length||actions.some(g=>!expected.has(g.key)||g.action!==expected.get(g.key).action||g.nextStatus!=='draft'||!eq(g.taskIds,expected.get(g.key).taskIds)))throw Error('Группы требуют переноса из существующих маршрутов. Используйте штатный мастер.');
   const res=E.applyAutoGrouping(request,scoped.token,d,{persist:false});if(!res.ok)throw Error(res.reason||'Новый состав маршрутов не прошёл контроль');working=res.database;
  }
  const gate=guard(input,working,selected);if(!gate.ok)throw Error(gate.issues.join('; '));
  const ix=E.contextIndex(input),inScope=(c)=>(!scope.lineId||str(c?.lineId)===scope.lineId)&&(!scope.areaId||str(c?.areaId)===scope.areaId);
  const readyUnassigned=[...eligible.valid].filter(([id,g])=>inScope(g)&&unassigned(id)).map(([id])=>id);
  const assigned=new Set(selected.flatMap(g=>arr(g.addTaskIds).map(str)));
  const issues=arr(all.issues).filter(x=>!x.taskId||inScope(ix.get(str(x.taskId))));
  const report={ok:true,summary:{create:selected.filter(g=>g.action==='create').length,extend:selected.filter(g=>g.action==='update').length,assigned:assigned.size,readyUnassigned:readyUnassigned.length,remaining:readyUnassigned.filter(id=>!assigned.has(id)).length,deferred:deferred.length,notEligible:issues.filter(x=>x.taskId).length},groups:selected.map(g=>({key:g.key,name:g.name,lineId:g.lineId,areaId:g.areaId,action:g.action,routeId:g.routeId,interval:g.interval,serviceLabel:g.serviceLabel,taskIds:g.taskIds,addedTaskIds:g.addTaskIds,nextStatus:'draft'})),deferred,issues,requiresConfirmation:true,createsActiveRoutes:false};
  plans.set(report,{snapshot,working,selected});return report;
 }catch(e){return fail(e.message||e);}
}
function apply(input,report){const p=plans.get(report);if(!p||JSON.stringify(input)!==p.snapshot)throw Error('База или предпросмотр изменились. Выполните анализ маршрутов повторно.');const d=clone(p.working),g=guard(input,d,p.selected);if(!g.ok)throw Error(g.issues.join('; '));return{database:d,summary:report.summary};}
function commit(report){const {S}=deps(),p=plans.get(report);if(!p||!S?.applyCheckedDatabase)throw Error('Предпросмотр недоступен');const input=S.getDatabase();apply(input,report);if(!report.summary.create&&!report.summary.extend)return{changed:false};S.applyCheckedDatabase(p.working,p.snapshot,(a,b)=>guard(a,b,p.selected));plans.delete(report);return{changed:true,summary:report.summary};}
global.LubricaPlantRouteBridge=Object.freeze({preview,apply,commit});
global.LubricaSystem?.registerModule?.('Plant Completion Route Bridge R9','ok','Штатные маршруты, только новые/дополняемые черновики');
})(window);
