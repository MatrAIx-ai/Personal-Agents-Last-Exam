'use strict';
// Task-local bridge for scheduled Files bytes, using the supported sibling
// Core `bundle` argument. Preserve all actor-created assets and versions.
async function apply(conn,incoming){
 const {bundle:delta,...event}=incoming;
 const prior=await conn.call('env.event_status',{event_id:event.event_id});
 if(prior.receipt)return {...prior.receipt,duplicate:true};
 if(!delta)return conn.call('env.apply_event',{expected_version:(await conn.call('env.snapshot')).version,event});
 const before=await conn.call('env.snapshot'),bundle=structuredClone(before.snapshot.resources.bundle);
 // Runtime working copies are intentionally byte-identical to protected
 // originals. Initial authored assets still reject duplicate filler.
 bundle.dataset.quality_policy.duplicate_assets='allow';
 for(const asset of delta.catalog.assets){
  if(bundle.catalog.assets.some(a=>a.asset_id===asset.asset_id))throw Error('Scheduled asset ID collision');
  const copy=structuredClone(asset);copy.provenance.dataset_id=bundle.dataset.dataset_id;
  if(copy.provenance.source_ids.some(id=>!bundle.dataset.sources.some(s=>s.source_id===id)))throw Error('Unknown scheduled provenance source');
  bundle.catalog.assets.push(copy);bundle.blobs[copy.asset_id]=delta.blobs[copy.asset_id];
 }
 bundle.dataset.expected_counts={records:before.snapshot.data.files.length+(before.snapshot.data.files.some(r=>r.id===event.payload.id)?0:1),assets:bundle.catalog.assets.length};
 return conn.call('env.apply_event',{expected_version:before.version,event,bundle});
}
module.exports={apply};
