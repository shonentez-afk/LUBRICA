'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..'),W={LubricaSystem:{registerModule(){},notify(){}},addEventListener(){},dispatchEvent(){}};W.window=W;
const ctx=vm.createContext({window:W,console,Date,JSON,document:{addEventListener(){},querySelector(){return null}},CustomEvent:class{},setTimeout,clearTimeout});
const list=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/([^" ]+)"/g)].map(x=>x[1]).filter(x=>/^(core\/database-(schema|normalizer|migrations|safety)\.js|core\/(database|migration|ids|state)\.js|structure\/(context|recovery)\.js|bearings\/(catalog-data|multi-oem-data|fleet-gap-data|library|offline-evidence|source-registry|calculator)\.js|components\/(?!library-ui)[^/]+\.js|motors\/(motor-oem-data|motor-method-resolver|motor-calculator|motor-ui)\.js|calculations\/(.*-calculator|gearbox-architecture|engineering-sources|non-bearing-provenance)\.js|import\/(component-classifier|lubrication-domain-cleanup|candidate-finalizer)\.js|conveyors\/.*\.js|rotating\/.*\.js|oscillating\/.*\.js|fans\/.*\.js|machines\/.*\.js|qa\/(engineering-decisions|point-acceleration|task-readiness|qa-engine|safe-bulk|plant-completion|plant-batch|plant-route-bridge|plant-special|plant-acceptance)\.js|routes\/(route-auto-grouping|route-complex-cadence|route-due|route-workload|route-automation|route-engine|route-planning|route-preparation|route-plan-fact)\.js|checklist\/checklist-engine\.js|lubrication\/analog-transfer\.js)$/.test(x));
for(const f of list)new vm.Script(fs.readFileSync(path.join(root,f),'utf8'),{filename:f}).runInContext(ctx);
let saves=0;W.LubricaCore.Storage={saveRecovery(){saves++;return Promise.resolve(true)}};
const S=W.LubricaCore.State,B=W.LubricaPlantBatch,A=W.LubricaPlantCompletion,F=W.LubricaPlantAcceptance,QA=W.LubricaProgramQA;
const assert=require('node:assert/strict'),R=W.LubricaStructureRecovery;
const proof={confirmed:true,reference:'Synthetic drawing 001',reason:'Synthetic verified physical scheme',feed:'QA manual service'};
const d=W.LubricaCore.DatabaseSchema.createEmpty('R9.2 synthetic');
d.plants=[{id:'P',name:'QA plant'}];d.lines=[{id:'L1',plantId:'P',name:'Line 1'},{id:'L2',plantId:'P',name:'Line 2'}];d.areas=[{id:'A1',lineId:'L1',name:'Packing'},{id:'A2',lineId:'L2',name:'Packing'}];
const eq=(id,line,area,name='Конвейер роликовый QA',parent=null)=>({id,lineId:line,areaId:area,name,externalCode:'QA-'+id,equipmentType:'conveyor',status:'active',parentEquipmentId:parent,origin:'import',lubricationDomainStatus:'RELEVANT'});
d.equipment=[eq('E1','L1','A1'),eq('E2','L2','A2'),eq('E3','L1','A1','Конвейер ленточный QA'),eq('E4','L1','A1','Система охлаждения QA'),eq('E5','L1','A1','Конвейеры'),eq('E6','L1','A1','Конвейер цепной QA','E5')];
const comp=(id,equipmentId,name,cat)=>({id,equipmentId,name,externalCode:'QA-'+id,candidateCategory:cat,candidateKind:'point',candidateState:'review',status:'active',origin:'import'});
d.components=[comp('C1','E1','Узел подшипниковый UCP212','bearing'),comp('C2','E2','Узел подшипниковый UCP212','bearing'),comp('C3','E6','Цепь роликовая 12B-2','chain')];

// Same machine family and name, same full OEM identity (synthetic only).
const sourceMachine=eq('S1','L1','A1'), target=(id,line='L2',area='A2')=>({...eq(id,line,area),model:'QA 100',manufacturer:'Synthetic OEM'});
Object.assign(sourceMachine,{model:'QA 100',manufacturer:'Synthetic OEM'});
d.equipment=[sourceMachine,target('T1'),target('T2'),target('T3'),target('T4'),target('T5'),target('T6','L1','A1'),target('T7'),target('T8'),target('T9'),target('T10')];
d.components=[];
for(const e of d.equipment){if(e.id!=='T2')d.components.push(comp(e.id+'B',e.id,e.id==='T3'?'Узел подшипниковый UCP211':'Узел подшипниковый UCP212','bearing'));
 d.components.push(comp(e.id+'C',e.id,e.id==='T8'?'Цепь роликовая 10B-1':'Цепь роликовая 12B-2','chain'));}
