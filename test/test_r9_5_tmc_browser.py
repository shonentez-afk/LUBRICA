#!/usr/bin/env python3
"""R9.5 synthetic file-origin UI: scoped TMC classification and single point LAGD."""
import os, json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-5-tmc';OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=pw.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True);page.set_default_timeout(30000)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    page.goto((ROOT/'index.html').as_uri(),wait_until='load');page.wait_for_function('window.LubricaBootOK===true')
    assert page.evaluate('APP_VERSION')==json.loads((ROOT/'manifest.json').read_text(encoding='utf-8'))['version']
    raw=page.evaluate('''() => { const d=LubricaCore.DatabaseSchema.createEmpty('R9.5 QA');d.plants=[{id:'P',name:'QA'}];d.lines=[{id:'L1',plantId:'P',name:'Line 1'},{id:'L2',plantId:'P',name:'Line 2'}];d.areas=[{id:'A1',lineId:'L1',name:'Same area'},{id:'A2',lineId:'L2',name:'Same area'}];
 function eq(id,line='L1'){const e={id,lineId:line,areaId:line==='L1'?'A1':'A2',externalCode:'EQ-'+id,name:'Станок QA '+id,equipmentType:'other',origin:'import',status:'active'};d.equipment.push(e);return e;}
 function part(id,e,name,state='unclassified',category=null){d.components.push({id,equipmentId:e.id,externalCode:'TM-'+id,name,candidateState:state,candidateCategory:category,candidateKind:'review',status:'active',origin:'import'});}
 const e=eq('E1'),e2=eq('E2'),e3=eq('E3','L2');part('BELT1',e,'Ремень зубчатый QA');part('BELT2',e2,'Ремень зубчатый QA');part('BELT3',e3,'Ремень зубчатый QA');part('C1',e,'Лубрикатор LAGD 125/EM2');part('C2',e,'Лубрикатор LAGD 125/HB2');part('B1',e,'Подшипник UCP 212');
 d.nodes=[{id:'N1',equipmentId:e.id,name:'Опора'},{id:'N2',equipmentId:e3.id,name:'Опора'}];
 for(const [id,n,owner] of [['P1','N1',e],['P2','N2',e3]])d.lubricationPoints.push({id,nodeId:n,equipmentId:owner.id,name:'Физическая опора '+id,category:'bearing',status:'confirmed',bearing:{effectiveDesignation:'UCP212',structuralDesignation:'UCP212',baseDesignation:'UCP212',bearingType:'bearing_unit',d:60,D:110,B:65.1,catalogId:'BRG-UCP212',sourceType:'builtin'},engineeringSources:{physical:{status:'engineer_confirmed',reference:'Synthetic inspected support',serviceAccessConfirmed:true}}});
 d.tasks=[{id:'T1',lubricationPointId:'P1',activityType:'condition_check',operation:'Контроль состояния',approvalStatus:'review',verified:false,materialMode:'none',quantity:{approved:'',unit:'',source:''},schedule:{legacyText:'7 дн.',source:'Synthetic inspection',calendarValue:7,calendarUnit:'days'}}];
 d.materials=[{id:'M1',name:'Смазка SKF LGEM 2',kind:'grease',status:'active',approved:true,sourceReference:'Synthetic approved OEM material'},{id:'M2',name:'Смазка SKF LGHB 2',kind:'grease',status:'active',approved:true,sourceReference:'Synthetic approved OEM material'}];return JSON.stringify(d); }''')
    page.locator('#jsonFileInput').set_input_files({'name':'r9-5-synthetic.json','mimeType':'application/json','buffer':raw.encode()})
    page.wait_for_function('LubricaCore.State.isDemo()===false');page.locator('[data-view="structureView"]').click();page.evaluate("LubricaStructure.selectEntity('area','A1')")
    panel=page.locator('#structureDetail [data-recovery-panel]');dlg=page.locator('#structureRecoveryDialog')
    panel.locator('[data-tmc-open]').click();assert dlg.is_visible();dlg.locator('[data-tmc-auto-select]').click()
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())');dlg.locator('[data-tmc-preview]').click();page.wait_for_function("document.querySelector('[data-tmc-apply]').disabled===false")
    assert 'Новых точек: 0' in dlg.locator('[data-tmc-result]').inner_text();assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    page.screenshot(path=str(OUT/'01-scoped-tmc.png'));dlg.locator('[data-tmc-apply]').click();page.wait_for_function("LubricaCore.State.getDatabase().components.find(c=>c.id==='C1').candidateCategory==='automatic_lubricator'")
    assert page.evaluate("LubricaCore.State.getDatabase().components.find(c=>c.id==='BELT3').candidateState")=='unclassified';assert page.evaluate('LubricaCore.State.getDatabase().lubricationPoints.length')==2
    dlg.locator('menu [data-tmc-close]').click();panel.locator('[data-tmc-lagd]').click();dlg.locator('[data-tmc-device]').select_option('C1')
    def f(k):return dlg.locator('[data-tmc-f="'+k+'"]')
    for k,v in {'actualDesignation':'LAGD 125/EM2','location':'QA lubricator','feedMethod':'QA direct line','reference':'Synthetic inspected drawing','reason':'Synthetic checked service point','settingMonths':4,'replacementMonths':3,'inspectionDays':7,'ambientMinC':10,'ambientMaxC':35,'backPressureBar':1,'feedLineMm':100,'settingSource':'Synthetic calculated setting','scheduleSource':'Synthetic service schedule'}.items():f(k).fill(str(v))
    assert f('targetPointId').locator('option[value="P2"]').count()==0
    assert f('materialId').locator('option[value="M2"]').count()==0
    f('targetPointId').select_option('P1');f('materialId').select_option('M1')
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())');dlg.locator('[data-tmc-preview]').click();assert dlg.locator('[data-tmc-apply]').is_disabled()
    for k in ['singlePointConfirmed','applicationConfirmed','feedConfirmed','physicalConfirmed','confirmed']:f(k).check()
    dlg.locator('[data-tmc-preview]').click();assert dlg.locator('[data-tmc-apply]').is_enabled(),dlg.locator('[data-tmc-result]').inner_text();assert '125 мл' in dlg.locator('[data-tmc-result]').inner_text();assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    page.screenshot(path=str(OUT/'02-lagd.png'));dlg.locator('[data-tmc-apply]').click();page.wait_for_function("LubricaCore.State.getDatabase().lubricationPoints.some(p=>p.category==='automatic_lubricator')")
    assert page.evaluate("() => {const d=LubricaCore.State.getDatabase(),p=d.lubricationPoints.find(p=>p.category==='automatic_lubricator'),ts=d.tasks.filter(t=>t.lubricationPointId===p.id);return p.automaticLubricator.targetPointId==='P1'&&ts.length===2&&ts.every(t=>t.approvalStatus==='review'&&!t.verified)&&ts.some(t=>t.quantity.calculated===125)&&d.routes.length===0&&LubricaTmcRecovery.auditLubricators(d).length===0}")
    page.evaluate('window.showSaveFilePicker=undefined')
    with page.expect_download() as downloaded:page.evaluate('exportJson({asCopy:true})')
    with TemporaryDirectory() as tmp:
        saved=Path(tmp)/'r9-5.json';downloaded.value.save_as(saved);assert len(json.loads(saved.read_text(encoding='utf-8'))['tasks'])==3
        page.reload(wait_until='load');page.wait_for_function('window.LubricaBootOK===true');page.locator('#jsonFileInput').set_input_files(str(saved));page.wait_for_function('LubricaCore.State.isDemo()===false');assert page.evaluate('LubricaTmcRecovery.auditLubricators(LubricaCore.State.getDatabase()).length')==0
    assert not errors,errors;browser.close()
print('PASS R9.5 file-origin TMC workbench, scoped exact selection, LAGD proof, material/target filters, native transaction and reopen')
