'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const game = require('../plugin.cjs');
const {seed,binding,phone,change} = require('../scripts/fixtures.cjs');
const {find,gear,position} = require('../src/model.cjs');
const cell = (row,col) => ({row,col});
const pair = {from:cell(4,5),to:cell(4,6)};
function play(data=seed()) {
  let state = structuredClone(data), revision = 0;
  const ctx = {binding,virtual_now:state.accounts[0].counters.stamina_updated_at};
  const commit = next => {
    game.validateSeed(ctx,next);
    state = next;
    revision++;
  };
  game.validateSeed(ctx,state);
  return {
    get a(){return state.accounts[0];},
    at(time){ctx.virtual_now=time;},
    call(name,args={}) {
      const {data,result} = game.handleTool(ctx,structuredClone(state),'tumblebar.'+name,
        {...args,expected_version:{epoch:1,revision},request_id:'r'+revision});
      if (result.receipt) commit(data);
      else assert.deepEqual(data,state);
      return result;
    },
    event(e) {
      ctx.virtual_now=e.at;
      commit(game.applyEvent({...ctx,role:'infra'},structuredClone(state),structuredClone(e)));
      return state.accounts[0].event_log.at(-1);
    }
  };
}
test('W1 reads are pure and exclude log, archive and future drops',()=>{
  const g=play();
  const s=g.call('state.get');
  assert.deepEqual(s,g.call('state.get'));
  assert.equal(s.board.cells.length,17);
  for (const key of ['archive','drops','event_log','cursor']) assert.ok(!(key in s));
  assert.deepEqual(g.call('activity.list').activity,[]);
  assert.equal(g.call('notices.list').notices.length,1);
});
test('W2 merge, move and swap keep identities and receipt inputs',()=>{
  const g=play(require('../fixtures/drag-check.json'));
  const m=g.call('board.move',pair);
  assert.equal(m.result,'merged');
  assert.deepEqual(m.receipt.args.from_item,gear('rowing machine',1));
  assert.deepEqual(m.receipt.item_after,gear('rowing machine',2));
  assert.equal(m.stamina,0);
  assert.ok(!find(g.a,pair.from));
  assert.equal(g.call('board.move',{from:pair.to,to:pair.from}).result,'moved');
  assert.equal(g.call('board.move',{from:pair.from,to:cell(2,3)}).result,'swapped');
  assert.equal(find(g.a,pair.from).item.chain,'treadmill');
  assert.equal(g.a.activity[0].merges,1);
});
test('W2 locked source and target, top level, same cell and empty source fail',()=>{
  const g=play();
  for (const [from,to,code] of [[cell(2,6),pair.to,'locked'],[pair.from,cell(2,6),'locked'],
    [cell(6,8),pair.to,'top_level'],[pair.from,pair.from,'invalid_move'],[cell(1,1),pair.to,'invalid_move']])
    assert.throws(()=>g.call('board.move',{from,to}),{code});
  assert.equal(g.a.event_log.length,0);
});
test('W3 first free cells, deterministic cursor and full board',()=>{
  const g=play(require('../fixtures/phone-round.json'));
  g.a.counters.stamina=3;
  for (let i=0;i<2;i++) {
    const {receipt,stamina}=g.call('crate.tap');
    assert.deepEqual(receipt.detail.cell,position(61+i));
    assert.deepEqual(receipt.item_after,g.a.drops[i]);
    assert.equal(stamina,2-i);
  }
  assert.throws(()=>g.call('crate.tap'),{code:'board_full'});
  assert.equal(g.a.counters.stamina,1);
  assert.equal(g.a.cursor,2);
});
test('W3 at zero, modal blocks moves until Close and no stamina is spent',()=>{
  const g=play(require('../fixtures/drag-check.json'));
  const out=g.call('crate.tap');
  assert.ok(out.receipt.flags.crate_at_zero);
  assert.equal(out.dialog.price,20);
  assert.throws(()=>g.call('board.move',pair),{code:'dialog_open'});
  assert.throws(()=>g.call('dialog.respond',{button:'skip'}),{code:'wrong_button'});
  assert.equal(g.call('dialog.respond',{button:'close'}).diamonds,30);
  assert.equal(g.a.cursor,0);
});
test('W4 select, collect coin and consume both energy rewards with cap',()=>{
  const g=play();
  assert.equal(g.call('item.activate',{cell:cell(1,7),taps:1}).coins,120);
  assert.equal(g.call('item.activate',{cell:cell(1,7),taps:2}).coins,145);
  assert.throws(()=>g.call('item.activate',{cell:cell(1,7),taps:2}),{code:'empty_cell'});
  assert.equal(g.call('item.activate',{cell:cell(6,2),taps:2}).stamina,14);
  g.a.counters.stamina=99;
  const b=g.call('item.activate',{cell:cell(3,4),taps:2});
  assert.ok(b.receipt.flags.stamina_bubble_used);
  assert.equal(b.stamina,100);
  assert.equal(b.next_refill,null);
});
test('W4 Skip preserves lock, insufficient funds roll back, explicit unlock spends once',()=>{
  const g=play();
  const open=()=>g.call('item.activate',{cell:cell(2,6),taps:1});
  assert.equal(open().dialog.price,7);
  assert.equal(g.call('dialog.respond',{button:'skip'}).diamonds,30);
  open();
  g.a.counters.diamonds=6;
  assert.throws(()=>g.call('dialog.respond',{button:'unlock'}),{code:'insufficient_diamonds'});
  assert.equal(find(g.a,cell(2,6)).item.kind,'locked');
  g.a.counters.diamonds=10;
  const u=g.call('dialog.respond',{button:'unlock'});
  assert.equal(u.diamonds,3);
  assert.equal(u.receipt.item_after.kind,'item');
  assert.ok(u.receipt.flags.diamonds_spent);
  assert.throws(()=>g.call('dialog.respond',{button:'unlock'}),{code:'no_dialog'});
});
test('W5 partial tick survives a spend, cap discards idle time',()=>{
  const g=play();
  g.at('2026-11-18T17:01:59Z');
  assert.equal(g.call('crate.tap').stamina,7);
  g.at('2026-11-18T17:02:00Z');
  assert.equal(g.call('state.get').stamina,8);
  assert.equal(g.a.counters.stamina,7);
  g.at('2026-11-20T10:00:01Z');
  assert.equal(g.call('state.get').stamina,100);
  assert.equal(g.call('crate.tap').next_refill,'2026-11-20T10:02:01.000Z');
});
test('W5 local midnight changes doubled price, requires fresh confirmation',()=>{
  const d=seed('2026-11-19T04:59:59Z');
  d.rules.cap=1;
  d.accounts[0].counters.stamina=0;
  const g=play(d);
  g.call('crate.tap');
  const buy=()=>g.call('dialog.respond',{button:'buy'});
  assert.equal(buy().diamonds,25);
  g.call('crate.tap');
  assert.equal(g.call('crate.tap').dialog.price,10);
  g.at('2026-11-19T05:00:00Z');
  const changed=buy();
  assert.equal(changed.result,'price_changed');
  assert.equal(changed.diamonds,25);
  assert.equal(changed.dialog.price,5);
  assert.equal(buy().diamonds,20);
});
test('W6 ten minutes or a device change starts a new session',()=>{
  const g=play();
  g.call('crate.tap');
  g.at('2026-11-18T17:09:59Z');
  g.call('crate.tap');
  g.at('2026-11-18T17:19:59Z');
  g.call('crate.tap');
  g.event(phone('2026-11-18T17:20:00Z'));
  g.call('crate.tap');
  assert.deepEqual(g.a.activity.map(s=>s.stamina_spent),[2,1,2,1]);
});
test('W6 phone first versus agent first uses current slots, stamina and sequence',()=>{
  for (const agentFirst of [false,true]) {
    const g=play(require('../fixtures/phone-round.json'));
    if (agentFirst) g.call('crate.tap');
    const row=g.event(require('../examples/phone-round.json'));
    assert.equal(row.detail.crate_taps,agentFirst?1:2);
    assert.equal(row.detail.merges,1);
    assert.equal(g.a.cursor,2);
    assert.equal(g.a.counters.stamina,0);
    assert.deepEqual(row.detail.actions.at(-1).from,cell(1,1));
    assert.deepEqual(row.detail.actions.at(-1).to,cell(2,4));
  }
});
test('W6 no-action attempts preserve counters, board, cursor and sessions',()=>{
  const g=play(require('../fixtures/drag-check.json'));
  const e=phone('2026-05-16T13:10:01Z');
  e.payload.max_merges=0;
  for (const reason of ['no_stamina','dialog_open','event_changed']) {
    if (reason==='dialog_open') g.call('crate.tap');
    if (reason==='event_changed') e.payload.event_key='absent';
    const before=structuredClone(g.a);
    e.event_id=reason;
    const row=g.event(e);
    assert.equal(row.detail.reason,reason);
    assert.equal(row.session_id,null);
    assert.deepEqual({...g.a,event_log:[]},{...before,event_log:[]});
  }
});
test('W6 switch archives current changes, accrues counters, clears dialog and rejects old-key play',()=>{
  const g=play();
  g.call('board.move',pair);
  g.call('item.activate',{cell:cell(2,6),taps:1});
  g.event(change());
  assert.equal(g.a.counters.stamina,10);
  assert.equal(g.a.dialog,null);
  assert.equal(find(g.a.archive[0],pair.to).item.level,2);
  assert.equal(g.a.notices.at(-1).event_key,'winter-strength');
  assert.equal(g.event(phone('2026-11-18T17:06:00Z')).detail.reason,'event_changed');
  assert.equal(g.a.cursor,0);
});
test('seed rejects bad owner, duplicate cells, future updates and unknown equipment',()=>{
  for (const corrupt of [d=>d.owner_person_id='other',d=>d.accounts[0].board.cells.push(d.accounts[0].board.cells[0]),
    d=>d.accounts[0].counters.stamina_updated_at='2030-01-01T00:00:00Z',d=>d.accounts[0].drops[0].chain='unknown']) {
    const d=seed();corrupt(d);
    assert.throws(()=>game.validateSeed({binding,virtual_now:'2026-11-18T17:00:00Z'},d),{code:'invalid_seed'});
  }
});
test('credits cover all levels and supplies with distinct, budgeted package JPEGs',()=>{
  const credits=require('../assets/credits.json');
  const assets=require('../contribution/assets.catalog.json').assets;
  const ids=[...seed().rules.chains.flatMap(c=>Array.from({length:8},(_,i)=>c.replaceAll(' ','-')+'-'+(i+1))),
    'crate','coin','drink','bubble'];
  assert.deepEqual(credits.map(x=>x.asset_id).sort(),ids.sort());
  assert.equal(new Set(credits.map(x=>x.sha256)).size,52);
  assert.equal(new Set(credits.map(x=>x.page)).size,52);
  const sources=require('../contribution/dataset.json').sources;
  for (const x of credits) {
    const a=assets.find(t=>t.asset_id===x.asset_id);
    const b=fs.readFileSync(__dirname+'/../'+a.storage.path);
    const source=sources.find(s=>s.source_id===x.asset_id);
    assert.equal(source.uri,x.page);
    assert.ok(source.description.includes(x.collected),x.asset_id+" collection date");
    assert.equal(source.license,x.license);
    assert.ok(source.description.includes(x.author) && source.description.includes(x.terms));
    assert.deepEqual(a.provenance.source_ids,[x.asset_id]);
    assert.deepEqual(a.media.image,{width:x.width,height:x.height});
    assert.deepEqual(a.integrity,{bytes:b.length,sha256:x.sha256});
    assert.equal(createHash('sha256').update(b).digest('hex'),x.sha256);
    assert.ok(x.width<=128 && x.height<=128 && x.bytes===b.length && b.length<=16384);
    assert.match(x.license,/^CC(0 1.0| BY [234]\.0)$/);
    assert.ok(x.author && x.page && x.terms);
  }
});
test('W6 full board and no pair stop without changing game state',()=>{
  const d=require('../fixtures/phone-round.json');
  const g=play(d);
  g.a.board.cells=Array.from({length:63},(_,i)=>({...position(i),item:gear('yoga mat',8)}));
  const e=structuredClone(require('../examples/phone-round.json'));
  assert.equal(g.event(e).detail.reason,'board_full');
  assert.equal(g.a.activity.length,0);
  e.payload.max_taps=0;
  e.event_id='no-pair';
  assert.equal(g.event(e).detail.reason,'no_pair');
  assert.equal(g.a.counters.stamina,2);
});
test('W6 phone respects an earlier merge and skips locked and maximum level pairs',()=>{
  const g=play();
  g.call('board.move',pair);
  const e=phone();
  e.payload.max_taps=0;
  e.payload.max_merges=10;
  const row=g.event(e);
  assert.equal(row.detail.reason,'no_pair');
  assert.equal(find(g.a,pair.to).item.level,2);
  assert.equal(find(g.a,cell(2,6)).item.kind,'locked');
  assert.equal(find(g.a,cell(6,8)).item.level,8);
});

