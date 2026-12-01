(function(global){
'use strict';
// R9: transaction coordinator. Does not replace OEM engines or existing constructors.
const arr=x=>Array.isArray(x)?x:[],text=x=>String(x??'').trim(),clone=x=>JSON.parse(JSON.stringify(x));
const norm=x=>text(x).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
const blank=x=>x==null||text(x)==='',positive=x=>!blank(x)&&Number.isFinite(Number(String(x).replace(',','.')))&&Number(String(x).replace(',','.'))>0;
const num=x=>positive(x)?Number(String(x).replace(',','.')):null;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),byId=a=>new Map(arr(a).map(x=>[text(x.id),x]));
const terminal=t=>!['review','draft'].includes(norm(t?.approvalStatus))||t?.verified===true||t?.obsoleteByBearingPolicy||t?.obsoleteByMotorPolicy||t?.routeIdentityConflict;
const plans=new WeakMap();let undoRecord=null;
// These rules mean structural context, NOT that the assembly never needs lubrication.
const PASSIVE=[
 ['BELT',/^(?:ремень|ремни)(?:\s|$)/u,'Ремень передачи: не самостоятельная точка; обслуживаемые опоры разбираются отдельно.'],
 ['BELT_PULLEY',/^шкив\s+(?:ременн|клинов|зубчат)/u,'Тело ременного шкива — конструктивный элемент; подшипники проверяются отдельно.'],
 ['CHAIN_LINK',/^звено\s+(?:соединительн|переходн|замков)/u,'Соединительное звено учитывается в составе цепи, а не как отдельная периодическая точка.'],
 ['RING',/^кольцо\s+(?:стопорн|уплотнительн|проставочн|дистанционн)/u,'Кольцо крепления, уплотнения или дистанционирования — конструктивный контекст.'],
 ['FASTENER',/^(?:болт|гайка|шайба|шплинт|заклепка|винт\s+крепежный)(?:\s|$)/u,'Крепёж — не самостоятельная точка периодической смазки.'],
 ['FLANGE',/^фланец\s+(?:крепежн|подключения|присоединительн)/u,'Присоединительный фланец — конструктивный контекст.'],
 ['ELECTRIC',/^(?:датчик|выключатель|потенциометр|электромагнитная\s+катушка|кабель|штекер)(?:\s|$)/u,'Пассивная измерительная или электрическая позиция; механические узлы обслуживаются отдельно.']
];
function contextRule(c){
 if(!c||!['unclassified','candidate','review'].includes(c.candidateState||'unclassified')||c.engineeringDecision||c.lubricationDomainOverride==='REVIEW')return null;
 const n=norm(c.name);
 if(/подшип|маслен|смаз|маслоподач|маслонасос|редуктор|в\s+сборе|с\s+осью|с\s+валом|натяжител|шарнир|каретк|приводной\s+узел/u.test(n))return null;
 const rule=PASSIVE.find(x=>x[1].test(n));return rule?{id:rule[0],reason:rule[2]}:null;
}
function classifyHint(c){
 if((c.candidateState||'unclassified')!=='unclassified')return null;
 const r=contextRule(c);if(r)return {...c,candidateState:'review',candidateKind:'equipment_context',candidateCategory:null,candidateEquipmentType:null,candidateLabel:'Конструктивный контекст',candidateReason:r.reason,r9Rule:r.id};
 const n=norm(c.name);
 if(/^(?:ролик|роликоопора)(?:\s|$)/u.test(n))return {...c,candidateState:'review',candidateKind:'equipment_template',candidateEquipmentType:'roller',candidateCategory:null,candidateLabel:'Ролик / опора',candidateReason:'Проверить обслуживаемость и фактические подшипники ролика; количество опор не выводится из строки ТМЦ.'};
 if(/^(?:пневмоцилиндр|гидроцилиндр|клапан|распределитель|демпфер|дроссель)(?:\s|$)/u.test(n))return {...c,candidateState:'review',candidateKind:'review',candidateCategory:null,candidateEquipmentType:null,candidateLabel:'Проверить OEM / конструкцию',candidateReason:'Не считать отдельной точкой без подтверждённой внешней смазки или обслуживаемого шарнира.'};
 return null;
}
function evidence(c){return {equipmentId:text(c.equipmentId),externalCode:text(c.externalCode),name:text(c.name),category:text(c.candidateCategory)}}
function scopeOf(db,point){const e=arr(db.equipment).find(x=>x.id===point.equipmentId);return e&&!global.LubricaPointAcceleration.outOfScope(db,e)&&norm(e.status)!=='retired'?e:null}
function refs(db){const s=new Set();function visit(x){if(typeof x==='string')s.add(x);else if(Array.isArray(x))x.forEach(visit);else if(x&&typeof x==='object')Object.values(x).forEach(visit)}
 for(const k of ['routes','routeRevisions','checklistRuns','routePlanItems','routeHistory','routePlans','routeMeters'])visit(db[k]);return s;}
function protectedIds(db){const used=refs(db),tasks=new Set(arr(db.tasks).filter(t=>terminal(t)||used.has(t.id)).map(t=>text(t.id))),points=new Set(arr(db.tasks).filter(t=>tasks.has(text(t.id))).map(t=>text(t.lubricationPointId)));for(const p of arr(db.lubricationPoints))if(used.has(p.id))points.add(text(p.id));return{tasks,points};}
function recordEqual(a,b){if(eq(a,b))return true;if(!a||!b)return false;const ac=clone(a),bc=clone(b);if(ac.componentBinding&&bc.componentBinding){delete ac.componentBinding.updatedAt;delete bc.componentBinding.updatedAt}return eq(ac,bc);}
// All changes must be on the explicit allowlist; approved tasks, historical routes,
// equipment and old nodes are immutable during a completion transaction.
function guard(before,after,allow,{undo=false}={}){
 const issues=[];const mutable=new Set(['equipment','components','nodes','lubricationPoints','tasks','meta']);
 for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
  if(!mutable.has(key)&&!eq(before[key],after[key]))issues.push('Изменено защищённое поле '+key);
 }
 const meta=x=>{const m={...(x||{})};delete m.updatedAt;return m};if(!eq(meta(before.meta),meta(after.meta)))issues.push('Изменены защищённые метаданные');
 const prot=protectedIds(before);
 for(const k of ['equipment','components','nodes','lubricationPoints','tasks']){
  const a=byId(before[k]),b=byId(after[k]),allowed=allow[k]||new Set();
  for(const [id,v] of a){const n=b.get(id),locked=(k==='tasks'&&prot.tasks.has(id))||(k==='lubricationPoints'&&prot.points.has(id));if(!n){if(!undo||!allowed.has(id)||locked)issues.push(k+' '+id+': удаление запрещено')}else if(!recordEqual(v,n)&&(!allowed.has(id)||locked))issues.push(k+' '+id+': изменение запрещено')}
  for(const [id,v] of b)if(!a.has(id)){if(!allowed.has(id))issues.push(k+' '+id+': непредусмотренная новая запись');if(k==='tasks'&&(v.approvalStatus!=='review'||v.verified))issues.push(id+': новая операция должна остаться review')}
 }
 const report=global.LubricaCore.DatabaseSafety.inspect(after);if(!report.ok)issues.push(...report.issues);
 // No new dangling references. Existing warnings are not silently removed or used as permission to add more.
 const old=new Set(global.LubricaCore.DatabaseSafety.inspect(before).warnings||[]);for(const w of report.warnings||[])if(!old.has(w))issues.push(w);
 return{ok:issues.length===0,issues};
}
const CALC_KEYS={bearing:'bearing',gearbox_oil:'gearboxOil',linear_bearing:'linearBearing',chain:'chain',coupling:'coupling',guide:'greasePoint',joint:'greasePoint',bushing:'greasePoint',screw:'greasePoint',ball_screw:'ballScrew',oil_system:'oilSystem',open_gear:'openGear',rope:'wireRope',central_point:'centralLubrication'};
const sourceText=s=>typeof s==='string'?text(s):text(s?.title||s?.sourceId||s?.url);
function savedValues(p,t){
 const a=t.activityType,key=CALC_KEYS[p.category],c=p[key]?.calculation||{},r={};
 if(c.geometryReviewRequired||t.obsoleteByBearingPolicy||t.obsoleteByMotorPolicy||p.motorService)return r;
 const set=(v,u,s)=>{if(positive(v)&&text(s)){r.quantity=num(v);r.unit=u;r.quantitySource=text(s)}};
 const interval=(h,d,m,src,rule)=>{if(!text(src))return;r.hours=num(h);r.days=num(d);r.months=num(m);r.intervalSource=text(src);r.rule=rule||''};
 if(p.category==='bearing'){
  if(a==='regrease'&&!c.relubeProcedureOnly){set(c.calculatedRelubeDoseG??c.calculatedDoseG,'г',c.relubeDoseSource||c.doseSource);interval(c.calculatedRelubeIntervalHours??c.calculatedIntervalHours,null,null,c.relubeIntervalSource||c.approvedIntervalSource||c.intervalSource,c.rule)}
  else if(a==='grease_full_replacement'&&c.fullRenewalApplicable!==false){set(c.calculatedFullRenewalG,'г',c.fullRenewalSource);interval(c.calculatedFullRenewalIntervalHours,null,null,c.fullRenewalIntervalSource,c.fullRenewalLifecycleState==='CONDITION_BASED'?'condition':'')}
 }else if(p.category==='gearbox_oil'){
  const ld=p.linkedLubricationData||{},td=p.linkedTechnicalData||{};
  if(/lifetime|long_life/i.test(ld.maintenancePolicy||'')||td.recognitionOnly===true)return r;
  if(a==='oil_change'){
   const options=arr(c.fillOptionsLiters||p.gearboxOil?.fillOptionsLiters),hasSelection=positive(c.approvedFillLiters)||positive(c.mountingFillSelection);
   if(options.length<=1||hasSelection){const calc=global.LubricaGearboxOilCalculator?.calculate?.({oemFillLiters:c.oemFillLiters,approvedFillLiters:c.approvedFillLiters,changeHours:c.changeHours,changeMonths:c.changeMonths});set(calc?.fill?.effectiveFillLiters,'л',c.fillSource)}
   interval(c.changeHours,null,c.changeMonths,c.intervalSource,c.interval?.rule);
  }else if(a==='oil_topup')set(c.topupLiters,'л',c.fillSource);
  else if(a==='oil_level_check'){
   const entry=global.LubricaComponentBinding?.entryById?.(p.componentBinding?.actualLibraryEntryId||p.componentBinding?.libraryEntryId,'gearbox_oil');
   if(entry?.sourceReference&&entry.lubricationData){const l=entry.lubricationData;interval(l.inspectionIntervalHours,null,l.inspectionIntervalMonths,entry.sourceReference,positive(l.inspectionIntervalHours)&&positive(l.inspectionIntervalMonths)?'whichever_first':'')}
  }
 }else if(p.category==='linear_bearing'&&a==='regrease'){
  set(c.calculatedRelubeCm3,'см³',c.relubeSource);const i=c.calculatedInterval||{};
  if(positive(i.calendarMonthsMin)&&num(i.calendarMonthsMin)===num(i.calendarMonthsMax))interval(null,null,i.calendarMonthsMin,c.approvedIntervalSource||c.intervalSource,'calendar');
  else if(positive(i.calendarMonthsMin)||positive(i.calendarMonthsMax)){r.intervalRange=[i.calendarMonthsMin??null,i.calendarMonthsMax??null];r.intervalSource=text(c.approvedIntervalSource||c.intervalSource)}
 }else if(p.category==='chain'&&a==='lubricant_apply'){
  set(c.calculatedVolumeMl,'мл',c.quantitySource);interval(c.calculatedInterval?.hours,c.calculatedInterval?.days,null,c.intervalSource,c.calculatedInterval?.rule);
 }else if(p.category==='coupling'&&['regrease','grease_full_replacement','lubrication_service'].includes(a)){
  set(c.calculatedMassG,'г',c.quantitySource);interval(c.calculatedInterval?.hours,null,c.calculatedInterval?.months,c.intervalSource,c.calculatedInterval?.rule);
 }else if(['guide','joint','bushing','screw','ball_screw'].includes(p.category)&&['regrease','lubricant_apply','lubrication_service'].includes(a)){
  if(p.category==='screw'&&p.screwJack?.calculation)return r; // specialised screw-jack remains authoritative
  set(c.calculatedMassG,'г',c.quantitySource);interval(c.calculatedInterval?.hours,c.calculatedInterval?.days,c.calculatedInterval?.months,c.intervalSource,c.calculatedInterval?.rule);
 }else if(['open_gear','rope'].includes(p.category)&&a==='lubricant_apply')set(c.calculatedQuantity,c.calculatedUnit,c.quantitySource);
 else if(p.category==='oil_system'&&a==='oil_change'){set(c.workingVolumeLiters??c.oemVolumeLiters,'л',c.volumeSource);interval(c.changeHours,null,c.changeMonths,c.intervalSource,c.rule)}
 return r;
}
function applyValues(t,v){
 const fields=[],q=t.quantity||(t.quantity={}),s=t.schedule||(t.schedule={});
 // Existing working/approved norms and contradictory calculations are not replaced.
 if(positive(v.quantity)&&text(v.quantitySource)&&['г','кг','мл','л','см³','качков'].includes(v.unit)){
  const unitOK=blank(q.unit)||q.unit===v.unit||blank(q.calculated)&&blank(q.approved);
  if(unitOK&&blank(q.approved)&&(blank(q.calculated)||num(q.calculated)===v.quantity)&&(blank(q.source)||text(q.source)===v.quantitySource)){
   for(const [k,val] of [['calculated',v.quantity],['unit',v.unit],['source',v.quantitySource]])if(blank(q[k])||k==='unit'&&q[k]!==val){q[k]=val;fields.push('quantity.'+k)}
  }
 }
 if(text(v.intervalSource)&&(!s.source||text(s.source)===v.intervalSource)&&blank(s.approvedHours)&&blank(s.approvedCalendarMonths)&&blank(s.approvedDays)&&blank(s.approvedMachineCycles)){
  const pairs=[['calculatedHours',v.hours],['calculatedDays',v.days],['calculatedCalendarMonths',v.months]].filter(x=>positive(x[1]));
  const conflict=pairs.some(([k,val])=>!blank(s[k])&&num(s[k])!==val);
  if(!conflict){
   for(const [k,val] of pairs)if(blank(s[k])){s[k]=val;fields.push('schedule.'+k)}
   if(v.intervalRange&&v.intervalRange.every(positive))for(const [k,val] of [['calculatedCalendarMonthsMin',v.intervalRange[0]],['calculatedCalendarMonthsMax',v.intervalRange[1]]])if(blank(s[k])){s[k]=num(val);fields.push('schedule.'+k)}
   if(pairs.length||v.intervalRange){if(blank(s.source)){s.source=v.intervalSource;fields.push('schedule.source')}if(blank(s.rule)&&v.rule){s.rule=v.rule;fields.push('schedule.rule')}}
   // A definite single interval can be visible in the ordinary working field, but still review.
   // Never collapse whichever-first, calendar ranges or condition-based work into a fixed cadence.
   if(pairs.length===1&&!['whichever_first','condition','cycles','unspecified'].includes(v.rule)&&!v.intervalRange&&blank(s.legacyText)&&blank(s.interval)&&blank(t.interval)&&blank(s.runtimeHours)&&blank(s.calendarValue)&&norm(s.strategy)!=='по состоянию'){
    const [k,n]=pairs[0],h=k==='calculatedHours',m=k==='calculatedCalendarMonths';
    if(h||Number.isInteger(n)){Object.assign(s,{legacyText:n+(h?' ч':m?' мес.':' дн.'),strategy:h?'По наработке':'По календарю',runtimeHours:h?n:null,runtimeUnit:h?'hours':null,calendarValue:h?null:n,calendarUnit:h?null:m?'months':'days'});fields.push('schedule.legacyText')}
   }
  }
 }
 return fields;
}
// Optional explicit input from a verified physical manifest. No invented material or operating conditions.
function applyConfirmedNorm(task,normRecord,db){
 if(!normRecord)return [];
 const C=global.LubricaStructureContext,fields=[];
 const q=normRecord.quantity,s=normRecord.interval,m=normRecord.materialId;
 if(q){if(positive(task.quantity?.calculated)&&(num(q.value)!==num(task.quantity.calculated)||q.unit!==task.quantity.unit))throw Error('Норма документа расходится с расчётом. Выберите основание в штатном мастере.');if(!C.activityNeedsMaterial(task.activityType)||!positive(q.value)||!['г','кг','мл','л','см³','качков'].includes(q.unit)||text(q.sourceReference).length<8)throw Error('Некорректная норма или источник для '+task.activityType);
  task.quantity={...task.quantity,calculated:num(q.value),unit:q.unit,source:text(q.sourceReference),approved:''};fields.push('quantity.calculated');}
 if(s){if(!positive(s.value)||!['hours','days','months'].includes(s.unit)||s.unit!=='hours'&&!Number.isInteger(num(s.value))||text(s.sourceReference).length<8)throw Error('Некорректный интервал или источник для '+task.activityType);
  fields.push(...applyValues(task,{[s.unit]:num(s.value),intervalSource:text(s.sourceReference),rule:s.unit==='hours'?'hours':'calendar'}));}
 if(m){const mat=arr(db.materials).find(x=>x.id===m&&x.status==='active'&&x.approved===true);if(!mat||!C.activityNeedsMaterial(task.activityType)||text(normRecord.materialSource).length<8)throw Error('Не подтверждён смазочный материал '+m);
  task.materialMode='explicit';task.materialId=mat.id;task.materialName=mat.name;task.engineeringSources={...(task.engineeringSources||{}),material:text(normRecord.materialSource)};fields.push('materialId');}
 return fields;
}
function referenceFor(p,t,db){
 if(p.category!=='bearing'||t.activityType!=='regrease'||p.motorService||p.fanLubrication||p.machineProfileId||p.bearing?.calculation?.geometryReviewRequired)return null;
 const b=p.bearing||{},mark=text(b.actualDesignation||b.effectiveDesignation||b.structuralDesignation),R=global.LubricaBearings?.lookup?.(mark),r=R?.record;
 if(!mark||!r||R.sourceType!=='builtin'||R.parsed?.recognized!==true||r.bearingType!=='bearing_unit'||r.geometryVariantRequiresConfirmation||r.d!==b.d||r.D!==b.D||r.B!==b.B)return null;
 if(!/^(UC|UK|SY|FY|FYC|FYTB|SYF|TU|P)\w*\d/i.test(mark.replace(/\s+/g,''))||/2RS|2CS|SEALED/i.test(b.sealingCode||''))return null;
 const c=arr(db.components).find(x=>x.id===p.componentBinding?.sourceComponentId||x.id===p.installedComponent?.id);
 if(!c||!text(c.name)||p.serviceMode==='not_serviced')return null;
 // A family reference dose is only a recommendation for one existing physical point.
 const result=global.LubricaBearingCalculator?.relubeQuantity?.({designation:mark,bearingType:r.bearingType,d:r.d,D:r.D,B:r.B,manufacturer:'auto',method:'lubrica_unified'});
 if(!positive(result?.value)||result.blocked||result.procedureOnly||!result.constructionReference)return null;
 return {quantity:num(result.value),unit:'г',quantitySource:sourceText(result.source)+' · '+sourceText(result.referenceSource)+' · справочная доза на существующую точку (не OEM установленного бренда)',rule:result.selectedRule};
}
function newPointCalculation(p,t,position){
 // Explicit user-confirmed input to existing bearing engine only for ordinary direct bearings.
 const x=position.bearingInput;if(!x||p.category!=='bearing'||t.activityType!=='regrease')return null;
 const b=p.bearing||{},m=text(b.actualDesignation||b.effectiveDesignation),record=global.LubricaBearings.lookup(m).record;
 if(!record||!positive(b.d)||!positive(b.D)||!positive(b.B)||record.d!==b.d||record.D!==b.D||record.B!==b.B||record.geometryVariantRequiresConfirmation||!positive(x.rpm)||blank(x.temperatureC)||!Number.isFinite(Number(x.temperatureC))||!['horizontal','vertical'].includes(x.shaftOrientation)||!['light','medium','heavy'].includes(x.loadClass)||!['normal','moderate','heavy','severe'].includes(x.contamination)||!['normal','high'].includes(x.vibration)||typeof x.outerRingRotation!=='boolean'||!positive(x.greaseDensity)||text(x.sourceReference).length<8)throw Error('Недостаточны подтверждённые параметры расчёта подшипника');
 const input={designation:m,bearingType:record.bearingType,d:b.d,D:b.D,B:b.B,manufacturer:'auto',method:'lubrica_unified',rpm:num(x.rpm),temperatureC:Number(x.temperatureC),shaftOrientation:x.shaftOrientation,loadClass:x.loadClass,contamination:x.contamination,vibration:x.vibration,outerRingRotation:x.outerRingRotation,greaseDensity:num(x.greaseDensity)};
 const result=global.LubricaBearingCalculator.calculate(input);
 if(!result.maintenancePolicy?.relube||result.relube?.blocked||!positive(result.relube?.value))throw Error('Расчётное ядро не допускает обычное досмазывание этого узла');
 const qs=sourceText(result.relube.source)||text(result.relube.confidenceLabel),is=sourceText(result.relubeInterval?.source)||text(result.relubeInterval?.confidenceLabel);
 if(!qs||!is&&positive(result.relubeInterval?.value))throw Error('Расчёт не содержит источника');
 p.bearing.calculation={calculationVersion:'R9-engine-adapter',...input,calculatedRelubeDoseG:result.relube.value,calculatedDoseG:result.relube.value,relubeDoseSource:qs,doseSource:qs,calculatedRelubeIntervalHours:result.relubeInterval?.value??null,calculatedIntervalHours:result.relubeInterval?.value??null,relubeIntervalSource:is,relubeDoseConfidence:result.relube.confidenceCode,relubeIntervalConfidence:result.relubeInterval?.confidenceCode,fullRenewalApplicable:!!result.maintenancePolicy.fullRenewal,maintenancePolicy:result.maintenancePolicy.id||'',fullRenewalLifecycleState:result.fullRenewalLifecycleState,warnings:result.warnings,calculatedAt:new Date().toISOString(),inputSource:text(x.sourceReference),calculationPackage:result.calculationPackage};
 return savedValues(p,t);
}

