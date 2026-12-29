'use strict';
const c=require('./common.cjs');
function validateSeed(ctx,data){
 if(!data.account_id||!data.owner_person_id)c.fail('invalid_seed','Missing account/owner.');
 if(ctx.binding){const p=ctx.binding.people.some(x=>x.person_id===data.owner_person_id);const a=ctx.binding.accounts.some(x=>x.app_id==='vowplan'&&x.account_id===data.account_id&&x.owner_person_id===data.owner_person_id);if(!p||!a)c.fail('invalid_seed','Account and owner must exist in binding.');}
 const seen=new Set();
 for(const coll of c.COLLECTIONS){if(!Array.isArray(data[coll]))c.fail('invalid_seed','Missing '+coll);for(const item of data[coll]){if(seen.has(item.id))c.fail('invalid_seed','Duplicate ID '+item.id);seen.add(item.id);if(!item.history||!item.history.length)c.fail('invalid_seed','Missing history '+item.id);}}
 const weddings=new Set(data.weddings.map(w=>w.id));
 for(const coll of ['guests','budget_items','checklist_items','timeline_items','bookings'])for(const r of data[coll])if(r.wedding_id&&!weddings.has(r.wedding_id))c.fail('invalid_seed','Wedding reference missing in '+coll);
 for(const b of data.bookings){const coll=b.target_type==='venue'?'venues':'vendors';if(!data[coll].some(x=>x.id===b.target_id))c.fail('invalid_seed','Booking target missing');}
 for(const p of data.prepared_confirmations){const coll=p.target_type==='venue'?'venues':'vendors';if(!data[coll].some(x=>x.id===p.target_id))c.fail('invalid_seed','Prepared confirmation target missing');}
}
module.exports={validateSeed,records:d=>c.COLLECTIONS.flatMap(k=>d[k]),objects:d=>c.COLLECTIONS.flatMap(k=>d[k].map(r=>r.id)),references:()=>[],assetReferences:d=>[...d.venues.map(r=>({asset_id:r.contract_asset_id,object_id:r.id,object_type:'venue'})),...d.vendors.map(r=>({asset_id:r.contract_asset_id,object_id:r.id,object_type:'vendor'}))].filter(r=>r.asset_id)};
