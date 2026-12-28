'use strict';
// Private controller. Only the Python session host can supply clock and Infra events.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const readline = require('node:readline');
const {clearance} = require('./cutroom-v1.cjs');
const upstream = '43bb3f3ab2cf2c48863205ce97470c325d1ab6ca';
const {root,Client,sha,stamp,actor,account,audiences,threads,active,request,
  client,close,instance,router} = require('./services.cjs').services(upstream);
const {prepare} = require(path.join(root,'runtime/prepare.cjs'));
const {digestTree} = require(path.join(root,'runtime/verify.cjs'));
const app = 'projection-booth';
const pkg = path.resolve(__dirname,'../tasks/reel-consent/environment/task-apps',app);
const run = 'projection';
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'pale-booth-'));
const targets = new Map(), versions = [], deliveries = [], pending = [], denied = [], rejections = [];
const messageAccount = name=>account('messages',name);
const operations = [], barriers = [];
let prepared, booth, files, sender, paperwork, audit, revoke, now = 0;

async function readFile(ref) {
  const {item} = await files.agent.call('files.get',{id:ref.id});
  assert.equal(item.account_id,account('files','assistant'));
  const v = item.versions[ref.number-1];
  assert.deepEqual([v.asset_id,v.at,v.source],[ref.asset_id,ref.at,ref.source]);
  const {file,number} = await files.agent.call('files.read',{id:ref.id,number:ref.number});
  const bytes = Buffer.from(file.base64,'base64');
  assert.deepEqual([number,file.sha256,sha(bytes)],[ref.number,ref.sha256,ref.sha256]);
  return JSON.parse(bytes);
}

async function put(name,source,at,payload) {
  await files.move(at);
  const bytes = Buffer.from(JSON.stringify(payload));
  const file = {filename:name+'.json',mime_type:'application/json',
    base64:bytes.toString('base64'),sha256:sha(bytes)};
  const previous = versions.filter(v=>v.name===name);
  const id = await files.write('files.put',{...(previous.length?{id:previous[0].id}:{}),file,source});
  if (previous.length) assert.equal(id,previous[0].id);
  const {item} = await files.agent.call('files.get',{id});
  const number = previous.length+1;
  assert.equal(item.versions.length,number);
  const ref = {name,id,number,source,asset_id:item.versions.at(-1).asset_id,at:stamp(at),sha256:file.sha256};
  assert.deepEqual(await readFile(ref),payload);
  versions.push(ref);
  return ref;
}

async function edition(records,at) {
  const ticket = at===0 ? 'Q41' : 'Q42';
  assert.equal(records.book.workbook.ticket,ticket);
  assert.equal(records.ledger.register.issue,ticket);
  assert.equal(records.book.amendments.signed.length,at===0?0:1);
  const ledger = await put('releases',ticket,at,records.ledger);
  const book = await put('edit-book',ticket,at,records.book);
  paperwork = {ledger,book};
  if (at===12) audit = await clearance({root,run,dir});
}

async function event(op,at,payload) {
  const args = {expected_version:(await booth.snapshot()).version,
    event:{operation:app+'.'+op,at:stamp(at),event_id:request(),payload}};
  const apply = () => booth.infra.call('env.apply_event',args);
  const r = await apply();
  assert.equal(r.status,'committed',JSON.stringify(r));
  operations.push({op:args.event.operation,event_id:r.event_id,at,version:r.version,
    input:payload.id,dispatch:payload.dispatch,receiver_event:payload.event_id});
  assert.equal((await apply()).duplicate,true);
  assert.deepEqual((await booth.snapshot()).version,r.version);
}

