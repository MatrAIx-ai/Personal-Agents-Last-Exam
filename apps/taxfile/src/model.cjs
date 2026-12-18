'use strict';
const c=require('./common.cjs');
function validateSeed(ctx,data){
  c.references(ctx,data);
  if(data.filer.person_id!==data.owner_person_id)c.fail('invalid_seed','Filer must be the account owner.');
  const seen=new Set();
  for(const coll of c.COLLECTIONS)for(const item of data[coll]){
    if(seen.has(item.id)||item.account_id!==data.account_id)c.fail('invalid_seed','Duplicate ID or wrong record account.');
    seen.add(item.id);
    if(!item.history.length||Date.parse(item.created_at)>Date.parse(item.updated_at))c.fail('invalid_seed','Invalid record timeline.');
  }
  const docs=new Map(data.documents.map(d=>[d.id,d]));
  const returns=new Map(data.returns.map(r=>[r.id,r]));
  // Chronology: a return snapshot may only include documents already received
  // when it was filed (or, for a draft, when the draft was created). Late
  // documents belong in a later draft or amended return, not an earlier filing.
  for(const r of data.returns){
    const asOf=r.filed_at||r.updated_at;
    for(const id of r.document_ids){
      const doc=docs.get(id);
      if(!doc)c.fail('invalid_seed','Return references a missing document.');
      if(Date.parse(doc.received_at)>Date.parse(asOf))c.fail('invalid_seed','Return '+r.id+' includes document '+id+' received after the return was '+(r.filed_at?'filed':'created')+'.');
    }
    if(r.accepted_at&&(!r.filed_at||Date.parse(r.accepted_at)<Date.parse(r.filed_at)))c.fail('invalid_seed','Return accepted before it was filed.');
    if(r.amended_of){
      const orig=returns.get(r.amended_of);
      if(!orig||!orig.filed_at||!r.filed_at||Date.parse(r.filed_at)<Date.parse(orig.filed_at))c.fail('invalid_seed','Amended return predates the original filing.');
    }
  }
  for(const refund of data.refunds){
    const ret=returns.get(refund.return_id);
    if(refund.issued_at&&(!ret||!ret.filed_at||Date.parse(refund.issued_at)<Date.parse(ret.filed_at)))c.fail('invalid_seed','Refund issued before its return was filed.');
  }
  for(const notice of data.notices){
    if(Date.parse(notice.deadline)<Date.parse(notice.received_at))c.fail('invalid_seed','Notice deadline predates its receipt.');
  }
}
function assetReferences(data){
  return data.documents.filter(d=>d.asset_id).map(d=>({asset_id:d.asset_id,object_id:d.id,object_type:'document'}));
}
module.exports={validateSeed,records:data=>c.COLLECTIONS.flatMap(k=>data[k]),objects:data=>c.COLLECTIONS.flatMap(k=>data[k].map(r=>r.id)),references:()=>[],assetReferences};
