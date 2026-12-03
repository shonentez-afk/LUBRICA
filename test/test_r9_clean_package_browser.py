"""Verify the EXTRACTED clean release ZIP, not the source-tree app."""
import argparse
import hashlib
import json
import pathlib
import tempfile
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("zip", type=pathlib.Path)
args = parser.parse_args()
archive = args.zip.resolve()
with tempfile.TemporaryDirectory(prefix="lubrica-r9-clean-") as temp:
    temp = pathlib.Path(temp)
    with ZipFile(archive) as z:
        assert z.testzip() is None
        assert all(not pathlib.PurePosixPath(n).is_absolute() and ".." not in pathlib.PurePosixPath(n).parts for n in z.namelist())
        z.extractall(temp)
    index, = temp.glob("*/index.html")
    root = index.parent
    assert {str(p.relative_to(root)) for p in root.rglob("*.json")} == {"manifest.json", "assets/guide/capture-manifest.json"}
    for line in (root/"PACKAGE_SHA256SUMS.txt").read_text(encoding="utf8").splitlines():
        expected, name = line.split("  ", 1)
        assert hashlib.sha256((root/name).read_bytes()).hexdigest() == expected, name
    assert not any((root/name).exists() for name in ["project", "test", "tests", "acceptance", ".git", "tools"])
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, args=["--no-sandbox","--disable-dev-shm-usage"])
        context = browser.new_context(viewport={"width":1440,"height":900},accept_downloads=True)
        page = context.new_page()
        page.set_default_timeout(20000)
        errors, external = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: external.append(r.url) if r.url.startswith(("http://","https://")) else None)
        page.on("dialog", lambda d: d.accept())
        page.goto(index.as_uri(),wait_until="load")
        page.wait_for_function("window.LubricaBootOK===true")
        assert page.evaluate("APP_VERSION") == "1.0.34.8"
        assert page.evaluate("LubricaCore.State.isDemo()===true")
        assert page.evaluate("seedPoints.length===12 && seedPoints.every(p=>p.position.startsWith('DEMO-'))")
        assert page.evaluate("typeof LubricaPlantBatch.preview==='function' && typeof LubricaPlantAcceptance.preview==='function' && typeof LubricaPlantRouteBridge.preview==='function' && typeof LubricaComplexCadence.preview==='function' && typeof LubricaStructureRecovery.previewBatch==='function' && typeof LubricaStructureRecoveryUI.openBatch==='function' && typeof LubricaSpecialRecovery.preview==='function' && typeof LubricaSpecialRecoveryUI.open==='function' && typeof LubricaStructureCompleteness.inspect==='function' && typeof LubricaTmcRecovery.catalog==='function' && typeof LubricaTmcRecoveryUI.openLubricator==='function' && typeof LubricaAutomaticLubricator.calculate==='function' && typeof LubricaStructureWorkflow.previewParameters==='function' && typeof LubricaStructureWorkflow.previewPhysical==='function' && typeof LubricaStructureWorkflow.previewRepair==='function' && typeof LubricaStructureWorkflowUI.open==='function'")
        raw = page.evaluate("JSON.stringify(LubricaCore.Database.createEmpty('R9 clean package smoke'))")
        page.locator("#jsonFileInput").set_input_files({"name":"r9-empty.json","mimeType":"application/json","buffer":raw.encode("utf8")})
        page.wait_for_function("LubricaCore.State.isDemo()===false")
        assert page.evaluate("""() => {const d=LubricaCore.State.getDatabase();return d.project.name==='R9 clean package smoke'&&d.appVersion==='1.0.34.8'&&['equipment','components','lubricationPoints','tasks','routes','routePlanItems','checklistRuns'].every(k=>Array.isArray(d[k])&&!d[k].length)}""")
        assert page.evaluate("LubricaCore.DatabaseSafety.inspect(LubricaCore.State.getDatabase()).ok")
        page.evaluate("window.showSaveFilePicker=undefined")
        with page.expect_download() as downloaded:
            page.evaluate("exportJson({asCopy:true})")
        saved = temp/"r9-reopen.json"
        downloaded.value.save_as(saved)
        exported = json.loads(saved.read_text(encoding="utf8"))
        assert exported["appVersion"] == "1.0.34.8" and exported["project"]["name"] == "R9 clean package smoke"
        assert not exported["tasks"] and not exported["routes"]
        page.reload(wait_until="load")
        page.wait_for_function("window.LubricaBootOK===true")
        page.locator("#jsonFileInput").set_input_files(str(saved))
        page.wait_for_function("LubricaCore.State.isDemo()===false && LubricaCore.State.getDatabase().project.name==='R9 clean package smoke'")
        assert page.evaluate("LubricaCore.DatabaseSafety.inspect(LubricaCore.State.getDatabase()).ok")
        assert not external, external
        assert not errors, errors
        browser.close()
    print("PASS extracted R9 ZIP: file:// boot, version, demo isolation, empty working database, actual JSON export/reload, no network or page errors")
