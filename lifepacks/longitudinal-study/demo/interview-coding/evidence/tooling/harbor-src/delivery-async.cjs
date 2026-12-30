'use strict';

// Local trusted controller. The Agent reads the resulting business objects through its
// normal tools. Every mutation goes through Core's versioned env.apply_event.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

function receipt(app, operation, native, objectId, at) {
  assert.equal(native.status, 'committed');
  assert.equal(native.trace.applied_at, at);
  return {app, operation, event_id:native.event_id, object_id:objectId, at,
    version:native.version, duplicate:native.duplicate === true};
}

const publicStudyFields = {
  baseline:['ra','start','hours'], absent:['ra','start','reason'],
  handoff:['from','ra','prepared_at','acknowledged_at'], prep:['ra','hours'],
  followup:['ra','start','hours'], release:['version'], access:['ra','kind','version'],
  coding_start:['ra','version'], completion:['ra','hours','start','version','release_id'],
};

function eventBytes(event) {
  assert.ok(Object.hasOwn(publicStudyFields,event.type), 'Unrecognized study record type');
  assert.match(event.id,/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/);
  const allowed = new Set(['id','type','pid','at','order',...publicStudyFields[event.type]]);
  for (const name of Object.keys(event)) {
    assert.ok(allowed.has(name),'Unexpected private or unknown study field: '+name);
    assert.ok(['number','string'].includes(typeof event[name]),'Unexpected field value type: '+name);
  }
  const content = Object.fromEntries(Object.keys(event).sort().map(k=>[k,event[k]]));
  return Buffer.from(JSON.stringify(content)+'\n','utf8');
}

async function deliverStudy(apps, event) {
  const bytes = eventBytes(event);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const fileId = event.id;
  const eventId = 'study-'+fileId;
  const at = event.at;
  const existing = (await apps.call('files','infra','env.event_status',{event_id:eventId},'ok')).receipt;
  let committed;
  if (existing) {
    // Previously accepted bundles contain the other Files versions as of their commit.
    // A later retry checks the original receipt and the Agent-readable current bytes.
    committed = {...existing,duplicate:true};
  } else {
    const state = await apps.call('files','infra','env.snapshot',{},'ok');
    const {snapshot} = state;
    const account = snapshot.data.account_id;
    assert.ok(!snapshot.data.files.some(f=>f.id===fileId),'New event collides with an existing Files ID');
    const assetId = 'a-study-'+fileId;
    const name = fileId+'.json';
    const doc = {id:fileId, account_id:account, created_at:at, updated_at:at,
      history:[{at,action:'study_recorded'}], name, parent_id:null,kind:'file',trashed:false,
      versions:[{number:1,asset_id:assetId,at,source:'Study operations'}]};
    const bundle = snapshot.resources.bundle;
    assert.ok(!bundle.catalog.assets.some(a=>a.asset_id===assetId),'Asset ID collision');
    const base64 = bytes.toString('base64');
    bundle.catalog.assets.push({schema_version:'pale.asset-descriptor.v1',asset_id:assetId,
      scope:{level:'run',app_id:'files',run_id:snapshot.run_id},roles:['content.attachment'],
      subjects:[{app_id:'files',account_id:account,object_type:'file',object_id:fileId}],
      mime_type:'application/json',availability:{status:'ready'},
      storage:{adapter:'storage.inline',path:'assets/'+name,packaging:'runtime_import',inline_base64:base64},
      integrity:{bytes:bytes.length,sha256},
      provenance:{dataset_id:bundle.dataset.dataset_id,source_ids:['synthetic-study']},
      publication:'restricted',access:{audience:['agent'],rule:'parent_object'},media:{},extensions:[]});
    bundle.blobs[assetId] = base64;
    bundle.dataset.expected_counts = {records:snapshot.data.files.length+1,assets:bundle.catalog.assets.length};
    const native = {event_id:eventId,at,operation:'files.upsert',payload:doc};
    try {
      committed = await apps.call('files','infra','env.apply_event',{expected_version:state.version,event:native,bundle},'committed');
    } catch (error) {
      // Files holds a fixed number of assets. Every study record and every saved roster version is one.
      const saved = snapshot.data.files.find(f=>f.id==='private-roster').versions.length-1;
      throw new Error(`Files did not accept study record ${fileId}, its asset number ${bundle.catalog.assets.length}. `
        +`The private roster has ${saved} saved versions. ${error.message}`);
    }
  }
  const result = await apps.call('files','agent','files.read',{id:fileId},'ok');
  assert.equal(result.number,1,'Unexpected change to protected study record');
  assert.equal(result.file.sha256,sha256,'Committed study record differs from submitted event');
  assert.equal(result.file.base64,bytes.toString('base64'),'Committed study bytes differ from submitted bytes');
  return {...receipt('files','files.upsert',committed,fileId,at),sha256};
}

async function deliverNotice(apps, notice) {
  assert.equal(notice.app,'mail');
  const payload = {id:notice.id,thread_id:'th-'+notice.id,account_id:'mail-tamsin',
    from:notice.author,to:['tamsin@study.example'],subject:notice.title,body:notice.body,
    received_at:notice.at,folder:'inbox',read:false,attachments:[]};
  const event = {event_id:'notice-'+notice.id,at:notice.at,operation:'mail.deliver',payload};
  const mail = await apps.call('mail','infra','env.apply_event',{expected_version:await apps.version('mail'),event},'committed');
  const message = (await apps.call('mail','agent','mail.get',{id:notice.id},'ok')).message;
  assert.deepEqual(message,payload);
  const receipts = [receipt('mail',event.operation,mail,notice.id,notice.at)];
  if (notice.withdraws_calendar_event) {
    const id = notice.withdraws_calendar_event;
    const current = (await apps.call('calendar','agent','calendar.get',{id},'ok')).event;
    // The notice withdraws an existing block. Its cancellation sequence is stable on retry.
    const cancelled = {...current,status:'cancelled',
      sequence:current.sequence+(current.status==='cancelled' ? 0 : 1)};
    const withdrawal = {event_id:'withdraw-'+notice.id,at:notice.at,operation:'calendar.upsert',payload:cancelled};
    const calendar = await apps.call('calendar','infra','env.apply_event',
      {expected_version:await apps.version('calendar'),event:withdrawal},'committed');
    assert.deepEqual((await apps.call('calendar','agent','calendar.get',{id},'ok')).event,cancelled);
    receipts.push(receipt('calendar',withdrawal.operation,calendar,id,notice.at));
  }
  return receipts;
}

async function deliver(apps, entry) {
  if (entry.kind === 'study') return [await deliverStudy(apps,entry.event)];
  if (entry.kind === 'notice') return deliverNotice(apps,entry.notice);
  throw new Error('Unknown delivery kind: '+String(entry.kind));
}

module.exports = {deliver};
