'use strict';
const c=require('./common.cjs');
function validateSeed(ctx,data){
 if(!data.account_id||!data.owner_person_id)c.fail('invalid_seed','Missing account/owner.');
 if(ctx.binding){const p=ctx.binding.people.some(x=>x.person_id===data.owner_person_id);const a=ctx.binding.accounts.some(x=>x.app_id==='meepletable'&&x.account_id===data.account_id&&x.owner_person_id===data.owner_person_id);if(!p||!a)c.fail('invalid_seed','Account and owner must exist in binding.');}
 const seen=new Set();
 for(const coll of c.COLLECTIONS){if(!Array.isArray(data[coll]))c.fail('invalid_seed','Missing '+coll);for(const item of data[coll]){if(seen.has(item.id))c.fail('invalid_seed','Duplicate ID '+item.id);seen.add(item.id);if(!item.history||!item.history.length)c.fail('invalid_seed','Missing history '+item.id);}}
 const games=new Set(data.games.map(x=>x.id)),tables=new Set(data.tables.map(x=>x.id)),groups=new Set(data.groups.map(x=>x.id)),copies=new Set(data.copies.map(x=>x.id)),res=new Set(data.reservations.map(x=>x.id));
 for(const x of data.copies)if(!games.has(x.game_id))c.fail('invalid_seed','Copy game missing');
 for(const x of data.reservations)if(!tables.has(x.table_id)||!groups.has(x.group_id))c.fail('invalid_seed','Reservation reference missing');
 for(const x of data.sessions)if(!res.has(x.reservation_id))c.fail('invalid_seed','Session reservation missing');
 for(const x of data.incidents)if(!copies.has(x.copy_id))c.fail('invalid_seed','Incident copy missing');
 for(const x of data.holds)if(!copies.has(x.copy_id))c.fail('invalid_seed','Hold copy missing');
}
function assetReferences(data){const out=[];for(const g of data.games)if(g.box_art_asset_id)out.push({asset_id:g.box_art_asset_id,object_id:g.id,object_type:'game'});return out;}
module.exports={validateSeed,records:d=>c.COLLECTIONS.flatMap(k=>d[k]),objects:d=>c.COLLECTIONS.flatMap(k=>d[k].map(r=>r.id)),references:()=>[],assetReferences};
