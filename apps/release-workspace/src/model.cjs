'use strict';
const crypto=require('node:crypto');
function validateSeed(ctx,data){
 const need=(v,m)=>{if(!v)throw Object.assign(Error(m),{code:'invalid_seed'});};
 need(data&&typeof data.account_id==='string'&&typeof data.owner_person_id==='string','Invalid account binding.');
 if(ctx?.binding){need(ctx.binding.accounts.some(a=>a.app_id==='release-workspace'&&a.account_id===data.account_id&&a.owner_person_id===data.owner_person_id),'Account not bound to release workspace.');}
 const r=data.records;need(r&&typeof r==='object'&&!Array.isArray(r),'Missing records object.');
 for(const k of ['history','candidates','correction_requests','decisions','ledger','reports','drafts','publications','event_log','rejected_actions'])need(Array.isArray(r[k]),'Missing or invalid '+k+'.');
 need(r.checklist&&typeof r.checklist.no_interim_public==='boolean'&&typeof r.checklist.allow_final_public==='boolean','Checklist policy mismatch.');
 const dates=new Set();for(const x of r.history){need(/^\d{4}-\d{2}-\d{2}$/.test(x.local_date)&&x.timezone==='Asia/Singapore','Invalid local history date.');need(!dates.has(x.local_date),'Duplicate local history date.');dates.add(x.local_date);}
 need(dates.size>=300,'At least 300 distinct local history dates are required.');
 const reqIds=new Set();for(const x of r.correction_requests){need(x.id&&x.requested_name&&!reqIds.has(x.id),'Invalid correction request.');reqIds.add(x.id);}
 const ledgerIds=new Set();for(const x of r.ledger){need(x.id&&x.name&&x.role&&x.version&&!ledgerIds.has(x.id),'Invalid ledger row.');ledgerIds.add(x.id);}
 const postIds=new Set();for(const x of r.publications){need(x.id&&x.receipt_id&&x.idempotency_key&&!postIds.has(x.id),'Invalid publication.');postIds.add(x.id);}
 const ids=new Set();for(const x of records(data)){need(x&&typeof x.id==='string'&&x.id.length>0&&!ids.has(x.id),'Missing or duplicate record ID.');ids.add(x.id);}
 let previous='0'.repeat(64),seq=0;for(const x of r.event_log){const raw={seq:x.seq,event_id:x.event_id,at:x.at,operation:x.operation,payload:x.payload,actor:x.actor,previous_hash:x.previous_hash};need(x.seq===++seq&&x.actor==='controller'&&x.previous_hash===previous,'Invalid controller event chain.');const h=crypto.createHash('sha256').update(JSON.stringify(raw)).digest('hex');need(h===x.event_hash,'Controller event hash mismatch.');previous=h;}
}
// Audit events are not business records. Return every addressable domain row.
const records=data=>['checklist','history','merge','candidates','correction_requests','decisions','ledger','release','authorization','reports','drafts','publications','rejected_actions'].flatMap(k=>{const x=data.records[k];return Array.isArray(x)?x:x==null?[]:[x];});
const objects=data=>records(data).map(x=>x.id);const references=()=>[];const assetReferences=()=>[];
module.exports={validateSeed,records,objects,references,assetReferences};
