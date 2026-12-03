(function(W){
'use strict';
// R9.5 work queue: exact TMC grouping, native preview/commit, no BOM quantity
// inference. LAGD is a separate physical service device, never a central outlet.
const arr=v=>Array.isArray(v)?v:[],txt=v=>String(v??'').trim(),norm=v=>txt(v).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' '),copy=v=>JSON.parse(JSON.stringify(v)),by=a=>new Map(arr(a).map(v=>[v.id,v]));
const B=()=>W.LubricaPlantBatch,A=()=>W.LubricaPlantCompletion,R=()=>W.LubricaStructureRecovery,L=()=>W.LubricaAutomaticLubricator;
const PENDING=new Set(['context_proposal','excluded_proposal','clarify','constructor_review','point_review','conflict']);
const supplyOps=new Set(['regrease','grease_full_replacement','lubricant_apply','lubrication_service','oil_topup','oil_change']);
const active=t=>norm(t.approvalStatus)!=='disabled'&&!t.obsoleteByBearingPolicy&&!t.obsoleteByMotorPolicy;
const scopeKey=(scope,c,ids)=>ids.has(c.equipmentId)&&(scope.type!=='component'||scope.id===c.id);
const labels=Object.freeze({safe:'Безопасные правила',bearing:'Группы валов / опор',chain:'Цепные контуры',gearboxes:'Редукторы',fans:'Вентиляторы',motors:'Двигатели',oscillating:'Механизмы качания',central:'Центральная подача',lagd:'Автоматические лубрикаторы',native:'Штатная конструкция / точка',decision:'Инженерное уточнение',conflict:'Конфликт связей'});
function catalog(d,scope={type:'project'},analysis={}){
 try{
 const report=analysis.audit||A().audit(d);if(!report.ok)throw Error(report.errors.join('; '));
 const ids=R().scopeIds(d,scope),eqs=by(d.equipment),parts=by(d.components),recovery=new Map((analysis.structure||R().inspect(d,scope)).rows.map(r=>[r.id,r])),isOutside=W.LubricaPointAcceleration.scopeChecker(d);
 // An unowned TMC has no truthful line or area. Show it at project level,
 // at the single-plant root (one plant per working JSON), or on its own card.
 const rootScope=scope.type==='project'||scope.type==='plant'&&d.plants.length===1&&d.plants[0].id===scope.id;
 const groups=new Map(),rows=[];
 const add=row=>{rows.push(row);if(!groups.has(row.signature))groups.set(row.signature,{signature:row.signature,name:row.name,route:row.route,auto:row.auto,rows:[]});groups.get(row.signature).rows.push(row);};
 for(const ar of report.rows){if(ar.source!=='component'||!PENDING.has(ar.status))continue;const c=parts.get(ar.id),e=eqs.get(c?.equipmentId);if(!c)continue;
 if(!e){
  if(ar.status==='conflict'&&(rootScope||scope.type==='component'&&scope.id===c.id))add({id:c.id,equipmentId:c.equipmentId||'',ownerId:'',code:c.externalCode||c.id,equipmentName:'Без привязки к оборудованию',name:c.name,externalCode:c.externalCode||'',lineId:'',areaId:'',status:'conflict',category:ar.category||'',route:'conflict',auto:'',decision:false,nextSource:'',nextId:'',reason:ar.reason||'Не найдено оборудование',unbound:true,signature:JSON.stringify(['unbound',c.id])});
  continue;
 }
 if(!scopeKey(scope,c,ids)||isOutside(e)||e.status==='retired')continue;
 const rec=recovery.get(e.id),proposal=(c.candidateState||'unclassified')==='unclassified'?(B().classifyHint(c)||W.LubricaClassifier.classifyComponent(copy(c))):c;
 const unresolved=!ar.pointIds.length&&!c.engineeringDecision&&!['confirmed','excluded','rejected'].includes(c.candidateState)&&c.lubricationDomainOverride!=='REVIEW'&&ar.status!=='conflict';
 let auto='',route='decision',category=proposal.candidateCategory||'',type=proposal.candidateEquipmentType||'';
 if(unresolved){const rule=B().contextRule(c);if(rule&&['context_proposal','clarify','constructor_review','excluded_proposal'].includes(ar.status)&&W.LubricaEngineeringDecisions.preview(d,c.id,'context',{reason:rule.reason,sourceReference:'Проверенное правило '+rule.id}).allowed)auto='context';else if((c.candidateState||'unclassified')==='unclassified'&&['clarify','constructor_review','point_review','context_proposal'].includes(ar.status)&&['review','candidate','equipment'].includes(proposal.candidateState)&&proposal.candidateKind!=='equipment_context'&&(category||type||B().classifyHint(c)))auto='classify';}
 if(ar.status==='conflict')route='conflict';else if(L().isLagd(c.name))route='lagd';else if(auto==='context')route='safe';else if(['gearbox','motor_gearbox'].includes(type))route='gearboxes';else if(type==='motor')route='motors';else if(type==='fan'||ar.family==='fan')route='fans';else if(ar.family==='oscillating')route='oscillating';else if(category==='central_point')route='central';else if(rec?.applicable&&['bearing','chain'].includes(category)&&R().directSources(d,e,category).some(v=>v.id===c.id))route=category;else if(ar.nextSource||ar.status==='constructor_review'||ar.status==='point_review')route='native';
 const decision=unresolved&&['unclassified','candidate','review'].includes(c.candidateState||'unclassified')&&!type&&!['lagd','central','fans','oscillating','motors','gearboxes'].includes(route);
 // No fuzzy equality, no multiplicity interpretation. Identical label alone is insufficient.
 const signature=JSON.stringify([norm(c.name),norm(c.manufacturer),norm(c.model),norm(c.designation),norm(c.componentType),category,type,ar.family,ar.status,auto,route]);
 const row={id:c.id,equipmentId:e.id,ownerId:ar.constructorOwnerId||e.id,code:e.externalCode||e.id,equipmentName:e.name,name:c.name,externalCode:c.externalCode||'',lineId:e.lineId,areaId:e.areaId,status:ar.status,category,route,auto,decision,nextSource:ar.nextSource,nextId:ar.nextId,reason:ar.reason||ar.action,signature};add(row);
 }
 const sorted=[...groups.values()].sort((a,b)=>Number(!!b.auto)-Number(!!a.auto)||b.rows.length-a.rows.length||a.name.localeCompare(b.name));
 return{ok:true,scope,rows,groups:sorted,summary:{records:rows.length,groups:sorted.length,auto:rows.filter(r=>r.auto).length,context:rows.filter(r=>r.auto==='context').length,classify:rows.filter(r=>r.auto==='classify').length,conflicts:rows.filter(r=>r.route==='conflict').length,unbound:rows.filter(r=>r.unbound===true).length,byRoute:Object.fromEntries(Object.keys(labels).map(k=>[k,rows.filter(r=>r.route===k).length]))},createsPoints:false};
 }catch(e){return{ok:false,errors:[txt(e.message||e)]};}
}
function preview(d,input={}){
 try{const scope=input.scope||{type:'project'},q=catalog(d,scope);if(!q.ok)return q;const ids=arr(input.ids),m=by(q.rows),selected=ids.map(id=>m.get(id));if(!ids.length||ids.length>300||new Set(ids).size!==ids.length||selected.some(r=>!r))throw Error('Выберите от 1 до 300 ТМЦ в текущей области.');
 if(selected.some(r=>r.unbound))throw Error('ТМЦ без оборудования: сначала восстановите фактическую принадлежность по исходным данным.');
 if(input.mode==='auto'){if(selected.some(r=>!r.auto))throw Error('В выборке есть записи без безопасного правила.');return B().preview(d,{componentIds:ids,context:true,classify:true});}
 if(!['context','not_lubricated','clarify'].includes(input.mode)||input.confirmed!==true||selected.some(r=>!r.decision||r.signature!==selected[0].signature))throw Error('Для группового инженерного решения подтвердите одну точную группу и каждую запись; составные агрегаты разбираются отдельно.');
 const audit=A().audit(d);const manifest=W.LubricaPlantSpecial.groupManifest(d,audit,ids,input.mode,input.reason,input.reference);return B().preview(d,{manifest});
 }catch(e){return{ok:false,errors:[txt(e.message||e)]};}
}
function targetStatus(d,source,target,omitDevice=''){
 const eqs=by(d.equipment),e=eqs.get(source.equipmentId),owner=eqs.get(target?.equipmentId);
 if(!target||!e||!owner||e.lineId!==owner.lineId||e.areaId!==owner.areaId||!R().scopeIds(d,{type:'equipment',id:e.id}).has(owner.id)||W.LubricaPointAcceleration.outOfScope(d,owner))return 'Точка не принадлежит фактической машине и её дочерним механизмам';
 if(!['bearing','linear_bearing','ball_screw','coupling','joint','bushing','guide','screw','open_gear'].includes(target.category)||target.status!=='confirmed'||target.engineeringSources?.physical?.serviceAccessConfirmed!==true||[target.serviceMode,target.serviceability].some(v=>['not_serviced','retired','disabled','dry','sealed','non_serviceable','no_lube','non_lubricated','excluded'].includes(norm(v))))return 'Требуется подтверждённая обслуживаемая физическая точка (смазка, не масло)';
 if(target.category==='bearing'&&(/(?:2RS|2RSH|2CS|2Z|ZZ|2RU|2RZ)/i.test([target.bearing?.effectiveDesignation,target.bearing?.structuralDesignation,target.bearing?.sealingCode].join(' '))||norm(target.bearing?.sealing)==='sealed'))return 'Закрытый подшипник: требуется отдельное OEM-решение по фактической возможности подачи';
 if(d.lubricationPoints.some(p=>p.id!==omitDevice&&(p.automaticLubricator?.targetPointId===target.id||arr(p.centralLubrication?.outlets).some(o=>o.pointId===target.id))))return 'Уже связан с устройством подачи';
 if(d.tasks.some(t=>t.lubricationPointId===target.id&&active(t)&&supplyOps.has(t.activityType)))return 'Есть самостоятельное действующее мероприятие подачи; сверить отсутствие двойного обслуживания';
 return '';
}
function lubricatorCatalog(d,scope={type:'project'}){
 try{const audit=A().audit(d);if(!audit.ok)return audit;const ids=R().scopeIds(d,scope),eqs=by(d.equipment),rows=by(audit.rows.filter(r=>r.source==='component'));
 return{ok:true,rows:d.components.filter(c=>L().isLagd(c.name)&&scopeKey(scope,c,ids)&&eqs.has(c.equipmentId)&&!W.LubricaPointAcceleration.outOfScope(d,eqs.get(c.equipmentId))).map(c=>{const e=eqs.get(c.equipmentId),ar=rows.get(c.id),entry=L().lookup(c.name),materials=d.materials.filter(m=>L().materialMatches(m,entry)),branch=R().scopeIds(d,{type:'equipment',id:e.id}),targets=d.lubricationPoints.filter(p=>branch.has(p.equipmentId)).map(p=>({id:p.id,name:p.name,code:eqs.get(p.equipmentId)?.externalCode||p.equipmentId,reason:targetStatus(d,c,p)})),reasons=[];
 if(c.status==='retired'||c.engineeringDecision||ar?.pointIds?.length||!ar||!PENDING.has(ar.status)||ar.status==='conflict'||c.lubricationDomainOverride==='REVIEW'||c.candidateEquipmentType||!['candidate','review','unclassified'].includes(c.candidateState||'unclassified'))reasons.push('Связан, исключён или требует индивидуального пересмотра');
 if(!entry)reasons.push('Требуется точная поддерживаемая маркировка SKF LAGD, исполнение с пластичной смазкой');
 if(!materials.length)reasons.push('Нет утверждённого материала '+(entry?.technicalData.grade||'для этого исполнения')+' в справочнике');
 if(!targets.some(t=>!t.reason))reasons.push('Нет подтверждённой связанной точки без другой операции подачи. Сначала разберите конструкцию');
 return{id:c.id,equipmentId:e.id,code:e.externalCode||e.id,equipmentName:e.name,name:c.name,entry,materials:materials.map(m=>({id:m.id,name:m.name})),targets,reason:reasons.join('; '),ready:!reasons.length,identity:{equipmentId:txt(c.equipmentId),externalCode:txt(c.externalCode),name:txt(c.name),category:txt(c.candidateCategory)}};})};
 }catch(e){return{ok:false,errors:[txt(e.message||e)]};}
}
function prepareLubricators(d,options,audit,allow,changes,H){
 const list=options.lubricators;if(!Array.isArray(list)||list.length!==1||list[0]?.confirmed!==true)throw Error('Подтвердите ровно один фактически установленный лубрикатор.');
 const x=list[0],parts=by(d.components),eqs=by(d.equipment),c=parts.get(x.componentId),e=eqs.get(c?.equipmentId),r=audit.rows.find(a=>a.source==='component'&&a.id===c?.id),entry=L().lookup(c?.name),E=W.LubricaEngineeringDecisions,F=W.LubricaCandidateFinalizer;
 if(!c||!e||!entry||!r||!PENDING.has(r.status)||r.status==='conflict'||r.pointIds.length||allow.components.has(c.id)||c.engineeringDecision||c.lubricationDomainOverride==='REVIEW'||c.status==='retired'||c.candidateEquipmentType||!['unclassified','review','candidate'].includes(c.candidateState||'unclassified')||W.LubricaPointAcceleration.outOfScope(d,e)||options.lineId&&options.lineId!==e.lineId||options.areaId&&options.areaId!==e.areaId||JSON.stringify(H.evidence(c))!==JSON.stringify(x.identity))throw Error('ТМЦ/исполнение/область изменились, требуется уточнение.');
 if(txt(x.actualDesignation).toUpperCase().replace(/\s+/g,'')!==entry.designation.toUpperCase().replace(/\s+/g,'')||x.physicalConfirmed!==true||txt(x.reference).length<8||txt(x.reason).length<8||!txt(x.location)||!txt(x.feedMethod))throw Error('Подтвердите точную фактическую маркировку, наличие одного лубрикатора, место, доступ и источник.');
 const target=d.lubricationPoints.find(p=>p.id===x.targetPointId),reason=targetStatus(d,c,target);if(reason)throw Error(reason);
 const mat=d.materials.find(m=>m.id===x.materialId);if(!L().materialMatches(mat,entry))throw Error('Материал должен точно соответствовать заводскому заполнению '+entry.technicalData.grade+' и быть утверждён.');
 const result=L().calculate(entry,x);if(!result.ok)throw Error(result.errors.join('; '));
 if(d.lubricationPoints.some(p=>p.equipmentId===e.id&&[p.name,p.location,p.positionLabel,p.serviceLocationName].some(v=>norm(v)===norm(x.location))))throw Error('Физическое место уже существует.');
 // Category is assigned only inside the confirmed native transaction.
 Object.assign(c,{candidateState:'review',candidateKind:'point',candidateCategory:'automatic_lubricator',candidateEquipmentType:null,candidateLabel:'Одноточечный лубрикатор',candidateReason:'Точное исполнение SKF LAGD; подтверждённый профиль.'});
 const ctx=E.prepareCreate(d,c.id,{reason:x.reason,sourceReference:x.reference,physicalConfirmed:true}),oldNodes=new Set(d.nodes.map(n=>n.id)),oldPoints=new Set(d.lubricationPoints.map(p=>p.id)),oldTasks=new Set(d.tasks.map(t=>t.id));
 const v=F.applyConfirmedSpecs(d,'component',c,e,null,[{key:'r95_lagd',name:txt(x.location),category:'automatic_lubricator',position:txt(x.location),activities:[{type:'lubrication_service',label:'Замена автоматического лубрикатора'},{type:'condition_check',label:'Контроль автоматического лубрикатора'}]}]);
 const ps=d.lubricationPoints.filter(p=>!oldPoints.has(p.id));if(ps.length!==1||v.createdPointIds.length!==1)throw Error('Неполная схема одноточечного устройства.');const p=ps[0];E.recordCreated(d,c.id,ctx,[p.id]);
 p.status='confirmed';p.location=txt(x.location);p.serviceLocationName=p.location;p.feedMethod=txt(x.feedMethod);p.targetMaterialId=mat.id;p.oemMaterial=result.grade;p.engineeringSources.physical.serviceAccessConfirmed=true;
 p.automaticLubricator={version:1,...result,targetPointId:target.id,sourceComponentId:c.id,materialId:mat.id,physicalReference:txt(x.reference),reason:txt(x.reason)};
 W.LubricaComponentBinding.setLibraryEntry(p,entry.id,{actual:true});
 const tasks=d.tasks.filter(t=>t.lubricationPointId===p.id&&!oldTasks.has(t.id));if(tasks.length!==2)throw Error('Не созданы две самостоятельные операции контроля и замены.');
 for(const t of tasks){if(t.activityType==='lubrication_service')H.applyConfirmedNorm(t,{quantity:{value:result.capacityMl,unit:'мл',sourceReference:L().SOURCE+' · '+entry.designation+' · объём полной единицы'},interval:{value:result.replacementMonths,unit:'months',sourceReference:result.scheduleSource},materialId:mat.id,materialSource:txt(x.reference)},d);else H.applyConfirmedNorm(t,{interval:{value:result.inspectionDays,unit:'days',sourceReference:result.scheduleSource}},d);allow.tasks.add(t.id);changes.push({kind:'task_new',id:t.id,name:t.operation,detail:'На проверке · '+p.name});}
 allow.components.add(c.id);allow.lubricationPoints.add(p.id);for(const n of d.nodes)if(!oldNodes.has(n.id))allow.nodes.add(n.id);changes.push({kind:'point',id:p.id,name:p.name,detail:p.location});
}
function previewLubricator(d,scope,input){try{const cat=lubricatorCatalog(d,scope);if(!cat.ok)return cat;const r=cat.rows.find(a=>a.id===input.componentId);if(!r?.ready)throw Error(r?.reason||'ТМЦ вне выбранной области.');return B().preview(d,{lineId:d.equipment.find(e=>e.id===r.equipmentId).lineId,areaId:d.equipment.find(e=>e.id===r.equipmentId).areaId,lubricators:[{...input,identity:r.identity}]});}catch(e){return{ok:false,errors:[txt(e.message||e)]};}}
function auditLubricators(d){const issues=[],parts=by(d.components),points=by(d.lubricationPoints),materials=by(d.materials);const add=(entityType,id,message)=>issues.push({entityType,id,message});
 for(const p of d.lubricationPoints){if(p.category!=='automatic_lubricator'&&!p.automaticLubricator)continue;const f=p.automaticLubricator||{},c=parts.get(f.sourceComponentId),entry=L().lookup(c?.name),target=points.get(f.targetPointId),res=L().calculate(entry,f);
 const error=!c||c.equipmentId!==p.equipmentId||p.category!=='automatic_lubricator'||p.componentBinding?.sourceComponentId!==c.id||!res.ok||res.entryId!==f.entryId||res.capacityMl!==f.capacityMl||!L().materialMatches(materials.get(f.materialId),entry)||p.targetMaterialId!==f.materialId||p.componentBinding?.actualLibraryEntryId!==f.entryId||txt(f.physicalReference).length<8?'Профиль LAGD, источник, материал или исполнение изменились; повторно проверьте конструкцию.':targetStatus(d,c,target,p.id);
 if(error){add('point',p.id,error);if(target){for(const t of d.tasks.filter(t=>t.lubricationPointId===target.id&&active(t)&&supplyOps.has(t.activityType)))add('task',t.id,'Связанный автоматический лубрикатор: '+error);}}
 const ts=d.tasks.filter(t=>t.lubricationPointId===p.id&&active(t));if(ts.length!==2||!ts.some(t=>t.activityType==='lubrication_service')||!ts.some(t=>t.activityType==='condition_check'))add('point',p.id,'Должны быть отдельно контроль и замена автоматического лубрикатора.');
 for(const t of ts){const q=t.quantity||{},s=t.schedule||{},replace=t.activityType==='lubrication_service',hasWork=!!txt(s.legacyText||s.interval||t.interval||t.legacy?.interval)||s.calendarValue!=null||s.runtimeHours!=null,work=hasWork?W.LubricaRouteAutoGrouping?.scheduleFor(t):null,workConflict=hasWork&&(!work?.ok||work.kind!==(replace?'months':'days')||work.value!==(replace?f.replacementMonths:f.inspectionDays));if(workConflict||replace&&(q.unit!=='мл'||Number(q.calculated)!==f.capacityMl||txt(q.approved)&&Number(q.approved)!==f.capacityMl||t.materialId!==f.materialId||t.materialMode!=='explicit'||Number(s.calculatedCalendarMonths)!==f.replacementMonths||s.approvedCalendarMonths!=null&&Number(s.approvedCalendarMonths)!==f.replacementMonths)||!replace&&(t.activityType!=='condition_check'||Number(s.calculatedDays)!==f.inspectionDays||s.approvedDays!=null&&Number(s.approvedDays)!==f.inspectionDays))add('task',t.id,'Норма или периодичность расходится с подтверждённой настройкой LAGD.');}
 }
 return issues;
}
W.LubricaTmcRecovery=Object.freeze({labels,catalog,preview,lubricatorCatalog,previewLubricator,prepareLubricators,auditLubricators,targetStatus});
})(window);
