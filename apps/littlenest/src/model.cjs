'use strict';
const c=require('./common.cjs');
function validateSeed(ctx,data){
 if(!data.account_id||!data.owner_person_id||!data.centre)c.fail('invalid_seed','Missing account/owner/centre.');
 if(ctx.binding){const p=ctx.binding.people.some(x=>x.person_id===data.owner_person_id);const a=ctx.binding.accounts.some(x=>x.app_id==='littlenest'&&x.account_id===data.account_id&&x.owner_person_id===data.owner_person_id);if(!p||!a)c.fail('invalid_seed','Account and owner must exist in binding.');}
 const seen=new Set();
 for(const coll of c.COLLECTIONS){if(!Array.isArray(data[coll]))c.fail('invalid_seed','Missing '+coll);for(const item of data[coll]){if(!item.id)c.fail('invalid_seed','Record without id in '+coll);if(seen.has(item.id))c.fail('invalid_seed','Duplicate ID '+item.id);seen.add(item.id);}}
 const rooms=new Set(data.classrooms.map(x=>x.id)),kids=new Set(data.children.map(x=>x.id)),people=new Set(data.pickup_people.map(x=>x.id));
 for(const x of data.enrolments)if(!kids.has(x.child_id))c.fail('invalid_seed','Enrolment child missing');
 for(const x of data.classroom_assignments)if(!kids.has(x.child_id)||!rooms.has(x.classroom_id))c.fail('invalid_seed','Assignment reference missing');
 for(const x of data.pickup_authorisations)if(!kids.has(x.child_id)||!people.has(x.pickup_person_id))c.fail('invalid_seed','Pickup authorisation reference missing');
 for(const coll of ['attendance','activities','health_notes','invoices','pickup_attempts'])for(const x of data[coll])if(x.child_id&&!kids.has(x.child_id))c.fail('invalid_seed',coll+' child missing');
 for(const x of data.invoices)if(!x.due_date||!x.period_start||!x.period_end)c.fail('invalid_seed','Invoice without period/due date: '+x.id);
 for(const x of data.pickup_people)if(x.id_status&&!['on_file','unreadable','missing'].includes(x.id_status))c.fail('invalid_seed','Bad id_status on '+x.id);
}
function assetReferences(data){return data.centre&&data.centre.logo_asset_id?[{asset_id:data.centre.logo_asset_id,object_id:data.centre.id,object_type:'centre'}]:[];}
module.exports={validateSeed,records:d=>c.COLLECTIONS.flatMap(k=>d[k]),objects:d=>c.COLLECTIONS.flatMap(k=>d[k].map(r=>r.id)),references:()=>[],assetReferences};
