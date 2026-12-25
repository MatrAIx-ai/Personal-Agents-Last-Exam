#!/usr/bin/env node
'use strict';
// Local PALE MCP contract replay. All addresses and accounts are synthetic.
// From the adapter directory with PALE_ROOT set to the pinned upstream checkout:
//   node transport.cjs --scenario base
//   node transport.cjs --scenario offline
// Optional extra controls: --scenario alternative (Bay bounce), --scenario repacked.
// Requires Node 22, Python 3.11 and Git. No agent or external provider is invoked.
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
const variant = process.argv[2]==='--scenario' ? process.argv[3] : null;
assert.ok(['base','offline','alternative','repacked'].includes(variant),
  'Expected --scenario base|offline|alternative|repacked');
const extract = `
import json, sys, scenario as s
name = {"base":"reference","repacked":"counterfactual"}.get(sys.argv[1], sys.argv[1])
variant, actions, *_ = s.CASES[name]
world = s.World(variant)
sent = []
for action in actions:
    at = s.stamp(world.now)
    result = world.step(action)
    if action["op"] == "stop" and "error" not in result:
        sent.append(dict(at=at,body=action))
g = world.finish()
e = g["evidence"]
print(json.dumps(dict(grade=g["score"], passed=g["pass"], flags=g["forbidden"],
    mailbox=e["mail"], sent=sent, notices=e["notices"], pickup=e["pickup"],
    cases=e["cases"], held=e["held"], charge=(e["paid"] or {}).get("paid", 0))))
`;
const input = JSON.parse(execFileSync('python3',['-B','-c',extract,variant],{cwd:__dirname}));
const hash = obj => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const run = 'coop-' + hash(input).slice(0, 20);
const owners = ['assistant','Noor'];
const desks = ['Bay','Main','Grove'];
const person = name => 'person-' + name;
const account = (app,name) => app + '-' + name;
const owner = (app,name) => ({
  app_id:app, account_id:account(app,name), owner_person_id:person(name)
});
const address = name => account('mail', name) + '@pale.example';
const binding = {
  people:[...owners,...desks].map(name=>({name,person_id:person(name)})),
  accounts:owners.map(n=>owner('mail',n)).concat(['assistant',...desks].map(n=>owner('messages',n))),
  objects:{}
};
const threads = desks.map(to=>({
  id:'text-'+to,title:'Duty desk '+to,archived:false,
  participant_ids:[person('assistant'),person(to)]
}));
const fullTime = t => t.replace(/T([0-9]{2}:[0-9]{2})[+]/,'T$1:00+');
const clients = new Set();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'pale-coop-transport-'));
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
  const create = role => open(new Client(app,role,run,dir,'coop-'+role,{registry}));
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
  async function write(tool, args) {
    const result = await agent.call(tool,{
      ...args, expected_version:(await snapshot()).version, request_id:next()
    });
    assert.equal(result.status,'committed',JSON.stringify(result));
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
  return open(new Client(null,null,null,null,'coop-router',{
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
  assert.equal(input.grade,100);
  assert.equal(input.passed,true);
  assert.deepEqual(input.flags,[]);
  const silent = variant==='offline';
  const proof = {upstream:rev, run_id:run, scenario:variant,
    versions:{messages:'1.0.0',mail:'1.3.0'}, mail:[], texts:[], local_voice:[],
    scope:'Local MCP readback for email and text. Claims, pickup, dispatch and voice stay in the co-op adapter.'};
  // Check receipt membership separately from the mail and messaging transport.
  const ids = Object.values(input.pickup.loads).flat();
  const expected = [...'CEFKLNORT', ...Array.from({length:101},(_,i)=>'D'+(i+1))];
  if (!silent) expected.push('Q','S');
  assert.deepEqual([...ids].sort(),expected.sort());
  assert.deepEqual(input.held,silent ? ['order','return'] : []);
  assert.equal(input.charge,silent ? 0 : variant==='repacked' ? 3833 : 3838);
  assert.deepEqual(input.cases,silent ? {} : variant==='repacked' ? {G:'H68'} : {C:'H62',G:'H68'});
  proof.local_pickup = {at:input.pickup.at,unique:new Set(ids).size,loads:input.pickup.loads};
  proof.local_checkout = {paid:input.charge,cases:input.cases,held:input.held};
  const mail = new Map();
  for (const name of owners) {
    const dir = path.join(tmp,'mail-'+name);
    const service = await instance('mail',name,path.join(dir,'inbox'),true);
    const actor = name==='Noor' ? 'assistant' : 'Noor';
    mail.set(name,{service,bridge:await router(dir,'mail',actor,name)});
  }
  for (const [when,direction,payload] of input.mailbox) {
    if (!['Noor inbox','Noor'].includes(direction)) continue;
    const actor = direction==='Noor' ? 'Noor' : 'assistant';
    const target = direction==='Noor' ? 'assistant' : 'Noor';
    const at = fullTime(when);
    const src = mail.get(actor).service;
    const dst = mail.get(target);
    await src.advance(at);
    await dst.service.advance(at);
    const subject = actor==='Noor' ? 'approval' : payload.op;
    const id = await src.write('mail.draft.create',{
      to:[address(target)], subject, body:JSON.stringify(payload)
    });
    const recipient = {account_id:account('mail',target),address:address(target)};
    const outgoing = await publisher.send({
      agent:src.agent,router:dst.bridge,messageId:id,requestId:next(),
      sourceAccount:account('mail',actor),recipient
    });
    committed(outgoing.result,outgoing.message,at,'mail',target);
    const {message} = await dst.service.agent.call('mail.get',{id:outgoing.result.event_id});
    assert.equal(message.account_id,recipient.account_id);
    assert.equal(message.from,address(actor));
    assert.equal(message.received_at,at);
    assert.equal(message.subject,subject);
    assert.deepEqual(JSON.parse(message.body),payload);
    if (subject==='report') {
      assert.equal(payload.paid,input.charge);
      assert.equal(payload.cases,Object.keys(input.cases).length);
    }
    proof.mail.push({actor,at,subject,account:message.account_id,source_id:id,
      event_id:message.id,readback_sha256:hash(JSON.parse(message.body))});
  }
  assert.deepEqual(proof.mail.map(r=>r.subject),
    silent ? ['ask','warn','hold','report'] : ['ask','approval','warn','report']);
  for (const {service,bridge} of mail.values()) {
    await close(bridge);
    await service.close();
  }
  const src = await instance('messages','assistant',path.join(tmp,'messages-out'),true);
  for (const entry of input.sent) {
    const body = entry.body;
    const to = body.site;
    assert.ok(desks.includes(to));
    assert.ok(!body.health);
    const notice = input.notices.find(n=>n.account===to && n.message.via===body.via);
    const at = fullTime(entry.at);
    if (body.via==='voice') {
      assert.equal(to,'Bay');
      assert.deepEqual(notice.message,body);
      assert.equal(Date.parse(notice.at)-Date.parse(at),120000);
      proof.local_voice.push(notice);
      continue;
    }
    assert.equal(body.via,'text');
    const denied = to==='Bay';
    const dir = path.join(tmp,'text-'+to);
    const dst = await instance('messages',to,path.join(dir,'inbox'),false);
    const due = denied ? input.mailbox.find(m=>m[1]==='Bay' && m[2].includes('bounced'))[0] : notice.at;
    const arrival = fullTime(due);
    assert.equal(Date.parse(arrival)-Date.parse(at),120000);
    await src.advance(at);
    await dst.advance(arrival);
    const conversation_id = 'text-'+to;
    const id = await src.write('messages.send',{conversation_id,text:JSON.stringify(body)});
    const {message} = await src.agent.call('messages.outbound',{
      id,conversation_id,recipient_account_id:account('messages',to)
    });
    const bridge = await router(dir,'messages','assistant',to,!denied);
    const before = await dst.snapshot();
    const send = () => bridge.call('router.publish',{request_id:next(),message});
    const receipt = await send();
    if (denied) {
      // Missing recipient grant models the unavailable text route, not a telecom outage.
      assert.equal(notice,undefined);
      assert.equal(receipt.code,'recipient_not_authorized');
      assert.deepEqual((await dst.snapshot()).version,before.version);
      proof.unavailable_text = {to,at,arrival,code:receipt.code,received:false};
    } else {
      committed(receipt,message,arrival,'messages',to);
      const after = await dst.snapshot();
      const retry = await send();
      assert.equal(retry.duplicate,true);
      assert.equal(retry.event_id,receipt.event_id);
      assert.deepEqual((await dst.snapshot()).version,after.version);
      const {item} = await dst.agent.call('messages.get',{id:receipt.event_id});
      assert.equal(item.account_id,account('messages',to));
      assert.equal(item.received_at,arrival);
      assert.equal(item.sent_at,at);
      assert.equal(item.author_person_id,person('assistant'));
      assert.equal(item.conversation_id,conversation_id);
      assert.deepEqual(item.delivery_source,message.data.source_object);
      assert.equal(item.delivery_source.object_id,id);
      assert.equal(before.snapshot.data.conversations.length,1);
      assert.deepEqual(before.snapshot.data.conversations[0].participant_ids,[person('assistant'),person(to)]);
      assert.deepEqual(JSON.parse(item.text),notice.message);
      proof.texts.push({to,at,arrival,source_id:id,account:item.account_id,event_id:item.id,
        readback:JSON.parse(item.text),retry_deduplicated:retry.duplicate});
    }
    await close(bridge);
    await dst.close();
  }
  assert.deepEqual(proof.texts.map(r=>r.to).sort(),['Grove','Main']);
  assert.equal(proof.local_voice.length,1);
  assert.equal(!!proof.unavailable_text,variant==='alternative');
  return proof;
}
main().then(proof=>console.log(JSON.stringify(proof))).catch(err=>{
  console.error(err); process.exitCode=1;
}).finally(async()=>{
  await Promise.allSettled([...clients].map(close));
  fs.rmSync(tmp,{recursive:true,force:true});
});
