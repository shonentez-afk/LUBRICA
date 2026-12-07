(function(W){
'use strict';
// R9.2: equipment-first, evidence-based expansion. Existing points, tasks and
// imported identity fields are never replaced. Native finalizer creates work.
const arr=v=>Array.isArray(v)?v:[],txt=v=>String(v??'').trim(),norm=v=>txt(v).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' '),copy=v=>JSON.parse(JSON.stringify(v)),by=(a,id)=>arr(a).find(x=>x.id===id),plans=new WeakMap();
// Preserve array order and exact JSON values, not insertion order of object keys.
function same(a,b){if(a===b)return true;if(!a||!b||typeof a!==typeof b||typeof a!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>same(v,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));}
const Core=()=>W.LubricaCore, family=e=>W.LubricaPointAcceleration.family(e);
const canonical=v=>norm(v).replace(/\s+линия\s*№?\s*\d+\s*$/i,'').trim();
const cleanMark=v=>canonical(v).replace(/^(узел\s+подшипниковый|подшипник|цепь\s+роликовая|цепь)\s+/,'').replace(/\s+/g,'').replace(/(\d{2})в(?=[-]?[123])/g,'$1b');
const excluded=(d,e)=>!e||e.status==='retired'||W.LubricaPointAcceleration.outOfScope(d,e);
const identity=e=>W.LubricaClassifier.conveyorIdentity(e.name,e.equipmentType,e)||{};
function category(c){
 const n=norm(c.name);if(/монтажн.*втулк|rotaf[iı]x|oilamid|зв[её]здоч|звено\s+соедин|полумуфт|корпус\s+подшипник/.test(n))return '';
 if(['bearing','chain'].includes(c.candidateCategory))return c.candidateCategory;
 if(/подшипник|bearing unit/.test(n))return 'bearing';
 if(/^(цепь|цепи)\s+(ролик|привод|тягов|пластин|транспор|зубчат)/.test(n))return 'chain';
 return '';
}
function prohibited(c){return c.status==='retired'||['excluded','rejected'].includes(c.candidateState)||['context','not_lubricated'].includes(c.engineeringDecision?.action)||['EXCLUDED_AUTO','EXCLUDED_MANUAL'].includes(c.lubricationDomainStatus);}
function directSources(d,e,kind){return arr(d.components).filter(c=>c.equipmentId===e.id&&category(c)===kind&&!prohibited(c));}
function modelSignature(c){const k=category(c);return k+'|'+(k?cleanMark(c.name):canonical(c.name))+'|'+norm(c.manufacturer);}
function indexes(d){
 const add=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v)},eq=new Map(d.equipment.map(e=>[e.id,e])),parts=new Map(),children=new Map(),points=new Map(),tasks=new Map();
 for(const c of d.components)if(c.status!=='retired')add(parts,c.equipmentId,c);
 for(const e of d.equipment)if(e.parentEquipmentId)add(children,e.parentEquipmentId,e);
 for(const p of d.lubricationPoints)add(points,p.equipmentId,p);
 for(const t of d.tasks)add(tasks,t.lubricationPointId,t);
 return{eq,parts,children,points,tasks,isOutside:W.LubricaPointAcceleration.scopeChecker(d)};
}
function scopeIds(d,scope={type:'project'},ix=indexes(d)){
 const t=scope.type,id=scope.id;if(t==='equipment'){
  const out=new Set(),stack=[id];while(stack.length){const k=stack.pop();if(!ix.eq.has(k)||out.has(k))continue;out.add(k);for(const x of ix.children.get(k)||[])stack.push(x.id);}return out;
 }
 if(t==='component'){const c=by(d.components,id);return new Set(c?[c.equipmentId]:[]);}
 if(t==='node'||t==='lubricationPoint'||t==='task'){const n=t==='node'?by(d.nodes,id):t==='lubricationPoint'?by(d.lubricationPoints,id):by(d.lubricationPoints,by(d.tasks,id)?.lubricationPointId);return new Set(n?[n.equipmentId]:[]);}
 if(t==='line')return new Set(d.equipment.filter(e=>e.lineId===id).map(e=>e.id));
 if(t==='area')return new Set(d.equipment.filter(e=>e.areaId===id).map(e=>e.id));
 if(t==='plant'){const lines=new Set(d.lines.filter(l=>l.plantId===id).map(l=>l.id));return new Set(d.equipment.filter(e=>lines.has(e.lineId)).map(e=>e.id));}
 return t==='project'?new Set(d.equipment.map(e=>e.id)):new Set();
}
function rowFor(d,e,ix){
 const f=family(e),ci=identity(e),parts=ix.parts.get(e.id)||[],ps=ix.points.get(e.id)||[],children=ix.children.get(e.id)||[],groups=arr(e.structureRecovery?.groups),ts=ps.flatMap(p=>ix.tasks.get(p.id)||[]),b=parts.filter(c=>category(c)==='bearing'&&!prohibited(c)),ch=parts.filter(c=>category(c)==='chain'&&!prohibited(c));
 const fanAncillary=f==='fan'&&(W.LubricaClassifier.classifyEquipmentText(e.name,e.equipmentType,e).state==='excluded'||/^вентиляторы(?:\s|$)/i.test(txt(e.name)));
 const excludedFlag=e.status==='retired'||ix.isOutside(e)||fanAncillary,container=ci.role==='group'||ci.role==='ancillary'||e.structureRole==='group'||e.isGroup===true||e.lubricationDomainStatus==='STRUCTURE_ONLY'||(children.length>0&&f==='conveyor'&&children.some(k=>identity(k).role==='machine'));
 const special=['fan','saw_cut','oscillating','drive_unit','oil_station'].includes(f)||W.LubricaPP53736Arrangement?.isCorrugator?.(e)||W.LubricaClassifier.isConveyorAncillary?.(e)||/электродвигател|мотор-барабан|мотор-редуктор/i.test(e.name||'');
 const applicable=!excludedFlag&&!container&&!special&&(f==='conveyor'||f==='rotating'||f==='feeder'||f==='handling'||f==='shredder'||f==='cleaning');
 const questions=[];
 if(applicable){
  if(f==='conveyor'&&ci.subtype==='unknown')questions.push('Тип конвейера');
  if(!b.length&&!groups.some(g=>g.kind==='bearing'))questions.push('Маркировки и схема опор');
  if(b.length&&!e.conveyorBearingSurvey?.physicalCountConfirmed&&!e.rotatingArrangement?.supportCount&&!groups.some(g=>g.kind==='bearing'))questions.push('Количество валов и опор');
  if((ch.length||['chain','slat','chain_scraper'].includes(ci.subtype))&&!groups.some(g=>g.kind==='chain')&&!e.conveyorArrangement?.confirmedAt)questions.push('Количество и длины цепных контуров');
  if(!parts.length)questions.push('Состав отсутствует в позиции');
  if(groups.some(g=>g.pending))questions.push('Уточнить сохранённые группы');
  if(groups.length)questions.push('Проверить полноту конструкции: одна группа не означает, что вся машина разобрана');
  if(ps.length&&ts.some(t=>t.approvalStatus!=='approved'&&!t.verified))questions.push('Проверить нормы и мероприятия');
 }
 const branch=[];const seen=new Set([e.id]),stack=[...children];while(stack.length){const x=stack.pop();if(seen.has(x.id))continue;seen.add(x.id);branch.push(x);stack.push(...(ix.children.get(x.id)||[]));}
 return{id:e.id,name:e.name,code:e.externalCode||e.id,lineId:e.lineId,areaId:e.areaId,family:f,subtype:ci.subtype||'',status:excludedFlag?'outside':container?'container':special?'native':applicable?'prepare':'review',applicable,components:parts.length,bearingSources:b.length,chainSources:ch.length,points:ps.length,tasks:ts.length,childCount:branch.length,childComponents:branch.reduce((n,x)=>n+(ix.parts.get(x.id)||[]).length,0),childPoints:branch.reduce((n,x)=>n+(ix.points.get(x.id)||[]).length,0),groups:groups.length,pendingGroups:groups.filter(g=>g.pending).length,questions,signature:JSON.stringify(parts.map(modelSignature).sort())};
}
function inspect(d,scope={type:'project'}){
 const ix=indexes(d),ids=scopeIds(d,scope,ix),all=d.equipment.map(e=>rowFor(d,e,ix)),rows=all.filter(r=>ids.has(r.id)),active=rows.filter(r=>!['outside','container'].includes(r.status));
 const summary={equipment:rows.length,machines:active.length,withoutPoints:active.filter(r=>!r.points).length,points:rows.reduce((n,r)=>n+r.points,0),missing:active.filter(r=>r.questions.length||r.status==='review').length,prepare:active.filter(r=>r.applicable).length};
 return {rows,all,summary};
}
function analogs(d,eid){
 const ix=indexes(d),e=ix.eq.get(eid);if(!e)return[];const base=rowFor(d,e,ix),a=ix.parts.get(eid)||[],counts=x=>{const m=new Map();for(const c of x){const k=modelSignature(c);m.set(k,(m.get(k)||0)+1);}return m;},ma=counts(a);
 return d.equipment.filter(x=>x.id!==eid&&!excluded(d,x)&&family(x)===base.family&&((canonical(x.name)===canonical(e.name))||(txt(e.model)&&norm(x.model)===norm(e.model)))).map(x=>{
  const b=ix.parts.get(x.id)||[],mb=counts(b),keys=new Set([...ma.keys(),...mb.keys()]);let equal=0,all=0;for(const k of keys){equal+=Math.min(ma.get(k)||0,mb.get(k)||0);all+=Math.max(ma.get(k)||0,mb.get(k)||0);}
  const differences=[...keys].filter(k=>ma.get(k)!==mb.get(k)).map(k=>({name:k.split('|')[1],target:ma.get(k)||0,source:mb.get(k)||0}));
  return{id:x.id,name:x.name,code:x.externalCode||x.id,lineId:x.lineId,points:(ix.points.get(x.id)||[]).length,groups:arr(x.structureRecovery?.groups).length,match:all?Math.round(equal/all*100):null,exact:all>0&&equal===all&&canonical(x.name)===canonical(e.name)&&norm(x.model)===norm(e.model)&&norm(x.manufacturer)===norm(e.manufacturer),differences,templateGroups:arr(x.structureRecovery?.groups).map(g=>({label:g.label,kind:g.kind,count:g.count,roles:g.roles,mode:g.mode,lengths:g.lengths,mark:g.mark,feed:g.feed}))};
 }).sort((a,b)=>(b.exact-a.exact)||(b.points-a.points)||((b.match??-1)-(a.match??-1))).slice(0,8);
}
function cleanInput(d,e,input){
 const kind=txt(input.kind),label=txt(input.label),count=Number(input.count),mode=txt(input.mode),ref=txt(input.reference),reason=txt(input.reason),feed=txt(input.feed),sourceId=txt(input.sourceId),mark=txt(input.mark);
 if(!['bearing','chain'].includes(kind)||label.length<2||label.length>100||!Number.isInteger(count)||count<1||count>100)throw Error('Укажите группу и фактическое количество от 1 до 100.');
 if(!['manual','not_serviced','central','review'].includes(mode)||input.confirmed!==true||ref.length<8||reason.length<8)throw Error('Нужно явно подтвердить схему, обслуживаемость и источник (не менее 8 символов).');
 if(mode==='manual'&&!feed)throw Error('Укажите фактический способ подачи и доступ.');
 if(kind==='chain'&&mode==='manual'&&input.independentServiceConfirmed!==true)throw Error('Подтвердите, что каждый контур обслуживается отдельной операцией. Для общей подачи выберите централизованную схему.');
 const roles=kind==='chain'?['контур']:arr(input.roles).map(txt).filter(Boolean);
 if(!roles.length||roles.length>8||new Set(roles.map(norm)).size!==roles.length||roles.some(r=>r.length>60)||count*roles.length>200)throw Error('Укажите неповторяющиеся опоры на вал (не более 200 мест в группе).');
 let lengths=[];
 if(kind==='chain'){
  lengths=arr(input.lengths).map(x=>txt(x)===''?null:Number(txt(x).replace(',','.')));
  if(!lengths.length)lengths=Array(count).fill(null);else if(lengths.length===1&&count>1&&input.sameLength===true)lengths=Array(count).fill(lengths[0]);
  if(lengths.length!==count||lengths.some(v=>v!==null&&(!Number.isFinite(v)||v<=0||v>100000)))throw Error('Введите длину каждого независимого контура или явно подтвердите одинаковую длину.');
 }
 let source=sourceId?by(d.components,sourceId):null;
 if(sourceId&&(!source||source.equipmentId!==e.id||category(source)!==kind||prohibited(source)))throw Error('ТМЦ не относится к этой машине, исключён или имеет другую категорию.');
 if(sourceId&&mark)throw Error('Выберите исходный ТМЦ или укажите отсутствующую маркировку, не оба варианта.');
 if(!source&&mark){const matches=arr(d.components).filter(c=>c.equipmentId===e.id&&category(c)===kind&&cleanMark(c.name)===cleanMark(mark));if(matches.length>1)throw Error('Несколько ТМЦ с такой маркировкой: выберите точный источник.');if(matches.length===1){if(prohibited(matches[0]))throw Error('Такая маркировка уже есть, но ТМЦ исключён. Проверьте прежнее решение.');source=matches[0];}}
 let designation=txt(source?.name||mark),hit=kind==='bearing'&&designation?W.LubricaBearings.lookup(designation):null;
 if(kind==='chain'&&mode==='manual'&&/oilamid|megalife|self[- ]lubricat|maintenance[- ]free|самосмаз|без\s+смазк|зв[её]здоч|звено\s+соедин/i.test(designation))throw Error('Цепь или элемент требует отдельной проверки обслуживаемости.');
 if(kind==='chain'&&input.lengthMode==='links'){const z=W.LubricaChainCalculator.inferStandard(designation);if(lengths.some(v=>v!==null)&&(!z||lengths.some(v=>v!==null&&!Number.isInteger(v))))throw Error('Расчёт длины по звеньям требует точного стандартного шага и целого числа звеньев.');lengths=lengths.map(v=>v===null?null:Number((v*z.pitchMm/1000).toFixed(6)));}
 if(mode==='manual'&&kind==='bearing'&&designation&&(/(?:2RS|2CS|2RSH|2RSL|2RZ|2Z|ZZ|LLU)(?:\b|\d|\/)/i.test(designation)||/^(2RS|2CS|2RSH|2RSL|2RZ|2Z|ZZ|LLU)/i.test(hit?.parsed?.sealingCode||'')))throw Error('Закрытый подшипник: используйте штатный конструктор для проверки обслуживаемости.');
 const modelKnown=kind==='bearing'?!!(hit?.record&&hit.parsed?.recognized===true&&hit.record.d>0&&hit.record.D>0&&hit.record.B>0&&!hit.record.geometryVariantRequiresConfirmation):!!(designation&&(source||/\d/.test(designation)));
 if(mode==='manual'&&kind==='bearing'&&modelKnown&&W.LubricaBearingCalculator.maintenancePolicy({designation:hit.record.designation,bearingType:hit.record.bearingType}).relube===false)throw Error('Досмазывание не предусмотрено штатной политикой.');
 const normRecord=input.normRecord||null;
 if(normRecord&&mode!=='manual')throw Error('Нормы допустимы только для подтверждённой ручной операции.');
 if(normRecord&&input.normConfirmed!==true)throw Error('Подтвердите применимость нормы к каждому месту группы.');
 return {kind,label,count,roles,mode,reference:ref,reason,feed,sourceId:source?.id||'',mark:source?'':mark,designation,modelKnown,lengths,source,normRecord,proposeDose:input.proposeDose===true};
}
const stableGroup=g=>JSON.stringify([g.kind,g.label,g.count,g.roles,g.mode,g.sourceId,g.mark,g.feed,g.lengths,g.reference,g.reason,g.normRecord||null,!!g.proposeDose]);
function guard(before,after,allowed,expected){
 const issues=[],mutable=new Set(['equipment','components','nodes','lubricationPoints','tasks','meta']);
 for(const k of new Set([...Object.keys(before),...Object.keys(after)]))if(!mutable.has(k)&&!same(before[k],after[k]))issues.push('Изменено защищённое поле '+k);
 const strip=(k,v)=>{const a=copy(v);if(k==='equipment'&&allowed.equipment.has(v.id)){for(const f of ['structureRecovery','maintenanceCandidateState','maintenanceReviewedAt','maintenanceCreatedPointIds'])delete a[f];}if(k==='components'&&allowed.components.has(v.id)){for(const f of ['candidateState','candidateReviewedAt','candidateCreatedPointIds'])delete a[f];}if(k==='lubricationPoints'&&a.componentBinding)delete a.componentBinding.updatedAt;return a;};
 for(const k of ['equipment','components','nodes','lubricationPoints','tasks']){
  const old=new Map(before[k].map(x=>[x.id,x])),next=new Map(after[k].map(x=>[x.id,x]));
  for(const [id,x] of old){const y=next.get(id);if(!y||!same(strip(k,x),strip(k,y)))issues.push(k+' '+id+': существующая запись защищена');}
  for(const [id,y] of next)if(!old.has(id)&&!allowed[k].has(id))issues.push(k+' '+id+': непредусмотренная новая запись');
 }
 const om={...before.meta},nm={...after.meta};delete om.updatedAt;delete nm.updatedAt;if(!same(om,nm))issues.push('Изменены защищённые метаданные');
 for(const x of expected){const p=by(after.lubricationPoints,x.pointId),t=by(after.tasks,x.taskId);if(!p||!t||p.equipmentId!==x.equipmentId||p.componentBinding?.sourceComponentId!==x.sourceId||p.category!==x.kind||p.candidateOriginKey!==x.origin||p.location!==x.location||t.lubricationPointId!==p.id||t.approvalStatus!=='review'||t.verified||txt(t.quantity?.approved)||(t.quantity?.calculated??null)!==x.quantity||txt(t.schedule?.legacyText)!==x.interval||txt(t.quantity?.source)!==x.quantitySource||txt(t.schedule?.source)!==x.intervalSource||txt(t.materialId)!==x.materialId||x.kind==='chain'&&p.chain?.chainLengthM!==x.lengthM)issues.push('Новая точка/мероприятие не соответствует подтверждённой схеме '+x.location);}
 const r=Core().DatabaseSafety.inspect(after),oldWarnings=new Set(Core().DatabaseSafety.inspect(before).warnings);issues.push(...r.issues,...r.warnings.filter(w=>!oldWarnings.has(w)));
 return{ok:!issues.length,issues};
}
function preview(d,eid,input={}){
 try{
  const ix=indexes(d),e=ix.eq.get(eid);if(!e||!rowFor(d,e,ix).applicable)throw Error('Выберите конкретную машину поддерживаемого семейства. Составные/специальные машины разбираются штатным конструктором.');
  if(!e.externalCode)throw Error('Укажите код позиции оборудования.');
  const x=cleanInput(d,e,input),snapshot=JSON.stringify(d),w=copy(d),owner=by(w.equipment,eid),oldGroups=arr(owner.structureRecovery?.groups),old=oldGroups.find(g=>norm(g.label)===norm(x.label));
  if(old&&stableGroup(old)===stableGroup(x))return{ok:true,summary:{points:0,tasks:0,components:0,locations:x.count*x.roles.length,pending:old.pending,unchanged:true},rows:old.locations||[],warnings:['Группа уже сохранена. Повторное создание запрещено.']};
  if(old&&arr(old.locations).some(p=>p.pointId))throw Error('Группа уже содержит созданные точки. Измените отдельные точки штатными карточками; для новых мест добавьте отдельную группу.');
  const allPoints=arr(d.lubricationPoints).filter(p=>p.equipmentId===eid),groupId=old?.id||'G'+String(Math.max(0,...oldGroups.map(g=>Number(String(g.id).replace(/^G/,''))||0))+1).padStart(4,'0'),locations=[];
  for(let n=0;n<x.count;n++)for(const [j,role] of x.roles.entries())locations.push({id:groupId+'_'+(n+1)+'_'+(j+1),location:x.label+' '+(n+1)+' · '+role,lengthM:x.kind==='chain'?x.lengths[n]:null,pointId:''});
  const reserved=new Set(oldGroups.filter(g=>g!==old).flatMap(g=>arr(g.locations).map(p=>norm(p.location))));
  for(const p of locations)if(reserved.has(norm(p.location))||allPoints.some(q=>[q.name,q.location,q.positionLabel,q.serviceLocationName].some(v=>norm(v)===norm(p.location))))throw Error('Физическое место уже существует или зарезервировано: '+p.location);
  const canCreate=x.mode==='manual'&&x.modelKnown;
  if(canCreate&&(allPoints.some(p=>p.category===x.kind)||e.conveyorArrangement?.confirmedAt||x.kind==='bearing'&&(e.conveyorBearingSurvey?.physicalCountConfirmed||e.rotatingArrangement?.supportCount))&&input.existingReviewed!==true)throw Error('У машины уже есть точки этой категории. Сверьте места в дереве и подтвердите, что новая группа не дублирует их.');
  const allowed={equipment:new Set([eid]),components:new Set(),nodes:new Set(),lubricationPoints:new Set(),tasks:new Set()},expected=[],warnings=[];let source=x.source?by(w.components,x.source.id):null,added=0;
  if(x.normRecord&&!canCreate)throw Error('Норма не может быть назначена до подтверждения маркировки и обслуживания.');
  if(canCreate&&source){const a=W.LubricaPlantCompletion.audit(d);if(!a.ok)throw Error(a.errors.join('; '));const r=a.rows.find(v=>v.source==='component'&&v.id===source.id);if(!r||['conflict','out_of_scope','retired','decided'].includes(r.status))throw Error('ТМЦ имеет конфликт или инженерное исключение. Уточните его в штатной карточке.');}
  if(canCreate&&!source){
   const name=(x.kind==='bearing'?'Подшипник ':'Цепь ')+x.mark;
   source=directSources(w,owner,x.kind).find(c=>norm(c.name)===norm(name)||norm(c.name)===norm(x.mark));
   if(!source){source={id:Core().IDs.nextFrom(w.components,'COMP',7),equipmentId:eid,parentEquipmentExternalCode:owner.externalCode,name,externalCode:'',manufacturer:'',status:'active',origin:'manual',source:'Подтверждённое дополнение конструкции',candidateCategory:x.kind,candidateKind:'point',candidateState:'review',structureRecoverySource:{reference:x.reference,reason:x.reason,confirmedAt:new Date().toISOString()}};w.components.push(source);added++;}
  }
  if(canCreate){
   if(!source)throw Error('Не указан источник компонента.');allowed.components.add(source.id);
   const oldEquipmentLinks=arr(owner.maintenanceCreatedPointIds).slice(),F=W.LubricaCandidateFinalizer;
   const specs=locations.map(p=>({key:'r92_'+p.id,groupKey:'r92_'+p.id.split('_').slice(0,2).join('_'),name:p.location,serviceLocationName:p.location,position:p.location,category:x.kind,sourceRef:{source:'component',id:source.id,name:source.name},actual:true,activities:F.normalizeActivities([x.kind==='bearing'?'regrease':'lubricant_apply'],x.kind)}));
   F.applyConfirmedSpecs(w,'equipment',owner,owner,{id:family(e)==='rotating'?'rotating_arrangement':'conveyor_arrangement',title:x.label},specs);
   owner.maintenanceCreatedPointIds=[...new Set([...oldEquipmentLinks,...w.lubricationPoints.filter(p=>p.equipmentId===eid&&txt(p.candidateOriginKey).startsWith('equipment:'+eid+':')).map(p=>p.id)])];
   const oldNodeIds=new Set(d.nodes.map(p=>p.id));for(const n of w.nodes)if(!oldNodeIds.has(n.id))allowed.nodes.add(n.id);
   for(const p of locations){const origin='equipment:'+eid+':r92_'+p.id,lp=w.lubricationPoints.find(v=>v.candidateOriginKey===origin),tasks=w.tasks.filter(t=>t.lubricationPointId===lp?.id);if(!lp||tasks.length!==1||by(d.lubricationPoints,lp.id))throw Error('Штатный конструктор вернул неожиданный состав.');
    p.pointId=lp.id;lp.location=p.location;lp.positionLabel=p.location;lp.serviceLocationName=p.location;lp.feedMethod=x.feed;lp.serviceMode='manual';lp.engineeringSources={...(lp.engineeringSources||{}),physical:{reference:x.reference,reason:x.reason,serviceAccessConfirmed:true,status:'engineer_confirmed'}};
    if(x.kind==='chain'){const z=W.LubricaChainCalculator.inferStandard(source.name);lp.chain={...(lp.chain||{}),designation:x.designation,chainType:z?'roller':'other',chainLengthM:p.lengthM,pitchMm:z?.pitchMm??null,strandCount:z?.strandCount??null};tasks[0].quantity={approved:'',unit:'мл'};}
    const t=tasks[0],B=W.LubricaPlantBatch;
    if(x.proposeDose&&!x.normRecord?.quantity){
     let v=null;
     if(x.kind==='bearing')v=B.referenceFor(lp,t,w);
     else if(lp.chain.pitchMm&&lp.chain.chainLengthM&&/^(?:rs)?\d{2}b[-/]?[123]$/i.test(cleanMark(source.name))){const rec=W.LubricaChainCalculator.simpleRecommendation({chainLengthM:lp.chain.chainLengthM,pitchMm:lp.chain.pitchMm,strandCount:lp.chain.strandCount,applicationMethod:'manual'});if(rec.ready&&rec.volumeMl>0)v={quantity:rec.volumeMl,unit:'мл',quantitySource:rec.sourceQuantity};}
     if(v?.quantity>0)t.quantity={...t.quantity,calculated:v.quantity,unit:v.unit,source:v.quantitySource,approved:''};
    }
    if(x.normRecord)B.applyConfirmedNorm(t,x.normRecord,w);
    p.quantity=t.quantity?.calculated??null;p.unit=t.quantity?.unit||'';p.interval=t.schedule?.legacyText||'';
    allowed.lubricationPoints.add(lp.id);allowed.tasks.add(tasks[0].id);expected.push({pointId:lp.id,taskId:tasks[0].id,equipmentId:eid,sourceId:source.id,kind:x.kind,origin,location:p.location,lengthM:p.lengthM,quantity:t.quantity?.calculated??null,interval:t.schedule?.legacyText||'',quantitySource:txt(t.quantity?.source),intervalSource:txt(t.schedule?.source),materialId:txt(t.materialId)});
   }
  }else if(x.mode==='manual')warnings.push('Физические места сохранены в конструкции. Маркировка/геометрия не подтверждена — точки и мероприятия ещё не создаются.');
  else warnings.push(x.mode==='central'?'Схема централизованной подачи требует штатного конструктора; индивидуальные дозы не создаются.':x.mode==='not_serviced'?'Необслуживаемые места сохранены без мероприятий.':'Схема сохранена без создания работ до проверки обслуживаемости.');
  const group={id:groupId,kind:x.kind,label:x.label,count:x.count,roles:x.roles,mode:x.mode,sourceId:source?.id||x.sourceId,mark:source?'':x.mark,designation:source?.name||x.designation,feed:x.feed,lengths:x.lengths,reference:x.reference,reason:x.reason,normRecord:x.normRecord,proposeDose:x.proposeDose,locations,pending:x.mode==='review'||x.mode==='central'||x.mode==='manual'&&(!canCreate||x.kind==='chain'&&x.lengths.some(v=>v===null)),confirmedAt:new Date().toISOString()};
  owner.structureRecovery={version:1,groups:[...oldGroups.filter(g=>g!==old),group]};
  const validate=(a,b)=>guard(a,b,allowed,expected),checked=validate(d,w);if(!checked.ok)throw Error(checked.issues.slice(0,10).join('; '));
  const report={ok:true,summary:{points:expected.length,tasks:expected.length,components:added,locations:locations.length,pending:group.pending,unchanged:false},rows:locations,warnings};plans.set(report,{snapshot,working:w,validate,allowed,expected});return report;
 }catch(e){return{ok:false,errors:[txt(e.message||e)]};}
}
function commit(report){const p=plans.get(report);if(!p)throw Error('Нет действительного предпросмотра.');Core().State.applyCheckedDatabase(p.working,p.snapshot,p.validate);plans.delete(report);return report.summary;}
// Reuse confirmed physical groups as templates. Compatibility is a suggestion,
// never confirmation. Existing data and route membership are immutable.
const batchLimit=12;
const labelMark=name=>txt(name).replace(/^(?:узел\s+подшипниковый|подшипник|цепь\s+роликовая|цепь)\s+/i,'');
function verifiedTemplates(d,eid){
 const e=by(d.equipment,eid),ix=indexes(d);if(!e||!rowFor(d,e,ix).applicable)return [];
 const points=new Map(arr(d.lubricationPoints).filter(p=>p.equipmentId===eid).map(p=>[p.id,p]));
 return arr(e.structureRecovery?.groups).map(g=>{
  const c=by(d.components,g.sourceId),loc=arr(g.locations),roles=arr(g.roles),expected=g.count*roles.length;
  const bearing=c&&g.kind==='bearing'?W.LubricaBearings.lookup(c.name):null;
  const valid=!!c&&cleanMark(g.designation)===cleanMark(c.name)&&c.equipmentId===eid&&category(c)===g.kind&&!prohibited(c)&&g.mode==='manual'&&!g.pending&&g.reference?.length>=8&&g.reason?.length>=8&&Number.isInteger(g.count)&&g.count>0&&roles.length>0&&loc.length===expected&&new Set(loc.map(p=>p.pointId)).size===expected&&loc.every(l=>{
   const p=points.get(l.pointId);return !!p&&p.status!=='retired'&&p.category===g.kind&&p.componentBinding?.sourceComponentId===c.id&&p.location===l.location&&p.serviceMode==='manual'&&p.feedMethod===g.feed&&p.engineeringSources?.physical?.status==='engineer_confirmed'&&p.engineeringSources.physical.serviceAccessConfirmed===true&&(g.kind!=='bearing'||!!bearing?.record&&bearing.parsed.baseDesignation===W.LubricaBearings.lookup(p.bearing?.effectiveDesignation||p.bearing?.baseDesignation).parsed.baseDesignation&&!bearing.record.geometryVariantRequiresConfirmation&&['d','D','B'].every(k=>Number(p.bearing?.[k])===Number(bearing.record[k])))&&(g.kind!=='chain'||Number.isFinite(l.lengthM)&&l.lengthM>0&&p.chain?.chainLengthM===l.lengthM&&cleanMark(p.chain?.designation)===cleanMark(g.designation));
  });
  return {id:g.id,label:g.label,kind:g.kind,count:g.count,places:loc.length,designation:c?.name||g.designation||'',valid,reason:valid?'Проверенная физическая группа':'Не завершена проверка или изменены исходные физические места'};
 });
}
function multiset(items){const m=new Map();for(const x of items)m.set(x,(m.get(x)||0)+1);return m;}
function differences(a,b){return [...new Set([...a.keys(),...b.keys()])].filter(k=>(a.get(k)||0)!==(b.get(k)||0)).map(k=>({name:k,source:a.get(k)||0,target:b.get(k)||0}));}
function subtreeSignature(ix,id,seen=new Set()){
 if(seen.has(id))return ['cycle'];const next=new Set([...seen,id]);
 return (ix.children.get(id)||[]).map(e=>JSON.stringify([canonical(e.name),norm(e.equipmentType),norm(e.manufacturer),norm(e.model),(ix.parts.get(e.id)||[]).map(modelSignature).sort(),subtreeSignature(ix,e.id,next)])).sort();
}
const geometryKey=g=>JSON.stringify([g.kind,g.count,arr(g.roles).map(norm),g.mode,txt(g.feed),arr(g.lengths)]);
function batchCandidates(d,sourceId,groupIds,scope={type:'project'}){
 const ix=indexes(d),source=ix.eq.get(sourceId),ss=arr(source?.structureRecovery?.groups),selected=[...new Set(arr(groupIds))],templates=verifiedTemplates(d,sourceId);
 if(!source||!selected.length||selected.length!==arr(groupIds).length||selected.some(id=>!templates.find(t=>t.id===id&&t.valid)))return {ok:false,errors:['Выберите проверенные сохранённые группы с действующими физическими связями.'],rows:[],templates};
 const groups=selected.map(id=>ss.find(g=>g.id===id)),ids=scopeIds(d,scope,ix),base=rowFor(d,source,ix),parts=ix.parts.get(sourceId)||[],sourceBOM=multiset(parts.map(modelSignature)),sourceChildren=subtreeSignature(ix,sourceId);
 const rows=[];
 for(const e of d.equipment){
  if(e.id===sourceId||!ids.has(e.id)||family(e)!==base.family)continue;
  const exactName=canonical(e.name)===canonical(source.name),oem=!!norm(source.model)&&!!norm(source.manufacturer)&&norm(e.model)===norm(source.model)&&norm(e.manufacturer)===norm(source.manufacturer);
  if(!exactName&&!oem)continue;
  const row=rowFor(d,e,ix),targetParts=ix.parts.get(e.id)||[],diff=differences(sourceBOM,multiset(targetParts.map(modelSignature))),targetGroups=arr(e.structureRecovery?.groups),mapped=[],reasons=[];
  if(!row.applicable)reasons.push('Машина вне охвата или требует профильного конструктора');
  if(row.subtype!==base.subtype||norm(e.equipmentType)!==norm(source.equipmentType))reasons.push('Различается тип / подтип оборудования');
  if(norm(e.model)!==norm(source.model)||norm(e.manufacturer)!==norm(source.manufacturer))reasons.push('Различаются производитель или модель машины');
  if(!same(sourceChildren,subtreeSignature(ix,e.id)))reasons.push('Различается состав дочерних механизмов');
  const missing=new Set();let already=0;
  for(const g of groups){
   const sc=by(d.components,g.sourceId),matches=directSources(d,e,g.kind).filter(c=>modelSignature(c)===modelSignature(sc));
   if(matches.length>1){reasons.push(g.label+': неоднозначный ТМЦ — выберите источник в карточке машины');continue;}
   const target=matches[0],prior=targetGroups.find(t=>norm(t.label)===norm(g.label));
   if(prior){
    const good=verifiedTemplates(d,e.id).some(t=>t.id===prior.id&&t.valid);
    if(good&&target&&prior.sourceId===target.id&&geometryKey(prior)===geometryKey(g)){already++;mapped.push({groupId:g.id,sourceId:target.id,already:true});continue;}
    reasons.push(g.label+': существующая группа отличается или требует уточнения');continue;
   }
   if(!target){
    const contradictory=targetParts.some(c=>category(c)===g.kind&&cleanMark(c.name)===cleanMark(sc.name));
    if(!oem||contradictory||txt(sc.manufacturer)){reasons.push(g.label+': нет однозначного ТМЦ; подтвердите дополнение в карточке машины');continue;}
    // Same exact OEM identity permits proposing the absent component, but only
    // when it is the sole BOM difference and every target is explicitly confirmed.
    missing.add(modelSignature(sc));mapped.push({groupId:g.id,sourceId:'',mark:labelMark(sc.name),supplement:true});
   }else mapped.push({groupId:g.id,sourceId:target.id});
  }
  if(diff.some(x=>!missing.has(x.name)||x.source-x.target!==1))reasons.push('Различается исходный состав ТМЦ');
  const selectedKinds=new Set(groups.map(g=>g.kind));
  if((e.conveyorBearingSurvey?.physicalCountConfirmed||e.rotatingArrangement?.supportCount)&&selectedKinds.has('bearing')||e.conveyorArrangement?.confirmedAt)reasons.push('Есть штатная сохранённая схема — сначала сверить её с физическими группами');
  const knownPoints=new Set(targetGroups.filter(g=>groups.some(s=>norm(s.label)===norm(g.label))).flatMap(g=>arr(g.locations).map(l=>l.pointId)));
  // Old partial schemes are never bulk-expanded. Inspect their actual places individually.
  if((ix.points.get(e.id)||[]).some(p=>selectedKinds.has(p.category)&&!knownPoints.has(p.id)))reasons.push('Есть точки этой категории вне выбранных групп — сверить физические места индивидуально');
  const status=reasons.length?'blocked':already===groups.length?'unchanged':missing.size?'supplement':'compatible';
  rows.push({id:e.id,name:e.name,code:e.externalCode||e.id,lineId:e.lineId,areaId:e.areaId,status,reasons,differences:diff,mapped,groups:groups.length-already,places:groups.filter(g=>!mapped.some(m=>m.groupId===g.id&&m.already)).reduce((n,g)=>n+g.locations.length,0)});
 }
 rows.sort((a,b)=>({compatible:0,supplement:1,unchanged:2,blocked:3}[a.status]-{compatible:0,supplement:1,unchanged:2,blocked:3}[b.status])||a.code.localeCompare(b.code));
 return {ok:true,rows,templates,limit:batchLimit};
}
function* batchSteps(d,input={}){
 try{
  const {sourceId,groupIds,scope}=input,selection=arr(input.targets),ref=txt(input.reference),reason=txt(input.reason);
  if(!selection.length||selection.length>batchLimit||new Set(selection.map(t=>t.id)).size!==selection.length)throw Error('Выберите от 1 до '+batchLimit+' различных машин.');
  if(input.confirmed!==true||ref.length<8||reason.length<8||selection.some(t=>t.confirmed!==true))throw Error('Подтвердите фактическую совместимость каждой машины и укажите документ или осмотр.');
  const snapshot=JSON.stringify(d);d=JSON.parse(snapshot);
  const catalog=batchCandidates(d,sourceId,groupIds,scope);if(!catalog.ok)throw Error(catalog.errors.join('; '));
  const source=by(d.equipment,sourceId),groups=arr(groupIds).map(id=>source.structureRecovery.groups.find(g=>g.id===id)),byTarget=new Map(catalog.rows.map(r=>[r.id,r]));
  if(selection.reduce((n,t)=>n+(byTarget.get(t.id)?.status==='compatible'||byTarget.get(t.id)?.status==='supplement'?byTarget.get(t.id).places:0),0)>600)throw Error('Не более 600 физических мест в одном пакете. Уменьшите число машин или групп.');
  let working=copy(d);const allowed={equipment:new Set(),components:new Set(),nodes:new Set(),lubricationPoints:new Set(),tasks:new Set()},expected=[],rows=[],saved=[];
  const summary={machines:0,skipped:0,unchanged:0,points:0,tasks:0,components:0,locations:0};
  let processed=0;
  for(const selectionRow of selection){
   yield {done:processed++,total:selection.length};
   const r=byTarget.get(selectionRow.id),id=selectionRow.id;
   if(!r||r.status==='blocked'||r.status==='supplement'&&selectionRow.supplementConfirmed!==true){rows.push({id,code:r?.code||id,status:'blocked',message:r?.reasons.join('; ')||'Нет подтверждения недостающего ТМЦ / машина вне выбранной области'});summary.skipped++;continue;}
   if(r.status==='unchanged'){rows.push({id,code:r.code,status:'unchanged',message:'Та же схема уже сохранена'});summary.unchanged++;continue;}
   let candidate=working;const staged=[],local={points:0,tasks:0,components:0,locations:0};
   try{
    for(const g of groups){
     const m=r.mapped.find(x=>x.groupId===g.id);if(!m||m.already)continue;
     // Do not copy norms, assigned lubricant, interval, approval, or a source ID.
     // Recalculate proposals only from target-specific geometry when requested.
     const p=preview(candidate,id,{kind:g.kind,label:g.label,count:g.count,roles:copy(g.roles),mode:g.mode,feed:g.feed,lengths:copy(g.lengths),sourceId:m.sourceId,mark:m.mark||'',confirmed:true,independentServiceConfirmed:g.kind==='chain',existingReviewed:true,reference:ref,reason:reason+'; схема '+(source.externalCode||source.id)+' / '+g.label,proposeDose:input.proposeDose===true});
     if(!p.ok||p.summary.unchanged||p.summary.pending||p.summary.points!==g.locations.length)throw Error(p.errors?.join('; ')||'Не удалось воспроизвести все подтверждённые места группы '+g.label);
     const plan=plans.get(p);if(!plan)throw Error('Нет проверенной транзакции.');
     const prepared=Core().Database.normalize(plan.working);W.LubricaComponentBinding?.reconcileDatabase?.(prepared);
     const check=plan.validate(candidate,prepared);if(!check.ok)throw Error(check.issues.join('; '));
     candidate=prepared;staged.push(plan);for(const k of Object.keys(local))local[k]+=p.summary[k]||0;
    }
    if(!staged.length)throw Error('Нет новых групп.');
    // Publish only a complete machine. A failed group cannot leak earlier changes.
    working=candidate;for(const plan of staged){for(const k of Object.keys(allowed))for(const id of plan.allowed[k])allowed[k].add(id);expected.push(...plan.expected);}
    saved.push(id);summary.machines++;for(const k of Object.keys(local))summary[k]+=local[k];rows.push({id,code:r.code,status:'ready',...local,message:'Группы подготовлены; нормы и утверждение не переносились'});
   }catch(e){summary.skipped++;rows.push({id,code:r.code,status:'blocked',message:txt(e.message||e)});}
  }
  const validate=(a,b)=>{const checked=guard(a,b,allowed,expected);for(const id of saved){const e=by(b.equipment,id),p=by(working.equipment,id);if(!e||!same(e.structureRecovery,p.structureRecovery))checked.issues.push(id+': нарушена сохранённая схема');}return {ok:!checked.issues.length,issues:checked.issues};};
  const checked=validate(d,working);if(!checked.ok)throw Error(checked.issues.slice(0,10).join('; '));
  const report={ok:true,summary,rows,unchanged:!summary.machines};if(summary.machines)plans.set(report,{snapshot,working,validate});return report;
 }catch(e){return{ok:false,errors:[txt(e.message||e)]};}
}
function previewBatch(d,input){const it=batchSteps(d,input);let step;do{step=it.next();}while(!step.done);return step.value;}
async function previewBatchAsync(d,input,onProgress){const it=batchSteps(d,input);let step;do{step=it.next();if(!step.done){onProgress?.(step.value);await new Promise(r=>setTimeout(r,0));}}while(!step.done);return step.value;}
W.LubricaStructureRecovery=Object.freeze({inspect,scopeIds,analogs,category,directSources,preview,commit,verifiedTemplates,batchCandidates,previewBatch,previewBatchAsync});
})(window);
