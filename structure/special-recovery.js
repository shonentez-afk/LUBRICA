(function(W){
'use strict';
// R9.4 — specialist preparation over the existing R9 OEM transaction engine.
// A group is a search aid, not engineering evidence. No donor norms or IDs.
const arr=v=>Array.isArray(v)?v:[],txt=v=>String(v??'').trim(),norm=v=>txt(v).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' '),copy=v=>JSON.parse(JSON.stringify(v));
const B=()=>W.LubricaPlantBatch,A=()=>W.LubricaPlantCompletion,S=()=>W.LubricaPlantSpecial,R=()=>W.LubricaStructureRecovery,C=()=>W.LubricaComponentBinding;
const KINDS=Object.freeze({gearboxes:'Редукторы',fans:'Вентиляторы',motors:'Электродвигатели',oscillating:'Механизмы качания',central:'Централизованная смазка'});
const blockedStates=new Set(['conflict','out_of_scope','retired','linked','linked_review','decided']);
const key=c=>[norm(c?.name),norm(c?.manufacturer),norm(c?.model),norm(c?.candidateEquipmentType||c?.equipmentType),norm(c?.designation),norm(c?.brand)];
const physicalClosed=v=>/(?:2RS|2CS|2RSH|2RSL|2RZ|2Z|ZZ|LLU|DDU)(?:\b|\d|\/)/i.test(txt(v));
const code=e=>e.externalCode||e.id;
const positive=v=>txt(v)!==''&&Number.isFinite(Number(v))&&Number(v)>0;
function catalog(d,scope={type:'project'},kind='gearboxes'){
 try{
  if(!Object.hasOwn(KINDS,kind))throw Error('Неизвестный профиль агрегата.');
  const ids=R().scopeIds(d,scope),audit=A().audit(d);if(!audit.ok)throw Error(audit.errors.join('; '));
  const eq=new Map(d.equipment.map(e=>[e.id,e])),parts=new Map(d.components.map(c=>[c.id,c])),rowsMap=new Map(audit.rows.map(r=>[r.source+':'+r.id,r]));
  const children=new Map(),components=new Map(),points=new Map();const add=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v)};
  for(const e of d.equipment)if(e.parentEquipmentId)add(children,e.parentEquipmentId,e);
  for(const c of d.components)if(c.status!=='retired')add(components,c.equipmentId,c);
  for(const p of d.lubricationPoints)add(points,p.equipmentId,p);
  const desc=e=>{const out=[],seen=new Set(),stack=[e];while(stack.length){const x=stack.pop();if(!x||seen.has(x.id))continue;seen.add(x.id);out.push(x);stack.push(...(children.get(x.id)||[]));}return out};
  const parents=e=>{const out=[],seen=new Set();while(e&&!seen.has(e.id)){seen.add(e.id);out.push(e);e=eq.get(e.parentEquipmentId)}return out};
  const outOf=e=>!e||e.status==='retired'||W.LubricaPointAcceleration.outOfScope(d,e);
  const validRow=r=>r&&!blockedStates.has(r.status)&&!arr(r.pointIds).length;
  const templateList=kind==='gearboxes'?B().gearboxTemplate(d,audit):kind==='fans'?B().fanTemplate(d,audit):kind==='oscillating'?S().oscTemplate(d,audit):kind==='central'?S().centralTemplate(d,audit):S().motorTemplate(d,audit);
  const templates=new Map(templateList.map(t=>[t.componentId||t.equipmentId,t])),rows=[];
  function row(e,c,id,signature,extra={},reason=''){
   const t=templates.get(id),status=reason?'blocked':t?'ready':'blocked';
   rows.push({id,equipmentId:e.id,code:code(e),equipmentName:e.name,name:c?.name||e.name,lineId:e.lineId,areaId:e.areaId,kind,status,reason:reason||(t?'':'Требуется штатный разбор или уточнение классификации'),signature:JSON.stringify([kind,...signature]),template:status==='ready'?t:null,...extra});
  }
  if(kind==='fans'){
   for(const e of d.equipment){if(!ids.has(e.id)||outOf(e)||!['fan','fan_unit'].includes(e.maintenanceEquipmentType||e.equipmentType)&&!/вентилятор|дымосос/i.test(e.name||''))continue;
    const classified=W.LubricaClassifier.classifyEquipmentText(e.name,e.equipmentType,e);
    if(e.structureRole==='group'||e.isGroup||e.lubricationDomainStatus==='STRUCTURE_ONLY'||classified.state==='excluded'||/^вентиляторы(?:\s|$)/i.test(txt(e.name)))continue;
    const a=W.LubricaFanBearingArrangement.identifyAssets(d,e),branch=desc(e),t=templates.get(e.id),fan=a.fanCandidates.length===1?a.fan:null,motor=a.motorCandidates.length===1?a.motor:null;
    let reason='';
    if(e.fanBearingArrangement||branch.some(x=>(points.get(x.id)||[]).length)||arr(e.maintenanceCreatedPointIds).length)reason='Есть схема или точки — редактировать штатным конструктором';
    else if(!fan||a.motorCandidates.length>1)reason='Не определён однозначный Fan/Motor Asset';
    else if(!validRow(rowsMap.get('component:'+fan.id))||fan.engineeringDecision)reason='Конфликт или ранее принятое решение по вентилятору';
    else if(!t||!validRow(rowsMap.get('equipment:'+e.id)))reason='Требуется индивидуальная инженерная проверка';
    // Include the complete branch content and relative hierarchy. Never infer equality from a name alone.
    const fingerprint=(x,path=new Set())=>{if(path.has(x.id))return ['cycle'];const next=new Set(path);next.add(x.id);return [key(x),(components.get(x.id)||[]).map(c=>JSON.stringify(key(c))).sort(),(children.get(x.id)||[]).map(v=>JSON.stringify(fingerprint(v,next))).sort()]};
    const signature=fan?[key(fan),key(motor),fingerprint(e)]:['unresolved',e.id];
    row(e,fan,e.id,signature,{fanName:fan?.name||'',motorName:motor?.name||'',reitz:/reitz/i.test([fan?.name,fan?.manufacturer,fan?.model].join(' '))},reason);
   }
  }else if(kind==='oscillating'){
   const O=W.LubricaOscillatingLinkageArrangement;
   for(const e of d.equipment){if(!ids.has(e.id)||outOf(e)||e.maintenanceEquipmentType!=='oscillating_mechanism'&&e.equipmentType!=='oscillating_mechanism'&&O.roleOf(e.name)!=='oscillating_system')continue;
    const ev=O.evidence(d,e),t=templates.get(e.id);let reason='';
    if(e.oscillatingArrangement||ev.equipmentIds.some(id=>(points.get(id)||[]).length))reason='Есть схема или точки — сверить соединения в штатном конструкторе';
    else if(ev.equipmentIds.some(id=>!ids.has(id)||outOf(eq.get(id))))reason='Связанные элементы вне выбранной ветки; выберите весь участок и подтвердите принадлежность';
    else if(!ev.elements.length||!ev.serviceComponents.length||!t)reason='Не определены элементы или обслуживаемые ТМЦ — требуется индивидуальное уточнение';
    else if(!validRow(rowsMap.get('equipment:'+e.id)))reason='Конфликт структуры или прежнее решение';
    // Connections are never shared across machines merely because their names match.
    row(e,null,e.id,[e.id],{elementCount:ev.elements.length,serviceCount:ev.serviceComponents.length},reason);
   }
  }else if(kind==='central'){
   const used=new Set(d.lubricationPoints.flatMap(p=>[...arr(p.centralLubrication?.outlets).map(o=>o.pointId),p.automaticLubricator?.targetPointId].filter(Boolean))),tasks=new Map();for(const t of d.tasks)add(tasks,t.lubricationPointId,t);
   for(const c of d.components){
    const e=eq.get(c.equipmentId);if(!e||!ids.has(e.id)||outOf(e)||c.status==='retired'||c.candidateCategory!=='central_point'&&!/^(?:лубрикатор|инжектор\s+масла|дозатор\s+смазки|насос\s+смазочный|насос\s+системы\s+смазки)(?:\s|$)/u.test(norm(c.name)))continue;
    const t=templates.get(c.id),ar=rowsMap.get('component:'+c.id);let reason='';
    if(/\bLAGD\s*\d/i.test(c.name||''))reason='SKF LAGD — одноточечный автоматический лубрикатор. Нужна проверка картриджа, смазки и фактической настройки расхода, а не схема общего дозатора';
    else if(!validRow(ar)||c.engineeringDecision)reason='Есть схема, ранее принятое решение или конфликт — сверить штатную карточку';
    else if((c.candidateState||'unclassified')==='unclassified')reason='ТМЦ не классифицирован — сначала выполните разбор ТМЦ, затем подтвердите модель и схему подачи';
    else if(!t)reason='Уточнить классификацию и исполнение системы подачи';
    const outletOptions=[];
    if(!reason)for(const p of d.lubricationPoints){const owner=eq.get(p.equipmentId);if(!owner||!ids.has(owner.id)||outOf(owner)||owner.lineId!==e.lineId||owner.areaId!==e.areaId||['central_point','automatic_lubricator'].includes(p.category)||p.status==='retired'||p.status!=='confirmed'&&p.engineeringSources?.physical?.serviceAccessConfirmed!==true)continue;
     const direct=arr(tasks.get(p.id)).filter(t=>norm(t.approvalStatus)!=='disabled'&&['regrease','lubricant_apply','lubrication_service'].includes(t.activityType)&&!t.obsoleteByBearingPolicy&&!t.obsoleteByMotorPolicy);
     const reason=used.has(p.id)?'Уже связан с дозатором':direct.length?'Есть отдельное мероприятие подачи смазки — нужна индивидуальная сверка':'Если это фактический выход дозатора, подтвердите связь';
     outletOptions.push({id:p.id,name:p.name,code:code(owner),equipmentName:owner.name,blocked:used.has(p.id)||!!direct.length,reason});
    }
    if(!reason&&!outletOptions.some(p=>!p.blocked))reason='Нет доступных подтверждённых выходов в выбранной ветке. Сначала сверить физические места и ручные операции';
    row(e,c,c.id,[c.id],{outletOptions},reason);
   }
  }else for(const c of d.components){
   const e=eq.get(c.equipmentId);if(!e||!ids.has(e.id)||outOf(e)||c.status==='retired'||(kind==='gearboxes'?!['gearbox','motor_gearbox'].includes(c.candidateEquipmentType):c.candidateEquipmentType!=='motor'))continue;
   const ar=rowsMap.get('component:'+c.id),t=templates.get(c.id);let reason='';
   if(!validRow(ar)||c.engineeringDecision||kind==='motors'&&c.motorServiceSurvey)reason='Уже разобран, исключён или есть конфликт связей';
   else if(!t)reason='Требуется индивидуальная инженерная проверка';
   if(kind==='gearboxes'){
    const source=C().structuralText(c,e),h=C().resolve(source,'gearbox_oil'),entry=h.entry,td=entry?.technicalData||{},ld=entry?.lubricationData||{};
    const positionHint=C().inferGearboxMountingPosition([c.name,c.model,c.designation].filter(Boolean).join(' '));
    const fills=Object.keys(td.mountingFillLiters||{}).concat(Object.keys(td.mountingFillOptionsLiters||{})),positions=[...new Set(fills.length?fills:[...['M1','M2','M3','M4','M5','M6'],positionHint].filter(Boolean))];
    if(!reason&&(h.status!=='matched'||Number(h.confidence)<.95||entry?.sourceType!=='builtin'||!entry.sourceReference||td.recognitionOnly===true||/lifetime|long_life|confirm_execution|no_routine/i.test(ld.maintenancePolicy||'')))reason='OEM-исполнение, обслуживаемость или источник требуют штатной проверки';
    if(!reason&&[...new Set([...parents(e),...desc(e)])].some(x=>(points.get(x.id)||[]).some(p=>p.category==='gearbox_oil')))reason='Есть масляная полость в этой ветке — сверить физические места индивидуально';
    const data={oem:entry?[entry.manufacturer,entry.designation||entry.model].filter(Boolean).join(' '):'Не найден',oemId:entry?.id||'',oemSource:entry?.sourceReference||'',positionHint,positions,fillTable:td.mountingFillLiters||{},fillOptions:td.mountingFillOptionsLiters||{},fixedFillLiters:td.fixedFillLiters??null,fillVerificationRequired:td.fillVerificationRequired===true};
    row(e,c,c.id,[key(c),entry?.id||''],data,reason);
   }else{
    const h=W.LubricaMotorCalculator.calculate({motorText:[c.manufacturer,c.name,c.model,e.manufacturer,e.name].filter(Boolean).join(' ')}),p=h.profile||{};
    if(!reason&&(points.get(e.id)||[]).some(p=>p.category==='bearing'&&!p.fanLubrication&&(!p.componentBinding?.sourceComponentId||p.componentBinding?.sourceComponentId===c.id||W.LubricaMotorUI?.motorContext?.(p,d))))reason='Есть опоры двигателя — сверить существующую схему';
    row(e,c,c.id,[key(c),norm(p.manufacturer),norm(p.model),norm(p.family),norm(p.frame)],{oem:[p.manufacturer,p.model||p.family,p.frame].filter(Boolean).join(' '),policy:h.policy||'',rpmHint:h.rpm??null},reason);
   }
  }
  // More than one ready asset of one group inside one machine is ambiguous for
  // a bulk action. Keep the records visible, but do not infer multiple cavities.
  const groupsMap=new Map();for(const r of rows){let g=groupsMap.get(r.signature);if(!g){g={signature:r.signature,kind,name:r.name,rows:[],ready:0,blocked:0};groupsMap.set(r.signature,g)}g.rows.push(r);}
  for(const g of groupsMap.values()){
   const count=new Map();for(const r of g.rows)if(r.status==='ready')count.set(r.equipmentId,(count.get(r.equipmentId)||0)+1);
   for(const r of g.rows)if(r.status==='ready'&&count.get(r.equipmentId)>1){r.status='blocked';r.reason='Несколько однотипных ТМЦ в машине — подтвердить отдельные физические места индивидуально';r.template=null;}
   g.ready=g.rows.filter(r=>r.status==='ready').length;g.blocked=g.rows.length-g.ready;g.rows.sort((a,b)=>(a.status==='ready'?-1:1)-(b.status==='ready'?-1:1)||a.code.localeCompare(b.code));
  }
  const groups=[...groupsMap.values()].sort((a,b)=>b.ready-a.ready||b.rows.length-a.rows.length||a.name.localeCompare(b.name));
  return{ok:true,kind,scope,groups,rows,summary:{records:rows.length,groups:groups.length,ready:rows.filter(r=>r.status==='ready').length,blocked:rows.filter(r=>r.status==='blocked').length}};
 }catch(e){return{ok:false,errors:[txt(e.message||e)]};}
}
function prepareRequests(d,input={}){
 const report=catalog(d,input.scope,input.kind);if(!report.ok)throw Error(report.errors.join('; '));
 const group=report.groups.find(g=>g.signature===input.signature),target=arr(input.targets),ref=txt(input.reference),reason=txt(input.reason),config=input.config||{};
 if(!group||!target.length||target.length>12||new Set(target.map(t=>t.id)).size!==target.length)throw Error('Выберите от 1 до 12 различных агрегатов одной точной группы.');
 if(input.confirmed!==true||ref.length<8||reason.length<8||target.some(t=>t.confirmed!==true))throw Error('Подтвердите фактическую конструкцию каждого агрегата и укажите документ/осмотр.');
 if(['central','oscillating'].includes(input.kind)&&target.length!==1)throw Error('Соединения и выходы дозатора подтверждаются для одной физической системы.');
 if(target.length>1&&(positive(config.quantity)||arr(config.sides).some(s=>positive(s.plateDoseG)||positive(s.plateIntervalHours))))throw Error('Индивидуальные нормы таблички/документа не распространяются на группу. Обработайте агрегат отдельно.');
 const requests=[];
 for(const t of target){const r=group.rows.find(x=>x.id===t.id);if(!r||r.status!=='ready'||!r.template)throw Error('Агрегат вне текущей группы, области или уже обработан: '+t.id);
  const x={...copy(r.template),confirmed:true,physicalConfirmed:true,reason,sourceReference:ref};
  if(input.kind==='gearboxes'){
   const pos=txt(config.mountingPosition).toUpperCase(),activities=arr(config.activities),location=txt(config.location),feed=txt(config.feedMethod);
   if(!pos||!r.positions.includes(pos)||config.mountingConfirmed!==true||config.oilBathConfirmed!==true||!location||!feed||!activities.length)throw Error('Подтвердите отдельную масляную полость, пробки, монтажное положение и операции.');
   x.mountingPosition=pos;x.mountingPositionConfirmed=true;x.oilBathConfirmed=true;x.serviceAccessConfirmed=true;x.location=location;x.feedMethod=feed;x.activities=activities;x.norms={};
   if(positive(config.quantity)){if(!activities.includes('oil_change')||txt(config.quantityReference).length<8||config.quantityConfirmed!==true)throw Error('Укажите подтверждённый объём замены и отдельный источник.');x.norms.oil_change={quantity:{value:Number(config.quantity),unit:'л',sourceReference:txt(config.quantityReference)}};}
  }else if(input.kind==='fans'){
   x.driveType=txt(config.driveType);x.directOnMotorShaft=x.driveType==='DIRECT_MOTOR_SHAFT';x.bearingArrangementType=x.directOnMotorShaft?'NO_SEPARATE_FAN_BEARINGS':txt(config.arrangement);x.housings=[];
   if(x.directOnMotorShaft){if(!x.motorAssetId||config.noSeparateConfirmed!==true)throw Error('Подтвердите рабочее колесо непосредственно на валу указанного двигателя.');}
   else{
    const count=x.bearingArrangementType==='TWO_SEPARATE_SUPPORTS'?2:x.bearingArrangementType==='MULTI_BEARING_BLOCK'?1:0;
    if(!count||arr(config.housings).length!==count)throw Error('Подтвердите полную схему корпусов вентилятора.');
    if(config.reitz===true&&(!r.reitz||config.operatingConfirmed!==true||!positive(config.rpm)||txt(config.temperatureC)===''||!Number.isFinite(Number(config.temperatureC))||txt(config.operatingSource).length<8))throw Error('REITZ: подтвердите применимость KXE, фактические обороты, температуру и источник для каждого агрегата.');
    x.housings=config.housings.map(h=>{
     const rawMarking=txt(h.rawMarking),family=W.LubricaFanBearingArrangement.normalizeFamily(rawMarking),zones=arr(h.zones),n=Number(h.portCount),fixed=W.LubricaFanBearingArrangement.defaultPortCount(family);
     if(!rawMarking||!Number.isInteger(n)||n<1||n>20||zones.length!==n||fixed!=null&&fixed!==n||h.accessConfirmed!==true)throw Error('Подтвердите фактическое число маслёнок и доступ к каждому каналу.');
     const zs=zones.map((z,i)=>{const marks=arr(z.bearings).map(txt).filter(Boolean);if(!marks.length||marks.some(physicalClosed)||!txt(z.feedMethod))throw Error('Укажите фактические обслуживаемые подшипники и канал подачи; закрытые исполнения требуют штатного разбора.');
      const out={portIndex:i+1,internalBearings:marks,feedMethod:txt(z.feedMethod),serviceAccessConfirmed:true,sourceReference:ref,norms:{}};
      if(config.reitz===true)out.oemInput={confirmed:true,applicationConfirmed:true,method:'reitz_kxe_zlg',rpm:Number(config.rpm),temperatureC:Number(config.temperatureC),sourceReference:txt(config.operatingSource)};
      return out;
     });
     return{rawMarking,family,position:txt(h.position),customPosition:txt(h.customPosition),lubricationPortCount:n,internalBearings:zs.flatMap(z=>z.internalBearings),lubricationZones:zs};
    });
   }
  }else if(input.kind==='oscillating'){
   const O=W.LubricaOscillatingLinkageArrangement,els=arr(config.elements),labels=new Set();
   if(config.physicalCountConfirmed!==true||config.uniquePhysicalConfirmed!==true||els.length!==x.elements.length||new Set(els.map(a=>a.key)).size!==els.length)throw Error('Подтвердите полный состав, число соединений и отсутствие повторного учёта одного шарнира.');
   x.reportedCount=Number(config.reportedCount);x.physicalCountConfirmed=true;
   x.elements=x.elements.map(orig=>{const z=els.find(a=>a.key===orig.key),cs=arr(z?.connections);if(!cs.length||cs.length>30||cs.some(c=>c.type==='no_connection')&&cs.length!==1)throw Error('Для каждого элемента укажите реальные соединения или отсутствие соединения.');
    return {...orig,connections:cs.map((c,i)=>{const label=txt(c.label),def=O.CONNECTION_TYPES[c.type];if(!label||!def||def.legacy||c.type==='unknown'||c.confirmed!==true)throw Error('Не подтверждено соединение '+orig.name);
     const o={key:'p'+(i+1),label,type:c.type,componentId:'',sourceReference:ref,serviceAccessConfirmed:false,feedMethod:'',norms:{}};
     if(def.category){if(labels.has(norm(label)))throw Error('Физическое место повторяется у нескольких элементов: '+label);labels.add(norm(label));if(!arr(x.serviceCandidates).some(v=>v.id===c.componentId)||!txt(c.feedMethod))throw Error('Укажите обслуживаемый ТМЦ и доступ для '+label);o.componentId=c.componentId;o.feedMethod=txt(c.feedMethod);o.serviceAccessConfirmed=true;}
     return o;})};});
   const total=x.elements.reduce((n,a)=>n+a.connections.length,0);if(!Number.isInteger(x.reportedCount)||total!==x.reportedCount||total>150||!labels.size)throw Error('Число записей соединений не совпадает с подтверждённым числом либо нет обслуживаемых соединений.');
  }else if(input.kind==='central'){
   const outlets=arr(config.outlets),count=Number(config.outletCount),available=new Map(arr(r.outletOptions).map(v=>[v.id,v]));
   if(config.supplyConfirmed!==true||config.commonDoseConfirmed!==true||config.serviceAccessConfirmed!==true||config.intervalConfirmed!==true||!txt(config.location)||!txt(config.feedMethod)||!positive(config.meteringDoseMl)||!Number.isInteger(count)||count<1||count>250||outlets.length!==count)throw Error('Подтвердите доступ к системе, дозу на выход за цикл, фактическое число выходов и периодичность контроля.');
   if(!positive(config.intervalValue)||!['hours','days','months'].includes(config.intervalUnit)||txt(config.intervalReference).length<8)throw Error('Укажите отдельный источник периодичности проверки подачи.');
   if(new Set(outlets.map(o=>o.pointId)).size!==count||new Set(outlets.map(o=>norm(o.portId))).size!==count)throw Error('Один выход и одна физическая точка учитываются только один раз.');
   Object.assign(x,{location:txt(config.location),feedMethod:txt(config.feedMethod),serviceAccessConfirmed:true,supplyConfirmed:true,commonDoseConfirmed:true,meteringDoseMl:Number(config.meteringDoseMl),outletCount:count,interval:{value:Number(config.intervalValue),unit:config.intervalUnit,sourceReference:txt(config.intervalReference)},outlets:outlets.map(o=>{const p=available.get(o.pointId);if(!p||p.blocked||o.confirmed!==true||!positive(o.requiredMlPerCycle)||!/^[A-Za-z0-9_-]{1,60}$/.test(txt(o.portId)))throw Error('Не подтверждён отдельный выход или обнаружено дублирование подачи: '+txt(o.portId));return{portId:txt(o.portId),pointId:o.pointId,requiredMlPerCycle:Number(o.requiredMlPerCycle),physicalConfirmed:true,sourceReference:ref};})});
  }else{
   if(arr(config.sides).length!==2||new Set(config.sides.map(s=>s.side)).size!==2)throw Error('Подтвердите обе стороны DE/NDE отдельно.');
   x.sides=config.sides.map(s=>{
    if(!['DE','NDE'].includes(s.side)||!['serviceable','not_serviceable'].includes(s.state)||s.confirmed!==true)throw Error('Укажите состояние и подтвердите сторону '+s.side);
    const p={side:s.side,state:s.state,designation:txt(s.designation),sourceReference:ref,feedMethod:txt(s.feedMethod),serviceAccessConfirmed:s.state==='serviceable',nippleConfirmed:s.state==='serviceable',input:{},norms:{}};
    if(s.state==='not_serviceable'){if(s.noServiceConfirmed!==true)throw Error('Подтвердите отсутствие планового досмазывания по исполнению и OEM-документу.');return p;}
    if(!p.designation||physicalClosed(p.designation)||!p.feedMethod||!positive(s.rpm)||!['ball','roller'].includes(s.bearingType)||txt(s.operatingSource).length<8)throw Error('Укажите точную маркировку, подачу, обороты, тип и источник для '+s.side);
    p.input={rpm:Number(s.rpm),bearingType:s.bearingType,operatingSource:txt(s.operatingSource),normalConditionsConfirmed:s.normalConditionsConfirmed===true};
    if(positive(s.plateDoseG)||positive(s.plateIntervalHours)){if(!positive(s.plateDoseG)||!positive(s.plateIntervalHours)||txt(s.plateSource).length<8||s.plateConfirmed!==true)throw Error('Подтвердите индивидуальную табличку: доза, интервал, источник.');Object.assign(p.input,{plateDoseG:Number(s.plateDoseG),plateIntervalHours:Number(s.plateIntervalHours),plateSource:txt(s.plateSource),plateGrease:txt(s.plateGrease)});}
    return p;
   });
  }
  requests.push({kind:input.kind,item:x,lineId:r.lineId,areaId:r.areaId});
 }
 return requests;
}
function preview(d,input){try{return B().previewSpecialSeries(d,prepareRequests(d,input));}catch(e){return{ok:false,errors:[txt(e.message||e)]};}}
async function previewAsync(d,input,onProgress){try{return await B().previewSpecialSeriesAsync(d,prepareRequests(d,input),onProgress);}catch(e){return{ok:false,errors:[txt(e.message||e)]};}}
W.LubricaSpecialRecovery=Object.freeze({KINDS,catalog,preview,previewAsync,commit:p=>B().commit(p)});
})(window);
