(function(global){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const PAGE=50;
function install(root,getDb){
 const toolbar=root?.querySelector('.candidate-toolbar');if(!toolbar||root.querySelector('[data-r9-open]'))return;
 const button=document.createElement('button');button.type='button';button.className='btn secondary';button.dataset.r9Open='1';button.textContent='Массовое заполнение';toolbar.appendChild(button);
 const panel=document.createElement('section');panel.className='meta-card';panel.style.display='none';toolbar.after(panel);
 let report=null,sourceDb=null,page=0;
 function render(){
  const A=global.LubricaPlantCompletion;
  if(!report?.ok){panel.innerHTML='<b>Анализ остановлен</b><p>'+esc((report?.errors||[]).join('; '))+'</p>';return}
  const val=k=>panel.querySelector('[data-r9-'+k+']')?.value||'',keyword=val('query').trim().toLowerCase();
  const result=report.rows.filter(r=>(!val('status')||r.status===val('status'))&&(!val('source')||r.source===val('source'))&&(!val('line')||r.lineId===val('line'))&&(!keyword||[r.id,r.code,r.name,r.equipmentName,r.category,r.reason].join(' ').toLowerCase().includes(keyword)));
  const pages=Math.max(1,Math.ceil(result.length/PAGE));page=Math.max(0,Math.min(page,pages-1));
  panel.querySelector('[data-r9-count]').textContent='Найдено: '+result.length+' · страница '+(page+1)+' / '+pages;
  panel.querySelector('[data-r9-prev]').disabled=page===0;panel.querySelector('[data-r9-next]').disabled=page>=pages-1;
  panel.querySelector('[data-r9-rows]').innerHTML=result.slice(page*PAGE,(page+1)*PAGE).map(r=>'<div class="candidate-row"><span>'+esc(A.STATES[r.status])+'<small>'+esc(r.source==='component'?'ТМЦ':'Оборудование')+'</small></span><span>'+esc(r.code||r.id)+'</span><strong>'+esc(r.name)+'</strong><span>'+esc(r.category||'—')+'</span><span>'+esc(r.equipmentName)+'<small>'+esc([r.lineName,r.areaName].filter(Boolean).join(' · '))+'</small></span><span>'+esc(r.reason)+'<small>'+esc(r.action)+' · точки: '+esc(r.pointIds.join(', ')||'—')+' · мероприятия: '+r.taskIds.length+(r.pendingTaskIds.length?' · на проверку: '+r.pendingTaskIds.length:'')+(r.missingSteps.length?' · '+esc(r.missingSteps.join(', ')):'')+(r.analogEquipmentIds.length?' · возможные аналоги: '+esc(r.analogEquipmentIds.join(', ')):'')+'</small></span><span>'+(r.nextId?'<button type="button" class="mini-btn" data-r9-source-type="'+esc(r.nextSource)+'" data-r9-id="'+esc(r.nextId)+'">Открыть штатный мастер</button>':'—')+'</span></div>').join('')||'<p>Нет записей по фильтру.</p>';
  panel.querySelectorAll('[data-r9-id]').forEach(b=>b.onclick=()=>{
   if(getDb()!==sourceDb){global.LubricaApp?.showToast?.('База изменилась. Выполните анализ повторно.','warn');return}
   global.LubricaCandidateFinalizer?.open?.(b.dataset.r9SourceType,b.dataset.r9Id);
  });
 }
 function analyze(){
  const A=global.LubricaPlantCompletion;if(!A){panel.innerHTML='<p>Модуль анализа не загружен.</p>';return}
  const priorLine=panel.querySelector('[data-r9-line]')?.value||'';sourceDb=getDb();page=0;try{report=A.audit(sourceDb)}catch(e){report={ok:false,errors:[e.message||String(e)]}}
  if(!report.ok){render();return}
  const s=report.summary,lines=new Map(report.rows.filter(r=>r.lineId).map(r=>[r.lineId,r.lineName||r.lineId]));
  panel.innerHTML='<h3>Массовое заполнение — предварительный анализ R9</h3><p>Анализ не изменяет базу. Для применения подготовьте пакет и проверьте его предпросмотр.</p><p><b>'+s.componentCount+' ТМЦ · '+s.equipmentCount+' объектов оборудования · '+s.taskCount+' мероприятий</b> (готовы по QA: '+s.readyTaskCount+')</p><p>'+Object.entries(s.byStatus).map(([k,n])=>esc(A.STATES[k])+': '+n).join(' · ')+'</p>'+(report.warnings.length?'<p>Предупреждения целостности: '+report.warnings.length+'. Проверьте раздел «Контроль».</p>':'')+'<div class="candidate-toolbar"><input data-r9-query placeholder="Поиск по ТМЦ, коду, оборудованию"><select data-r9-source><option value="">Все источники</option><option value="component">ТМЦ</option><option value="equipment">Оборудование</option></select><select data-r9-line><option value="">Все линии</option>'+[...lines].map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('')+'</select><select data-r9-status><option value="">Все результаты</option>'+Object.entries(A.STATES).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select><button class="btn ghost" type="button" data-r9-refresh>Повторить анализ</button><button class="btn ghost" type="button" data-r9-csv>CSV всей очереди</button></div><div class="route-actions"><button type="button" class="mini-btn" data-r9-prev>Назад</button><span data-r9-count></span><button type="button" class="mini-btn" data-r9-next>Далее</button></div><div class="candidate-table"><div class="candidate-head"><span>Результат</span><span>Код</span><span>Источник</span><span>Категория</span><span>Расположение</span><span>Основание и действие</span><span>Мастер</span></div><div data-r9-rows></div></div>';
  if(lines.has(priorLine))panel.querySelector('[data-r9-line]').value=priorLine;
  for(const key of ['query','source','line','status']){const el=panel.querySelector('[data-r9-'+key+']');el.addEventListener(key==='query'?'input':'change',()=>{page=0;render()})}
  panel.querySelector('[data-r9-refresh]').onclick=analyze;
  panel.querySelector('[data-r9-prev]').onclick=()=>{page--;render()};panel.querySelector('[data-r9-next]').onclick=()=>{page++;render()};
  panel.querySelector('[data-r9-csv]').onclick=()=>{const blob=new Blob(['\ufeff',A.csv(report)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='LUBRICA_R9_candidate_preview.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),200)};
  render();
  const scope=()=>panel.querySelector('[data-r9-line]')?.value||'';
  global.LubricaPlantRouteBridgeUI?.install?.(panel,getDb,scope,analyze);
  global.LubricaPlantAcceptanceUI?.install?.(panel,getDb,scope,analyze);
  global.LubricaComplexCadenceUI?.install?.(panel,getDb,scope,analyze);
  global.LubricaPlantBatchUI?.install?.(panel,getDb,report,scope,analyze);
 }
 button.onclick=()=>{const opening=panel.style.display==='none';panel.style.display=opening?'':'none';if(opening)analyze()};
}
global.LubricaPlantCompletionUI=Object.freeze({install});
})(window);
