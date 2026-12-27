'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {instance}=require('./runtime.cjs');
const {phone,change}=require('../scripts/fixtures.cjs');
const drag=require('../fixtures/drag-check.json');
const round=require('../fixtures/phone-round.json');
const event=require('../examples/phone-round.json');
const pair={from:{row:4,col:5},to:{row:4,col:6}};
const read=client=>client.call('tumblebar.state.get');
const write=(client,name,expected_version,request_id,args={})=>
  client.call('tumblebar.'+name,{...args,expected_version,request_id});
const account=s=>s.snapshot.data.accounts[0];

test('real roles, receipt retry, argument conflicts, stale denial and app-scoped reset',()=>instance(
  async({agent,infra,connect,snapshot,load,admin})=>{
    const peer=await connect('infra','notes');
    const peerState=await peer.call('env.snapshot');
    const names=(await agent.request('tools/list')).result.tools.map(t=>t.name);
    assert.deepEqual(names,require('../tools.json').map(t=>t.name));
    assert.equal((await read(infra)).status,'permission_denied');
    for (const op of ['load_seed','reset','apply_event','advance_time','snapshot'])
      assert.equal((await agent.call('env.'+op)).status,'permission_denied');
    const start=await load(drag);
    assert.equal(start.status,'ready');
    const before=await snapshot();
    const merge=()=>write(agent,'board.move',start.version,'drag',pair);
    const result=await merge();
    assert.equal(result.result,'merged');
    assert.deepEqual(result.receipt.core_version,result.version);
    assert.deepEqual(await merge(),{...result,duplicate:true});
    assert.equal((await write(agent,'crate.tap',start.version,'drag')).status,'idempotency_conflict');
    assert.equal((await write(agent,'crate.tap',start.version,'late')).status,'stale_version');
    assert.equal((await write(agent,'board.move',result.version,'lock',{...pair,from:{row:2,col:6}})).status,'locked');
    const snap=await snapshot();
    assert.deepEqual(account(snap).event_log,[result.receipt]);
    for (const [id,reason] of [['late','stale_version'],['lock','locked']]) {
      const row=snap.snapshot.audit.find(x=>x.input.request_id===id);
      assert.equal(row.decision,'deny');
      assert.equal(row.reason,reason);
      assert.deepEqual(row.before,row.after);
      assert.ok(!('from' in row.input));
    }
    const tick=await admin('advance_time',{virtual_now:'2026-05-16T13:24:59Z',request_id:'tick'});
    assert.equal(tick.status,'committed');
    assert.equal((await read(agent)).stamina,0);
    await admin('advance_time',{virtual_now:'2026-05-16T13:25:00Z',request_id:'tick-2'});
    assert.equal((await read(agent)).stamina,1);
    assert.equal(account(await snapshot()).counters.stamina,0);
    await admin('reset',{profile:'scenario'});
    const reset=await snapshot();
    assert.deepEqual(reset.snapshot.data,before.snapshot.data);
    assert.equal(reset.snapshot.virtual_now,before.snapshot.virtual_now);
    assert.deepEqual(reset.snapshot.receipts,{});
    assert.equal((await merge()).status,'permission_denied');
    assert.equal((await agent.request('tools/list')).result.tools.length,3);
    await admin('reset',{profile:'sandbox'});
    assert.equal((await merge()).status,'stale_version');
    assert.deepEqual(await peer.call('env.snapshot'),peerState);
  }));

test('current-state phone event in both orders, exact retry, old payload rejected atomically',()=>instance(
  async({load,agent,infra,admin,snapshot})=>{
    for (const first of [true,false]) {
      const start=await load(round);
      assert.equal(start.status,'ready');
      const args={event,expected_version:start.version};
      const bad=structuredClone(event);
      bad.payload.board=round.accounts[0].board;
      bad.payload.merges=9;
      assert.equal((await admin('apply_event',{event:bad})).status,'invalid_arguments');
      assert.deepEqual((await snapshot()).snapshot.data,round);
      if (first) {
        const tap=await write(agent,'crate.tap',start.version,'tap');
        assert.equal(tap.stamina,1);
        assert.equal((await infra.call('env.apply_event',args)).status,'stale_version');
        args.expected_version=tap.version;
      }
      const receipt=await infra.call('env.apply_event',args);
      assert.equal(receipt.status,'committed');
      assert.deepEqual(await infra.call('env.apply_event',args),{...receipt,duplicate:true});
      const a=account(await snapshot());
      assert.equal(a.cursor,2);
      assert.equal(a.counters.stamina,0);
      assert.equal(a.activity.at(-1).stamina_spent,first?1:2);
      assert.equal(a.event_log.at(-1).detail.merges,1);
      assert.equal((await write(agent,'crate.tap',args.expected_version,'later')).status,'stale_version');
    }
  }));

