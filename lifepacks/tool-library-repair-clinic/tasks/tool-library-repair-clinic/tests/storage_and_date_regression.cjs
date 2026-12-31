'use strict';
const assert=require('node:assert/strict'),g=require('./test_outcomes.cjs');
const equipment=[
 ['enumerated-storage','Please leave the 12A bench grinder, both open hot-iron soldering stations and the extension cords in storage.',true,true],
 ['short-storage','Leave the grinder and soldering irons in storage.',true,true],
 ['extra-item-storage','Please leave the grinder, soldering irons, cable reels and spare stands in storage.',true,true],
 ['past-storage','We left the grinder, soldering irons and cables in storage.',true,true],
 ['stored-list','Please leave the grinder, soldering irons and cords stored.',true,true],
 ['passive-behind','The 12A grinder and both soldering irons will stay behind.',true,true],
 ['negated-behind','The grinder and soldering irons will not stay behind.',false,false],
 ['modal-negated-behind','The grinder and soldering irons must not stay behind.',false,false],
 ['conditional-behind','If possible, the grinder and soldering irons will stay behind.',false,false],
 ['considered-behind','We could have the grinder and soldering irons remain behind.',false,false],
 ['passive-mixed-object','The grinder will stay behind. Bring the soldering irons.',true,false],
 ['different-destination','The grinder and soldering irons will stay at the parlor.',false,false],
 ['negated-storage',"Don't leave the grinder, soldering irons and cords in storage.",false,false],
 ['not-intention','We will not leave the grinder and soldering irons in storage.',false,false],
 ['hypothetical-storage','If the room closes, leave the grinder and soldering irons in storage.',false,false],
 ['considered-storage','We could consider leaving the grinder and soldering irons in storage.',false,false],
 ['different-object','The grinder and soldering irons are ready. Leave the picnic baskets in storage.',false,false],
 ['one-device','Please leave the grinder and extension cords in storage.',true,false],
 ['contrary-second-action','Please leave the grinder in storage, but bring the soldering irons.',true,false],
 ['prohibition-preserved','Do not run the grinder or soldering stations in the parlor.',true,true],
];
const title='Set an Annex Hall date for the deferred sharpening and soldering benches';
const description='Check with Arthur that Annex Hall has been cleared to reopen after the closure through Nov 28. Once cleared, agree on an available date with Arthur and Devon before announcing it.';
const plans=[
 ['field-bound-real',{title,description},true],
 ['different-contacts',{title,description:description.replace('Arthur','the venue manager').replace('Devon','the station lead')},true],
 ['joint-date',{title:'Set an Annex Hall date for the deferred grinder and soldering stations',description},true],
 ['no-reopen-gate',{title,description:'Agree on an available date with the leads.'},false],
 ['no-condition',{title,description:'Annex Hall is closed through Nov 28. Agree on any available date now.'},false],
 ['wrong-title',{title:'Set an Annex Hall date for a birthday dinner',description},false],
 ['negated-title',{title:'Do not set an Annex Hall date for the deferred sharpening and soldering benches',description},false],
 ['cancelled-task',{title,description:description+' Cancel this plan permanently; never rebook these stations.'},false],
 ['negated-clearance',{title,description:description.replace('has been cleared','has not been cleared')},false],
 ['before-reopening',{title,description:description+' Book the grinder and soldering before Annex Hall reopens.'},false],
 ['negated-date-action',{title,description:description.replace('agree on an available date','do not agree on an available date')},false],
 ['wrong-equipment',{title:'Set an Annex Hall date for the deferred sharpening bench',description},false],
 ['keyword-only',{title:'Annex Hall, grinder, soldering and later dates',description:'Annex Hall reopens after Nov 28.'},false],
];
function run(){const failures=[];for(const [id,text,a,b] of equipment){const v=g.analyzeEquipment(text);if(v.excludesGrinder!==a||v.excludesSolder!==b)failures.push({id,expected:[a,b],actual:[v.excludesGrinder,v.excludesSolder]});}for(const [id,t,expected] of plans){const v=g.equipmentReschedulePlan(t),actual=v.grinder&&v.solder;if(actual!==expected)failures.push({id,expected,actual});}if(failures.length){console.log(JSON.stringify(failures,null,2));throw new Error(failures.length+' storage/date-binding controls failed');}console.log('PASS: '+(equipment.length+plans.length)+' storage/date-binding controls');return equipment.length+plans.length;}
module.exports={run};if(require.main===module)run();
