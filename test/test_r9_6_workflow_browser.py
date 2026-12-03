#!/usr/bin/env python3
"""Real file-origin workflow, scoped native transactions; synthetic records only."""
import os, json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-6-workflow';OUT.mkdir(parents=True,exist_ok=True)
fixture=(ROOT/'test'/'test_r9_6_workflow.js').read_text(encoding='utf-8').split('function fixture(){',1)[1].split('\nconst area=',1)[0]
with sync_playwright() as pw:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=pw.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True);page.set_default_timeout(45000)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    page.goto((ROOT/'index.html').as_uri(),wait_until='load');page.wait_for_function('window.LubricaBootOK===true')
    raw=page.evaluate('()=>{const W=window;function fixture(){'+fixture+''';const d=fixture();d.materials[0].kind='Пластичная смазка';d.materials[1].kind='Цепное масло';d.materials.push({id:'PASTE',name:'Synthetic mounting paste',kind:'Паста / монтажная смазка',approved:true,status:'active'},{id:'DRY',name:'Synthetic dry lubricant',kind:'Сухая смазка',approved:true,status:'active'},{id:'GEAR',name:'Synthetic gearbox oil',kind:'Редукторное масло',approved:true,status:'active'},{id:'UNAPP',name:'Synthetic unapproved grease',kind:'Пластичная смазка',approved:false,status:'active'},{id:'RETIRED',name:'Synthetic retired grease',kind:'Пластичная смазка',approved:true,status:'retired'});d.components.push({id:'ORPHAN',name:'Synthetic missing owner QA',externalCode:'TM-ORPHAN',equipmentId:'UNKNOWN',candidateState:'unclassified',status:'active'});return JSON.stringify(d);}''')
    page.locator('#jsonFileInput').set_input_files({'name':'r9-6-synthetic.json','mimeType':'application/json','buffer':raw.encode()})
    page.wait_for_function('LubricaCore.State.isDemo()===false');page.locator('[data-view="structureView"]').click();page.evaluate("LubricaStructure.selectEntity('area','A1')")
    panel=page.locator('#structureDetail [data-recovery-panel]');dlg=page.locator('#structureRecoveryDialog')
    panel.locator('[data-wf-open]').click();assert dlg.is_visible();dlg.locator('[data-wf-tmc]').wait_for()
    assert 'A1' in dlg.locator('.dialog-copy').inner_text();dlg.locator('[data-wf-stage="construction"]').click();assert dlg.locator('[data-wf-content] h3').inner_text()=='Подтвердить физическую конструкцию'
    dlg.locator('[data-wf-stage="norms"]').click();assert dlg.locator('[data-wf-task="T5"]').count()==1;assert dlg.locator('[data-wf-task="T3"]').count()==0
    def catalog_snapshot():
        return page.evaluate("""() => {
            const d=LubricaCore.State.getDatabase(),scope={type:'area',id:'A1'},cat=LubricaStructureWorkflow.parameterCatalog(d,scope,undefined,true);
            return {ok:cat.ok,errors:cat.errors,diagnostics:cat.diagnostics,
                groups:(cat.groups||[]).map(g=>({signature:g.signature,ids:g.rows.map(r=>r.id)})),
                records:d.tasks.map(t=>{const p=d.lubricationPoints.find(p=>p.id===t.lubricationPointId),e=d.equipment.find(e=>e.id===p?.equipmentId),c=d.components.find(c=>c.id===p?.componentBinding?.sourceComponentId);return {id:t.id,pointId:p?.id,areaId:e?.areaId,lineId:e?.lineId,equipmentType:e?.equipmentType,component:c?.name,physical:p?.engineeringSources?.physical,feed:p?.feedMethod,serviceMode:p?.serviceMode,mark:p?.bearing?.effectiveDesignation,bearing:p?.bearing,quantity:t.quantity,schedule:t.schedule,materialId:t.materialId,targetMaterialId:p?.targetMaterialId,approvalStatus:t.approvalStatus};})};
        }""")
    initial=catalog_snapshot();print('R9.6 BEFORE T5 '+json.dumps(initial,ensure_ascii=False),flush=True)
    assert sorted(next(g['ids'] for g in initial['groups'] if 'T1' in g['ids']))==['T1','T2'],initial
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())');dlg.locator('[data-wf-task="T5"]').check();dlg.locator('[data-wf-preview]').click();page.wait_for_function("!document.querySelector('[data-wf-apply]').disabled")
    assert '600' in dlg.locator('[data-wf-result]').inner_text();assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before
    dlg.locator('[data-wf-apply]').click();page.wait_for_function("LubricaCore.State.getDatabase().tasks.find(t=>t.id==='T5').quantity.calculated===9");dlg.locator('[data-wf-mode]').wait_for()
    after=catalog_snapshot();print('R9.6 AFTER T5 '+json.dumps(after,ensure_ascii=False),flush=True)
    assert after['ok'],after
    chosen=next(g for g in after['groups'] if 'T1' in g['ids'])
    assert sorted(chosen['ids'])==['T1','T2'],after
    assert {r['id']:r['reason'] for r in after['diagnostics']}=={'T1':'eligible_missing_fields','T2':'eligible_missing_fields','T3':'outside_scope','T4':'eligible_missing_fields','T5':'no_missing_fields'},after
    assert sorted(next(g['ids'] for g in after['groups'] if 'T4' in g['ids']))==['T4'],after
    dlg.locator('[data-wf-mode]').select_option('manual');g=dlg.locator('[data-wf-group]');g.select_option(value=chosen['signature'])
    actual=sorted(dlg.locator('[data-wf-task]').evaluate_all('(xs)=>xs.map(x=>x.dataset.wfTask)'))
    ui={'signature':g.input_value(),'ids':actual,'options':g.locator('option').evaluate_all('(xs)=>xs.map(x=>({value:x.value,text:x.textContent}))')}
    print('R9.6 UI GROUP '+json.dumps(ui,ensure_ascii=False),flush=True)
    assert 'T3' not in actual,ui
    assert ui['signature']==chosen['signature'],(ui,chosen)
    assert actual==sorted(chosen['ids']),(ui,chosen)
    assert actual==['T1','T2'],(ui,chosen,after['diagnostics'])
    dlg.locator('[data-wf-select]').click()
    assert sorted(dlg.locator('[data-wf-task]:checked').evaluate_all('(xs)=>xs.map(x=>x.dataset.wfTask)'))==['T1','T2']
    assert dlg.locator('[data-wf-selected]').text_content().strip()=='Выбрано 2'
    def f(k):return dlg.locator('[data-wf-f="'+k+'"]')
    assert f('material').locator('option').evaluate_all('(xs)=>xs.map(x=>x.value)')==['','G']
    f('quantity').fill('8');f('interval').fill('500');f('unit').select_option('hours');f('material').select_option('G');f('reference').fill('Synthetic checked maintenance drawing');f('reason').fill('Synthetic verified each physical position')
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())');dlg.locator('[data-wf-preview]').click();page.wait_for_function("document.querySelector('[data-wf-result]').textContent.includes('Подтвердите применимость')");assert dlg.locator('[data-wf-apply]').is_disabled();f('confirmed').check();dlg.locator('[data-wf-preview]').click();page.wait_for_function("!document.querySelector('[data-wf-apply]').disabled")
    assert '8 г' in dlg.locator('[data-wf-result]').inner_text();assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==before;page.screenshot(path=str(OUT/'01-parameters.png'))
    dlg.locator('[data-wf-apply]').click();page.wait_for_function("LubricaCore.State.getDatabase().tasks.find(t=>t.id==='T2').quantity.calculated===8");dlg.locator('[data-wf-mode]').wait_for();dlg.locator('[data-wf-stage="approval"]').click()
    dlg.locator('[data-wf-task="T1"]').check();dlg.locator('[data-wf-task="T2"]').check();f('reference').fill('Synthetic acceptance source drawing');f('reason').fill('Synthetic inspected actual operating conditions');f('confirmed').check();dlg.locator('[data-wf-preview]').click();page.wait_for_function("!document.querySelector('[data-wf-apply]').disabled");assert 'К утверждению: 2' in dlg.locator('[data-wf-result]').inner_text();page.screenshot(path=str(OUT/'02-approval.png'))
    dlg.locator('[data-wf-apply]').click();page.wait_for_function("LubricaCore.State.getDatabase().tasks.find(t=>t.id==='T2').approvalStatus==='approved'");dlg.locator('[data-wf-mode]').wait_for();dlg.locator('[data-wf-stage="routes"]').click();dlg.locator('[data-wf-preview]').click();page.wait_for_function("!document.querySelector('[data-wf-apply]').disabled");assert 'Новых черновиков: 1' in dlg.locator('[data-wf-result]').inner_text();page.screenshot(path=str(OUT/'03-drafts.png'))
    dlg.locator('[data-wf-apply]').click();page.wait_for_function("LubricaCore.State.getDatabase().routes.length===1");dlg.locator('[data-wf-routes]').wait_for();assert page.evaluate("() => {const d=LubricaCore.State.getDatabase();return d.routes[0].status==='draft'&&d.routes[0].taskIds.length===2&&d.tasks.find(t=>t.id==='T3').quantity.calculated==null&&d.tasks.find(t=>t.id==='T3').approvalStatus==='review'}")
    page.set_viewport_size({'width':768,'height':900});assert dlg.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2');page.screenshot(path=str(OUT/'04-narrow.png'))
    dlg.locator('menu [data-wf-close]').click();page.evaluate('window.showSaveFilePicker=undefined')
    with page.expect_download() as downloaded:page.evaluate('exportJson({asCopy:true})')
    with TemporaryDirectory() as tmp:
        saved=Path(tmp)/'r9-6.json';downloaded.value.save_as(saved);assert len(json.loads(saved.read_text(encoding='utf-8'))['routes'])==1
        page.reload(wait_until='load');page.wait_for_function('window.LubricaBootOK===true');page.locator('#jsonFileInput').set_input_files(str(saved));page.wait_for_function('LubricaCore.State.isDemo()===false');assert page.evaluate("LubricaStructureWorkflow.previewRoutes(LubricaCore.State.getDatabase(),{type:'area',id:'A1'}).summary.assigned===0")
    # Unowned TMC is visible at plant level and in the tree, not assigned to A1.
    # Reload restores the default map view; explicitly navigate back to Structure.
    page.set_viewport_size({'width':1440,'height':1000})
    page.locator('[data-view="structureView"]').click()
    page.locator('#structureDetail').wait_for(state='visible')
    page.evaluate("LubricaStructure.selectEntity('area','A1')")
    assert page.evaluate("LubricaStructureWorkflow.inspect(LubricaCore.State.getDatabase(),{type:'area',id:'A1'}).tmc.unbound")==0
    assert page.locator('#structureTree [data-type="component"][data-id="ORPHAN"]').count()==1
    page.evaluate("LubricaStructure.selectEntity('plant','P')")
    panel.locator('[data-wf-open]').click();dlg.locator('[data-wf-tmc]').wait_for()
    assert 'Без привязки к оборудованию: 1' in dlg.locator('[data-wf-content]').inner_text()
    dlg.locator('[data-wf-kind]').select_option('conflict');dlg.locator('[data-wf-search]').fill('TM-ORPHAN')
    assert dlg.locator('[data-wf-row]').count()==1
    snapshot=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
    dlg.locator('[data-wf-tmc]').click();dlg.locator('[data-tmc-filter]').wait_for()
    dlg.locator('[data-tmc-filter]').select_option('conflict');dlg.locator('[data-tmc-search]').fill('TM-ORPHAN')
    assert dlg.locator('[data-tmc-group] option').count()==2
    dlg.locator('[data-tmc-group]').select_option(index=1)
    assert dlg.locator('[data-tmc-pick="ORPHAN"]').is_disabled()
    assert dlg.locator('[data-tmc-group-select]').is_disabled()
    assert dlg.locator('[data-tmc-preview]').is_disabled()
    dlg.locator('[data-tmc-nav="ORPHAN"]').click()
    page.locator('#structureDetail [data-unbound-component]').wait_for()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')==snapshot
    assert not errors,errors;browser.close()
print('PASS R9.6 file-origin workflow: scoped saved and explicit parameters, proof, native approval, draft routes, narrow viewport and reopen')
