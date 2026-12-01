"""Synthetic browser integration of the complex deadline monitor and native calendar."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
modules = re.compile(r"^(core/database-(schema|normalizer|migrations|safety)\.js|core/(database|migration|ids|state)\.js|structure/context\.js|bearings/(catalog-data|multi-oem-data|fleet-gap-data|library|offline-evidence|source-registry|calculator)\.js|components/(?!library-ui)[^/]+\.js|motors/(motor-oem-data|motor-method-resolver|motor-calculator|motor-ui)\.js|calculations/(.*-calculator|gearbox-architecture|engineering-sources|non-bearing-provenance)\.js|import/(component-classifier|lubrication-domain-cleanup|candidate-finalizer)\.js|conveyors/.*\.js|rotating/.*\.js|oscillating/.*\.js|fans/.*\.js|machines/.*\.js|qa/(engineering-decisions|point-acceleration|task-readiness|qa-engine|safe-bulk|plant-completion|plant-batch|plant-special|plant-special-ui|plant-batch-ui|plant-route-bridge|plant-route-bridge-ui|plant-acceptance|plant-acceptance-ui)\.js|routes/(route-auto-grouping|route-due|route-workload|route-automation|route-engine|route-planning|route-preparation|route-plan-fact|route-complex-cadence|route-complex-cadence-ui|route-planning-ui|route-compact-ui|routes-ui)\.js|checklist/checklist-engine\.js|lubrication/analog-transfer\.js)$")
paths = [m for m in re.findall(r'<script src="\./([^" ]+)"', (root/'index.html').read_text(encoding='utf8')) if modules.fullmatch(m)]
with sync_playwright() as pw:
    opts = {'headless': True, 'args': ['--no-sandbox', '--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):
        opts['executable_path'] = os.environ['CHROMIUM_EXECUTABLE']
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    page.on('dialog', lambda d: d.accept())
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<main><select data-r9-line><option value="">Все линии</option><option value="L1">L1</option></select><section id="panel"></section><dialog id="routePlanningDialog"></dialog><dialog id="routeExecutionDialog"></dialog><section id="fact"></section></main>')
    page.evaluate('window.LubricaSystem={registerModule(){},notify(){}};window.LubricaApp={refreshFromCore(){}};')
    for path in paths:
        page.add_script_tag(path=str(root/path))
    page.evaluate(r'''() => {
      const W=window,S=W.LubricaCore.State;
      W.LubricaCore.Storage={saveRecovery(){return Promise.resolve(true)}};
function fixture(){const d=W.LubricaCore.DatabaseSchema.createEmpty('R9 pass2 QA');d.plants=[{id:'P',name:'QA'}];d.lines=[{id:'L1',plantId:'P',name:'L1'},{id:'L2',plantId:'P',name:'L2'}];d.areas=[{id:'A1',lineId:'L1',name:'A1'},{id:'A2',lineId:'L2',name:'A2'}];d.materials=[{id:'G',code:'G',name:'QA grease',kind:'grease',approved:true,status:'active',sourceReference:'Synthetic fixture'},{id:'O',code:'O',name:'QA oil',kind:'oil',approved:true,status:'active',sourceReference:'Synthetic fixture'}];d.tools=[{id:'TL',code:'TL',name:'QA tool',status:'active'}];return d;}
function addBearing(d,i,{review=false,line='L1',interval='7 дней'}={}){const j=String(i),eid='E'+j,pid='P'+j,nid='N'+j,tid='T'+j;d.equipment.push({id:eid,name:'Станок QA '+j,externalCode:'EQ-'+j,lineId:line,areaId:line==='L1'?'A1':'A2',equipmentType:'other',status:'active'});d.nodes.push({id:nid,equipmentId:eid,name:'Опора'});d.lubricationPoints.push({id:pid,equipmentId:eid,nodeId:nid,name:'Опора UCP212',category:'bearing',status:'confirmed',bearing:{effectiveDesignation:'UCP212',structuralDesignation:'UCP212',baseDesignation:'UCP212',bearingType:'bearing_unit',d:60,D:110,B:65.1,catalogId:'BRG-UCP212',sourceType:'builtin'},componentBinding:{libraryEntryId:'BRG-UCP212',matchStatus:'matched',libraryCategory:'bearing',matchConfidence:1},targetMaterialId:'G',engineeringSources:{physical:{status:'engineer_confirmed',reference:'Synthetic inspection QA',serviceAccessConfirmed:true}}});d.tasks.push({id:tid,lubricationPointId:pid,activityType:'regrease',operation:'Досмазывание',approvalStatus:review?'review':'approved',verified:!review,materialMode:'explicit',materialId:'G',materialName:'QA grease',toolId:'TL',quantity:{approved:review?'':'8',unit:'г',source:review?'':'Synthetic QA quantity'},schedule:{legacyText:review?'':interval,source:review?'':'Synthetic QA interval'}});return pid;}
function prepared(d,i=1){addBearing(d,i,{review:true});const t=d.tasks.at(-1);t.quantity={approved:'',calculated:8,unit:'\u0433',source:'Synthetic checked OEM dose'};t.schedule={calculatedHours:500,rule:'hours',source:'Synthetic checked OEM interval'};return t;}
      const d=fixture();addBearing(d,1);const t=d.tasks[0];t.schedule={rule:'whichever_first',legacyText:'8000 \u0447',runtimeHours:8000,calculatedHours:8000,calculatedCalendarMonths:12,firstChangeHours:300,source:'Synthetic checked OEM interval'};
      S.activateDatabase(d,'json');const get=()=>S.getDatabase();W.qaBefore=JSON.stringify(get());W.qaToday=W.LubricaRouteDue.today();W.qaAnchor=W.LubricaRoutePlanning.addInterval(W.qaToday,{kind:'days',value:-10});W.qaEnd=W.LubricaRoutePlanning.addInterval(W.qaToday,{kind:'days',value:30});
      W.LubricaComplexCadenceUI.install(document.getElementById('panel'),get,()=>document.querySelector('[data-r9-line]').value);
    }''')
    p=page.locator('#panel [data-cx-panel]')
    p.locator('summary').click()
    p.locator('[data-cx-id="T1"]').click()
    p.locator('[data-cx-phase]').select_option('first')
    p.locator('[data-cx-anchor]').fill(page.evaluate('qaAnchor'))
    p.locator('[data-cx-reference]').fill('Synthetic verified oil service 001')
    p.locator('[data-cx-counter-id]').fill('main')
    p.locator('[data-cx-anchor-reading]').fill('0')
    p.locator('[data-cx-reading]').fill('320')
    p.locator('[data-cx-reading-date]').fill(page.evaluate('qaToday'))
    p.locator('[data-cx-proof]').check()
    p.locator('[data-cx-execute]').check()
    p.locator('[data-cx-preview]').click()
    assert not p.locator('[data-cx-apply]').is_disabled(),p.locator('[data-cx-result]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())===qaBefore')
    p.locator('[data-cx-apply]').click()
    page.evaluate(r'''() => {
      const S=LubricaCore.State,E=LubricaRouteEngine,P=LubricaRoutePlanning;
      const d=S.getDatabase(),p=E.previewAutoGrouping({},d),r=E.applyAutoGrouping({},p.token,d,{persist:false});if(!r.ok)throw Error(JSON.stringify(r));S.activateDatabase(r.database,'json');
      window.qaRoute=E.routeEntries()[0];window.esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
      window.renderRoutes=()=>{};LubricaRoutesUI.openRouteDueDialog(document.getElementById('panel'),qaRoute);
    }''')
    dlg=page.locator('#routeExecutionDialog')
    assert dlg.is_visible()
    assert dlg.locator('[data-cx-route-activate]').is_visible()
    dlg.locator('[data-cx-route-activate]').click()
    page.evaluate(r'''() => {
      const S=LubricaCore.State,E=LubricaRouteEngine,P=LubricaRoutePlanning,K=LubricaChecklistEngine,d=S.getDatabase();if(d.routes[0].status!=='active')throw Error('not active');
      const r=P.commit({startDate:qaToday,endDate:qaEnd},d);if(!r.ok||r.created!==1)throw Error(JSON.stringify(r));const db=S.getDatabase(),job=db.routePlanItems[0];
      const run=K.createRun(job.routeId,{date:qaToday,performer:'QA',shift:'1',planItemId:job.id});if(!run)throw Error('no run');window.qaRun=run.id;
      document.getElementById('fact').innerHTML=LubricaRouteCompactUI.render(run.routeSnapshot,{run,editable:true});
    }''')
    f=page.locator('#fact')
    assert f.locator('[data-task-meter="T1"]').is_visible()
    f.locator('[data-task-meter="T1"]').fill('325')
    assert page.evaluate("(()=>{const K=LubricaChecklistEngine;K.updateTask(qaRun,'T1',{done:true,resultStatus:'completed'});return K.completeRun(qaRun)===null})()")
    page.evaluate("()=>{const K=LubricaChecklistEngine;K.updateTask(qaRun,'T1',{runtimeMeterHours:document.querySelector('#fact [data-task-meter]').value});if(!K.completeRun(qaRun))throw Error('completion blocked')}")
    assert page.evaluate("LubricaCore.State.getDatabase().tasks[0].r9ComplexBasis.phase==='regular' && LubricaCore.State.getDatabase().tasks[0].r9ComplexBasis.runtime_hours.anchorReading===325")
    assert page.evaluate("LubricaComplexCadenceUI.factFields({kind:'complex',complexCounters:[{kind:'cycles',threshold:300}]},{complexCycles:310},'T1',true).includes('data-task-cycles')")
    assert not errors, errors
    print('PASS R9.7 browser: explicit opt-in, route activation dialog, native plan and compact fact, first-to-regular rollover')
    browser.close()
