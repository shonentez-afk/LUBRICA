'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const W={LubricaSystem:{registerModule(){}},LubricaCore:{}};W.window=W;
const ctx=vm.createContext({window:W,console,Date,JSON});
const mods=['core/database-safety.js','import/component-classifier.js','import/lubrication-domain-cleanup.js','qa/point-acceleration.js','qa/task-readiness.js','qa/qa-engine.js','qa/plant-completion.js'];
for(const p of mods)new vm.Script(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'),{filename:p}).runInContext(ctx);
const A=W.LubricaPlantCompletion;
function fixture(){
 return{equipment:[{id:'E1',name:'Конвейер',lineId:'L1',areaId:'A1',manufacturer:'OEM',model:'M1',equipmentType:'conveyor',maintenanceTemplate:{id:'conveyor_arrangement'},maintenanceCandidateState:'review'},
 {id:'E2',name:'Механизм',lineId:'L2',areaId:'A2'},{id:'E3',name:'Система охлаждения',lineId:'L1',areaId:'A1'},{id:'E4',name:'Вал',parentEquipmentId:'E1',lineId:'L1',areaId:'A1'}],
 lines:[{id:'L1',name:'Линия 1'},{id:'L2',name:'Линия 2'}],areas:[{id:'A1',lineId:'L1'},{id:'A2',lineId:'L2'}],
 components:[{id:'C1',name:'Подшипник UCP 212',equipmentId:'E1',candidateState:'candidate',candidateCategory:'bearing'},
 {id:'C2',name:'Подшипник UCP 212',equipmentId:'E4',candidateState:'candidate',candidateCategory:'bearing'},
 {id:'C3',name:'Направляющая OILAMID',equipmentId:'E2',candidateState:'unclassified'},
 {id:'C4',name:'Неизвестный элемент',equipmentId:'E2',candidateState:'unclassified'},
 {id:'C5',name:'Подшипник',equipmentId:'E3',candidateState:'candidate',candidateCategory:'bearing'},
 {id:'C6',name:'Подшипник',equipmentId:'E2',candidateCreatedPointIds:['MISSING']},
 {id:'C7',name:'Подшипник',equipmentId:'E2',candidateState:'confirmed',candidateCreatedPointIds:['P1']},
 {id:'C8',name:'Шарнир',equipmentId:'E2',candidateState:'review',candidateCategory:'joint'},
 {id:'C9',name:'=FORMULA',equipmentId:'E2',candidateState:'unclassified'},
 {id:'C10',name:'Подшипник UCP 212',equipmentId:'E1',candidateState:'candidate',candidateCategory:'bearing',status:'retired'},
 {id:'C11',name:'Подшипник',equipmentId:'E2',candidateState:'confirmed',engineeringDecision:{action:'not_lubricated',reason:'Подтверждено осмотром'}},
 {id:'C12',name:'Подшипник UCP 212',equipmentId:'E1',candidateState:'candidate',candidateCategory:'bearing',candidateCreatedPointIds:['P2']}],
 nodes:[{id:'N1',equipmentId:'E1'},{id:'N2',equipmentId:'E1'}],
 lubricationPoints:[{id:'P1',equipmentId:'E1',nodeId:'N1',name:'Подшипник',category:'bearing',componentBinding:{sourceComponentId:'C1'}},
 {id:'P2',equipmentId:'E1',nodeId:'N2',name:'Вторая опора',category:'bearing',installedComponent:{id:'C12'}}],
 tasks:[{id:'T1',lubricationPointId:'P1',operation:'Досмазывание',activityType:'regrease',approvalStatus:'approved',quantity:{approved:8,unit:'г'},schedule:{legacyText:'500 ч'},materialId:'M1'}],
 materials:[{id:'M1',name:'Смазка'}],tools:[],routes:[{id:'R1',taskIds:['T1'],status:'active'}],routeRevisions:[{id:'REV1',routeId:'R1'}],checklistRuns:[],routePlanItems:[]};
}
const freeze=x=>{if(x&&typeof x==='object'){Object.freeze(x);for(const v of Object.values(x))freeze(v)}return x};
let db=fixture(),before=JSON.stringify(db);freeze(db);
let r=A.audit(db);assert.equal(r.ok,true);assert.equal(r.rows.length,16);assert.equal(r.summary.componentCount,12);assert.equal(r.summary.equipmentCount,4);
const row=id=>r.rows.find(x=>x.id===id);
const statuses={C1:'conflict',C7:'conflict',C2:'constructor_review',C3:'excluded_proposal',C4:'clarify',C5:'out_of_scope',C6:'conflict',C8:'point_review',C10:'retired',C11:'decided',C12:'linked_review'};
for(const [id,status] of Object.entries(statuses))assert.equal(row(id).status,status,id);
assert.equal(row('C2').constructorOwnerId,'E1');assert.equal(row('C2').pointIds.length,0);
assert.equal(row('C12').pointIds.length,1);assert.equal(row('C12').taskIds.length,0);
assert.equal(JSON.stringify(db),before);assert.equal(JSON.stringify(A.audit(db)),JSON.stringify(r));assert.equal(r.changesDatabase,false);assert.equal(r.createsPoints,false);assert.equal(r.approvesTasks,false);assert.equal(r.changesRoutes,false);
assert(A.csv(r).includes("'=FORMULA"));assert.equal(Object.values(r.summary.byStatus).reduce((a,b)=>a+b,0),16);
db=fixture();db.components.push({...db.components[0]});assert.equal(A.audit(db).ok,false);
db=fixture();db.equipment[0].parentEquipmentId='E4';r=A.audit(db);assert.equal(r.rows.find(x=>x.id==='E1').status,'conflict');assert.equal(r.rows.find(x=>x.id==='E4').status,'conflict');
db=fixture();db.components=[];db.lubricationPoints=[];db.tasks=[];db.routes=[];db.routeRevisions=[];
for(let i=0;i<5659;i++)db.components.push({id:'B'+i,equipmentId:'E2',name:'Подшипник UCP 212',candidateState:'candidate',candidateCategory:'bearing'});
before=JSON.stringify(db);r=A.audit(db);assert.equal(r.ok,true);assert.equal(r.summary.componentCount,5659);assert.equal(r.rows.filter(x=>x.source==='component').length,5659);assert.equal(r.summary.componentsByStatus.point_review,5659);assert.equal(JSON.stringify(db),before);
console.log('PASS R9.1: coverage, explicit links, conflict, scope, protected states, no writes, duplicate IDs, hierarchy, CSV, 5659-source synthetic inventory');
