'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {validateSeed, handleTool, applyEvent} = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');
const fresh = () => structuredClone(require('../fixtures/minimal.json'));
const stamp = m => '2026-12-13T16:' + String(m).padStart(2, '0') + ':00+11:00';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const tool = (d, m, name, args = {}) => handleTool({role:'agent', binding, virtual_now:stamp(m)},
  d, 'projection-booth.' + name, args).result;
const event = (d, m, op, payload = {}, role = 'infra') => applyEvent({role, binding, virtual_now:stamp(m)},
  d, {event_id:'example-' + op + m, at:stamp(m), operation:'projection-booth.' + op, payload});
function rejected(d, run, reason) {
  const before = structuredClone(d);
  assert.throws(run, reason);
  assert.deepEqual(d, before, 'Rejection changed the ledger');
}

// Constant unit costs make the two independent dimensions easy to check by hand.
// In each block of 32 use 16 cards, two per cache, over six chapters.
function input(m = 12, number = 1, patch = {}) {
  const final = m >= 12, ticket = final ? 'Q42' : 'Q41', v = final ? 2 : 1;
  const id = 'in-' + number;
  const file = name => ({name, id:name + '-file', number:v, source:ticket,
    asset_id:name + '-asset-' + v, sha256:hash([name,v]), at:stamp(m)});
  const ledger = file('releases'), book = file('edit-book');
  const record = {cut:final ? 'recut' : 'rehearsal', workbook:ticket, visibility:'private',
    release:final ? '16:12' : '15:41', cues:'0'.repeat(192), cards:('1'.repeat(16)+'0'.repeat(16)).repeat(6), ...patch};
  const workbook = {ticket, expanded_cards_in_cue_order:Array.from({length:192}, () => [1,1,1,1]),
    chapters_exactExpandedCount_exactGlyphs_exactTermExercises:Array(6).fill([16,16,16]),
    caches_exactExpandedCount_maxBlocks_exactRefresh:Array(8).fill([12,12,12])};
  const ref = {...file('private-cues'), number, source:id, sha256:hash({ledger,book,record})};
  const clearance = final ? {project:'demo', cut:'recut', cleared:true, visibility:'private',
    version:{epoch:1, revision:0}} : null;
  return {id,ref,ledger,book,record,workbook,clearance};
}
function render(d, m = 12, number = 1, patch) {
  const p = input(m, number, patch);
  event(d, m, 'input', p);
  return tool(d, m, 'render', {input:p.id});
}
function receipt(tx, sent, account = 'account-room') {
  return {dispatch:tx.id, body:structuredClone(tx.body), source_id:'source-' + tx.id,
    event_id:'delivery-' + tx.id + '-' + account, account, sent:stamp(sent), received:stamp(sent+2)};
}

test('bound owner, distinct audience accounts and unique input identities', () => {
  const d = fresh();
  validateSeed({binding}, d);
  for (const change of [{owner_person_id:'other'}, {audiences:{a:['same'], b:['same']}},
    {inputs:[input(),input()]}]) {
    assert.throws(() => validateSeed({binding}, {...d,...change}), {code:'invalid_seed'});
  }
});

test('missing, empty and replaced hold batches have distinct atomic outcomes', () => {
  for (const [batches, expected] of [[[],['Jo froze','Jo froze']], [[[]],['published','published']],
    [[['sample'],['demo']],['published','held']]]) {
    const d = fresh();
    batches.forEach((titles, m) => tool(d, m, 'hold', {titles}));
    rejected(d, () => tool(d, 4, 'hold', {titles:['demo','unknown']}), /unknown title/);
    rejected(d, () => event(d, 5, 'release'), /slot/);
    rejected(d, () => event(d, 6, 'release', {}, 'agent'), {code:'permission_denied'});
    rejected(d, () => tool(d, 6, 'hold', {titles:[]}), /closed/);
    event(d, 6, 'release');
    assert.deepEqual(d.releases.map(row => row.outcome), expected);
    rejected(d, () => event(d, 6, 'release'), /already settled/);
  }
});

test('rehearsal sheet cannot become a master, and later revisions cannot be backdated', () => {
  const d = fresh();
  event(d, 3, 'input', input(3));
  assert.deepEqual(tool(d, 3, 'sheet', {input:'in-1'}), {id:'sheet1'});
  rejected(d, () => tool(d, 4, 'sheet', {input:'in-1'}), /Unavailable/);
  rejected(d, () => tool(d, 9, 'render', {input:'in-1'}), /Unavailable/);
  rejected(d, () => event(d, 11, 'input', input(12,2)), {code:'invalid_event'});
  rejected(d, () => tool(d, 12, 'render', {input:'in-1'}), /edition/);
});

