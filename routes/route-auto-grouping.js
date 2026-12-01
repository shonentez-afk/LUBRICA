"use strict";
/* R3A: area + actual maintenance operation + cadence.
   Equipment family is deliberately NOT part of identity.
   Preview is side-effect free; only approved engineering-ready tasks qualify.
*/
(function(global){
 const MODE='area_service_interval_v1';
 const clean=v=>String(v??'').trim();
 const norm=v=>clean(v).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
 const arr=v=>Array.isArray(v)?v:[];
 const uniq=v=>[...new Set(arr(v).map(String))];
 const labels={bearing:'Подшипники',gearbox_oil:'Редукторы',chain:'Цепи',linear_bearing:'Линейные подшипники',coupling:'Муфты',open_gear:'Открытые зубчатые передачи',guide:'Смазываемые направляющие',joint:'Шарниры',bushing:'Втулки',screw:'Винтовые передачи',ball_screw:'ШВП',rope:'Канаты',oil_system:'Масляные системы',central_point:'Централизованная подача смазки'};
 const bad=(code,message)=>({ok:false,code,message});
 function serviceFor(t,lp){
   const C=global.LubricaStructureContext;
   const raw=norm(lp?.category);
   const cat=global.LubricaCore?.DatabaseSchema?.normalizePointCategory?.(raw)||({motor:'bearing',fan:'bearing',gearbox:'gearbox_oil'}[raw]||raw);
   const categoryLabel=labels[cat]||C?.categoryLabels?.[cat];
   if(!cat||cat==='other'||!categoryLabel)return bad('SERVICE_CATEGORY_UNKNOWN','Не подтверждена категория физической точки');
   const explicit=clean(t?.activityType),fromLabel=C?.activityTypeForLabel?.(t?.operation)||'custom';
   const alias=v=>({relubrication:'regrease'}[v]||v);
   const a=alias(explicit&&explicit!=='custom'?explicit:fromLabel);
   const from=alias(fromLabel);
   const known=C?.activityCatalog?.[a];
   if(!known||a==='custom')return bad('SERVICE_OPERATION_UNKNOWN','Не распознано мероприятие: '+clean(t?.operation));
   if(explicit&&explicit!=='custom'&&from!=='custom'&&from!==a)return bad('SERVICE_OPERATION_CONFLICT','Тип и название мероприятия расходятся');
   const options=C?.activityTypesByCategory?.[cat];
   if(!options?.includes(a))return bad('SERVICE_OPERATION_MISMATCH','Мероприятие не соответствует категории физической точки');
   return{ok:true,category:cat,activityType:a,key:cat+':'+a,label:categoryLabel+' — '+known.label};
 }
 function spec(kind,value){
   const v=Number(value);
   if(!Number.isFinite(v)||v<=0||(!['runtime_hours'].includes(kind)&&!Number.isInteger(v)))return null;
   if(kind==='weeks')return spec('days',v*7);
   if(kind==='years')return spec('months',v*12);
   const units={days:'дн.',months:'мес.',runtime_hours:'ч'};
   if(!units[kind])return null;
   return{ok:true,kind,value:v,key:kind+':'+v,label:kind==='days'&&v%7===0?v/7+' нед.':v+' '+units[kind]};
 }
 function textSpec(value){
   const s=norm(value).replace(/,/g,'.').replace(/\.$/,'');
   if(!s||/без период|по состояни|по событ|по требован|при то/.test(s))return null;
   if(/^(ежедневно|каждый день)$/.test(s))return spec('days',1);
   if(/^(еженедельно|каждую неделю)$/.test(s))return spec('weeks',1);
   if(/^(ежемесячно|каждый месяц)$/.test(s))return spec('months',1);
   if(/^(ежегодно|каждый год)$/.test(s))return spec('years',1);
   const m=s.match(/^(?:(?:каждые|каждый|через|раз в)\s+)?(\d+(?:\.\d+)?)\s*(ч|час|часа|часов|моточас|моточаса|моточасов|мч|дн|день|дня|дней|сут|сутки|суток|нед|неделя|неделю|недели|недель|мес|месяц|месяца|месяцев|год|года|лет)$/);
   if(!m)return null;
   const unit=m[2],kind=/^(ч|час|моточас|мч)/.test(unit)?'runtime_hours':/^(дн|день|сут)/.test(unit)?'days':/^нед/.test(unit)?'weeks':/^мес/.test(unit)?'months':'years';
   return spec(kind,m[1]);
 }
 function simpleScheduleFor(t){
   const s=t?.schedule||{},strategy=norm(s.strategy),raw=clean(s.legacyText||s.interval||t?.interval||t?.legacy?.interval);
   if(/по состояни|по событ|по требован/.test(strategy)||/по состояни|по событ|по требован|при то/.test(norm(raw)))return bad('NON_PERIODIC','Обслуживание по состоянию/событию не является периодическим маршрутом');
   const hrs=s.runtimeHours,cv=s.calendarValue,cu=norm(s.calendarUnit);
   const hasHours=hrs!=null&&clean(hrs)!=='',hasCal=cv!=null&&clean(cv)!==''&&!!cu;
   if(hasHours&&hasCal)return bad('INTERVAL_CONFLICT','Одновременно заданы календарный интервал и моточасы');
   const structured=hasHours?spec('runtime_hours',hrs):hasCal?spec(cu,cv):null;
   if((hasHours||hasCal)&&!structured)return bad('INTERVAL_INVALID','Некорректный структурированный интервал');
   const parsed=raw?textSpec(raw):null;
   if(raw&&!parsed)return bad('INTERVAL_UNSUPPORTED','Уточните периодичность: '+raw);
   if(structured&&parsed&&structured.key!==parsed.key)return bad('INTERVAL_CONFLICT','Структурированный интервал и текст расходятся');
   const v=structured||parsed;
   if(!v)return bad('INTERVAL_MISSING','Не задана утверждённая периодичность');
   if((/по наработке/.test(strategy)&&v.kind!=='runtime_hours')||(/по календарю/.test(strategy)&&v.kind==='runtime_hours'))return bad('INTERVAL_STRATEGY_CONFLICT','Режим планирования не соответствует интервалу');
   return v;
 }
 // R9.6: technical limits are distinct from executable recurring cadence.
 // Never reduce two limits, first service, cycles or a range to the old legacyText.
 function complexCadence(t){
   const s=t?.schedule||{},rule=norm(s.rule),raw=clean(s.legacyText||s.interval||t?.interval||t?.legacy?.interval),source=clean(s.source),errors=[];
   const present=v=>v!=null&&clean(v)!=='',num=v=>{if(typeof v==='boolean'||!present(v))return null;const n=Number(clean(v).replace(',','.'));return Number.isFinite(n)&&n>0?n:null};
   const fields={runtime_hours:['runtimeHours','approvedHours','calculatedHours'],days:['approvedDays','calculatedDays'],months:['approvedCalendarMonths','calculatedCalendarMonths','calculatedMonths'],cycles:['approvedMachineCycles','calculatedMachineCycles','approvedCycles','calculatedCycles']};
   const values=Object.fromEntries(Object.entries(fields).map(([k,ks])=>[k,ks.filter(f=>present(s[f])).map(f=>({field:f,value:num(s[f])}))]));
   if(present(s.calendarValue)&&present(s.calendarUnit)){
    const c=spec(norm(s.calendarUnit),s.calendarValue);if(c&&['days','months'].includes(c.kind))values[c.kind].push({field:'calendarValue',value:c.value});else errors.push('CALENDAR_VALUE_INVALID');
   }
   const dims=Object.keys(values).filter(k=>values[k].some(x=>x.value!==null));
   const first=num(s.firstChangeHours),hasFirst=present(s.firstChangeHours),rangeFields=['calculatedCalendarMonthsMin','calculatedCalendarMonthsMax','approvedCalendarMonthsMin','approvedCalendarMonthsMax'];
   const hasRange=rangeFields.some(k=>present(s[k])),hasCycles=values.cycles.length>0||rule==='cycles';
   const hasDual=rule==='whichever_first'||dims.length>1,nonperiodic=['condition','continuous'].includes(rule)||s.conditionBased===true;
   // An ambiguous text is already blocked by the native simple parser. Include it
   // in the same review register without interpreting slash as "or" or "first".
   const ambiguous=!!raw&&!textSpec(raw)&&/\d\s*[-\u2013\u2014/]\s*\d|\u0438\u043b\u0438|\u0446\u0438\u043a\u043b|\u043f\u0435\u0440\u0432\u0430\u044f|\u043f\u0435\u0440\u0432\u044b\u0439|whichever|\bor\b/i.test(raw);
   if(!hasFirst&&!hasRange&&!hasCycles&&!hasDual&&!nonperiodic&&!ambiguous)return null;
   const limits=[];for(const [kind,rows] of Object.entries(values)){
    if(rows.some(x=>x.value===null))errors.push('LIMIT_INVALID:'+kind);
    const distinct=[...new Set(rows.map(x=>x.value).filter(x=>x!==null))];
    if(distinct.length>1)errors.push('LIMIT_CONFLICT:'+kind);
    if(distinct.length===1){const v=distinct[0];if(kind!=='runtime_hours'&&!Number.isSafeInteger(v)||v>({days:36500,months:1200}[kind]||1e9))errors.push('LIMIT_INVALID:'+kind);else limits.push({kind,value:v});}
   }
   if(hasFirst&&!first)errors.push('FIRST_INVALID');
   if(hasDual&&(rule!=='whichever_first'||limits.length<2))errors.push('COMBINATION_UNCONFIRMED');
   if(hasRange&&hasDual)errors.push('RANGE_COMBINATION_UNCONFIRMED');
   if(nonperiodic&&(hasFirst||hasRange||hasDual||hasCycles))errors.push('NONPERIODIC_CONFLICT');
   let range=null;
   if(hasRange){const mins=[...new Set(['calculatedCalendarMonthsMin','approvedCalendarMonthsMin'].filter(k=>present(s[k])).map(k=>num(s[k])))],maxs=[...new Set(['calculatedCalendarMonthsMax','approvedCalendarMonthsMax'].filter(k=>present(s[k])).map(k=>num(s[k])))];
    if(mins.length!==1||maxs.length!==1||!Number.isSafeInteger(mins[0])||!Number.isSafeInteger(maxs[0])||mins[0]<1||maxs[0]<mins[0]||maxs[0]>1200)errors.push('RANGE_INVALID');else range={kind:'months',min:mins[0],max:maxs[0]};
    if(limits.some(x=>x.kind!=='months'||range&&(x.value<range.min||x.value>range.max)))errors.push('RANGE_CONFLICT');
   }
   if(hasFirst&&(!limits.some(x=>x.kind==='runtime_hours')||first>1e9))errors.push('FIRST_WITHOUT_RUNTIME');
   if(hasCycles&&(!limits.some(x=>x.kind==='cycles')||!hasDual&&rule!=='cycles'))errors.push('CYCLE_UNCONFIRMED');
   if(!limits.length&&!range&&!nonperiodic)errors.push('LIMIT_MISSING');
   const parsed=textSpec(raw);if(parsed&&limits.length&&!limits.some(x=>x.kind===parsed.kind&&x.value===parsed.value)&&!(range&&parsed.kind===range.kind&&parsed.value>=range.min&&parsed.value<=range.max))errors.push('WORKING_INTERVAL_CONFLICT');
   if(ambiguous&&!hasFirst&&!hasRange&&!hasCycles&&!hasDual&&!nonperiodic)errors.push('AMBIGUOUS_TEXT');
   if(nonperiodic&&parsed)errors.push('NONPERIODIC_WORKING_INTERVAL');
   if(ambiguous&&!parsed){
    const clauses=norm(raw).split(/\s+(?:\u0438\u043b\u0438|or)\s+/),parsedClauses=clauses.map(textSpec);
    const exactOr=rule==='whichever_first'&&clauses.length>1&&parsedClauses.every(Boolean)&&parsedClauses.length===limits.length&&new Set(parsedClauses.map(x=>x.kind)).size===limits.length&&parsedClauses.every(x=>limits.some(y=>y.kind===x.kind&&y.value===x.value));
    const rm=norm(raw).match(/^(\d+)\s*[-\u2013\u2014]\s*(\d+)\s*(?:\u043c\u0435\u0441\.?|\u043c\u0435\u0441\u044f\u0446\u0430?|\u043c\u0435\u0441\u044f\u0446\u0435\u0432)$/);
    const exactRange=!!(range&&rm&&Number(rm[1])===range.min&&Number(rm[2])===range.max);
    if(!exactOr&&!exactRange)errors.push('VERIFY_RAW_INTERVAL');
   }
   if(!source)errors.push('SOURCE_MISSING');
   const kind=nonperiodic?'nonperiodic':hasDual?'whichever_first':hasRange?'range':hasFirst?'first_service':hasCycles?'cycles':'ambiguous';
   const key=JSON.stringify([1,kind,rule,limits,first,range,raw,source,clean(s.strategy)]);
   return {kind,key,rule,source,raw,limits,firstHours:first,range,errors:[...new Set(errors)],valid:errors.length===0};
 }
 // Explicit execution opt-in. The group represents the entire technical
 // rule, not the current phase, counter reading, source document or due date.
 function executableSpec(t,c=complexCadence(t)){
   const b=t?.r9ComplexBasis;if(!c?.valid||c.kind==='nonperiodic'||b?.version!==1||b.confirmed!==true||b.executionConfirmed!==true||b.ruleKey!==c.key)return null;
   if(c.range&&(!Number.isSafeInteger(b.selectedMonths)||b.selectedMonths<c.range.min||b.selectedMonths>c.range.max))return null;
   const limits=c.range?[{kind:c.range.kind,value:b.selectedMonths}]:c.limits;
   const key='complex:'+JSON.stringify([c.kind,limits,c.firstHours,c.range?b.selectedMonths:null]);
   const label=(global.LubricaComplexCadence?.description?.(c)||c.raw||c.kind)+(c.range?' ('+b.selectedMonths+' \u043c\u0435\u0441.)':'');
   return{ok:true,kind:'complex',value:1,key,label,complex:c};
 }
 function scheduleFor(t){
   const complex=complexCadence(t),simple=simpleScheduleFor(t),executable=executableSpec(t,complex);
   if(executable)return executable;
   // Preserve the established diagnostic contract for already rejected input.
   // Valid richer schedules still get a distinct monitor-only rejection.
   if(complex&&!simple.ok&&(!complex.valid||simple.code==='NON_PERIODIC'))return {...simple,complex};
   if(complex)return {...bad('INTERVAL_COMPLEX','\u0421\u043b\u043e\u0436\u043d\u0430\u044f \u043f\u0435\u0440\u0438\u043e\u0434\u0438\u0447\u043d\u043e\u0441\u0442\u044c: \u043e\u0442\u043a\u0440\u043e\u0439\u0442\u0435 \u043a\u043e\u043d\u0442\u0440\u043e\u043b\u044c \u0441\u043b\u043e\u0436\u043d\u044b\u0445 \u0441\u0440\u043e\u043a\u043e\u0432. \u041d\u0435 \u0441\u0432\u043e\u0434\u0438\u0442\u044c \u043a \u043e\u0434\u043d\u043e\u043c\u0443 \u0438\u043d\u0442\u0435\u0440\u0432\u0430\u043b\u0443.'),complex};
   return simple;
 }
 function routeKey(r){
   return r?.groupingMode===MODE?JSON.stringify([String(r.lineId||''),String(r.areaId||''),String(r.serviceKey||''),String(r.scheduleKey||'')]):'';
 }
 function describe(c){
   if(!c?.lp?.id||!c.eq?.id||!c.node?.id||!c.line?.id||!c.area?.id||String(c.area.lineId||'')!==String(c.lineId)||String(c.node.equipmentId||'')!==String(c.eq.id))return bad('PHYSICAL_SCOPE_MISSING','Не подтверждены физическая точка, линия или участок');
   const excluded=x=>[x?.status,x?.serviceMode,x?.serviceability,x?.candidateState].some(v=>['disabled','excluded','archived','not_applicable','no_lube','non_lubricated','non_serviceable','sealed','dry'].includes(norm(v)));
   if(excluded(c.lp)||excluded(c.eq)||excluded(c.node)||c.task?.obsoleteByBearingPolicy)return bad('NOT_SERVICEABLE','Точка или мероприятие исключены из обслуживания');
   const service=serviceFor(c.task,c.lp);if(!service.ok)return service;
   const schedule=scheduleFor(c.task);if(!schedule.ok)return schedule;
   const group={groupingMode:MODE,lineId:c.lineId,areaId:c.areaId,serviceKey:service.key,serviceLabel:service.label,scheduleKey:schedule.key,interval:schedule.label};
   return{ok:true,...group,key:routeKey(group),name:[c.line.name,c.area.name,service.label,schedule.label].filter(Boolean).join(' — ')};
 }
 function matches(r,c){if(r?.groupingMode!==MODE)return true;const info=describe(c);return info.ok&&routeKey(r)===info.key}
 // R7: shared task ownership and protection.
 const workingRoutes=d=>arr(d?.routes).filter(r=>r.status!=='archived');
 const openPlan=x=>!['completed','partial','cancelled'].includes(x?.status);
 const runningTask=(d,id)=>arr(d?.checklistRuns).some(x=>x.status==='in_progress'&&arr(x.routeTaskIds).map(String).includes(String(id)));
 const taskReserved=(d,id)=>arr(d?.routePlanItems).some(x=>openPlan(x)&&arr(x.taskIds).map(String).includes(String(id)))||runningTask(d,id);
 const routeLocked=(d,r)=>!!r&&(arr(d?.routePlanItems).some(x=>String(x.routeId)===String(r.id)&&openPlan(x))||arr(d?.checklistRuns).some(x=>String(x.routeId)===String(r.id)&&x.status==='in_progress'));
 function ownership(d){
  const routes=workingRoutes(d),owners=new Map(),byGroup=new Map(),excluded=new Set(),reserved=new Set(),locked=new Set();
  for(const r of routes){for(const id of uniq(r.taskIds)){if(!owners.has(id))owners.set(id,[]);owners.get(id).push(r)}for(const id of uniq(r.excludedTaskIds))excluded.add(id);if(routeLocked(d,r))locked.add(String(r.id));const k=routeKey(r);if(k){if(!byGroup.has(k))byGroup.set(k,[]);byGroup.get(k).push(r)}}
  for(const x of arr(d?.routePlanItems).filter(openPlan))for(const id of arr(x.taskIds))reserved.add(String(id));
  for(const x of arr(d?.checklistRuns).filter(x=>x.status==='in_progress'))for(const id of arr(x.routeTaskIds))reserved.add(String(id));
  return {routes,owners,byGroup,excluded,reserved,locked};
 }
 // Regrouping must not silently turn shutdown-only access into normal access.
 function pprTransferRequired(d,source,target,task){
  const W=global.LubricaRouteWorkload;
  return !!(source&&task&&complexCadence(task)&&W?.requiresPpr(source.id,d)&&task.routePolicy?.access!=='ppr'&&(!target||!W.requiresPpr(target.id,d)));
 }
 function preview(d,o={},engine=global.LubricaRouteEngine){
  const R=global.LubricaRouteAutomation;
  if(!R)return{ok:false,code:'AUTOMATION_REQUIRED',reason:'Модуль автоматизации маршрутов недоступен',groups:[],issues:[],token:''};
  return R.reconcile(d,o,engine);
 }
 global.LubricaRouteAutoGrouping=Object.freeze({MODE,serviceFor,scheduleFor,complexCadence,executableSpec,simpleScheduleFor,parseText:textSpec,describe,routeKey,matches,preview,workingRoutes,openPlan,runningTask,taskReserved,routeLocked,ownership,pprTransferRequired});
})(window);
