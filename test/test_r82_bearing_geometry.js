const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
global.window=global;global.LubricaSystem={registerModule(){}};
let working={bearingOverrides:[]};global.LubricaCore={State:{getDatabase:()=>working}};
const root=path.resolve(__dirname,'..');
function load(f){vm.runInThisContext(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});}
for(const f of ['core/database-schema.js','core/database-normalizer.js','core/database-migrations.js','core/database.js','bearings/catalog-data.js','bearings/multi-oem-data.js','bearings/fleet-gap-data.js','bearings/library.js','bearings/calculator.js'])load(f);
const L=LubricaBearings,O=LubricaBearingOEM,C=LubricaBearingCalculator;
const expect={
 UKFC215:[75,130,44,34,73,65],UKFL205:[25,52,23,17,35,20],UKP205:[25,52,23,17,35,20],
 UKF211:[55,100,35,25,59,50],UKF216:[80,140,45,35,78,70],
 UKF213:[65,120,40,32,65,60],UKFC212:[60,110,38,27,62,55],UKFL208:[40,80,31,21,46,35],
 SY30FM:[30,62,23.8,18,35.7,30],SYF45WF:[45,85,42.8,22,56.3,45],
 FY17TF:[17,40,27.4,12,27.4,17],FY55TF:[55,100,55.6,25,55.6,55],FYTB40TF:[40,80,49.2,21,49.2,40]
};
for(const [name,values] of Object.entries(expect)){
 const hit=L.lookup(name),r=hit.record;assert(r,name);
 assert.deepStrictEqual([r.d,r.D,r.B,r.C,r.B1,r.shaftDiameterMm],values,name);
 assert.deepStrictEqual(hit.parsed.dimensions,{d:r.d,D:r.D,B:r.B},name+' parsed');
 assert(r.geometrySource,name+' source');
}
const units=L.catalog.filter(r=>r.bearingType==='bearing_unit');
let uk=0,uc=0;
for(const r of units){
 assert(r.d>0&&r.D>r.d&&r.B>0,r.designation);
 if(/^UK\d{3}$/.test(r.insertDesignation||'')){
  const p=O.nskBearingUnitProfile(r.designation);assert(p?.insert,r.designation);
  assert.deepStrictEqual([r.d,r.D,r.B,r.C,r.B1,r.shaftDiameterMm],[p.insert.d,p.insert.D,p.insert.B,p.insert.C,p.insert.B1,p.insert.shaftDiameterMm],r.designation);
  assert(r.B<r.B1&&r.C<=r.B&&r.shaftDiameterMm<r.d,r.designation);
  uk++;
 }
 if(/^UC\d{3}$/.test(r.insertDesignation||'')){
  const profile=O.nskBearingUnitProfile(r.designation);
  if(profile?.insert&&!r.geometryVariantRequiresConfirmation)assert.deepStrictEqual([r.d,r.D,r.B],[profile.insert.d,profile.insert.D,profile.insert.B],r.designation);
  uc++;
 }
}
for(const [unit,insert,code] of [['FY 17 TF','YAR203-2F','203'],['FY 55 TF','YAR211-2F','211'],['FYTB 40 TF','YAR208-2F','208']]){
  const r=L.lookup(unit);assert.strictEqual(r.record?.insertDesignation,insert,unit);assert.strictEqual(O.housedUnitCode(unit),code,unit);assert(O.housedUnitReferenceProfile(unit),unit+' protected reference');
  assert.strictEqual(r.record?.unitMassKg,null,unit+' unverified mass must remain unknown');
}
assert(L.lookup('UKFC 215D').parsed.unitVariant==='closed_end_cover');
assert(L.lookup('UKFC 215D1').record.B===44);
assert(L.lookup('UCFL202').record.geometryVariantRequiresConfirmation);
assert.deepStrictEqual([O.nskBearingUnitProfile('UCFL202').insert.D,O.nskBearingUnitProfile('UCFL202').insert.B],[47,31]);
const old={category:'bearing',id:'LP-GEO-1',bearing:{effectiveDesignation:'UKFC 215D',catalogId:'BRG-REF-UKFC215',sourceType:'builtin',d:65,D:130,B:73,calculation:{approvedRelubeDoseG:8,approvedRelubeIntervalHours:1000,calculatedRelubeDoseG:8}}};
const custom={category:'bearing',id:'LP-GEO-2',bearing:{effectiveDesignation:'UKFC215',sourceType:'override',d:65,D:130,B:73}};
const manual={category:'bearing',id:'LP-GEO-3',bearing:{effectiveDesignation:'UKFC215',sourceType:'builtin',d:66,D:130,B:73}};
let db={bearingOverrides:[],lubricationPoints:[old,custom,manual],tasks:[{id:'TASK-GEO',quantity:{approved:'8'}}]};
const originalTask=JSON.stringify(db.tasks);
assert.strictEqual(L.repairCatalogGeometry(db),1);
assert.deepStrictEqual([old.bearing.d,old.bearing.D,old.bearing.B],[75,130,44]);
assert.strictEqual(old.bearing.calculation.approvedRelubeDoseG,8);
assert.strictEqual(old.bearing.calculation.approvedRelubeIntervalHours,1000);
assert.strictEqual(old.bearing.calculation.geometryReviewRequired,true);
assert.strictEqual(JSON.stringify(db.tasks),originalTask);
assert.strictEqual(custom.bearing.B,73);assert.strictEqual(manual.bearing.d,66);
assert.strictEqual(L.repairCatalogGeometry(db),0,'idempotence');
const fixture=LubricaCore.Database.createEmpty('QA geometry');
fixture.lubricationPoints=[{category:'bearing',id:'LP-GEO-N',bearing:{effectiveDesignation:'UKP205',sourceType:'builtin',d:20,D:52,B:35}}];
const normalized=LubricaCore.Database.normalize(fixture);
assert.deepStrictEqual([normalized.lubricationPoints[0].bearing.d,normalized.lubricationPoints[0].bearing.B],[25,23]);
const x=L.geometryInput({designation:'UKFC215',d:65,D:130,B:73});
assert.deepStrictEqual([x.d,x.B],[75,44]);
assert.strictEqual(L.geometryInput({designation:'UKFC215',d:65,D:130,B:73,geometrySourceType:'override'}).B,73);
const oldInput={designation:'UKFC215',bearingType:'bearing_unit',d:65,D:130,B:73,manufacturer:'SKF',method:'skf_side',greaseDensity:0.9};
assert.strictEqual(C.relubeQuantity(oldInput).value,28.6);
assert.strictEqual(C.calculate({...oldInput,method:'lubrica_unified'}).relube.value,O.housedUnitReferenceProfile('UKFC215').relubeG);
console.log('PASS R8.2 bearing geometry:',units.length,'housed units;',uk,'UK;',uc,'UC; migration, lookup and calculator');
