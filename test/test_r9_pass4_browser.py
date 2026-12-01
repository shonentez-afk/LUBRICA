"""Synthetic UI integration for the real R9 batch and group-confirmation modules."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
modules = re.compile(r"^(core/database-(schema|normalizer|migrations|safety)\.js|core/(database|migration|ids|state)\.js|structure/context\.js|bearings/(catalog-data|multi-oem-data|fleet-gap-data|library|offline-evidence|source-registry|calculator)\.js|components/(?!library-ui)[^/]+\.js|motors/(motor-oem-data|motor-method-resolver|motor-calculator|motor-ui)\.js|calculations/(.*-calculator|gearbox-architecture|engineering-sources|non-bearing-provenance)\.js|import/(component-classifier|lubrication-domain-cleanup|candidate-finalizer)\.js|conveyors/.*\.js|rotating/.*\.js|oscillating/.*\.js|fans/.*\.js|machines/.*\.js|qa/(engineering-decisions|point-acceleration|task-readiness|qa-engine|safe-bulk|plant-completion|plant-batch|plant-special|plant-special-ui|plant-batch-ui|plant-route-bridge)\.js|routes/(route-auto-grouping|route-due|route-workload|route-automation|route-engine|route-planning|route-preparation|route-plan-fact)\.js|checklist/checklist-engine\.js|lubrication/analog-transfer\.js)$")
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
    page.evaluate('''() => {
      const W=window,S=W.LubricaCore.State;
      W.LubricaCore.Storage={saveRecovery(){return Promise.resolve(true)}};
      const d=W.LubricaCore.DatabaseSchema.createEmpty('R9 UI synthetic QA');
      d.plants=[{id:'P',name:'QA'}];d.lines=[{id:'L1',plantId:'P',name:'L1'}];d.areas=[{id:'A1',lineId:'L1',name:'QA area'}];
      d.equipment=[{id:'E',name:'Станок QA',lineId:'L1',areaId:'A1',equipmentType:'other',status:'active'}];
      d.materials=[{id:'G',name:'QA grease',code:'G',kind:'grease',status:'active',approved:true}];
      d.components=[{id:'C1',equipmentId:'E',name:'Деталь QA A',candidateState:'review',status:'active'},{id:'C2',equipmentId:'E',name:'Деталь QA B',candidateState:'review',status:'active'},{id:'C3',equipmentId:'E',name:'Подшипник UCP 212',externalCode:'B1',candidateState:'candidate',candidateKind:'point',candidateCategory:'bearing',status:'active'}];
      S.activateDatabase(d,'json');const get=()=>S.getDatabase();W.qaBefore=JSON.stringify(get());W.LubricaPlantBatchUI.install(document.getElementById('panel'),get,W.LubricaPlantCompletion.audit(get()),()=>document.querySelector('[data-r9-line]').value,()=>{});
    }''')
    page.locator('details > summary').click()
    page.locator('[data-sp-search]').fill('Деталь QA')
    page.locator('[data-sp-id="C1"]').check()
    page.locator('[data-sp-id="C2"]').check()
    page.locator('[data-sp-reason]').fill('Synthetic verified fixed parts')
    page.locator('[data-sp-reference]').fill('Synthetic QA drawing 001')
    page.locator('[data-sp-proof]').check()
    page.locator('[data-sp-stage]').click()
    assert 'Подготовлено 2' in page.locator('[data-sp-staged]').inner_text()
    page.locator('[data-sp-action]').select_option('point')
    page.locator('[data-sp-search]').fill('UCP')
    page.locator('[data-sp-id="C3"]').check()
    page.locator('[data-sp-loc]').fill('Фактическая опора QA')
    page.locator('[data-sp-feed]').fill('Пресс-маслёнка')
    page.locator('[data-sp-activity]').select_option('regrease')
    page.locator('[data-sp-qty]').fill('8')
    page.locator('[data-sp-interval]').fill('500')
    page.locator('[data-sp-material]').select_option('G')
    page.locator('[data-sp-reason]').fill('Synthetic verified physical support')
    page.locator('[data-sp-reference]').fill('Synthetic QA drawing 002')
    page.locator('[data-sp-proof]').check()
    page.locator('[data-sp-stage]').click()
    assert 'Подготовлено 3' in page.locator('[data-sp-staged]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())===qaBefore')
    page.locator('[data-preview]').click()
    assert not page.locator('[data-apply]').is_disabled(), page.locator('[data-result]').inner_text()
    assert page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())===qaBefore')
    page.locator('[data-apply]').click()
    result=page.evaluate('''() => {const d=LubricaCore.State.getDatabase();return {points:d.lubricationPoints.length,tasks:d.tasks.length,context:d.components.filter(c=>c.engineeringDecision?.action==='context').length,t:d.tasks[0]};}''')
    assert result['points']==1 and result['tasks']==1 and result['context']==2, result
    t=result['t']
    assert t['approvalStatus']=='review' and t['quantity']['calculated']==8 and t['schedule']['calculatedHours']==500 and t['materialId']=='G', t
    assert not errors, errors
    print('PASS R9 UI: explicit selected group + one real point, material and norm, preview read-only, native apply')
    browser.close()
