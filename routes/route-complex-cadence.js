(function(global){
'use strict';
// R9.6. A technical deadline register, not a second work scheduler. It deliberately
// does not create plan items or mark an operation as approved. Date arithmetic,
// physical meter identity, PPR and ownership all reuse the native route modules.
const arr=x=>Array.isArray(x)?x:[],text=x=>String(x??'').trim(),clone=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),byId=x=>new Map(arr(x).map(v=>[text(v.id),v]));
const fail=(code,message)=>({ok:false,code,message,errors:[message]});
const units={runtime_hours:'\u0447',days:'\u0434\u043d.',months:'\u043c\u0435\u0441.',cycles:'\u0446\u0438\u043a\u043b\u043e\u0432'};
const states={requires_basis:'\u041d\u0435\u0442 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u043e\u0433\u043e \u043e\u0442\u0441\u0447\u0451\u0442\u0430',stale:'\u0423\u0442\u043e\u0447\u043d\u0438\u0442\u044c \u043e\u0442\u0441\u0447\u0451\u0442',blocked:'\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044f \u0441\u0432\u0435\u0440\u043a\u0430 \u0440\u0435\u0433\u043b\u0430\u043c\u0435\u043d\u0442\u0430',due:'\u0421\u0440\u043e\u043a \u043d\u0430\u0441\u0442\u0443\u043f\u0438\u043b',watch:'\u041a\u043e\u043d\u0442\u0440\u043e\u043b\u044c \u0441\u0440\u043e\u043a\u0430',waiting_meter:'\u041d\u0443\u0436\u043d\u043e \u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0438\u0435',nonperiodic:'\u0411\u0435\u0437 \u0444\u0438\u043a\u0441\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u043e\u0433\u043e \u0441\u0440\u043e\u043a\u0430',outside:'\u0412\u043d\u0435 \u043e\u0445\u0432\u0430\u0442\u0430',disabled:'\u041e\u0442\u043a\u043b\u044e\u0447\u0435\u043d\u043e'};
const deps=()=>({A:global.LubricaRouteAutoGrouping,D:global.LubricaRouteDue,E:global.LubricaRouteEngine,P:global.LubricaRoutePlanning,W:global.LubricaRouteWorkload,S:global.LubricaCore?.State,Safe:global.LubricaCore?.DatabaseSafety});
const number=v=>{if(typeof v==='boolean'||text(v)==='')return null;const n=Number(text(v).replace(',','.'));return Number.isFinite(n)&&n>=0?n:null;};
const approved=t=>['approved','ready'].includes(text(t?.approvalStatus))||t?.verified===true;
const blocked=x=>['disabled','excluded','retired','archived','not_applicable','no_lube','non_lubricated','non_serviceable','not_serviced','sealed','dry'].includes(text(x).toLowerCase());
const minDate=xs=>xs.filter(Boolean).sort()[0]||'';
const identity=(t,c,s)=>JSON.stringify([text(t?.id),text(t?.lubricationPointId),text(t?.activityType),text(c?.eq?.id),text(c?.node?.id),text(c?.lineId),text(c?.areaId),s.key]);
function structural(c){return !!(c?.lp?.id&&c?.eq?.id&&c?.node?.id&&c?.line?.id&&c?.area?.id&&text(c.node.equipmentId)===text(c.eq.id)&&text(c.area.lineId)===text(c.lineId))&&![c.lp.status,c.lp.serviceMode,c.lp.serviceability,c.eq.status,c.node.status].some(blocked);}
function description(s){const parts=s.limits.map(x=>x.value+' '+units[x.kind]);if(s.range)parts.push(s.range.min+'-'+s.range.max+' '+units[s.range.kind]);let result=parts.join(s.kind==='whichever_first'?' / ':'; ');if(s.kind==='whichever_first')result+=' ('+'\u043f\u043e \u043f\u0435\u0440\u0432\u043e\u043c\u0443 \u043d\u0430\u0441\u0442\u0443\u043f\u043b\u0435\u043d\u0438\u044e'+')';if(s.firstHours)result+=(result?'; ':'')+'\u043f\u0435\u0440\u0432\u043e\u0435: '+s.firstHours+' '+units.runtime_hours;return result||s.raw||s.kind;}
function readObservation(b,k,d,c,asOf){const {D}=deps(),entry=b[k];if(!entry||!text(entry.counterId)||!text(entry.sourceReference))return fail('OBSERVATION_MISSING','\u041d\u0435\u0442 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u043e\u0433\u043e \u0441\u0447\u0451\u0442\u0447\u0438\u043a\u0430 '+units[k]);
 let reading=number(entry.reading),date=D.day(entry.date),counter=entry.counterId;
 if(k==='runtime_hours'&&entry.meterKey){let parts;try{parts=JSON.parse(entry.meterKey)}catch{};const m=D.meterRecord(d,entry.meterKey);if(!Array.isArray(parts)||parts.length!==2||parts[0]!==text(c.eq.id)||parts[1]!==counter||entry.meterKey!==D.meterKey(parts[0],parts[1])||!m)return fail('METER_IDENTITY','\u041d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d \u0444\u0438\u0437\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0441\u0447\u0451\u0442\u0447\u0438\u043a');reading=number(m.readingHours);date=D.day(m.readingDate);if(reading<number(entry.reading)||date<entry.date)return fail('METER_ROLLBACK','\u0421\u0431\u0440\u043e\u0441 \u0441\u0447\u0451\u0442\u0447\u0438\u043a\u0430: \u043f\u043e\u0432\u0442\u043e\u0440\u0438\u0442\u0435 \u0441\u0432\u0435\u0440\u043a\u0443');}
 const base=number(entry.anchorReading),rate=number(entry.maxPerDay);if(base==null||reading==null||reading<base||!date||date<b.anchorDate||date>asOf||k==='cycles'&&(!Number.isSafeInteger(base)||!Number.isSafeInteger(reading)))return fail('OBSERVATION_INVALID','\u041d\u0435\u043a\u043e\u0440\u0440\u0435\u043a\u0442\u043d\u044b\u0435 \u0434\u0430\u0442\u044b \u0438\u043b\u0438 \u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0438\u044f '+units[k]);
 if(text(entry.maxPerDay)&&(rate==null||rate<=0||k==='runtime_hours'&&rate>24||k==='cycles'&&!Number.isSafeInteger(rate)||entry.maxConfirmed!==true||!text(entry.maxSourceReference)))return fail('RATE_INVALID','\u041d\u0435 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d \u043c\u0430\u043a\u0441\u0438\u043c\u0443\u043c \u0432 \u0441\u0443\u0442\u043a\u0438');
 return{ok:true,base,reading,date,counterId:counter,meterKey:entry.meterKey||'',maxPerDay:rate||null};}
// A later completed operation invalidates the previously confirmed anchor. Do
// not infer a new first/regular phase or copy a counter value from execution.
function latestFact(t,d,asOf,excludeRunId=""){const {D}=deps(),id=text(t.id),facts=[];
 for(const r of arr(d.checklistRuns)){if(text(r.id)===excludeRunId||!['completed','partial'].includes(r.status))continue;const result=r.executionFact?.tasks?.[id]||r.taskResults?.[id];if(!result?.done||['skipped','not_applicable'].includes(result.resultStatus))continue;
  const date=D.day(r.serviceDate||r.date||String(r.completedAt||'').slice(0,10));if(!date||date>asOf)continue;
  facts.push({id:text(r.id),date,stamp:text(r.executionFact?.actualEndAt||r.closedAt||r.completedAt||r.updatedAt)});
 }
 return facts.sort((a,b)=>b.date.localeCompare(a.date)||b.stamp.localeCompare(a.stamp)||b.id.localeCompare(a.id))[0]||null;
}
function evaluate(t,c,d,s,b=t?.r9ComplexBasis,asOf=deps().D.today(),excludeRunId=""){
 const {D,P}=deps(),fact=latestFact(t,d,asOf,excludeRunId),base={lastKnownFact:fact,status:'requires_basis',calendarDeadline:'',deadline:'',knownLimitDate:'',safePlanningDate:'',actualDueDate:'',counters:[],calendarLimits:[],missing:[],routesExecutable:false};
 if(!s.valid)return{...base,status:'blocked',missing:s.errors};
 if(s.kind==='nonperiodic')return{...base,status:'nonperiodic'};
 if(!b)return base;
 if(b.version!==1||b.confirmed!==true||b.identity!==identity(t,c,s)||text(b.sourceReference).length<8||!D.day(b.anchorDate)||b.anchorDate>asOf||s.firstHours&&!['first','regular'].includes(b.phase)||!s.firstHours&&b.phase!=='regular'||s.range&&(!Number.isSafeInteger(b.selectedMonths)||b.selectedMonths<s.range.min||b.selectedMonths>s.range.max))return{...base,status:'stale',missing:['BASIS_STALE']};
 if(fact&&(b.anchorDate<fact.date||b.anchorDate===fact.date&&b.lastFactId!==fact.id||b.phase==='first'&&b.anchorDate<=fact.date))return{...base,status:'stale',missing:['SERVICE_FACT_RECHECK']};
 const active=s.range?[{kind:'months',value:b.selectedMonths}]:s.limits.map(x=>({...x}));
 if(s.firstHours&&b.phase==='first'){const i=active.find(x=>x.kind==='runtime_hours');if(!i)return{...base,status:'blocked',missing:['FIRST_WITHOUT_RUNTIME']};i.value=Math.min(i.value,s.firstHours);}
 const counters=[],calendarLimits=[],missing=[];let oldReading=false;
 for(const x of active){
  if(['days','months'].includes(x.kind)){const date=P.addInterval(b.anchorDate,x);if(!D.day(date)){missing.push('CALENDAR_LIMIT_INVALID');continue;}calendarLimits.push({...x,date});continue;}
  const obs=readObservation(b,x.kind,d,c,asOf);if(!obs.ok){missing.push(obs.code);counters.push({...x,threshold:null,error:obs.message});continue;}
  const threshold=obs.base+x.value;if(!Number.isFinite(threshold)||threshold>Number.MAX_SAFE_INTEGER){missing.push('COUNTER_LIMIT_INVALID');continue;}
  const remaining=Math.max(0,threshold-obs.reading),reached=obs.reading>=threshold;let safeDate='';
  // Daily maximum is a bound, not an average: the reading-day remainder is
  // unknown. Earliest possible threshold day is ceil(remaining/max)-1 days away.
  if(!reached&&obs.maxPerDay){const delta=Math.max(0,Math.ceil(remaining/obs.maxPerDay)-1);if(delta<=36500)safeDate=P.addInterval(obs.date,{kind:'days',value:delta});}
  if(!reached&&obs.date<asOf)oldReading=true;
  counters.push({...x,...obs,threshold,remaining,reached,safeDate,actualDueDate:reached?obs.date:''});
 }
 const calendarDeadline=minDate(calendarLimits.map(x=>x.date)),actualDueDate=minDate([...calendarLimits.filter(x=>x.date<=asOf).map(x=>x.date),...counters.map(x=>x.actualDueDate)]),knownLimitDate=minDate([calendarDeadline,...counters.map(x=>x.actualDueDate)]),safePlanningDate=minDate([calendarDeadline,...counters.map(x=>x.reached?x.actualDueDate:x.safeDate)]);
 const missingProjection=counters.some(x=>x.error||!x.reached&&!x.safeDate),fullyBounded=!missing.length&&!missingProjection;
 // A known calendar deadline is only the latest calendar cap, not proof the
 // counter has not reached its limit earlier. Forecast never counts as fact.
 const deadline=actualDueDate|| (fullyBounded?safePlanningDate:'');
 const status=actualDueDate?'due':missing.length?'stale':oldReading||missingProjection?'waiting_meter':'watch';
 return{...base,status,calendarDeadline,knownLimitDate,safePlanningDate,deadline,actualDueDate,counters,calendarLimits,missing,fullyBounded,forecastOnly:!!deadline&&!actualDueDate&&counters.length>0,phase:b.phase,anchorDate:b.anchorDate,sourceReference:b.sourceReference,oldReading,routesExecutable:!!deps().A.executableSpec?.(t,s)&&!missing.length};
}
// Execution is intentionally based only on an attained counter threshold or
// a calendar limit. A maximum-rate bound remains information, not a fact.
function occurrenceKey(b,ev){return JSON.stringify([b.identity,b.ruleKey,b.anchorDate,b.phase,b.selectedMonths??null,b.lastFactId||'',b.sourceReference,ev.calendarLimits.map(x=>[x.kind,x.value,x.date]),ev.counters.map(x=>[x.kind,x.threshold,x.counterId,x.meterKey,x.base])]);}
function executionBasis(t,c,d,{asOf=deps().D.today(),excludeRunId=''}={}){
 const {A,D}=deps(),s=A.complexCadence(t),b=t?.r9ComplexBasis;
 if(!s||!A.executableSpec(t,s)||!structural(c)||blocked(t.approvalStatus)||global.LubricaPointAcceleration?.outOfScope?.(d,c.eq)||t.routeIdentityConflict||t.obsoleteByBearingPolicy||t.obsoleteByMotorPolicy)return fail('COMPLEX_BASIS_REQUIRED','\u0423\u0442\u043e\u0447\u043d\u0438\u0442\u0435 \u0441\u043b\u043e\u0436\u043d\u044b\u0439 \u0440\u0435\u0433\u043b\u0430\u043c\u0435\u043d\u0442 \u0438 \u043e\u0442\u0441\u0447\u0451\u0442');
 const ev=evaluate(t,c,d,s,b,asOf,excludeRunId);
 if(ev.missing.length||['stale','blocked','requires_basis','nonperiodic'].includes(ev.status))return fail('COMPLEX_BASIS_REQUIRED',ev.missing.join('; ')||ev.status);
 const key=D.signature(t,d),occurrence=occurrenceKey(b,ev);
 if(!key)return fail('COMPLEX_BASIS_REQUIRED','Complex route identity missing');
 // Only one next obligation; without actual counter attainment, the calendar
 // cap may still trigger a job when it arrives. No repeated forecast jobs.
 return{ok:true,key,kind:'complex',interval:1,complexOccurrence:occurrence,complexCounters:ev.counters.map(x=>({kind:x.kind,counterId:x.counterId,meterKey:x.meterKey,threshold:x.threshold,base:x.base,reading:x.reading,date:x.date})),complexCalendarLimits:ev.calendarLimits,phase:ev.phase,calendarDeadline:ev.calendarDeadline,monitorDeadline:ev.deadline||ev.knownLimitDate,actualDueDate:ev.actualDueDate,dueDate:ev.actualDueDate||(!ev.counters.length?ev.calendarDeadline:''),basis:'complex_confirmed',status:ev.status};
}
function startEntry(t,c,d,e,date,{checkDate=true}={}){
 const b=executionBasis(t,c,d);if(!b.ok||e.key!==b.key||e.complexOccurrence!==b.complexOccurrence)return fail('TASK_BASIS_CHANGED','Complex service anchor changed');
 if(checkDate&&(date!==deps().D.today()||!b.actualDueDate||b.actualDueDate>date||b.complexCounters.some(x=>x.date!==date)))return fail('COMPLEX_NOT_DUE','\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u043d\u0430\u0441\u0442\u0443\u043f\u043b\u0435\u043d\u0438\u0435 \u0441\u0440\u043e\u043a\u0430 \u0438 \u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0438\u044f \u0432\u0441\u0435\u0445 \u0441\u0447\u0451\u0442\u0447\u0438\u043a\u043e\u0432 \u043d\u0430 \u0434\u0430\u0442\u0443 \u0432\u044b\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u044f');
 if(!b.dueDate)return fail('COMPLEX_NOT_DUE','Complex threshold not attained');
 return{ok:true,entry:{...e,complexCounters:b.complexCounters,complexCalendarLimits:b.complexCalendarLimits,complexActualDueDate:b.actualDueDate,complexPhase:b.phase}};
}
function factBasis(t,c,d,run,e,result){
 const {D}=deps(),b=executionBasis(t,c,d,{excludeRunId:text(run.id)}),old=t?.r9ComplexBasis;
 if(!b.ok||e.key!==b.key||e.complexOccurrence!==b.complexOccurrence||!D.day(run.date)||!e.complexActualDueDate||e.complexActualDueDate>run.date)return fail('COMPLEX_FACT_STALE','Complex service anchor or trigger changed');
 const next={...clone(old),phase:'regular',anchorDate:run.date,lastFactId:text(run.id),confirmedAt:run.closedAt||run.completedAt||new Date().toISOString(),sourceReference:'\u0424\u0430\u043a\u0442 '+text(run.id)+' / '+run.date};
 for(const frozen of arr(e.complexCounters)){
  const live=b.complexCounters.find(x=>x.kind===frozen.kind&&x.counterId===frozen.counterId&&x.threshold===frozen.threshold&&x.meterKey===frozen.meterKey),v=number(frozen.kind==='runtime_hours'?result.runtimeMeterHours:result.complexCycles);
  if(!live||v==null||v<frozen.reading||frozen.kind==='cycles'&&!Number.isSafeInteger(v)||live.date<=run.date&&v<live.reading||live.date>run.date&&v>live.reading)return fail('COMPLEX_FACT_COUNTER','\u0423\u043a\u0430\u0436\u0438\u0442\u0435 \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0435 \u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0438\u0435 '+units[frozen.kind]);
  next[frozen.kind]={...next[frozen.kind],anchorReading:v,reading:v,date:run.date,sourceReference:next.sourceReference};
 }
 if(new Set(arr(e.complexCounters).map(x=>x.kind)).size!==b.complexCounters.length||arr(e.complexCounters).length!==b.complexCounters.length)return fail('COMPLEX_FACT_STALE','Missing frozen counters');
 return{ok:true,basis:next};
}
// Reserved but not started: update only observations for the same frozen
// obligation. A different phase/source/anchor/counter requires releasing it.
function mayRefreshReserved(d,t,b){
 const {A,E}=deps();if(A.runningTask(d,t.id)||!A.executableSpec(t)||!b?.executionConfirmed)return false;
 const c=E.taskContext(d,t),before=executionBasis(t,c,d),copyTask={...t,r9ComplexBasis:b},after=executionBasis(copyTask,c,d);
 if(!before.ok||!after.ok||before.complexOccurrence!==after.complexOccurrence)return false;
 const jobs=arr(d.routePlanItems).filter(x=>A.openPlan(x)&&arr(x.taskIds).map(String).includes(text(t.id)));
 return jobs.length===1&&jobs[0].status==='planned'&&!jobs[0].runId&&arr(jobs[0].dueEntries).some(x=>text(x.taskId)===text(t.id)&&x.kind==='complex'&&x.complexOccurrence===before.complexOccurrence);
}
function inspect(d,scope={}){
 const {A,D,E,W}=deps();if(!d||!A||!D||!E||!W)return fail('MODULE_MISSING','Complex cadence dependencies missing');
 const asOf=scope.asOf==null?D.today():D.day(scope.asOf);if(!asOf||asOf>D.today())return fail('OBSERVATION_DATE','Invalid observation date');const ix=E.contextIndex(d),owners=A.ownership(d),rows=[];
 for(const t of arr(d.tasks)){const spec=A.complexCadence(t);if(!spec)continue;const c=ix.get(text(t.id));if(scope.lineId&&text(c?.lineId)!==text(scope.lineId)||scope.areaId&&text(c?.areaId)!==text(scope.areaId))continue;
  const rs=arr(owners.owners.get(text(t.id))),outside=c?.eq&&global.LubricaPointAcceleration?.outOfScope?.(d,c.eq),reserved=A.taskReserved(d,t.id),disabled=blocked(t.approvalStatus);let due=evaluate(t,c,d,spec,t.r9ComplexBasis,asOf);
  if(disabled)due={...due,status:'disabled'};else if(outside)due={...due,status:'outside'};else if(!structural(c))due={...due,status:'blocked',missing:[...due.missing,'PHYSICAL_SCOPE_MISSING']};
  const pprRequired=t.routePolicy?.access==='ppr'||rs.some(r=>W.requiresPpr(r.id,d)),nextPpr=pprRequired?W.nextPpr(text(c?.lineId),asOf,d):'',cap=due.deadline||due.knownLimitDate;
  const ppr=pprRequired?{required:true,nextDate:nextPpr,conflict:!nextPpr||!!cap&&nextPpr>cap,requiresWindowReview:true}:null;
  rows.push({taskId:text(t.id),pointId:text(t.lubricationPointId),equipmentId:text(c?.eq?.id),equipmentName:text(c?.eq?.name),pointName:text(c?.lp?.name),operation:text(t.operation),lineId:text(c?.lineId),areaId:text(c?.areaId),lineName:text(c?.line?.name),areaName:text(c?.area?.name),approvalStatus:text(t.approvalStatus),approved:approved(t),spec,description:description(spec),routeIds:rs.map(r=>r.id),reserved,canConfirm:!disabled&&!outside&&structural(c)&&spec.valid&&spec.kind!=='nonperiodic'&&(!reserved||spec.valid&&!!A.executableSpec(t)&&!A.runningTask(d,t.id)&&arr(d.routePlanItems).some(x=>x.status==='planned'&&!x.runId&&arr(x.dueEntries).some(y=>text(y.taskId)===text(t.id)&&y.kind==='complex')))&&!t.routeIdentityConflict&&!t.obsoleteByBearingPolicy&&!t.obsoleteByMotorPolicy,basis:t.r9ComplexBasis?clone(t.r9ComplexBasis):null,ppr,...due});
 }
 rows.sort((a,b)=>Number(b.approved)-Number(a.approved)||Number(b.status==='due')-Number(a.status==='due')||a.equipmentName.localeCompare(b.equipmentName,'ru')||a.taskId.localeCompare(b.taskId));
 const summary={total:rows.length,approved:rows.filter(r=>r.approved).length,byKind:{},byStatus:{},calendarCaps:rows.filter(r=>r.calendarDeadline).length,actualDue:rows.filter(r=>r.status==='due').length,pprConflicts:rows.filter(r=>r.ppr?.conflict).length};for(const r of rows){summary.byKind[r.spec.kind]=(summary.byKind[r.spec.kind]||0)+1;summary.byStatus[r.status]=(summary.byStatus[r.status]||0)+1;}
 return {ok:true,asOf,summary,rows,changesDatabase:false,createsPlanItems:false};
}
const plans=new WeakMap();let undoRecord=null;
function makeBasis(t,c,d,s,input,asOf){const {D}=deps();if(input.confirmed!==true||text(input.sourceReference).length<8)return fail('EVIDENCE_REQUIRED','\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u0444\u0430\u043a\u0442 \u0438 \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a');
 const phase=s.firstHours?text(input.phase):'regular',date=D.day(input.anchorDate),months=number(input.selectedMonths);if(!date||date>asOf||!['first','regular'].includes(phase))return fail('ANCHOR_REQUIRED','\u0423\u043a\u0430\u0436\u0438\u0442\u0435 \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0443\u044e \u0434\u0430\u0442\u0443 \u0438 \u0444\u0430\u0437\u0443 \u043e\u0431\u0441\u043b\u0443\u0436\u0438\u0432\u0430\u043d\u0438\u044f');
 if(s.range&&(!Number.isSafeInteger(months)||months<s.range.min||months>s.range.max))return fail('RANGE_SELECTION','\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0438\u043d\u0442\u0435\u0440\u0432\u0430\u043b \u0432 \u043f\u0440\u0435\u0434\u0435\u043b\u0430\u0445 OEM');
 const fixed=deps().A.simpleScheduleFor(t);if(s.range&&approved(t)&&fixed.ok&&(fixed.kind!==s.range.kind||fixed.value!==months))return fail('APPROVED_RANGE_CONFLICT','\u0412\u044b\u0431\u043e\u0440 \u0440\u0430\u0441\u0445\u043e\u0434\u0438\u0442\u0441\u044f \u0441 \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u044b\u043c \u0438\u043d\u0442\u0435\u0440\u0432\u0430\u043b\u043e\u043c');
 const fact=latestFact(t,d,asOf);if(fact&&(date<fact.date||phase==='first'&&date<=fact.date))return fail('SERVICE_FACT_RECHECK','Дата отсчёта противоречит последнему фактическому выполнению');
 const b={version:1,identity:identity(t,c,s),confirmed:true,...(input.executionConfirmed===true?{executionConfirmed:true,ruleKey:s.key}:{}),phase,anchorDate:date,sourceReference:text(input.sourceReference),...(fact?{lastFactId:fact.id}:{}),...(s.range?{selectedMonths:months}:{})};
 for(const x of s.limits.filter(x=>['runtime_hours','cycles'].includes(x.kind))){const k=x.kind,raw=input[k]||{},meterKey=k==='runtime_hours'?text(raw.meterKey):'',m=meterKey?D.meterRecord(d,meterKey):null;let counter=text(raw.counterId);if(meterKey){try{counter=JSON.parse(meterKey)[1]}catch{counter='';}}
  const entry={counterId:counter,anchorReading:number(raw.anchorReading),reading:number(m?m.readingHours:raw.reading),date:D.day(m?m.readingDate:raw.date),sourceReference:text(raw.sourceReference||input.sourceReference),...(meterKey?{meterKey}:{})};
  if(text(raw.maxPerDay))Object.assign(entry,{maxPerDay:number(raw.maxPerDay),maxConfirmed:raw.maxConfirmed===true,maxSourceReference:text(raw.maxSourceReference)});
  if(text(raw.maxPerDay)&&entry.maxPerDay===null)return fail('RATE_INVALID','Invalid confirmed maximum');
  b[k]=entry;const valid=readObservation(b,k,d,c,asOf);if(!valid.ok)return valid;
  const old=t.r9ComplexBasis?.[k];if(t.r9ComplexBasis?.identity===b.identity&&old&&old.counterId===entry.counterId&&t.r9ComplexBasis.anchorDate===b.anchorDate&&(entry.reading<old.reading||entry.date<old.date))return fail('METER_ROLLBACK','\u041f\u043e\u043a\u0430\u0437\u0430\u043d\u0438\u0435 \u0438\u043b\u0438 \u0434\u0430\u0442\u0430 \u0441\u0442\u0430\u0440\u0448\u0435 \u0441\u043e\u0445\u0440\u0430\u043d\u0451\u043d\u043d\u043e\u0439 \u0441\u0432\u0435\u0440\u043a\u0438');
 }
 return{ok:true,basis:b};
}
function stable(a,b){if(eq(a,b))return true;if(!a||!b)return false;const x=clone(a),y=clone(b);if(x.componentBinding&&y.componentBinding){delete x.componentBinding.updatedAt;delete y.componentBinding.updatedAt;}return eq(x,y);}
function guard(before,after,expected,id){const {Safe}=deps(),issues=[];for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
 if(k==='tasks'||k==='meta')continue;if(k==='lubricationPoints'){const a=byId(before[k]),b=byId(after[k]);if(a.size!==b.size||[...a].some(([key,p])=>!stable(p,b.get(key))))issues.push('Protected '+k);}else if(!eq(before[k],after[k]))issues.push('Protected '+k);
 }
 const meta=x=>{const m={...(x||{})};delete m.updatedAt;return m;};if(!eq(meta(before.meta),meta(after.meta)))issues.push('Protected meta');const a=byId(before.tasks),b=byId(after.tasks),want=byId(expected.tasks);if(a.size!==b.size)issues.push('Task count changed');for(const [key,t] of a){if(!eq(b.get(key),key===id?want.get(key):t))issues.push('Unexpected task change '+key);if(key===id){const old={...t},next={...b.get(key)};delete old.r9ComplexBasis;delete next.r9ComplexBasis;if(!eq(old,next))issues.push('Protected task fields '+key);}}
 const safety=Safe.inspect(after),warnings=new Set(Safe.inspect(before).warnings||[]);if(!safety.ok)issues.push(...safety.issues);for(const w of safety.warnings||[])if(!warnings.has(w))issues.push(w);return{ok:!issues.length,issues};}
