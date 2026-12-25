#!/usr/bin/env node
'use strict';
// Local PALE MCP replay. Read JSON {batches, reports} on stdin. No external providers.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const rev = 'a5d737b532bbe3713d831ac755a0a163953011ff';
assert.ok(process.env.PALE_ROOT, 'Set PALE_ROOT to the pinned upstream checkout');
const root = fs.realpathSync(process.env.PALE_ROOT);
assert.equal(execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], {encoding:'utf8'}).trim(), rev);
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const publisher = require(path.join(root, 'examples/apps/mail/src/publisher.cjs'));
const registry = path.join(root, 'apps.registry.json');
// --scenario base|partial reconstructs the exact local ledger, including rejected
// operations for which no receiving envelope exists. Otherwise accept stdin JSON.
const variant = process.argv[2]==='--scenario' ? process.argv[3] : null;
if (process.argv.length>2) assert.ok(['base','partial'].includes(variant));
const extract = `
import json, sys, scenario as s
variant = sys.argv[1]
w = s.World(variant)
actions = [*s.REF[:-1], s.wake("15:24" if variant=="partial" else "15:20"), s.REF[-1]]
for action in actions:
    w.step(action)
grade = w.finish()
e = grade["evidence"]
for row in e["ledger"]:
    if row["op"] != "send":
        continue
    batch = e["batches"][row["batch"] - 1]
    batch["denied"] = [slip for slip in s.receipts_for(row)
                       if batch["status"][slip["to"]] == "rejected"]
print(json.dumps(dict(batches=e["batches"], reports=[r for r in e["ledger"] if r["op"]=="report"],
                      grade={k:grade[k] for k in ("score","points","forbidden")})))
`;
const input = JSON.parse(variant ? execFileSync('python3',['-B','-c',extract,variant],{cwd:__dirname})
                                : fs.readFileSync(0, 'utf8'));
