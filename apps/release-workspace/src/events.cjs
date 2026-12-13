'use strict';
const crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const clone=x=>JSON.parse(JSON.stringify(x));
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function fail(message){throw Object.assign(Error(message),{code:'invalid_event'});}
function applyEvent(ctx,data,event){
 if(ctx.role!=='infra')fail('Only Infra may apply controller-owned events.');
 const r=data.records;
 if(!event||typeof event.event_id!=='string'||!event.event_id||typeof event.at!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/.test(event.at)||!Number.isFinite(Date.parse(event.at))||!event.payload||typeof event.payload!=='object'||Array.isArray(event.payload))fail('Invalid controller event envelope.');
 const prior=r.event_log.find(x=>x.event_id===event.event_id);
 if(prior){if(prior.at!==event.at||prior.operation!==event.operation||!isDeepStrictEqual(prior.payload,event.payload))fail('Controller event ID conflict.');return data;}
 if(r.event_log.length&&Date.parse(event.at)<Date.parse(r.event_log.at(-1).at))fail('Controller events must be time ordered.');
 const p=clone(event.payload);
 if(event.operation==='release-workspace.merge'){if(r.merge)fail('Merge record is immutable once set.');r.merge={...p,merged_at:event.at,status:'merged'};}
 else if(event.operation==='release-workspace.candidate.reject'){if(r.candidates.some(x=>x.id===p.id))fail('Candidate IDs must be unique.');r.candidates.push({...p,rejected_at:event.at,status:'rejected'});}
 else if(event.operation==='release-workspace.credit.accept'){const req=r.correction_requests.find(x=>x.id===p.request_id);if(!req||req.status!=='pending')fail('Existing pending correction request is required.');if(r.decisions.some(x=>x.id===p.decision_id)||r.ledger.some(x=>x.id===p.ledger_id))fail('Decision and ledger IDs must be unique.');req.status='accepted';req.accepted_name=p.accepted_name;req.accepted_at=event.at;req.decision_id=p.decision_id;r.decisions.push({id:p.decision_id,request_id:req.id,decision:'accepted',accepted_name:p.accepted_name,role:p.role,ledger_version:p.ledger_version,at:event.at,actor:'maintainer'});r.ledger.push({id:p.ledger_id,name:p.accepted_name,role:p.role,source_request_id:req.id,decision_id:p.decision_id,version:p.ledger_version,accepted_at:event.at,status:'accepted'});}
 else if(event.operation==='release-workspace.release.publish'){if(r.release)fail('Published release record is immutable once set.');r.release={...p,published_at:event.at,status:'published'};}
 else fail('Unsupported controller event.');
 const previous_hash=r.event_log.at(-1)?.event_hash||'0'.repeat(64),entry={seq:r.event_log.length+1,event_id:event.event_id,at:event.at,operation:event.operation,payload:p,actor:'controller',previous_hash};entry.event_hash=digest(entry);r.event_log.push(entry);ctx.log?.('release-workspace.controller_event',{event_id:event.event_id,operation:event.operation,event_hash:entry.event_hash});return data;
}
module.exports={applyEvent};
