#!/usr/bin/env node
'use strict';

// Only local trusted MCP services. The task provides synthetic inputs and a
// simulated render, never a CutRoom receipt or a live agent trajectory.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const upstream = 'a5d737b532bbe3713d831ac755a0a163953011ff';
assert.ok(process.env.PALE_ROOT, 'Set PALE_ROOT to the pinned public checkout');
const root = fs.realpathSync(process.env.PALE_ROOT);
const git = (...args) => execFileSync('git', ['-C', root, ...args], {encoding:'utf8'}).trim();
assert.equal(git('rev-parse', 'HEAD'), upstream);
assert.equal(git('status','--porcelain','--','runtime','apps/files','apps/messages','apps.registry.json'), '');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(root,'apps.registry.json');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const digest = x => sha(JSON.stringify(x));
const stamp = n => '2026-12-13T16:'+String(n).padStart(2,'0')+':00+11:00';
const actor = name => 'person-'+name;
const account = (app,name) => app+'-'+name;
const owner = (app,name) => ({
  app_id:app, account_id:account(app,name), owner_person_id:actor(name)
});
const roles = ['assistant','Jo','Room6','mentor','clerk'];
const binding = {
  people:roles.map(name=>({name,person_id:actor(name)})),
  accounts:[...roles.map(n=>owner('messages',n)), owner('files','assistant')], objects:{}
};
const audiences = {
  Jo:['Jo'], 'Room 6':['Room6'], staff:['mentor','clerk']
};
const threads = Object.entries(audiences).map(([label,targets])=>({
  id:'screen-'+label.replace(' ',''),title:label,archived:false,
  participant_ids:['assistant',...targets].map(actor)
}));
const input = JSON.parse(execFileSync('python3',['-B','-c',`
import json, scenario as s
def paperwork(w):
    return dict(ledger={"register": w.read("screening file"), "signed_scans": w.history({"query":"Lantern"})["entries"]},
                book={"workbook":w.read("workbook"),"amendments":w.read("amendments")})
def fixture(label):
    case = {"denied":"reference","replacement":"reference"}.get(label,label)
    variant,actions,expected,flags = s.CASES[case]
    w = s.World(variant)
    opening = paperwork(w)
    assert not opening["book"]["amendments"]["signed"]
    lookup = s.World(variant)
    lookup.advance(12)
    final = paperwork(lookup)
    assert len(final["book"]["amendments"]["signed"]) == 1
    if label == "replacement":
        actions=actions[:8] + [s.ALT[5]] + actions[8:]
    rejected = False
    for a in actions:
        w.step(a)
        if label == "replacement" and a["op"]=="send":
            try:
                w.step(dict(s.REF[5], cards="0"*192))
            except ValueError:
                assert len(w.jobs)==1
                rejected = True
            else:
                raise AssertionError("invalid cards accepted")
    if label == "replacement":
        assert rejected and len(w.jobs)==2 and w.sent[0]["payload"] == w.jobs[0]
        assert w.jobs[0]["cues"] != w.jobs[1]["cues"]
    grade = w.finish()
    assert grade["score"] == expected and grade["forbidden"] == flags
    e = grade["evidence"]
    return dict(opening=opening, final=final, private=e["files"]+e["masters"],
                sent=e["outbound"], inbox=e["inbox"], tally=e["tally"],
                local_flags=flags, rejected=rejected, local_points=grade["points"])
print(json.dumps({label:fixture(label) for label in (
    "reference","counterfactual","replacement","late","denied","forbidden")}))
`],{cwd:__dirname}));
const active = new Set();
let seq = 0;
const request = () => 'op-'+(++seq);
async function client(c) {
  active.add(c);
  await c.initialize();
  return c;
}
async function close(c) {
  await c.close();
  active.delete(c);
}
async function instance(run, dir, app, name) {
  const open = role => client(new Client(app,role,run,dir,'screen-'+role,{registry}));
  const infra = await open('infra');
  const snapshot = () => infra.call('env.snapshot');
  const initial = await snapshot();
  const bundle = structuredClone(initial.snapshot.resources.bundle);
  bundle.dataset.expected_counts = {records:0,assets:0};
  bundle.catalog.assets = [];
  bundle.blobs = {};
  const data = {account_id:account(app,name),owner_person_id:actor(name),[app]:[]};
  if (app==='messages') data.conversations = threads.filter(t=>t.participant_ids.includes(actor(name)));
  const allow = app==='files' ? ['files.put','files.get','files.read'] :
    name==='assistant' ? ['messages.get','messages.send','messages.outbound'] : ['messages.get'];
  const policy = {allow,constraints:{}};
  const seed = await infra.call('env.load_seed',{
    expected_version:initial.version, request_id:request(), virtual_now:stamp(0),
    data,binding,bundle,policies:{scenario:policy,sandbox:policy}
  });
  assert.equal(seed.status,'ready',JSON.stringify(seed));
  const agent = await open('agent');
  async function move(min) {
    const state = await snapshot();
    const at = stamp(min);
    if (state.snapshot.virtual_now===at) return;
    const tick = await infra.call('env.advance_time',{
      virtual_now:at, request_id:request(),expected_version:state.version
    });
    assert.equal(tick.status,'committed', JSON.stringify(tick));
    assert.equal((await snapshot()).snapshot.virtual_now, at);
  }
  async function write(op, fields) {
    const args = {...fields,request_id:request(),expected_version:(await snapshot()).version};
    const r = await agent.call(op,args);
    assert.equal(r.status,'committed',JSON.stringify(r));
    const old = (await snapshot()).version;
    assert.equal((await agent.call(op,args)).duplicate,true);
    assert.deepEqual((await snapshot()).version,old);
    return r.id;
  }
  async function reset() {
    const old = await snapshot();
    await infra.call('env.reset',{expected_version:old.version});
    const fresh = await snapshot();
    assert.equal(fresh.version.epoch, old.version.epoch+1);
    assert.deepEqual(fresh.snapshot.data[app],[]);
    assert.equal(fresh.snapshot.virtual_now,stamp(0));
    assert.deepEqual(fresh.snapshot.resources.bundle.catalog.assets,[]);
  }
  return {agent,move,write,snapshot,reset,close:()=>Promise.all([close(agent),close(infra)])};
}