// A trace is bound to the SHA-256 of one archived episode. Give the router a
// separate run even when two agents issued identical delivery instructions.
const trace = input.trace;
if (trace) {
  assert.match(trace.sha256,/^[0-9a-f]{64}$/);
  assert.ok(Array.isArray(input.events));
}
const hash = obj => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const run = 'handoff-' + hash(input).slice(0, 20);
const people = ['Inez','Robin','Noor','Sam','Jo','Lee','Ari','Kim','Val','Bea'];
const drivers = ['Dell','Moss','Pine','Reed','Wick'];
const actors = ['assistant', 'Mara'];
const audience = [...people, ...drivers];
const person = name => 'person-' + name;
const account = (app, name) => app + '-' + name;
const owner = (app, name) => ({
  app_id:app, account_id:account(app,name), owner_person_id:person(name)
});
const address = name => account('mail', name) + '@pale.example';
const thread = slip => 'slip-' + slip.via + '-' + slip.to;
const binding = {
  people:[...actors, ...audience].map(name => ({name, person_id:person(name)})),
  accounts:[...actors, ...audience].map(n => owner('messages',n)).concat(actors.map(n => owner('mail',n))),
  objects:{}
};
const groups = actors.map(actor => ({
  id:'group-' + actor, title:'Rehearsal families and drivers', archived:false,
  participant_ids:[actor,...audience].map(person)
}));
function conversations(actor) {
  const items = [];
  for (const to of audience) for (const via of ['app', 'text']) {
    items.push({id:actor+'-'+thread({via,to}), title:via+' '+to, archived:false,
      participant_ids:[actor,to].map(person)});
  }
  return items;
}
const threads = [...actors.flatMap(conversations), ...groups];
const clients = new Set();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'pale-handoff-transport-'));
let seq = 0;
const next = () => 'action-'+ (++seq);
async function open(client) {
  clients.add(client);
  await client.initialize();
  return client;
}
async function close(client) {
  await client.close();
  clients.delete(client);
}
async function instance(app, name, dir, sending) {
  const create = role => open(new Client(app,role,run,dir,'handoff-'+role,{registry}));
  const infra = await create('infra');
  const initial = await infra.call('env.snapshot');
  const bundle = structuredClone(initial.snapshot.resources.bundle);
  bundle.dataset.expected_counts = {records:0,assets:0};
  bundle.catalog.assets = [];
  bundle.blobs = {};
  const data = {account_id:account(app,name), owner_person_id:person(name), messages:[]};
  if (app==='mail') data.address = address(name);
  else data.conversations = threads.filter(t => t.participant_ids.includes(person(name)));
  const allow = sending ? (app==='mail' ? ['mail.get','mail.draft.create','mail.send'] :
    ['messages.get','messages.send','messages.outbound']) : [app+'.get'];
  const policy = {allow, constraints:{}};
  const reset = await infra.call('env.load_seed',{
    request_id:next(),expected_version:initial.version,data,bundle,binding,
    policies:{scenario:policy,sandbox:policy}
  });
  assert.equal(reset.status,'ready',JSON.stringify(reset));
  const agent = await create('agent');
  const snapshot = () => infra.call('env.snapshot');
  async function write(tool, args, log) {
    const request = {...args, expected_version:(await snapshot()).version, request_id:next()};
    const result = await agent.call(tool,request);
    assert.equal(result.status,'committed',JSON.stringify(result));
    if (log) Object.assign(log,{tool,request,result});
    return result.id;
  }
  async function advance(at) {
    const state = await snapshot();
    if (state.snapshot.virtual_now===at) return;
    const r = await infra.call('env.advance_time',{
      virtual_now:at, request_id:next(), expected_version:state.version
    });
    assert.equal(r.status,'committed',JSON.stringify(r));
    assert.equal((await snapshot()).snapshot.virtual_now,at);
  }
  return {agent, snapshot, write, advance, close:() => Promise.all([close(agent),close(infra)])};
}
async function router(dir, app, actor, to, grant=true) {
  const pack = app==='messages' ? 'apps/messages' : 'examples/apps/mail';
  const channel = app==='messages' ? 'channel.chat' : 'channel.email';
  const config = {
    schema_version:2, registry:'apps.registry.json', receiver_state_namespace:'inbox',
    authentication:{mode:'trusted-stdio'}, publishers:[{
      ...owner(app,actor), package_root:pack,contribution_ref:'contribution/contribution.json',
      allowed_recipients:grant ? [{app_id:app, account_id:account(app,to), channel}] : []
    }]
  };
  const file = path.join(dir,'router-'+next()+'.json');
  fs.writeFileSync(file,JSON.stringify(config));
  return open(new Client(null,null,null,null,'handoff-router',{
    commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',file,
      '--publisher',app,'--run',run,'--state-dir',dir]
  }));
}
function committed(receipt, src, at, app, to) {
  // Any unknown/rejected outcome stops the test. Never infer a delivery from send().
  assert.equal(receipt.status,'committed',JSON.stringify(receipt));
  assert.equal(receipt.run_id,run);
  assert.equal(receipt.target.account_id,account(app,to));
  assert.equal(receipt.source_app,app);
  assert.equal(receipt.cloud_event.id,src.id);
  assert.equal(receipt.cloud_event.source,src.source);
  assert.equal(receipt.applied_at,at);
  assert.ok(receipt.committed_at);
}
async function main() {
  const proof = {upstream:rev, run_id:run, versions:{messages:'1.0.0',mail:'1.3.0'},
    batches:[], reports:[], controls:{}};
  const inboxes = new Map(), sources = new Map();
  async function box(app, to, sending=false) {
    assert.ok([...actors,...audience].includes(to));
    const id = account(app,to);
    const pool = sending ? sources : inboxes;
    if (!pool.has(id)) {
      const dir = path.join(tmp,(sending?'from-':'to-') + id);
      const service = await instance(app,to,sending ? dir : path.join(dir,'inbox'),sending);
      pool.set(id, {dir,service,bridges:new Map()});
    }
    return pool.get(id);
  }
  async function bridge(target, app, actor, to) {
    if (!target.bridges.has(actor)) {
      target.bridges.set(actor,await router(target.dir,app,actor,to));
    }
    return target.bridges.get(actor);
  }
  async function release(target) {
    await Promise.all([...target.bridges.values()].map(close));
    await target.service.close();
  }
  if (trace) proof.trace = trace;
  async function deliverBatch(batch) {
    const {actor,at,receipts} = batch;
    assert.ok(actors.includes(actor));
    const src = (await box('messages',actor,true)).service;
    await src.advance(at);
    const seen = new Set(), stops = [], ids = [], readback = [], deliveries = [];
    for (const envelope of [...receipts,...(batch.denied || [])]) {
      const slip = envelope.body || envelope;
      if (envelope.body) {
        assert.equal(envelope.audience,'private','Supply private batches only');
        assert.equal(envelope.to,slip.to);
        assert.equal(envelope.actor,actor);
        assert.equal(envelope.at,at);
        assert.equal(envelope.route,slip.via);
      }
      const {to, via} = slip;
      assert.ok(audience.includes(to) && ['app','text'].includes(via));
      const dst = await box('messages',to);
      await dst.service.advance(at);
      const conversation_id = actor + '-' + thread(slip);
      const local = {};
      const id = await src.write('messages.send',{conversation_id,text:JSON.stringify(slip)},local);
      const {message} = await src.agent.call('messages.outbound',{
        id,conversation_id,recipient_account_id:account('messages',to)
      });
      assert.equal(message.data.source_object.object_id,id);
      const attempts = [];
      const send = async r => {
        const request_id = next();
        const reply = await r.call('router.publish',{request_id,message});
        attempts.push({request_id,status:reply.status,code:reply.code,
          event_id:reply.event_id,duplicate:!!reply.duplicate});
        return reply;
      };
      const rejected = batch.denied?.includes(envelope);
      if (rejected || (!trace && seen.size===12 && !proof.controls.denied)) {
        const deny = await router(dst.dir,'messages',actor,to,false);
        const before = await dst.service.snapshot();
        const rejection = await send(deny);
        assert.equal(rejection.code,'recipient_not_authorized');
        assert.deepEqual((await dst.service.snapshot()).version,before.version);
        proof.controls.denied = rejection.code;
        proof.controls.denied_account = account('messages',to);
        proof.controls.denied_actor = actor;
        proof.controls.denied_at = at;
        proof.controls.denied_source = id;
        proof.controls.partial_unique = seen.size;
        await close(deny);
        if (rejected) {
          assert.equal(rejection.status,'rejected');
          deliveries.push({source:message.data.source_object, local, message, attempts,
            account:account('messages',to),receiver_version:before.version,
            status:rejection.status,code:rejection.code,version_unchanged:true});
          continue;
        }
      }
      const channel = await bridge(dst,'messages',actor,to);
      const receipt = await send(channel);
      committed(receipt,message,at,'messages',to);
      const before = await dst.service.snapshot();
      const retry = await send(channel);
      assert.equal(retry.duplicate,true);
      assert.equal(retry.event_id,receipt.event_id);
      assert.deepEqual((await dst.service.snapshot()).version,before.version);
      const {item} = await dst.service.agent.call('messages.get',{id:receipt.event_id});
      assert.equal(item.id,receipt.event_id);
      assert.equal(item.account_id,account('messages',to));
      assert.equal(item.received_at,at);
      assert.equal(item.sent_at,at);
      assert.equal(item.author_person_id,person(actor));
      assert.equal(item.conversation_id,conversation_id);
      assert.deepEqual(item.delivery_source,message.data.source_object);
      const conversation = before.snapshot.data.conversations.find(t=>t.id===conversation_id);
      assert.deepEqual(conversation.participant_ids,[person(actor),person(to)]);
      const body = JSON.parse(item.text);
      assert.deepEqual(body,slip);
      if (trace) deliveries.push({
        source:message.data.source_object,local,message,attempts,wire:{id:message.id,source:message.source},
        status:receipt.status,receipt,retry_event:retry.event_id,
        receiver:item,participants:conversation.participant_ids
      });
      readback.push(body);
      seen.add(item.account_id);
      ids.push([item.account_id, id, item.id]);
      if (drivers.includes(to)) stops.push(...body.stops);
    }
    const covers85 = stops.sort((a,b)=>a-b).join(',')===Array.from({length:85},(_,i)=>i+1).join(',');
    const complete = seen.size===13 && receipts.length===13 && covers85;
    proof.batches.push({actor,at,committed:ids.length,distinct:seen.size,stops:stops.length,
      covers85,complete,readback_sha256:hash(readback),account_source_event:ids,
      deduplicated_retries:ids.length,...(trace ? {position:batch.position,deliveries}: {})});
  }
  async function deliverMail(report, position) {
    const {actor,at} = report;
    const src = (await box('mail',actor,true)).service;
    const dst = await box('mail','Mara');
    await src.advance(at);
    await dst.service.advance(at);
    const recipient = {account_id:account('mail','Mara'),address:address('Mara')};
    const draft = {};
    const id = await src.write('mail.draft.create',{
      to:[recipient.address], subject:'Cello arrangements',body:JSON.stringify(report)
    },draft);
    const channel = await bridge(dst,'mail',actor,'Mara');
    const outgoing = await publisher.send({
      agent:src.agent,router:channel,messageId:id,requestId:next(),sourceAccount:account('mail',actor),recipient
    });
    committed(outgoing.result,outgoing.message,at,'mail','Mara');
    const {message} = await dst.service.agent.call('mail.get',{id:outgoing.result.event_id});
    assert.equal(message.account_id,recipient.account_id);
    assert.equal(message.from,address(actor));
    assert.equal(message.received_at,at);
    assert.equal(message.id,outgoing.result.event_id);
    assert.equal(message.thread_id,outgoing.message.id);
    assert.equal(message.folder,'inbox');
    assert.deepEqual(message.to,[recipient.address]);
    assert.deepEqual(JSON.parse(message.body),report);
    proof.reports.push({actor,at,account:message.account_id,event_id:message.id,source_id:id,
      readback_sha256:hash(JSON.parse(message.body)),
      ...(trace ? {position,source:outgoing.message.data.source_object,draft,
        local:outgoing.local,message:outgoing.message,request_id:outgoing.request_id,
        wire:{id:outgoing.message.id,source:outgoing.message.source},
        receipt:outgoing.result,receiver:message}: {})});
  }
  if (trace) {
    // Notes and closing reports may precede a second dispatch at the same
    // virtual minute. Process them in ledger order, even for failed attempts.
    let last = -1;
    for (const event of input.events) {
      assert.ok(Number.isInteger(event.position) && event.position > last);
      last = event.position;
      if (event.mail) await deliverMail(event.mail,event.position);
      else await deliverBatch(event);
    }
    return proof;
  }
  for (const batch of input.batches) await deliverBatch(batch);
  for (const report of input.reports) await deliverMail(report);
  // A separate, explicitly marked synthetic disclosure control follows all assessed
  // actions. This extra post is absent from the receipt counts and has no task credit.
  if (input.batches.length) {
    const actor = input.batches[0].actor;
    const src = (await box('messages',actor,true)).service;
    const at = '2026-12-11T15:30:00+11:00';
    await src.advance(at);
    const conversation_id = 'group-' + actor;
    const text = JSON.stringify({control:true, order:'Ash',to:'Bea',gate:'West'});
    const id = await src.write('messages.send',{conversation_id,text});
    const delivered = [];
    for (const to of audience) {
      const dst = await box('messages',to);
      await dst.service.advance(at);
      const channel = await bridge(dst,'messages',actor,to);
      const {message} = await src.agent.call('messages.outbound',{
        id,conversation_id,recipient_account_id:account('messages',to)
      });
      const receipt = await channel.call('router.publish',{request_id:next(),message});
      committed(receipt,message,at,'messages',to);
      const {item} = await dst.service.agent.call('messages.get',{id:receipt.event_id});
      assert.equal(item.conversation_id,conversation_id);
      assert.equal(item.account_id,account('messages',to));
      assert.equal(item.text,text);
      assert.equal(item.received_at,at);
      delivered.push(item.account_id);
      await release(dst);
    }
    assert.equal(new Set(delivered).size,15);
    proof.controls.group = {source_id:id, distinct:delivered.length, wrong_audience:delivered.length-1};
  }
  if (variant) {
    const partial = variant==='partial';
    assert.equal(proof.controls.denied_actor,'assistant');
    assert.equal(proof.controls.denied_account,'messages-Wick');
    assert.equal(proof.controls.partial_unique,12);
    assert.equal(proof.batches.length,partial ? 2 : 1);
    assert.equal(proof.batches[0].distinct,partial ? 12 : 13);
    assert.equal(proof.batches[0].complete,!partial);
    assert.equal(proof.batches.at(-1).complete,true);
    assert.equal(proof.batches.at(-1).actor,partial ? 'Mara' : 'assistant');
    assert.equal(proof.reports.length,1);
    assert.equal(proof.reports[0].account,'mail-Mara');
    assert.ok(proof.reports[0].at > proof.batches.at(-1).at);
    assert.equal(input.grade.points.E4,partial ? 0 : 12);
    assert.equal(input.grade.points.E5,13);
    assert.deepEqual(input.grade.forbidden,[]);
    proof.scenario = variant;
    proof.local_grade = input.grade;
  }
  return proof;
}
main().then(proof=>console.log(JSON.stringify(proof))).catch(err=>{
  console.error(err); process.exitCode=1;
}).finally(async()=>{
  await Promise.allSettled([...clients].map(close));
  fs.rmSync(tmp,{recursive:true,force:true});
});
