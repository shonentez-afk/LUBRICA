(function(global){
'use strict';
const C=global.LubricaStructureContext;const D=global.LubricaStructureDetail=global.LubricaStructureDetail||{};
  function renderDetail(d){
    const box=document.getElementById('structureDetail');if(!box)return;
    const x=C.entity(d);
    if(C.selected.type==='project'||!x){box.innerHTML=`<div class="structure-detail-head"><span class="eyebrow">СТРУКТУРА</span><h2>${C.esc((d.plants||[])[0]?.name||d.project?.name||'Новая база')}</h2></div><div class="structure-detail-body"><p>Выберите объект в дереве или создайте новый элемент структуры.</p><div class="structure-tip"><b>Правило структуры</b><span>Завод → линия → участок → оборудование → узел → точка смазки → мероприятие.</span></div></div>`;return}
    let rows=[];
    if(C.selected.type==='plant')rows=[['Код',x.code],['Описание',x.description],['Источник',x.origin||'ручное добавление']];
    if(C.selected.type==='line')rows=[['Завод',C.byId(d.plants,x.plantId)?.name||'—'],['Код',x.code],['Источник',x.origin||'импорт/legacy']];
    if(C.selected.type==='area')rows=[['Линия',C.byId(d.lines,x.lineId)?.name],['Код',x.code]];
    if(C.selected.type==='equipment'){const compCount=(d.components||[]).filter(c=>c.equipmentId===x.id).length;rows=[['Участок',C.byId(d.areas,x.areaId)?.name||'—'],['Родительское оборудование',C.byId(d.equipment,x.parentEquipmentId)?.name||'—'],['Внешний код',x.externalCode],['Тип',C.equipmentTypeLabel(x.equipmentType)],['Производитель',x.manufacturer],['Модель',x.model],['Компонентов ТМЦ',compCount],['Источник',x.sourceFile||x.source||'—'],['Статус',x.status]];}
    if(C.selected.type==='component'){const parent=C.byId(d.equipment,x.equipmentId);rows=[['Позиция / оборудование',parent?.name||'—'],['Внешний код',x.externalCode],['Роль в карте смазок',x.candidateEquipmentType==='fan'?'Сам вентилятор':x.candidateEquipmentType==='motor'?'Электродвигатель':'ТМЦ'],['Производитель',x.manufacturer],['Источник',x.sourceFile||'—'],['Статус',x.status],['Статус инженерной проверки',x.candidateState||'—']];}
    if(C.selected.type==='node')rows=[['Оборудование',C.byId(d.equipment,x.equipmentId)?.name],['Обозначение',x.componentDesignation],['Количество',x.quantity]];
    if(C.selected.type==='lubricationPoint')rows=[['Оборудование',C.byId(d.equipment,x.equipmentId)?.name],['Узел',C.byId(d.nodes,x.nodeId)?.name||'—'],['Категория',C.pointContextLabel(d,x)],['Позиция',x.positionLabel],['Способ подачи',x.feedMethod],['Статус',x.status]];
    if(C.selected.type==='task'){const lp=C.byId(d.lubricationPoints,x.lubricationPointId),eq=lp&&C.byId(d.equipment,lp.equipmentId),node=lp&&C.byId(d.nodes,lp.nodeId);rows=[['Точка смазки',`${lp?.legacyId||lp?.id||'—'} · ${lp?.name||'—'}`],['Оборудование',eq?.name||'—'],['Узел',node?.name||'—'],['Операция',x.operation],['Материал',x.materialName||'—'],['Периодичность',x.schedule?.legacyText||'—'],['Количество',`${x.quantity?.approved||'—'} ${x.quantity?.unit||''}`]];}
    const isComponent=C.selected.type==='component';
    const unbound=isComponent&&!C.byId(d.equipment,x.equipmentId);
    if(unbound)rows.push(['Исходная ссылка на оборудование',x.equipmentId||'Отсутствует']);
    const unboundNote=unbound?'<section class="recovery-note" data-unbound-component><b>Конфликт связей: оборудование не найдено</b><p>Сверьте владельца в первоисточнике и восстановите привязку. Точка смазки и групповое инженерное решение недоступны до уточнения.</p></section>':'';
    const childLabel=C.selected.type==='task'?'Добавить мероприятие к этой точке':C.selected.type==='lubricationPoint'?'Добавить мероприятие':`Добавить: ${C.labels[C.defaultChildType(C.selected.type)]?.toLowerCase()||'элемент'}`;
    const isFan=!!(C.selected.type==='equipment'&&(x.equipmentType==='fan'||x.maintenanceEquipmentType==='fan'));
    const fanAssets=isFan?(global.LubricaFanBearingArrangement?.identifyAssets?.(d,x)||{}):{};
    const fanArrangement=isFan?(x.fanBearingArrangement||{}):{};
    const fanDriveLabel={DIRECT_MOTOR_SHAFT:'Прямой привод',COUPLING_DRIVE:'Через муфту',BELT_DRIVE:'Ременной привод',GEAR_DRIVE:'Через редуктор / передачу',OTHER:'Другая',UNKNOWN:'Не определена'}[fanArrangement?.driveType]||'Не определена';
    const fanBearingLabel={NO_SEPARATE_FAN_BEARINGS:'Отдельных подшипников вентилятора нет',TWO_SEPARATE_SUPPORTS:'Две раздельные опоры',MULTI_BEARING_BLOCK:'Совмещённый подшипниковый блок',CUSTOM_SUPPORT_ARRANGEMENT:'Другая / требует уточнения',UNKNOWN:'Не определена'}[fanArrangement?.bearingArrangementType]||'Не определена';
    const fanStatus=isFan?(x.fanBearingArrangementStatus||'UNRESOLVED'):'';
    const fanAction=isFan?'<button class="btn secondary" data-fan-arrangement>Открыть конструктор</button>':'';
    const fanCard=isFan?`<section class="structure-arrangement-card fan-structure-card"><div class="structure-arrangement-copy"><span class="eyebrow">КОНСТРУКЦИЯ ВЕНТИЛЯТОРА</span><b>Фактическая комплектация</b><p>Привод: ${C.esc(fanDriveLabel)} · Подшипниковая схема: ${C.esc(fanBearingLabel)}</p><small>Вентилятор: ${C.esc(fanAssets.fan?.name||fanArrangement?.fanRawDesignation||'не распознан')} · Электродвигатель: ${C.esc(fanAssets.motor?.name||fanArrangement?.motorRawDesignation||'не распознан')} · Статус: ${C.esc(fanStatus)}</small></div>${fanAction}</section>`:'';
    const classifier=global.LubricaClassifier;
    const conveyorClassified=C.selected.type==='equipment'&&classifier?.classifyEquipment?classifier.classifyEquipment(d,{...x,maintenanceCandidateState:null}):null;
    const conveyorTemplate=conveyorClassified?.maintenanceTemplate||x.maintenanceTemplate||null;
    const isConcreteConveyor=!!(C.selected.type==='equipment'&&conveyorTemplate?.id==='conveyor_arrangement'&&!classifier?.isConveyorGroup?.(d,x)&&!classifier?.isConveyorAncillary?.(x));
    const conveyorEvidence=isConcreteConveyor?(conveyorTemplate.evidence||classifier?.conveyorEvidence?.(d,x)||null):null;
    const conveyorAssembly=isConcreteConveyor?(conveyorEvidence?.assembly||classifier?.conveyorAssembly?.(d,x)):null;
    const conveyorAssemblyList=conveyorAssembly?.children?.length?
      '<div class="conveyor-evidence-grid">'+conveyorAssembly.children.map(ch=>
        '<div class="conveyor-evidence-card"><header><b>'+C.esc(ch.label)+'</b></header>'+
        '<p>'+C.esc(ch.name)+' · '+C.esc(ch.externalCode||ch.id)+'</p>'+
        '<button type="button" class="btn secondary" data-conveyor-child-id="'+C.esc(ch.id)+'">Конструктор</button></div>'
      ).join('')+'</div>':'';
    const conveyorSubtypeStatus=isConcreteConveyor?(x.confirmedConveyorSubtype&&x.confirmedConveyorSubtype!=='unknown'
      ?'Тип указан инженером; полнота физической схемы требует проверки'
      :'Подтип определён предварительно; необходимо подтвердить'):'';
    const conveyorAction=isConcreteConveyor?'<button class="btn secondary" data-conveyor-arrangement>Открыть конструктор</button>':'';
    const conveyorCard=isConcreteConveyor?`<section class="structure-arrangement-card conveyor-structure-card"><div class="structure-arrangement-copy"><span class="eyebrow">КОНСТРУКЦИЯ КОНВЕЙЕРА</span><b>Состав и источники</b><p>${C.esc(conveyorTemplate.summary||'Проверить фактические обслуживаемые узлы конвейера.')}</p><small>${C.esc(conveyorSubtypeStatus)} · ${Number(conveyorEvidence?.count||0)} кандидатов ТМЦ в связанной конструкции · ${Number(conveyorEvidence?.assets?.length||0)} связанных приводов · виртуальные опоры не создаются</small>${conveyorAssemblyList}</div>${conveyorAction}</section>`:'';
    const rotatingType=C.selected.type==='equipment'?(x.maintenanceEquipmentType||x.equipmentType):null;
    const isRotating=!!(C.selected.type==='equipment'&&global.LubricaRotatingArrangement?.ROTATING_TYPES?.has?.(rotatingType));
    const rotatingEvidence=isRotating?global.LubricaRotatingArrangement?.evidence?.(d,x,x,'equipment'):null;
    const rotatingSaved=isRotating?(x.rotatingArrangement?.version==='1.0.33.79'&&x.rotatingArrangement?.status==='CONFIRMED'?x.rotatingArrangement:null):null;
    const rotatingCard=isRotating?`<section class="structure-arrangement-card rotating-structure-card"><div class="structure-arrangement-copy"><span class="eyebrow">КОНСТРУКЦИЯ ВРАЩАЮЩЕГОСЯ УЗЛА</span><b>Фактическая схема опор</b><p>${rotatingSaved?.supportCount?`Подтверждено обслуживаемых опор: ${Number(rotatingSaved.supportCount)}`:`Найдено подшипниковых ТМЦ: ${Number(rotatingEvidence?.count||0)} · число обслуживаемых опор требует подтверждения`}</p><small>Точки именуются по физическому месту; ТМЦ хранится отдельно. Виртуальные подшипники не создаются автоматически.</small></div><button class="btn secondary" data-rotating-arrangement>Открыть конструктор</button></section>`:'';
    const isSaw=!!(C.selected.type==='equipment'&&global.LubricaSawCutArrangement?.isSaw?.(x));
    const sawEvidence=isSaw?global.LubricaSawCutArrangement?.inventory?.(d,x.id):null;
    const sawCard=isSaw&&sawEvidence?`<section class="structure-arrangement-card saw-structure-card"><div class="structure-arrangement-copy"><span class="eyebrow">ПИЛЫ · РЕЗКА · КАРЕТКИ</span><b>Фактический состав и опоры</b><p>${Number(sawEvidence.sourceCount||0)} исходных ТМЦ · ${Number(sawEvidence.existingPoints||0)} уже связанных точек · ${Number(sawEvidence.kinds.bearing||0)} подшипниковых ТМЦ</p><small>Подшипник без точного места и доступа, закрытый подшипник и направляющая без OEM не создают автоматическую досмазку. Дочерние машины сохраняют собственные точки.</small></div><button class="btn secondary" data-saw-arrangement>Открыть конструктор</button></section>`:'';
    const isOscillating=!!(C.selected.type==='equipment'&&(x.maintenanceEquipmentType==='oscillating_mechanism'||x.equipmentType==='oscillating_mechanism'||x.maintenanceTemplate?.id==='oscillating_linkage'));
    const oscillatingEvidence=isOscillating?global.LubricaOscillatingLinkageArrangement?.evidence?.(d,x):null;
    const oscillatingSaved=isOscillating?x.oscillatingArrangement:null;
    const oscillatingSummary=isOscillating?(oscillatingSaved?.status==='CONFIRMED'?`Конструкция подтверждена · точек: ${Number(oscillatingSaved?.createdPointIds?.length||0)}`:`Найдено элементов механизма: ${Number(oscillatingEvidence?.elements?.length||0)} · требуется подтверждение соединений`):'';
    const oscillatingCard=isOscillating?`<section class="structure-arrangement-card oscillating-structure-card"><div class="structure-arrangement-copy"><span class="eyebrow">КОНСТРУКЦИЯ СИСТЕМЫ КАЧАНИЯ</span><b>Фактические соединения и опоры</b><p>${C.esc(oscillatingSummary)}</p><small>Шатун, тяга, ось, компенсатор и кронштейн сами по себе не создают точку. Точки появляются только для подтверждённых обслуживаемых элементов.</small></div><button class="btn secondary" data-oscillating-arrangement>Открыть конструктор</button></section>`:'';
    const isPP53736=!!(C.selected.type==='equipment'&&global.LubricaPP53736Arrangement?.isCorrugator?.(x));
    const pp53736Summary=isPP53736?global.LubricaPP53736Arrangement?.summary?.(d,x):null;
    const pp53736Cfg=isPP53736?(x.pp53736Configuration||{}):{};
    const pp53736Card=isPP53736?`<section class="structure-arrangement-card pp53736-structure-card"><div class="structure-arrangement-copy"><span class="eyebrow">КОНСТРУКЦИЯ ГОФРИРОВЩИКА-ПОДПРЕССОВЩИКА</span><b>Izoteh PP-53736 · машинный OEM-профиль</b><p>${pp53736Cfg.confirmedAt?`Конфигурация сохранена · точек: ${Number(pp53736Cfg.createdPointIds?.length||0)}`:`Найдено приводных агрегатов: ${Number(pp53736Summary?.gearboxes||0)} · подшипниковых ТМЦ: ${Number(pp53736Summary?.bearings||0)}`}</p><small>8 цепей 12-B2 · 4 винта подъёмника · R77/S37 подтверждаются инженером · фактические ТМЦ имеют приоритет.</small></div><button class="btn secondary" data-pp53736-arrangement>Открыть конструктор</button></section>`:'';
    const componentAction=!unbound&&isComponent&&x.candidateEquipmentType==='fan'?'<button class="btn secondary" data-component-fan>Конструкция вентилятора</button>':!unbound&&isComponent&&x.candidateEquipmentType==='motor'?'<button class="btn secondary" data-component-motor>Подшипники электродвигателя</button>':'';
    const normalActions=isComponent?'':`<button class="btn secondary" data-edit>Изменить</button><button class="btn ghost" data-child>${C.esc(childLabel)}</button><button class="btn ghost danger" data-delete>Удалить</button>`;
    box.innerHTML=`<div class="structure-detail-head"><span class="eyebrow">${C.labels[C.selected.type].toUpperCase()}</span><h2>${C.esc(x.name||x.operation||x.id)}</h2><small>${C.esc(x.id)}</small></div><div class="structure-detail-body">${rows.map(r=>`<div class="detail-kv"><span>${r[0]}</span><b>${C.esc(r[1]||'—')}</b></div>`).join('')}${unboundNote}${fanCard}${conveyorCard}${rotatingCard}${sawCard}${oscillatingCard}${pp53736Card}<div class="structure-detail-actions">${normalActions}${componentAction}</div></div>`;
    const editBtn=box.querySelector('[data-edit]');if(editBtn)editBtn.onclick=()=>C.selected.type==='lubricationPoint'?global.LubricaPointWizard.open(x):global.LubricaEntityDialogs.open(C.selected.type,x);const fanBtn=box.querySelector('[data-fan-arrangement]');if(fanBtn)fanBtn.onclick=()=>global.LubricaFanBearingArrangement?.open?.(x.id);const conveyorBtn=box.querySelector('[data-conveyor-arrangement]');if(conveyorBtn)conveyorBtn.onclick=()=>global.LubricaCandidateFinalizer?.open?.('equipment',x.id);box.querySelectorAll('[data-conveyor-child-id]').forEach(btn=>btn.onclick=()=>{const id=btn.getAttribute('data-conveyor-child-id');if(conveyorAssembly?.children?.some(ch=>ch.id===id))global.LubricaCandidateFinalizer?.open?.('equipment',id)});const sawBtn=box.querySelector('[data-saw-arrangement]');if(sawBtn)sawBtn.onclick=()=>global.LubricaSawCutArrangement?.open?.(x.id);const rotatingBtn=box.querySelector('[data-rotating-arrangement]');if(rotatingBtn)rotatingBtn.onclick=()=>global.LubricaRotatingArrangement?.open?.('equipment',x.id);const oscillatingBtn=box.querySelector('[data-oscillating-arrangement]');if(oscillatingBtn)oscillatingBtn.onclick=()=>global.LubricaOscillatingLinkageArrangement?.open?.(x.id);const pp53736Btn=box.querySelector('[data-pp53736-arrangement]');if(pp53736Btn)pp53736Btn.onclick=()=>global.LubricaPP53736Arrangement?.open?.(x.id);
    const childBtn=box.querySelector('[data-child]');if(childBtn)childBtn.onclick=()=>{const child=C.defaultChildType(C.selected.type);child==='lubricationPoint'?global.LubricaPointWizard.open():global.LubricaEntityDialogs.open(child,null)};
    const deleteBtn=box.querySelector('[data-delete]');if(deleteBtn)deleteBtn.onclick=()=>global.LubricaStructure?.deleteSelected?.();
    const componentFanBtn=box.querySelector('[data-component-fan]');if(componentFanBtn)componentFanBtn.onclick=()=>global.LubricaFanBearingArrangement?.open?.(x.equipmentId);
    const componentMotorBtn=box.querySelector('[data-component-motor]');if(componentMotorBtn)componentMotorBtn.onclick=()=>global.LubricaCandidateFinalizer?.open?.('component',x.id);
  }

D.render=renderDetail;
})(window);
