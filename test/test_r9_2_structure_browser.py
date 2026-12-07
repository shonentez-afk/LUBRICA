#!/usr/bin/env python3
"""Synthetic offline browser regression. Private plant JSON is not used in CI."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-2-structure'
OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):
        opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=pw.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':1440,'height':1000})
    page.set_default_timeout(25000)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.goto((ROOT/'index.html').as_uri(),wait_until='load')
    page.wait_for_function('window.LubricaBootOK===true')
    raw=page.evaluate('''() => {
      const d=LubricaCore.DatabaseSchema.createEmpty('R9.2 synthetic browser');
      d.plants=[{id:'P',name:'QA plant'}];d.lines=[{id:'L1',plantId:'P',name:'Line 1'},{id:'L2',plantId:'P',name:'Line 2'}];
      d.areas=[{id:'A1',lineId:'L1',name:'Packing'},{id:'A2',lineId:'L2',name:'Packing'}];
      d.equipment=[{id:'E1',lineId:'L1',areaId:'A1',name:'Конвейер роликовый QA',externalCode:'QA-E1',equipmentType:'conveyor',origin:'import',status:'active',lubricationDomainStatus:'RELEVANT'},{id:'E2',lineId:'L2',areaId:'A2',name:'Конвейер роликовый QA',externalCode:'QA-E2',equipmentType:'conveyor',origin:'import',status:'active',lubricationDomainStatus:'RELEVANT'},{id:'E3',lineId:'L2',areaId:'A2',name:'Конвейер роликовый QA',externalCode:'QA-E3',equipmentType:'conveyor',origin:'import',status:'active',lubricationDomainStatus:'RELEVANT'}];
      d.components=[{id:'C1',equipmentId:'E1',name:'Узел подшипниковый UCP212',externalCode:'QA-C1',candidateCategory:'bearing',candidateKind:'point',candidateState:'review',status:'active',origin:'import'},{id:'C3',equipmentId:'E3',name:'Узел подшипниковый UCP212',externalCode:'QA-C3',candidateCategory:'bearing',candidateKind:'point',candidateState:'review',status:'active',origin:'import'}];
      return JSON.stringify(d);
    }''')
    page.locator('#jsonFileInput').set_input_files({'name':'r9-2-synthetic.json','mimeType':'application/json','buffer':raw.encode()})
    page.wait_for_function('LubricaCore.State.isDemo()===false')
    page.locator('[data-view="structureView"]').click()
    page.evaluate("LubricaStructure.selectEntity('area','A1')")
    panel=page.locator('#structureDetail [data-recovery-panel]')
    assert panel.is_visible()
    assert panel.locator('[data-rec-eq="E1"]').count()==1
    assert panel.locator('[data-rec-eq="E2"]').count()==0
    panel.locator('[data-rec-eq="E1"]').click()
    panel.locator('[data-rec-add="bearing"]').click()
    dlg=page.locator('#structureRecoveryDialog')
    assert dlg.is_visible()
    def fill(k,v): dlg.locator('[data-f="'+k+'"]').fill(str(v))
    def select(k,v): dlg.locator('[data-f="'+k+'"]').select_option(v)
    def check(k): dlg.locator('[data-f="'+k+'"]').check()
    fill('label','QA shaft');fill('count','10');fill('roles','left; right');select('sourceId','C1');select('mode','manual');fill('feed','Synthetic grease port');fill('reference','Synthetic drawing 001');fill('reason','Synthetic verified configuration')
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
    dlg.locator('[data-rec-preview]').click()
    assert dlg.locator('[data-rec-apply]').is_disabled()
    check('confirmed');dlg.locator('[data-rec-preview]').click()
    assert dlg.locator('[data-rec-apply]').is_enabled(),dlg.locator('[data-rec-result]').inner_text()
    assert dlg.locator('[data-rec-result] tbody tr').count()==20
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    page.screenshot(path=str(OUT/'01-group-preview.png'))
    dlg.locator('[data-rec-apply]').click()
    page.wait_for_function('LubricaCore.State.getDatabase().lubricationPoints.length===20')
    assert panel.locator('.recovery-groups').is_visible()
    assert '20 точек' in panel.locator('.recovery-groups').inner_text()
    assert page.locator('#pointsBody tr[data-id]').count()==20
    page.screenshot(path=str(OUT/'02-native-structure.png'))
    panel.locator('[data-rec-batch]').click()
    dlg.locator('[data-b-scope]').select_option('line:L2')
    assert dlg.locator('[data-b-target="E2"]').is_disabled()
    dlg.locator('[data-b-target="E3"]').check()
    dlg.locator('[data-b-reference]').fill('Synthetic inspected layout 003')
    dlg.locator('[data-b-reason]').fill('Synthetic identical shaft configuration')
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
    dlg.locator('[data-b-preview]').click()
    page.wait_for_function("document.querySelector('[data-b-preview]').disabled===false")
    assert dlg.locator('[data-b-apply]').is_disabled()
    dlg.locator('[data-b-proof]').check()
    dlg.locator('[data-b-preview]').click()
    page.wait_for_function("document.querySelector('[data-b-preview]').disabled===false")
    assert dlg.locator('[data-b-apply]').is_enabled(),dlg.locator('[data-b-result]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    page.screenshot(path=str(OUT/'02b-batch-preview.png'))
    dlg.locator('[data-b-apply]').click()
    page.wait_for_function('LubricaCore.State.getDatabase().lubricationPoints.length===40')
    panel.locator('[data-rec-batch]').click()
    dlg.locator('[data-b-scope]').select_option('line:L2')
    assert dlg.locator('[data-b-target="E3"]').is_disabled()
    dlg.locator('menu [data-b-close]').click()
    page.evaluate("LubricaStructure.selectEntity('equipment','E2')")
    panel.locator('[data-rec-add="bearing"]').click()
    fill('label','QA drum');fill('count','2');fill('roles','left; right');select('mode','manual');fill('feed','Synthetic grease port');fill('reference','Synthetic drawing 002');fill('reason','Synthetic confirmed physical locations');check('confirmed')
    dlg.locator('[data-rec-preview]').click();assert dlg.locator('[data-rec-apply]').is_enabled();dlg.locator('[data-rec-apply]').click()
    assert '4 мест · 0 точек' in panel.locator('.recovery-groups').inner_text()
    panel.locator('[data-rec-edit]').click();fill('mark','UCP212');check('confirmed');dlg.locator('[data-rec-preview]').click()
    assert dlg.locator('[data-rec-apply]').is_enabled(),dlg.locator('[data-rec-result]').inner_text();dlg.locator('[data-rec-apply]').click()
    page.wait_for_function('LubricaCore.State.getDatabase().lubricationPoints.length===44')
    assert page.evaluate("LubricaCore.State.getDatabase().components.filter(c=>c.equipmentId==='E2').length===1")
    panel.locator('[data-rec-add="chain"]').click();fill('label','QA chains');fill('count','8');fill('lengths','3;4;5;6;7;8;9;10');fill('mark','12B-2');select('mode','manual');fill('feed','Synthetic independent manual oiling');fill('reference','Synthetic chain plan 001');fill('reason','Synthetic verified chain lengths');check('independent');check('proposeDose');check('confirmed');dlg.locator('[data-rec-preview]').click()
    assert dlg.locator('[data-rec-apply]').is_enabled(),dlg.locator('[data-rec-result]').inner_text();assert dlg.locator('[data-rec-result] tbody tr').count()==8
    page.screenshot(path=str(OUT/'03-chain-preview.png'));dlg.locator('[data-rec-apply]').click()
    page.wait_for_function('LubricaCore.State.getDatabase().lubricationPoints.length===52')
    assert page.evaluate("LubricaCore.State.getDatabase().tasks.every(t=>t.approvalStatus==='review')&&LubricaCore.State.getDatabase().routes.length===0")
    page.set_viewport_size({'width':1280,'height':800});panel.locator('[data-rec-add="bearing"]').click();assert dlg.locator('menu [data-rec-preview]').is_visible();page.screenshot(path=str(OUT/'04-dialog-1280.png'));dlg.locator('menu [data-rec-close]').click()
    assert not errors,errors
    browser.close()
print('PASS R9.2 actual file://: equipment scoped native structure, 20 supports, batch transfer of 20 supports, missing TMC, 8 chain contours, map refresh, narrow layout')
