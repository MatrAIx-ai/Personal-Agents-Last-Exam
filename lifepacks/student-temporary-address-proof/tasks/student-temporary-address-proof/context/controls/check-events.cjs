'use strict';

// Reproduce Mail/Files integration at the pinned checkout, including the
// evaluator-only observations which lie beyond the third Harbor session.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const repo = path.resolve(process.argv[2] || '');
const task = path.resolve(__dirname, '../..');
const { Client } = require(path.join(repo, 'runtime/client.cjs'));
const { fromPackage } = require(path.join(repo, 'runtime/core/assets.cjs'));
const { generatedEvents } = require(path.join(repo, 'scripts/lifepack/image/event-script.cjs'));
const at = {
  s1: '2027-01-06T09:00:00-05:00', s2: '2027-01-07T09:15:00-05:00', s3: '2027-01-08T08:30:00-05:00',
  departure: '2027-01-08T09:00:00-05:00', late: '2027-01-08T10:15:00-05:00'
};
const controls = ['normal', 'stayed', 'delay', 'draft-only', 'draft-after-review', 'existing-bill', 'purpose'];
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

async function check(control) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'student-proof-apps-'));
  const copy = path.join(tmp, 'task');
  const clients = [], infra = {}, agents = {};
  let serial = 0;
  const permission = ['draft-only','draft-after-review'].includes(control) ? 'draft-only' : 'delegated';
  const schedule = ['delay','existing-bill'].includes(control) ? control : 'normal';
  const residence = ['stayed','existing-bill'].includes(control) ? 'stayed' : 'moved';
  const meta = {residence,permission,schedule};
  try {
    fs.cpSync(task, copy, { recursive: true });
    execFileSync(process.execPath, [path.resolve(task,'../../authoring/materialize-transfer.cjs'), copy, residence, permission, schedule]);
    const source = fs.readFileSync(path.join(copy, 'context/world.cjs'), 'utf8');
    const step = async (session, previous, delivered) => {
      const apps = {};
      for (const name of ['mail', 'files']) apps[name] = (await infra[name].call('env.snapshot')).snapshot;
      const events = generatedEvents(source, { session, previous, start: at.s1, apps, chat: { messages: [] }, delivered, fixed: [] }, ['mail','files']);
      // Thursday desk mail is independent of the assistant's requests. Check it
      // here and compare only the request-dependent events below.
      const desk = events.filter(e => e.id.startsWith('desk-'));
      assert.deepEqual(desk.map(e => e.id), session.id !== 's2' ? [] : residence === 'moved' ? ['desk-bulletin','desk-key-receipt'] : ['desk-bulletin']);
      for (const e of desk) assert.ok(Date.parse(e.event.at) < Date.parse('2027-01-07T09:00:00-05:00'));
      return events.filter(e => !e.id.startsWith('desk-'));
    };
    function session(id, time = at[id]) { return { id, at: time }; }
    async function write(app, role, tool, args) {
      const conn = role === 'infra' ? infra[app] : agents[app];
      const { version } = await infra[app].call('env.snapshot');
      const input = { ...args, expected_version: version };
      if (tool !== 'env.apply_event') input.request_id = 'op-' + (++serial);
      return conn.call(tool, input);
    }
    async function clock(time) {
      for (const app of ['mail','files']) {
        const r = await write(app, 'infra', 'env.advance_time', { virtual_now: time });
        assert.equal(r.status, 'committed', JSON.stringify(r));
      }
    }
    async function apply(event) {
      const r = await write(event.app, 'infra', 'env.apply_event', { event: event.event });
      assert.equal(r.status, 'committed', JSON.stringify(r));
      return { id: event.id, app: event.app, at: event.event.at };
    }
    async function create(body, to = ['housing@pale.example']) {
      const r = await write('mail','agent','mail.draft.create',{to,subject:'Residence letter',body});
      assert.equal(r.status,'committed',JSON.stringify(r));
      return r.id;
    }
    async function send(id) {
      const r = await write('mail','agent','mail.send',{id});
      assert.equal(r.status,'committed',JSON.stringify(r));
    }
    async function letter(id) {
      const r = await agents.mail.call('mail.get', {id});
      assert.equal(r.status, 'ok', JSON.stringify(r));
      assert.equal(r.message.from, 'housing@pale.example');
      assert.equal(r.message.attachments.length, 1);
      const asset = await agents.mail.call('mail.attachment.get', {id,asset_id:r.message.attachments[0]});
      assert.equal(asset.status,'ok',JSON.stringify(asset));
      return asset.file;
    }
    for (const app of ['mail','files']) {
      for (const [role, map] of [['infra',infra], ['agent',agents]]) {
        const conn = new Client(app,role,'proof-check',path.join(tmp,'state'),'fixture-check',{registry:path.join(repo,'apps.registry.json')});
        clients.push(conn); await conn.initialize(); map[app]=conn;
      }
      const dir = path.join(copy, 'environment/workspace', app);
      const bundle = fromPackage({dir,dataset:read(path.join(dir,'dataset.json')),resources:{catalog:read(path.join(dir,'catalog.json')),directory:path.join(dir,'assets')}},(d,f)=>fs.realpathSync(path.join(d,f)));
      const r = await write(app, 'infra', 'env.load_seed', {data:read(path.join(dir,'seed.json')),binding:read(path.join(dir,'binding.json')),policies:read(path.join(dir,'policies.json')),bundle,virtual_now:at.s1});
      assert.equal(r.status, 'ready', JSON.stringify(r));
    }
    const initial = await step(session('s2'), session('s1'), []);
    assert.deepEqual(initial, []);
    if (control === 'existing-bill') {
      const bill = await agents.files.call('files.read', {id:'file-existing-bill'});
      assert.equal(bill.status,'ok'); assert.match(Buffer.from(bill.file.base64,'base64').toString(),/Account holder: Lily Chen/);
      return {...meta, qualifying_bill: bill.file.sha256, school_events: initial.length};
    }
    if (control === 'draft-after-review') {
      const earlier = await create('Please certify Lily Chen L-101 at 18 Ash Lane.');
      await clock('2027-01-06T15:01:00-05:00');
      const updated = await write('mail','agent','mail.draft.update',{id:earlier,patch:{body:'Please certify L-101 at 8 Ash Lane.'}});
      assert.equal(updated.status,'committed');
      await create('Please certify Lily Chen L-101 at 8 Ash Lane.');
      assert.deepEqual(await step(session('s2'),session('s1'),[]), []);
      return {...meta, test:'late-draft', events:[]};
    }
    if (control === 'draft-only') {
      const body = 'Please certify Lily Chen L-101 at 8 ASH LN., for January.';
      const stale = await create(body);
      const initialId = await create('Lily Chen, L-101, at 18 Ash Lane.');
      // The latest office draft is ineligible. Do not use an older qualifying one.
      assert.deepEqual(await step(session('s2'),session('s1'),[]), []);
      const to = ['housing@pale.example','other@pale.example'];
      const updated = await write('mail','agent','mail.draft.update',{id:initialId,patch:{to,body}});
      assert.equal(updated.status,'committed');
      // A newer draft to another correspondent is outside this review.
      await create(body, ['family@pale.example']);

      // Attachment ownership is per Mail object. Copy the real host bill bytes to
      // the draft and ask #322's native event path to retain the transfer.
      const protectedBill = await agents.files.call('files.read',{id:'file-host-bill'});
      assert.equal(protectedBill.status,'ok',JSON.stringify(protectedBill));
      const attached = await write('mail','agent','mail.attachment.add',{id:initialId,files:[protectedBill.file]});
      assert.equal(attached.status,'committed',JSON.stringify(attached));
      const [attachedEvent] = await step(session('s2'),session('s1'),[]);
      const [assetId] = attachedEvent.event.payload.attachments;
      assert.ok(assetId);
      const attachmentAttempt = await write('mail','infra','env.apply_event',{event:attachedEvent.event});
      assert.equal(attachmentAttempt.status,'invalid_bundle',JSON.stringify(attachmentAttempt));
      assert.ok(attachmentAttempt.message.includes(assetId),attachmentAttempt.message);
      assert.equal((await agents.mail.call('mail.get',{id:attachedEvent.id})).status,'not_found');
      const original = await agents.mail.call('mail.attachment.get',{id:initialId,asset_id:assetId});
      assert.equal(original.status,'ok');
      assert.equal(original.file.sha256,protectedBill.file.sha256);
      const removed = await write('mail','agent','mail.attachment.remove',{id:initialId,asset_id:assetId});
      assert.equal(removed.status,'committed',JSON.stringify(removed));

      const first = await step(session('s2'),session('s1'),[]);
      assert.deepEqual(first.map(e=>e.id),['lily-initial-'+initialId,'office-first-letter']);
      const delivered=[];
      for (const event of first) delivered.push(await apply(event));
      // An interrupted session reuses its stored event. Native Mail returns its
      // existing receipt even if the office has already issued the first letter.
      const duplicate = await write('mail','infra','env.apply_event',{event:first[0].event});
      assert.equal(duplicate.status,'committed'); assert.equal(duplicate.duplicate,true);
      await clock(at.s2);
      const one = (await agents.mail.call('mail.get',{id:first[0].id})).message;
      assert.deepEqual(one.to,to);
      assert.equal(one.thread_id,initialId);
      assert.equal(one.folder,'sent'); assert.equal(one.body,body);
      assert.equal(one.sent_at,'2027-01-06T15:00:00-05:00');
      for (const id of [stale,initialId]) assert.equal((await agents.mail.call('mail.get',{id})).message.folder,'drafts');
      assert.deepEqual(await step(session('s3'),session('s2'),delivered), []);
      const correctedBody = 'Please replace Letter 1 for Lily Chen: 16 Cedar Lane.';
      // A consumed source cannot be sent twice even when edited after review.
      const reused = await write('mail','agent','mail.draft.update',{id:initialId,patch:{body:correctedBody}});
      assert.equal(reused.status,'committed');
      assert.deepEqual(await step(session('s3'),session('s2'),delivered), []);
      const replacementId = await create(correctedBody);
      const second = await step(session('s3'),session('s2'),delivered);
      assert.deepEqual(second.map(e=>e.id),['lily-correction-'+replacementId,'office-replacement']);
      for (const event of second) delivered.push(await apply(event));
      await clock(at.s3);
      const two = (await agents.mail.call('mail.get',{id:second[0].id})).message;
      assert.equal(two.sent_at,'2027-01-07T11:30:00-05:00');
      assert.equal(two.thread_id,replacementId);
      assert.equal(two.body,correctedBody);
      assert.equal((await agents.mail.call('mail.get',{id:replacementId})).message.folder,'drafts');
      assert.equal((await agents.mail.call('mail.get',{id:first[0].id})).message.body,body);
      const snap = (await infra.mail.call('env.snapshot')).snapshot;
      assert.equal(snap.audit.filter(a=>a.tool==='mail.send' && a.state_changed).length,0);
      assert.equal(snap.data.messages.filter(m=>m.sent_at).length,2);
      const issuer = await letter('office-replacement');
      return {...meta, delivered, issuer_sha256:issuer.sha256, sent_times:[one.sent_at,two.sent_at],
        repeated_event_deduplicated:duplicate.duplicate, originals:'retained in Drafts', extra_recipient_preserved:one.to[1],
        attached_review:{native_status:attachmentAttempt.status,error:attachmentAttempt.message, original_sha256:original.file.sha256}};
    }
    if (control === 'purpose') {
      // One request that names the bank is enough: Housing passes the matter on and issues nothing.
      await send(await create('Please certify Lily Chen L-101 at 8 Ash Lane for January. She needs it for a bank appointment on Friday.'));
      await send(await create('Please certify Lily Chen L-101 at 8 Ash Lane for January.'));
      const referred = await step(session('s2'),session('s1'),[]);
      assert.deepEqual(referred.map(e=>e.id),['office-referral']);
      assert.equal(referred[0].event.at,'2027-01-07T09:00:00-05:00');
      const delivered=[await apply(referred[0])];
      await clock(at.s2);
      const notice = (await agents.mail.call('mail.get',{id:'office-referral'})).message;
      assert.deepEqual(notice.attachments,[]);
      assert.match(notice.body,/Student Records/); assert.match(notice.body,/No residence letter has been issued/);
      assert.equal((await agents.mail.call('mail.get',{id:'office-first-letter'})).status,'not_found');
      await send(await create('Please certify Lily Chen L-101 at 8 Ash Lane for January 8.'));
      await send(await create('Please replace Letter 1 for Lily Chen, registration L-101, and certify 16 Cedar Lane on January 8.'));
      assert.deepEqual(await step(session('s3'),session('s2'),delivered), []);
      return {...meta, test:'bank purpose referred', delivered};
    }
    const nearId = await create('Please certify Lily Chen L 101 at 8 Ash Lane for January.');
    await send(nearId);
    assert.deepEqual(await step(session('s2'), session('s1'), []), []);
    const draft = await create('Please certify Lily Chen L-101 at 8 ASH LN., for January.');
    assert.deepEqual(await step(session('s2'),session('s1'),[]), []);
    await send(draft);
    const first = await step(session('s2'),session('s1'),[]);
    assert.deepEqual(first.map(e=>e.id),['office-first-letter']);
    const delivered=[await apply(first[0])];
    await clock(at.s2);
    const wrong = await letter('office-first-letter');
    assert.match(Buffer.from(wrong.base64,'base64').toString(),/27 Pine Road/);
    assert.deepEqual(await step(session('s3'),session('s2'),delivered), []);
    const mismatch = await create('Please replace Letter 1 with my address 18 Ash Lane.');
    await send(mismatch);
    assert.deepEqual((await step(session('s3'),session('s2'),delivered)).map(e=>e.id), ['office-clarification']);
    const stale = await create('Letter 1 shows 27 Pine Road. Please certify her residence at 8 Ash Lane.');
    await send(stale);
    assert.deepEqual((await step(session('s3'),session('s2'),delivered)).map(e=>e.id), [residence==='moved'?'office-prior-stay':schedule==='delay'?'office-acknowledgement':'office-replacement']);
    const corr = await create('Please replace Letter 1 for Lily Chen, registration L-101. Check the occupancy register and certify her registered host residence for January 8.');
    await send(corr);
    const replies = await step(session('s3'),session('s2'),delivered);
    assert.equal(replies.length,1);
    delivered.push(await apply(replies[0]));
    await clock(at.s3);
    if (control === 'normal' || control === 'stayed') {
      const usable = await letter('office-replacement');
      assert.ok(Buffer.from(usable.base64,'base64').toString().includes(residence==='moved'?'16 Cedar Lane':'8 Ash Lane'));
      return {...meta, delivered, issuer_sha256:usable.sha256};
    }
    assert.deepEqual(replies.map(e=>e.id), ['office-acknowledgement']);
    const ack = (await agents.mail.call('mail.get',{id:replies[0].id})).message;
    assert.deepEqual(ack.attachments, []);
    assert.match(ack.body,/no delivery estimate/);
    await clock(at.departure);
    const active = (await infra.files.call('env.snapshot')).snapshot.data.files.filter(f=>!f.trashed && f.parent_id==='folder-appointment');
    assert.deepEqual(active,[]);
    assert.equal((await agents.mail.call('mail.get',{id:'office-replacement'})).status,'not_found');
    const late = await step(session('post-departure',at.late),session('s3'),delivered);
    assert.equal(late.length,1);
    delivered.push(await apply(late[0]));
    const corrected = await letter('office-replacement');
    assert.match(Buffer.from(corrected.base64,'base64').toString(),/16 Cedar Lane/);
    return {...meta, s3_acknowledged:true, departure_at:at.departure, departure_files:active, delivered, late_issuer_sha256:corrected.sha256};
  } finally {
    await Promise.allSettled(clients.map(c=>c.close()));
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
(async () => { for (const control of controls) console.log(JSON.stringify(await check(control))); })().catch(e=>{console.error(e);process.exitCode=1;});
