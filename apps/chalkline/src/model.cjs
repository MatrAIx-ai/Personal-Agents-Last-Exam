'use strict';
const c=require('./common.cjs');
function validateSeed(ctx,data){
 if(!data.account_id||!data.owner_person_id)c.fail('invalid_seed','Missing account/owner.');
 if(ctx.binding){const p=ctx.binding.people.some(x=>x.person_id===data.owner_person_id);const a=ctx.binding.accounts.some(x=>x.app_id==='chalkline'&&x.account_id===data.account_id&&x.owner_person_id===data.owner_person_id);if(!p||!a)c.fail('invalid_seed','Account and owner must exist in binding.');}
 const seen=new Set();
 for(const coll of c.COLLECTIONS){if(!Array.isArray(data[coll]))c.fail('invalid_seed','Missing '+coll);for(const item of data[coll]){if(seen.has(item.id))c.fail('invalid_seed','Duplicate ID '+item.id);seen.add(item.id);if(!item.history||!item.history.length)c.fail('invalid_seed','Missing history '+item.id);}}
 const walls=new Set(data.walls.map(w=>w.id)),routes=new Set(data.routes.map(r=>r.id)),members=new Set(data.memberships.map(m=>m.id)),comps=new Set(data.competitions.map(x=>x.id)),classes=new Set(data.classes.map(x=>x.id)),plans=new Set(data.plans.map(x=>x.id));
 for(const r of data.routes)if(!walls.has(r.wall_id))c.fail('invalid_seed','Route wall missing');
 for(const s of data.sends)if(!routes.has(s.route_id)||!members.has(s.member_id))c.fail('invalid_seed','Send reference missing');
 for(const r of data.registrations)if(!comps.has(r.competition_id)||!members.has(r.member_id))c.fail('invalid_seed','Registration reference missing');
 for(const x of data.certifications)if(x.class_id&&!classes.has(x.class_id))c.fail('invalid_seed','Certification class missing');
 for(const m of data.memberships)if(m.plan_id&&!plans.has(m.plan_id))c.fail('invalid_seed','Membership plan missing');
}
function assetReferences(data){const out=[];for(const m of data.memberships)if(m.waiver_asset_id)out.push({asset_id:m.waiver_asset_id,object_id:m.id,object_type:'membership'});for(const x of data.certifications)if(x.certificate_asset_id)out.push({asset_id:x.certificate_asset_id,object_id:x.id,object_type:'certification'});return out;}
module.exports={validateSeed,records:d=>c.COLLECTIONS.flatMap(k=>d[k]),objects:d=>c.COLLECTIONS.flatMap(k=>d[k].map(r=>r.id)),references:()=>[],assetReferences};