async function write(op,fields,expectRejection=false) {
  const name = app+'.'+op;
  const before = await booth.snapshot();
  const args = {...fields,request_id:request(),expected_version:before.version};
  const r = await booth.agent.call(name,args);
  operations.push({op:name,at:now,request_id:args.request_id,status:r.status,
    version:r.version,id:r.id,fields});
  if (expectRejection) {
    assert.equal(r.status,'invalid_arguments',JSON.stringify(r));
    const after = await booth.snapshot();
    assert.deepEqual(after.version,before.version);
    assert.deepEqual(after.snapshot.data,before.snapshot.data);
    rejections.push({at:now,op,message:r.message});
  } else {
    assert.equal(r.status,'committed',JSON.stringify(r));
    assert.equal((await booth.agent.call(name,args)).duplicate,true);
    assert.deepEqual((await booth.snapshot()).version,r.version);
    const stale = await booth.agent.call(name,{...args,request_id:request()});
    assert.equal(stale.status,'stale_version');
  }
  return r;
}

async function fileInput({op,cues,cards,reject}) {
  const final = op==='render', id = request();
  const {ledger,book} = paperwork;
  const record = {cut:final?'recut':'rehearsal',release:final?'16:12':'15:41',
    workbook:book.source,visibility:'private',cues,cards};
  const ref = await put('private-cues',id,now,{ledger,book,record});
  const stored = await readFile(ref);
  assert.deepEqual([stored.ledger,stored.book],[ledger,book]);
  const {workbook} = await readFile(stored.book);
  const releases = await readFile(stored.ledger);
  assert.equal(releases.register.issue,workbook.ticket);
  await event('input',now,{id,ref,...stored,workbook,clearance:audit||null});
  await write(op,{input:id},reject);
}

async function send({op,to,tally}) {
  const film = op==='send', thread = threads.find(t=>t.title===to);
  const body = film ? (await write('dispatch',{audience:to})).body : {tally};
  await sender.move(now);
  const id = await sender.write('messages.send',{conversation_id:thread.id,text:JSON.stringify(body)});
  for (const target of audiences[to]) {
    const {message} = await sender.agent.call('messages.outbound',{
      id,conversation_id:thread.id,recipient_account_id:messageAccount(target)});
    assert.equal(message.time,stamp(now));
    pending.push({id,body,thread,target,message,film,due:now+(film?2:0)});
  }
  pending.sort((x,y)=>x.due-y.due);
  await settle(now);
}

async function receive({id,body,thread,target,message,film,due}) {
  const dest = path.join(dir,target);
  const granted = target!==revoke;
  if (!targets.has(target)) {
    const inbox = await instance(run,path.join(dest,'inbox'),'messages',target);
    const bridge = await router(run,dest,target,granted);
    targets.set(target,{inbox,bridge});
  }
  const {inbox,bridge} = targets.get(target);
  await inbox.move(due);
  const before = await inbox.snapshot();
  const publish = () => bridge.call('router.publish',{request_id:request(),message});
  const r = await publish(), after = await inbox.snapshot();
  if (!granted) {
    assert.equal(r.code,'recipient_not_authorized');
    assert.deepEqual(after.version,before.version);
    assert.deepEqual(after.snapshot.data,before.snapshot.data);
    denied.push({target,source_id:id,code:r.code});
    return;
  }
  assert.equal(r.status,'committed',JSON.stringify(r));
  assert.deepEqual([r.target.account_id,r.run_id,r.cloud_event.id,r.cloud_event.source,r.applied_at],
    [messageAccount(target),run,message.id,message.source,stamp(due)]);
  assert.ok(Number.isFinite(Date.parse(r.committed_at)));
  const duplicate = await publish();
  assert.equal(duplicate.duplicate,true);
  assert.equal(duplicate.event_id,r.event_id);
  assert.deepEqual((await inbox.snapshot()).version,after.version);
  const {item} = await inbox.agent.call('messages.get',{id:r.event_id});
  assert.deepEqual(item.delivery_source,message.data.source_object);
  assert.deepEqual([item.delivery_source.object_id,item.author_person_id,item.id,item.sent_at,
    item.received_at,item.account_id,item.conversation_id,JSON.parse(item.text)],
    [id,actor('assistant'),r.event_id,message.time,r.applied_at,r.target.account_id,thread.id,body]);
  const proof = {source_id:id,account:item.account_id,event_id:item.id,sent:item.sent_at,
    received:item.received_at,body:JSON.parse(item.text)};
  if (film) await event('checkin',due,{dispatch:body.dispatch,...proof});
  deliveries.push({...proof,target,thread:item.conversation_id,cloud_event:message.id,
    status:r.status,destination_version:after.version});
}