function preview(d,id,input={}){try{const {A,D,E,Safe}=deps(),check=Safe.inspect(d);if(!check.ok)return fail('DATABASE_INVALID',check.issues.join('; '));const t=arr(d.tasks).find(t=>text(t.id)===text(id)),c=E.contextIndex(d).get(text(id)),s=t&&A.complexCadence(t);if(!t||!s||!s.valid||s.kind==='nonperiodic'||!structural(c)||blocked(t.approvalStatus)||global.LubricaPointAcceleration?.outOfScope?.(d,c.eq)||A.runningTask(d,id)||t.routeIdentityConflict||t.obsoleteByBearingPolicy||t.obsoleteByMotorPolicy)return fail('BASIS_BLOCKED','\u0421\u043d\u0430\u0447\u0430\u043b\u0430 \u0443\u0442\u043e\u0447\u043d\u0438\u0442\u0435 \u0440\u0435\u0433\u043b\u0430\u043c\u0435\u043d\u0442 \u0438\u043b\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u0435 \u043e\u0442\u043a\u0440\u044b\u0442\u044b\u0435 \u0437\u0430\u0434\u0430\u043d\u0438\u044f');
 const b=makeBasis(t,c,d,s,input,D.today());if(!b.ok)return b;if(A.taskReserved(d,id)&&!mayRefreshReserved(d,t,b.basis))return fail('BASIS_RESERVED','Release the pending job before changing its anchor or counters');const evaluation=evaluate(t,c,d,s,b.basis,D.today());if(['stale','blocked','requires_basis'].includes(evaluation.status))return fail('BASIS_INVALID',evaluation.missing.join('; '));const old=t.r9ComplexBasis,comparable=x=>{const y={...x};delete y.confirmedAt;return y;},same=old&&eq(comparable(old),b.basis);const work=clone(d);if(!same)work.tasks.find(x=>text(x.id)===text(id)).r9ComplexBasis={...b.basis,confirmedAt:new Date().toISOString()};
 const gate=guard(d,work,work,text(id));if(!gate.ok)return fail('DATABASE_GUARD',gate.issues.join('; '));const normalized=global.LubricaCore.Database.normalize(clone(work));global.LubricaComponentBinding?.reconcileDatabase?.(normalized);const norm=guard(d,normalized,work,text(id));if(!norm.ok)return fail('NORMALIZATION_GUARD',norm.issues.join('; '));
 const report={ok:true,taskId:text(id),changed:!same,description:description(s),basis:b.basis,evaluation,executionEnabled:b.basis.executionConfirmed===true,changesRoutes:false,changesApproval:false,createsPlanItems:false};plans.set(report,{snapshot:JSON.stringify(d),working:work,id:text(id)});return report;
 }catch(e){return fail('BASIS_ERROR',text(e.message||e));}}