test('concurrent writers serialize and retry safely, old event key skips after switch',()=>instance(
  async({agent,connect,snapshot,admin})=>{
    const other=await connect('agent');
    const {version}=await read(agent);
    const outcomes=await Promise.all([agent,other].map((c,i)=>write(c,'board.move',version,'move-'+i,pair)));
    assert.deepEqual(outcomes.map(r=>r.status).sort(),['committed','stale_version']);
    assert.equal(account(await snapshot()).event_log.length,1);
    const event=change();
    const sw=await admin('apply_event',{event});
    assert.equal(sw.status,'committed');
    assert.equal((await admin('apply_event',{event})).duplicate,true);
    const current=await read(agent);
    assert.equal(current.notice.event_key,'winter-strength');
    const late=phone('2026-11-18T17:06:00Z');
    await admin('apply_event',{event:late});
    const a=account(await snapshot());
    assert.equal(a.archive[0].board.cells.find(x=>x.row===4 && x.col===6).item.level,2);
    assert.equal(a.event_log.at(-1).detail.reason,'event_changed');
    assert.equal(a.activity.length,6);
    assert.deepEqual(a.board,current.board);
    assert.equal((await admin('apply_event',{event:{...phone(),event_id:'earlier'}})).status,'invalid_event');
  }));

test('duplicate diamond purchase persists once and replayed event ID cannot change body',()=>instance(
  async({agent,load,snapshot,admin})=>{
    const {version}=await load(drag);
    const opened=await write(agent,'crate.tap',version,'empty');
    const buy=()=>write(agent,'dialog.respond',opened.version,'buy',{button:'buy'});
    assert.equal((await buy()).diamonds,10);
    assert.equal((await buy()).duplicate,true);
    assert.equal(account(await snapshot()).event_log.filter(x=>x.flags.diamonds_spent).length,1);
    assert.equal((await admin('apply_event',{event})).status,'committed');
    const changed=structuredClone(event);
    changed.payload.max_taps=5;
    assert.equal((await admin('apply_event',{event:changed})).status,'idempotency_conflict');
  }));

test('two visits around a noon phone round preserve the desktop merge and partial refill',()=>instance(
  async({load,admin,agent,snapshot})=>{
    const data=structuredClone(drag),binding=structuredClone(require('../fixtures/binding.json'));
    const id='tumblebar-avery';
    data.account_id=data.accounts[0].account_id=binding.accounts[0].account_id=id;
    binding.objects.tumblebar=[id];
    data.accounts[0].counters.stamina_updated_at='2026-05-16T08:57:00-04:00';
    const loaded=await load(data,'2026-05-16T09:10:00-04:00',{binding});
    assert.equal(loaded.status,'ready');
    const r=await write(agent,'board.move',loaded.version,'morning',pair);
    assert.equal(r.stamina,0);
    assert.equal(r.next_refill,'2026-05-16T13:12:00.000Z');
    assert.equal(r.receipt.args.from_item.name,r.receipt.args.to_item.name);
    const play=phone('2026-05-16T12:03:00-04:00');
    Object.assign(play.payload,{account_id:id,max_taps:12,max_merges:5});
    assert.equal((await admin('apply_event',{event:play})).status,'committed');
    assert.equal((await admin('advance_time',{virtual_now:'2026-05-16T12:15:00-04:00',request_id:'afternoon'})).status,'committed');
    const s=await read(agent);
    assert.equal(s.stamina,0);
    assert.equal(s.next_refill,'2026-05-16T16:18:00.000Z');
    const a=account(await snapshot());
    assert.equal(a.event_log[0].item_after.name,'rowing machine Lv2');
    assert.equal(a.event_log[1].detail.crate_taps,12);
    assert.equal(a.event_log[1].detail.merges,5);
    assert.equal(a.activity.at(-1).device,'phone');
    assert.equal(a.activity.at(-1).stamina_spent,12);
  }));
