#!/usr/bin/env python3
"""R9.1: actual application, native navigation, scoped transactions and screenshots.
All records are synthetic. No plant JSON is published."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-1-native'
OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):
        opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=pw.chromium.launch(**opts)
    context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
    page=context.new_page()
    page.set_default_timeout(25000)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.goto((ROOT/'index.html').as_uri(),wait_until='load')
    assert page.evaluate('window.LubricaBootOK===true')
    assert page.evaluate('APP_VERSION')=='1.0.34.3'
    raw=page.evaluate(r'''() => {
const W=window;
function fixture(){const d=W.LubricaCore.DatabaseSchema.createEmpty('R9 pass2 QA');d.plants=[{id:'P',name:'QA'}];d.lines=[{id:'L1',plantId:'P',name:'L1'},{id:'L2',plantId:'P',name:'L2'}];d.areas=[{id:'A1',lineId:'L1',name:'A1'},{id:'A2',lineId:'L2',name:'A2'}];d.materials=[{id:'G',code:'G',name:'QA grease',kind:'grease',approved:true,status:'active',sourceReference:'Synthetic fixture'},{id:'O',code:'O',name:'QA oil',kind:'oil',approved:true,status:'active',sourceReference:'Synthetic fixture'}];d.tools=[{id:'TL',code:'TL',name:'QA tool',status:'active'}];return d;}
function addBearing(d,i,{review=false,line='L1',interval='7 дней'}={}){const j=String(i),eid='E'+j,pid='P'+j,nid='N'+j,tid='T'+j;d.equipment.push({id:eid,name:'Станок QA '+j,externalCode:'EQ-'+j,lineId:line,areaId:line==='L1'?'A1':'A2',equipmentType:'other',status:'active'});d.nodes.push({id:nid,equipmentId:eid,name:'Опора'});d.lubricationPoints.push({id:pid,equipmentId:eid,nodeId:nid,name:'Опора UCP212',category:'bearing',status:'confirmed',bearing:{effectiveDesignation:'UCP212',structuralDesignation:'UCP212',baseDesignation:'UCP212',bearingType:'bearing_unit',d:60,D:110,B:65.1,catalogId:'BRG-UCP212',sourceType:'builtin'},componentBinding:{libraryEntryId:'BRG-UCP212',matchStatus:'matched',libraryCategory:'bearing',matchConfidence:1},targetMaterialId:'G',engineeringSources:{physical:{status:'engineer_confirmed',reference:'Synthetic inspection QA',serviceAccessConfirmed:true}}});d.tasks.push({id:tid,lubricationPointId:pid,activityType:'regrease',operation:'Досмазывание',approvalStatus:review?'review':'approved',verified:!review,materialMode:'explicit',materialId:'G',materialName:'QA grease',toolId:'TL',quantity:{approved:review?'':'8',unit:'г',source:review?'':'Synthetic QA quantity'},schedule:{legacyText:review?'':interval,source:review?'':'Synthetic QA interval'}});return pid;}
function prepared(d,i=1){addBearing(d,i,{review:true});const t=d.tasks.at(-1);t.quantity={approved:'',calculated:8,unit:'\u0433',source:'Synthetic checked OEM dose'};t.schedule={calculatedHours:500,rule:'hours',source:'Synthetic checked OEM interval'};return t;}
const d=fixture();
prepared(d,1);prepared(d,2);
const t1=d.tasks.find(t=>t.id==='T1'),p1=d.lubricationPoints.find(p=>p.id==='P1');
p1.bearing.calculation={calculatedRelubeDoseG:8,relubeDoseSource:'Synthetic checked OEM dose',calculatedRelubeIntervalHours:500,relubeIntervalSource:'Synthetic checked OEM interval',rule:'hours'};
t1.quantity={approved:'',unit:'г',source:''};t1.schedule={rule:'unspecified',source:''};
const e2=d.equipment.find(e=>e.id==='E2');e2.lineId='L2';e2.areaId='A2';
d.areas[0].name='Одинаковый участок';d.areas[1].name='Одинаковый участок';
d.equipment.push({id:'EA3',name:'Станок QA подтверждение',externalCode:'EQ-A3',lineId:'L1',areaId:'A1',equipmentType:'other',status:'active'});
d.components.push({id:'CA3',equipmentId:'EA3',externalCode:'QA-B3',name:'Подшипник UCP 212',candidateState:'candidate',candidateKind:'point',candidateCategory:'bearing',status:'active'});
d.components.push({id:'CB2',equipmentId:'E2',externalCode:'QA-B2',name:'Деталь QA другой линии',candidateState:'review',status:'active'});
return JSON.stringify(d);
}''')
    page.locator('#jsonFileInput').set_input_files({'name':'r9-1-synthetic.json','mimeType':'application/json','buffer':raw.encode('utf8')})
    page.wait_for_function('LubricaCore.State.isDemo()===false')
    page.locator('[data-view="structureView"]').click()
    page.evaluate("LubricaStructure.selectEntity('area','A1')")
    page.locator('#plantStructureBtn').click()
    dlg=page.locator('#plantCompletionDialog')
    assert dlg.is_visible()
    assert dlg.get_attribute('data-plant-mode')=='structure'
    assert dlg.locator('[data-plant-line]').input_value()=='L1'
    assert dlg.locator('[data-plant-area]').input_value()=='A1'
    assert not dlg.locator('[data-manifest]').is_visible()
    assert not dlg.locator('[data-fill]').is_checked()
    assert dlg.locator('[data-context]').is_checked()
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
    other=page.evaluate("JSON.stringify(LubricaCore.State.getDatabase().components.find(c=>c.id==='CB2'))")
    dlg.locator('details > summary').filter(has_text='Подтвердить реальные места').click()
    dlg.locator('[data-sp-action]').select_option('point')
    dlg.locator('[data-sp-search]').fill('UCP')
    dlg.locator('[data-sp-id="CA3"]').check()
    dlg.locator('[data-sp-loc]').fill('Фактическая опора QA')
    dlg.locator('[data-sp-feed]').fill('Пресс-маслёнка')
    dlg.locator('[data-sp-activity]').select_option('regrease')
    dlg.locator('[data-sp-qty]').fill('8')
    dlg.locator('[data-sp-interval]').fill('500')
    dlg.locator('[data-sp-material]').select_option('G')
    dlg.locator('[data-sp-reason]').fill('Synthetic verified support')
    dlg.locator('[data-sp-reference]').fill('Synthetic drawing and inspection 001')
    dlg.locator('[data-sp-proof]').check()
    dlg.locator('[data-sp-stage]').click()
    assert 'Подготовлено 1' in dlg.locator('[data-sp-staged]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    dlg.locator('[data-preview]').click()
    assert dlg.locator('[data-apply]').is_enabled(),dlg.locator('[data-result]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    page.screenshot(path=str(OUT/'01-structure-preview.png'))
    dlg.locator('[data-apply]').click()
    page.wait_for_function("LubricaCore.State.getDatabase().lubricationPoints.length===3")
    assert page.evaluate("JSON.stringify(LubricaCore.State.getDatabase().components.find(c=>c.id==='CB2'))")==other
    assert page.evaluate("() => {const d=LubricaCore.State.getDatabase();return d.tasks.length===3&&d.tasks.every(t=>t.approvalStatus==='review')&&!d.routes.length}")
    assert 'Изменения применены' in dlg.locator('[data-plant-message]').inner_text()
    assert page.locator('#pointsBody tr[data-id]').count()==3
    assert dlg.locator('[data-plant-save]').is_visible()
    dlg.get_by_role('button',name='Перейти к заполнению норм',exact=True).click()
    page.wait_for_function("document.getElementById('plantCompletionDialog').dataset.plantMode==='map'")
    assert dlg.is_visible()
    assert dlg.locator('[data-plant-line]').input_value()=='L1'
    assert dlg.locator('[data-plant-area]').input_value()=='A1'
    assert dlg.locator('[data-fill]').is_checked()
    assert not dlg.locator('[data-context]').is_checked()
    assert not dlg.locator('[data-manifest]').is_visible()
    assert dlg.locator('[data-sp-search]').count()==0
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
    row=page.locator('#pointsBody tr[data-id="T1"]')
    assert not row.locator('[data-col="qty"]').text_content().strip()
    dlg.locator('[data-preview]').click()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    assert dlg.locator('[data-apply]').is_enabled(),dlg.locator('[data-result]').inner_text()
    assert 'Дополнено: 1' in dlg.locator('[data-result]').inner_text()
    page.screenshot(path=str(OUT/'02-map-preview.png'))
    dlg.locator('[data-apply]').click()
    assert page.evaluate("LubricaCore.State.getDatabase().tasks.find(t=>t.id==='T1').quantity.calculated===8")
    assert '8 г' in row.locator('[data-col="qty"]').text_content()
    assert '500 ч' in row.text_content()
    assert 'Изменения применены' in dlg.locator('[data-plant-message]').inner_text()
    assert dlg.locator('[data-plant-save]').is_visible()
    # The same action is idempotent and clearly explains why nothing is written.
    dlg.locator('[data-preview]').click()
    assert dlg.locator('[data-apply]').is_disabled()
    assert 'без допустимых новых значений' in dlg.locator('[data-result]').inner_text()
    dlg.get_by_role('button',name='Утвердить мероприятия',exact=True).click()
    page.wait_for_function("document.getElementById('plantCompletionDialog').dataset.plantMode==='acceptance'")
    assert dlg.locator('[data-plant-line]').input_value()=='L1'
    assert dlg.locator('[data-plant-area]').input_value()=='A1'
    assert dlg.locator('[data-ac-id="T1"]').is_visible()
    assert dlg.locator('[data-ac-id="T2"]').count()==0
    dlg.locator('[data-ac-id="T1"]').check()
    dlg.locator('[data-ac-reason]').fill('Synthetic verified service and norms')
    dlg.locator('[data-ac-reference]').fill('Synthetic drawing and OEM procedure')
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
    dlg.locator('[data-ac-preview]').click()
    assert dlg.locator('[data-ac-apply]').is_disabled()
    dlg.locator('[data-ac-proof]').check()
    dlg.locator('[data-ac-preview]').click()
    assert dlg.locator('[data-ac-apply]').is_enabled(),dlg.locator('[data-ac-result]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    page.screenshot(path=str(OUT/'03-approval-preview.png'))
    dlg.locator('[data-ac-apply]').click()
    page.wait_for_function("LubricaCore.State.getDatabase().tasks.find(t=>t.id==='T1').approvalStatus==='approved'")
    assert page.evaluate("LubricaCore.State.getDatabase().tasks.find(t=>t.id==='T2').approvalStatus==='review'")
    assert page.evaluate("LubricaCore.State.getDatabase().routes.length===0")
    assert page.locator('#pointsBody tr[data-id="T1"] .status-pill').evaluate("(el)=>el.classList.contains('ready')")
    assert 'Изменения применены' in dlg.locator('[data-plant-message]').inner_text()
    dlg.locator('menu [data-plant-close]').click()
    assert page.locator('#programQA').evaluate("(el)=>el.classList.contains('active')")
    page.locator('#programQA [data-ready-line]').select_option('L2')
    assert page.locator('#programQA [data-plant-open="acceptance"]').count()==1
    page.locator('#programQA [data-plant-open="acceptance"]').click()
    assert dlg.locator('[data-plant-line]').input_value()=='L2'
    assert dlg.locator('[data-ac-id="T2"]').is_visible()
    assert dlg.locator('[data-ac-id="T1"]').count()==0
    dlg.locator('menu [data-plant-close]').click()
    # Candidate list remains native; the button opens the common dialog, not a second list.
    page.locator('[data-view="candidatesView"]').click()
    assert page.locator('#candidateTable').count()==1
    assert page.locator('#candidateContent [data-r9-open]').count()==1
    assert page.locator('#candidateContent [data-r9-rows]').count()==0
    assert page.locator('#candidateContent [data-r9route-preview]').count()==0
    page.locator('#candidateContent [data-r9-open]').click()
    assert dlg.is_visible()
    dlg.locator('menu [data-plant-close]').click()
    # Existing route master and native calendar retain authority over route operations.
    page.locator('[data-view="routes"]').click()
    page.locator('#autoCreateRoute').click()
    assert page.locator('#routeExecutionDialog [data-r5="preview"]').is_visible()
    assert page.locator('[data-r9route-preview]:visible').count()==0
    page.locator('#routeExecutionDialog [data-r5="cancel"]').click()
    page.locator('#routePlanning').click()
    assert page.locator('[data-complex-cadence-host]').count()==1
    page.evaluate("Array.from(document.querySelectorAll('dialog[open]')).forEach(d=>d.close())")
    page.locator('[data-view="dashboard"]').click()
    assert page.locator('[data-plant-kpi]').count()==4
    assert page.locator('[data-plant-next-action]').is_visible()
    page.screenshot(path=str(OUT/'04-dashboard.png'))
    page.locator('[data-view="settings"]').click()
    page.locator('#plantExpertBtn').click()
    assert dlg.get_attribute('data-plant-mode')=='expert'
    assert dlg.locator('[data-template]').is_visible()
    assert dlg.locator('[data-manifest]').is_visible()
    dlg.locator('[data-plant-line]').select_option('L1')
    dlg.locator('[data-plant-area]').select_option('A1')
    with page.expect_download() as downloaded:
        dlg.locator('[data-template]').click()
    import json
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as tmp:
        target=Path(tmp)/'registry.json'
        downloaded.value.save_as(target)
        reg=json.loads(target.read_text(encoding='utf8'))
        assert not any(x.get('componentId')=='CB2' for x in reg['manifest'])
    dlg.locator('menu [data-plant-close]').click()
    # Map toolbar remains usable at the narrower desktop size.
    page.set_viewport_size({'width':1280,'height':800})
    page.locator('[data-view="workspace"]').click()
    assert page.locator('#plantCalculateBtn').is_visible()
    page.locator('#plantCalculateBtn').click()
    assert dlg.is_visible()
    assert dlg.locator('menu [data-preview]').is_visible()
    assert page.evaluate("() => {const d=document.getElementById('plantCompletionDialog').getBoundingClientRect();return d.left>=0&&d.right<=innerWidth+1&&d.top>=0&&d.bottom<=innerHeight+1}")
    page.screenshot(path=str(OUT/'05-map-1280.png'))
    assert not errors,errors
    browser.close()
print('PASS R9.1 actual file://: native structure, scope, physical confirmation, map, approval, standard routes/calendar, dashboard, expert registry, narrow desktop')