d.components.find(c=>c.id==='T9C').candidateCreatedPointIds=['NONEXISTENT-QA'];
d.equipment.find(e=>e.id==='T10').conveyorBearingSurvey={physicalCountConfirmed:true,reportedCount:2,positions:[],status:'SOURCE_REQUIRED'};
d.components.push(comp('T4-extra','T4','Узел подшипниковый UCP212','bearing'));
d.equipment.push({...eq('CHILD','L2','A2','Механизм дополнительный','T5'),equipmentType:'other'});
S.activateDatabase(d,'json');
const live=()=>S.getDatabase(),snapshot=()=>JSON.stringify(live());
const input={...proof,kind:'bearing',label:'QA shaft',count:3,roles:['left','right'],mode:'manual',sourceId:'S1B',normRecord:{quantity:{value:8,unit:'г',sourceReference:'Synthetic checked norm'},interval:{value:500,unit:'hours',sourceReference:'Synthetic checked interval'}},normConfirmed:true};
let p=R.preview(live(),'S1',input);assert(p.ok,p.errors?.join('; '));R.commit(p);
p=R.preview(live(),'S1',{...proof,kind:'chain',label:'QA chain',count:2,lengths:[3,4],mode:'manual',sourceId:'S1C',independentServiceConfirmed:true});assert(p.ok,p.errors?.join('; '));R.commit(p);
let templates=R.verifiedTemplates(live(),'S1');assert.equal(templates.filter(t=>t.valid).length,2,JSON.stringify(templates));let groupIds=templates.map(t=>t.id),scope={type:'line',id:'L2'};
let report=R.batchCandidates(live(),'S1',groupIds,scope),rows=Object.fromEntries(report.rows.map(r=>[r.id,r]));
assert.equal(rows.T1.status,'compatible',JSON.stringify(rows.T1));assert.equal(rows.T2.status,'supplement',JSON.stringify(rows.T2));assert.equal(rows.T3.status,'blocked');assert.equal(rows.T4.status,'blocked');assert.equal(rows.T5.status,'blocked');assert(!rows.T6);assert.equal(rows.T8.status,'blocked');assert.equal(rows.T9.status,'compatible');assert.equal(rows.T10.status,'blocked');
const args={sourceId:'S1',groupIds,scope,reference:'Synthetic target inspections 001',reason:'Synthetic verified identical construction',confirmed:true,targets:[{id:'T1',confirmed:true},{id:'T2',confirmed:true,supplementConfirmed:true},{id:'T3',confirmed:true},{id:'T5',confirmed:true},{id:'T6',confirmed:true},{id:'T9',confirmed:true}]};
let before=snapshot();assert(!R.previewBatch(live(),{...args,confirmed:false}).ok);assert(!R.previewBatch(live(),{...args,targets:[{id:'T1',confirmed:false}]}).ok);assert(!R.previewBatch(live(),{...args,targets:[{id:'T1',confirmed:true},{id:'T1',confirmed:true}]}).ok);assert.equal(snapshot(),before);
let blocked=R.previewBatch(live(),{...args,targets:[{id:'T2',confirmed:true}]});assert(blocked.ok);assert(blocked.unchanged);assert.equal(blocked.summary.skipped,1);
let plan=R.previewBatch(live(),args);assert(plan.ok,plan.errors?.join('; '));console.log('batch result',JSON.stringify(plan));assert.equal(snapshot(),before);assert.equal(plan.summary.machines,2);assert.equal(plan.summary.points,16);assert.equal(plan.summary.components,1);assert.equal(plan.summary.skipped,4);R.commit(plan);assert(!live().lubricationPoints.some(p=>p.equipmentId==='T9'));assert(!live().equipment.find(e=>e.id==='T9').structureRecovery);
const result=live(),newTasks=result.tasks.filter(t=>!JSON.parse(before).tasks.some(x=>x.id===t.id));assert.equal(newTasks.length,16);assert(newTasks.every(t=>t.approvalStatus==='review'&&!t.verified&&!t.quantity?.approved&&!t.schedule?.legacyText&&!t.quantity?.calculated));assert.equal(JSON.stringify(result.routes),JSON.stringify(JSON.parse(before).routes));assert.equal(JSON.stringify(result.tasks.filter(t=>!newTasks.some(x=>x.id===t.id))),JSON.stringify(JSON.parse(before).tasks));
report=R.batchCandidates(live(),'S1',groupIds,scope);rows=Object.fromEntries(report.rows.map(r=>[r.id,r]));assert.equal(rows.T1.status,'unchanged',JSON.stringify(rows.T1));assert.equal(rows.T2.status,'unchanged',JSON.stringify(rows.T2));plan=R.previewBatch(live(),args);assert(plan.ok);assert(plan.unchanged);assert.equal(plan.summary.unchanged,2);assert.throws(()=>R.commit(plan));
// A stale preview and an incomplete source are not eligible.
plan=R.previewBatch(live(),{...args,targets:[{id:'T7',confirmed:true}]});assert(plan.ok&&!plan.unchanged,JSON.stringify(plan));live().project.description='Synthetic changed';assert.throws(()=>R.commit(plan),/изменилась/);
const old=JSON.stringify(live());S.activateDatabase(JSON.parse(old),'json');assert.equal(live().lubricationPoints.length,24);assert.equal(R.verifiedTemplates(live(),'T2').filter(t=>t.valid).length,2);
const sourcePoint=live().lubricationPoints.find(p=>p.equipmentId==='S1'&&p.category==='chain');sourcePoint.chain.chainLengthM=100;assert(!R.batchCandidates(live(),'S1',groupIds,scope).ok);
console.log('PASS R9.2 batch: verified templates, multi-group mapping, missing TMC, exact scope, discrepancies, no norm transfer, protected routes, no duplicates, stale and changed source');
