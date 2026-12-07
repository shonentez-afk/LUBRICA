#!/usr/bin/env python3
"""R9.7 existing physical point review, scoped repair, native workflow. Synthetic only."""
import os, json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-7-physical';OUT.mkdir(parents=True,exist_ok=True)
fixture=(ROOT/'test'/'test_r9_6_workflow.js').read_text(encoding='utf-8').split('function fixture(){',1)[1].split('\nconst area=',1)[0]
with sync_playwright() as pw:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=pw.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True);page.set_default_timeout(45000)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    page.goto((ROOT/'index.html').as_uri(),wait_until='load');page.wait_for_function('window.LubricaBootOK===true')
    raw=page.evaluate('()=>{const W=window;function fixture(){'+fixture+''';const d=fixture();d.materials[0].kind='Пластичная смазка';d.materials[1].kind='Цепное масло';d.materials.push({id:'PASTE',name:'Synthetic mounting paste',kind:'Паста / монтажная смазка',approved:true,status:'active'},{id:'DRY',name:'Synthetic dry lubricant',kind:'Сухая смазка',approved:true,status:'active'},{id:'GEAR',name:'Synthetic gearbox oil',kind:'Редукторное масло',approved:true,status:'active'},{id:'UNAPP',name:'Synthetic unapproved grease',kind:'Пластичная смазка',approved:false,status:'active'},{id:'RETIRED',name:'Synthetic retired grease',kind:'Пластичная смазка',approved:true,status:'retired'});
      for(const p of d.lubricationPoints){p.status='review';p.serviceMode='unknown';p.feedMethod='';p.engineeringSources={};}
      for(const i of [3,4]){const e=d.equipment[i-1],p=d.lubricationPoints[i-1],n=d.nodes[i-1],c=d.components[i-1],rid='ROOT'+i;d.equipment.push({id:rid,name:'Synthetic PP-53736',externalCode:'ROOT-'+i,equipmentType:'other',lineId:e.lineId,areaId:e.areaId,status:'active',machineProfileId:'IZOTEH-PP53736',pp53736Configuration:{createdPointIds:[p.id]}});e.parentEquipmentId=rid;p.machineProfileId='IZOTEH-PP53736';p.machineProfileOriginKey='machine:IZOTEH-PP53736:'+rid+':roller_'+i;p.origin='machine_profile';p.installedComponent={id:c.id,name:c.name};n.machineProfileId='IZOTEH-PP53736';c.candidateCreatedPointIds.push('REMOVED'+i);}
      return JSON.stringify(d);}''')
    page.locator('#jsonFileInput').set_input_files({'name':'r9-7-synthetic.json','mimeType':'application/json','buffer':raw.encode()});page.wait_for_function('LubricaCore.State.isDemo()===false');page.locator('[data-view="structureView"]').click();page.evaluate("LubricaStructure.selectEntity('area','A1')")
    panel=page.locator('#structureDetail [data-recovery-panel]');dlg=page.locator('#structureRecoveryDialog');panel.locator('[data-wf-open]').click();dlg.locator('[data-wf-tmc]').wait_for();dlg.locator('[data-wf-stage="construction"]').click();dlg.locator('[data-wf-repair]').click()
    snapshot=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())');dlg.locator('[data-wf-preview]').click();page.wait_for_function("!document.querySelector('[data-wf-apply]').disabled");assert 'Исправлено ссылок: 1' in dlg.locator('[data-wf-result]').inner_text();assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==snapshot
    dlg.locator('[data-wf-apply]').click();page.wait_for_function("!LubricaCore.State.getDatabase().components.find(c=>c.id==='C4').candidateCreatedPointIds.includes('REMOVED4')");dlg.locator('[data-wf-existing]').wait_for();assert page.evaluate("LubricaCore.State.getDatabase().components.find(c=>c.id==='C3').candidateCreatedPointIds.includes('REMOVED3')");dlg.locator('[data-wf-existing]').click()
    g=page.evaluate("LubricaStructureWorkflow.physicalCatalog(LubricaCore.State.getDatabase(),{type:'area',id:'A1'}).groups.find(g=>g.rows.some(r=>r.id==='P1')).signature");dlg.locator('[data-wf-group]').select_option(value=g);assert dlg.locator('[data-wf-physical="P3"]').count()==0
    dlg.locator('[data-wf-physical="P1"]').check();dlg.locator('[data-wf-physical="P2"]').check();assert dlg.locator('[data-wf-selected]').text_content().strip()=='Выбрано 2'
    def f(k):return dlg.locator('[data-wf-f="'+k+'"]')
    f('feed').fill('Grease nipple');f('reference').fill('Synthetic inspected drawing');f('reason').fill('Synthetic physical position and actual access verified');snapshot=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())');dlg.locator('[data-wf-preview]').click();page.wait_for_function("document.querySelector('[data-wf-result]').textContent.includes('Подтвердите каждое')");assert dlg.locator('[data-wf-apply]').is_disabled();f('confirmed').check();dlg.locator('[data-wf-preview]').click();page.wait_for_function("!document.querySelector('[data-wf-apply]').disabled");assert 'К физической сверке: 2' in dlg.locator('[data-wf-result]').inner_text();assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==snapshot;page.screenshot(path=str(OUT/'01-review.png'))
    dlg.locator('[data-wf-apply]').click();page.wait_for_function("LubricaCore.State.getDatabase().lubricationPoints.find(p=>p.id==='P2').serviceMode==='manual'");dlg.locator('[data-wf-group]').wait_for();assert page.evaluate("() => {const d=LubricaCore.State.getDatabase(),old="+snapshot+";return d.lubricationPoints.length===old.lubricationPoints.length&&JSON.stringify(d.tasks)===JSON.stringify(old.tasks)&&d.lubricationPoints.find(p=>p.id==='P3').serviceMode==='unknown'}")
    dlg.locator('[data-wf-stage="norms"]').click();dlg.locator('[data-wf-mode]').select_option('manual')
    cat=page.evaluate("LubricaStructureWorkflow.parameterCatalog(LubricaCore.State.getDatabase(),{type:'area',id:'A1'},undefined,true)")
    group=next(g for g in cat['groups'] if any(r['id']=='T1' for r in g['rows']))
    assert sorted(r['id'] for r in group['rows'])==['T1','T2'],cat
    dlg.locator('[data-wf-group]').select_option(value=group['signature'])
    assert f('material').locator('option').evaluate_all('(xs)=>xs.map(x=>x.value)')==['','G']
    assert sorted(dlg.locator('[data-wf-task]').evaluate_all('(xs)=>xs.map(x=>x.dataset.wfTask)'))==['T1','T2'],cat
    assert dlg.locator('[data-wf-task="T3"]').count()==0
    dlg.locator('[data-wf-select]').click();assert sorted(dlg.locator('[data-wf-task]:checked').evaluate_all('(xs)=>xs.map(x=>x.dataset.wfTask)'))==['T1','T2'];page.screenshot(path=str(OUT/'02-norms.png'))
    page.set_viewport_size({'width':768,'height':900});assert dlg.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2');page.screenshot(path=str(OUT/'03-narrow.png'))
    dlg.locator('menu [data-wf-close]').click();page.evaluate('window.showSaveFilePicker=undefined')
    with page.expect_download() as downloaded:page.evaluate('exportJson({asCopy:true})')
    with TemporaryDirectory() as tmp:
        saved=Path(tmp)/'r9-7.json';downloaded.value.save_as(saved);assert len(json.loads(saved.read_text(encoding='utf-8'))['lubricationPoints'])==5
        page.reload(wait_until='load');page.wait_for_function('window.LubricaBootOK===true');page.locator('#jsonFileInput').set_input_files(str(saved));page.wait_for_function('LubricaCore.State.isDemo()===false');assert page.evaluate("LubricaStructureWorkflow.physicalCatalog(LubricaCore.State.getDatabase(),{type:'area',id:'A1'}).confirmed.length===2")
    assert not errors,errors;browser.close()
print('PASS R9.7 file-origin: scoped link repair, real point selection/proof, unchanged tasks and IDs, group norm handoff and reopen')