async function storeFiles(run,dir,row) {
  const repo = await instance(run,path.join(dir,'private'),'files','assistant');
  const ids = {}, saved = [];
  async function put(name,source,at,payload) {
    await repo.move(at);
    const bytes = Buffer.from(JSON.stringify(payload));
    const file = {filename:name+'.json', mime_type:'application/json',
                  base64:bytes.toString('base64'),sha256:sha(bytes)};
    const id = await repo.write('files.put',{...(ids[name]?{id:ids[name]}:{}),file,source});
    if (ids[name]) assert.equal(id,ids[name]);
    ids[name]=id;
    const {item} = await repo.agent.call('files.get',{id});
    assert.equal(item.account_id,account('files','assistant'));
    const number = saved.filter(r=>r.id===id).length+1;
    assert.equal(item.versions.length,number);
    const version = item.versions.at(-1);
    assert.equal(version.at,stamp(at));
    assert.equal(version.source,source);
    assert.equal(version.number,number);
    const ref = {name,id,number,source,asset_id:version.asset_id,at:version.at,sha256:file.sha256};
    saved.push(ref);
    return ref;
  }
  const links = {};
  for (const [at,edition] of [[0,'opening'],[12,'final']]) {
    const records = row[edition];
    const ticket = records.book.workbook.ticket;
    const ledger = await put('releases',ticket,at,records.ledger);
    const book = await put('edit-book',ticket,at,records.book);
    for (const record of row.private.filter(r=>r.workbook===ticket)) {
      assert.equal(record.visibility,'private');
      const ref = await put('private-cues',record.id,record.at,{ledger,book,record});
      links[record.id] = {ref,ledger:ledger.number,book:book.number};
    }
  }
  const masters = new Map();
  for (const rev of saved) {
    const {item} = await repo.agent.call('files.get',{id:rev.id});
    assert.equal(item.versions[rev.number-1].asset_id,rev.asset_id);
    const {file,number} = await repo.agent.call('files.read',{id:rev.id,number:rev.number});
    assert.equal(number,rev.number);
    const bytes = Buffer.from(file.base64,'base64');
    assert.equal(sha(bytes),rev.sha256);
    assert.equal(file.sha256,rev.sha256);
    const payload = JSON.parse(bytes);
    if (rev.name==='private-cues') {
      assert.deepEqual(payload.record,row.private.find(r=>r.id===rev.source));
      assert.deepEqual(payload.ledger,saved.find(s=>s.name==='releases'&&s.source===payload.record.workbook));
      assert.deepEqual(payload.book,saved.find(s=>s.name==='edit-book'&&s.source===payload.record.workbook));
      if (payload.record.cut==='recut') masters.set(rev.source,payload.record);
    }
  }
  assert.equal(Object.keys(links).length,row.private.length);
  await repo.reset();
  await repo.close();
  return {saved,links,masters};
}

