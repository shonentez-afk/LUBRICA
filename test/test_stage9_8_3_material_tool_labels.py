from pathlib import Path
r=Path(__file__).resolve().parents[1]
ui=(r/'materials/library-ui.js').read_text(encoding='utf-8')
css=(r/'assets/app.css').read_text(encoding='utf-8')
checks={
 'demo label contrast':'body.demo-mode .database-current small{color:#76520b!important' in css and 'body.demo-mode .database-current strong{color:#35280d!important' in css,
 'symbol catalogue':'const MATERIAL_SYMBOLS36=[' in ui and ui.count("value:'")>=24,
 'symbol select':'<select id="libMatSymbol">' in ui and 'materialSymbolOptions36' in ui,
 'symbol saved':"symbol:$('#libMatSymbol').value" in ui,
 'material label button':'data-print-material' in ui and '>Этикетка</button>' in ui,
 'tool label button':'data-print-tool' in ui and 'Сначала закрепите материал' in ui,
 'tool inherits material':"const m=kind==='tool'?material36(item.materialId):item" in ui and "color=labelColor36(m?.color)" in ui and "symbol=m?.symbol" in ui,
 'format and measured fit':all(x in ui for x in ('data-label-format="60x30"','data-label-format="80x50"','data-label-format="100x70"','getBoundingClientRect().height/mm',"label.classList.toggle('compact',width===60)",'align-items:start;min-height:190px','print.disabled=!fits','body[data-fit="false"] .label-preview{display:none}')),
 'no truncated label text':'text-overflow:ellipsis' not in ui[ui.index('function labelMarkup36('):ui.index('const TOOL_TYPES36=')] and 'overflow-wrap:anywhere' in ui,
 'specific warnings':'id="libMatLabelWarnings"' in ui and "labelWarnings:$('#libMatLabelWarnings').value.trim()" in ui and 'НЕ ПРИМЕНЯТЬ' in ui,
 'tool status and linked code':all(x in ui for x in ('toolCheck36','label-material-code','Калибровка просрочена','Проверка не подтверждена','Закреплённый СМ')),
 'preview before printing':'print.onclick=()=>{layout();if(!print.disabled)w.print()}' in ui,
 'print color':'print-color-adjust:exact' in ui,
 'material visual mark':'material-symbol-badge' in ui and 'm.symbol' in ui and 'm.color' in ui,
 'tool visual mark':'tool-material-mark' in ui and "Маркировка:" in ui,
 'public diagnostics':'symbols:MATERIAL_SYMBOLS36' in ui and 'printLabel:printLubricationLabel36' in ui,
}
bad=[k for k,v in checks.items() if not v]
if bad: raise SystemExit('STAGE 9.8.3 LABELS FAIL '+str(bad))
print('STAGE 9.8.3 LABELS PASS',checks)