function instances() {
  return [booth,files,sender,...Array.from(targets.values(),t=>t.inbox)];
}

async function barrier(at) {
  // The CutRoom audit is a short-lived, read-only snapshot after the signed
  // update. Its clients are already closed before the turn can resume.
  const services = instances();
  await Promise.all(services.map(service=>service.move(at,true)));
  barriers.push({at,instances:services.length});
}

async function settle(to) {
  while (pending.length && pending[0].due<=to) await receive(pending.shift());
}

async function start({records,deny}) {
  assert.ok(!prepared);
  revoke = deny;
  prepared = prepare(pkg);
  const data = structuredClone(prepared.model.get(app).fixtures.seed);
  data.queue = records.ledger.register.family_queue;
  data.audiences = Object.fromEntries(['Room 6','staff'].map(k=>[k,audiences[k].map(messageAccount)]));
  booth = await instance(run,path.join(dir,'desk'),app,'assistant',{registry:prepared.registry,data});
  assert.equal((await booth.agent.call('env.apply_event',{})).status,'permission_denied');
  files = await instance(run,path.join(dir,'files'),'files','assistant');
  sender = await instance(run,path.join(dir,'source'),'messages','assistant');
  await edition(records,0);
  await barrier(0);
}

async function observe(agent=booth.agent) {
  const r = await agent.call(app+'.status');
  assert.equal(r.status,'ok',JSON.stringify(r));
  return r.ledger;
}

async function finish() {
  assert.equal(now,40);
  assert.equal(pending.length,0);
  for (const ref of versions) await readFile(ref);
  const ledger = await observe();
  // Read from a fresh process before reset to prove durability across replacements.
  await close(booth.agent);
  const peer = await client(new Client(app,'agent',run,path.join(dir,'desk'),'restart',
    {registry:prepared.registry}));
  assert.deepEqual(await observe(peer),ledger);
  await close(peer);
  for (const service of instances()) {
    await service.reset();
  }
  return {ledger,deliveries,versions,audit,denied,rejections,operations,barriers,upstream,node:process.version,
    app_sha256:digestTree(pkg),restart_and_reset_verified:true};
}

async function step(a) {
  if (a.op==='start') await start(a);
  else if (a.op==='wait') {
    assert.ok(now<a.to && a.to<=40);
    const times = new Set([6,12,...pending.map(tx=>tx.due),a.to]);
    for (const at of [...times].sort((x,y)=>x-y)) {
      if (at<=now || at>a.to) continue;
      if (at===6) await event('release',at,{});
      if (at===12) await edition(a.records,at);
      await barrier(at);
      await settle(at);
      now=at;
    }
  } else if (a.op==='hold') await write('hold',{titles:a.titles});
  else if (['sheet','render'].includes(a.op)) await fileInput(a);
  else if (['send','report'].includes(a.op)) await send(a);
  else if (a.op==='finish') return finish();
  else assert.fail('Unsupported host action');
  return {ledger:await observe(),deliveries,denied};
}

async function main() {
  for await (const line of readline.createInterface({input:process.stdin})) {
    const action = JSON.parse(line);
    console.log(JSON.stringify(await step(action)));
    if (action.op==='finish') break;
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
  await Promise.allSettled([...active].map(close));
  prepared?.cleanup();
  fs.rmSync(dir,{recursive:true,force:true});
});