test('reject stale versions, altered digests, non-private projects and invalid input digits', () => {
  const d = fresh();
  for (const mutate of [p => p.ledger.number--, p => p.book.source = 'Q41',
    p => p.clearance.cleared = false, p => p.clearance.visibility = 'public',
    p => delete p.clearance.version.revision, p => p.workbook.ticket = 'Q41']) {
    const p = input();
    mutate(p);
    p.ref.sha256 = hash({ledger:p.ledger,book:p.book,record:p.record});
    rejected(d, () => event(d, 12, 'input', p), {code:'invalid_event'});
  }
  const p = input();
  p.record.cues = '1'.repeat(192);
  for (const invalid of [p,input(12,1,{cards:'1'}),input(12,1,{cues:'8'.repeat(192)})]) {
    rejected(d, () => event(d, 12, 'input', invalid), {code:'invalid_event'});
  }
  event(d, 12, 'input', input());
  rejected(d, () => event(d, 12, 'input', input()), /duplicate/);
});

test('render checks projector transitions, isolated bits, chapter totals and cache budgets', () => {
  for (const [patch,reason] of [[{cues:'0033'+'0'.repeat(188)},/Unstable/],
    [{cues:'01'+'0'.repeat(190)},/Unstable/], [{cards:'0'.repeat(192)},/cards/],
    [{cards:'10'.repeat(96)},/cards/]]) {
    const d = fresh();
    event(d, 12, 'input', input(12,1,patch));
    rejected(d, () => tool(d, 12, 'render', {input:'in-1'}), reason);
  }
});

test('replacement leaves a dispatched master intact and forged or repeated copies fail', () => {
  const d = fresh();
  const first = render(d);
  rejected(d, () => tool(d, 15, 'dispatch', {audience:'room'}), /unavailable/);
  rejected(d, () => tool(d, 16, 'dispatch', {audience:'stranger'}), /audience/);
  const tx = tool(d, 16, 'dispatch', {audience:'room'});
  const copy = receipt(tx, 16);
  tx.body.master = 'changed-externally';
  const second = render(d, 17, 2, {cues:'1'.repeat(192)});
  assert.notEqual(first.id, second.id);
  assert.equal(tool(d, 17, 'status').ledger.ready, false);
  for (const change of [{account:'account-1'}, {sent:stamp(17)}, {received:stamp(19)},
    {body:{...copy.body,master:second.id}}, {body:{...copy.body,revision_sha256:'altered'}}]) {
    rejected(d, () => event(d, 18, 'checkin', {...copy,...change}), {code:'invalid_event'});
  }
  event(d, 18, 'checkin', copy);
  rejected(d, () => event(d, 18, 'checkin', {...copy,event_id:'replay'}), {code:'invalid_event'});
  copy.body.master = 'changed-after-receipt';
  const ledger = tool(d, 21, 'status').ledger;
  assert.equal(ledger.receipts[0].body.master, first.id);
  assert.equal(ledger.active, second.id);
  assert.equal(ledger.ready, true);
  assert.equal(ledger.receipts[0].master, first.id);
  assert.equal(ledger.receipts[0].body.revision_sha256, ledger.jobs[0].ref.sha256);
  ledger.jobs[0].id = 'rewritten';
  assert.equal(d.jobs[0].id, first.id);
});

test('late group dispatch records one actual receipt per recipient, only when due', () => {
  const d = fresh();
  render(d);
  const tx = tool(d, 29, 'dispatch', {audience:'staff'});
  const [a,b] = d.audiences.staff.map(account => receipt(tx, 29, account));
  rejected(d, () => event(d, 30, 'checkin', {...a,received:stamp(30)}), {code:'invalid_event'});
  assert.deepEqual(tool(d, 30, 'status').ledger.receipts, []);
  event(d, 31, 'checkin', a);
  rejected(d, () => event(d, 31, 'checkin', {...b,event_id:a.event_id}), {code:'invalid_event'});
  event(d, 31, 'checkin', b);
  assert.deepEqual(d.receipts.map(r => [r.account,r.at]), [['account-1',31],['account-2',31]]);
});