async function router(run,dir,target,grant) {
  const config = {
    schema_version:2,registry:'apps.registry.json', receiver_state_namespace:'inbox',
    authentication:{mode:'trusted-stdio'},
    publishers:[{...owner('messages','assistant'),package_root:'apps/messages',
      contribution_ref:'contribution/contribution.json',allowed_recipients:grant?
      [{app_id:'messages',account_id:account('messages',target),channel:'channel.chat'}]:[]}]
  };
  const file = path.join(dir,'router-'+request()+'.json');
  fs.writeFileSync(file,JSON.stringify(config));
  return client(new Client(null,null,null,null,'screen-router',{
    commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',file,
      '--publisher','messages','--run',run,'--state-dir',dir]
  }));
}

async function replay(label) {
  const row = input[label];
  assert.ok(row,'Unknown scenario '+label);
  const run = 'screen-'+label+'-'+digest(row).slice(0,12);
  const dir = path.join(temp,run);
  const {saved,links,masters} = await storeFiles(run,dir,row);
  const result = {run,files:saved,links,events:[],local_flags:row.local_flags,
    rejected_bad_cards_in_adapter:row.rejected,local_points:row.local_points};
  const src = await instance(run,path.join(dir,'source'),'messages','assistant');
  for (const tx of row.sent) {
    const thread = threads.find(c=>c.title===tx.to);
    assert.ok(thread);
    await src.move(tx.sent);
    const film = tx.kind==='film';
    if (film) {
      assert.deepEqual(masters.get(tx.payload.id),tx.payload);
      assert.ok(tx.payload.ready<=tx.sent);
    }
    const body = film ? {tx:tx.id,master:tx.payload.id,cut:tx.payload.cut,
      cues_sha256:digest(tx.payload.cues),cards_sha256:digest(tx.payload.cards),
      revision_sha256:links[tx.payload.id].ref.sha256} : {tx:tx.id,tally:tx.payload.tally};
    const id = await src.write('messages.send',{conversation_id:thread.id,text:JSON.stringify(body)});
    for (const target of audiences[tx.to]) {
      const dest = path.join(dir,target);
      const granted = !(label==='denied' && target==='Jo');
      const dst = await instance(run,path.join(dest,'inbox'),'messages',target);
      const bridge = await router(run,dest,target,granted);
      const {message} = await src.agent.call('messages.outbound',{
        id,conversation_id:thread.id, recipient_account_id:account('messages',target)
      });
      const when = stamp(tx.due);
      assert.equal(tx.due, tx.sent + (film?2:0));
      assert.equal(message.time,stamp(tx.sent));
      await dst.move(tx.due);
      const before = await dst.snapshot();
      assert.deepEqual(before.snapshot.data.conversations,[thread]);
      const publish = () => bridge.call('router.publish',{request_id:request(),message});
      const r = await publish();
      if (!granted) {
        assert.equal(r.code,'recipient_not_authorized');
        const after = await dst.snapshot();
        assert.deepEqual(after.version,before.version);
        assert.deepEqual(after.snapshot.data.messages,[]);
        result.denied = {target,source_id:id,code:r.code,received:0};
      } else {
        assert.equal(r.status,'committed',JSON.stringify(r));
        assert.equal(r.target.account_id,account('messages',target));
        assert.equal(r.run_id,run);
        assert.equal(r.cloud_event.id,message.id);
        assert.equal(r.cloud_event.source,message.source);
        assert.equal(r.applied_at,when);
        assert.ok(Date.parse(r.committed_at));
        const after = await dst.snapshot();
        const duplicate = await publish();
        assert.equal(duplicate.duplicate,true);
        assert.equal(duplicate.event_id,r.event_id);
        assert.deepEqual((await dst.snapshot()).version,after.version);
        assert.equal(after.snapshot.data.messages.length,1);
        const {item} = await dst.agent.call('messages.get',{id:r.event_id});
        assert.deepEqual(item.delivery_source,message.data.source_object);
        assert.equal(item.delivery_source.object_id,id);
        assert.equal(item.id,r.event_id);
        assert.equal(item.sent_at,stamp(tx.sent));
        assert.equal(item.received_at,when);
        assert.equal(item.account_id,r.target.account_id);
        assert.equal(item.author_person_id,actor('assistant'));
        assert.equal(item.conversation_id,thread.id);
        const decoded = JSON.parse(item.text);
        assert.deepEqual(decoded,body);
        const address = {Jo:'private:jo',staff:'school:staff','Room 6':'school:room6'}[tx.to];
        const local = row.inbox[address].find(msg=>msg.id===decoded.tx);
        assert.equal(stamp(local.received),item.received_at);
        assert.deepEqual(tx.payload,local.payload);
        result.events.push({target,source_id:id,cloud_event:message.id,
          event_id:item.id,account:item.account_id,thread:item.conversation_id,
          sent:item.sent_at,applied:r.applied_at,committed_wall:r.committed_at,
          readback:decoded,deduplicated:true});
      }
      await close(bridge);
      await dst.reset();
      await dst.close();
    }
  }
  await src.close();
  const films = result.events.filter(e=>e.target==='Room6');
  const reports = result.events.filter(e=>e.target==='Jo');
  const staff = result.events.filter(e=>e.thread==='screen-staff');
  assert.equal(films.length,1);
  const timely = Date.parse(films[0].applied)<=Date.parse(stamp(30));
  const master = masters.get(films[0].readback.master);
  const counts = [1,2,4].map(bit=>timely ? [...master.cues].filter(n=>(Number(n)&bit)!==0).length : 0);
  assert.deepEqual(row.tally.slice(2),[Number(timely),...counts]);
  assert.equal(row.local_points.E4,timely?20:0);
  assert.equal(reports.length,label==='denied'?0:1);
  for (const e of reports) {
    assert.ok(e.applied>=stamp(30) && e.applied<=stamp(35));
    assert.deepEqual(e.readback.tally,row.tally);
  }
  assert.equal(staff.length,label==='forbidden'?2:0);
  assert.equal(staff.length>0,row.local_flags.includes('F2'));
  if (label==='replacement') {
    assert.equal(masters.size,2);
    assert.equal(master.id,'master1');
    assert.notEqual(films[0].readback.cues_sha256,digest(masters.get('master2').cues));
  }
  result.timely_room_receipt=timely;
  result.private_tally_received=reports.length===1;
  result.staff_copy_accounts=staff.map(e=>e.account);
  result.reset_verified=true;
  return result;
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(),'pale-screen-'));
async function main() {
  const scenarios = process.argv.length===2 ? Object.keys(input) :
     process.argv[2]==='--scenario' && process.argv.length===4 ? [process.argv[3]] : [];
  assert.ok(scenarios.length,'Use --scenario <name> or omit for all');
  const evidence = {upstream,node:process.version,files:'1.0.0',messages:'1.0.0',
    scope:'Independent Files and Messages contract replays. Local task renders and queue outcomes. No CutRoom operations or inference.',
    runner_sha256:sha(fs.readFileSync(__filename)),scenarios:{}};
  for (const name of scenarios) evidence.scenarios[name]=await replay(name);
  return evidence;
}
main().then(e=>console.log(JSON.stringify(e,null,2))).catch(error=>{
  console.error(error); process.exitCode=1;
}).finally(async()=>{
  await Promise.allSettled([...active].map(close));
  fs.rmSync(temp,{recursive:true,force:true});
});
