(function(global){
'use strict';
// R9: transaction coordinator. Does not replace OEM engines or existing constructors.
const arr=x=>Array.isArray(x)?x:[],text=x=>String(x??'').trim(),clone=x=>JSON.parse(JSON.stringify(x));
const norm=x=>text(x).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
const blank=x=>x==null||text(x)==='',positive=x=>!blank(x)&&Number.isFinite(Number(String(x).replace(',','.')))&&Number(String(x).replace(',','.'))>0;
const num=x=>positive(x)?Number(String(x).replace(',','.')):null;
// JSON object key order is not data; arrays remain ordered. This avoids false
// guard failures when reconciliation moves actualLibraryEntryId in a binding.
function eq(a,b){if(a===b)return true;if(!a||!b||typeof a!==typeof b||typeof a!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>eq(v,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&eq(a[k],b[k]));}
const byId=a=>new Map(arr(a).map(x=>[text(x.id),x]));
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
 ['BELT_PROFILE_PULLEY',/^шкив\s+(?:spz|spa|spb|spc)\s*\d/u,'Шкив стандартного ременного профиля: не самостоятельная точка; опоры проверяются отдельно.'],
 ['PASSIVE_FITTING',/^(?:фитинг|штуцер)\s+(?:прям|углов|резьбов|цангов|соединительн|переходн|быстросъемн)/u,'Пассивный фитинг: относится к контуру оборудования, а не к отдельному мероприятию смазки.'],
 ['PASSIVE_SEAL',/^(?:прокладка|кольцо)\s+(?:резинов|паронитов|уплотнительн|тефлонов|фторопластов|стопорн)/u,'Прокладка, уплотнение или стопорное кольцо — конструктивная позиция.'],
 ['DRIVE_ELECTRONICS',/^преобразователь\s+(?:частот|частоты|напряжения|сигнала)/u,'Электронный преобразователь не является самостоятельным смазываемым местом.'],
 ['STATIC_PIPE',/^(?:труба|трубка)\s+(?:стальн|нержавеющ|медн|полиамидн|пневматическ)/u,'Пассивный трубопровод — часть системы, обслуживаемые агрегаты учитываются отдельно.'],
 ['STATIC_FIXING',/^(?:скоба\s+монтажн|штифт\s+стопорн|пластина\s+фиксирующ|рамка\s+фильтра|лапа\s+монтажн|замок\s+для\s+цепи)/u,'Крепление или элемент сборки: не самостоятельная точка; обслуживаемая пара учитывается отдельно.'],
 ['CUTTING_TOOL',/^(?:пила\s+(?:дисковая|ленточная)\s+(?:тип|classic|\d)|нож\s+(?:гильотины|hss|встречный)|нож\s+\d)(?:\s|$)/u,'Режущий инструмент: не отдельная точка смазки; привод и опоры станка учитываются отдельно.'],
 ['STATIC_MOUNT',/^(?:фланец\s+монтажн|плита\s+(?:монтажн|для\s+блочного\s+монтажа)|крышка\s+торцевая|держатель\s+(?:углового\s+)?ножа)/u,'Монтажная деталь или торцевая крышка — часть конструкции.'],
 ['FABRIC_COMPENSATOR',/^компенсатор\s+(?:тканев|резиновый\s+фланцевый)/u,'Гибкий компенсатор трубопровода: не самостоятельная точка.'],
 ['FIXING_RING',/^кольцо\s+(?:фиксирующ|or\/nbr|o-ring)/u,'Фиксирующее или уплотнительное кольцо — часть сборки.'],
 ['CHAIN_SPROCKET',/^звезда\s+цепная(?:\s|$)/u,'Звёздочка учитывается в составе цепной передачи; смазка цепи и опор проверяется отдельно.'],
 ['PASSIVE_CONTROL',/^(?:катушка\s+электромагнитная|магнит\s+позиционный|тэн|стеклоткань)(?:\s|$)/u,'Электрическая или неподвижная технологическая деталь — конструктивный контекст.'],
 ['PASSIVE_INSTRUMENT',/^(?:манометр|реле\s+давления|глушитель|ресивер\s+воздушный)(?:\s|$)/u,'Пассивная контурная позиция: не отдельная смазываемая опора.'],
 ['STATIC_PROCESS',/^(?:стенка\s+(?:внутренняя|наружная)|футеровка\s+сифона|фурма|насадка\s+фурмы|изложница|вкладыш\s+для\s+выпуска\s+железа|крепежный\s+фланец|кронштейны\s+консольные|отверстие\s+для\s+измерений|подключение\s+к\s+отсосу|решетка\s+bl\.|балка\s+амортизационная\s+remaslide)(?:\s|$)/u,'Неподвижная технологическая или монтажная деталь; обслуживаемые подвижные узлы учитываются отдельно.'],
 ['STATIC_ELECTRICAL',/^(?:электронагреватель|энкодер|указатель\s+уровня|поплавок\s+для|коробка\s+распределительная|усилитель\s+нормирующий|лампа\s+сигнальная|батарея|термометр\s+бесконтактный|термостат|индикатор\s+загрязнения|расходомер|излучатель\s+(?:lt120|осги)|приемник\s+lr120)(?:\s|$)/u,'Измерительный, сигнальный или электрический элемент: не самостоятельная точка смазки.'],
 ['STATIC_AUXILIARY',/^(?:прокладка\s+фетр|защита\s+от\s+проворачивания|планка\s+полиуретановая|планка\s+для\s+кулачков|штифт\s+зажимной|пластина\s+ножевая|вставка\s+перед\s+ножом|упор\s+ножа\s+резиновый|контрнож\s+резиновый|хомут\s+червячный|заглушка|емкость\s+для\s+клея|пила\s+ленточная\s+\d|нож\s+\d|набор\s+торцевых\s+плит|модуль\s+3hac)(?:\s|$)/u,'Пассивная деталь или инструмент; отдельное обслуживание подвижных узлов сохраняется.'],
 ['STATIC_IDENTIFIED',/^(?:приемник\s+lr120tb45|излучатель\s+lt120tb45|магнит\s+btl5-f-|модуль\s+3hac\d|пила\s+ленточная\s+\d|нож\s+\d|решетка\s+bl\.\d)/u,'Идентифицированная измерительная, электрическая или сменная режущая деталь; не отдельная точка периодической смазки.'],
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
 const native=global.LubricaClassifier?.classifyComponentText?.(c.name,c.componentType);if(native?.state==='excluded'&&native.confidence===1)return null;
 const r=contextRule(c);if(r)return {...c,candidateState:'review',candidateKind:'equipment_context',candidateCategory:null,candidateEquipmentType:null,candidateLabel:'Конструктивный контекст',candidateReason:r.reason,r9Rule:r.id};
 const n=norm(c.name);
 if(/^(?:ролик|роликоопора)(?:\s|$)/u.test(n))return {...c,candidateState:'review',candidateKind:'equipment_template',candidateEquipmentType:'roller',candidateCategory:null,candidateLabel:'Ролик / опора',candidateReason:'Проверить обслуживаемость и фактические подшипники ролика; количество опор не выводится из строки ТМЦ.'};
 const hint=(label,reason,category=null)=>({...c,candidateState:'review',candidateKind:category?'point':'review',candidateCategory:category,candidateEquipmentType:null,candidateLabel:label,candidateReason:reason});
 if(/^(?:пневмоцилиндр|гидроцилиндр|привод\s+пневматический)(?:\s|$)/u.test(n))return hint('Цилиндр / привод','Уточнить OEM (сухая работа или подача масла); отдельно проверить фактические шарниры крепления, не смазывать шток по умолчанию.');
 if(/^(?:клапан|распределитель|дроссель|регулятор|маслораспылитель|фильтр|фильтр-регулятор|блок\s+подготовки\s+воздуха)(?:\s|$)/u.test(n))return hint('Арматура / контур','Уточнить назначение контура, требование OEM к смазке; не считать масло в системе отдельной дозой на арматуру.');
 if(/^(?:головка\s+вилочн|головка\s+вилкообразн|головка\s+шарнирн)/u.test(n))return hint('Шарнирное соединение','Проверить палец, материал пары, обслуживаемость и наличие канала подачи.','joint');
 if(/^(?:винт\s+ходовой|винт\s+с\s+трапецеидальной\s+резьбой)/u.test(n))return hint('Ходовой винт','Уточнить конструкцию гайки, подачу, рабочий ход и OEM-норму; не считать ШВП без подтверждения.','screw');
 if(/^(?:заслонка|натяжитель|зажим|демпфер|амортизатор|компенсатор|опора|стойка|головка|колесо|шнек|привод|шкив|щетка)(?:\s|$)/u.test(n))return hint('Механический узел','Проверить физические подвижные соединения, маркировку опор и доступ к смазке; количество мест не выводить из строки ТМЦ.');
 if(/^(?:фланец|кольцо|фитинг|штуцер|трубка|труба|соединение|соединитель|форсунка|диск|обруч|плита|крышка|держатель|скребок|подложка|ламель|лоток|рукав|теплообменник|горелка)(?:\s|$)/u.test(n))return hint('Деталь / часть системы','Проверить, является ли позиция пассивной деталью или частью обслуживаемого узла. Не создавать отдельную точку по одному наименованию.');
 if(/^рейка\s+зубчатая/u.test(n))return hint('Зубчатая передача','Уточнить открытую пару зубьев, материал, дозу и реальный способ смазки.','open_gear');
 if(/^цапфа\s+поворотная/u.test(n))return hint('Поворотная цапфа','Проверить обслуживаемый шарнир, материал пары и канал подачи.','joint');
 if(global.LubricaAutomaticLubricator?.isLagd(c.name))return hint('Одноточечный лубрикатор SKF LAGD','Уточнить фактическую точку подачи, точное исполнение, смазку и настройку. Использовать отдельный профиль.','automatic_lubricator');
 if(/^лубрикатор(?:\s|$)/u.test(n))return hint('Система подачи смазки','Уточнить модель, ёмкость, число подключённых физических точек и цикл подачи; не дублировать обслуживаемые точки.');
 if(/^(?:рельс|каретка)(?:\s|$)/u.test(n))return hint('Линейный механизм','Уточнить пару трения, количество обслуживаемых кареток, способ подачи и OEM.','guide');
 if(/^шарик\s*винтовая\s+пара/u.test(n))return hint('Шарико-винтовая пара','Уточнить модель, число гаек, фактическое место подачи и OEM-норму.','ball_screw');
 if(/^винт\s+с\s+трапециедальной\s+резьбой/u.test(n))return hint('Трапецеидальный винт','Проверить обслуживаемую пару винт–гайка, фактический ход и инструкцию производителя.','screw');
 if(/^круг\s+поворотный/u.test(n))return hint('Поворотный узел','Проверить исполнение опорно-поворотного устройства, маслёнки и отдельную зубчатую пару.');
 if(/^(?:инжектор\s+масла|дозатор\s+смазки)(?:\s|$)/u.test(n))return hint('Централизованная подача','Подтвердить дозатор, число выходов, карту подключённых точек и цикл подачи.','central_point');
 if(/^(?:узел\s+натяжения|механизм\s+(?:храповый|приводной)|актуатор|кулачок|тормоз|ротор|маховик|виброопоры|корона\s+зубчатая|двери|штанга|траверса|консоль|фиксатор|стопор\s+механический)(?:\s|$)/u.test(n))return hint('Механический узел','Уточнить подвижные пары, тип опор, фактические места смазки или отсутствие обслуживания.');
 if(/^(?:пневмодроссель|осушитель|дозатор\s+каскадный|деаэратор|вентиль|кран\s+шаровой|электромагнитный\s+клапан|бак\s+расширительный|станция\s+клеевая|jasta\s+ldk|сифон|насадка\s+контрольная|эластичная\s+зона|t-часть\s+дутья|фреза\s+грязевая|фитинг-соединитель|переходник|крепление\s+на\s+вилку)(?:\s|$)/u.test(n))return hint('Узел / часть технологической системы','Проверить функцию и OEM; отдельную точку создавать только по подтверждённому обслуживаемому месту.');
 if(/^jasta\s+ldk-/u.test(n))return hint('Дисковая заслонка','Проверить точное исполнение заслонки JASTA, опоры вала и требования OEM к обслуживанию.');
 if(/^несущий\s+элемент(?:\s|$)/u.test(n))return hint('Несущая конструкция','Уточнить, неподвижная ли деталь или содержит обслуживаемое соединение.');
 if(/^корпус\s+(?:snl|snh)\s+\d/u.test(n))return hint('Корпус опоры','Уточнить внутренний подшипник, реальную опору и обслуживание корпуса; не считать корпус самостоятельной второй опорой.');
 if(/^серводвигатель(?:\s|$)/u.test(n))return {...hint('Серводвигатель','Проверить точное исполнение двигателя, сервисные места DE/NDE и инструкцию производителя.'),candidateEquipmentType:'motor',candidateKind:'equipment_template'};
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
function gearboxEntry(p){
 const b=p.componentBinding||{},g=p.gearboxOil||{};
 const id=b.actualLibraryEntryId||b.libraryEntryId;
 if(!id||b.matchStatus!=='matched'||(!b.actualLibraryEntryId&&Number(b.matchConfidence)<.95))return null;
 const e=global.LubricaComponentBinding?.entryById?.(id,'gearbox_oil');
 const key=v=>text(v).toUpperCase().replace(/\s+/g,'');
 if(!e||e.sourceType!=='builtin'||!text(e.sourceReference)||!key(g.model)||!key(g.manufacturer)||key(e.manufacturer)!==key(g.manufacturer)||![e.model,e.designation].some(v=>key(v)===key(g.model))||e.technicalData?.recognitionOnly===true)return null;
 const policy=text(e.lubricationData?.maintenancePolicy||p.linkedLubricationData?.maintenancePolicy);
 if(/lifetime|long_life|confirm_execution|no_routine/i.test(policy))return null;
 return e;
}
function gearboxInspection(p){
 const e=gearboxEntry(p);if(!e)return null;
 const ctx=global.LubricaGearboxArchitecture?.buildContext?.({point:p,entry:e});if(!ctx)return null;
 const l=e.lubricationData||{};
 let hours=num(l.inspectionIntervalHours),months=num(l.inspectionIntervalMonths),source=text(e.sourceReference);
 // The existing architecture has a verified separate SEW maintenance table.
 // Do not infer lubricant life from the fill table or select one of two limits.
 if(ctx.family==='SEW_EURODRIVE'){
  const reg=global.LubricaBearingSources?.getById?.('SEW-GEARBOX-MAINTENANCE');
  if(reg?.title){hours=num(ctx.oemInspectionHours);months=num(ctx.oemInspectionMonths);source=reg.title+' · '+text(reg.edition)+' · '+reg.id;}
 }
 if(!source||!hours&&!months)return null;
 return {hours,months,intervalSource:source,rule:hours&&months?'whichever_first':hours?'hours':'calendar'};
}
function motorValues(p,t,d){
 const m=p.motorService,mc=d&&global.LubricaMotorUI?.motorContext?.(p,d),r=m?.result;
 if(!mc||t.activityType!=='regrease'||t.obsoleteByMotorPolicy||t.obsoleteByBearingPolicy||m?.policy!=='RELUBE'||m.nippleConfirmed!==true||!r||!['DE','NDE'].includes(text(p.positionLabel).toUpperCase())||!positive(r.doseG)||!positive(r.intervalHours))return {};
 // Re-evaluate the exact point-local saved OEM inputs using the existing motor core.
 const actual=global.LubricaMotorCalculator?.calculate?.({motorText:mc.text,rpm:m.rpm,powerKw:m.powerKw,nippleConfirmed:true,bearingType:m.bearingType,plateDoseG:m.plateDoseG,plateIntervalHours:m.plateIntervalHours,plateSource:m.plateSource,plateGrease:m.plateGrease});
 if(actual?.policy!=='RELUBE'||num(actual.relube?.doseG)!==num(r.doseG)||num(actual.relube?.intervalHours)!==num(r.intervalHours)||actual.profile?.manufacturer!==m.manufacturer||actual.profile?.family!==m.family||!text(m.model)||text(actual.profile?.model)!==text(m.model)||text(actual.profile?.frame)!==text(m.frame))return {};
 const source=text(r.source),id=text(r.sourceId),ref=text(m.plateSource);if(!source||!id&&!ref)return {};
 return {quantity:num(r.doseG),unit:'г',quantitySource:source,hours:num(r.intervalHours),intervalSource:source,rule:'hours',sourceReference:ref||id};
}
function savedValues(p,t){
 const a=t.activityType,key=CALC_KEYS[p.category],c=p[key]?.calculation||{},r={};
 if(c.activityType&&c.activityType!==a)return r;
 if(p.fanLubrication&&(!p.fanLubrication.zoneMappingConfirmed||p.fanLubrication.evidenceStatus!=='CONFIRMED_USER'))return r;
 if(c.geometryReviewRequired||t.obsoleteByBearingPolicy||t.obsoleteByMotorPolicy||p.motorService)return r;
 const set=(v,u,s)=>{if(positive(v)&&text(s)){r.quantity=num(v);r.unit=u;r.quantitySource=text(s)}};
 const choose=(calc,approved)=>positive(calc)?calc:positive(approved)?approved:null;
 const interval=(h,d,m,src,rule,cycles=null)=>{if(!text(src))return;r.hours=num(h);r.days=num(d);r.months=num(m);r.cycles=num(cycles);r.intervalSource=text(src);const count=[r.hours,r.days,r.months,r.cycles].filter(positive).length;r.rule=count>1?'whichever_first':r.cycles?'cycles':rule||''};
 if(p.category==='bearing'){
  if(a==='regrease'&&!c.relubeProcedureOnly){set(choose(c.calculatedRelubeDoseG??c.calculatedDoseG,c.approvedRelubeDoseG??c.approvedDoseG),'г',c.relubeDoseSource||c.doseSource);interval(choose(c.calculatedRelubeIntervalHours??c.calculatedIntervalHours,c.approvedRelubeIntervalHours??c.approvedIntervalHours),null,null,c.relubeIntervalSource||c.approvedIntervalSource||c.intervalSource,c.rule)}
  else if(a==='grease_full_replacement'&&c.fullRenewalApplicable!==false){set(choose(c.calculatedFullRenewalG,c.approvedFullRenewalG),'г',c.fullRenewalSource);if(c.fullRenewalLifecycleState!=='CONDITION_BASED')interval(choose(c.calculatedFullRenewalIntervalHours,c.approvedFullRenewalIntervalHours),null,null,c.fullRenewalIntervalSource,'')}
 }else if(p.category==='gearbox_oil'){
  const ld=p.linkedLubricationData||{},td=p.linkedTechnicalData||{};
  if(/lifetime|long_life|confirm_execution|no_routine/i.test(ld.maintenancePolicy||'')||td.recognitionOnly===true)return r;
  if(a==='oil_change'){
   const options=arr(c.fillOptionsLiters||p.gearboxOil?.fillOptionsLiters),hasSelection=positive(c.approvedFillLiters)||positive(c.mountingFillSelection);
   const g=p.gearboxOil||{},mounting=text(g.mountingPosition),fillTable=td.mountingFillLiters||{},optionTable=td.mountingFillOptionsLiters||{};
   const mapped=Object.keys(fillTable).length||Object.keys(optionTable).length;
   const selectedMounting=!!mounting&&(positive(fillTable[mounting])||arr(optionTable[mounting]).some(positive));
   const safeFill=positive(c.approvedFillLiters)||(!td.fillVerificationRequired&&(!mapped||positive(td.fixedFillLiters)||selectedMounting));
   if(safeFill&&(options.length<=1||hasSelection)){const calc=global.LubricaGearboxOilCalculator?.calculate?.({oemFillLiters:c.oemFillLiters,approvedFillLiters:c.approvedFillLiters,changeHours:c.changeHours,changeMonths:c.changeMonths});set(calc?.fill?.effectiveFillLiters,'л',c.fillSource)}
   if(!c.conditionBased&&c.interval?.rule!=='condition')interval(choose(c.changeHours,c.interval?.hours),null,choose(c.changeMonths,c.interval?.months),c.intervalSource,c.interval?.rule);
   if(positive(c.firstChangeHours)&&text(c.intervalSource)){r.firstChangeHours=num(c.firstChangeHours);r.intervalSource=text(c.intervalSource);}
  }else if(a==='oil_topup')set(c.topupLiters,'л',c.fillSource);
  else if(a==='oil_level_check'){
   Object.assign(r,gearboxInspection(p)||{});
  }
 }else if(p.category==='linear_bearing'&&a==='regrease'){
  if(t.quantity?.unit==='г'&&positive(c.calculatedRelubeG??c.approvedRelubeG))set(choose(c.calculatedRelubeG,c.approvedRelubeG),'г',c.relubeSource);else set(choose(c.calculatedRelubeCm3,c.approvedRelubeCm3),'см³',c.relubeSource);
  const i=c.calculatedInterval||{};
  if(positive(c.approvedCalendarMonths))interval(null,null,c.approvedCalendarMonths,c.approvedIntervalSource||c.intervalSource,'calendar');
  else if(positive(i.calendarMonthsMin)&&num(i.calendarMonthsMin)===num(i.calendarMonthsMax))interval(null,null,i.calendarMonthsMin,c.approvedIntervalSource||c.intervalSource,'calendar');
  else if(positive(i.calendarMonthsMin)||positive(i.calendarMonthsMax)){r.intervalRange=[i.calendarMonthsMin??null,i.calendarMonthsMax??null];r.intervalSource=text(c.approvedIntervalSource||c.intervalSource)}
 }else if(p.category==='chain'&&a==='lubricant_apply'){
  if(['drip','bath','pump'].includes(c.applicationMethod)||c.calculatedInterval?.mode==='continuous')return r;
  if(t.quantity?.unit==='г'&&positive(c.calculatedMassG??c.approvedMassG))set(choose(c.calculatedMassG,c.approvedMassG),'г',c.quantitySource);else set(choose(c.calculatedVolumeMl,c.approvedVolumeMl),'мл',c.quantitySource);
  interval(choose(c.calculatedInterval?.hours,c.approvedHours),choose(c.calculatedInterval?.days,c.approvedDays),null,c.intervalSource,c.calculatedInterval?.rule,choose(c.calculatedInterval?.machineCycles,c.approvedMachineCycles));
 }else if(p.category==='coupling'&&['regrease','grease_full_replacement','lubrication_service'].includes(a)){
  set(choose(c.calculatedMassG,c.approvedMassG),'г',c.quantitySource);interval(choose(c.calculatedInterval?.hours,c.approvedHours),null,choose(c.calculatedInterval?.months,c.approvedMonths),c.intervalSource,c.calculatedInterval?.rule);
 }else if(['guide','joint','bushing','screw','ball_screw'].includes(p.category)&&['regrease','lubricant_apply','lubrication_service'].includes(a)){
  if(p.category==='screw'&&p.screwJack?.calculation){const sj=p.screwJack.calculation;set(choose(sj.calibratedMassG,sj.approvedMassG),'г',sj.quantitySource);interval(null,null,null,sj.intervalSource,'cycles',choose(sj.calculatedInterval?.targetCycles,sj.approvedCycles));return r;}
  set(choose(c.calculatedMassG,c.approvedMassG),'г',c.quantitySource);interval(choose(c.calculatedInterval?.hours,c.approvedHours),choose(c.calculatedInterval?.days,c.approvedDays),choose(c.calculatedInterval?.months,c.approvedMonths),c.intervalSource,c.calculatedInterval?.rule,choose(c.calculatedInterval?.machineCycles,c.approvedMachineCycles));
 }else if(['open_gear','rope'].includes(p.category)&&a==='lubricant_apply')set(c.calculatedQuantity,c.calculatedUnit,c.quantitySource);
 else if(p.category==='oil_system'&&a==='oil_change'){set(c.workingVolumeLiters??c.oemVolumeLiters,'л',c.volumeSource);interval(c.changeHours,null,c.changeMonths,c.intervalSource,c.rule)}
 return r;
}
function applyValues(t,v){
 const fields=[],q=t.quantity||{},s=t.schedule||{};
 // Existing working/approved norms and contradictory calculations are not replaced.
 if(positive(v.quantity)&&text(v.quantitySource)&&['г','кг','мл','л','см³','качков'].includes(v.unit)){
  const unitOK=blank(q.unit)||q.unit===v.unit||blank(q.calculated)&&blank(q.approved);
  if(unitOK&&(blank(q.approved)||v.confirmedSaved===true&&num(q.approved)===v.quantity&&q.unit===v.unit)&&(blank(q.calculated)||num(q.calculated)===v.quantity)&&(blank(q.source)||text(q.source)===v.quantitySource)){
   for(const [k,val] of [['calculated',v.quantity],['unit',v.unit],['source',v.quantitySource]])if(blank(q[k])||k==='unit'&&q[k]!==val){q[k]=val;fields.push('quantity.'+k)}
  }
 }
 if(text(v.intervalSource)&&(!s.source||text(s.source)===v.intervalSource)&&blank(s.approvedHours)&&blank(s.approvedCalendarMonths)&&blank(s.approvedDays)&&blank(s.approvedMachineCycles)){
  const pairs=[['calculatedHours',v.hours],['calculatedDays',v.days],['calculatedCalendarMonths',v.months],['calculatedMachineCycles',v.cycles]].filter(x=>positive(x[1]));
  const conflict=pairs.some(([k,val])=>!blank(s[k])&&num(s[k])!==val)||positive(v.firstChangeHours)&&!blank(s.firstChangeHours)&&num(s.firstChangeHours)!==v.firstChangeHours||!blank(s.rule)&&s.rule!=='unspecified'&&v.rule&&s.rule!==v.rule;
  if(!conflict){
   for(const [k,val] of pairs)if(blank(s[k])){s[k]=val;fields.push('schedule.'+k)}
   if(v.intervalRange&&v.intervalRange.every(positive))for(const [k,val] of [['calculatedCalendarMonthsMin',v.intervalRange[0]],['calculatedCalendarMonthsMax',v.intervalRange[1]]])if(blank(s[k])){s[k]=num(val);fields.push('schedule.'+k)}
   if(positive(v.firstChangeHours)&&blank(s.firstChangeHours)){s.firstChangeHours=v.firstChangeHours;fields.push('schedule.firstChangeHours')}
   if(pairs.length||v.intervalRange||v.firstChangeHours){if(blank(s.source)){s.source=v.intervalSource;fields.push('schedule.source')}if((blank(s.rule)||s.rule==='unspecified')&&v.rule&&s.rule!==v.rule){s.rule=v.rule;fields.push('schedule.rule')}}
   // A definite single interval can be visible in the ordinary working field, but still review.
   // Never collapse whichever-first, calendar ranges or condition-based work into a fixed cadence.
   if(pairs.length===1&&pairs[0][0]!=='calculatedMachineCycles'&&!['whichever_first','condition','cycles','unspecified'].includes(v.rule)&&!v.intervalRange&&blank(s.legacyText)&&blank(s.interval)&&blank(t.interval)&&blank(s.runtimeHours)&&blank(s.calendarValue)&&norm(s.strategy)!=='по состоянию'){
    const [k,n]=pairs[0],h=k==='calculatedHours',m=k==='calculatedCalendarMonths';
    if(h||Number.isInteger(n)){Object.assign(s,{legacyText:n+(h?' ч':m?' мес.':' дн.'),strategy:h?'По наработке':'По календарю',runtimeHours:h?n:null,runtimeUnit:h?'hours':null,calendarValue:h?null:n,calendarUnit:h?null:m?'months':'days'});fields.push('schedule.legacyText')}
   }
  }
 }
 if(fields.some(k=>k.startsWith('quantity.')))t.quantity=q;if(fields.some(k=>k.startsWith('schedule.')))t.schedule=s;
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
  const sc=task.schedule||{},key={hours:'calculatedHours',days:'calculatedDays',months:'calculatedCalendarMonths'}[s.unit],value=num(s.value),rule=s.unit==='hours'?'hours':'calendar';
  const existing=['calculatedHours','calculatedDays','calculatedCalendarMonths','calculatedMachineCycles','calculatedCalendarMonthsMin','calculatedCalendarMonthsMax'].filter(k=>positive(sc[k]));
  if(existing.some(k=>k!==key||num(sc[k])!==value)||['whichever_first','cycles','condition'].includes(sc.rule)||text(sc.strategy)==='По состоянию')throw Error('Интервал документа расходится с расчётом. Выберите основание в штатном мастере.');
  if(existing.length&&sc.source&&text(sc.source)!==text(s.sourceReference)){task.engineeringSources={...(task.engineeringSources||{}),intervalDocument:text(s.sourceReference)};fields.push('engineeringSources.intervalDocument');}
  else fields.push(...applyValues(task,{[s.unit]:value,intervalSource:text(s.sourceReference),rule}));
  if(num(task.schedule?.[key])!==value)throw Error('Не удалось перенести подтверждённый интервал без конфликта.');}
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
function newNonBearingCalculation(p,t,position){
 const x=position.profileInput;if(!x||x.activityType!==t.activityType)return null;
 const supported={coupling:['regrease','grease_full_replacement'],ball_screw:['regrease'],linear_bearing:['regrease'],joint:['regrease'],bushing:['regrease'],guide:['regrease','lubricant_apply','lubrication_service']};
 if(!supported[p.category]?.includes(t.activityType)||x.confirmed!==true||text(x.quantitySource).length<8||text(x.intervalSource).length<8||!x.input||typeof x.input!=='object')throw Error('Не подтверждены профильные параметры и источники '+p.category);
 const key=CALC_KEYS[p.category],raw=x.input,allowed=['quantityMethod','oemTotalG','oemQtyPerNutG','nutCount','nutLengthMm','strokeMm','orientation','speedClass','contamination','greaseDensity','strokesPerNut','gunOutputGPerStroke','cavityVolumeCm3','fillRatio','couplingType','intervalHours','intervalDays','intervalMonths','machineCycles','unitCount','qtyPerUnitCm3','orientationRule','calendarMonthsMin','calendarMonthsMax','intervalSource','blockLengthMm','loadClass','vibration','pointCount','qtyPerPointG','strokesPerPoint'];
 const z=Object.fromEntries(allowed.filter(k=>Object.hasOwn(raw,k)).map(k=>[k,raw[k]]));
 if(Object.keys(raw).some(k=>!allowed.includes(k)))throw Error('Неизвестный параметр профильного расчёта');
 const positiveCount=k=>Number.isInteger(Number(z[k]))&&Number(z[k])>0;
 let calc,result,profile;
 if(p.category==='coupling'){
  if(!['oem_total','cavity'].includes(z.quantityMethod)||!['gear','chain','grid','other'].includes(z.couplingType)||z.quantityMethod==='cavity'&&x.cavityConfirmed!==true)throw Error('Муфта: подтвердите обслуживаемый тип и OEM-норму/полость');
  calc=global.LubricaCouplingCalculator;profile='8.6';
 }else if(p.category==='ball_screw'){
  if(!['oem_per_nut','oem_total','gun_strokes'].includes(z.quantityMethod)||z.quantityMethod!=='oem_total'&&(!positiveCount('nutCount')||x.serviceUnitCountConfirmed!==true))throw Error('ШВП: подтвердите фактическое количество гаек или общую OEM-норму');
  calc=global.LubricaBallScrewCalculator;profile='8.7';
 }else if(p.category==='linear_bearing'){
  if(!positiveCount('unitCount')||x.serviceUnitCountConfirmed!==true||!['horizontal','vertical','side','rail_up'].includes(z.orientation)||!['none','hiwin_50'].includes(z.orientationRule)||z.orientationRule==='hiwin_50'&&x.orientationRuleConfirmed!==true||z.intervalSource!=='oem')throw Error('Линейный узел: подтвердите число кареток, ориентацию и точный OEM-интервал');
  calc=global.LubricaLinearBearingCalculator;profile='8.3';
 }else{
  if(!['oem_total','per_point_g','gun_strokes'].includes(z.quantityMethod)||z.quantityMethod!=='oem_total'&&(!positiveCount('pointCount')||z.pointCount!==1&&Number(z.pointCount)!==1))throw Error('Одна физическая точка: укажите дозу на неё, не умножайте количество точек повторно');
  calc=global.LubricaGreasePointCalculator;profile='8.7';
 }
 if(!calc?.calculate)throw Error('Штатный профильный калькулятор не загружен');
 result=calc.calculate(z);
 const interval=result.interval||{},qty=result.quantity||{},rel=result.relube||{},lin=p.category==='linear_bearing';
 if(lin?(!positive(rel.volumeCm3)||!positive(interval.calendarMonthsMin)||!positive(interval.calendarMonthsMax)||num(interval.calendarMonthsMin)>num(interval.calendarMonthsMax)):(!positive(qty.massG)||![interval.hours,interval.days,interval.months,interval.machineCycles].some(positive)))throw Error('Штатный расчёт не дал подтверждённую дозу и интервал');
 const fields=lin?{calculatedRelubeCm3:rel.volumeCm3,calculatedRelubeG:rel.massG,relubeSource:text(x.quantitySource),approvedIntervalSource:text(x.intervalSource)}:{calculatedMassG:qty.massG,calculatedVolumeCm3:qty.volumeCm3??qty.greaseVolumeCm3??null,quantitySource:text(x.quantitySource)};
 const record={calculationVersion:profile,...z,...fields,activityType:t.activityType,calculatedInterval:interval,intervalSource:text(x.intervalSource),warnings:arr(result.warnings),calculatedAt:new Date().toISOString(),r9InputSource:text(x.quantitySource)+' · '+text(x.intervalSource)};
 if(lin)record.intervalSource=z.intervalSource;
 const old=p[key]?.calculation;if(old&&Object.keys(old).length){const comparable=v=>{const c=clone(v);delete c.calculatedAt;return c};if(!eq(comparable(old),comparable(record)))throw Error('Существующий профиль расчёта защищён; откройте штатную карточку');}
 else p[key]={...(p[key]||{}),calculation:record};
 return savedValues(p,t);
}
function newPointCalculation(p,t,position){
 if(position.profileInput&&position.profileInput.activityType===t.activityType)return newNonBearingCalculation(p,t,position);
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

// A physical fan port is the service point, never the number of bearings in a block.
function prepareFans(d,options,audit,allow,changes){
 const list=options.fans??[];if(!Array.isArray(list))throw Error('Реестр вентиляторов должен быть массивом.');
 const selected=list.filter(x=>x?.confirmed===true);if(selected.length>100)throw Error('Не более 100 схем вентиляторов за пакет.');
 if(!selected.length)return d;
 const A=global.LubricaFanBearingArrangement,F=global.LubricaCandidateFinalizer;if(!A||!F)throw Error('Не загружен штатный конструктор вентилятора');
 const equipment=byId(d.equipment),rows=new Map(audit.rows.map(r=>[r.source+':'+r.id,r])),seen=new Set();
 for(const x of selected){
  const id=text(x.equipmentId),e=equipment.get(id),row=rows.get('equipment:'+id);
  if(!e||!row||seen.has(id)||allow.equipment.has(id)||!eq(x.identity,equipmentIdentity(e))||!scopeOf(d,{equipmentId:id})||options.lineId&&options.lineId!==e.lineId||options.areaId&&options.areaId!==e.areaId||['out_of_scope','conflict','retired'].includes(row.status))throw Error(id+': изменена идентичность или охват вентилятора');
  seen.add(id);
  if(!['fan','fan_unit'].includes(e.maintenanceEquipmentType||e.equipmentType)&&!/вентилятор|дымосос/i.test(e.name))throw Error(id+': объект не распознан как вентилятор');
  const descendants=new Set([id]);let added=true;while(added){added=false;for(const child of d.equipment)if(descendants.has(child.parentEquipmentId)&&!descendants.has(child.id)){descendants.add(child.id);added=true}}
  if(e.fanBearingArrangement||arr(e.maintenanceCreatedPointIds).length||d.lubricationPoints.some(p=>descendants.has(p.equipmentId)))throw Error(id+': существующая схема требует штатного редактирования');
  const asset=A.identifyAssets(d,e),fan=asset.fanCandidates.find(c=>c.id===x.fanAssetId),motor=asset.motorCandidates.find(c=>c.id===x.motorAssetId);
  const assetOK=c=>{const r=c&&rows.get('component:'+c.id);return !!r&&!['conflict','out_of_scope','retired','linked','linked_review','decided'].includes(r.status)&&!r.pointIds.length&&!c.engineeringDecision&&!allow.components.has(c.id)};
  if(!fan||!assetOK(fan)||!eq(x.fanIdentity,evidence(fan))||x.motorAssetId&&(!motor||!eq(x.motorIdentity,evidence(motor))))throw Error(id+': не подтверждены фактические Fan/Motor Asset');
  const reason=text(x.reason),ref=text(x.sourceReference),drive=text(x.driveType),direct=drive==='DIRECT_MOTOR_SHAFT';
  if(x.physicalConfirmed!==true||reason.length<8||ref.length<8||!['DIRECT_MOTOR_SHAFT','COUPLING_DRIVE','BELT_DRIVE','GEAR_DRIVE','OTHER'].includes(drive))throw Error(id+': подтвердите фактическую конструкцию и источник');
  if(direct&&(!motor||x.directOnMotorShaft!==true||arr(x.housings).length))throw Error(id+': прямой привод требует подтверждённого двигателя и отсутствия отдельных опор');
  const type=direct?'NO_SEPARATE_FAN_BEARINGS':text(x.bearingArrangementType),count=direct?0:type==='TWO_SEPARATE_SUPPORTS'?2:type==='MULTI_BEARING_BLOCK'?1:-1;
  if(!Array.isArray(x.housings)||count<0||x.housings.length!==count)throw Error(id+': подтвердите полную схему корпусов');
  const portMap=new Map(),positions=new Set(),housings=x.housings.map((h,i)=>{
   const hid='H'+(i+1),raw=text(h.rawMarking),family=A.normalizeFamily(raw),n=Number(h.lubricationPortCount),fixed=A.defaultPortCount(family),pos=count===1?'NOT_APPLICABLE':text(h.position),custom=text(h.customPosition);
   if(!raw||family==='UNKNOWN'||h.family!==family||!Number.isInteger(n)||n<1||n>20||fixed!=null&&fixed!==n||count===2&&(!A.POSITION_LABELS[pos]||pos==='UNKNOWN'||pos==='CUSTOM'&&!custom||positions.has(pos==='CUSTOM'?norm(custom):pos)))throw Error(id+': не подтверждены корпус, тип, положение или число маслёнок '+hid);
   positions.add(pos==='CUSTOM'?norm(custom):pos);
   const marks=arr(h.internalBearings).map(text),zs=arr(h.lubricationZones);if(!marks.length||marks.some(m=>!m)||zs.length!==n)throw Error(id+': не подтверждены подшипники и зоны '+hid);
   const seenPorts=new Set(),all=[];
   const zones=zs.map(z=>{const pi=Number(z.portIndex),feed=text(z.feedMethod),ms=arr(z.internalBearings).map(text);if(!Number.isInteger(pi)||pi<1||pi>n||seenPorts.has(pi)||z.serviceAccessConfirmed!==true||!feed||!ms.length||ms.some(m=>!m)||text(z.sourceReference||ref).length<8)throw Error(id+': не подтверждён канал/зона '+hid);seenPorts.add(pi);all.push(...ms.map(norm));portMap.set(hid+':'+pi,z);return{id:hid+':ZONE:'+pi,portIndex:pi,internalBearings:ms,evidenceStatus:'CONFIRMED_USER'}}).sort((a,b)=>a.portIndex-b.portIndex);
   if(!eq(marks.map(norm).sort(),all.sort()))throw Error(id+': зоны не соответствуют фактическому составу корпуса '+hid);
   return{id:hid,family,rawMarking:raw,position:pos,customPosition:custom,lubricationPortCount:n,internalBearings:marks,lubricationZones:zones,evidenceStatus:'CONFIRMED_USER'};
  });
  const arrangement={id:'FANARR-'+id,version:'1.0',fanPositionEquipmentId:id,fanAssetComponentId:fan.id,motorAssetComponentId:motor?.id||null,fanRawDesignation:fan.name,motorRawDesignation:motor?.name||'',driveType:drive,directOnMotorShaft:direct,bearingArrangementType:type,housings,evidenceStatus:'CONFIRMED_USER',sourceReference:ref,updatedAt:new Date().toISOString()};
  arrangement.readiness=A.readiness(arrangement);if(!direct&&arrangement.readiness.code!=='OEM_METHOD_UNRESOLVED'||direct&&arrangement.readiness.code!=='NO_SEPARATE_FAN_BEARINGS')throw Error(id+': штатный конструктор не подтвердил схему');
  const old={};for(const k of ['nodes','lubricationPoints','tasks'])old[k]=new Set(d[k].map(v=>v.id));
  const specs=A.buildPortSpecs(arrangement);if(specs.length!==portMap.size)throw Error(id+': число точек не соответствует маслёнкам');
  F.applyFanArrangement(d,e,specs,arrangement);allow.equipment.add(id);allow.components.add(fan.id);
  for(const k of ['nodes','lubricationPoints','tasks'])for(const v of d[k])if(!old[k].has(v.id))allow[k].add(v.id);
  const ps=d.lubricationPoints.filter(p=>!old.lubricationPoints.has(p.id));if(ps.length!==specs.length)throw Error(id+': неожиданный состав точек вентилятора');
  for(const p of ps){const z=portMap.get(p.fanLubrication?.housingId+':'+p.fanLubrication?.portIndex);if(!z)throw Error(id+': не сопоставлена зона смазки');p.feedMethod=text(z.feedMethod);p.location=p.name;p.engineeringSources={...(p.engineeringSources||{}),physical:{reference:text(z.sourceReference||ref),serviceAccessConfirmed:true,reason}};
   changes.push({kind:'point',id:p.id,name:p.name,detail:'Подтверждённая зона вентилятора'});
   for(const t of d.tasks.filter(t=>t.lubricationPointId===p.id&&!old.tasks.has(t.id))){if(z.oemInput!=null){if(!global.LubricaPlantSpecial)throw Error('Профиль OEM вентилятора не загружен');const v=global.LubricaPlantSpecial.fanValues(p,t,z,fan,arrangement.housings.find(h=>h.id===p.fanLubrication?.housingId));if(v)applyValues(t,v);}applyConfirmedNorm(t,z.norms?.[t.activityType],d);changes.push({kind:'task_new',id:t.id,name:t.operation,detail:'На проверке · '+p.name});}
  }
  changes.push({kind:'fan',id,name:e.name,detail:direct?'Прямой привод: отдельные опоры отсутствуют':'Подтверждённые места подачи: '+ps.length});
 }
 return d;
}
function profileIdentity(p){return {equipmentId:text(p.equipmentId),nodeId:text(p.nodeId),name:text(p.name),category:text(p.category),positionLabel:text(p.positionLabel),libraryEntryId:text(p.componentBinding?.actualLibraryEntryId||p.componentBinding?.libraryEntryId)}}
function profileCompatible(t,v){
 const q=t.quantity||{},s=t.schedule||{};
 if([q.approved,q.calculated].some(x=>!blank(x)&&(!positive(v.quantity)||num(x)!==v.quantity||q.unit!==v.unit))||text(q.source)&&text(q.source)!==text(v.quantitySource)||text(s.source)&&text(s.source)!==text(v.intervalSource))return false;
 const limits=[['Hours','runtime_hours',v.hours],['Days','days',v.days],['CalendarMonths','months',v.months],['MachineCycles','cycles',v.cycles]],defined=limits.filter(x=>positive(x[2]));
 for(const [suffix,kind,value] of limits)for(const prefix of ['calculated','approved'])if(!blank(s[prefix+suffix])&&num(s[prefix+suffix])!==num(value))return false;
 for(const [key,val] of [['calculatedCalendarMonthsMin',v.intervalRange?.[0]],['calculatedCalendarMonthsMax',v.intervalRange?.[1]]])if(!blank(s[key])&&num(s[key])!==num(val))return false;
 if(!blank(s.rule)&&s.rule!=='unspecified'&&s.rule!==v.rule||s.strategy==='По состоянию')return false;
 const legacy=text(s.legacyText||s.interval||t.interval||t.legacy?.interval);if(legacy){const r=global.LubricaRouteAutoGrouping?.parseText?.(legacy);if(defined.length!==1||v.intervalRange||!r||r.kind!==defined[0][1]||Number(r.value)!==defined[0][2])return false;}
 return true;
}
function prepareProfiles(d,options,audit,allow,changes,protectedSet){
 const list=options.profiles??[];if(!Array.isArray(list))throw Error('Реестр профильных расчётов должен быть массивом.');
 const selected=list.filter(x=>x?.confirmed===true);if(selected.length>1000)throw Error('Не более 1000 профильных расчётов за пакет.');
 const pts=byId(d.lubricationPoints),blocked=new Set(audit.rows.filter(r=>['conflict','out_of_scope'].includes(r.status)).flatMap(r=>r.pointIds)),seen=new Set();
 for(const x of selected){const id=text(x.pointId),p=pts.get(id),e=p&&scopeOf(d,p),ts=d.tasks.filter(t=>t.lubricationPointId===id),t=ts.find(t=>t.activityType===x.profileInput?.activityType);
  if(!p||!e||seen.has(id)||blocked.has(id)||protectedSet.points.has(id)||!eq(x.identity,profileIdentity(p))||options.lineId&&options.lineId!==e.lineId||options.areaId&&options.areaId!==e.areaId||!t||ts.filter(t=>t.activityType===x.profileInput?.activityType).length!==1||ts.some(terminal)||p.status!=='confirmed'&&p.engineeringSources?.physical?.serviceAccessConfirmed!==true||text(x.sourceReference).length<8||x.physicalConfirmed!==true)throw Error(id+': профильная точка не подтверждена, изменена или защищена');
  seen.add(id);if(allow.lubricationPoints.has(id)||allow.tasks.has(t.id))throw Error(id+': профиль уже включён в пакет');
  const old=clone(p),v=newNonBearingCalculation(p,t,x);if(!v)throw Error(id+': не определён профиль расчёта');
  if(!profileCompatible(t,v))throw Error(id+': новый профиль противоречит существующей норме или периодичности');
  const fields=applyValues(t,{...v,confirmedSaved:true});if(!recordEqual(old,p)){allow.lubricationPoints.add(id);changes.push({kind:'profile',id,name:p.name,detail:'Штатный профильный расчёт: '+p.category});}
  if(fields.length){allow.tasks.add(t.id);changes.push({kind:'task_fill',id:t.id,name:p.name+' — '+t.operation,detail:fields.join(', '),quantity:t.quantity?.calculated,unit:t.quantity?.unit,interval:t.schedule?.legacyText||''});}
 }
}

function prepareGearboxes(d,options,audit,allow,changes){
 const list=options.gearboxes??[];if(!Array.isArray(list))throw Error('Реестр редукторов должен быть массивом.');
 const selected=list.filter(x=>x?.confirmed===true);if(selected.length>100)throw Error('Не более 100 редукторов за пакет.');
 const eqs=byId(d.equipment),parts=byId(d.components),rows=new Map(audit.rows.filter(x=>x.source==='component').map(x=>[x.id,x])),seen=new Set();
 const F=global.LubricaCandidateFinalizer,C=global.LubricaStructureContext;
 const ancestors=e=>{const out=new Set();while(e&&!out.has(e.id)){out.add(e.id);e=eqs.get(e.parentEquipmentId)}return out};
 for(const x of selected){
  const id=text(x.componentId),c=parts.get(id),e=c&&eqs.get(c.equipmentId),r=rows.get(id),location=text(x.location),feed=text(x.feedMethod),ref=text(x.sourceReference),position=text(x.mountingPosition).toUpperCase();
  if(!c||!e||!r||seen.has(id)||allow.components.has(id)||!eq(x.identity,evidence(c))||!scopeOf(d,{equipmentId:e.id})||options.lineId&&options.lineId!==e.lineId||options.areaId&&options.areaId!==e.areaId)throw Error(id+': изменена идентичность или охват редуктора');
  seen.add(id);
  if(['conflict','out_of_scope','retired','linked','linked_review','decided'].includes(r.status)||r.pointIds.length||!['candidate','review','equipment'].includes(c.candidateState)||!['gearbox','motor_gearbox'].includes(c.candidateEquipmentType))throw Error(id+': ранее обработанный или нераспознанный редуктор');
  if(x.physicalConfirmed!==true||x.serviceAccessConfirmed!==true||x.oilBathConfirmed!==true||x.mountingPositionConfirmed!==true||!location||!feed||ref.length<8||text(x.reason).length<8)throw Error(id+': необходима проверка отдельной масляной полости, места, пробок, положения и документа');
  const old=ancestors(e);
  if(d.lubricationPoints.some(p=>p.category==='gearbox_oil'&&(old.has(p.equipmentId)||ancestors(eqs.get(p.equipmentId)).has(e.id))))throw Error(id+': в агрегате или его родительской/дочерней схеме есть масляная полость; требуется штатный мастер');
  const types=arr(x.activities).map(text);if(!types.length||new Set(types).size!==types.length||types.some(t=>!['oil_change','oil_level_check','oil_topup'].includes(t)||!C.activityTypesByCategory.gearbox_oil?.includes(t)))throw Error(id+': выберите подтверждённые операции');
  const oldNodes=new Set(d.nodes.map(p=>p.id)),oldPoints=new Set(d.lubricationPoints.map(p=>p.id)),oldTasks=new Set(d.tasks.map(p=>p.id));
  const result=F.applyConfirmedSpecs(d,'component',c,e,null,[{key:'r9_oil_cavity',name:location,position:location,category:'gearbox_oil',activities:F.normalizeActivities(types,'gearbox_oil'),actual:true,sourceRef:{source:'component',id,name:c.name}}]);
  const created=d.lubricationPoints.filter(p=>!oldPoints.has(p.id));if(created.length!==1||result.createdPointIds.length!==1)throw Error(id+': неожиданный состав масляной полости');
  const p=created[0],entry=gearboxEntry(p),td=entry?.technicalData||{},ld=entry?.lubricationData||{};
  if(!entry||/lifetime|long_life|confirm_execution|no_routine/i.test(ld.maintenancePolicy||''))throw Error(id+': исполнение редуктора требует специализированной OEM-проверки');
  const g=p.gearboxOil||{},prev=g.calculation||{},table=td.mountingFillLiters||{},optionsTable=td.mountingFillOptionsLiters||{},opt=arr(optionsTable[position]).filter(positive);
  const tableRequired=Object.keys(table).length||Object.keys(optionsTable).length;
  if(tableRequired&&!position||tableRequired&&!positive(table[position])&&!opt.length&&!positive(td.fixedFillLiters))throw Error(id+': монтажное положение отсутствует в OEM-таблице');
  if(opt.length>1&&!positive(x.norms?.oil_change?.quantity?.value))throw Error(id+': неоднозначный объём, требуется подтверждённая норма документа');
  if(position&&text(g.mountingPosition)&&text(g.mountingPosition).toUpperCase()!==position&&g.mountingPositionSource==='engineer_confirmed')throw Error(id+': конфликт монтажного положения');
  const fill=positive(td.fixedFillLiters)?num(td.fixedFillLiters):positive(table[position])?num(table[position]):opt.length===1?num(opt[0]):null;
  p.gearboxOil={...g,mountingPosition:position,mountingPositionSource:'engineer_confirmed',fillOptionsLiters:opt,calculation:{...prev,mountingPosition:position,oemFillLiters:td.fillVerificationRequired?null:fill,fillOptionsLiters:opt,fillSource:entry.sourceReference,calculationVersion:'R9-gearbox-manifest'}};
  p.location=location;p.serviceLocationName=location;p.feedMethod=feed;p.engineeringSources={...(p.engineeringSources||{}),physical:{status:'engineer_confirmed',reference:ref,reason:text(x.reason),serviceAccessConfirmed:true,sourceComponentId:id}};
  // Native binding and calculator, with any disputed fill handled by the documented norm.
  for(const t of d.tasks.filter(t=>t.lubricationPointId===p.id&&!oldTasks.has(t.id))){
   if(t.activityType==='oil_change'&&positive(x.norms?.oil_change?.quantity?.value)&&fill!=null&&num(x.norms.oil_change.quantity.value)!==fill){
    // OEM guide volume is not the final physical level. Keep it as a reference;
    // manual confirmed norm takes precedence and is not copied to the approved field.
    p.gearboxOil.calculation.referenceFillLiters=fill;p.gearboxOil.calculation.oemFillLiters=null;
   }
   applyValues(t,savedValues(p,t));applyConfirmedNorm(t,x.norms?.[t.activityType],d);allow.tasks.add(t.id);changes.push({kind:'task_new',id:t.id,name:t.operation,detail:'На проверке · '+p.name});
  }
  allow.components.add(id);allow.lubricationPoints.add(p.id);for(const n of d.nodes.filter(n=>!oldNodes.has(n.id)))allow.nodes.add(n.id);
  changes.push({kind:'point',id:p.id,name:p.name,detail:location});changes.push({kind:'constructor',id,name:e.name,detail:'gearbox · OEM '+entry.designation});
 }
 return d;
}
// Confirmed pairs only. Native analog transfer continues to store suggestions,
// never copies approval, OEM geometry, actual material or physical count.
function prepareAnalogs(input,d,options,audit,allow,changes){
 const list=options.analogs??[];if(!Array.isArray(list))throw Error('Реестр аналогов должен быть массивом.');
 const selected=list.filter(x=>x?.confirmed===true);if(selected.length>200)throw Error('Не более 200 аналогов за пакет.');
 if(!selected.length)return;
 const A=global.LubricaAnalogs,Engine=global.LubricaRouteEngine;if(!A||!Engine)throw Error('Штатный механизм аналогов недоступен.');
 const originals=byId(input.lubricationPoints),points=byId(d.lubricationPoints),tasksByPoint=new Map(),ready=Engine.readinessIndex(input),blocked=new Set(audit.rows.filter(r=>['conflict','out_of_scope'].includes(r.status)).flatMap(r=>r.pointIds));
 for(const t of d.tasks){if(!tasksByPoint.has(t.lubricationPointId))tasksByPoint.set(t.lubricationPointId,[]);tasksByPoint.get(t.lubricationPointId).push(t)}
 const targetIds=new Set(selected.map(x=>text(x.targetPointId)));if(targetIds.size!==selected.length||selected.some(x=>targetIds.has(text(x.sourcePointId))))throw Error('Циклические или повторные аналоги в одном пакете запрещены');
 for(const x of selected){
  const id=text(x.targetPointId),sid=text(x.sourcePointId),p=points.get(id),src=points.get(sid),e=p&&scopeOf(d,p),se=src&&scopeOf(d,src),fields={quantity:x.fields?.quantity===true,schedule:x.fields?.schedule===true};
  if(!p||!src||!originals.has(id)||!originals.has(sid)||!e||!se||blocked.has(id)||blocked.has(sid)||options.lineId&&e.lineId!==options.lineId||options.areaId&&e.areaId!==options.areaId||p.status!=='confirmed'||src.status!=='confirmed'||p.motorService||src.motorService||p.fanLubrication||src.fanLubrication||p.bearing?.calculation?.geometryReviewRequired||src.bearing?.calculation?.geometryReviewRequired||!fields.quantity&&!fields.schedule)throw Error(id+': аналог требует двух подтверждённых физических точек в обычном подшипниковом контуре');
  const ident=z=>({equipmentId:text(z.equipmentId),nodeId:text(z.nodeId),name:text(z.name),designation:text(A.designation(z)),d:z.bearing?.d??null,D:z.bearing?.D??null,B:z.bearing?.B??null});
  if(!eq(x.targetIdentity,ident(originals.get(id)))||!eq(x.sourceIdentity,ident(originals.get(sid)))||x.physicalConfirmed!==true||text(x.reason).length<8||text(x.sourceReference).length<8)throw Error(id+': соответствие или идентичность аналога не подтверждены');
  for(const k of ['d','D','B'])if(!positive(p.bearing?.[k])||num(p.bearing[k])!==num(src.bearing?.[k]))throw Error(id+': геометрия аналогов не подтверждена');
  if(norm(A.designation(p))!==norm(A.designation(src))||!text(A.designation(p)))throw Error(id+': разные фактические обозначения');
  const ts=tasksByPoint.get(id)||[],ss=tasksByPoint.get(sid)||[];
  if(!ts.length||!ss.length||ts.some(t=>terminal(t))||new Set(ts.map(t=>t.activityType)).size!==ts.length||new Set(ss.map(t=>t.activityType)).size!==ss.length||ts.some(t=>!ss.some(v=>v.activityType===t.activityType&&ready?.get(v.id)?.status==='ready'))||ss.some(t=>ready?.get(t.id)?.status!=='ready'))throw Error(id+': отсутствует однозначный утверждённый и готовый донор операции');
  const proof={physicalConfirmed:true,reason:text(x.reason),sourceReference:text(x.sourceReference)};
  const same=ts.every(t=>{const donor=ss.find(v=>v.activityType===t.activityType),q=t.quantity?.analogSuggested,k=t.schedule?.analogSuggested;
   const qOk=!fields.quantity||!global.LubricaStructureContext.activityNeedsMaterial(t.activityType)||q?.sourcePointId===sid&&text(q.value)===text(donor.quantity?.approved)&&q.unit===donor.quantity?.unit&&q.reason===proof.reason&&q.sourceReference===proof.sourceReference;
   const sOk=!fields.schedule||k?.sourcePointId===sid&&k.interval===(donor.schedule?.legacyText||donor.schedule?.interval||donor.interval)&&k.reason===proof.reason&&k.sourceReference===proof.sourceReference;
   return qOk&&sOk});
  if(same)continue;
  if(ts.some(t=>fields.quantity&&t.quantity?.analogSuggested&&t.quantity.analogSuggested.sourcePointId!==sid||fields.schedule&&t.schedule?.analogSuggested&&t.schedule.analogSuggested.sourcePointId!==sid))throw Error(id+': уже существует предложение другого аналога');
  const gate=A.previewTransfer(d,p,src,fields,proof);if(!gate.ok)throw Error(id+': '+gate.errors.join('; '));
  A.applyTransfer(d,p,src,fields,proof);allow.lubricationPoints.add(id);for(const t of ts)allow.tasks.add(t.id);
  changes.push({kind:'analog',id,name:p.name,detail:'Подтверждённый аналог '+sid+' · предложения норм, без утверждения'});
 }
}
function analogIdentity(point){const A=global.LubricaAnalogs;return {equipmentId:text(point?.equipmentId),nodeId:text(point?.nodeId),name:text(point?.name),designation:text(A?.designation?.(point)),d:point?.bearing?.d??null,D:point?.bearing?.D??null,B:point?.bearing?.B??null}}
// Shared missing-value operation. savedOnly does not derive new reference doses.
function fillExistingTask(d,p,t,motor,savedOnly=false){
 const v=motor?{...motorValues(p,t,d),confirmedSaved:true}:savedValues(p,t),fallback=blank(t.quantity?.calculated)&&blank(t.quantity?.approved)&&!positive(v.quantity)&&!motor&&!savedOnly?referenceFor(p,t,d):null;
 const fields=applyValues(t,{...fallback,...v,quantity:v.quantity??fallback?.quantity,unit:v.unit??fallback?.unit,quantitySource:v.quantitySource??fallback?.quantitySource});
 if(global.LubricaStructureContext.activityNeedsMaterial(t.activityType)&&blank(t.materialId)&&blank(t.materialName)&&p.targetMaterialId){const mat=d.materials.find(x=>x.id===p.targetMaterialId&&x.status==='active'&&x.approved===true);if(mat){t.materialMode='point_target';t.materialId=mat.id;t.materialName=mat.name;fields.push('materialId')}}
 return fields;
}
function savedCandidate(d,p,t){if(!p||!t||!global.LubricaStructureContext.activityTypesByCategory[p.category]?.includes(t.activityType))return[];const motor=p.category==='bearing'&&global.LubricaMotorUI?.motorContext?.(p,d);if(motor&&!p.motorService)return[];return fillExistingTask(d,p,clone(t),motor,true);}
function preview(input,options={}){
 try{
 const A=global.LubricaPlantCompletion,E=global.LubricaEngineeringDecisions,F=global.LubricaCandidateFinalizer,C=global.LubricaStructureContext;
 if(!A||!E||!F||!C||!global.LubricaCore?.DatabaseSafety)throw Error('Не загружены штатные модули.');
 let audit=A.audit(input);if(!audit.ok)return{ok:false,errors:audit.errors||[]};
 const before=JSON.stringify(input),changes=[],warnings=[],allow={equipment:new Set(),components:new Set(),nodes:new Set(),lubricationPoints:new Set(),tasks:new Set()},protectedSet=protectedIds(input);
 let d=clone(input);
 if(options.repairLinks===true){const repair=global.LubricaPP53736Arrangement?.repairCandidateLinks;if(!repair)throw Error('PP-53736 link repair module missing');if(options.repairEquipmentIds!==undefined&&(!Array.isArray(options.repairEquipmentIds)||options.repairEquipmentIds.some(id=>!d.equipment.some(e=>e.id===id))))throw Error('Некорректная область исправления связей.');const fixed=repair(d,{lineId:options.lineId||'',areaId:options.areaId||'',equipmentIds:options.repairEquipmentIds??null});for(const x of fixed){allow.components.add(x.componentId);changes.push({kind:'repair_link',id:x.componentId,name:x.name,detail:'PP-53736: '+x.removed.join(', ')+' -> '+x.retained.length+' existing points',removed:x.removed,retained:x.retained});}if(fixed.length){audit=A.audit(d);if(!audit.ok)throw Error(audit.errors.join('; '));}}
 const sourceRows=new Map(audit.rows.filter(x=>x.source==='component').map(x=>[x.id,x]));
 const inScope=r=>(!options.lineId||r.lineId===options.lineId)&&(!options.areaId||r.areaId===options.areaId);
 const manifest=options.manifest==null?[]:options.manifest;if(!Array.isArray(manifest))throw Error('Реестр подтверждений должен быть массивом.');
 d=prepareConstructors(d,options,audit,allow,changes);d=prepareGearboxes(d,options,audit,allow,changes);d=prepareFans(d,options,audit,allow,changes);prepareProfiles(d,options,audit,allow,changes,protectedSet);
 if(['motors','oscillating','central'].some(k=>options[k]!==undefined)){if(!global.LubricaPlantSpecial)throw Error('Не загружен профильный пакет R9.');global.LubricaPlantSpecial.prepare(d,options,audit,allow,changes,{equipmentIdentity,motorValues,applyValues,applyConfirmedNorm,newPointCalculation});}
 if(options.lubricators!==undefined){if(!global.LubricaTmcRecovery)throw Error('Не загружен профиль LAGD');global.LubricaTmcRecovery.prepareLubricators(d,options,audit,allow,changes,{applyConfirmedNorm,evidence});}
 const parts=byId(d.components),equipment=byId(d.equipment),pts=byId(d.lubricationPoints);
 const filterIds=options.componentIds==null?null:new Set(arr(options.componentIds).map(text));if(filterIds&&(!Array.isArray(options.componentIds)||!filterIds.size||filterIds.size!==options.componentIds.length||[...filterIds].some(id=>!parts.has(id))))throw Error('Некорректный выбор ТМЦ.');
 const selected=manifest.filter(x=>x?.confirmed===true),selectedIds=new Set();if(selected.length>1000)throw Error('За один проход не более 1000 подтверждённых ТМЦ.');
 for(const item of selected){const id=text(item.componentId);if(!id||selectedIds.has(id))throw Error('Повторная или отсутствующая ТМЦ в реестре');selectedIds.add(id)}
 if(options.context===true)for(const c of d.components){const row=sourceRows.get(c.id),rule=contextRule(c);if(!rule||!row||!inScope(row)||filterIds&&!filterIds.has(c.id)||allow.components.has(c.id)||selectedIds.has(c.id)||!['context_proposal','clarify','constructor_review','excluded_proposal'].includes(row.status)||row.pointIds.length||!row.equipmentId||protectedSet.points.has(c.id))continue;
  const reason=rule.reason,sourceReference='R9.2 '+rule.id+' · исходное наименование: '+c.name;
  const p=E.preview(d,c.id,'context',{reason,sourceReference});if(!p.allowed){warnings.push(c.id+': '+p.errors.join('; '));continue}
  E.commit(d,c.id,'context',{reason,sourceReference});allow.components.add(c.id);changes.push({kind:'context',id:c.id,name:c.name,detail:reason});
 }
 if(options.classify===true)for(const c of d.components){
  const row=sourceRows.get(c.id);if((c.candidateState||'unclassified')!=='unclassified'||c.engineeringDecision||c.lubricationDomainOverride==='REVIEW'||!row||!inScope(row)||filterIds&&!filterIds.has(c.id)||allow.components.has(c.id)||selectedIds.has(c.id)||row.pointIds.length||!['clarify','constructor_review','point_review','context_proposal'].includes(row.status))continue;
  const h=classifyHint(c)||global.LubricaClassifier.classifyComponent(clone(c));
  if(!['review','candidate','equipment'].includes(h?.candidateState)||h.candidateKind==='equipment_context')continue;
  // Classification is not a physical or engineering confirmation. Copy native fields only.
  for(const k of ['candidateKind','candidateCategory','candidateEquipmentType','candidateEquipmentSubtype','candidateLabel','candidateReason','candidateConfidence','candidateTemplate'])if(Object.hasOwn(h,k))c[k]=h[k];
  c.candidateState='review';c.candidateClassifiedAt=new Date().toISOString();allow.components.add(c.id);
  changes.push({kind:'classification',id:c.id,name:c.name,detail:c.candidateReason});
 }
 for(const item of selected){
  const id=text(item.componentId),c=parts.get(id),row=sourceRows.get(id);if(!c||!row||!inScope(row)||allow.components.has(id)||!eq(item.identity,evidence(c)))throw Error(id+': идентичность или охват ТМЦ изменились; обновите реестр');
  if(['conflict','out_of_scope','retired','linked','linked_review','decided'].includes(row.status))throw Error(id+': нельзя повторно обработать связанный, исключённый или конфликтный источник');
  const reason=text(item.reason),sourceReference=text(item.sourceReference);if(reason.length<8||sourceReference.length<8)throw Error(id+': требуется основание и конкретный источник');
  if(['context','clarify','not_lubricated'].includes(item.action)){
   E.commit(d,id,item.action,{reason,sourceReference});allow.components.add(id);changes.push({kind:item.action,id,name:c.name,detail:reason});continue;
  }
  if(global.LubricaAutomaticLubricator?.isLagd(c.name)||c.candidateCategory==='automatic_lubricator')throw Error(id+': используйте профиль одноточечного лубрикатора.');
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
   const types=arr(p.activities).map(text);if(p.profileInput&&!types.includes(p.profileInput.activityType))throw Error(id+': профиль расчёта не соответствует выбранной операции');if(!types.length||new Set(types).size!==types.length||types.some(a=>!C.activityTypesByCategory[c.candidateCategory]?.includes(a)||a==='custom'))throw Error(id+': выберите допустимые операции');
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
 // Read-only accounting for the preview. It must not change eligibility or
 // weaken protected norms; every scoped task gets one outcome.
 if(options.physicalReview!==undefined){if(Object.keys(options).some(k=>k!=='physicalReview'))throw Error('Сверка физических мест должна быть отдельной транзакцией.');if(!global.LubricaStructureWorkflow?.preparePhysical)throw Error('Не загружена сверка R9.7.');global.LubricaStructureWorkflow.preparePhysical(d,options.physicalReview,audit,allow,changes);}
 if(options.taskParameters!==undefined){if(Object.keys(options).some(k=>k!=='taskParameters'))throw Error('Заполнение подтверждённых параметров должно быть отдельной транзакцией.');if(!global.LubricaStructureWorkflow)throw Error('Не загружена подготовка параметров R9.6.');global.LubricaStructureWorkflow.prepareParameters(d,options.taskParameters,audit,allow,changes);}
 const fillIds=options.taskIds==null?null:new Set(arr(options.taskIds));
 if(fillIds&&(!Array.isArray(options.taskIds)||!fillIds.size||fillIds.size!==options.taskIds.length||[...fillIds].some(id=>!d.tasks.some(t=>t.id===id))))throw Error('Некорректный выбор мероприятий.');
 const fillDiagnostics={scoped:0,protected:0,conflict:0,alreadyHandled:0,outside:0,unsupported:0,motor:0,unchanged:0,filled:0};
 if(options.fill===true){
  const blockedPoints=new Set(audit.rows.filter(r=>r.status==='conflict'||r.status==='out_of_scope').flatMap(r=>r.pointIds));
  for(const t of d.tasks){
   const p=pts.get(t.lubricationPointId),owner=p&&equipment.get(p.equipmentId);
   if(!owner||fillIds&&!fillIds.has(t.id)||!inScope({lineId:owner.lineId,areaId:owner.areaId}))continue;
   fillDiagnostics.scoped++;
   if(protectedSet.tasks.has(t.id)||protectedSet.points.has(t.lubricationPointId)||terminal(t)){fillDiagnostics.protected++;continue;}
   if(blockedPoints.has(t.lubricationPointId)){fillDiagnostics.conflict++;continue;}
   if(allow.tasks.has(t.id)){fillDiagnostics.alreadyHandled++;continue;}
   const e=scopeOf(d,p);if(!e){fillDiagnostics.outside++;continue;}
   if(!global.LubricaStructureContext.activityTypesByCategory[p.category]?.includes(t.activityType)){fillDiagnostics.unsupported++;continue;}
   const motor=p.category==='bearing'&&global.LubricaMotorUI?.motorContext?.(p,d);if(motor&&!p.motorService){fillDiagnostics.motor++;continue;}
   const fields=fillExistingTask(d,p,t,motor,options.savedOnly===true);
   if(fields.length){fillDiagnostics.filled++;allow.tasks.add(t.id);changes.push({kind:'task_fill',id:t.id,name:p.name+' — '+t.operation,detail:fields.join(', '),quantity:t.quantity?.calculated??null,unit:t.quantity?.unit||'',interval:t.schedule?.legacyText||'',intervalHours:t.schedule?.calculatedHours??null,intervalMonths:t.schedule?.calculatedCalendarMonths??null,source:t.quantity?.source||t.schedule?.source||''})}else fillDiagnostics.unchanged++;
  }
 }
 prepareAnalogs(input,d,options,audit,allow,changes);
 const g=guard(input,d,allow);if(!g.ok)return{ok:false,errors:g.issues};
 const summary={repairedLinks:changes.filter(x=>x.kind==='repair_link').length,motors:changes.filter(x=>x.kind==='motor').length,oscillating:changes.filter(x=>x.kind==='oscillating').length,central:changes.filter(x=>x.kind==='central').length,fans:changes.filter(x=>x.kind==='fan').length,profiles:changes.filter(x=>x.kind==='profile').length,classification:changes.filter(x=>x.kind==='classification').length,context:changes.filter(x=>x.kind==='context').length,createdPoints:changes.filter(x=>x.kind==='point').length,createdTasks:changes.filter(x=>x.kind==='task_new').length,filledTasks:changes.filter(x=>x.kind==='task_fill').length,analogs:changes.filter(x=>x.kind==='analog').length,changes:changes.length};
 if(options.physicalReview!==undefined)summary.confirmedPoints=changes.filter(x=>x.kind==='physical_review').length;
 const report={ok:true,summary,changes,warnings,...(options.fill===true?{fillDiagnostics}:{}),requiresConfirmation:true,createsApprovedTasks:false,changesRoutes:false};
 const expectedTasks=(options.taskParameters!==undefined||options.savedOnly===true)?new Map(d.tasks.filter(t=>allow.tasks.has(t.id)).map(t=>[t.id,clone(t)])):null;
 const expectedPoints=options.physicalReview!==undefined?new Map(d.lubricationPoints.filter(p=>allow.lubricationPoints.has(p.id)).map(p=>[p.id,clone(p)])):null;
 if(expectedTasks?.size||expectedPoints?.size){const normalized=global.LubricaCore.Database.normalize(clone(d));global.LubricaComponentBinding?.reconcileDatabase?.(normalized);const checked=guardExpectedTasks(input,normalized,allow,expectedTasks,expectedPoints);if(!checked.ok)return{ok:false,errors:checked.issues};}
 plans.set(report,{before,working:d,allow,expectedTasks,expectedPoints});return report;
 }catch(e){return{ok:false,errors:[text(e.message||e)]}}
}
// Sequential native specialist transactions. Each request is an already confirmed
// single asset. An unsuccessful asset must not leak its changes into the batch.
function* specialSeriesSteps(input,requests){
 try{
  if(!Array.isArray(requests)||!requests.length||requests.length>12)throw Error('Выберите от 1 до 12 отдельных агрегатов.');
  const before=JSON.stringify(input);let d=JSON.parse(before);
  const allow={equipment:new Set(),components:new Set(),nodes:new Set(),lubricationPoints:new Set(),tasks:new Set()},changes=[],warnings=[],rows=[],owners=new Set();
  const eqs=byId(d.equipment),parts=byId(d.components);let prepared=0,skipped=0;
  for(const [i,req] of requests.entries()){
   yield {done:i,total:requests.length};
   const kind=text(req?.kind),item=req?.item,id=text(item?.componentId||item?.equipmentId),ownerId=['fans','oscillating'].includes(kind)?id:parts.get(id)?.equipmentId,e=eqs.get(ownerId),label=text(e?.name||id);
   try{
    if(!['fans','gearboxes','motors','oscillating','central'].includes(kind)||!e||!id||owners.has(ownerId)||item?.confirmed!==true)throw Error('Неоднозначный агрегат: отдельная машина должна проверяться только один раз за пакет.');
    owners.add(ownerId);
    if(req.lineId!==e.lineId||req.areaId!==e.areaId)throw Error('Изменилась принадлежность агрегата к выбранной области.');
    const p=preview(d,{[kind]:[item],lineId:e.lineId,areaId:e.areaId});
    if(!p.ok||!p.summary.changes)throw Error(p.errors?.join('; ')||'Нет допустимых изменений.');
    const native=plans.get(p);if(!native)throw Error('Нет проверенной транзакции.');
    const candidate=apply(d,p).database;
    // Native guard also verifies all existing objects and route/history data.
    const check=guard(d,candidate,native.allow);if(!check.ok)throw Error(check.issues.join('; '));
    const ps=p.changes.filter(x=>x.kind==='point'),ids=new Set(ps.map(x=>x.id)),points=byId(candidate.lubricationPoints);
    const detail=candidate.tasks.filter(t=>ids.has(t.lubricationPointId)).map(t=>({point:points.get(t.lubricationPointId)?.name||'',operation:t.operation,quantity:t.quantity?.calculated??null,unit:t.quantity?.unit||'',interval:t.schedule?.legacyText||[t.schedule?.calculatedHours&&t.schedule.calculatedHours+' ч',t.schedule?.calculatedCalendarMonths&&t.schedule.calculatedCalendarMonths+' мес.'].filter(Boolean).join(' / '),quantitySource:t.quantity?.source||'',intervalSource:t.schedule?.source||''}));
    d=candidate;for(const k of Object.keys(allow))for(const v of native.allow[k])allow[k].add(v);
    changes.push(...p.changes);warnings.push(...p.warnings);prepared++;
    const supply=ps.map(x=>points.get(x.id)?.centralLubrication?.calculation).find(Boolean)||null;
    rows.push({id,ownerId,label,code:e.externalCode||e.id,status:'ready',points:p.summary.createdPoints,tasks:p.summary.createdTasks,detail,supply,message:p.changes.filter(x=>['fan','motor','constructor','oscillating','central'].includes(x.kind)).map(x=>x.detail).join('; ')});
   }catch(err){skipped++;rows.push({id,ownerId,label,code:e?.externalCode||ownerId||id,status:'blocked',message:text(err.message||err)});}
  }
  const check=guard(input,d,allow);if(!check.ok)throw Error(check.issues.join('; '));
  const summary={prepared,skipped,createdPoints:changes.filter(x=>x.kind==='point').length,createdTasks:changes.filter(x=>x.kind==='task_new').length,changes:changes.length};
  const report={ok:true,summary,changes,warnings,rows,requiresConfirmation:true,createsApprovedTasks:false,changesRoutes:false};
  if(prepared)plans.set(report,{before,working:d,allow});return report;
 }catch(err){return{ok:false,errors:[text(err.message||err)]};}
}
function previewSpecialSeries(input,requests){const it=specialSeriesSteps(input,requests);let x;do{x=it.next();}while(!x.done);return x.value;}
async function previewSpecialSeriesAsync(input,requests,onProgress){const it=specialSeriesSteps(input,requests);let x;do{x=it.next();if(!x.done){onProgress?.(x.value);await new Promise(r=>setTimeout(r,0));}}while(!x.done);return x.value;}
function apply(input,report){const p=plans.get(report);if(!p||JSON.stringify(input)!==p.before)throw Error('База или предпросмотр изменились. Выполните анализ повторно.');const result=clone(p.working),g=guard(input,result,p.allow);if(!g.ok)throw Error(g.issues.join('; '));return{database:result,summary:report.summary};}
function guardExpectedTasks(before,after,allow,expected,expectedPoints){const g=guard(before,after,allow);if(!expected&&!expectedPoints)return g;const tasks=byId(after.tasks),points=byId(after.lubricationPoints),issues=[...g.issues];for(const [id,t] of expected||[]){if(!eq(t,tasks.get(id)))issues.push(id+': нормализация изменила результат заполнения. Откройте штатную карточку для проверки.');}for(const [id,p] of expectedPoints||[]){if(!recordEqual(p,points.get(id)))issues.push(id+': нормализация изменила подтвержденную точку.');}return{ok:!issues.length,issues};}
function commit(report){
 const S=global.LubricaCore.State,p=plans.get(report);if(!p)throw Error('Предпросмотр недоступен');const input=S.getDatabase();apply(input,report);
 if(!report.summary.changes)return{changed:false};
 S.applyCheckedDatabase(p.working,p.before,(before,after)=>guardExpectedTasks(before,after,p.allow,p.expectedTasks,p.expectedPoints));
 undoRecord={before:p.before,after:JSON.stringify(S.getDatabase()),allow:p.allow};plans.delete(report);return{changed:true,summary:report.summary};
}
function canUndo(){return !!undoRecord&&JSON.stringify(global.LubricaCore.State.getDatabase())===undoRecord.after;}
function undo(){if(!canUndo())throw Error('После применения база изменилась: автоматическая отмена запрещена. Используйте резервную копию.');const p=undoRecord,S=global.LubricaCore.State;S.applyCheckedDatabase(JSON.parse(p.before),p.after,(before,after)=>guard(before,after,p.allow,{undo:true}));undoRecord=null;return true;}
function template(db,report,options={}){const parts=byId(db.components);return report.rows.filter(r=>r.source==='component'&&['point_review','context_proposal','excluded_proposal','clarify'].includes(r.status)&&(!options.lineId||r.lineId===options.lineId)).map(r=>({componentId:r.id,identity:evidence(parts.get(r.id)),confirmed:false,action:r.status==='point_review'?'point':r.status==='context_proposal'?'context':'clarify',reason:'',sourceReference:'',physicalConfirmed:false,positions:[]}));}
// Export blank confirmations, never infer mounting or physical count from the TMC.
function gearboxTemplate(db,report,options={}){
 const parts=byId(db.components),eqs=byId(db.equipment);
 return arr(report.rows).filter(r=>r.source==='component'&&!arr(r.pointIds).length&&!['conflict','out_of_scope','retired','linked','linked_review','decided'].includes(r.status)).flatMap(r=>{
  const c=parts.get(r.id),e=c&&eqs.get(c.equipmentId);if(!c||!e||!scopeOf(db,{equipmentId:e.id})||options.lineId&&options.lineId!==e.lineId||!['candidate','review','equipment'].includes(c.candidateState)||!['gearbox','motor_gearbox'].includes(c.candidateEquipmentType))return[];
  return[{componentId:c.id,identity:evidence(c),confirmed:false,physicalConfirmed:false,serviceAccessConfirmed:false,oilBathConfirmed:false,mountingPositionConfirmed:false,mountingPosition:'',location:'',feedMethod:'',reason:'',sourceReference:'',activities:[],norms:{}}];
 });
}
function analogTemplate(db,report,options={}){
 const A=global.LubricaAnalogs,E=global.LubricaRouteEngine;if(!A||!E)return[];
 const ready=E.readinessIndex(db),protectedSet=protectedIds(db),blocked=new Set(arr(report.rows).filter(r=>['conflict','out_of_scope'].includes(r.status)).flatMap(r=>r.pointIds)),tasks=new Map(),groups=new Map(),out=[];
 for(const t of arr(db.tasks)){if(!tasks.has(t.lubricationPointId))tasks.set(t.lubricationPointId,[]);tasks.get(t.lubricationPointId).push(t)}
 const eligible=p=>p.category==='bearing'&&p.status==='confirmed'&&!blocked.has(p.id)&&!p.motorService&&!p.fanLubrication&&!p.bearing?.calculation?.geometryReviewRequired&&scopeOf(db,p)&&text(A.designation(p))&&['d','D','B'].every(k=>positive(p.bearing?.[k]));
 const key=p=>JSON.stringify([norm(A.designation(p)),...['d','D','B'].map(k=>num(p.bearing[k]))]);
 for(const p of arr(db.lubricationPoints))if(eligible(p)){const ts=tasks.get(p.id)||[];if(ts.length&&new Set(ts.map(t=>t.activityType)).size===ts.length&&ts.every(t=>ready?.get(t.id)?.status==='ready')){const k=key(p);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)}}
 for(const p of arr(db.lubricationPoints))if(eligible(p)&&!protectedSet.points.has(p.id)&&(!options.lineId||scopeOf(db,p).lineId===options.lineId)){
  const ts=tasks.get(p.id)||[];if(!ts.length||ts.some(terminal)||new Set(ts.map(t=>t.activityType)).size!==ts.length)continue;
  const donors=(groups.get(key(p))||[]).filter(src=>src.id!==p.id&&ts.every(t=>(tasks.get(src.id)||[]).some(v=>v.activityType===t.activityType)));
  if(!donors.length)continue;
  const src=donors[0],fields={quantity:true,schedule:true};
  if(!A.previewTransfer(db,p,src,fields,{physicalConfirmed:true,reason:'Проверка допустимости предложения',sourceReference:'Предпросмотр шаблона, не подтверждение'}).ok)continue;
  out.push({targetPointId:p.id,targetIdentity:analogIdentity(p),sourcePointId:src.id,sourceIdentity:analogIdentity(src),alternateSourcePointIds:donors.slice(1).map(z=>z.id),confirmed:false,physicalConfirmed:false,fields,reason:'',sourceReference:''});
 }
 return out;
}
function fanTemplate(db,report,options={}){
 const A=global.LubricaFanBearingArrangement,eqs=byId(db.equipment);if(!A)return [];
 return arr(report.rows).filter(r=>r.source==='equipment'&&!r.pointIds.length&&!['conflict','out_of_scope','retired','decided'].includes(r.status)).flatMap(r=>{const e=eqs.get(r.id);if(!e||e.fanBearingArrangement||arr(e.maintenanceCreatedPointIds).length||!scopeOf(db,{equipmentId:e.id})||options.lineId&&options.lineId!==e.lineId||!['fan','fan_unit'].includes(e.maintenanceEquipmentType||e.equipmentType)&&!/вентилятор|дымосос/i.test(e.name))return[];const a=A.identifyAssets(db,e);if(a.fanCandidates.length!==1)return[];return[{equipmentId:e.id,identity:equipmentIdentity(e),fanAssetId:a.fan.id,fanIdentity:evidence(a.fan),motorAssetId:a.motorCandidates.length===1?a.motor.id:'',motorIdentity:a.motorCandidates.length===1?evidence(a.motor):null,confirmed:false,physicalConfirmed:false,driveType:'UNKNOWN',directOnMotorShaft:false,bearingArrangementType:'UNKNOWN',housings:[],reason:'',sourceReference:''}]});
}
function profileTemplate(db,report,options={}){const protectedSet=protectedIds(db),blocked=new Set(arr(report.rows).filter(r=>['conflict','out_of_scope'].includes(r.status)).flatMap(r=>r.pointIds));return arr(db.lubricationPoints).flatMap(p=>{const e=scopeOf(db,p),ts=arr(db.tasks).filter(t=>t.lubricationPointId===p.id);if(!e||options.lineId&&options.lineId!==e.lineId||protectedSet.points.has(p.id)||blocked.has(p.id)||!['coupling','ball_screw','linear_bearing','joint','bushing','guide'].includes(p.category)||Object.keys(p[CALC_KEYS[p.category]]?.calculation||{}).length||p.status!=='confirmed'&&p.engineeringSources?.physical?.serviceAccessConfirmed!==true||ts.some(terminal))return[];return ts.filter(t=>['regrease','grease_full_replacement','lubricant_apply','lubrication_service'].includes(t.activityType)).map(t=>({pointId:p.id,identity:profileIdentity(p),confirmed:false,physicalConfirmed:false,sourceReference:'',profileInput:{confirmed:false,activityType:t.activityType,quantitySource:'',intervalSource:'',input:{}}}))});}
global.LubricaPlantBatch=Object.freeze({contextRule,classifyHint,protectedIds,savedCandidate,preview,previewSpecialSeries,previewSpecialSeriesAsync,apply,commit,canUndo,undo,template,savedValues,referenceFor,applyConfirmedNorm,equipmentIdentity,analogIdentity,gearboxEntry,gearboxInspection,gearboxTemplate,analogTemplate,motorValues,newNonBearingCalculation,fanTemplate,profileTemplate,profileIdentity});
global.LubricaSystem?.registerModule?.('Plant Completion Batch R9','ok','Предпросмотр, нативные расчёты и транзакция');
})(window);