test('W4 full stamina preserves drinks and bubbles and still allows coins',()=>{
  const g=play();
  g.at('2026-11-19T17:00:00Z');
  const before=structuredClone(g.a);
  for (const pos of [cell(6,2),cell(3,4)]) {
    assert.throws(()=>g.call('item.activate',{cell:pos,taps:2}),{code:'at_cap'});
    assert.deepEqual(g.a,before);
  }
  assert.equal(g.call('item.activate',{cell:cell(1,7),taps:2}).coins,145);
  g.call('crate.tap');
  assert.equal(g.call('item.activate',{cell:cell(6,2),taps:2}).stamina,100);
});

test('W5 the first earned point expires only the empty-crate offer on every device',()=>{
  const g=play(require('../fixtures/drag-check.json'));
  g.call('crate.tap');
  g.at('2026-05-16T13:24:59Z');
  assert.equal(g.call('state.get').dialog.kind,'energy');
  g.at('2026-05-16T13:25:00Z');
  const before=structuredClone(g.a);
  assert.equal(g.call('state.get').dialog,null);
  assert.throws(()=>g.call('dialog.respond',{button:'buy'}),{code:'no_dialog'});
  assert.deepEqual(g.a,before);
  assert.equal(g.event(phone('2026-05-16T13:25:01Z')).detail.crate_taps,1);
  assert.equal(g.call('state.get').dialog,null);
  g.call('item.activate',{cell:cell(2,6),taps:1});
  g.at('2026-05-16T16:40:00Z');
  assert.equal(g.call('state.get').dialog.kind,'unlock');
});
