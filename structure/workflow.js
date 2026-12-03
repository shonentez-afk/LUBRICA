(function(W){
'use strict';
// R9.6: one scoped coordinator, native transactions only. A matching group
// is not proof of operating conditions or a permission to approve a task.
const arr=v=>Array.isArray(v)?v:[],txt=v=>String(v??'').trim(),norm=v=>txt(v).toLowerCase().replace(/\s+/g,' '),by=a=>new Map(arr(a).map(v=>[v.id,v])),positive=v=>txt(v)!==''&&Number.isFinite(Number(v))&&Number(v)>0;
const B=()=>W.LubricaPlantBatch,A=()=>W.LubricaPlantAcceptance,R=()=>W.LubricaStructureRecovery;
const blank=v=>v==null||txt(v)==='',fail=e=>({ok:false,errors:[txt(e.message||e)]});
function scopeTasks(d,scope={type:'project'}){
 const types={plant:'plants',line:'lines',area:'areas',equipment:'equipment',node:'nodes',component:'components',lubricationPoint:'lubricationPoints',task:'tasks'};
 if(scope.type!=='project'&&(!types[scope.type]||!arr(d[types[scope.type]]).some(v=>v.id===scope.id)))throw Error('Выбранная ветка не найдена.');
 const ids=R().scopeIds(d,scope),points=by(d.lubricationPoints),eq=by(d.equipment);
 return new Set(d.tasks.filter(t=>{const p=points.get(t.lubricationPointId),e=eq.get(p?.equipmentId);return !!e&&ids.has(e.id)&&e.status!=='retired'&&!W.LubricaPointAcceleration.outOfScope(d,e)&&(scope.type!=='task'||t.id===scope.id)&&(scope.type!=='lubricationPoint'||p.id===scope.id)&&(scope.type!=='node'||p.nodeId===scope.id)&&(scope.type!=='component'||p.componentBinding?.sourceComponentId===scope.id);}).map(t=>t.id));
}
function selection(ids,allowed,max=300){if(!Array.isArray(ids)||!ids.length||ids.length>max||new Set(ids).size!==ids.length||ids.some(id=>!allowed.has(id)))throw Error('Выберите от 1 до '+max+' записей только в текущей области.');return ids;}
function manualIdentity(d,p,t,e,c){
 if(p.status!=='confirmed'||p.serviceMode!=='manual'||!txt(p.feedMethod)||p.engineeringSources?.physical?.serviceAccessConfirmed!==true||p.engineeringSources?.physical?.status!=='engineer_confirmed'||p.motorService||p.fanLubrication||p.oscillatingLinkage||p.machineProfileId||p.automaticLubricator||p.centralLubrication||t.pendingBearingPolicy||t.routeIdentityConflict)return null;
 if(d.lubricationPoints.some(x=>x.automaticLubricator?.targetPointId===p.id||arr(x.centralLubrication?.outlets).some(o=>o.pointId===p.id)))return null;
 if(!W.LubricaRouteAutoGrouping.serviceFor(t,p).ok||d.tasks.filter(x=>x.lubricationPointId===p.id&&x.activityType===t.activityType).length!==1)return null;
 const base=[p.category,t.activityType,norm(p.feedMethod),norm(e?.equipmentType),norm(e?.maintenanceEquipmentType),norm(c?.manufacturer),norm(c?.name),norm(e?.manufacturer),norm(e?.model),txt(p.currentMaterialId),txt(p.targetMaterialId),txt(t.materialId),norm(t.materialName)];
 if(p.category==='bearing'&&t.activityType==='regrease'){
  const b=p.bearing||{},z=b.calculation||{},mark=txt(b.actualDesignation||b.effectiveDesignation||b.structuralDesignation),hit=W.LubricaBearings.lookup(mark),rec=hit?.record;
  if(!mark||!rec||hit.parsed?.recognized!==true||rec.geometryVariantRequiresConfirmation||b.geometryVariantRequiresConfirmation||z.geometryReviewRequired||z.relubeProcedureOnly||W.LubricaMotorUI?.motorContext?.(p,d)||/2RS|2RSH|2CS|2RSL|2RZ|2Z|ZZ|LLU|DDU/i.test(mark+' '+txt(b.sealingCode))||norm(b.sealing)==='sealed'||!/^(bearing_unit|deep_groove_ball|angular_contact_ball|cylindrical_roller|spherical_roller|tapered_roller|self_aligning_ball)$/.test(b.bearingType)||!['d','D','B'].every(k=>positive(b[k])&&Number(b[k])===Number(rec[k])))return null;
  const policy=W.LubricaBearingCalculator.maintenancePolicy({...b,...z,designation:mark});if(!['standard_serviceable_bearing','housed_relube_only'].includes(policy.id)||!policy.relube)return null;
  return{label:mark+' · досмазывание',unit:'г',materialKind:'grease',signature:JSON.stringify([...base,norm(mark),b.d,b.D,b.B,b.bearingType,b.sealing,b.sealingCode,b.clearance,b.geometryBasis,policy.id,...['rpm','temperatureC','shaftOrientation','loadRatioPC','loadClass','contamination','vibration','outerRingRotation','manufacturer','relubeMethod'].map(k=>z[k]??null)])};
 }
 if(p.category==='chain'&&t.activityType==='lubricant_apply'){
  const b=p.chain||{},z=b.calculation||{},mark=txt(b.designation),std=W.LubricaChainCalculator.inferStandard(mark);
  if(!mark||!std||!positive(b.chainLengthM)||Number(b.pitchMm)!==Number(std.pitchMm)||Number(b.strandCount)!==Number(std.strandCount)||z.applicationMethod&&z.applicationMethod!=='manual'||/oilamid|megalife|self[- ]lubricat|maintenance[- ]free|самосмаз|без\s+смазк/i.test(mark)||z.calculatedInterval?.mode==='continuous')return null;
  return{label:mark+' · '+b.chainLengthM+' м · нанесение',unit:'мл',materialKind:'oil',signature:JSON.stringify([...base,norm(mark),b.chainLengthM,b.pitchMm,b.strandCount,...['applicationMethod','environment','temperatureClass','speedClass','quantityMethod','cyclesPerService'].map(k=>z[k]??null)])};
 }
 return null;
}
function missing(d,p,t){
 const q=t.quantity||{},s=t.schedule||{},v=B().savedValues(p,t),legacy=t.legacy||{};
 // A previously stored value, source, complex schedule, or calculation is not a blank.
 const quantity=[q.calculated,q.approved,q.source,q.calculatedGrams,q.calculatedStrokes,t.quantityApproved,t.norm,legacy.quantity,legacy.norm].every(blank)&&!positive(v.quantity);
 const timeKeys=['legacyText','interval','runtimeHours','calendarValue','source','calculatedHours','approvedHours','calculatedDays','approvedDays','calculatedCalendarMonths','approvedCalendarMonths','calculatedMachineCycles','approvedMachineCycles','calculatedCalendarMonthsMin','calculatedCalendarMonthsMax','firstChangeHours'];
 const interval=timeKeys.every(k=>blank(s[k]))&&blank(t.interval)&&blank(legacy.interval)&&!s.conditionBased&&!['whichever_first','cycles','condition','continuous'].includes(norm(s.rule))&&norm(s.strategy)!=='по состоянию'&&![v.hours,v.days,v.months,v.cycles,v.firstChangeHours].some(positive)&&!v.intervalRange;
 const material=[t.materialId,t.materialName,legacy.material].every(blank)&&blank(p.targetMaterialId)&&blank(p.currentMaterialId)&&blank(p.oemMaterial);
 return{quantity,interval,material};
}
function parameterCatalog(d,scope={type:'project'},audit){
 try{
 const allowed=scopeTasks(d,scope),points=by(d.lubricationPoints),eq=by(d.equipment),parts=by(d.components),protectedSet=B().protectedIds(d),a=audit||W.LubricaPlantCompletion.audit(d);if(!a.ok)return a;
 const conflicts=new Set(a.rows.filter(r=>['conflict','out_of_scope'].includes(r.status)).flatMap(r=>r.pointIds||[])),groups=new Map(),rows=[];
 for(const t of d.tasks){if(!allowed.has(t.id)||protectedSet.tasks.has(t.id)||protectedSet.points.has(t.lubricationPointId))continue;const p=points.get(t.lubricationPointId),e=eq.get(p?.equipmentId),c=parts.get(p?.componentBinding?.sourceComponentId);if(!p||!e||conflicts.has(p.id))continue;
 const id=manualIdentity(d,p,t,e,c);if(!id)continue;const gaps=missing(d,p,t);if(!Object.values(gaps).some(Boolean))continue;
 const row={id:t.id,pointId:p.id,equipmentId:e.id,code:e.externalCode||e.id,equipmentName:e.name,pointName:p.name,location:p.location||p.positionLabel||'',...id,gaps};rows.push(row);if(!groups.has(id.signature))groups.set(id.signature,{...id,rows:[]});groups.get(id.signature).rows.push(row);
 }
 return{ok:true,rows,groups:[...groups.values()].sort((a,b)=>b.rows.length-a.rows.length||a.label.localeCompare(b.label))};
 }catch(e){return fail(e);}
}
function prepareParameters(d,request,audit,allow,changes){
 if(!request||request.confirmed!==true||txt(request.reference).length<8||txt(request.reason).length<8)throw Error('Подтвердите применимость документа и фактических условий к каждой выбранной точке.');
 const cat=parameterCatalog(d,request.scope,audit);if(!cat.ok)throw Error(cat.errors.join('; '));const m=by(cat.rows),ids=selection(request.ids,new Set(m.keys())),rows=ids.map(id=>m.get(id));if(rows.some(r=>r.signature!==rows[0].signature))throw Error('Разные модели, геометрия, способ подачи или условия: выберите одну точную группу.');
 const fields=['quantity','interval','material'].filter(k=>request[k]!=null);if(!fields.length)throw Error('Укажите хотя бы один недостающий параметр.');
 const ts=by(d.tasks),materials=by(d.materials),reference=txt(request.reference),reason=txt(request.reason),group=rows[0];
 if(fields.includes('quantity')&&(!positive(request.quantity.value)||request.quantity.unit!==group.unit))throw Error('Недопустимая доза на одно физическое место.');
 if(fields.includes('interval')&&(!positive(request.interval.value)||!['hours','days','months'].includes(request.interval.unit)||request.interval.unit!=='hours'&&!Number.isInteger(Number(request.interval.value))))throw Error('Введите один подтверждённый простой интервал.');
 if(fields.includes('material')){const mat=materials.get(request.material);if(!mat||mat.status!=='active'||mat.approved!==true||norm(mat.kind)!==group.materialKind)throw Error('Материал не утверждён или не соответствует категории операции.');}
 for(const row of rows){const t=ts.get(row.id);if(allow.tasks.has(t.id)||fields.some(k=>!row.gaps[k]))throw Error(row.code+' · '+row.pointName+': параметр уже заполнен, защищён или имеется сохранённый расчёт.');
  const n={};if(request.quantity)n.quantity={...request.quantity,sourceReference:reference};if(request.interval)n.interval={...request.interval,sourceReference:reference};if(request.material!=null){n.materialId=request.material;n.materialSource=reference;}
  const changed=B().applyConfirmedNorm(t,n,d);if(!changed.length)throw Error('Нет изменений '+t.id);
  t.engineeringSources={...(t.engineeringSources||{}),r96Parameters:{...(t.engineeringSources?.r96Parameters||{})}};for(const k of fields)t.engineeringSources.r96Parameters[k]={reference,reason,pointId:row.pointId,signature:row.signature,confirmedAt:new Date().toISOString()};
  allow.tasks.add(t.id);changes.push({kind:'task_fill',id:t.id,name:row.code+' · '+row.pointName,detail:fields.join(', '),quantity:t.quantity?.calculated??null,unit:t.quantity?.unit||'',interval:t.schedule?.legacyText||'',intervalHours:t.schedule?.calculatedHours??null,intervalMonths:t.schedule?.calculatedCalendarMonths??null,source:reference,materialName:t.materialName||''});
 }
}
function inspect(d,scope={type:'project'}){
 try{if(!['project','plant','line','area','equipment'].includes(scope.type))throw Error('Для единого плана выберите предприятие, линию, участок или машину.');const allowed=scopeTasks(d,scope),tmc=W.LubricaTmcRecovery.catalog(d,scope),structure=R().inspect(d,scope),accept=A().inspect(d),parameters=parameterCatalog(d,scope);for(const r of [tmc,accept,parameters])if(!r.ok)return r;
 const tasks=accept.rows.filter(r=>allowed.has(r.taskId)),machines=structure.rows.filter(r=>!['outside','container'].includes(r.status)),rows=tasks.filter(r=>!['disabled','outside'].includes(r.status)),counts={total:rows.length,blocked:rows.filter(r=>r.status==='blocked').length,prepared:rows.filter(r=>r.status==='prepared').length,approved:rows.filter(r=>r.status==='approved').length,ready:rows.filter(r=>r.ready).length,unassigned:rows.filter(r=>r.ready&&!r.routeIds.length).length};
 const protectedSet=B().protectedIds(d),points=by(d.lubricationPoints),taskMap=by(d.tasks);const savedRows=rows.filter(r=>!protectedSet.tasks.has(r.taskId)&&!protectedSet.points.has(r.pointId)&&!r.errors.some(x=>x.code==='CONFLICT')).flatMap(r=>{const fields=B().savedCandidate(d,points.get(r.pointId),taskMap.get(r.taskId));return fields.length?[{...r,fields}]:[];});const savedIds=savedRows.map(r=>r.taskId);
 return{ok:true,scope,tmc:tmc.summary,tmcRows:tmc.rows,machines:machines.filter(r=>!r.points&&!r.childPoints||r.questions.length||r.status==='review'),machineCount:machines.length,tasks:rows,counts,parameters,savedIds,savedRows,physicalCompletenessCertified:false};
 }catch(e){return fail(e);}
}
function previewSaved(d,scope,ids){try{return B().preview(d,{fill:true,savedOnly:true,taskIds:selection(ids,scopeTasks(d,scope))});}catch(e){return fail(e);}}
function previewParameters(d,request){return B().preview(d,{taskParameters:request});}
function previewApproval(d,scope,ids,proof){try{return A().preview(d,selection(ids,scopeTasks(d,scope)),proof);}catch(e){return fail(e);}}
function previewRoutes(d,scope){try{
 if(!['project','line','area'].includes(scope.type))throw Error('Маршруты группируются по целому участку. Выберите линию или участок, чтобы подготовить черновики без расширения области.');
 const allowed=scopeTasks(d,scope),p=W.LubricaPlantRouteBridge.preview(d,{lineId:scope.type==='line'?scope.id:'',areaId:scope.type==='area'?scope.id:'',extendDrafts:false});if(p.ok&&p.groups.some(g=>g.addedTaskIds.some(id=>!allowed.has(id))))throw Error('Состав маршрута выходит за выбранную ветку.');return p;
 }catch(e){return fail(e);}}
W.LubricaStructureWorkflow=Object.freeze({inspect,scopeTasks,parameterCatalog,prepareParameters,previewSaved,previewParameters,previewApproval,previewRoutes});
})(window);
