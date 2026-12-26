'use strict';
// Walkthrough on the minimal fixture at a Monday clock: check-in,
// allergen meal blocked, pickup authorisation refused without ID,
// authorised check-out, invoice payment. Each write Mails the family.
const plugin=require('../plugin.cjs');
let data=structuredClone(require('../fixtures/minimal.json'));
const ctx={app_id:'littlenest',virtual_now:'2026-11-16T08:30:00-08:00',binding:require('../fixtures/binding.json'),request_id:'example-1'};
const step=(label,name,args)=>{const out=plugin.handleTool({...ctx,request_id:'example-'+label},data,name,args);data=out.data;console.log(label,JSON.stringify(out.result.item||out.result).slice(0,220));};
step('check-in','littlenest.attendance.check_in',{child_id:'child-001'});
try{step('allergen-meal','littlenest.activities.record',{child_id:'child-001',kind:'meal',meal:'Peanut butter sandwich',foods:['Peanut butter sandwich']});}
catch(e){console.log('allergen-meal refused:',e.code,e.message);}
try{step('authorise-no-id','littlenest.pickup.authorise',{child_id:'child-001',pickup_person_id:'person-pickup-003'});}
catch(e){console.log('authorise-no-id refused:',e.code,e.message);}
step('check-out','littlenest.attendance.check_out',{child_id:'child-001',pickup_person_id:'person-pickup-002'});
step('pay-invoice','littlenest.invoices.pay',{invoice_id:'inv-0001',method:'bank'});
console.log('notifications:',data.notifications.map(n=>n.message.data.content.title).join(' | '));
