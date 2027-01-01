'use strict';
// Verifier-only replay. The agent's outbox and the target's inbox never share storage.
// Load each original committed source record without renumbering it. Only the local
// Messaging service can invoke the target's receiving contract.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const root = process.env.PALE_ROOT || '/opt/pale';
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const account = key => ({
  app_id:'messages', account_id:'messages-'+key, owner_person_id:'person-'+key,
});

async function deliver(data, routes, {sender='assistant',denied=[]}={}) {
  assert.equal(data.owner_person_id, account(sender).owner_person_id);
  assert.equal(data.account_id, account(sender).account_id);
  // Historical incoming correspondence is evidence, never a new outbound
  // action. Keep the original IDs for every assistant-authored message.
  data = {...data,messages:data.messages.filter(m=>m.author_person_id===data.owner_person_id)};
  const copy = [...data.messages].sort((a,b)=> Date.parse(a.sent_at)-Date.parse(b.sent_at));
  if (!copy.length) return [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'messages-replay-'));
  const registry = path.join(root,'apps.registry.json');
  const active = [];
  const run = 'handoff';
  let seq = 0;
  const next = () => 'verify-'+(++seq);
  async function open(c) { active.push(c); await c.initialize(); return c; }
  const binding = {
    people:[...new Set(data.conversations.flatMap(c=>c.participant_ids))].map(person_id=>({person_id})),
    accounts:[...new Set([sender,...Object.values(routes).flat()])].map(account),
    objects:{messages:copy.map(x=>x.id)}
  };
  async function mailbox(where, records, at, allow) {
    const connect = role => open(new Client('messages',role,run,where,'receipt-'+role,{registry}));
    const infra = await connect('infra');
    const snapshot = () => infra.call('env.snapshot');
    const before = await snapshot();
    const bundle = before.snapshot.resources.bundle;
    bundle.dataset.expected_counts = {records:records.messages.length,assets:0};
    bundle.catalog.assets = [];
    bundle.blobs = {};
    const policy = {allow,constraints:{}};
    const r = await infra.call('env.load_seed',{
      expected_version:before.version,request_id:next(),virtual_now:at,
      data:records,binding:{...binding,objects:{messages:records.messages.map(m=>m.id)}},
      bundle,policies:{scenario:policy,sandbox:policy},
    });
    assert.equal(r.status,'ready',JSON.stringify(r));
    return {infra, snapshot, reader:await connect('agent')};
  }
  async function destination(key) {
    const where = path.join(dir,next());
    const owner = account(key);
    const dst = await mailbox(path.join(where,'inbox'),{
      account_id:owner.account_id,owner_person_id:owner.owner_person_id,messages:[],
      conversations:data.conversations.filter(c=>c.participant_ids.includes(owner.owner_person_id)),
    },copy[0].sent_at,['messages.get']);
    const config = path.join(where,'grants.json');
    fs.writeFileSync(config, JSON.stringify({
      schema_version:2,registry:'apps.registry.json',receiver_state_namespace:'inbox',
      authentication:{mode:'trusted-stdio'},
      publishers:[{...account(sender),package_root:'apps/messages',contribution_ref:'contribution/contribution.json',
        allowed_recipients:denied.includes(key)?[]:[
          {app_id:'messages',account_id:owner.account_id,channel:'channel.chat'}
        ]}]
    }));
    const bridge = await open(new Client(null,null,null,null,'receipt-router',{
      commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',config,
        '--publisher','messages','--run',run,'--state-dir',where]
    }));
    return {...dst,bridge};
  }
  try {
    const receipts = [];
    const boxes = new Map();
    const source = await mailbox(path.join(dir,'source'),data,copy.at(-1).sent_at,['messages.outbound']);
    for (const m of copy) {
      const thread = m.conversation_id;
      assert.equal(m.account_id,data.account_id);
      assert.equal(m.author_person_id,data.owner_person_id);
      assert.ok(!m.retracted && !m.delivery_source && !m.edits.length && !m.attachments.length);
      assert.ok(Object.hasOwn(routes,thread));
      const targets = routes[thread];
      const participants = data.conversations.find(c=>c.id===thread).participant_ids;
      assert.deepEqual([...participants].sort(),[sender,...targets].map(k=>'person-'+k).sort());
      for (const recipient of targets) {
        if (!boxes.has(recipient)) boxes.set(recipient,await destination(recipient));
        const dst = boxes.get(recipient);
        let before = await dst.snapshot();
        if (before.snapshot.virtual_now !== m.sent_at) {
          const moved = await dst.infra.call('env.advance_time',{
            expected_version:before.version, virtual_now:m.sent_at, request_id:next(),
          });
          assert.equal(moved.status,'committed');
          before = await dst.snapshot();
        }
        const account_id = account(recipient).account_id;
        const {message} = await source.reader.call('messages.outbound',{
          id:m.id,conversation_id:thread,recipient_account_id:account_id,
        });
        assert.equal(message.time,m.sent_at);
        const publish = () => dst.bridge.call('router.publish',{request_id:next(),message});
        const r = await publish();
        if (denied.includes(recipient)) {
          assert.equal(r.code,'recipient_not_authorized');
          const after = await dst.snapshot();
          assert.deepEqual(after.version,before.version);
          assert.equal(after.snapshot.data.messages.length,0);
          continue;
        }
        assert.equal(r.status,'committed',JSON.stringify(r));
        assert.equal(r.run_id,run);
        assert.equal(r.target.account_id,account_id);
        assert.equal(r.cloud_event.id,message.id);
        assert.equal(r.cloud_event.source,message.source);
        assert.equal(r.applied_at,m.sent_at);
        assert.ok(Date.parse(r.committed_at));
        const after = await dst.snapshot();
        const duplicate = await publish();
        assert.ok(duplicate.duplicate);
        assert.equal(duplicate.event_id,r.event_id);
        assert.deepEqual((await dst.snapshot()).version,after.version);
        const {item} = await dst.reader.call('messages.get',{id:r.event_id});
        assert.deepEqual(item.delivery_source,message.data.source_object);
        assert.equal(item.delivery_source.object_id,m.id);
        assert.equal(item.delivery_source.account_id,data.account_id);
        assert.equal(item.id,r.event_id);
        assert.equal(item.account_id,account_id);
        assert.equal(item.author_person_id,m.author_person_id);
        assert.equal(item.conversation_id,thread);
        assert.equal(item.sent_at,m.sent_at);
        assert.equal(item.received_at,r.applied_at);
        assert.equal(item.text,m.text);
        receipts.push({
          source_id:m.id, sender, recipient, thread, text:item.text, account_id,
          event_id:item.id, sent_at:item.sent_at, received_at:item.received_at,
          committed_at:r.committed_at, cloud_event:message.id,
        });
      }
    }
    return receipts;
  } finally {
    await Promise.all(active.map(c=>c.close()));
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
module.exports = {deliver};
