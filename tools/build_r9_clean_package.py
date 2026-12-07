#!/usr/bin/env python3
"""Build a runtime-only LUBRICA R9 ZIP from a reviewed Git checkout.

No working database, tests, reports, project memory or untracked local files.
Keep OEM references, libraries, demo mode and the existing in-app guide.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
VERSION = "1.0.34.8"
PREFIX = "LUBRICA_1_0_34_8_R9_7_RC1"
DIRS = set("assets bearings calculations checklist components conveyors core data export fans import js lubrication machines materials motors oscillating qa rotating routes structure ui vendor".split())
TOP = {"index.html", "manifest.json", "Создать ярлык LUBRICA.bat"}
JSON_FILES = {"manifest.json", "assets/guide/capture-manifest.json"}
EXTS = {".js", ".css", ".png", ".ico", ".pdf", ".txt"}
REQUIRED = {"index.html", "manifest.json", "data/demo-data.js", "core/database-schema.js", "core/database-session-ui.js", "core/storage.js", "core/state.js", "qa/plant-batch.js", "structure/recovery.js", "structure/recovery-ui.js", "structure/special-recovery.js", "structure/special-recovery-ui.js", "structure/completeness.js", "structure/tmc-recovery.js", "structure/tmc-recovery-ui.js", "structure/workflow.js", "structure/workflow-ui.js", "components/automatic-lubricator-data.js", "qa/plant-special.js", "qa/plant-acceptance.js", "qa/plant-route-bridge.js", "routes/route-complex-cadence.js", "routes/route-engine.js", "routes/route-due.js", "routes/route-automation.js", "routes/route-workload.js", "routes/route-planning.js", "checklist/checklist-engine.js", "ui/user-guide.js", "assets/guide/capture-manifest.json"}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args])

def selected_files():
    files = {}
    for raw in git("ls-files", "-z").split(b"\0"):
        if not raw:
            continue
        name = raw.decode("utf8")
        p = PurePosixPath(name)
        if name not in TOP and (len(p.parts) < 2 or p.parts[0] not in DIRS):
            continue
        if p.is_absolute() or ".." in p.parts or name != p.as_posix():
            raise ValueError(f"Unsafe runtime path: {name}")
        if name not in TOP and name not in JSON_FILES and p.suffix.lower() not in EXTS:
            raise ValueError(f"Unreviewed runtime file type: {name}")
        if any(part.lower() in {"test", "tests", "fixtures", "backup", "recovery", "project", "acceptance", "releases"} for part in p.parts):
            raise ValueError(f"Development or working data in runtime directory: {name}")
        local = ROOT / name
        if local.is_symlink() or not local.is_file():
            raise ValueError(f"Unexpected runtime path: {name}")
        files[name] = local.read_bytes()
    if not REQUIRED.issubset(files) or not TOP.issubset(files):
        raise ValueError(f"Missing runtime files: {sorted((REQUIRED | TOP) - files.keys())}")
    if {n for n in files if n.endswith(".json")} != JSON_FILES:
        raise ValueError("Unexpected JSON content in program")
    manifest = json.loads(files["manifest.json"])
    if manifest["version"] != VERSION or manifest["appVersion"] != VERSION or manifest["schemaVersion"] != "2.0":
        raise ValueError("Version/schema mismatch")
    if f'APP_VERSION="{VERSION}"' not in files["data/demo-data.js"].decode("utf8") or f"appVersion:'{VERSION}'" not in files["core/database-schema.js"].decode("utf8"):
        raise ValueError("Runtime version mismatch")
    demo = files["data/demo-data.js"].decode("utf8")
    if re.search(r'position:"\d{8}"', demo):
        raise ValueError("Demo must use anonymous position identifiers")
    index = files["index.html"].decode("utf8")
    for value in re.findall(r'(?:src|href)\s*=\s*["\']([^"\']+)["\']', index, re.I):
        url = urlsplit(value)
        if url.scheme or url.netloc or not url.path:
            continue
        name = PurePosixPath(unquote(url.path)).as_posix()
        if name not in files:
            raise ValueError(f"Local index dependency missing: {name}")
    guide = json.loads(files["assets/guide/capture-manifest.json"])
    for image in guide["images"]:
        name = "assets/guide/" + image["file"]
        if name not in files or sha(files[name]) != image["sha256"]:
            raise ValueError(f"Guide image missing or changed: {name}")
    return files

def build(output):
    files = selected_files()
    commit = git("rev-parse", "HEAD").decode().strip()
    if git("status", "--porcelain", "--untracked-files=no").strip():
        raise ValueError("Build from a clean Git checkout, not an edited working tree")
    files["R9_README.txt"] = (
        "LUBRICA 1.0.34.8 RC1 — R9.7\n"
        f"Source commit: {commit}\n"
        "Проверочный кандидат, не утверждённая производственная версия.\n"
        "Структура → Подготовить карту: подтвердите физические группы; для совместимых машин примените проверенные группы к аналогам.\n"
        "Профильные агрегаты → Разобрать агрегаты: редукторы, вентиляторы, DE/NDE, качание, центральная подача.\n"
        "Контроль полноты конструкции и карты: проверка выбранной ветки без изменений базы.\n"
        "Разбор ТМЦ по группам: безопасная классификация и переход к штатным конструкторам.\n"
        "Автоматические лубрикаторы: точная маркировка LAGD, подтвержденная точка, материал, замена и контроль.\n"
        "Единый план заполнения: выбранная ветка, ТМЦ, конструкция, нормы, утверждение и только новые черновики маршрутов.\n"
        "Конструкция: исправление устаревших связей PP-53736 и сверка существующих ручных точек без изменения норм.\n"
        "Нормы и утверждение с аналога не копируются. Сохраните JSON после применения.\n"
        "Распакуйте архив полностью, откройте index.html в Microsoft Edge (file://).\n"
        "Учебная демобаза не является базой предприятия. Рабочий JSON в поставку не входит.\n"
        "Для работы создайте новую базу или откройте резервную копию собственного JSON.\n"
        "Перед массовым заполнением и изменениями маршрутов создайте отдельную резервную копию.\n"
        "Не утверждайте неподтверждённые места, OEM-нормы, показания и график ППР.\n"
        "Скриншоты встроенного руководства относятся к R8.2; новые функции R9 проверяйте отдельно.\n"
        "Заводская приёмка и ручной тест Windows Edge обязательны до промышленного применения.\n"
    ).encode("utf-8-sig")
    hashes = "".join(f"{sha(data)}  {name}\n" for name, data in sorted(files.items()))
    files["PACKAGE_SHA256SUMS.txt"] = hashes.encode("utf8")
    output.mkdir(parents=True, exist_ok=True)
    target = output / (PREFIX + ".zip")
    with ZipFile(target, "w", compression=ZIP_DEFLATED, compresslevel=9) as z:
        for name, data in sorted(files.items()):
            info = ZipInfo(f"{PREFIX}/{name}", date_time=(2026, 12, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(target) as z:
        expected = {f"{PREFIX}/{name}" for name in files}
        if set(z.namelist()) != expected or len(z.namelist()) != len(expected) or z.testzip() is not None:
            raise ValueError("ZIP file list or CRC mismatch")
        for name, data in files.items():
            if sha(z.read(f"{PREFIX}/{name}")) != sha(data):
                raise ValueError(f"Packaged content differs: {name}")
    digest = sha(target.read_bytes())
    (output / (target.name + ".sha256")).write_text(f"{digest}  {target.name}\n", encoding="ascii")
    print(f"PASS R9 clean package: {len(files)} files, {target.stat().st_size} bytes, commit {commit}, SHA256 {digest}")
    print(f"ZIP: {target}")

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--out", type=Path, required=True)
    build(p.parse_args().out.resolve())
