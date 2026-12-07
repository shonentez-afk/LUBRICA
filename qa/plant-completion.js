(function(global){
'use strict';
// R9.1: complete source inventory. Read-only coordinator of existing classifier,
// engineering control and constructors. Similar names never imply physical links.
const clean=x=>String(x??'').trim(),arr=x=>Array.isArray(x)?x:[],copy=x=>JSON.parse(JSON.stringify(x));
const norm=x=>clean(x).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
const byId=a=>new Map(arr(a).map(x=>[clean(x.id),x]));
const add=(m,k,v)=>{k=clean(k);if(!k)return;if(!m.has(k))m.set(k,[]);m.get(k).push(v)};
const unique=a=>[...new Set(a)];
const STATES=Object.freeze({
 conflict:'Противоречие исходных данных',linked_review:'Есть точки, требуется проверка мероприятий',
 constructor_review:'Разбор в конструкторе',point_review:'Проверить физическую точку',
 clarify:'Уточнить исходные данные',context_proposal:'Предложение: конструктивный контекст',
 excluded_proposal:'Предложение: не самостоятельная точка',linked:'Связанные точки и мероприятия',
 decided:'Ранее принятое решение',out_of_scope:'Вне охвата этапа',retired:'Выведено из эксплуатации'
});
const supportedTemplates=new Set(['conveyor_arrangement','rotating_arrangement','oscillating_linkage','two_support_rotating','fan_bearings']);
function csvCell(v){let x=clean(v);if(/^[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'}
function inspect(input){
 const errors=[];
 if(!input||typeof input!=='object'||Array.isArray(input))return{ok:false,errors:['База отсутствует или имеет неверную структуру.']};
 for(const k of ['equipment','components','lubricationPoints','nodes','tasks','lines','areas']){
  if(!Array.isArray(input[k])){errors.push('Отсутствует массив '+k);continue}
  const seen=new Set();for(const v of input[k]){const id=clean(v?.id);if(!id||seen.has(id))errors.push(k+': отсутствующий или повторный ID '+id);seen.add(id)}
 }
 const required=[global.LubricaClassifier?.classifyComponent,global.LubricaPointAcceleration?.outOfScope,global.LubricaPointAcceleration?.family,global.LubricaProgramQA?.audit,global.LubricaTaskReadiness?.summarize,global.LubricaCore?.DatabaseSafety?.inspect];
 if(required.some(fn=>typeof fn!=='function'))errors.push('Не загружены обязательные модули.');
 if(errors.length)return{ok:false,errors:unique(errors)};
 const safety=global.LubricaCore.DatabaseSafety.inspect(input);
 return safety.ok?{ok:true,errors:[],warnings:arr(safety.warnings)}:{ok:false,errors:safety.issues,warnings:arr(safety.warnings)};
}
function audit(input){
 const gate=inspect(input);if(!gate.ok)return gate;
 const d=copy(input),eq=byId(d.equipment),pts=byId(d.lubricationPoints),nodes=byId(d.nodes),components=byId(d.components),lines=byId(d.lines),areas=byId(d.areas);
 const links=new Map(),claimed=new Map(),ownerPoints=new Map(),pointTasks=new Map(),ownerParts=new Map(),scope=new Map();
 function link(cid,pid,source){cid=clean(cid);pid=clean(pid);if(!cid||!pid)return;add(links,cid,{pid,source});add(claimed,pid,cid)}
 for(const p of d.lubricationPoints){
  add(ownerPoints,p.equipmentId,p.id);link(p.componentBinding?.sourceComponentId,p.id,'componentBinding');link(p.installedComponent?.id,p.id,'installedComponent');
  const m=clean(p.candidateOriginKey).match(/^component:([^:]+):/);if(m)link(m[1],p.id,'candidateOriginKey');
 }
 for(const c of d.components){
  add(ownerParts,c.equipmentId,c);
  for(const id of arr(c.candidateCreatedPointIds))link(c.id,id,'candidateCreatedPointIds');
  for(const id of arr(c.engineeringDecision?.createdPointIds))link(c.id,id,'engineeringDecision');
 }
 for(const t of d.tasks)add(pointTasks,t.lubricationPointId,t.id);
 const isOutside=global.LubricaPointAcceleration.scopeChecker(d);
 for(const e of d.equipment)scope.set(clean(e.id),isOutside(e));
 const q=global.LubricaProgramQA.audit(d),ready=global.LubricaTaskReadiness.summarize(d,arr(q.issues).filter(i=>i.category!=='routes'));
 const readiness=new Map(arr(ready.items).map(r=>[clean(r.taskId),r]));
 const issuesByComponent=new Map();for(const i of arr(q.issues))if(i.entityType==='component')add(issuesByComponent,i.entityId,i);
 function context(e){
  const chain=[],seen=new Set();let cur=e,broken=false;
  while(cur){const id=clean(cur.id);if(seen.has(id)){broken=true;break}seen.add(id);chain.push(cur);
   const parent=clean(cur.parentEquipmentId);if(!parent)break;cur=eq.get(parent);if(!cur){broken=true;break}
  }
  const owner=chain.find(x=>supportedTemplates.has(x.maintenanceTemplate?.id))||e;
  return {chain,broken,owner,ownerId:clean(owner?.id),template:clean(owner?.maintenanceTemplate?.id),family:owner?global.LubricaPointAcceleration.family(owner):'other'};
 }
 const contexts=new Map(d.equipment.map(e=>[clean(e.id),context(e)]));
 function taskInfo(pointIds){
  const ids=unique(pointIds.flatMap(id=>arr(pointTasks.get(id))).map(clean)),pending=ids.filter(id=>readiness.get(id)?.status!=='ready');
  return {taskIds:ids,pendingTaskIds:pending,missingSteps:unique(pending.flatMap(id=>arr(readiness.get(id)?.steps).filter(s=>!s.ok).map(s=>s.label)))};
 }
 function base(r,e,source,ctx){
  return{source,id:clean(r.id),code:clean(r.externalCode),name:clean(r.name),equipmentId:clean(e?.id||r.equipmentId),equipmentName:clean(e?.name),
   lineId:clean(e?.lineId),lineName:clean(lines.get(clean(e?.lineId))?.name),areaId:clean(e?.areaId),areaName:clean(areas.get(clean(e?.areaId))?.name),
   constructorOwnerId:ctx?.ownerId||'',template:ctx?.template||'',family:ctx?.family||'other'};
 }
 const linkedState=(ids,t)=>t.taskIds.length&&!t.pendingTaskIds.length&&ids.every(id=>arr(pointTasks.get(id)).length>0)?'linked':'linked_review';
 const rows=[];
 for(const c of d.components){
  const id=clean(c.id),e=eq.get(clean(c.equipmentId)),ctx=contexts.get(clean(c.equipmentId)),b=base(c,e,'component',ctx);
  const related=arr(links.get(id)),ids=unique(related.map(x=>x.pid)),pointIds=ids.filter(pid=>pts.has(pid)),task=taskInfo(pointIds);
  const missing=ids.filter(pid=>!pts.has(pid)),ownerIds=new Set(arr(ctx?.chain).map(x=>clean(x.id)));
  const foreign=pointIds.filter(pid=>!ownerIds.has(clean(pts.get(pid).equipmentId)));
  const multi=pointIds.filter(pid=>unique(arr(claimed.get(pid))).length>1);
  const brokenNodes=pointIds.filter(pid=>{const p=pts.get(pid),n=nodes.get(clean(p.nodeId));return !n||clean(n.equipmentId)!==clean(p.equipmentId)});
  const decision=c.engineeringDecision?.action||'',state=clean(c.candidateState)||'unclassified';
  const enhanced=state==='unclassified'?global.LubricaPlantBatch?.classifyHint?.(c):null;
  const proposal=state==='unclassified'?(enhanced||global.LubricaClassifier.classifyComponent(copy(c))):c;
  const cat=clean(proposal.candidateCategory||proposal.candidateEquipmentType),kind=clean(proposal.candidateKind),proposed=clean(proposal.candidateState)||state;
  const staticRule=state==='unclassified'&&!enhanced?global.LubricaLubricationDomainCleanup?.classifyStaticComponent?.(c):null;
  const reasons=[];let status,action='',nextSource='',nextId='';
  const changedDecision=arr(issuesByComponent.get(id)).some(x=>x.code==='ENGINEERING_DECISION_SOURCE_CHANGED');
  if(!e||ctx?.broken||missing.length||foreign.length||multi.length||brokenNodes.length||changedDecision||decision==='point'&&!pointIds.length||
     (['context','not_lubricated'].includes(decision)&&pointIds.length)){
   status='conflict';if(!e)reasons.push('Не найдено оборудование');if(ctx?.broken)reasons.push('Нарушена иерархия оборудования');
   if(missing.length)reasons.push('Отсутствуют точки: '+missing.join(', '));if(foreign.length)reasons.push('Связь с другим оборудованием: '+foreign.join(', '));
   if(multi.length)reasons.push('Несколько исходных ТМЦ претендуют на одну точку: '+multi.join(', '));if(brokenNodes.length)reasons.push('Нарушена связь точки с узлом: '+brokenNodes.join(', '));
   if(changedDecision)reasons.push('После решения изменена идентичность ТМЦ');if(!reasons.length)reasons.push('Решение противоречит физическим связям');
   action='Сверить источник и физическую связь; не создавать новую точку';
  }else if(norm(c.status)==='retired'){status='retired';action='Сохранить историю, не создавать работы'}
  else if(scope.get(clean(e.id))){status='out_of_scope';action='Не изменять записи вне согласованного охвата'}
  else if(pointIds.length){status=linkedState(pointIds,task);action='Проверить полноту схемы, дополнить существующие точки, не дублировать'}
  else if(['context','not_lubricated'].includes(decision)||['rejected','excluded'].includes(state)){status='decided';action='Сохранить прежнее решение и его основание'}
  else if(state==='confirmed'){status='clarify';action='Уточнить прежнее подтверждение: физическая точка не связана'}
  else if(decision==='clarify'||c.lubricationDomainOverride==='REVIEW'){status='clarify';action='Выполнить ранее назначенное уточнение'}
  else if(proposed==='excluded'||staticRule){status='excluded_proposal';action='Проверить основание и подтвердить штатным инженерным решением'}
  else if(kind==='structure_container'||kind==='equipment_context'){status='context_proposal';action='Подтвердить конструктивный контекст'}
  else if(ctx?.template||['conveyor','fan','saw_cut','rotating','oscillating','drive_unit'].includes(ctx?.family)||kind==='equipment_template'||proposal.candidateEquipmentType){
   status='constructor_review';action='Уточнить физические места, исполнение, количество и обслуживание в конструкторе';
   const owner=ctx?.owner;
   if(owner&&['candidate','review','equipment'].includes(owner.maintenanceCandidateState)&&owner.maintenanceTemplate){nextSource='equipment';nextId=clean(owner.id)}
   else if(['candidate','review','equipment'].includes(state)&&c.candidateTemplate){nextSource='component';nextId=id}
  }else if(cat&&['candidate','review'].includes(proposed)){
   status='point_review';action='Подтвердить место, количество, доступ и OEM перед созданием';
   if(['candidate','review'].includes(state)&&c.candidateCategory){nextSource='component';nextId=id}
  }else{status='clarify';action='Уточнить назначение ТМЦ, маркировку, физическое место и обслуживаемость'}
  if(!reasons.length)reasons.push(clean(c.engineeringDecision?.reason||staticRule?.reason||proposal.candidateReason||c.candidateReason)||action);
  rows.push({...b,state,proposedState:proposed,category:cat,decision,status,reason:reasons.join('; '),action,pointIds,linkEvidence:unique(related.map(x=>x.source)),...task,nextSource,nextId});
 }
 for(const e of d.equipment){
  const id=clean(e.id),ctx=contexts.get(id),b=base(e,e,'equipment',ctx),pointIds=unique(arr(ownerPoints.get(id)).map(clean)),task=taskInfo(pointIds);
  const state=clean(e.maintenanceCandidateState)||'unclassified',category=clean(e.maintenanceEquipmentType||e.maintenanceCandidateCategory||e.equipmentType),kind=clean(e.maintenanceCandidateKind);
  let status,action,nextSource='',nextId='';
  if(ctx?.broken){status='conflict';action='Проверить родительский объект оборудования'}
  else if(norm(e.status)==='retired'){status='retired';action='Сохранить историю'}
  else if(scope.get(id)){status='out_of_scope';action='Не изменять записи вне охвата'}
  else if(pointIds.length){status=linkedState(pointIds,task);action='Проверить полноту схемы, дополнить существующие точки'}
  else if(['excluded','rejected'].includes(state)||kind==='structure_container'||e.structureRole==='group'||e.isGroup===true){status='decided';action='Сохранить существующий статус; разбирать дочернее оборудование отдельно'}
  else if(e.maintenanceTemplate||['candidate','review','equipment'].includes(state)){status='constructor_review';action='Определить обслуживаемые физические места по существующему конструктору';
   if(e.maintenanceTemplate&&['candidate','review','equipment'].includes(state)){nextSource='equipment';nextId=id}
  }else{status='clarify';action='Уточнить паспорт, состав, конструкцию и обслуживаемость'}
  rows.push({...b,state,proposedState:state,category,decision:'',status,reason:clean(e.maintenanceReason)||action,action,pointIds,linkEvidence:pointIds.length?['equipmentId']:[],...task,nextSource,nextId});
 }
 // Exact blocking by non-empty manufacturer, model, equipment type and multiset of TMC.
 // This is a hint, not an instruction to copy physical counts, materials or norms.
 const blocks=new Map(),matches=new Map();
 for(const e of d.equipment){
  if(scope.get(clean(e.id))||norm(e.status)==='retired'||!clean(e.manufacturer)||!clean(e.model)||!clean(e.equipmentType))continue;
  const parts=arr(ownerParts.get(clean(e.id)));if(!parts.length)continue;
  const signature=JSON.stringify([norm(e.manufacturer),norm(e.model),norm(e.equipmentType),parts.map(c=>[norm(c.name),norm(c.componentType)]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]);
  add(blocks,signature,e);
 }
 for(const members of blocks.values())for(const e of members)matches.set(clean(e.id),members.filter(x=>x.id!==e.id&&x.lineId!==e.lineId).slice(0,5).map(x=>clean(x.id)));
 const summary={componentCount:d.components.length,equipmentCount:d.equipment.length,total:rows.length,byStatus:{},componentsByStatus:{},equipmentByStatus:{},taskCount:d.tasks.length,readyTaskCount:arr(ready.items).filter(x=>x.status==='ready').length};
 for(const r of rows){
  r.analogEquipmentIds=matches.get(r.equipmentId)||[];r.analogRequiresConfirmation=true;
  summary.byStatus[r.status]=(summary.byStatus[r.status]||0)+1;
  const bucket=r.source==='component'?summary.componentsByStatus:summary.equipmentByStatus;bucket[r.status]=(bucket[r.status]||0)+1;
 }
 const warnings=[...gate.warnings];
 for(const [cid] of links)if(!components.has(cid))warnings.push('Физическая связь с отсутствующей ТМЦ: '+cid);
 return{ok:true,rows,summary,warnings:unique(warnings),changesDatabase:false,createsPoints:false,approvesTasks:false,changesRoutes:false};
}
function csv(report){
 const header=['Тип','ID','Код','Наименование','Оборудование','Линия','Участок','Состояние ТМЦ','Предложенная категория','Результат анализа','Основание','Следующее действие','Точки','Мероприятия','На проверку','Недостающие поля','Аналоги (не подтверждены)'];
 return [header,...arr(report?.rows).map(r=>[r.source,r.id,r.code,r.name,r.equipmentName,r.lineName,r.areaName,r.state,r.category,STATES[r.status],r.reason,r.action,r.pointIds.join('; '),r.taskIds.join('; '),r.pendingTaskIds.join('; '),r.missingSteps.join('; '),r.analogEquipmentIds.join('; ')])].map(a=>a.map(csvCell).join(';')).join('\r\n');
}
global.LubricaPlantCompletion=Object.freeze({audit,csv,STATES});
global.LubricaSystem?.registerModule?.('Plant Completion R9.1','ok','Полный предварительный анализ без записи');
})(window);
