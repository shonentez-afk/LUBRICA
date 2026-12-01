"""Synthetic UI integration for the real R9 acceptance and route modules."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
modules = re.compile(r"^(core/database-(schema|normalizer|migrations|safety)\.js|core/(database|migration|ids|state)\.js|structure/context\.js|bearings/(catalog-data|multi-oem-data|fleet-gap-data|library|offline-evidence|source-registry|calculator)\.js|components/(?!library-ui)[^/]+\.js|motors/(motor-oem-data|motor-method-resolver|motor-calculator|motor-ui)\.js|calculations/(.*-calculator|gearbox-architecture|engineering-sources|non-bearing-provenance)\.js|import/(component-classifier|lubrication-domain-cleanup|candidate-finalizer)\.js|conveyors/.*\.js|rotating/.*\.js|oscillating/.*\.js|fans/.*\.js|machines/.*\.js|qa/(engineering-decisions|point-acceleration|task-readiness|qa-engine|safe-bulk|plant-completion|plant-batch|plant-special|plant-special-ui|plant-batch-ui|plant-route-bridge|plant-route-bridge-ui|plant-acceptance|plant-acceptance-ui)\.js|routes/(route-auto-grouping|route-due|route-workload|route-automation|route-engine|route-planning|route-preparation|route-plan-fact)\.js|checklist/checklist-engine\.js|lubrication/analog-transfer\.js)$")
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
    page.set_content('<main><select data-r9-line><option value="">Все линии</option><option value="L1">L1</option></select><section id="panel"></section></main>')
    page.evaluate('window.LubricaSystem={registerModule(){},notify(){}};window.LubricaApp={refreshFromCore(){}};')
    for path in paths:
        page.add_script_tag(path=str(root/path))
    page.evaluate(r'''() => {
      const W=window,S=W.LubricaCore.State;
      W.LubricaCore.Storage={saveRecovery(){return Promise.resolve(true)}};
function fixture(){const d=W.LubricaCore.DatabaseSchema.createEmpty('R9 pass2 QA');d.plants=[{id:'P',name:'QA'}];d.lines=[{id:'L1',plantId:'P',name:'L1'},{id:'L2',plantId:'P',name:'L2'}];d.areas=[{id:'A1',lineId:'L1',name:'A1'},{id:'A2',lineId:'L2',name:'A2'}];d.materials=[{id:'G',code:'G',name:'QA grease',kind:'grease',approved:true,status:'active',sourceReference:'Synthetic fixture'},{id:'O',code:'O',name:'QA oil',kind:'oil',approved:true,status:'active',sourceReference:'Synthetic fixture'}];d.tools=[{id:'TL',code:'TL',name:'QA tool',status:'active'}];return d;}
function addBearing(d,i,{review=false,line='L1',interval='7 дней'}={}){const j=String(i),eid='E'+j,pid='P'+j,nid='N'+j,tid='T'+j;d.equipment.push({id:eid,name:'Станок QA '+j,externalCode:'EQ-'+j,lineId:line,areaId:line==='L1'?'A1':'A2',equipmentType:'other',status:'active'});d.nodes.push({id:nid,equipmentId:eid,name:'Опора'});d.lubricationPoints.push({id:pid,equipmentId:eid,nodeId:nid,name:'Опора UCP212',category:'bearing',status:'confirmed',bearing:{effectiveDesignation:'UCP212',structuralDesignation:'UCP212',baseDesignation:'UCP212',bearingType:'bearing_unit',d:60,D:110,B:65.1,catalogId:'BRG-UCP212',sourceType:'builtin'},componentBinding:{libraryEntryId:'BRG-UCP212',matchStatus:'matched',libraryCategory:'bearing',matchConfidence:1},targetMaterialId:'G',engineeringSources:{physical:{status:'engineer_confirmed',reference:'Synthetic inspection QA',serviceAccessConfirmed:true}}});d.tasks.push({id:tid,lubricationPointId:pid,activityType:'regrease',operation:'Досмазывание',approvalStatus:review?'review':'approved',verified:!review,materialMode:'explicit',materialId:'G',materialName:'QA grease',toolId:'TL',quantity:{approved:review?'':'8',unit:'г',source:review?'':'Synthetic QA quantity'},schedule:{legacyText:review?'':interval,source:review?'':'Synthetic QA interval'}});return pid;}
function prepared(d,i=1){addBearing(d,i,{review:true});const t=d.tasks.at(-1);t.quantity={approved:'',calculated:8,unit:'\u0433',source:'Synthetic checked OEM dose'};t.schedule={calculatedHours:500,rule:'hours',source:'Synthetic checked OEM interval'};return t;}
      const d=fixture();prepared(d);S.activateDatabase(d,'json');const get=()=>S.getDatabase();W.qaBefore=JSON.stringify(get());const panel=document.getElementById('panel'),line=()=>document.querySelector('[data-r9-line]').value;W.LubricaPlantAcceptanceUI.install(panel,get,line,()=>{});W.LubricaPlantRouteBridgeUI.install(panel,get,line,()=>{});
    }''')
    page.locator('details > summary').click()
    page.locator('[data-ac-id="T1"]').check()
    page.locator('[data-ac-reason]').fill('Synthetic verified physical support and norm')
    page.locator('[data-ac-reference]').fill('Synthetic QA drawing and interval 001')
    page.locator('[data-ac-preview]').click()
    assert page.locator('[data-ac-apply]').is_disabled()
    page.locator('[data-ac-proof]').check()
    page.locator('[data-ac-preview]').click()
    assert not page.locator('[data-ac-apply]').is_disabled(), page.locator('[data-ac-result]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())===qaBefore')
    page.locator('[data-ac-apply]').click()
    assert page.evaluate("LubricaCore.State.getDatabase().tasks[0].approvalStatus==='approved' && LubricaCore.State.getDatabase().tasks[0].quantity.approved==='8' && LubricaCore.State.getDatabase().tasks[0].schedule.approvedHours===500")
    assert page.evaluate('LubricaPlantAcceptance.canUndo()')
    page.locator('[data-r9route-preview]').click()
    assert not page.locator('[data-r9route-apply]').is_disabled(), page.locator('[data-r9route-result]').inner_text()
    page.locator('[data-r9route-apply]').click()
    assert page.evaluate("LubricaCore.State.getDatabase().routes.length===1 && LubricaCore.State.getDatabase().routes[0].status==='draft' && LubricaCore.State.getDatabase().routes[0].taskIds.includes('T1')")
    assert not page.evaluate('LubricaPlantAcceptance.canUndo()')
    assert not errors, errors
    print('PASS R9 acceptance UI: explicit proof, read-only preview, native approval, draft route, undo guard')
    browser.close()
