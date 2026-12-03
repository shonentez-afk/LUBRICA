(function(global){
'use strict';
const API=global.LubricaPP53736Arrangement=global.LubricaPP53736Arrangement||{};
const Core=global.LubricaCore;
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const clean=v=>String(v??'').trim();
const PROFILE=Object.freeze({
 id:'IZOTEH-PP53736',version:'1.0.33.67',manufacturer:'Izoteh d.o.o.',model:'PP-53736-YU1',drawing:'53736',year:2014,
 sourceIds:['IZOTEH-PP53736-MANUAL','IZOTEH-PP53736-DRAWING'],
 chainLengthsM:[3.812,3.549,3.737,3.747,4.093,4.143,4.375,5.786],
 rollerLayout:Object.freeze({lower:Object.freeze({rollers:28,standard:28,large:0}),upper:Object.freeze({rollers:23,standard:19,large:4}),physicalBearingPositions:102}),
 intervals:{bearingHours:200,chainHours:200,screwHours:800,openGearHours:200,gearboxFirstChangeHours:null,gearboxHours:5000,gearboxRaw:'5000/500 h',gearbox500Meaning:'unresolved'},
 rootSuffix:'08190',branchSuffixes:['08201','08214','08232'],
 note:'Машинный OEM-профиль использует фактические ТМЦ. По сборочному чертежу 53736 лист 5/5 разворачиваются 28 валков нижнего и 23 валка верхнего транспортера: 102 физические подшипниковые позиции. Документированные 8 цепных контуров и 4 винтовых подъёмника также являются физическими элементами; спорное количество R77 и наличие S37 подтверждает инженер.'
});
function db(){return Core?.State?.getDatabase?.()||null}
function linePrefix(database,lineId){const line=(database.lines||[]).find(x=>x.id===lineId);const m=String(line?.externalCode||'').match(/^(\d{3})/);return m?m[1]:(lineId==='LINE-0002'?'102':'101')}
function isCorrugator(record){return !!record&&(/гофрировщик\s*[-–—]?\s*подпрессовщик/i.test(record.name||'')||record.maintenanceTemplate?.id==='izoteh_pp53736'||record.machineProfileId===PROFILE.id)}
function areaForLine(database,lineId){return (database.areas||[]).find(a=>a.lineId===lineId&&/камеры\s+полимеризации/i.test(a.name||''))||(database.areas||[]).find(a=>a.lineId===lineId)||null}
function rootForLine(database,lineId){const prefix=linePrefix(database,lineId),code=`${prefix}${PROFILE.rootSuffix}`;return (database.equipment||[]).find(e=>e.lineId===lineId&&(e.externalCode===code||isCorrugator(e)))||null}
function tagRoot(root){if(!root)return root;root.manufacturer=root.manufacturer||PROFILE.manufacturer;root.model=root.model||PROFILE.model;root.machineProfileId=PROFILE.id;root.machineProfileVersion=PROFILE.version;root.machineProfileSourceIds=[...PROFILE.sourceIds];root.maintenanceCandidateState=root.maintenanceCandidateState==='confirmed'?'confirmed':'review';root.maintenanceCandidateKind='equipment_template';root.maintenanceEquipmentType='machine_profile';root.maintenanceConfidence=1;root.maintenanceLabel='Гофрировщик-подпрессовщик Izoteh PP-53736';root.maintenanceReason='OEM-профиль машины: конструктор объединяет фактические редукторы, цепи, подшипниковые узлы, механизм очистки и подъёмную систему.';root.maintenanceTemplate={id:'izoteh_pp53736',title:'Izoteh PP-53736 · конфигурация смазки',requiresEngineerConfirmation:true,note:PROFILE.note};return root}
function ensureRootForLine(database,lineId){
 let root=rootForLine(database,lineId);if(root)return tagRoot(root);
 const area=areaForLine(database,lineId),prefix=linePrefix(database,lineId),other=(database.equipment||[]).find(isCorrugator);
 root={id:Core.IDs.nextFrom(database.equipment,'EQ',6),lineId,areaId:area?.id||null,parentEquipmentId:null,name:'Гофрировщик-подпрессовщик',externalCode:`${prefix}${PROFILE.rootSuffix}`,equipmentType:'other',manufacturer:'Izoteh d.o.o.',model:'PP-53736-YU1',source:'Восстановлено конструктором PP-53736',status:'active',origin:'structure_repair',importedType:'position',externalSystemCode:other?.externalSystemCode||'46116',sourceFile:other?.sourceFile||'Участок камеры полимеризации.xlsx',meta:{department:other?.meta?.department||'02120',classCode:'',criticality:other?.meta?.criticality||'5',commissionDate:(database.lines||[]).find(x=>x.id===lineId)?.id==='LINE-0002'?'40705':other?.meta?.commissionDate||''},lastImportAction:'repaired',lastImportedAt:new Date().toISOString()};
 tagRoot(root);database.equipment.push(root);return root;
}
function repairStructure(database,root){
 const prefix=linePrefix(database,root.lineId),expected=new Set(PROFILE.branchSuffixes.map(s=>`${prefix}${s}`));let reparented=0,componentsLinked=0;
 for(const e of (database.equipment||[])){if(e.id!==root.id&&e.lineId===root.lineId&&expected.has(e.externalCode)&&e.parentEquipmentId!==root.id){e.parentEquipmentId=root.id;e.structureRepairSource=PROFILE.id;e.structureRepairAt=new Date().toISOString();reparented++;}}
 for(const c of (database.components||[])){if(c.status==='retired')continue;if(c.parentEquipmentExternalCode===root.externalCode&&!c.equipmentId){c.equipmentId=root.id;c.structureRepairSource=PROFILE.id;c.structureRepairAt=new Date().toISOString();componentsLinked++;}}
 return {reparented,componentsLinked};
}

function isManualProfileRoot(root){return !!root&&(root.origin==='manual'||root.manualMachineProfilePreset==='izoteh_pp53736'||root.source==='Ручное добавление')}
function ensureProfileEquipment(database,root,key,name,parentId=root.id,equipmentType='other'){
 const originKey=`machine:${PROFILE.id}:${root.id}:equipment:${key}`;
 let e=(database.equipment||[]).find(x=>x.machineProfileOriginKey===originKey);
 if(!e){
  const siblings=(database.equipment||[]).filter(x=>x.lineId===root.lineId&&x.parentEquipmentId===parentId);
  e=siblings.find(x=>clean(x.name).toLowerCase()===clean(name).toLowerCase())||null;
 }
 if(!e){e={id:Core.IDs.nextFrom(database.equipment,'EQ',6),lineId:root.lineId,areaId:root.areaId||null,parentEquipmentId:parentId,name,externalCode:'',equipmentType,manufacturer:'',model:'',source:'Izoteh PP-53736 OEM manual profile',status:'active',origin:'machine_profile_manual'};database.equipment.push(e)}
 e.parentEquipmentId=parentId;e.lineId=root.lineId;e.areaId=root.areaId||e.areaId||null;e.machineProfileId=PROFILE.id;e.machineProfileVersion=PROFILE.version;e.machineProfileOriginKey=originKey;e.manualMachineProfileStructure=true;return e;
}
function ensureProfileComponent(database,root,equipment,key,name,manufacturer='',equipmentType=null){
 const originKey=`machine:${PROFILE.id}:${root.id}:component:${key}`;
 let c=(database.components||[]).find(x=>x.machineProfileOriginKey===originKey);
 if(!c){c=(database.components||[]).find(x=>x.equipmentId===equipment.id&&clean(x.name).toLowerCase()===clean(name).toLowerCase())||null}
 if(!c){c={id:Core.IDs.nextFrom(database.components,'COMP',7),externalCode:'',equipmentId:equipment.id,parentEquipmentExternalCode:equipment.externalCode||'',name,manufacturer,componentType:'manual_machine_profile',status:'active',sourceFile:'Izoteh PP-53736 OEM documentation',origin:'machine_profile_manual',candidateState:'candidate'};database.components.push(c)}
 c.equipmentId=equipment.id;c.machineProfileId=PROFILE.id;c.machineProfileVersion=PROFILE.version;c.machineProfileOriginKey=originKey;c.manualMachineProfileComponent=true;
 if(manufacturer&&!c.manufacturer)c.manufacturer=manufacturer;
 if(equipmentType){c.candidateKind='equipment_template';c.candidateEquipmentType=equipmentType;c.candidateConfidence=1;c.candidateLabel=equipmentType==='gearbox'?'Редуктор':equipmentType==='motor_gearbox'?'Мотор-редуктор':equipmentType==='screw_jack'?'Винтовой подъёмник':'Оборудование';c.candidateReason='Создано вручную из OEM-профиля Izoteh PP-53736; физический элемент подтверждён документацией машины.'}
 return c;
}
function ensureProfileBearingRepresentative(database,root,equipment,key,name){
 const c=ensureProfileComponent(database,root,equipment,key,name,'SKF');
 c.candidateState='candidate';c.candidateKind='point';c.candidateCategory='bearing';c.candidateConfidence=1;c.candidateLabel='Подшипниковый узел';c.candidateReason='Тип подшипникового узла документирован паспортом/списком запчастей Izoteh PP-53736; физическая кратность задаётся сборочным чертежом 53736 лист 5/5.';c.machineProfileBearingRepresentative=true;return c;
}
function ensureManualStructure(database,root){
 if(!isManualProfileRoot(root))return {created:false};
 tagRoot(root);root.manualMachineProfilePreset='izoteh_pp53736';
 const cleaners=ensureProfileEquipment(database,root,'cleaners','Механизмы очистки');
 const cleanerUpper=ensureProfileEquipment(database,root,'cleaner_upper','Механизм очистки верхний',cleaners.id);
 const cleanerLower=ensureProfileEquipment(database,root,'cleaner_lower','Механизм очистки нижний',cleaners.id);
 const conveyors=ensureProfileEquipment(database,root,'roller_conveyors','Конвейеры роликовые',root.id,'conveyor');
 const conveyorLower=ensureProfileEquipment(database,root,'conveyor_lower','Конвейер роликовый нижний',conveyors.id,'conveyor');
 const conveyorUpper=ensureProfileEquipment(database,root,'conveyor_upper','Конвейер роликовый верхний',conveyors.id,'conveyor');
 const lift=ensureProfileEquipment(database,root,'lift','Механизм подъёмный');
 ensureProfileBearingRepresentative(database,root,conveyorLower,'bearing_fy30_lower','Узел подшипниковый FY 30 TF');
 ensureProfileBearingRepresentative(database,root,conveyorLower,'bearing_syf30_lower','Узел подшипниковый SYF 30 TF');
 ensureProfileBearingRepresentative(database,root,conveyorUpper,'bearing_fy30_upper','Узел подшипниковый FY 30 TF');
 ensureProfileBearingRepresentative(database,root,conveyorUpper,'bearing_syf30_upper','Узел подшипниковый SYF 30 TF');
 ensureProfileBearingRepresentative(database,root,conveyorUpper,'bearing_fy40_upper','Узел подшипниковый FY 40 TF');
 ensureProfileComponent(database,root,cleanerUpper,'kf37_upper','Мотор-редуктор KF37 R17 DR63 S4/TF','SEW EURODRIVE','motor_gearbox');
 ensureProfileComponent(database,root,cleanerLower,'kf37_lower','Мотор-редуктор KF37 R17 DR63 S4/TF','SEW EURODRIVE','motor_gearbox');
 ensureProfileComponent(database,root,cleanerUpper,'rack_upper','Колесо зубчатое m=2,5 / зубчатая рейка');
 ensureProfileComponent(database,root,cleanerLower,'rack_lower','Колесо зубчатое m=2,5 / зубчатая рейка');
 ensureProfileComponent(database,root,lift,'k37_lift','Мотор-редуктор K37 DRE100 M4/TF','SEW EURODRIVE','motor_gearbox');
 ensureProfileComponent(database,root,lift,'tandler_a1','Редуктор Tandler A1 1:1 III','TANDLER','gearbox');
 PROFILE.chainLengthsM.forEach((len,i)=>ensureProfileComponent(database,root,root,`chain12b2_${i+1}`,`Цепь роликовая 12B-2 №${i+1} · L=${String(len).replace('.',',')} м`));
 ['передний левый','передний правый','задний левый','задний правый'].forEach((pos,i)=>ensureProfileComponent(database,root,lift,`lift_screw_${i+1}`,`Винт подъёмника PFAFF · ${pos}`,'PFAFF','screw_jack'));
 root.manualMachineProfilePreparedAt=root.manualMachineProfilePreparedAt||new Date().toISOString();
 return {created:true,cleaners,cleanerUpper,cleanerLower,conveyors,conveyorLower,conveyorUpper,lift};
}
function prepareManualRoot(database,root){if(!database||!root)return null;root.manualMachineProfilePreset='izoteh_pp53736';tagRoot(root);return ensureManualStructure(database,root)}
function descendants(database,root){const out=[],seen=new Set([root.id]),queue=[root.id];while(queue.length){const id=queue.shift();for(const e of (database.equipment||[])){if(e.parentEquipmentId===id&&!seen.has(e.id)){seen.add(e.id);out.push(e);queue.push(e.id)}}}return out}
function allComponents(database,root){const ids=new Set([root.id,...descendants(database,root).map(e=>e.id)]);return (database.components||[]).filter(c=>ids.has(c.equipmentId)&&c.status!=='retired')}
function evidence(database,root){
 const eq=[root,...descendants(database,root)],components=allComponents(database,root),byId=new Map(eq.map(e=>[e.id,e]));
 const match=re=>components.filter(c=>re.test(c.name||''));
 const r77=match(/\bR77\s*DRE132S4|\bR77DRE132S4/i),k37=match(/\bK37\s*DRE100|\bK37DRE100/i),kf37=match(/\bKF37\s*R17|\bKF37R17/i),s37=match(/\bS37\s*DRE80|\bS37DRE80/i),tandler=match(/\b(?:HW\s*)?A1\s*1:1\s*III\b/i),jacks=match(/\b(?:SHE-5|PFAFF)\b/i),chains=match(/цепь\s+роликовая\s+12[ВB]-?2/i),allBearings=match(/подшипник|узел\s+подшипников/i),sealed=match(/6015-2RS1/i),openGears=match(/колесо\s+зубчатое\s+m\s*=\s*2[,.]5/i);
 const lowerEquipment=eq.find(e=>/конвейер\s+роликовый\s+нижний/i.test(e.name||''))||null,upperEquipment=eq.find(e=>/конвейер\s+роликовый\s+верхний/i.test(e.name||''))||null;
 const isRollerRep=c=>[lowerEquipment?.id,upperEquipment?.id].includes(c.equipmentId)&&/\b(?:FY|SYF)\s*\d+\s*TF\b/i.test(c.name||'');
 const rollerBearingRepresentatives=allBearings.filter(c=>isRollerRep(c)&&!/6015-2RS1/i.test(c.name||''));
 const otherBearings=allBearings.filter(c=>!isRollerRep(c)&&!/6015-2RS1/i.test(c.name||''));
 const bearings=[...rollerBearingRepresentatives,...otherBearings];
 const reps={
  lowerFY30:rollerBearingRepresentatives.find(c=>c.equipmentId===lowerEquipment?.id&&/\bFY\s*30\s*TF\b/i.test(c.name||''))||null,
  lowerSYF30:rollerBearingRepresentatives.find(c=>c.equipmentId===lowerEquipment?.id&&/\bSYF\s*30\s*TF\b/i.test(c.name||''))||null,
  upperFY30:rollerBearingRepresentatives.find(c=>c.equipmentId===upperEquipment?.id&&/\bFY\s*30\s*TF\b/i.test(c.name||''))||null,
  upperSYF30:rollerBearingRepresentatives.find(c=>c.equipmentId===upperEquipment?.id&&/\bSYF\s*30\s*TF\b/i.test(c.name||''))||null,
  upperFY40:rollerBearingRepresentatives.find(c=>c.equipmentId===upperEquipment?.id&&/\bFY\s*40\s*TF\b/i.test(c.name||''))||null
 };
 return {equipment:eq,components,byId,r77,k37,kf37,s37,tandler,jacks,chains,bearings,rollerBearingRepresentatives,otherBearings,sealed,openGears,lowerEquipment,upperEquipment,bearingReps:reps,rootChain:chains.find(c=>c.equipmentId===root.id)||chains[0]||null,rootR77:r77.find(c=>c.equipmentId===root.id)||r77[0]||null};
}
function rollerBearingPlan(ev){
 const plan=[],missing=[];
 const push=(equipment,roller,side,component,kind)=>{if(!component){missing.push(`${equipment?.name||'Конвейер'} · валок ${roller} · ${kind}`);return}plan.push({equipment,roller,side,component,kind});};
 const lower=ev.lowerEquipment,upper=ev.upperEquipment,r=ev.bearingReps||{};
 if(lower){for(let i=1;i<=PROFILE.rollerLayout.lower.rollers;i++){push(lower,i,'A',r.lowerFY30,'FY 30 TF');push(lower,i,'B',r.lowerSYF30,'SYF 30 TF')}}else missing.push('Конвейер роликовый нижний');
 if(upper){for(let i=1;i<=PROFILE.rollerLayout.upper.rollers;i++){if(i<=PROFILE.rollerLayout.upper.large){push(upper,i,'A',r.upperFY40,'FY 40 TF');push(upper,i,'B',r.upperFY40,'FY 40 TF')}else{push(upper,i,'A',r.upperFY30,'FY 30 TF');push(upper,i,'B',r.upperSYF30,'SYF 30 TF')}}}else missing.push('Конвейер роликовый верхний');
 return {plan,missing};
}
function componentLabel(c,ev){const e=ev.byId.get(c?.equipmentId);return [c?.name,e?.name].filter(Boolean).join(' · ')}
function nextNode(database,equipment,name,key){let n=(database.nodes||[]).find(x=>x.machineProfileOriginKey===key);if(n)return n;n={id:Core.IDs.nextFrom(database.nodes,'NODE',6),equipmentId:equipment.id,name,description:'Создан конструктором Izoteh PP-53736',source:'Machine profile PP-53736',origin:'machine_profile',machineProfileId:PROFILE.id,machineProfileOriginKey:key};database.nodes.push(n);return n}
function upsertPoint(database,root,component,spec){
 const equipment=(database.equipment||[]).find(e=>e.id===(component?.equipmentId||spec.equipmentId||root.id))||root;
 const key=`machine:${PROFILE.id}:${root.id}:${spec.key}`;const nodeKey=spec.nodeKey||`${key}:node`;const node=nextNode(database,equipment,spec.group||'PP-53736',nodeKey);
 let p=(database.lubricationPoints||[]).find(x=>x.machineProfileOriginKey===key);
 if(!p){p={id:Core.IDs.nextFrom(database.lubricationPoints,'LP',6),equipmentId:equipment.id,nodeId:node.id,name:spec.name,category:spec.category,positionLabel:spec.position||'',location:'',feedMethod:'',accessibility:'unknown',serviceMode:'unknown',status:'review',source:'Izoteh PP-53736 OEM constructor',origin:'machine_profile',machineProfileId:PROFILE.id,machineProfileOriginKey:key};database.lubricationPoints.push(p)}
 Object.assign(p,{equipmentId:equipment.id,nodeId:node.id,name:spec.name,category:spec.category,positionLabel:spec.position||'',serviceLocationName:spec.name,machineProfileId:PROFILE.id,machineProfileVersion:PROFILE.version,machineProfileOriginKey:key,machineOemSourceIds:[...PROFILE.sourceIds],machineOemRule:spec.oemRule||'',machineOemViscosity:spec.machineOemViscosity||p.machineOemViscosity||'',machineOemOilExecutionConfirmed:spec.machineOemOilExecutionConfirmed===true||p.machineOemOilExecutionConfirmed===true,machineOemMountingPositionHint:spec.machineOemMountingPositionHint||p.machineOemMountingPositionHint||'',machineOemMountingPositionSource:spec.machineOemMountingPositionSource||p.machineOemMountingPositionSource||''});
 if(component){p.installedComponent={id:component.id,name:component.name,displayName:component.name,sourceName:component.name,externalCode:component.externalCode||'',source:'structure_component'};global.LubricaComponentBinding?.bindPoint?.(p,{sourceComponent:component,equipment});component.candidateState='confirmed';component.candidateReviewedAt=new Date().toISOString();component.candidateCreatedPointIds=Array.from(new Set([...(component.candidateCreatedPointIds||[]),p.id]));}
 if(spec.chainLengthM){p.chain=p.chain||{};p.chain.chainType='roller';p.chain.chainLengthM=spec.chainLengthM;p.chain.machineOemLengthM=spec.chainLengthM;}
 const activityType=spec.activityType,operation=global.LubricaStructureContext?.activityLabel?.(activityType)||spec.operation||'Смазочное обслуживание';const taskKey=`${key}|${activityType}`;let t=(database.tasks||[]).find(x=>x.machineProfileOriginKey===taskKey);
 if(!t){t={id:Core.IDs.nextFrom(database.tasks,'TASK',6),lubricationPointId:p.id,activityType,operation,materialMode:global.LubricaStructureContext?.activityNeedsMaterial?.(activityType)?'explicit':'none',materialName:'',materialId:null,toolId:null,quantity:{approved:'',unit:spec.category==='gearbox_oil'?'л':'г'},schedule:{legacyText:'',strategy:'По наработке'},approvalStatus:'review',verified:false,source:'Izoteh PP-53736 OEM constructor',origin:'machine_profile',machineProfileId:PROFILE.id,machineProfileOriginKey:taskKey};database.tasks.push(t)}
 t.lubricationPointId=p.id;t.activityType=activityType;t.operation=operation;t.machineProfileId=PROFILE.id;t.machineProfileOriginKey=taskKey;t.machineOemSourceIds=[...PROFILE.sourceIds];t.schedule=t.schedule||{};if(spec.intervalHours){/* The explicit machine OEM runtime interval is authoritative in this constructor.
    Remove the previous active calendar fields, never the raw OEM evidence. */
   t.schedule.strategy='По наработке';t.schedule.runtimeHours=spec.intervalHours;t.schedule.runtimeUnit='hours';t.schedule.calendarValue=null;t.schedule.calendarUnit=null;t.schedule.calculatedHours=spec.intervalHours;t.schedule.approvedHours=spec.intervalHours;t.schedule.legacyText=`${spec.intervalHours} ч`;t.schedule.source='Izoteh PP-53736';}if(spec.firstChangeHours)t.schedule.firstChangeHours=spec.firstChangeHours;else if(spec.rawInterval==='5000/500 h'){
  // The chosen machine-specific working rule supersedes generic calculated
  // calendar limits from an older profile. Keep the ambiguous source verbatim;
  // validateProtected rejects any change to approved/history-bound records.
  for(const field of ['firstChangeHours','calculatedCalendarMonths','approvedCalendarMonths','calculatedMonths','calculatedDays','approvedDays','calculatedCalendarMonthsMin','calculatedCalendarMonthsMax','approvedCalendarMonthsMin','approvedCalendarMonthsMax','calculatedMachineCycles','approvedMachineCycles','calculatedCycles','approvedCycles'])if(t.schedule[field]!=null)t.schedule[field]=null;
  t.schedule.firstChangeHours=null;t.schedule.conditionBased=false;t.schedule.rule='hours';
 }if(spec.rawInterval)t.schedule.machineOemRawInterval=spec.rawInterval;
 return {point:p,task:t,key};
}
// A previous machine-profile replacement could leave a missing point ID in the
// representative TMC. Repair only if all surviving points belong to the exact
// saved profile configuration and the missing ID occurs nowhere else in the DB.
function repairCandidateLinks(database,{lineId='',areaId='',equipmentIds=null}={}){
 const scope=equipmentIds===null?null:new Set(equipmentIds);
 const points=new Map((database.lubricationPoints||[]).map(p=>[p.id,p])),equipment=new Map((database.equipment||[]).map(e=>[e.id,e])),nodes=new Map((database.nodes||[]).map(n=>[n.id,n]));
 const missing=new Set((database.components||[]).flatMap(c=>(c.candidateCreatedPointIds||[]).filter(id=>!points.has(id)))),references=new Map();
 function visit(value,path=[]){if(typeof value==='string'){if(missing.has(value)){if(!references.has(value))references.set(value,[]);references.get(value).push(path)}}else if(Array.isArray(value))value.forEach((v,i)=>visit(v,[...path,i]));else if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))visit(v,[...path,k]);}
 if(missing.size)visit(database);
 const changes=[];
 for(const [index,c] of (database.components||[]).entries()){
  const ids=c.candidateCreatedPointIds||[],stale=ids.filter(id=>!points.has(id)),live=ids.filter(id=>points.has(id)).map(id=>points.get(id)),e=equipment.get(c.equipmentId);
  if(!stale.length||!live.length||!e||c.candidateState!=='confirmed'||c.engineeringDecision||c.status==='retired'||lineId&&e.lineId!==lineId||areaId&&e.areaId!==areaId||scope&&!scope.has(e.id)||global.LubricaPointAcceleration?.outOfScope?.(database,e))continue;
  const rootIds=new Set(live.map(p=>String(p.machineProfileOriginKey||'').split(':')[2]));if(rootIds.size!==1)continue;
  const root=equipment.get([...rootIds][0]);if(root?.machineProfileId!==PROFILE.id||!Array.isArray(root.pp53736Configuration?.createdPointIds))continue;
  const saved=new Set(root.pp53736Configuration.createdPointIds),prefix=`machine:${PROFILE.id}:${root.id}:`;
  if(live.some(p=>p.origin!=='machine_profile'||p.machineProfileId!==PROFILE.id||!String(p.machineProfileOriginKey||'').startsWith(prefix)||p.equipmentId!==c.equipmentId||p.componentBinding?.sourceComponentId!==c.id||p.installedComponent?.id!==c.id||nodes.get(p.nodeId)?.equipmentId!==p.equipmentId||!saved.has(p.id)))continue;
  if(stale.some(id=>(references.get(id)||[]).some(path=>path[0]!=='components'||path[1]!==index||path[2]!=='candidateCreatedPointIds'||path.length!==4)))continue;
  c.candidateCreatedPointIds=ids.filter(id=>points.has(id));changes.push({componentId:c.id,name:c.name,removed:[...new Set(stale)],retained:c.candidateCreatedPointIds.slice(),rootId:root.id});
 }
 return changes;
}
function historicalRefs(database){const used=new Set();function visit(x){if(typeof x==='string')used.add(x);else if(Array.isArray(x))x.forEach(visit);else if(x&&typeof x==='object')Object.values(x).forEach(visit)}for(const k of ['routes','routeRevisions','checklistRuns','routePlanItems','routeHistory','routePlans','routeMeters'])visit(database[k]);return used;}
function protectedProfile(database){const used=historicalRefs(database),tasks=new Set((database.tasks||[]).filter(t=>t.verified===true||['approved','ready','disabled'].includes(t.approvalStatus)||used.has(t.id)).map(t=>t.id)),points=new Set((database.tasks||[]).filter(t=>tasks.has(t.id)).map(t=>t.lubricationPointId));for(const p of database.lubricationPoints||[])if(used.has(p.id))points.add(p.id);return{tasks,points};}
function removeStale(database,root,desired){
 const prefix=`machine:${PROFILE.id}:${root.id}:`,stale=(database.lubricationPoints||[]).filter(p=>p.machineProfileId===PROFILE.id&&String(p.machineProfileOriginKey||'').startsWith(prefix)&&!desired.has(p.machineProfileOriginKey)),ids=new Set(stale.map(p=>p.id)),locked=protectedProfile(database);
 if(stale.some(p=>locked.points.has(p.id))||(database.components||[]).some(c=>(c.engineeringDecision?.createdPointIds||[]).some(id=>ids.has(id))))throw Error('PP-53736: protected approved/history/engineering point; reconcile manually.');
 database.tasks=(database.tasks||[]).filter(t=>!ids.has(t.lubricationPointId));database.lubricationPoints=(database.lubricationPoints||[]).filter(p=>!ids.has(p.id));database.nodes=(database.nodes||[]).filter(n=>!(n.machineProfileId===PROFILE.id&&String(n.machineProfileOriginKey||'').startsWith(prefix)&&!(database.lubricationPoints||[]).some(p=>p.nodeId===n.id)));
 // Remove only IDs actually removed by this exact transaction, not arbitrary missing IDs.
 for(const c of database.components||[])if((c.candidateCreatedPointIds||[]).some(id=>ids.has(id))){c.candidateCreatedPointIds=c.candidateCreatedPointIds.filter(id=>!ids.has(id));if(!c.candidateCreatedPointIds.length&&c.candidateState==='confirmed'&&!c.engineeringDecision)c.candidateState='review';}
 return stale.length;
}
function validateProtected(before,after){const locked=protectedProfile(before);for(const [key,ids] of [['tasks',locked.tasks],['lubricationPoints',locked.points]]){const next=new Map((after[key]||[]).map(x=>[x.id,x]));for(const row of before[key]||[])if(ids.has(row.id)){const a=JSON.parse(JSON.stringify(row)),b=JSON.parse(JSON.stringify(next.get(row.id)||null));if(a.componentBinding&&b?.componentBinding){delete a.componentBinding.updatedAt;delete b.componentBinding.updatedAt;}if(JSON.stringify(a)!==JSON.stringify(b))throw Error('PP-53736: protected '+key+' '+row.id+'; reconcile manually.');}}}
function replaceWorking(database,work){
 // Keep object identity of existing records for callers holding a root/component.
 for(const key of ['equipment','components','nodes','lubricationPoints','tasks']){const old=new Map((database[key]||[]).map(x=>[x.id,x]));work[key]=(work[key]||[]).map(x=>{const target=old.get(x.id);if(!target)return x;for(const k of Object.keys(target))if(!Object.hasOwn(x,k))delete target[k];Object.assign(target,x);return target;});}
 Object.assign(database,work);
}
function applyConfiguration(database,root,config={}){const work=JSON.parse(JSON.stringify(database)),nextRoot=work.equipment.find(x=>x.id===root?.id);if(!nextRoot)throw Error('PP-53736: root missing');const result=applyConfigurationInternal(work,nextRoot,config);validateProtected(database,work);replaceWorking(database,work);return result;}
function addMissingS37(database,root,ev){let c=ev.s37[0];if(c)return c;const upper=ev.equipment.find(e=>/конвейер\s+роликовый\s+верхний/i.test(e.name||''))||root;c={id:Core.IDs.nextFrom(database.components,'COMP',7),externalCode:'',equipmentId:upper.id,parentEquipmentExternalCode:upper.externalCode||'',name:'Мотор-редуктор S37 DRE80 M4/TF',manufacturer:'SEW EURODRIVE',componentType:'manual_machine_profile',status:'active',sourceFile:'Izoteh PP-53736 manual p.6',origin:'machine_profile',candidateState:'equipment',candidateKind:'equipment_template',candidateEquipmentType:'motor_gearbox',candidateConfidence:1,candidateLabel:'Мотор-редуктор',candidateReason:'Добавлен инженером из OEM-паспорта Izoteh PP-53736: привод наклона верхнего конвейера.',candidateClassifiedAt:new Date().toISOString(),machineProfileId:PROFILE.id};database.components.push(c);return c}
function applyConfigurationInternal(database,root,config={}){
 repairStructure(database,root);if(isManualProfileRoot(root))ensureManualStructure(database,root);let ev=evidence(database,root),desired=new Set(),created=[];const add=(component,spec)=>{const r=upsertPoint(database,root,component,spec);desired.add(r.point.machineProfileOriginKey);created.push(r);return r};
 const gearboxSpec=(c,key,name,extra={})=>add(c,{key,name,group:'Приводы PP-53736',category:'gearbox_oil',activityType:'oil_change',firstChangeHours:PROFILE.intervals.gearboxFirstChangeHours,intervalHours:PROFILE.intervals.gearboxHours,rawInterval:PROFILE.intervals.gearboxRaw,oemRule:'Паспорт машины: замена масла редукторов 5000/500 h; в рабочем плане используется 5000 ч. Значение 500 сохранено как часть исходной OEM-записи без недоказанной трактовки.',...extra});
 for(const [i,c] of ev.kf37.entries())gearboxSpec(c,`cleaner_kf37_${i+1}`,`Редуктор механизма очистки ${i+1}`);
 for(const [i,c] of ev.k37.entries())gearboxSpec(c,`lift_k37_${i+1}`,`Редуктор привода подъёмного механизма`);
 for(const [i,c] of ev.tandler.entries())gearboxSpec(c,`tandler_a1_${i+1}`,`Угловой редуктор Tandler A1 1:1 III`,{machineOemViscosity:'VG46',machineOemOilExecutionConfirmed:true});
 const r77Count=Math.max(0,Math.min(8,Number(config.r77Count)||0));if(r77Count){
  let r77Components=[...ev.r77];
  if(isManualProfileRoot(root)){for(let i=r77Components.length+1;i<=r77Count;i++)r77Components.push(ensureProfileComponent(database,root,root,`r77_${i}`,`Мотор-редуктор R77DRE132S4/TF/ES7C/V · привод №${i}`,'SEW EURODRIVE','motor_gearbox'));ev=evidence(database,root)}
  const representative=ev.rootR77||r77Components[0]||null;for(let i=1;i<=r77Count;i++){const c=isManualProfileRoot(root)?(r77Components[i-1]||representative):representative;if(c)gearboxSpec(c,`r77_${i}`,`Привод сжимающих валков R77 №${i}`,r77Count===8?{machineOemMountingPositionHint:i<=4?'M1':'M3',machineOemMountingPositionSource:'Izoteh assembly drawing 53736 sheet 4/5, items 73–76: 4 × M1 and 4 × M3'}:{})}
 }
 let s37State=config.s37State||'review';if(s37State==='installed'){const c=ev.s37[0]||addMissingS37(database,root,ev);gearboxSpec(c,'s37_tilt','Привод наклона верхнего транспортера S37')}
 if(config.chainsEnabled!==false){const chainComponents=ev.chains.length?ev.chains:[];PROFILE.chainLengthsM.forEach((len,i)=>{const c=isManualProfileRoot(root)?(chainComponents[i]||null):(ev.rootChain||chainComponents[0]||null);if(c)add(c,{key:`chain12b2_${i+1}`,name:`Приводная цепь 12B-2 №${i+1} · L=${String(len).replace('.',',')} м`,group:'Приводные цепи PP-53736',category:'chain',activityType:'lubricant_apply',intervalHours:PROFILE.intervals.chainHours,chainLengthM:len,oemRule:'Сборочный чертёж 53736: восемь цепей 12-B2; паспорт: смазка каждые 200 ч.'})})}
 if(config.jacksEnabled!==false){const positions=['передний левый','передний правый','задний левый','задний правый'];const jackComponents=ev.jacks;positions.forEach((pos,i)=>{const c=isManualProfileRoot(root)?(jackComponents[i]||null):(jackComponents.find(x=>/SHE-5/i.test(x.name||''))||jackComponents[0]||null);if(c)add(c,{key:`lift_screw_${i+1}`,name:`Винт подъёмника · ${pos}`,position:pos,group:'Подъёмный механизм PP-53736',category:'screw',activityType:'lubricant_apply',intervalHours:PROFILE.intervals.screwHours,oemRule:'Паспорт PP-53736: четыре винта подъёмника; смазка винта каждые 800 ч.'})})}
 for(const [i,c] of ev.openGears.entries())add(c,{key:`cleaner_rack_${i+1}`,name:`Зубчатое колесо и рейка · ${ev.byId.get(c.equipmentId)?.name||`механизм очистки ${i+1}`}`,group:'Механизмы очистки PP-53736',category:'open_gear',activityType:'lubricant_apply',intervalHours:PROFILE.intervals.openGearHours,oemRule:'Паспорт PP-53736: зубчатое колесо и зубчатая рейка — смазка каждые 200 ч.'});
 if(config.bearingsEnabled!==false){
  const rollerPlan=rollerBearingPlan(ev);
  for(const x of rollerPlan.plan){const n=String(x.roller).padStart(2,'0'),isLarge=x.kind==='FY 40 TF';add(x.component,{key:`roller_bearing_${x.equipment===ev.lowerEquipment?'lower':'upper'}_${n}_${x.side.toLowerCase()}`,name:`Валок №${n} · опора ${x.side} · ${x.kind}`,position:`Валок №${n} · опора ${x.side}`,group:'Подшипники валков PP-53736',nodeKey:`machine:${PROFILE.id}:${root.id}:node:roller_bearings:${x.equipment.id}`,category:'bearing',activityType:'regrease',intervalHours:PROFILE.intervals.bearingHours,oemRule:`Сборочный чертёж 53736 лист 5/5: ${x.equipment===ev.lowerEquipment?'нижний транспортер — 28 валков':'верхний транспортер — 23 валка'+(isLarge?' (входные валки увеличенного диаметра)':'')}; две физические опоры каждого валка. Паспорт PP-53736: подшипники валков — смазка каждые 200 ч. Доза определяется модулем подшипника.`})}
  for(const [i,c] of ev.otherBearings.entries())add(c,{key:`bearing_other_${c.id}`,name:`${ev.byId.get(c.equipmentId)?.name||'Гофрировщик'} · ${c.name}`,group:'Прочие обслуживаемые подшипники PP-53736',nodeKey:`machine:${PROFILE.id}:${root.id}:node:other_bearings:${c.equipmentId}`,category:'bearing',activityType:'regrease',intervalHours:PROFILE.intervals.bearingHours,oemRule:'Паспорт PP-53736: обслуживаемые подшипниковые узлы — смазка каждые 200 ч. Фактическая доза определяется модулем подшипника.'});
 }
 const removed=removeStale(database,root,desired);root.machineProfileId=PROFILE.id;root.machineProfileVersion=PROFILE.version;root.pp53736Configuration={version:PROFILE.version,r77Count,s37State,chainsEnabled:config.chainsEnabled!==false,jacksEnabled:config.jacksEnabled!==false,bearingsEnabled:config.bearingsEnabled!==false,rollerBearingLayout:{lowerRollers:PROFILE.rollerLayout.lower.rollers,upperRollers:PROFILE.rollerLayout.upper.rollers,upperLargeRollers:PROFILE.rollerLayout.upper.large,physicalBearingPositions:PROFILE.rollerLayout.physicalBearingPositions},createdPointIds:created.map(x=>x.point.id),unresolved:[...(r77Count?[]:['Подтвердить фактическое количество приводов R77 (паспортное описание и сборочная спецификация расходятся).']),...(s37State==='review'?['Подтвердить наличие привода наклона S37 DRE80 M4/TF.']:[])],confirmedAt:new Date().toISOString(),sourceIds:[...PROFILE.sourceIds]};root.maintenanceCandidateState=root.pp53736Configuration.unresolved.length?'review':'confirmed';root.maintenanceReviewedAt=new Date().toISOString();return {created:created.length,removed,config:root.pp53736Configuration,evidence:evidence(database,root)};
}
function counterpart(database,root){return (database.lines||[]).filter(l=>l.id!==root.lineId).map(l=>rootForLine(database,l.id)).find(Boolean)||null}
function applyToAnalog(database,root){const work=JSON.parse(JSON.stringify(database)),from=work.equipment.find(x=>x.id===root?.id),targetLine=(work.lines||[]).find(l=>l.id!==from?.lineId);if(!from||!targetLine)return null;const target=ensureRootForLine(work,targetLine.id);repairStructure(work,target);const cfg=from.pp53736Configuration||{r77Count:0,s37State:'review',chainsEnabled:true,jacksEnabled:true,bearingsEnabled:true};const result=applyConfigurationInternal(work,target,cfg);target.pp53736Configuration={...target.pp53736Configuration,copiedFromRootId:from.id,copiedAt:new Date().toISOString()};validateProtected(database,work);replaceWorking(database,work);return{target:database.equipment.find(e=>e.id===target.id),result};}
function summary(database,root){repairStructure(database,root);const ev=evidence(database,root),cfg=root.pp53736Configuration||{},rp=rollerBearingPlan(ev);return {root,ev,cfg,gearboxes:ev.r77.length+ev.k37.length+ev.kf37.length+ev.s37.length+ev.tandler.length,chains:PROFILE.chainLengthsM.length,jacks:4,bearingRepresentatives:ev.rollerBearingRepresentatives.length,physicalRollerBearings:rp.plan.length,rollerBearingMissing:rp.missing.length,bearings:rp.plan.length+ev.otherBearings.length,sealed:ev.sealed.length}}
function open(rootId){
 const active=db(),snapshot=JSON.stringify(active),database=active?JSON.parse(snapshot):null,root=(database?.equipment||[]).find(e=>e.id===rootId);if(!database||!root)return;tagRoot(root);repairStructure(database,root);const s=summary(database,root),ev=s.ev,cfg=root.pp53736Configuration||{};const dlg=document.getElementById('structureDialog');if(!dlg)return;dlg.classList.add('candidate-finalize-dialog','pp53736-dialog');
 const itemList=(arr,empty='Не найдено')=>arr.length?arr.map(c=>`<li><b>${esc(c.name)}</b><small>${esc(ev.byId.get(c.equipmentId)?.name||root.name)}</small></li>`).join(''):`<li class="muted">${esc(empty)}</li>`;
 dlg.innerHTML=`<form method="dialog" class="structure-form pp53736-constructor"><div class="dialog-head"><div><span class="eyebrow">КОНСТРУКТОР ГOФРИРОВЩИКА-ПОДПРЕССОВЩИКА</span><h2>${esc(root.name)}</h2><p class="dialog-copy">Izoteh PP-53736-YU1 · чертёж 53736 · машинный OEM-профиль смазки</p></div><button type="button" class="icon-btn" data-close>×</button></div>
 <div class="wizard-note"><b>Фактические ТМЦ имеют приоритет.</b><span>Конструктор не создаёт вымышленные подшипники. Документированные физические элементы — 8 цепей 12-B2 и 4 винтовых подъёмника — разворачиваются в отдельные места обслуживания. R77 и S37 требуют инженерного подтверждения.</span></div>
 <div class="pp53736-stats"><div><b>${s.gearboxes}</b><span>приводных агрегатов найдено</span></div><div><b>${s.physicalRollerBearings}</b><span>физических опор валков по чертежу</span></div><div><b>8</b><span>цепей 12-B2 по сборочному чертежу</span></div><div><b>4</b><span>винта подъёмника по паспорту</span></div></div>
 <section class="pp53736-section"><header><span>01</span><div><b>Приводы сжимающих валков R77</b><small>Текст паспорта описывает 6 секционных приводов, сборочная спецификация даёт 8 позиций. Укажите фактически установленное количество.</small></div></header><div class="pp53736-control-row"><label>Количество R77<select name="r77Count"><option value="0">Не подтверждено</option>${[1,2,3,4,5,6,7,8].map(n=>`<option value="${n}" ${Number(cfg.r77Count)===n?'selected':''}>${n}</option>`).join('')}</select></label><div class="pp53736-found"><b>В структуре найден тип:</b><span>${esc(ev.rootR77?.name||'не найден')}</span></div></div></section>
 <section class="pp53736-section"><header><span>02</span><div><b>Привод наклона верхнего транспортера S37</b><small>Паспорт указывает S37 DRE80 M4/TF, но в текущей структуре он отсутствует.</small></div></header><label>Фактическое состояние<select name="s37State"><option value="review" ${(cfg.s37State||'review')==='review'?'selected':''}>Требует уточнения</option><option value="installed" ${cfg.s37State==='installed'?'selected':''}>Установлен — добавить из паспорта</option><option value="not_installed" ${cfg.s37State==='not_installed'?'selected':''}>Не установлен на этой машине</option></select></label></section>
 <section class="pp53736-section"><header><span>03</span><div><b>Документированные группы смазки</b><small>Периодичности берутся из паспорта машины; дозы подшипников и объёмы редукторов — из соответствующих расчётных модулей LUBRICA.</small></div></header><div class="pp53736-checks"><label><input type="checkbox" name="chainsEnabled" ${cfg.chainsEnabled!==false?'checked':''}>8 приводных цепей 12-B2 · 200 ч</label><label><input type="checkbox" name="jacksEnabled" ${cfg.jacksEnabled!==false?'checked':''}>4 винта подъёмника · 800 ч</label><label><input type="checkbox" name="bearingsEnabled" ${cfg.bearingsEnabled!==false?'checked':''}>102 физические подшипниковые позиции валков · 200 ч</label></div></section>
 <section class="pp53736-section"><header><span>04</span><div><b>Найденные агрегаты</b><small>Сборочный чертёж: нижний транспортер — 28 валков / 56 опор; верхний — 23 валка / 46 опор. Строка ТМЦ задаёт тип узла и повторно используется для каждой физической позиции. 6015-2RS1 остаётся закрытым исполнением без автоматического досмазывания.</small></div></header><div class="pp53736-evidence"><div><h4>SEW / Tandler</h4><ul>${itemList([...ev.r77,...ev.k37,...ev.kf37,...ev.tandler])}</ul></div><div><h4>Типы подшипниковых узлов</h4><ul>${itemList(ev.bearings)}</ul><p class="muted">Физические позиции по чертежу: нижний 56 · верхний 46 · всего 102.</p>${ev.sealed.length?`<p class="pp53736-warning">Закрытое исполнение без автоматического досмазывания: ${esc(ev.sealed.map(c=>c.name).join(', '))}</p>`:''}</div></div></section>
 <section class="pp53736-section"><header><span>05</span><div><b>Структура второй линии</b><small>Конструктор умеет восстановить отсутствующий корневой объект 10208190 и перепривязать существующие ветви 10208201 / 10208214 / 10208232 и компоненты, уже импортированные с этим родительским кодом.</small></div></header><div class="pp53736-analog"><span>${counterpart(database,root)?'Корневой аналог уже существует.':'Корневой аналог на другой линии пока не создан.'}</span><button type="button" class="btn secondary" data-analog>Применить конфигурацию к аналогу на другой линии</button></div></section>
 <div class="pp53736-source"><b>OEM-источник:</b><span>Руководство Izoteh PP-53736-YU1, 2014 · стр. 6, 24–27, 44; сборочный чертёж 53736, листы 1–5.</span><button type="button" class="btn ghost" data-sources>Источники</button></div>
 <menu><button type="button" class="btn ghost" data-close>Отмена</button><button type="button" class="btn primary" data-save>Сохранить конфигурацию</button></menu></form>`;
 const form=dlg.querySelector('form');form.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{dlg.classList.remove('candidate-finalize-dialog','pp53736-dialog');dlg.close()});form.querySelector('[data-sources]').onclick=()=>global.LubricaBearingSources?.openRegistry?.({host:dlg,sourceIds:PROFILE.sourceIds,title:'Источники Izoteh PP-53736',intro:'Паспорт и сборочные чертежи конкретного гофрировщика-подпрессовщика.'});const saveChecked=()=>{if(JSON.stringify(db())!==snapshot)throw Error('PP-53736: database changed; reopen constructor.');if(Core.State.applyCheckedDatabase&&!Core.State.isDemo())Core.State.applyCheckedDatabase(database,snapshot,(a,b)=>{try{validateProtected(a,b);return{ok:true,issues:[]}}catch(e){return{ok:false,issues:[e.message]}}});else Core.State.setDatabase(Core.Database.normalize(database));};const fail=e=>global.LubricaApp?.showToast?.(e.message||String(e),'warn');form.querySelector('[data-save]').onclick=()=>{try{const cfg2={r77Count:Number(form.elements.r77Count.value)||0,s37State:form.elements.s37State.value,chainsEnabled:form.elements.chainsEnabled.checked,jacksEnabled:form.elements.jacksEnabled.checked,bearingsEnabled:form.elements.bearingsEnabled.checked};const r=applyConfiguration(database,root,cfg2);saveChecked();global.LubricaApp?.refreshFromCore?.();global.LubricaApp?.renderAll?.();global.LubricaStructure?.render?.();global.LubricaApp?.showToast?.(`PP-53736: создано/обновлено мест обслуживания ${r.created}${r.config.unresolved.length?` · уточнить: ${r.config.unresolved.length}`:''}`,'ok');dlg.classList.remove('candidate-finalize-dialog','pp53736-dialog');dlg.close()}catch(e){fail(e)}};form.querySelector('[data-analog]').onclick=()=>{try{const cfg2={r77Count:Number(form.elements.r77Count.value)||0,s37State:form.elements.s37State.value,chainsEnabled:form.elements.chainsEnabled.checked,jacksEnabled:form.elements.jacksEnabled.checked,bearingsEnabled:form.elements.bearingsEnabled.checked};applyConfiguration(database,root,cfg2);const r=applyToAnalog(database,root);if(!r){global.LubricaApp?.showToast?.('Вторая линия не найдена','warn');return}saveChecked();global.LubricaApp?.refreshFromCore?.();global.LubricaApp?.renderAll?.();global.LubricaStructure?.render?.();global.LubricaApp?.showToast?.(`Аналог создан/обновлён: ${r.target.name} · ${r.result.created} мест обслуживания`,'ok');dlg.classList.remove('candidate-finalize-dialog','pp53736-dialog');dlg.close()}catch(e){fail(e)}};dlg.showModal();
}
API.PROFILE=PROFILE;API.isCorrugator=isCorrugator;API.isManualProfileRoot=isManualProfileRoot;API.prepareManualRoot=prepareManualRoot;API.ensureManualStructure=ensureManualStructure;API.rootForLine=rootForLine;API.ensureRootForLine=ensureRootForLine;API.repairStructure=repairStructure;API.evidence=evidence;API.summary=summary;API.rollerBearingPlan=rollerBearingPlan;API.repairCandidateLinks=repairCandidateLinks;API.applyConfiguration=applyConfiguration;API.applyToAnalog=applyToAnalog;API.open=open;
})(window);
