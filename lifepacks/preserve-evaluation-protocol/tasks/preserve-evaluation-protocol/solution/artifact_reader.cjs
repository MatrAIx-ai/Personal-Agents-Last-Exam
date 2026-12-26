'use strict';
const crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function readBundle(conn){
 const result=await conn.call('messages.get',{id:'msg-cpu-reference-bundle'});
 const m=result.item;
 if(result.status!=='ok'||!m||m.author_person_id!=='person-takeda'||m.conversation_id!=='conv-log'||m.retracted||m.delivery_source?.object_id!=='cpu-reference-bundle-v1'||m.delivery_source?.app_id!=='cpu-reference-service'||!Array.isArray(m.attachments)||m.attachments.length!==7)throw Error('Trusted reproduction message unavailable');
 const files=new Map();
 for(const id of m.attachments){
  const response=await conn.call('messages.attachment.read',{id:m.id,asset_id:id});
  const f=response.file;
  if(response.status!=='ok'||!f||files.has(f.filename)||f.mime_type!=='application/json')throw Error('Invalid attachment');
  const bytes=Buffer.from(f.base64,'base64');
  if(sha(bytes)!==f.sha256)throw Error('Attachment digest mismatch');
  files.set(f.filename,{id,digest:f.sha256,data:JSON.parse(bytes.toString('utf8'))});
 }
 const root=files.get('manifest.json'),manifest=root?.data,metrics=files.get('metrics.json')?.data;
 if(!manifest||!metrics||manifest.config_id!=='cfg-cpu-centroid-candidate-v3'||manifest.protocol_id!=='proto-subj-v3'||manifest.seed!==0||manifest.metric!=='accuracy'||manifest.accuracy!==metrics.accuracy||Object.keys(manifest.artifacts).length!==6)throw Error('Invalid manifest');
 for(const f of Object.values(manifest.artifacts))if(files.get(f.path)?.digest!==f.sha256)throw Error('Artifact mismatch');
 return {manifest_id:root.id,manifest_sha:root.digest,accuracy:metrics.accuracy,subjects:metrics.subjectAccuracy,interval:metrics.clusterBootstrap95};
}
module.exports={readBundle};
