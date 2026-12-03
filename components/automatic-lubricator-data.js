(function(W){
'use strict';
// SKF SYSTEM 24, 2026 brochure and product catalogue. Only verified prefilled
// grease SKUs. Nominal capacity/setting are not a bearing relubrication norm.
const SOURCE='https://www.skf.com/group/productinfo/productid-LAGD';
const MANUAL='https://cdn.skfmediahub.skf.com/api/public/0901d1968019d1ed/pdf_preview_medium/17099_EN_SKF_Automatic_lubricators_pdf_preview_medium.pdf';
const grades={WA2:'LGWA 2',EM2:'LGEM 2',HB2:'LGHB 2',HQ2:'LGHQ 2',FG2:'LGFG 2',NL2:'LGNL 2',GB2:'LGGB 2',WM2:'LGWM 2',FQ2:'LGFQ 2'};
const entries=Object.entries(grades).flatMap(([suffix,grade])=>(['NL2','GB2','WM2','FQ2'].includes(suffix)?[125]:[60,125]).map(capacityMl=>({id:'OEM-SKF-LAGD-'+capacityMl+'-'+suffix,category:'automatic_lubricator',designation:'LAGD '+capacityMl+'/'+suffix,name:'SKF SYSTEM 24',manufacturer:'SKF',model:'LAGD '+capacityMl+'/'+suffix,sourceReference:SOURCE,technicalData:{capacityMl,grade,settingMinMonths:1,settingMaxMonths:12,ambientMinC:-20,ambientMaxC:60,maxPressureBar:5,maxGreaseLineMm:300},lubricationData:{maintenancePolicy:'single_point_prefilled_gas_lubricator'},notes:'Номинальное опорожнение; фактическое исполнение, условия и пригодность настройки подтверждаются отдельно.'})));
const txt=x=>String(x??'').trim(),norm=x=>txt(x).toUpperCase().replace(/\s+/g,'');
function isLagd(v){return /\bLAGD\b/i.test(txt(v))||/\bLAGD\d/i.test(txt(v));}
function lookup(v){const matches=[...txt(v).matchAll(/\bLAGD\s*(60|125)\s*\/\s*([A-Z0-9]+)(?![A-Z0-9/-])/gi)];if(matches.length!==1)return null;return entries.find(e=>norm(e.designation)===norm(matches[0][0]))||null;}
function materialMatches(m,entry){if(!m||m.status!=='active'||m.approved!==true||!/(grease|смазк)/i.test(txt(m.kind)))return false;const grade=norm(entry?.technicalData.grade);return !!grade&&[m.name,m.code,m.designation,m.model].some(v=>{const n=norm(v);return n===grade||n==='SKF'+grade||n==='СМАЗКА'+grade||n==='СМАЗКАSKF'+grade||n==='SKFСМАЗКА'+grade;});}
const num=x=>txt(x)!==''&&Number.isFinite(Number(x))?Number(x):NaN;
function calculate(entry,input={}){const td=entry?.technicalData,errors=[];if(!td)return{ok:false,errors:['Нет точной OEM-маркировки предзаполненного SKF LAGD.']};
 const setting=num(input.settingMonths),replacement=num(input.replacementMonths),inspection=num(input.inspectionDays),min=num(input.ambientMinC),max=num(input.ambientMaxC),pressure=num(input.backPressureBar),length=num(input.feedLineMm);
 if(!Number.isInteger(setting)||setting<1||setting>12)errors.push('Настройка LAGD: от 1 до 12 месяцев.');
 if(!Number.isFinite(min)||!Number.isFinite(max)||min< -20||max>60||min>max)errors.push('Подтвердите диапазон окружающей температуры от -20 до +60 °C.');
 // Conservative screening: the OEM advises <=6 months at constant 40..60 C.
 if(max>=40&&setting>6)errors.push('Для горячих условий требуется настройка до 6 месяцев либо индивидуальная проверка OEM.');
 if(!Number.isFinite(pressure)||pressure<0||pressure>td.maxPressureBar||!Number.isFinite(length)||length<0||length>td.maxGreaseLineMm)errors.push('Проверьте давление и длину линии: не более 5 бар и 300 мм для смазки; фактическая применимость обязательна.');
 if(!Number.isInteger(replacement)||replacement<1||replacement>setting||!Number.isInteger(inspection)||inspection<1||inspection>replacement*28)errors.push('Укажите подтверждённый срок замены не позже настройки и отдельный контроль до замены.');
 if(input.applicationConfirmed!==true||input.singlePointConfirmed!==true||input.feedConfirmed!==true||txt(input.settingSource).length<8||txt(input.scheduleSource).length<8)errors.push('Подтвердите одну фактическую точку, пригодность смазки, расхода и условий по документу/осмотру, а также регламент контроля и замены.');
 return errors.length?{ok:false,errors}:{ok:true,designation:entry.designation,entryId:entry.id,grade:td.grade,capacityMl:td.capacityMl,settingMonths:setting,replacementMonths:replacement,inspectionDays:inspection,nominalMlPerMonth:Number((td.capacityMl/setting).toFixed(3)),ambientMinC:min,ambientMaxC:max,backPressureBar:pressure,feedLineMm:length,settingSource:txt(input.settingSource),scheduleSource:txt(input.scheduleSource),applicationConfirmed:true,singlePointConfirmed:true,feedConfirmed:true,sourceReference:SOURCE};}
W.LubricaAutomaticLubricator=Object.freeze({SOURCE,MANUAL,isLagd,lookup,calculate,materialMatches,entries:()=>entries.map(e=>JSON.parse(JSON.stringify(e)))});
W.LubricaComponents?.registerAdapter('automatic_lubricator',{list:()=>entries.map(e=>JSON.parse(JSON.stringify(e)))});
})(window);
