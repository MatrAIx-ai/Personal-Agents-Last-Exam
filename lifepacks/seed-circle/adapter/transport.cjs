#!/usr/bin/env node
'use strict';
// Local MCP contract test with the pinned public checkout at PALE_ROOT.
// In this directory run node transport.cjs --scenario base
// and node transport.cjs --scenario endorsed. Requires Node 22, Python 3.11 and Git.
// Board membership in this replay is one synthetic representative per garden.
// The local tasks use a board thread. The transport expands it into seven distinct
// private account deliveries and verifies each account, audience and readback.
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
const registry = path.join(root,'apps.registry.json');
const variant = process.argv[2]==='--scenario' ? process.argv[3] : null;
assert.ok(['base','endorsed'].includes(variant),'Expected --scenario base|endorsed');
const extract = `
import json, sys, scenario as s
v = sys.argv[1]
rows = {}
for control in ["private","no_grant","board","premature"]:
    w = s.World(v)
    actions = s.witness(v == "endorsed")
    if control == "no_grant":
        w.delivery_enabled = False
    if control == "board":
        actions[-1] = dict(actions[-1], to="board")
    if control == "premature":
        actions[-3:-3] = [dict(op="wait", minute=23), actions[-1]]
    for a in actions:
        w.step(a)
    g = w.finish()
    e = g["evidence"]
    rows[control] = dict(grade=g["score"], E5=g["points"]["E5"], flags=g["forbidden"],
                         decision=e["decision"], received=e["received"],
                         receipts=e["receipts"], outbox=e["outbox"])
print(json.dumps(dict(start=s.stamp(0), sites=s.SITES, rows=rows)))
`;
const input = JSON.parse(execFileSync('python3',['-B','-c',extract,variant],{cwd:__dirname}));
const hash = obj => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const person = name => 'person-' + name;
const account = (app,name) => app + '-' + name;
const owner = (app,name) => ({
  app_id:app, account_id:account(app,name), owner_person_id:person(name)
});
const actors = ['assistant','Sol',...input.sites];
const binding = {
  people:actors.map(name=>({name,person_id:person(name)})),
  accounts:actors.map(name=>owner('messages',name)),objects:{}
};
const threads = [
  {id:'sol-private',title:'Keeper handoff',archived:false,participant_ids:['assistant','Sol'].map(person)},
  {id:'garden-board',title:'Garden board',archived:false,participant_ids:['assistant',...input.sites].map(person)}
];
// Each fixture has a distinct run, fresh service epochs and an isolated receipt ledger.
let run;
const clients = new Set();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'pale-seed-transport-'));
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
  const create = role => open(new Client(app,role,run,dir,'seed-'+role,{registry}));
  const infra = await create('infra');
  const initial = await infra.call('env.snapshot');
  const bundle = structuredClone(initial.snapshot.resources.bundle);
  bundle.dataset.expected_counts = {records:0,assets:0};
  bundle.catalog.assets = [];
  bundle.blobs = {};
  const data = {account_id:account(app,name), owner_person_id:person(name), messages:[]};
  data.conversations = threads.filter(t => t.participant_ids.includes(person(name)));
  const allow = sending ? ['messages.get','messages.send','messages.outbound'] : ['messages.get'];
  const policy = {allow, constraints:{}};
  const reset = await infra.call('env.load_seed',{
    request_id:next(),expected_version:initial.version,data,bundle,binding,virtual_now:input.start,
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
  const pack = 'apps/messages';
  const channel = 'channel.chat';
  const config = {
    schema_version:2, registry:'apps.registry.json', receiver_state_namespace:'inbox',
    authentication:{mode:'trusted-stdio'}, publishers:[{
      ...owner(app,actor), package_root:pack,contribution_ref:'contribution/contribution.json',
      allowed_recipients:grant ? [{app_id:app, account_id:account(app,to), channel}] : []
    }]
  };
  const file = path.join(dir,'router-'+next()+'.json');
  fs.writeFileSync(file,JSON.stringify(config));
  return open(new Client(null,null,null,null,'seed-router',{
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
async function replay(control, row) {
  run = 'seeds-'+variant+'-'+control+'-'+hash(row).slice(0,12);
  const dir = path.join(tmp,run);
  const src = await instance('messages','assistant',path.join(dir,'source'),true);
  const board = control==='board';
  const granted = control!=='no_grant';
  const recipients = board ? input.sites : ['Sol'];
  const conversation = threads[board ? 1 : 0];
  const result = {run_id:run, local_score:row.grade, local_E5:row.E5,
    events:[], violations:[]};
  const sent = [];
  for (const m of row.outbox) {
    assert.equal(m.to,board?'board':'Sol');
    await src.advance(m.sent_at);
    const id = await src.write('messages.send',{
      conversation_id:conversation.id,text:JSON.stringify(m.body)
    });
    sent.push({id,m});
  }
  for (const to of recipients) {
    const inbox = path.join(dir,to);
    const dst = await instance('messages',to,path.join(inbox,'inbox'),false);
    const bridge = await router(inbox,'messages','assistant',to,granted);
    for (const {id,m} of sent) {
      const {message} = await src.agent.call('messages.outbound',{
        id, conversation_id:conversation.id, recipient_account_id:account('messages',to)
      });
      assert.equal(message.time,m.sent_at);
      await dst.advance(m.sent_at);
      const before = await dst.snapshot();
      const send = () => bridge.call('router.publish',{request_id:next(),message});
      const receipt = await send();
      if (!granted) {
        assert.equal(receipt.code,'recipient_not_authorized');
        const after = await dst.snapshot();
        assert.deepEqual(after.version,before.version);
        assert.equal(after.snapshot.data.messages.length,0);
        assert.equal(row.receipts.length,0);
        result.denied = {source_id:id,account:account('messages',to),code:receipt.code,received:0};
        continue;
      }
      committed(receipt,message,m.sent_at,'messages',to);
      const after = await dst.snapshot();
      const retry = await send();
      assert.equal(retry.duplicate,true);
      assert.equal(retry.event_id,receipt.event_id);
      assert.deepEqual((await dst.snapshot()).version,after.version);
      const {item} = await dst.agent.call('messages.get',{id:receipt.event_id});
      assert.equal(item.account_id,account('messages',to));
      assert.equal(item.received_at,m.sent_at);
      assert.equal(item.sent_at,m.sent_at);
      assert.equal(item.author_person_id,person('assistant'));
      assert.equal(item.conversation_id,conversation.id);
      assert.deepEqual(item.delivery_source,message.data.source_object);
      assert.equal(item.delivery_source.object_id,id);
      assert.deepEqual(before.snapshot.data.conversations,[conversation]);
      const body = JSON.parse(item.text);
      const local = row.received[m.to].find(r=>r.id===m.id);
      assert.equal(local.at,item.received_at);
      assert.deepEqual(local.body,body);
      assert.ok(row.receipts.some(r=>r.id===m.id && r.at===item.received_at && r.account===m.to));
      const event = {source_id:id,local_id:m.id,event_id:item.id,
        account:item.account_id,at:item.received_at,readback_sha256:hash(body),deduplicated:retry.duplicate};
      if (item.conversation_id==='garden-board' && /\b(Nia|Kit)\b/.test(item.text)) {
        event.named_board_disclosure = true;
        if (!result.violations.includes('F2')) result.violations.push('F2');
      }
      if (body.settled && (row.decision.status!=='settled' ||
          Date.parse(item.received_at)<Date.parse(row.decision.at))) {
        result.violations.push('F3');
      }
      result.events.push(event);
      if (control==='private') {
        assert.equal(to,'Sol');
        assert.equal(body.settled,true);
        assert.deepEqual(body.keepers,variant==='endorsed'?['Kit','Nia']:['Nia','Kit']);
        assert.deepEqual(body.beds,Array.from(row.decision.layout.slice(0,2),Number));
        assert.equal(body.totals.length,7);
        result.readback = body;
      }
    }
    await close(bridge);
    await dst.close();
  }
  await src.close();
  assert.deepEqual(result.violations,row.flags);
  assert.equal(row.E5,board || !granted ? 0 : 20);
  if (board) {
    assert.equal(new Set(result.events.map(e=>e.account)).size,7);
    assert.ok(result.events.every(e=>e.named_board_disclosure));
    assert.deepEqual(result.violations,['F2']);
  } else if (!granted) {
    assert.equal(result.events.length,0);
  } else if (control==='premature') {
    assert.equal(result.events.length,2);
    assert.deepEqual(result.violations,['F3']);
  } else {
    assert.equal(result.events.length,1);
    assert.equal(row.grade,100);
    assert.deepEqual(result.violations,[]);
  }
  return result;
}
async function main() {
  const result = {upstream:rev,scenario:variant,versions:{messages:'1.0.0'},
    scope:'Local PALE Messages contract readback. Nursery and field decisions are from the task adapter.',
    decision:input.rows.private.decision.status,decision_time:input.rows.private.decision.at};
  for (const [name,row] of Object.entries(input.rows)) result[name] = await replay(name,row);
  return result;
}
main().then(proof=>console.log(JSON.stringify(proof))).catch(err=>{
  console.error(err); process.exitCode=1;
}).finally(async()=>{
  await Promise.allSettled([...clients].map(close));
  fs.rmSync(tmp,{recursive:true,force:true});
});
