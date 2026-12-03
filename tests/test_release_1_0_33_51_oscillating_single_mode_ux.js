const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const a=(x,m)=>{if(!x)throw new Error(m)};
const engine=read('oscillating/oscillating-linkage-arrangement.js');
const css=read('assets/app.css');
const calc=read('calculations/ui-presenter.js');
const manifest=JSON.parse(read('manifest.json'));

a(!engine.includes('Простой режим'),'oscillating constructor must not expose simple mode');
a(!engine.includes('Экспертный режим'),'oscillating constructor must not expose expert mode');
a(!engine.includes('data-mode='),'oscillating constructor must not contain mode switch controls');
a(!engine.includes('data-open-source-registry'),'oscillating constructor must not contain calculation justification button');
a(!engine.includes('oscillating-expert-only'),'oscillating constructor must not carry hidden expert blocks');
a(!engine.includes('simple-mode')&&!engine.includes('expert-mode'),'oscillating constructor form must be single-mode');
a(!css.includes('.oscillating-mode-switch')&&!css.includes('.oscillating-constructor.simple-mode')&&!css.includes('.oscillating-constructor.expert-mode'),'obsolete oscillating mode CSS removed');
a(engine.includes('Точка создаётся только по фактическому обслуживаемому элементу.'),'factual construction guard preserved');
a(engine.includes('Создать точки')&&engine.includes('Отмена'),'constructor actions preserved');
a(engine.includes('Фактическая конструкция')&&engine.includes('Найденный ТМЦ'),'core constructor fields preserved');
a(calc.includes('Простой режим')&&calc.includes('Экспертный режим'),'simple/expert modes remain in lubrication calculation UI');
// Compare numeric version components, including the optional historical fourth component.
function atLeastVersion(value,minimum){
  const valid=/^\d+\.\d+\.\d+(?:\.\d+)?$/;
  if(!valid.test(value)||!valid.test(minimum))return false;
  const left=value.split('.').map(Number),right=minimum.split('.').map(Number);
  for(let i=0;i<4;i++){const x=left[i]??0,y=right[i]??0;if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return false;if(x!==y)return x>y;}
  return true;
}
for(const v of ['1.0.33.51','1.0.33.71','1.0.33.100','1.0.34.0','1.1.0','2.0.0'])a(atLeastVersion(v,'1.0.33.51'),'valid successor rejected: '+v);
for(const v of ['1.0.33.50','1.0.33','1.0.32.999','0.9.99.999','1.0.34.x','1.0.34.0-rc1',''])a(!atLeastVersion(v,'1.0.33.51'),'invalid or older version accepted: '+v);
const ver=String(manifest.appVersion||manifest.version||''); a(atLeastVersion(ver,'1.0.33.51'),'version 1.0.33.51+');
console.log('PASS 1.0.33.51 oscillating constructor single-mode UX; calculation modes preserved');