// A constructor package is an explicit inspected physical layout, not a count inferred
// from imported part rows. Existing arrangements are kept for manual extension.
function equipmentIdentity(e){return {name:text(e.name),externalCode:text(e.externalCode),equipmentType:text(e.equipmentType),lineId:text(e.lineId),areaId:text(e.areaId),parentEquipmentId:text(e.parentEquipmentId)}}
function prepareConstructors(d,options,audit,allow,changes){
 const input=options.constructors??[];if(!Array.isArray(input))throw Error('Схемы конструкторов должны быть массивом.');
 const selected=input.filter(x=>x?.confirmed===true);if(selected.length>100)throw Error('Не более 100 подтверждённых схем за один проход.');
 const seen=new Set(),F=global.LubricaCandidateFinalizer;
 for(const x of selected){
  const id=text(x.equipmentId),e=byId(d.equipment).get(id),payload=x.payload||{},positions=arr(payload.positions),kind=x.kind;
  if(!e||seen.has(id)||!eq(equipmentIdentity(e),x.identity)||!scopeOf(d,{equipmentId:id})||options.lineId&&options.lineId!==e.lineId||options.areaId&&options.areaId!==e.areaId)throw Error(id+': объект или область схемы изменились');
  seen.add(id);
  if(!['rotating','saw','conveyor'].includes(kind)||payload.physicalCountConfirmed!==true||!Number.isInteger(Number(payload.reportedCount))||Number(payload.reportedCount)!==positions.length||!positions.length||text(payload.reason).length<8||text(payload.sourceReference).length<8||positions.some(p=>!['serviceable','not_serviceable'].includes(p.state)||!text(p.location)||!/^[a-zA-Z0-9_-]{1,60}$/.test(text(p.positionId))))throw Error(id+': требуется полный подтверждённый перечень мест и документ');
  const sourceIds=new Set(positions.filter(p=>p.state==='serviceable').map(p=>text(kind==='saw'?p.sourceId:p.bearingSourceId)));
  if(!sourceIds.size||sourceIds.has('')||[...sourceIds].some(s=>allow.components.has(s)))throw Error(id+': отсутствует подтверждённый обслуживаемый ТМЦ или он уже включён в пакет');
  const rows=audit.rows.filter(r=>r.source==='component'&&sourceIds.has(r.id));
  if(rows.length!==sourceIds.size||rows.some(r=>['conflict','out_of_scope','retired','linked','linked_review','decided'].includes(r.status)||r.pointIds.length))throw Error(id+': ранее обработанный или конфликтный источник требует индивидуального решения');
  if(d.lubricationPoints.some(p=>p.equipmentId===id||sourceIds.has(text(p.componentBinding?.sourceComponentId||p.installedComponent?.id))))throw Error(id+': существующая схема требует индивидуального расширения');
  const oldIds={};for(const k of ['nodes','lubricationPoints','tasks'])oldIds[k]=new Set(d[k].map(v=>v.id));
  let result;
  if(kind==='rotating')result=global.LubricaRotatingArrangement?.prepare?.(d,'equipment',id,payload);
  else if(kind==='saw')result=global.LubricaSawCutArrangement?.prepare?.(d,id,payload);
  else{
   const V=global.LubricaConveyorBearingVerification,C=global.LubricaClassifier;
   if(!V||!C)throw Error('Не загружен штатный конструктор конвейеров.');
   const v=V.preview(d,id,payload);if(!v.allowed||v.status!=='CONFIRMED')throw Error(id+': '+(v.errors||[]).join('; ')+' Схема не подтверждена.');
   const next=clone(d),owner=byId(next.equipment).get(id);V.commit(next,id,payload);
   const template={id:'conveyor_arrangement',title:'Подтверждённые опоры',evidence:C.conveyorEvidence(next,owner)};
   const chosen=F.specsFor({...owner,maintenanceTemplate:template},'equipment').filter(p=>p.surveyPositionId);
   if(chosen.length!==v.serviceableCount)throw Error(id+': не все опоры приняты штатным конструктором');
   const f=F.applyConfirmedSpecs(next,'equipment',owner,owner,template,chosen);result={ok:true,database:next,createdPointIds:f.createdPointIds};
  }
  if(!result?.ok||!result.database)throw Error(id+': '+(result?.errors||['Штатный конструктор недоступен']).join('; '));
  d=result.database;
  const newPoints=d.lubricationPoints.filter(p=>!oldIds.lubricationPoints.has(p.id));
  if(newPoints.length!==positions.filter(p=>p.state==='serviceable').length)throw Error(id+': число созданных точек не соответствует проверенным местам');
  allow.equipment.add(id);for(const sid of sourceIds)allow.components.add(sid);
  for(const k of ['nodes','lubricationPoints','tasks'])for(const v of d[k])if(!oldIds[k].has(v.id))allow[k].add(v.id);
  for(const p of newPoints){const loc=text(p.serviceLocationName||p.positionLabel||p.name),sid=text(p.componentBinding?.sourceComponentId||p.installedComponent?.id),pos=positions.find(z=>z.state==='serviceable'&&text(z.location)===loc&&text(kind==='saw'?z.sourceId:z.bearingSourceId)===sid);
   if(!pos||text(pos.feedMethod).length===0)throw Error(id+': не подтверждён канал подачи '+loc);
   p.location=loc;p.feedMethod=text(pos.feedMethod);p.engineeringSources={...(p.engineeringSources||{}),physical:{reference:text(payload.sourceReference),serviceAccessConfirmed:true,reason:text(payload.reason)}};
   changes.push({kind:'point',id:p.id,name:p.name,detail:loc});
   for(const t of d.tasks.filter(t=>t.lubricationPointId===p.id&&!oldIds.tasks.has(t.id))){const v=newPointCalculation(p,t,pos);if(v)applyValues(t,v);applyConfirmedNorm(t,pos.norms?.[t.activityType],d);changes.push({kind:'task_new',id:t.id,name:t.operation,detail:'На проверке · '+p.name});}
  }
  changes.push({kind:'constructor',id,name:e.name,detail:kind+' · подтверждённых точек '+newPoints.length});
 }
 return d;
}

