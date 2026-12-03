'use strict';
// Regression: execute the actual offline modules, not a second calculator or mocked constructor.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..'),W={LubricaSystem:{registerModule(){},notify(){}},addEventListener(){},dispatchEvent(){}};W.window=W;
const ctx=vm.createContext({window:W,console,Date,JSON,document:{addEventListener(){},querySelector(){return null}},CustomEvent:class{},setTimeout,clearTimeout});
const list=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/([^" ]+)"/g)].map(x=>x[1]).filter(x=>/^(core\/database-(schema|normalizer|migrations|safety)\.js|core\/(database|migration|ids|state)\.js|structure\/context\.js|bearings\/(catalog-data|multi-oem-data|fleet-gap-data|library|offline-evidence|source-registry|calculator)\.js|components\/(?!library-ui)[^/]+\.js|motors\/(motor-oem-data|motor-method-resolver|motor-calculator|motor-ui)\.js|calculations\/(.*-calculator|gearbox-architecture|engineering-sources|non-bearing-provenance)\.js|import\/(component-classifier|lubrication-domain-cleanup|candidate-finalizer)\.js|conveyors\/.*\.js|rotating\/.*\.js|oscillating\/.*\.js|fans\/.*\.js|machines\/.*\.js|qa\/(engineering-decisions|point-acceleration|task-readiness|qa-engine|safe-bulk|plant-completion|plant-batch)\.js|routes\/(route-auto-grouping|route-due|route-workload|route-automation|route-engine)\.js)$/.test(x));
for(const f of list)new vm.Script(fs.readFileSync(path.join(root,f),'utf8'),{filename:f}).runInContext(ctx);
let saves=0;W.LubricaCore.Storage={saveRecovery(){saves++;return Promise.resolve(true)}};
const S=W.LubricaCore.State,B=W.LubricaPlantBatch,A=W.LubricaPlantCompletion,clone=x=>JSON.parse(JSON.stringify(x));
function fixture(kind='direct'){
 const d=W.LubricaCore.DatabaseSchema.createEmpty('R9 synthetic fixture');d.plants=[{id:'P',name:'QA'}];d.lines=[{id:'L',plantId:'P',name:'L'}];d.areas=[{id:'A',lineId:'L',name:'A'}];
 d.equipment=[{id:'E',name:({direct:'Станок QA',rotating:'Вал приводной QA',saw:'Пила QA',conveyor:'Конвейер ленточный QA'})[kind],lineId:'L',areaId:'A',externalCode:'EQ',equipmentType:({direct:'other',rotating:'rotating_shaft',saw:'other',conveyor:'conveyor'})[kind],status:'active'}];
 d.components=[{id:'C',equipmentId:'E',externalCode:'B1',name:'Подшипник UCP 212',candidateState:'candidate',candidateKind:'point',candidateCategory:'bearing',status:'active'}];
 S.activateDatabase(d,'json');return S.getDatabase();
}
function options(d,kind='direct',calculate=false){
 const p={positionId:'left',location:'Левая опора QA',name:'Опора QA',state:'serviceable',bearingSourceId:'C',sourceId:'C',serviceAccessConfirmed:true,accessConfirmed:true,oemConfirmed:true,feedMethod:'Пресс-маслёнка',activities:['regrease']};
 if(calculate)p.bearingInput={rpm:500,temperatureC:50,shaftOrientation:'horizontal',loadClass:'medium',contamination:'normal',vibration:'normal',outerRingRotation:false,greaseDensity:0.9,sourceReference:'QA passport 01'};
 else p.norms={regrease:{quantity:{value:8,unit:'г',sourceReference:'QA passport 01'},interval:{value:500,unit:'hours',sourceReference:'QA passport 01'}}};
 return kind==='direct'?{manifest:[{componentId:'C',identity:{equipmentId:'E',externalCode:'B1',name:'Подшипник UCP 212',category:'bearing'},confirmed:true,action:'point',reason:'QA осмотр подтвержден',sourceReference:'QA passport 01',physicalConfirmed:true,positions:[p]}]}:{constructors:[{equipmentId:'E',kind,identity:B.equipmentIdentity(d.equipment[0]),confirmed:true,payload:{reason:'QA осмотр подтвержден',sourceReference:'QA passport 01',physicalCountConfirmed:true,reportedCount:1,positions:[p]}}]};
}
function yes(r){assert.equal(r.ok,true,(r.errors||[]).join('; '));return r}
function stable(d){const x=clone(d);delete x.meta.updatedAt;return JSON.stringify(x)}
for(const kind of ['direct','rotating','saw','conveyor']){
 const d=fixture(kind),before=JSON.stringify(d),n=saves,o=options(d,kind),r=yes(B.preview(d,o));assert.equal(JSON.stringify(d),before);assert.equal(saves,n);assert.equal(r.summary.createdPoints,1);assert.equal(r.summary.createdTasks,1);
 B.commit(r);const out=S.getDatabase();assert.equal(out.lubricationPoints.length,1);assert.equal(out.tasks.length,1);assert.equal(out.tasks[0].quantity.calculated,8);assert.equal(out.tasks[0].quantity.approved,'');assert.equal(out.tasks[0].schedule.calculatedHours,500);assert.equal(out.tasks[0].approvalStatus,'review');assert.equal(out.tasks[0].verified,false);assert.equal(B.preview(out,o).ok,false);assert.equal(B.canUndo(),true);B.undo();assert.equal(stable(S.getDatabase()),stable(d));
}
{
 const d=fixture(),r=yes(B.preview(d,options(d,'direct',true)));B.commit(r);const t=S.getDatabase().tasks[0];assert(t.quantity.calculated>0);assert(t.schedule.calculatedHours>0);assert(t.quantity.source.includes('LUBRICA'));assert.equal(t.approvalStatus,'review');B.undo();
}
{
 const d=fixture(),o=options(d);o.manifest[0].positions[0].serviceAccessConfirmed=false;assert.equal(B.preview(d,o).ok,false);assert.equal(S.getDatabase().tasks.length,0);
 const p=options(d);p.manifest[0].identity.name='Different';assert.equal(B.preview(d,p).ok,false);
 const dup=options(d);dup.manifest[0].positions.push(clone(dup.manifest[0].positions[0]));assert.equal(B.preview(d,dup).ok,false);
 const r=yes(B.preview(d,options(d)));const changed=clone(d);changed.project.description='New edit';S.setDatabase(changed);assert.throws(()=>B.commit(r));assert.equal(S.getDatabase().tasks.length,0);
}
{
 let d=fixture();d=clone(d);d.components.push({id:'BELT',equipmentId:'E',externalCode:'B2',name:'Ремень клиновой A-100',candidateState:'unclassified',status:'active'});S.activateDatabase(d,'json');d=S.getDatabase();const r=yes(B.preview(d,{context:true,fill:true}));assert.equal(r.summary.context,1);B.commit(r);const out=S.getDatabase();assert.equal(out.components.find(c=>c.id==='BELT').engineeringDecision.action,'context');assert.equal(out.tasks.length,0);assert.equal(yes(B.preview(out,{context:true,fill:true})).summary.changes,0);B.undo();
}
{
 const d=fixture(),r=yes(B.preview(d,options(d)));B.commit(r);const changed=clone(S.getDatabase());changed.tasks[0].approvalStatus='approved';changed.tasks[0].quantity.approved='8';changed.tasks[0].verified=true;S.setDatabase(changed);const prior=JSON.stringify(S.getDatabase().tasks[0]);const a=yes(B.preview(S.getDatabase(),{context:true,fill:true}));assert.equal(a.summary.changes,0);assert.equal(JSON.stringify(S.getDatabase().tasks[0]),prior);assert.equal(B.canUndo(),false);assert.throws(()=>B.undo());
}
console.log('PASS R9 batch: native point + three constructor paths, calculations, review status, stale preview, duplicate/physical evidence, idempotence, protected approval, undo');
