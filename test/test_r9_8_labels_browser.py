#!/usr/bin/env python3
"""Real file-origin label preview, synthetic material and tool records only."""
import os, json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'r9-8-labels';OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'):opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=pw.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True);page.set_default_timeout(30000)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    page.goto((ROOT/'index.html').as_uri(),wait_until='load');page.wait_for_function('window.LubricaBootOK===true')
    name='Синтетическая пластичная смазка для испытаний с очень длинным наименованием'
    warning=('Подтверждённое тестовое предупреждение. '*45)+'ПОСЛЕДНЯЯ СТРОКА <script>test</script>'
    mat={'id':'M-QA','code':'GRE-QA','name':name,'kind':'Пластичная смазка','color':'#fff700','symbol':'▲','nlgi':'0','isoVg':'220','approved':True,'status':'active','labelWarnings':warning}
    tool={'id':'TOOL-QA','code':'GG-QA','name':'Синтетический шприц с длинным названием','type':'grease_gun','materialId':'M-QA','status':'active','calibrationDate':'2020-01-01','nextCalibrationDate':'2020-02-01','calibrationValue':5,'calibrationUnit':'г/качок'}
    raw=page.evaluate("([mat,tool])=>{const d=LubricaCore.DatabaseSchema.createEmpty('Synthetic labels');d.materials=[mat,{...mat,id:'RETIRED',code:'GRE-OLD',name:'Synthetic retired',labelWarnings:'',approved:false,status:'retired'},{id:'SHORT',code:'M1',name:'Масло 1',kind:'Масло',color:'#0020aa',symbol:'■',approved:true,status:'active'}];d.tools=[tool,{...tool,id:'UNBOUND',code:'GG-UNBOUND',materialId:null}];return JSON.stringify(d)}",[mat,tool])
    page.locator('#jsonFileInput').set_input_files({'name':'synthetic-labels.json','mimeType':'application/json','buffer':raw.encode()});page.wait_for_function('LubricaCore.State.isDemo()===false');page.locator('[data-view="materials"]').click()
    before=page.evaluate('JSON.stringify(LubricaCore.State.getDatabase())')
    def opened(selector):
        with page.expect_popup() as p:page.locator(selector).click()
        w=p.value;w.on('pageerror',lambda e: errors.append(str(e)));w.locator('[data-label-result]').wait_for();w.wait_for_function("document.body.dataset.fit==='true'");return w
    def fits(w):
        el=w.locator('.lubrica-label')
        assert el.evaluate("(el)=>[el,...el.querySelectorAll('*')].every(x=>x.scrollWidth<=x.clientWidth+1&&x.scrollHeight<=x.clientHeight+1)")
        assert el.evaluate("(el)=>{const r=el.getBoundingClientRect(),[a,b]=document.body.dataset.labelSize.split('x').map(Number);return r.width<=(a-1)*96/25.4&&r.height<=(b-1)*96/25.4}")
        assert w.locator('[data-label-print]').is_enabled()
    w=opened('[data-print-material="SHORT"]')
    assert w.locator('body').get_attribute('data-label-size')=='60x30'
    w.locator('[data-label-format="60x30"]').click();fits(w)
    assert 'Не смешивать без подтверждения совместимости.' in ' '.join(w.locator('.lubrica-label').inner_text().split())
    w.emulate_media(media='print');fits(w);w.pdf(path=str(OUT/'compact-label.pdf'),prefer_css_page_size=True,print_background=True);w.close()
    w=opened('[data-print-material="M-QA"]');text=w.locator('.lubrica-label').inner_text()
    assert name in text and 'GRE-QA' in text and 'NLGI 0' in text and 'ISO VG 220' in text and warning.strip() in text
    assert w.locator('.lubrica-label script').count()==0
    assert w.locator('.label-mark').evaluate("e=>getComputedStyle(e).color")=='rgb(17, 17, 17)'
    fits(w);w.locator('[data-label-format="60x30"]').click();assert w.locator('[data-label-print]').is_disabled()
    assert 'ПОСЛЕДНЯЯ СТРОКА' in w.locator('.lubrica-label').inner_text()
    w.emulate_media(media='print');assert not w.locator('.lubrica-label').is_visible() and w.locator('.label-print-blocked').is_visible()
    w.emulate_media(media='screen');w.locator('[data-label-format="auto"]').click();fits(w)
    w.emulate_media(media='print');assert not w.locator('.label-controls').is_visible();fits(w);w.pdf(path=str(OUT/'long-label.pdf'),prefer_css_page_size=True,print_background=True);w.close()
    w=opened('[data-print-material="RETIRED"]');assert 'НЕ ПРИМЕНЯТЬ' in w.locator('.lubrica-label').inner_text();w.close()
    # Edit the dedicated label warning and verify native save/reopen.
    page.locator('[data-edit-material="M-QA"]').click()
    page.locator('#libMatLabelWarnings').fill('Синтетическое предупреждение: применять только по инструкции.')
    page.get_by_role('button',name='Сохранить',exact=True).click()
    page.wait_for_function("LubricaCore.State.getDatabase().materials.find(m=>m.id==='M-QA').labelWarnings.startsWith('Синтетическое предупреждение:')")
    w=opened('[data-print-material="M-QA"]');fits(w);w.locator('.lubrica-label').screenshot(path=str(OUT/'01-material.png'));w.close()
    page.locator('[data-lib-tab="tools"]').click()
    assert page.locator('[data-print-tool="UNBOUND"]').is_disabled()
    w=opened('[data-print-tool="TOOL-QA"]');text=w.locator('.lubrica-label').inner_text()
    assert all(v in text for v in (tool['name'],tool['id'],tool['code'],name,'GRE-QA','Калибровка просрочена','5 г/качок','01.02.2020','Синтетическое предупреждение:'))
    assert w.locator('.label-mark').inner_text()=='▲';fits(w);w.locator('.lubrica-label').screenshot(path=str(OUT/'02-tool.png'));w.close()
    t={**tool,'calibrationDate':'2026-01-01','nextCalibrationDate':'2026-12-07'}
    for update,expected in [({},'Калибровка сегодня'),({'nextCalibrationDate':'2026-12-06'},'Калибровка просрочена'),({'nextCalibrationDate':'2027-01-01'},'Срок проверки не истёк'),({'calibrationDate':'2026-02-31'},'Проверка не подтверждена'),({'calibrationValue':0},'Данные калибровки неполные'),({'status':'retired'},'Выведен из применения'),({'status':'calibration'},'На калибровке')]:
        assert page.evaluate("(t)=>LubricaMaterials.toolCheck(t,'2026-12-07').text",{**t,**update})==expected
    old=json.loads(before);new=page.evaluate('LubricaCore.State.getDatabase()')
    assert old['tools']==new['tools'] and old['tasks']==new['tasks'] and old['routes']==new['routes']
    page.evaluate('window.showSaveFilePicker=undefined')
    with page.expect_download() as downloaded:page.evaluate('exportJson({asCopy:true})')
    with TemporaryDirectory() as tmp:
        saved=Path(tmp)/'labels.json';downloaded.value.save_as(saved)
        page.reload(wait_until='load');page.wait_for_function('window.LubricaBootOK===true');page.locator('#jsonFileInput').set_input_files(str(saved));page.wait_for_function('LubricaCore.State.isDemo()===false')
        assert page.evaluate("LubricaCore.State.getDatabase().materials.find(m=>m.id==='M-QA').labelWarnings.startsWith('Синтетическое предупреждение:')")
    assert not errors,errors;browser.close()
print('PASS R9.8 labels: actual preview, full long text and escaping, contrast, fixed-format guard, status, material binding, warning edit and reopen')