function preview(input,options={}){
 try{
 const A=global.LubricaPlantCompletion,E=global.LubricaEngineeringDecisions,F=global.LubricaCandidateFinalizer,C=global.LubricaStructureContext;
 if(!A||!E||!F||!C||!global.LubricaCore?.DatabaseSafety)throw Error('Не загружены штатные модули.');
 const audit=A.audit(input);if(!audit.ok)return{ok:false,errors:audit.errors||[]};
 const before=JSON.stringify(input),changes=[],warnings=[],allow={equipment:new Set(),components:new Set(),nodes:new Set(),lubricationPoints:new Set(),tasks:new Set()},protectedSet=protectedIds(input);
 let d=clone(input);
 const sourceRows=new Map(audit.rows.filter(x=>x.source==='component').map(x=>[x.id,x]));
 const inScope=r=>(!options.lineId||r.lineId===options.lineId)&&(!options.areaId||r.areaId===options.areaId);
 const manifest=options.manifest==null?[]:options.manifest;if(!Array.isArray(manifest))throw Error('Реестр подтверждений должен быть массивом.');
 d=prepareConstructors(d,options,audit,allow,changes);
 const parts=byId(d.components),equipment=byId(d.equipment),pts=byId(d.lubricationPoints);
 const selected=manifest.filter(x=>x?.confirmed===true),selectedIds=new Set();if(selected.length>1000)throw Error('За один проход не более 1000 подтверждённых ТМЦ.');
 for(const item of selected){const id=text(item.componentId);if(!id||selectedIds.has(id))throw Error('Повторная или отсутствующая ТМЦ в реестре');selectedIds.add(id)}
 if(options.context===true)for(const c of d.components){const row=sourceRows.get(c.id),rule=contextRule(c);if(!rule||!row||!inScope(row)||allow.components.has(c.id)||selectedIds.has(c.id)||!['context_proposal','clarify','constructor_review','excluded_proposal'].includes(row.status)||row.pointIds.length||!row.equipmentId||protectedSet.points.has(c.id))continue;
  const reason=rule.reason,sourceReference='R9.2 '+rule.id+' · исходное наименование: '+c.name;
  const p=E.preview(d,c.id,'context',{reason,sourceReference});if(!p.allowed){warnings.push(c.id+': '+p.errors.join('; '));continue}
  E.commit(d,c.id,'context',{reason,sourceReference});allow.components.add(c.id);changes.push({kind:'context',id:c.id,name:c.name,detail:reason});
 }
 for(const item of selected){
  const id=text(item.componentId),c=parts.get(id),row=sourceRows.get(id);if(!c||!row||!inScope(row)||allow.components.has(id)||!eq(item.identity,evidence(c)))throw Error(id+': идентичность или охват ТМЦ изменились; обновите реестр');
  if(['conflict','out_of_scope','retired','linked','linked_review','decided'].includes(row.status))throw Error(id+': нельзя повторно обработать связанный, исключённый или конфликтный источник');
  const reason=text(item.reason),sourceReference=text(item.sourceReference);if(reason.length<8||sourceReference.length<8)throw Error(id+': требуется основание и конкретный источник');
  if(['context','clarify','not_lubricated'].includes(item.action)){
   E.commit(d,id,item.action,{reason,sourceReference});allow.components.add(id);changes.push({kind:item.action,id,name:c.name,detail:reason});continue;
  }
  if(item.action!=='point'||row.status!=='point_review'||c.candidateKind==='equipment_template'||c.candidateEquipmentType)throw Error(id+': составной механизм разбирается штатным конструктором');
  if(c.candidateState==='unclassified'){const cc=global.LubricaClassifier.classifyComponent(clone(c));if(cc.candidateCategory!==row.category||!['candidate','review'].includes(cc.candidateState))throw Error(id+': категория требует уточнения');Object.assign(c,cc)}
  if(!c.candidateCategory||c.candidateCategory!==row.category||item.physicalConfirmed!==true)throw Error(id+': не подтверждена категория или физическое место');
  const positions=arr(item.positions);if(!positions.length||positions.length>100)throw Error(id+': перечислите реальные места отдельно');
  const keys=new Set(),places=new Set(),eqp=equipment.get(c.equipmentId),chosen=[];
  for(let owner=eqp,seen=new Set();owner&&!seen.has(owner.id);owner=equipment.get(owner.parentEquipmentId)){seen.add(owner.id);if(/motor|fan/i.test(text(owner.equipmentType)+' '+text(owner.maintenanceEquipmentType))||/электродвигател|вентилятор/i.test(owner.name||''))throw Error(id+': двигатель или вентилятор требует штатного OEM-мастера');}
  for(const p of positions){
   const key=text(p.positionId),location=text(p.location),name=text(p.name||location),method=text(p.feedMethod),ref=text(p.sourceReference||sourceReference);
   if(!/^[a-zA-Z0-9_-]{1,60}$/.test(key)||keys.has(key)||!location||places.has(norm(location))||!name||!method||p.serviceAccessConfirmed!==true||ref.length<8)throw Error(id+': место, доступ или идентификатор не подтверждены');
   if(d.lubricationPoints.some(x=>x.equipmentId===eqp.id&&[x.location,x.positionLabel,x.serviceLocationName,x.name].some(v=>norm(v)===norm(location))))throw Error(id+': физическое место уже существует: '+location);
   const types=arr(p.activities).map(text);if(!types.length||new Set(types).size!==types.length||types.some(a=>!C.activityTypesByCategory[c.candidateCategory]?.includes(a)||a==='custom'))throw Error(id+': выберите допустимые операции');
   if(c.candidateCategory==='bearing'){
    const hit=global.LubricaBearings?.lookup?.(c.name);if(!hit?.record||hit.parsed?.recognized!==true)throw Error(id+': требуется точная маркировка подшипника в штатном мастере');
    const policy=global.LubricaBearingCalculator?.maintenancePolicy?.({designation:hit.record.designation,bearingType:hit.record.bearingType,d:hit.record.d,D:hit.record.D,B:hit.record.B});
    if(types.includes('grease_full_replacement')&&policy?.fullRenewal===false)throw Error(id+': полная замена не предусмотрена политикой подшипника');
    if(types.includes('regrease')&&((/2RS|2CS|2RSH|2RSL|2RZ|2Z|ZZ|LLU/i.test(hit.parsed?.sealingCode||'')||/2RS|2CS|2RSH|2RSL|2RZ|2Z|ZZ|LLU/i.test(c.name))||policy?.relube===false))throw Error(id+': досмазывание закрытого/специального подшипника требует отдельной проверки');
   }
   keys.add(key);places.add(norm(location));chosen.push({key:'r9_'+key,name,position:location,category:c.candidateCategory,activities:F.normalizeActivities(types,c.candidateCategory),actual:true,sourceRef:{source:'component',id:c.id,name:c.name}});
  }
  const ctx=E.prepareCreate(d,id,{reason,sourceReference,physicalConfirmed:true}),oldNodes=new Set(d.nodes.map(x=>x.id)),oldPts=new Set(d.lubricationPoints.map(x=>x.id)),oldTasks=new Set(d.tasks.map(x=>x.id));
  const result=F.applyConfirmedSpecs(d,'component',c,eqp,null,chosen),newPts=d.lubricationPoints.filter(p=>!oldPts.has(p.id));
  if(newPts.length!==positions.length||result.createdPointIds.length!==positions.length)throw Error(id+': конструктор вернул неожиданный состав');
  E.recordCreated(d,id,ctx,result.createdPointIds);allow.components.add(id);
  for(const p of newPts){const pos=positions.find(x=>'component:'+id+':r9_'+x.positionId===p.candidateOriginKey);if(!pos)throw Error('Не сопоставлено физическое место');
   p.location=text(pos.location);p.serviceLocationName=text(pos.location);p.feedMethod=text(pos.feedMethod);p.accessibility='unknown';p.engineeringSources.physical.reference=text(pos.sourceReference||sourceReference);p.engineeringSources.physical.serviceAccessConfirmed=true;
   allow.lubricationPoints.add(p.id);pts.set(p.id,p);changes.push({kind:'point',id:p.id,name:p.name,detail:p.location});
   for(const t of d.tasks.filter(t=>t.lubricationPointId===p.id&&!oldTasks.has(t.id))){allow.tasks.add(t.id);const v=newPointCalculation(p,t,pos);if(v)applyValues(t,v);applyConfirmedNorm(t,pos.norms?.[t.activityType],d);changes.push({kind:'task_new',id:t.id,name:t.operation,detail:'На проверке · '+p.name});}
  }
  for(const n of d.nodes.filter(x=>!oldNodes.has(x.id)))allow.nodes.add(n.id);
 }
 if(options.fill===true){
  const blockedPoints=new Set(audit.rows.filter(r=>r.status==='conflict'||r.status==='out_of_scope').flatMap(r=>r.pointIds));
  for(const t of d.tasks){
   if(protectedSet.tasks.has(t.id)||protectedSet.points.has(t.lubricationPointId)||terminal(t)||blockedPoints.has(t.lubricationPointId))continue;
   const p=pts.get(t.lubricationPointId),e=p&&scopeOf(d,p);if(!e||!inScope({lineId:e.lineId,areaId:e.areaId})||p.category==='bearing'&&global.LubricaMotorUI?.motorContext?.(p,d))continue;
   if(!global.LubricaStructureContext.activityTypesByCategory[p.category]?.includes(t.activityType))continue;
   const v=savedValues(p,t),fallback=blank(t.quantity?.calculated)&&blank(t.quantity?.approved)&&!positive(v.quantity)?referenceFor(p,t,d):null;
   const fields=applyValues(t,{...fallback,...v,quantity:v.quantity??fallback?.quantity,unit:v.unit??fallback?.unit,quantitySource:v.quantitySource??fallback?.quantitySource});
   if(C.activityNeedsMaterial(t.activityType)&&blank(t.materialId)&&blank(t.materialName)&&p.targetMaterialId){const mat=d.materials.find(x=>x.id===p.targetMaterialId&&x.status==='active'&&x.approved===true);if(mat){t.materialMode='point_target';t.materialId=mat.id;t.materialName=mat.name;fields.push('materialId')}}
   if(fields.length){allow.tasks.add(t.id);changes.push({kind:'task_fill',id:t.id,name:p.name+' — '+t.operation,detail:fields.join(', '),quantity:t.quantity?.calculated??null,unit:t.quantity?.unit||'',interval:t.schedule?.legacyText||'',intervalHours:t.schedule?.calculatedHours??null,intervalMonths:t.schedule?.calculatedCalendarMonths??null,source:t.quantity?.source||t.schedule?.source||''})}
  }
 }
 const g=guard(input,d,allow);if(!g.ok)return{ok:false,errors:g.issues};
 const summary={context:changes.filter(x=>x.kind==='context').length,createdPoints:changes.filter(x=>x.kind==='point').length,createdTasks:changes.filter(x=>x.kind==='task_new').length,filledTasks:changes.filter(x=>x.kind==='task_fill').length,changes:changes.length};
 const report={ok:true,summary,changes,warnings,requiresConfirmation:true,createsApprovedTasks:false,changesRoutes:false};plans.set(report,{before,working:d,allow});return report;
 }catch(e){return{ok:false,errors:[text(e.message||e)]}}
}
function apply(input,report){const p=plans.get(report);if(!p||JSON.stringify(input)!==p.before)throw Error('База или предпросмотр изменились. Выполните анализ повторно.');const result=clone(p.working),g=guard(input,result,p.allow);if(!g.ok)throw Error(g.issues.join('; '));return{database:result,summary:report.summary};}
function commit(report){
 const S=global.LubricaCore.State,p=plans.get(report);if(!p)throw Error('Предпросмотр недоступен');const input=S.getDatabase();apply(input,report);
 if(!report.summary.changes)return{changed:false};
 S.applyCheckedDatabase(p.working,p.before,(before,after)=>guard(before,after,p.allow));
 undoRecord={before:p.before,after:JSON.stringify(S.getDatabase()),allow:p.allow};plans.delete(report);return{changed:true,summary:report.summary};
}
function canUndo(){return !!undoRecord&&JSON.stringify(global.LubricaCore.State.getDatabase())===undoRecord.after;}
function undo(){if(!canUndo())throw Error('После применения база изменилась: автоматическая отмена запрещена. Используйте резервную копию.');const p=undoRecord,S=global.LubricaCore.State;S.applyCheckedDatabase(JSON.parse(p.before),p.after,(before,after)=>guard(before,after,p.allow,{undo:true}));undoRecord=null;return true;}
function template(db,report,options={}){const parts=byId(db.components);return report.rows.filter(r=>r.source==='component'&&['point_review','context_proposal','excluded_proposal','clarify'].includes(r.status)&&(!options.lineId||r.lineId===options.lineId)).map(r=>({componentId:r.id,identity:evidence(parts.get(r.id)),confirmed:false,action:r.status==='point_review'?'point':r.status==='context_proposal'?'context':'clarify',reason:'',sourceReference:'',physicalConfirmed:false,positions:[]}));}
global.LubricaPlantBatch=Object.freeze({contextRule,classifyHint,preview,apply,commit,canUndo,undo,template,savedValues,equipmentIdentity});
global.LubricaSystem?.registerModule?.('Plant Completion Batch R9','ok','Предпросмотр, нативные расчёты и транзакция');
})(window);