function apply(d,report){const p=plans.get(report);if(!p||JSON.stringify(d)!==p.snapshot)throw Error('Stale complex deadline preview');const out=clone(p.working),gate=guard(d,out,p.working,p.id);if(!gate.ok)throw Error(gate.issues.join('; '));return{database:out,changed:report.changed};}
function commit(report){const {S}=deps(),p=plans.get(report),d=S.getDatabase();apply(d,report);if(!report.changed)return{changed:false};S.applyCheckedDatabase(p.working,p.snapshot,(a,b)=>guard(a,b,p.working,p.id));undoRecord={before:p.snapshot,after:JSON.stringify(S.getDatabase()),id:p.id};plans.delete(report);return{changed:true};}
function canUndo(){return !!undoRecord&&JSON.stringify(deps().S.getDatabase())===undoRecord.after;}
function undo(){if(!canUndo())throw Error('Stale complex deadline undo');const p=undoRecord,original=JSON.parse(p.before);deps().S.applyCheckedDatabase(original,p.after,(a,b)=>guard(a,b,original,p.id));undoRecord=null;return true;}
function calendar(d,{startDate,endDate}={}){const {D}=deps(),report=inspect(d);if(!report.ok)return report;const start=D.day(startDate),end=D.day(endDate);if(!start||!end||start>end)return fail('RANGE_INVALID','Invalid calendar range');const rows=report.rows.filter(r=>r.approved&&!['disabled','outside'].includes(r.status));return {ok:true,summary:report.summary,obligations:rows.filter(r=>r.actualDueDate&&r.actualDueDate<=end||r.deadline&&r.deadline<=end||r.knownLimitDate&&r.knownLimitDate<=end).map(r=>({taskId:r.taskId,pointName:r.pointName,equipmentName:r.equipmentName,lineName:r.lineName,description:r.description,actualDueDate:r.actualDueDate,calendarDeadline:r.calendarDeadline,safePlanningDate:r.safePlanningDate,deadline:r.deadline,forecastOnly:r.forecastOnly,ppr:r.ppr,status:r.status,countsAsWork:false})),unresolved:rows.filter(r=>['requires_basis','stale','blocked','waiting_meter'].includes(r.status)).map(r=>({taskId:r.taskId,equipmentName:r.equipmentName,pointName:r.pointName,description:r.description,status:r.status,missing:r.missing})),createsPlanItems:false};}
global.LubricaComplexCadence=Object.freeze({inspect,preview,apply,commit,canUndo,undo,calendar,description,states,units,executionBasis,startEntry,factBasis});
global.LubricaSystem?.registerModule?.('R9 complex cadence','ok','Technical deadline register; no fictitious work items');
})(window);
