#!/usr/bin/env python3
"""Synthetic offline R9.4 UI and actual JSON persistence. No plant data."""
import os, json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-4-systems'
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
      const d=LubricaCore.DatabaseSchema.createEmpty('R9.4 synthetic browser');
      d.plants=[{id:'P',name:'QA plant'}];d.lines=[{id:'L1',plantId:'P',name:'Line 1'},{id:'L2',plantId:'P',name:'Line 2'}];
      d.areas=[{id:'A1',lineId:'L1',name:'Same area'},{id:'A2',lineId:'L2',name:'Same area'}];
      function eq(id,type,name,line='L1',parent=''){const e={id,lineId:line,areaId:line==='L1'?'A1':'A2',name,externalCode:'QA-'+id,equipmentType:type,origin:'import',status:'active',parentEquipmentId:parent};d.equipment.push(e);return e;}
      function part(id,e,cat,name){const c={id,equipmentId:e.id,externalCode:'QA-'+id,name,candidateState:'candidate',candidateCategory:cat,candidateKind:'point',status:'active',origin:'import'};d.components.push(c);return c;}
      const osc=eq('EO','oscillating_mechanism','Система качания QA'),rod=eq('ER','other','Шатун левый','L1','EO');part('CO',rod,'bearing','Подшипник UCP 212');
      const central=eq('EC','other','Система подачи QA');part('CC',central,'central_point','Инжектор масла QA');
      const empty=eq('EEMPTY','conveyor','Конвейер ленточный QA');part('EMPTYC',empty,'bearing','Подшипник UCP 212');
      function point(i,line='L1',act='condition_check'){const e=eq('EP'+i,'other','Станок QA '+i,line);d.nodes.push({id:'N'+i,equipmentId:e.id,name:'Опора'});d.lubricationPoints.push({id:'P'+i,equipmentId:e.id,nodeId:'N'+i,name:'Опора UCP212 '+i,category:'bearing',status:'confirmed',bearing:{effectiveDesignation:'UCP212',structuralDesignation:'UCP212',baseDesignation:'UCP212',bearingType:'bearing_unit',d:60,D:110,B:65.1,catalogId:'BRG-UCP212',sourceType:'builtin'},engineeringSources:{physical:{status:'engine_confirmed',reference:'Synthetic inspection',serviceAccessConfirmed:true}}});d.tasks.push({id:'T'+i,lubricationPointId:'P'+i,activityType:act,operation:act==='regrease'?'Досмазывание':'Контроль состояния',approvalStatus:'review',verified:false,quantity:{approved:'',unit:'',source:''},schedule:{rule:'unspecified',source:''}});}
      point(1);point(2);point(3,'L2');point(4,'L1','regrease');
      return JSON.stringify(d);
    }''')
    page.locator('#jsonFileInput').set_input_files({'name':'r9-4-synthetic.json','mimeType':'application/json','buffer':raw.encode()})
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
    def open_form(kind):
        panel.locator('[data-special-open]').click();assert dlg.is_visible();sel('kind',kind)
    def proof():
        fill('reference','Synthetic inspected drawing 001');fill('reason','Synthetic verified configuration');check('confirmed')
    def preview(enabled=True):
        before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
        dlg.locator('[data-s-preview]').click()
        page.wait_for_function("document.querySelector('[data-s-preview]').disabled===false")
        assert dlg.locator('[data-s-apply]').is_enabled()==enabled,dlg.locator('[data-s-result]').inner_text()
        assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    open_form('oscillating');group('Система качания');dlg.locator('[data-s-target="EO"]').check()
    el=dlg.locator('[data-s-element]');a=el.locator('[data-s-connection]').first
    fill('label','QA upper joint',a);sel('type','housed_bearing',a);sel('componentId','CO',a);fill('feedMethod','QA grease nipple',a);check('connectionConfirmed',a)
    el.locator('[data-s-add-connection]').click();b=el.locator('[data-s-connection]').last;fill('label','QA dry joint',b);sel('type','non_serviceable',b);check('connectionConfirmed',b)
    fill('reportedCount','2');check('physicalCountConfirmed');proof();preview(False);check('uniquePhysicalConfirmed');proof();preview();assert 'Подготовлено 1 точек' in dlg.locator('[data-s-result]').inner_text();page.screenshot(path=str(OUT/'01-oscillating.png'));dlg.locator('[data-s-apply]').click();page.wait_for_function('LubricaCore.State.getDatabase().tasks.length===5')
    open_form('central');group('Инжектор масла');dlg.locator('[data-s-target="CC"]').check();fill('location','QA supply inspection');fill('feedMethod','QA meter test');fill('meteringDoseMl','2');fill('outletCount','2')
    for i,point in enumerate(['P1','P2']):
        z=dlg.locator('[data-s-outlet="'+str(i)+'"]');assert f('pointId',z).locator('option[value="P3"]').count()==0;assert f('pointId',z).locator('option[value="P4"]').count()==0
        fill('portId','Port'+str(i+1),z);sel('pointId',point,z);fill('requiredMlPerCycle','2',z);check('outletConfirmed',z)
    check('supplyConfirmed');check('commonDoseConfirmed');check('serviceAccessConfirmed');fill('intervalValue','7');sel('intervalUnit','days');fill('intervalReference','Synthetic inspection interval');check('intervalConfirmed');proof();preview();assert 'подача: 4 мл' in dlg.locator('[data-s-result]').inner_text();assert 'потребности: 0%' in dlg.locator('[data-s-result]').inner_text();page.screenshot(path=str(OUT/'02-central.png'));dlg.locator('[data-s-apply]').click();page.wait_for_function('LubricaCore.State.getDatabase().tasks.length===6')
    assert page.evaluate("() => {const d=LubricaCore.State.getDatabase(),p=d.lubricationPoints.find(p=>p.category==='central_point'),t=d.tasks.filter(t=>t.lubricationPointId===p.id);return p.centralLubrication.outlets.length===2&&t.length===1&&t[0].activityType==='lubricant_supply_check'&&d.routes.length===0&&d.tasks.every(t=>t.approvalStatus==='review'&&!t.verified)}")
    cover=panel.locator('[data-completeness]');cover.locator('summary').click();before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())');cover.locator('[data-cv-analyze]').click();cover.locator('[data-cv-kind]').select_option('physical');cover.locator('[data-cv-search]').fill('QA-EEMPTY');assert 'QA-EEMPTY' in cover.locator('[data-cv-list]').inner_text();assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before;page.screenshot(path=str(OUT/'03-completeness.png'))
    page.evaluate('window.showSaveFilePicker=undefined')
    with page.expect_download() as downloaded:page.evaluate('exportJson({asCopy:true})')
    with TemporaryDirectory() as tmp:
        saved=Path(tmp)/'systems.json';downloaded.value.save_as(saved);assert len(json.loads(saved.read_text(encoding='utf8'))['tasks'])==6
        page.reload(wait_until='load');page.wait_for_function('window.LubricaBootOK===true');page.locator('#jsonFileInput').set_input_files(str(saved));page.wait_for_function('LubricaCore.State.isDemo()===false');assert page.evaluate('LubricaCore.State.getDatabase().tasks.length')==6
    assert not errors,errors
    browser.close()
print('PASS R9.4 actual file://: oscillating connections, single central inspection, outlet selection, scoped completeness and actual JSON reopen')
