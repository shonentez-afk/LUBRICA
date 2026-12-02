#!/usr/bin/env python3
"""Synthetic offline UI test; no plant data. Run in Chromium CI."""
import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-3-special'
OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):
        opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=pw.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.goto((ROOT/'index.html').as_uri(),wait_until='load')
    page.wait_for_function('window.LubricaBootOK===true')
    assert page.evaluate('APP_VERSION')==json.loads((ROOT/'manifest.json').read_text(encoding='utf-8'))['version']
    raw=page.evaluate('''() => {
      const d=LubricaCore.DatabaseSchema.createEmpty('R9.3 synthetic browser');
      d.plants=[{id:'P',name:'QA plant'}];d.lines=[{id:'L1',plantId:'P',name:'Line 1'},{id:'L2',plantId:'P',name:'Line 2'}];
      d.areas=[{id:'A1',lineId:'L1',name:'Same area'},{id:'A2',lineId:'L2',name:'Same area'}];
      function eq(id,type,name,line='L1'){const e={id,lineId:line,areaId:line==='L1'?'A1':'A2',name,externalCode:'QA-'+id,equipmentType:type,origin:'import',status:'active'};d.equipment.push(e);return e;}
      function part(id,e,type,name){d.components.push({id,equipmentId:e.id,externalCode:'QA-'+id,name,candidateState:'equipment',candidateEquipmentType:type,candidateKind:'equipment_template',status:'active',origin:'import'});}
      for(const i of [1,2]){const e=eq('G'+i,'gearbox','Редуктор QA',i===2?'L2':'L1');part('CG'+i,e,'motor_gearbox','SEW EURODRIVE Мотор-редуктор KHF47DRE100M4/TF/V/M1B');}
      for(const i of [1,2]){const e=eq('F'+i,'fan','Вентилятор REITZ KXE QA',i===2?'L2':'L1');e.maintenanceEquipmentType='fan';part('CF'+i,e,'fan','Вентилятор REITZ KXE QA');part('CMF'+i,e,'motor','Электродвигатель LAMMERS 1TZ9 180 M 2');}
      const m=eq('M1','other','Станок QA');part('CM1',m,'motor','Электродвигатель ABB M3AA 280SMB2');eq('FA','fan','Газоход от вентилятора QA');
      return JSON.stringify(d);
    }''')
    page.locator('#jsonFileInput').set_input_files({'name':'r9-3-synthetic.json','mimeType':'application/json','buffer':raw.encode()})
    page.wait_for_function('LubricaCore.State.isDemo()===false')
    page.locator('[data-view="structureView"]').click()
    page.evaluate("LubricaStructure.selectEntity('area','A1')")
    panel=page.locator('#structureDetail [data-recovery-panel]')
    dlg=page.locator('#structureRecoveryDialog')
    def f(k,host=dlg):return host.locator('[data-s-f="'+k+'"]')
    def fill(k,v,host=dlg):f(k,host).fill(str(v))
    def sel(k,v,host=dlg):f(k,host).select_option(v)
    def check(k,host=dlg):f(k,host).check()
    def group(term):
        opts=dlg.locator('[data-s-group] option').all_text_contents()
        found=[i for i,t in enumerate(opts) if term in t]
        assert len(found)==1,opts
        dlg.locator('[data-s-group]').select_option(index=found[0])
    def open_form(kind='gearboxes'):
        panel.locator('[data-special-open]').click();assert dlg.is_visible();sel('kind',kind)
    def proof():
        fill('reference','Synthetic inspected drawing 001');fill('reason','Synthetic verified configuration');check('confirmed')
    def preview(enabled=True):
        before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
        dlg.locator('[data-s-preview]').click()
        page.wait_for_function("document.querySelector('[data-s-preview]').disabled===false")
        assert dlg.locator('[data-s-apply]').is_enabled()==enabled,dlg.locator('[data-s-result]').inner_text()
        assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    open_form();group('KHF47');assert dlg.locator('[data-s-target="CG1"]').is_visible();assert dlg.locator('[data-s-target="CG2"]').count()==0
    sel('scope','project:');group('KHF47');dlg.locator('[data-s-target="CG1"]').check();dlg.locator('[data-s-target="CG2"]').check()
    sel('mountingPosition','M1');fill('location','QA oil cavity');fill('feedMethod','QA oil plugs');check('mountingConfirmed');check('oilBathConfirmed');check('oil_change');check('oil_level_check')
    fill('reference','Synthetic oil cavity drawing');fill('reason','Synthetic verified execution');preview(False);check('confirmed');preview();assert '0.8' in dlg.locator('[data-s-result]').inner_text()
    page.screenshot(path=str(OUT/'01-gearbox-preview.png'));dlg.locator('[data-s-apply]').click();page.wait_for_function('LubricaCore.State.getDatabase().tasks.length===4');assert page.locator('#pointsBody tr[data-id]').count()==4
    open_form('fans');sel('scope','project:');group('REITZ');assert dlg.locator('[data-s-target="FA"]').count()==0;dlg.locator('[data-s-target="F1"]').check();dlg.locator('[data-s-target="F2"]').check();sel('driveType','COUPLING_DRIVE');sel('arrangement','MULTI_BEARING_BLOCK');housing=dlg.locator('[data-s-housing="0"]');fill('rawMarking','ZLG316AA',housing);assert f('portCount',housing).input_value()=='2'
    for i in [0,1]:
        zone=housing.locator('[data-s-zone="'+str(i)+'"]');fill('bearings','6316 C3',zone);fill('feedMethod','QA grease nipple',zone)
    check('accessConfirmed',housing);dlg.get_by_text('REITZ / KXE — расчёт по подтверждённым условиям',exact=True).click();check('reitz');fill('rpm','2500');fill('temperatureC','75');fill('operatingSource','Synthetic checked KXE conditions');check('operatingConfirmed');proof();preview();assert '96 г' in dlg.locator('[data-s-result]').inner_text();page.screenshot(path=str(OUT/'02-fan-preview.png'));dlg.locator('[data-s-apply]').click();page.wait_for_function('LubricaCore.State.getDatabase().tasks.length===8')
    open_form('motors');sel('scope','project:');group('280SMB2');dlg.locator('[data-s-target="CM1"]').check();de=dlg.locator('[data-s-side="DE"]');nde=dlg.locator('[data-s-side="NDE"]');sel('state','serviceable',de);fill('designation','6316 C3',de);fill('rpm','3000',de);sel('bearingType','ball',de);fill('feedMethod','QA grease nipple',de);fill('operatingSource','Synthetic motor operating data',de);check('normalConditionsConfirmed',de);check('sideConfirmed',de);sel('state','not_serviceable',nde);check('noServiceConfirmed',nde);check('sideConfirmed',nde);proof();preview();page.screenshot(path=str(OUT/'03-motor-preview.png'));dlg.locator('[data-s-apply]').click();page.wait_for_function('LubricaCore.State.getDatabase().tasks.length===9');assert page.locator('#pointsBody tr[data-id]').count()==9
    assert page.evaluate("LubricaCore.State.getDatabase().tasks.every(t=>t.approvalStatus==='review'&&!t.verified)&&LubricaCore.State.getDatabase().routes.length===0")
    # The result survives the actual JSON export, reload and reopen.
    page.evaluate('window.showSaveFilePicker=undefined')
    with page.expect_download() as downloaded:page.evaluate('exportJson({asCopy:true})')
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as tmp:
        saved=Path(tmp)/'special.json';downloaded.value.save_as(saved);assert len(json.loads(saved.read_text(encoding='utf8'))['tasks'])==9
        page.reload(wait_until='load');page.wait_for_function('window.LubricaBootOK===true');page.locator('#jsonFileInput').set_input_files(str(saved));page.wait_for_function('LubricaCore.State.isDemo()===false');assert page.evaluate('LubricaCore.State.getDatabase().tasks.length')==9
    assert not errors,errors
    browser.close()
print('PASS R9.3 actual file://: structure profiles, exact scope and groups, gearbox fill, REITZ per port, DE/NDE, map refresh, JSON export/reopen')
