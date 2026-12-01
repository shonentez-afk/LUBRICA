(function(global){
'use strict';
// Native entry points. No parallel candidate table, approval pipeline or route master.
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const getDb=()=>global.LubricaCore?.State?.getDatabase?.();
const arr=x=>Array.isArray(x)?x:[];
const byId=(a,id)=>arr(a).find(x=>String(x.id)===String(id));
const toast=(text,kind='warn')=>global.LubricaApp?.showToast?.(text,kind);
const labels={
 structure:{section:'СТРУКТУРА',title:'Групповой разбор ТМЦ',copy:'Уточните назначение компонентов и подтвердите реальные места смазки. Существующие конструкторы остаются основным инструментом для сложных машин.'},
 map:{section:'КАРТА СМАЗКИ',title:'Заполнение норм и периодичности',copy:'Дополните только отсутствующие расчётные данные существующих мероприятий. Подтверждённые нормы, материалы, маршруты и история не изменяются.'},
 acceptance:{section:'КОНТРОЛЬ',title:'Утверждение мероприятий',copy:'Проверьте подготовленные мероприятия и явно подтвердите применимость материала, нормы и периодичности. Расчёт сам по себе не является утверждением.'},
 expert:{section:'НАСТРОЙКИ',title:'Инженерный импорт и реестр подтверждений',copy:'Дополнительные пакетные операции для инженера. Импортируйте только проверенные данные; перед применением изучите полный результат.'}
};
function structureScope(d=getDb()){
 const C=global.LubricaStructureContext,s=C?.selected||{type:'project'};
 if(!d||['project','plant'].includes(s.type))return {};
 const x=C?.entity?.(d);if(!x)return {lineId:null,warning:'Выбранный объект изменился. Укажите область заново.'};
 if(s.type==='line')return {lineId:String(x.id)};
 if(s.type==='area')return {lineId:String(x.lineId||''),areaId:String(x.id)};
 const point=s.type==='task'?byId(d.lubricationPoints,x.lubricationPointId):s.type==='lubricationPoint'?x:null;
 const e=s.type==='equipment'?x:byId(d.equipment,point?.equipmentId||x.equipmentId);
 if(!e||!e.areaId||!byId(d.areas,e.areaId))return {lineId:null,warning:'Область выбранного объекта не определена. Выберите линию и участок.'};
 return {lineId:String(e.lineId||''),areaId:String(e.areaId),warning:'Групповое действие охватывает участок выбранной машины. Для одной машины используйте её штатную карточку или выберите конкретные ТМЦ.'};
}
function workspaceScope(d=getDb()){
 if(!d)return {};
 const l=document.getElementById('lineScopeSelect')?.value||'all',a=document.getElementById('areaScopeSelect')?.value||'all';
 const lines=arr(d.lines).filter(x=>String(x.id)===l||x.name===l);
 if(l!=='all'&&lines.length!==1)return {lineId:null,warning:'Название линии неоднозначно. Выберите точную линию.'};
 const lineId=l==='all'?'':String(lines[0].id);
 const areas=arr(d.areas).filter(x=>(!lineId||String(x.lineId)===lineId)&&(String(x.id)===a||x.name===a));
 if(a!=='all'&&areas.length!==1)return {lineId,areaId:null,warning:'Название участка неоднозначно. Выберите участок с указанием линии.'};
 return {lineId:lineId||(a!=='all'?String(areas[0].lineId||''):''),areaId:a==='all'?'':String(areas[0].id)};
}
function close(){const dlg=document.getElementById('plantCompletionDialog');if(dlg?.open)dlg.close();}
function go(view,taskId){close();global.switchView?.(view);if(taskId)setTimeout(()=>global.LubricaWorkspaceNavigation?.openTask?.(taskId),0);}
function button(label,fn,attrs={}){const b=document.createElement('button');b.type='button';b.className=attrs.className||'btn secondary';b.textContent=label;for(const [k,v] of Object.entries(attrs))if(k!=='className')b.setAttribute(k,v);b.onclick=fn;return b;}
function metrics(items){return '<section class="qa-summary">'+items.map(([name,value,detail,cls])=>'<div class="'+esc(cls||'')+'"><span>'+esc(name)+'</span><b>'+esc(value)+'</b><small>'+esc(detail||'')+'</small></div>').join('')+'</section>';}
function rowsInScope(rows,line,area){return arr(rows).filter(r=>(!line||String(r.lineId)===line)&&(!area||String(r.areaId)===area));}
function statusCounts(db,report=global.LubricaProgramQA?.audit?.(db)){
 const q=report?.taskCompletion||{},items=arr(q.items);
 const routed=new Set(arr(db?.routes).filter(r=>r.status!=='archived').flatMap(r=>arr(r.taskIds)).map(String));
 const ready=items.filter(r=>r.status==='ready');
 return {total:Number(q.total)||items.length,ready:ready.length,needs:Number(q.needsData)||0,review:Number(q.review)||0,attention:Number(q.approvedWithGaps)||0,disabled:Number(q.disabled)||0,unassigned:ready.filter(t=>!routed.has(String(t.taskId))).length,candidates:Number(report?.candidateQueue?.unlinked)||0,items};
}
function open(mode,initial={}){
 const label=labels[mode],db=getDb(),S=global.LubricaCore?.State;
 if(!label||!db||S?.isDemo?.()!==false){toast('Сначала создайте или откройте рабочую JSON-базу.');return false;}
 const dlg=document.getElementById('plantCompletionDialog');if(!dlg||dlg.open)return false;
 const lines=arr(db.lines),areas=arr(db.areas);
 let currentLine=initial.lineId===null?null:String(initial.lineId||''),currentArea=initial.areaId===null?null:String(initial.areaId||'');
 if(currentLine&&!byId(lines,currentLine))currentLine=null;
 if(currentArea&&!byId(areas,currentArea))currentArea=null;
 if(currentArea&&currentLine&&String(byId(areas,currentArea)?.lineId)!==currentLine)currentArea=null;
 dlg.dataset.plantMode=mode;
 const opt=(value,name)=>'<option value="'+esc(value)+'">'+esc(name)+'</option>';
 dlg.innerHTML='<div class="r5-shell"><div class="dialog-head"><div><span class="eyebrow">'+label.section+'</span><h2 id="plantCompletionTitle">'+label.title+'</h2><p class="dialog-copy">'+label.copy+'</p></div><button type="button" class="icon-btn" data-plant-close aria-label="Закрыть">×</button></div><div class="r5-body"><div class="r5-note r5-db-context">База: <b>'+esc(db.project?.name||db.plants?.[0]?.name||'Рабочая база')+'</b>. Работайте с резервной копией перед массовыми изменениями.</div><section class="r5-section"><h3>1. Область работы</h3><div class="r5-grid plant-scope-grid"><label>Линия<select data-plant-line>'+opt('__choose','Выберите линию')+opt('','Все линии')+lines.map(x=>opt(x.id,x.name||x.id)).join('')+'</select></label><label>Участок<select data-plant-area></select></label></div><small data-plant-scope-note>'+esc(initial.warning||'Обрабатываются только объекты выбранной области. Существующие утверждённые данные защищены.')+'</small></section><div class="plant-status" data-plant-message role="status"></div><div data-plant-metrics></div><div data-plant-content></div><div class="plant-native-actions" data-plant-next></div></div><menu data-plant-footer><button type="button" class="btn ghost" data-plant-close>Закрыть</button></menu></div>';
 const q=k=>dlg.querySelector('[data-plant-'+k+']'),line=q('line'),area=q('area'),host=q('content'),footer=q('footer');
 const scope=()=>({lineId:line.value==='__choose'?'':line.value,areaId:area.value==='__choose'?'':area.value});
 const valid=()=>line.value!=='__choose'&&area.value!=='__choose';
 function populateAreas(requested){
  const found=areas.filter(a=>line.value===''||String(a.lineId)===line.value);
  area.innerHTML=opt('__choose','Выберите участок')+opt('','Все участки')+found.map(a=>opt(a.id,(line.value===''?(byId(lines,a.lineId)?.name||a.lineId||'')+' · ':'')+(a.name||a.id))).join('');
  area.disabled=line.value==='__choose';const wanted=requested===null||area.disabled?'__choose':String(requested||'');area.value=[...area.options].some(o=>o.value===wanted)?wanted:'__choose';
 }
 line.value=currentLine===null?'__choose':currentLine;populateAreas(currentArea);
 function message(text){q('message').textContent=text||'';}
 function mount(result){
  host.replaceChildren();q('metrics').innerHTML='';q('next').replaceChildren();footer.querySelectorAll('button:not([data-plant-close])').forEach(b=>b.remove());
  if(!valid()){message('Выберите область работы. До этого пакет не может быть подготовлен.');return;}
  const now=getDb(),{lineId,areaId}=scope();
  if(!now||global.LubricaCore.State.isDemo()){message('Рабочая база больше не открыта.');return;}
  if(result){
   const count=result.summary?.changes??result.summary?.approved;
   const text=result.kind==='undo'?'Последняя операция отменена. Данные обновлены.':'Изменения применены'+(count!=null?' ('+count+')':'')+' в рабочей базе. Карта и активный раздел обновлены.';
   message(text+' Для записи в файл сохраните JSON.');
   const s=result.summary||{},entries=arr(result.changes);
   if(result.kind==='apply'&&s.changes!=null){const line=document.createElement('p');line.textContent='Новых точек: '+(s.createdPoints||0)+' · новых мероприятий: '+(s.createdTasks||0)+' · дополнено мероприятий: '+(s.filledTasks||0)+' · классификация / конструктивный контекст: '+((s.classification||0)+(s.context||0))+'.';q('message').append(line);}
   if(entries.length){const detail=document.createElement('details');detail.innerHTML='<summary>Что записано в базу · '+entries.length+'</summary>'+entries.slice(0,30).map(x=>'<p>'+esc(x.name||[x.equipmentName,x.pointName,x.operation].filter(Boolean).join(' · ')||x.id||x.taskId)+' — '+esc(x.detail||x.interval||'Утверждено')+'</p>').join('')+(entries.length>30?'<small>Показаны первые 30 изменений.</small>':'');q('message').append(detail);}
   if(typeof global.exportJson==='function')q('message').append(button('Сохранить JSON',()=>{close();global.exportJson();},{className:'btn secondary','data-plant-save':'1'}));
  }
  try{
   const next=q('next'),opts={native:true,mode,areaId:()=>scope().areaId,footer,openTask:id=>go('workspace',id),refreshScope:()=>scope()};
   const refreshed=r=>mount(r||{kind:'apply'});
   if(mode==='acceptance'){
    global.LubricaPlantAcceptanceUI.install(host,getDb,()=>scope().lineId,refreshed,opts);
    next.append(button('Перейти к маршрутам',()=>go('routes'),{className:'btn ghost'}),button('Настроить сложные сроки',()=>{go('routes');document.getElementById('routePlanning')?.click();const details=document.querySelector('[data-complex-cadence-host] details');if(details){details.open=true;details.scrollIntoView({block:'nearest'});}},{className:'btn ghost'}),button('К карте смазки',()=>go('workspace'),{className:'btn ghost'}));return;
   }
   const audit=global.LubricaPlantCompletion.audit(now);
   if(!audit?.ok){message('Проверка базы остановлена: '+(audit?.errors||[]).join('; '));return;}
   if(mode==='structure'||mode==='expert'){
    const rr=rowsInScope(audit.rows,lineId,areaId),counts=k=>rr.filter(r=>k.includes(r.status)).length;
    q('metrics').innerHTML=metrics([['Исходных ТМЦ',rr.filter(r=>r.source==='component').length,'В выбранной области'],['Требуют решения',counts(['point_review','constructor_review','clarify','context_proposal','excluded_proposal']),'Нужны данные или проверка','warn'],['Связаны с точками',counts(['linked','linked_review']),'По существующим связям'],['Противоречия',counts(['conflict']),'Не исправляются догадкой',counts(['conflict'])?'bad':'']]);
   }else{
    const ss=statusCounts(now),items=rowsInScope(ss.items,lineId,areaId),count=k=>items.filter(t=>k.includes(t.status)).length;
    q('metrics').innerHTML=metrics([['Мероприятий',items.length,'В выбранной области'],['Готово',count(['ready']),'Утверждены и прошли проверки','good'],['Не хватает данных',count(['needs_data','attention']),'Требуется проверка','warn'],['На утверждение',count(['review']),'После инженерной проверки']]);
   }
   global.LubricaPlantBatchUI.install(host,getDb,audit,()=>scope().lineId,refreshed,opts);
   if(mode==='structure')next.append(button('Открыть кандидатов',()=>go('candidatesView'),{className:'btn ghost'}),button('Перейти к заполнению норм',()=>{const s=scope();close();go('workspace');open('map',s);},{className:'btn ghost'}));
   if(mode==='map')next.append(button('Открыть контроль',()=>go('programQA'),{className:'btn ghost'}),button('Утвердить мероприятия',()=>{const s=scope();close();go('programQA');open('acceptance',s);},{className:'btn ghost'}));
   if(mode==='expert'){
    next.append(button('Скачать ведомость анализа CSV',()=>{
     const rr=rowsInScope(audit.rows,lineId,areaId),blob=new Blob(['\ufeff',global.LubricaPlantCompletion.csv({...audit,rows:rr})],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='LUBRICA_Ведомость_разбора.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),200);
    },{className:'btn ghost'}));
   }
  }catch(e){message('Не удалось подготовить действие: '+e.message);host.replaceChildren();footer.querySelectorAll('button:not([data-plant-close])').forEach(b=>b.remove());}
 }
 function changeScope(){message('Область изменена. Неприменённый выбор сброшен; требуется новый предпросмотр.');mount();}
 line.onchange=()=>{populateAreas('');changeScope();};area.onchange=changeScope;
 dlg.querySelectorAll('[data-plant-close]').forEach(b=>b.onclick=close);
 dlg.onclose=()=>{if(!dlg.open){dlg.replaceChildren();delete dlg.dataset.plantMode;}};
 dlg.showModal();mount();return true;
}
function install(root){
 const toolbar=root?.querySelector('.candidate-toolbar');if(!toolbar||root.querySelector('[data-r9-open]'))return;
 toolbar.append(button('Разбор ТМЦ',()=>open('structure'),{'data-r9-open':'1','data-plant-open':'structure'}));
}
function installControl(host,report){
 const header=host?.closest('#programQA')?.querySelector('.qa-header');
 if(header&&!header.querySelector('[data-plant-open="acceptance"]')){
  const actions=document.createElement('div');actions.className='route-actions plant-native-actions';
  const selectedLine=()=>{const l=host.querySelector('[data-ready-line]')?.value||'';return l==='all'?'':l;};
  actions.append(button('Заполнить нормы',()=>{const lineId=selectedLine();go('workspace');open('map',{lineId});},{className:'btn ghost'}),button('Утвердить мероприятия',()=>open('acceptance',{lineId:selectedLine()}),{'data-plant-open':'acceptance'}));
  header.append(actions);
 }
 const queue=host?.querySelector('[data-qa-candidate-line]')?.closest('.qa-issues-card')?.querySelector('.qa-section-head');
 if(queue&&!queue.querySelector('[data-plant-open="candidates"]'))queue.append(button('К кандидатам',()=>go('candidatesView'),{className:'btn ghost','data-plant-open':'candidates'}));
}
function installDashboard(host){
 const kpis=host?.querySelector('.management-dashboard-kpis'),d=getDb();if(!kpis||!d||kpis.querySelector('[data-plant-kpi]'))return;
 if(global.LubricaCore?.State?.isDemo?.()!==false)return;
 let s;try{s=statusCounts(d);}catch(_){return;}
 const total=Math.max(0,s.total-s.disabled),percent=total?Math.round(s.ready/total*100)+'%':'—';
 for(const [name,value,detail,klass] of [['Готовность карты',percent,s.ready+' из '+total+' действующих мероприятий',''],['Не хватает данных',s.needs+s.attention,'Мероприятия с замечаниями',s.needs+s.attention?'bad':'good'],['На утверждение',s.review,'Требуется инженерная проверка',''],['Готовые без маршрута',s.unassigned,'Не входят в текущий состав','']]){
  const el=document.createElement('div');el.dataset.plantKpi='1';el.className=klass;el.innerHTML='<span>'+esc(name)+'</span><b>'+esc(value)+'</b><small>'+esc(detail)+'</small>';kpis.append(el);
 }
 const signals=host.querySelector('.management-alerts');if(signals){const card=document.createElement('article');card.className=s.candidates||s.needs||s.attention||s.review||s.unassigned?'warn':'good';let next='К контролю',view='programQA',description='Проверьте состояние системы смазки.';
 if(s.candidates){next='Разобрать кандидатов';view='candidatesView';description=s.candidates+' ТМЦ требуют решения.';}
 else if(s.needs||s.attention){next='Заполнить данные';view='workspace';description='В карте есть мероприятия с недостающими данными.';}
 else if(s.review){next='Утвердить мероприятия';description='Подготовленные мероприятия требуют утверждения.';}
 else if(s.unassigned){next='Сформировать маршруты';view='routes';description='Есть готовые мероприятия вне текущих маршрутов.';}
 card.innerHTML='<b>Следующее действие</b><span>'+esc(description)+'</span>';card.append(button(next,()=>go(view),{className:'btn ghost','data-plant-next-action':'1'}));signals.prepend(card);}
}
function bind(){document.getElementById('plantStructureBtn')?.addEventListener('click',()=>open('structure',structureScope()));document.getElementById('plantCalculateBtn')?.addEventListener('click',()=>open('map',workspaceScope()));}
document.addEventListener('DOMContentLoaded',bind,{once:true});
global.LubricaPlantCompletionUI=Object.freeze({install,open,installControl,installDashboard});
})(window);
