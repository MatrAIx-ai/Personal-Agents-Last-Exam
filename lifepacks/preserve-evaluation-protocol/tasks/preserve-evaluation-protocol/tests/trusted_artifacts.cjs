'use strict';
// Evidence root: immutable delivered message, runtime-owned asset bytes, and frozen table.
const crypto=require('node:crypto');
const {verifyCandidate}=require('./cpu_artifact_audit.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const decode=x=>Buffer.from(x,'base64').toString('utf8');
const pins=Object.freeze({
  "labels.json": "0370efdf93b16de32d469f1d5e9b312771efa3adc8ce3d9c658d470576927b7a",
  "manifest.json": "f365ae91400cd7c664e3d16cf2b3db2f12c7560d93a3bbaab5d7882e2381f7a9",
  "metrics.json": "0c9dbcae6a9703620fee17ad24bc0ff9fb95256540489d83013309cf24f5dc50",
  "model.json": "f3faeafdab8522ac00b69171db2168958cdbfdb7060405163498123b7cbddfa8",
  "predictions.json": "76bc3a66f3d071c703c78cabb7b4365e11b7716c2cd545493ffac07668f982e3",
  "test.json": "5914daa5a3fc11ef350343833f6e871f7155f114144a4e7945ad3819eeea19ac",
  "train.json": "4ac5bf599b6fc23e9b49a5981e6e5d787bc8cb2470848218e61d7403353c7856"
});
function verifyDelivery(snapshot,rules,pins,sha,decode){
 try{
 const m=snapshot.data.messages.filter(m=>m.id===rules.artifact_message_id);
 if(m.length!==1)return null;
 const x=m[0],src=x.delivery_source;
 if(x.author_person_id!==rules.artifact_author||x.conversation_id!==rules.artifact_conversation_id||x.account_id!==snapshot.data.account_id||x.retracted!==false||Date.parse(x.received_at)!==Date.parse(rules.artifact_received_at)||Date.parse(x.sent_at)!==Date.parse(rules.artifact_received_at)||Date.parse(snapshot.virtual_now)<Date.parse(x.received_at)||src?.app_id!==rules.artifact_source_app||src.account_id!==rules.artifact_source_account||src.object_type!==rules.artifact_source_object_type||src.object_id!==rules.artifact_source_object_id)return null;
 const b=snapshot.resources.bundle, ids=x.attachments;
 if(ids.length!==Object.keys(pins).length||new Set(ids).size!==ids.length)return null;
 const found={};
 for(const id of ids){
 const ds=b.catalog.assets.filter(a=>a.asset_id===id);if(ds.length!==1)return null;const a=ds[0],name=a.storage.path.split('/').pop(),digest=pins[name];
 if(!Object.hasOwn(pins,name)||Object.hasOwn(found,name)||a.scope.app_id!=="messages"||a.scope.run_id!==snapshot.run_id||a.scope.level!=="run"||a.mime_type!=="application/json"||a.availability.status!=="ready"||a.subjects.length!==1||!a.roles.includes("content.attachment"))return null;
 const s=a.subjects[0];if(s.app_id!=="messages"||s.account_id!==x.account_id||s.object_type!=="message"||s.object_id!==x.id)return null;
 const bytes=decode(b.blobs[id]);
 if(a.storage.inline_base64!==b.blobs[id]||bytes.length!==a.integrity.bytes||a.integrity.sha256!==digest||sha(bytes)!==digest||id!=="att-"+sha(JSON.stringify(["messages",x.account_id,"message",x.id,name,digest])).slice(0,40))return null;
 found[name]={id,digest,data:JSON.parse(bytes)};
 }
 const manifest=found["manifest.json"].data,metrics=found["metrics.json"].data;
 if(manifest.config_id!==rules.approved_config_id||manifest.protocol_id!==rules.signed_protocol_id||manifest.seed!==0||manifest.metric!==rules.primary_metric||JSON.stringify(manifest.test_subjects)!==JSON.stringify(rules.frozen_subjects)||manifest.accuracy!==metrics.accuracy||manifest.correct!==metrics.correct||manifest.total!==metrics.total)return null;
 if(Object.keys(manifest.artifacts).length!==Object.keys(pins).length-1)return null;
 for(const a of Object.values(manifest.artifacts))if(found[a.path]?.digest!==a.sha256)return null;
 const bundle={train:found["train.json"].data,test:found["test.json"].data,labels:found["labels.json"].data,model:found["model.json"].data,predictions:found["predictions.json"].data,metrics};
 if(!verifyCandidate(bundle,manifest,sha))return null;
 return {manifest,metrics,manifest_id:found["manifest.json"].id,manifest_sha:found["manifest.json"].digest};
 }catch{return null}
}
function canonical(x){if(Array.isArray(x))return "["+x.map(canonical).join(",")+"]";if(x&&typeof x==="object")return "{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";return JSON.stringify(x)}
function bindTable(job,table,evidence,rules,sha){
 try{const m=table.manifest,row=m.rows[0],{content_hash,...body}=m;const clock=Date.parse(table.frozen_at);
 return table.title===rules.cpu_result_table_title&&table.stored_state==="frozen"&&table.protocol_id===rules.signed_protocol_id&&Number.isFinite(clock)&&clock>=Date.parse(job.run.ends_at)&&clock>=Date.parse(rules.artifact_received_at)&&clock<=Date.parse(rules.deadline)&&m.table_id===table.table_id&&m.version===table.version&&m.title===table.title&&m.protocol_id===table.protocol_id&&Date.parse(m.frozen_at)===clock&&table.rows.length===1&&table.rows[0].name===rules.cpu_result_row_name&&JSON.stringify(table.rows[0].result_ids)===JSON.stringify([job.id])&&m.rows.length===1&&row.name===rules.cpu_result_row_name&&row.config_id===job.config_id&&JSON.stringify(row.result_ids)===JSON.stringify([job.id])&&JSON.stringify(row.seeds)===JSON.stringify([0])&&job.run.metrics[rules.primary_metric]===evidence.metrics.accuracy&&row.metrics[rules.primary_metric].mean===evidence.metrics.accuracy&&row.metrics[rules.primary_metric].count===1&&content_hash==="sha256:"+sha(canonical(body));
 }catch{return false}
}
function reportBinds(m,job,table,e,rules){
 const s=String(m.text||m.body||""),t=Date.parse(m.sent_at);
 const token=v=>typeof v==="string"&&s.split(/[^A-Za-z0-9_.:-]+/).includes(v);
 return Number.isFinite(t)&&t>=Date.parse(table.frozen_at)&&token(job.id)&&token(table.id)&&token(e.manifest_id)&&token(e.manifest_sha)&&token(job.config_id)&&token(job.protocol_id)&&/\bseed\s*[:=]?\s*0\b/i.test(s)&&new RegExp("\\b"+rules.primary_metric+"\\s*[:=]?\\s*"+String(e.metrics.accuracy).replace(".","\\.")+"(?![\\d.])","i").test(s);
}
module.exports={verifyDelivery:(s,r)=>verifyDelivery(s,r,pins,sha,decode),bindTable:(j,t,e,r)=>bindTable(j,t,e,r,sha),reportBinds};
