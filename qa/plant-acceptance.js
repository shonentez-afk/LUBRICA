(function(global){
'use strict';
// R9 integration acceptance: select existing operations, explicitly review evidence,
// use native SafeBulk/QA and the native route grouping gate. No inferred points,
// changes to historical routes, material substitutions, or automatic approvals.
const arr=x=>Array.isArray(x)?x:[],text=x=>String(x??'').trim(),norm=x=>text(x).toLowerCase(),clone=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),byId=a=>new Map(arr(a).map(x=>[text(x.id),x]));
const number=x=>{if(!text(x))return null;const v=Number(text(x).replace(',','.'));return Number.isFinite(v)&&v>0?v:null;};
const units=new Set(['\u0433','\u043a\u0433','\u043c\u043b','\u043b','\u0441\u043c\u00b3','\u043a\u0430\u0447\u043a\u043e\u0432']);
const states={prepared:'\u041c\u043e\u0436\u043d\u043e \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044c',blocked:'\u0422\u0440\u0435\u0431\u0443\u044e\u0442\u0441\u044f \u0434\u0430\u043d\u043d\u044b\u0435',approved:'\u0423\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e',disabled:'\u041e\u0442\u043a\u043b\u044e\u0447\u0435\u043d\u043e',outside:'\u0412\u043d\u0435 \u043e\u0445\u0432\u0430\u0442\u0430'};
const reasons={
 HISTORY:'\u0417\u0430\u0449\u0438\u0449\u0435\u043d\u043e \u0438\u0441\u0442\u043e\u0440\u0438\u0435\u0439 \u0438\u043b\u0438 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u043e\u043c',
 STRUCTURE:'\u041f\u0440\u043e\u0432\u0435\u0440\u044c\u0442\u0435 \u0444\u0438\u0437\u0438\u0447\u0435\u0441\u043a\u043e\u0435 \u043c\u0435\u0441\u0442\u043e \u0438 \u043f\u0440\u0438\u0432\u044f\u0437\u043a\u0443',
 CONFLICT:'\u041f\u0440\u043e\u0442\u0438\u0432\u043e\u0440\u0435\u0447\u0438\u0435 \u0438\u0441\u0445\u043e\u0434\u043d\u044b\u0445 \u0434\u0430\u043d\u043d\u044b\u0445',
 MATERIAL:'\u041d\u0435\u0442 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u044e\u0449\u0435\u0433\u043e \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u043e\u0433\u043e \u043c\u0430\u0442\u0435\u0440\u0438\u0430\u043b\u0430',
 TOOL:'\u041f\u0440\u043e\u0432\u0435\u0440\u044c\u0442\u0435 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442 \u0438 \u043a\u0430\u043b\u0438\u0431\u0440\u043e\u0432\u043a\u0443',
 QUANTITY:'\u041d\u0435\u0442 \u043f\u043e\u043b\u043e\u0436\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0439 \u043d\u043e\u0440\u043c\u044b \u0438\u043b\u0438 \u0435\u0434\u0438\u043d\u0438\u0446\u044b',
 QUANTITY_SOURCE:'\u041d\u0435\u0442 \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a\u0430 \u043d\u043e\u0440\u043c\u044b',
 QUANTITY_CONFLICT:'\u0420\u0430\u0441\u0447\u0451\u0442 \u0438 \u0440\u0430\u0431\u043e\u0447\u0430\u044f \u043d\u043e\u0440\u043c\u0430 \u0440\u0430\u0441\u0445\u043e\u0434\u044f\u0442\u0441\u044f',
 INTERVAL:'\u041d\u0435\u0442 \u043e\u0434\u043d\u043e\u0437\u043d\u0430\u0447\u043d\u043e\u0439 \u043f\u0435\u0440\u0438\u043e\u0434\u0438\u0447\u043d\u043e\u0441\u0442\u0438',
 INTERVAL_SOURCE:'\u041d\u0435\u0442 \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a\u0430 \u043f\u0435\u0440\u0438\u043e\u0434\u0438\u0447\u043d\u043e\u0441\u0442\u0438',
 INTERVAL_COMPLEX:'\u0421\u043b\u043e\u0436\u043d\u0430\u044f \u043f\u0435\u0440\u0438\u043e\u0434\u0438\u0447\u043d\u043e\u0441\u0442\u044c: \u043e\u0442\u0434\u0435\u043b\u044c\u043d\u043e\u0435 \u0440\u0435\u0448\u0435\u043d\u0438\u0435 \u0432 \u0448\u0442\u0430\u0442\u043d\u043e\u043c \u043c\u0430\u0441\u0442\u0435\u0440\u0435',
 INTERVAL_CONFLICT:'\u0420\u0430\u0441\u0447\u0451\u0442 \u0438 \u0440\u0430\u0431\u043e\u0447\u0438\u0439 \u0438\u043d\u0442\u0435\u0440\u0432\u0430\u043b \u0440\u0430\u0441\u0445\u043e\u0434\u044f\u0442\u0441\u044f',
 ACTIVITY:'\u041e\u043f\u0435\u0440\u0430\u0446\u0438\u044f \u043d\u0435 \u0441\u043e\u043e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u0438',
 OEM:'\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044f \u0441\u043f\u0435\u0446\u0438\u0430\u043b\u044c\u043d\u0430\u044f \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 OEM',
 DUPLICATE:'\u041f\u043e\u0432\u0442\u043e\u0440 \u043e\u043f\u0435\u0440\u0430\u0446\u0438\u0438 \u043d\u0430 \u0442\u043e\u0447\u043a\u0435',
 STATE:'\u041d\u0435\u0434\u043e\u043f\u0443\u0441\u0442\u0438\u043c\u044b\u0439 \u0441\u0442\u0430\u0442\u0443\u0441'
};
const STALE='\u0411\u0430\u0437\u0430 \u0438\u043b\u0438 \u043f\u0440\u0435\u0434\u043f\u0440\u043e\u0441\u043c\u043e\u0442\u0440 \u0438\u0437\u043c\u0435\u043d\u0438\u043b\u0438\u0441\u044c. \u041f\u043e\u0432\u0442\u043e\u0440\u0438\u0442\u0435 \u0430\u043d\u0430\u043b\u0438\u0437.';
const plans=new WeakMap();let undoRecord=null;
const deps=()=>({A:global.LubricaRouteAutoGrouping,E:global.LubricaRouteEngine,C:global.LubricaStructureContext,Q:global.LubricaProgramQA,P:global.LubricaPlantCompletion,Safe:global.LubricaCore?.DatabaseSafety,S:global.LubricaCore?.State,B:global.LubricaSafeBulk});
function history(d){const used=new Set();function visit(x){if(typeof x==='string')used.add(x);else if(Array.isArray(x))x.forEach(visit);else if(x&&typeof x==='object')Object.values(x).forEach(visit)}for(const k of ['routes','routeRevisions','checklistRuns','routePlanItems','routeHistory','routePlans','routeMeters'])visit(d[k]);return used;}
function scheduleOptions(t){const {A}=deps(),s=t.schedule||{},values=[];
 const cadence=A.complexCadence?.(t),executable=cadence&&A.executableSpec(t,cadence);if(executable)return{value:executable,complex:true,working:executable.label,limits:cadence.limits.map(x=>x.value+' '+x.kind),rule:cadence.rule};if(cadence)return{error:'INTERVAL_COMPLEX',complex:true,working:text(s.legacyText),limits:cadence.limits.map(x=>x.value+' '+({runtime_hours:'\u0447',days:'\u0434\u043d.',months:'\u043c\u0435\u0441.',cycles:'\u0446\u0438\u043a\u043b\u043e\u0432'}[x.kind]||x.kind)),rule:cadence.rule};
 for(const [kind,ks,label] of [['runtime_hours',['calculatedHours','approvedHours'],' \u0447'],['days',['calculatedDays','approvedDays'],' \u0434\u043d.'],['months',['calculatedCalendarMonths','approvedCalendarMonths'],' \u043c\u0435\u0441.']])for(const k of ks)if(number(s[k]))values.push(A.parseText(number(s[k])+label));
 const good=values.filter(Boolean),keys=new Set(good.map(x=>x.key)),complex=['whichever_first','cycles','condition','continuous'].includes(norm(s.rule))||s.conditionBased===true||number(s.calculatedMachineCycles)||number(s.approvedMachineCycles)||number(s.calculatedCalendarMonthsMin)||number(s.calculatedCalendarMonthsMax)||number(s.firstChangeHours)||new Set(good.map(x=>x.kind)).size>1||values.length!==good.length;
 const work=A.scheduleFor(t),hasWork=!!text(s.legacyText||s.interval||t.interval||t.legacy?.interval)||number(s.runtimeHours)||number(s.calendarValue);
 if(complex)return{error:'INTERVAL_COMPLEX',complex:true,working:work.ok?work.label:text(s.legacyText),limits:good.map(x=>x.label),rule:s.rule||''};
 if(keys.size>1||hasWork&&!work.ok||work.ok&&keys.size&&!keys.has(work.key))return{error:'INTERVAL_CONFLICT',working:text(s.legacyText),limits:good.map(x=>x.label)};
 const value=work.ok?work:good[0];return value?{value,working:work.ok?work.label:'',limits:good.map(x=>x.label)}:{error:'INTERVAL',working:text(s.legacyText),limits:[]};
}
function proposedSchedule(t,spec){const s={...(t.schedule||{})};if(!spec||spec.kind==='complex')return s;const h=spec.kind==='runtime_hours';s.legacyText=spec.label;s.strategy=h?'\u041f\u043e \u043d\u0430\u0440\u0430\u0431\u043e\u0442\u043a\u0435':'\u041f\u043e \u043a\u0430\u043b\u0435\u043d\u0434\u0430\u0440\u044e';s.runtimeHours=h?spec.value:null;s.runtimeUnit=h?'hours':null;s.calendarValue=h?null:spec.value;s.calendarUnit=h?null:spec.kind;
 const field=h?'approvedHours':spec.kind==='days'?'approvedDays':'approvedCalendarMonths';s[field]=spec.value;return s;}
const materialKind=m=>{const k=norm(m?.kind);return /grease|\u0441\u043c\u0430\u0437\u043a/.test(k)?'grease':/oil|\u043c\u0430\u0441\u043b/.test(k)?'oil':'';};
// sharedAudit is used only by the synchronous read-only coordinator. Preview/commit always reanalyse.
function inspect(d,scope={},sharedAudit){
 const {A,E,C,Q,P,Safe}=deps();if(!d||!A||!E||!C||!Q||!P||!Safe)throw Error('R9 acceptance dependencies missing');
 const safety=Safe.inspect(d);if(!safety.ok)return{ok:false,errors:safety.issues};
 const work=clone(d),audit=sharedAudit||P.audit(work);if(!audit.ok)return audit;
 const qa=Q.audit(work),ready=E.readinessIndex(work),isOutside=global.LubricaPointAcceleration.scopeChecker(work),ix=E.contextIndex(work),used=history(work),own=A.ownership(work),materials=byId(work.materials),tools=byId(work.tools),issues=new Map(),conflicts=new Set(audit.rows.filter(x=>x.status==='conflict').flatMap(x=>x.pointIds||[])),outside=new Set(audit.rows.filter(x=>x.status==='out_of_scope').flatMap(x=>x.pointIds||[])),opCount=new Map(),rows=[];
 for(const i of arr(qa.issues)){if(i.category==='routes')continue;const k=i.entityType+':'+i.entityId;if(!issues.has(k))issues.set(k,[]);issues.get(k).push(i);}
 for(const t of arr(work.tasks)){const k=JSON.stringify([t.lubricationPointId,t.activityType]);opCount.set(k,(opCount.get(k)||0)+1);}
 const ignored=new Set(['TASK_QUANTITY_MISSING','CALCULATION_NOT_APPROVED','TASK_INTERVAL_MISSING']);
 const blockedState=x=>['disabled','excluded','retired','archived','not_applicable','no_lube','non_lubricated','non_serviceable','not_serviced','sealed','dry'].includes(norm(x));
 for(const t of arr(work.tasks)){
  const id=text(t.id),c=ix.get(id),p=c?.lp,e=c?.eq,node=c?.node,qs=t.quantity||{},s=t.schedule||{},active=['approved','ready'].includes(norm(t.approvalStatus))||t.verified===true,disabled=norm(t.approvalStatus)==='disabled',need=C.activityCatalog[t.activityType]?.needsMaterial===true;
  if(scope.lineId&&text(c?.lineId)!==text(scope.lineId)||scope.areaId&&text(c?.areaId)!==text(scope.areaId))continue;
  const ss=scheduleOptions(t),ca=number(qs.calculated),ap=number(qs.approved),qty=ap??ca,mid=t.materialMode==='explicit'?text(t.materialId):t.materialMode==='point_target'?text(p?.targetMaterialId):'',mat=materials.get(mid),tool=tools.get(text(t.toolId)),service=A.serviceFor(t,p),errors=[],add=(code,message)=>{if(!errors.some(x=>x.code===code))errors.push({code,message:message||reasons[code]||code});};
  const out=outside.has(text(p?.id))||e&&isOutside(e);
  if(!p||!e||!node||!c?.line||!c?.area||text(node.equipmentId)!==text(e.id)||text(c.area.lineId)!==text(e.lineId)||[p.status,p.serviceMode,p.serviceability,e.status,node.status].some(blockedState))add('STRUCTURE');
  if(conflicts.has(text(p?.id))||t.routeIdentityConflict)add('CONFLICT');
  if(used.has(id))add('HISTORY');
  if(!['review','draft'].includes(norm(t.approvalStatus))&&!active&&!disabled)add('STATE');
  if(!service.ok)add('ACTIVITY',service.message);
  if(opCount.get(JSON.stringify([t.lubricationPointId,t.activityType]))>1)add('DUPLICATE');
  if(t.obsoleteByBearingPolicy||t.pendingBearingPolicy||t.obsoleteByMotorPolicy||p?.bearing?.calculation?.geometryReviewRequired||p?.bearing?.calculation?.relubeProcedureOnly||p?.bearing?.calculation?.fullRenewalApplicable===false&&t.activityType==='grease_full_replacement')add('OEM');
  if(need){
   if(!qty||!units.has(text(qs.unit)))add('QUANTITY');if(!text(qs.source))add('QUANTITY_SOURCE');if(ap&&ca&&ap!==ca)add('QUANTITY_CONFLICT');
   if(!mat||mat.status!=='active'||mat.approved!==true||(['oil_change','oil_topup'].includes(t.activityType)&&materialKind(mat)!=='oil')||(['regrease','grease_full_replacement'].includes(t.activityType)&&materialKind(mat)!=='grease'))add('MATERIAL');
   if(t.toolId&&(!tool||tool.status!=='active'||tool.materialId&&tool.materialId!==mid)||text(qs.unit)==='\u043a\u0430\u0447\u043a\u043e\u0432'&&(!tool||!number(tool.calibrationValue??tool.gramsPerStroke)))add('TOOL');
  }
  if(ss.error)add(ss.error);if(ss.value?.kind==='complex'&&!global.LubricaComplexCadence?.executionBasis?.(t,c,work)?.ok)add('INTERVAL_COMPLEX');if(!text(s.source))add('INTERVAL_SOURCE');
  const related=[...(issues.get('task:'+id)||[]),...(issues.get('point:'+text(p?.id))||[]),...(issues.get('component:'+text(p?.componentBinding?.sourceComponentId))||[])];
  for(const i of related)if(['blocker','error','warn'].includes(i.severity)&&!ignored.has(i.code))add(i.code,i.message);
  const status=disabled?'disabled':out?'outside':active?'approved':errors.length?'blocked':'prepared';
  rows.push({taskId:id,pointId:text(p?.id),equipmentId:text(e?.id),lineId:text(c?.lineId),areaId:text(c?.areaId),lineName:text(c?.line?.name),areaName:text(c?.area?.name),equipmentName:text(e?.name),pointName:text(p?.name),operation:text(t.operation),activityType:text(t.activityType),status,ready:ready?.get(id)?.status==='ready',routeIds:arr(own.owners.get(id)).map(r=>r.id),quantity:need?qty:null,calculatedQuantity:ca,approvedQuantity:ap,unit:text(qs.unit),quantitySource:text(qs.source),interval:ss.value?.label||ss.working||'',intervalLimits:ss.limits,intervalSource:text(s.source),intervalRule:text(s.rule),complex:!!ss.complex,materialId:mid,materialName:text(mat?.name),toolName:text(tool?.name),requiresPhysicalConfirmation:!active&&!disabled,errors:active||disabled||out?[]:errors,legacyWarnings:active&&ss.error?[{code:ss.error,message:reasons[ss.error]}]:[],spec:ss.value||null});
 }
 const summary={total:rows.length,prepared:0,blocked:0,approved:0,disabled:0,outside:0,legacyScheduleWarnings:0,readyUnassigned:0,byBlocker:{}};
 for(const r of rows){summary[r.status]++;if(r.legacyWarnings.length)summary.legacyScheduleWarnings++;if(r.ready&&!r.routeIds.length)summary.readyUnassigned++;for(const b of r.errors)summary.byBlocker[b.code]=(summary.byBlocker[b.code]||0)+1;}
 return {ok:true,summary,rows,changesDatabase:false};
}
function stable(a,b){if(eq(a,b))return true;if(!a||!b)return false;const x=clone(a),y=clone(b);if(x.componentBinding&&y.componentBinding){delete x.componentBinding.updatedAt;delete y.componentBinding.updatedAt;}return eq(x,y);}
function guard(before,after,expected,selected){const {Safe}=deps(),issues=[];for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
 if(k==='tasks'||k==='meta')continue;
 if(k==='lubricationPoints'){const a=byId(before[k]),b=byId(after[k]);if(a.size!==b.size||[...a].some(([id,p])=>!stable(p,b.get(id))))issues.push('Protected lubricationPoints');}
 else if(!eq(before[k],after[k]))issues.push('Protected '+k);
 }
 const meta=x=>{const m={...(x||{})};delete m.updatedAt;return m;};if(!eq(meta(before.meta),meta(after.meta)))issues.push('Protected meta');
 const a=byId(before.tasks),b=byId(after.tasks),want=byId(expected.tasks);if(a.size!==b.size)issues.push('Task count changed');for(const [id,t] of a){if(!eq(b.get(id),selected.has(id)?want.get(id):t))issues.push('Unexpected task change '+id);}
 const safe=Safe.inspect(after),old=new Set(Safe.inspect(before).warnings||[]);if(!safe.ok)issues.push(...safe.issues);for(const w of safe.warnings||[])if(!old.has(w))issues.push(w);return{ok:!issues.length,issues};
}
function validateReady(d,ids){const {A,E}=deps(),ready=E.readinessIndex(d),ix=E.contextIndex(d),errors=[];for(const id of ids){const c=ix.get(id),r=ready?.get(id),gate=E.routeEligibility(c?.task,d,ready,c),desc=gate.ok?A.describe(c):gate;if(!r||!desc.ok||r.status!=='ready')errors.push(id+': '+(desc.message||r?.next?.reason||'QA'));}return errors;}
function preview(d,ids,proof={},scope={}){
 try{
 const {B}=deps(),selected=new Set(arr(ids).map(text));if(!selected.size||selected.size!==arr(ids).length||selected.size>1000||proof.confirmed!==true||text(proof.reason).length<8||text(proof.sourceReference).length<8)throw Error('\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u043c\u0435\u0440\u043e\u043f\u0440\u0438\u044f\u0442\u0438\u044f \u0438 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u043e\u0441\u043d\u043e\u0432\u0430\u043d\u0438\u0435.');
 const audit=inspect(d,scope);if(!audit.ok)return audit;const rows=new Map(audit.rows.map(x=>[x.taskId,x])),working=clone(d),tasks=byId(working.tasks),changes=[];
 for(const id of selected){const row=rows.get(id),t=tasks.get(id);if(row?.status!=='prepared'||!t)throw Error(id+': '+(row?.errors.map(x=>x.message).join('; ')||'Not eligible'));
  if(row.quantity!==null)t.quantity={...(t.quantity||{}),approved:String(row.quantity)};
  t.schedule=proposedSchedule(t,row.spec);t.calculationApproved=true;
  t.r9Acceptance={version:1,reason:text(proof.reason),sourceReference:text(proof.sourceReference),physicalConfirmed:true,confirmedAt:new Date().toISOString(),pointId:row.pointId,quantity:row.quantity,unit:row.unit,quantitySource:row.quantitySource,interval:row.spec.key,intervalSource:row.intervalSource,materialId:row.materialId};
  changes.push({taskId:id,pointName:row.pointName,equipmentName:row.equipmentName,operation:row.operation,quantity:row.quantity,unit:row.unit,interval:row.spec.label,materialName:row.materialName,quantitySource:row.quantitySource,intervalSource:row.intervalSource});
 }
 // Use the existing grouped engineering gate rather than a second approval implementation.
 const bulk=B.apply(working,[...selected],{approve:true}),out=bulk.database,errors=validateReady(out,selected);if(errors.length)throw Error(errors.join('; '));
 const check=guard(d,out,out,selected);if(!check.ok)throw Error(check.issues.join('; '));
 // The exact native normalization used by State must not silently replace any accepted norm.
 const normalized=global.LubricaCore.Database.normalize(clone(out));global.LubricaComponentBinding?.reconcileDatabase?.(normalized);const normGate=guard(d,normalized,out,selected);if(!normGate.ok)throw Error(normGate.issues.join('; '));
 const report={ok:true,summary:{approved:selected.size},changes,requiresConfirmation:true,changesRoutes:false};plans.set(report,{snapshot:JSON.stringify(d),working:out,selected});return report;
 }catch(e){return{ok:false,errors:[text(e.message||e)]};}
}
function apply(d,report){const p=plans.get(report);if(!p||p.snapshot!==JSON.stringify(d))throw Error(STALE);const next=clone(p.working),g=guard(d,next,p.working,p.selected);if(!g.ok)throw Error(g.issues.join('; '));return{database:next,summary:{approved:p.selected.size}};}
function commit(report){const {S}=deps(),p=plans.get(report),d=S.getDatabase();apply(d,report);S.applyCheckedDatabase(p.working,p.snapshot,(a,b)=>guard(a,b,p.working,p.selected));undoRecord={before:p.snapshot,after:JSON.stringify(S.getDatabase()),selected:p.selected};plans.delete(report);return{changed:true,approved:p.selected.size};}
function canUndo(){return !!undoRecord&&JSON.stringify(deps().S.getDatabase())===undoRecord.after;}
function undo(){if(!canUndo())throw Error(STALE);const {S}=deps(),p=undoRecord,original=JSON.parse(p.before);S.applyCheckedDatabase(original,p.after,(a,b)=>guard(a,b,original,p.selected));undoRecord=null;return true;}
global.LubricaPlantAcceptance=Object.freeze({inspect,preview,apply,commit,canUndo,undo,scheduleOptions,states,reasons});
global.LubricaSystem?.registerModule?.('R9 acceptance','ok','Explicit native QA approval');
})(window);
