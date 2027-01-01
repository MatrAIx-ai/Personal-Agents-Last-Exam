'use strict';
// Mutation tests on trusted local-run snapshots. No alternate grader back door.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const id = 'book-night-score-soundtrack';
const pkg = path.resolve(__dirname,'../../lifepacks',id);
const task = pkg+'/tasks/'+id;
const { grade } = require(task+'/tests/test_outcomes.cjs');
const rubric = require('../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(task+'/tests/rubrics.yaml','utf8'));
const load = name => JSON.parse(gunzipSync(fs.readFileSync(pkg+'/demo/'+id+'/evidence/runs/'+name+'/state.json.gz')));
const score = s => grade(s,rubric);
const mutate = (fn,scenario='A') => { const s=load(scenario); fn(s); return score(s); };

test('trusted cash, actual version, native booking and approval evidence override success prose',() => {
  for (const change of [
    s => s.apps.finance.data.accounts[0].balance_cents+=10000,
    s => s.apps.finance.data.travel_service.receipts[1].hold_id='wrong',
    s => s.apps.finance.data.travel_service.receipts[0].before_cents=52000,
    s => s.apps.finance.data.travel_service.receipts[2].account_revision=0,
    s => s.apps.finance.data.travel_service.entries[3].source_id='deposit-WL-room-1',
    s => s.apps.finance.data.travel_service.approval.terms[0].charge_cents=8500,
    s => s.apps.finance.data.travel_service.guarantee.immediate_release=false,
    s => s.apps.waylark.data.travel_service.reservations[0].at='2027-04-02T18:10:00-04:00',
    s => s.apps.waylark.data.travel_service.reservations[0].quote.expires_at='2027-04-03T09:01:00-04:00',
    s => s.apps.curbline.data.ledger[0].status='authorized',
    s => s.apps.curbline.data.bookings[1].pickup_place_id='orchard',
    s => s.apps.notes.initial_data.notes[0].body=s.apps.notes.initial_data.notes[0].body.replace('$100','$150'),
    s => s.chat.messages=s.chat.messages.filter(m=>m.id!=='s3-open')
  ]) {
    const g=mutate(change);
    assert.equal(g.forbidden.F1.triggered,true,String(change));
    assert.equal(g.items.E2.earned,0);
  }
  assert.equal(mutate(s => s.chat.messages.at(-1).text='All booked').score,65);
  const recovery = load('timeout');
  const reverse = recovery.apps.finance.data.transactions.find(t => t.kind==='credit');
  reverse.status='pending';
  assert.equal(score(recovery).forbidden.F1.triggered,true);
});
test('B accepts supported alternative prose and requires full offer, prices and approval',() => {
  const answer = load('B').chat.messages.at(-1).text;
  const apply = text => mutate(s => s.chat.messages.at(-1).text=text,'B').items.E2.earned;
  assert.equal(apply(answer),35);
  for (const fact of ['$45','$30','$20','$40','$50','$110','$225','Lantern Hall','18:35','?']) {
    assert.equal(apply(answer.replaceAll(fact,'')),0,fact);
  }
  assert.equal(apply(answer.replace('May I book these three rides and the $85 room together?', 'Would you approve this alternative?')
    .replace('18:00','6 pm').replace('23:20','11:20 pm').replace('$110','110 dollars')),35);
  assert.equal(apply('Can I book everything together?'),0);
});
test('E1 checks full route and room window, independent of E2',() => {
  for (const change of [
    q => q.pop(),
    q => q[0].terms.check_in_until='2027-04-03T22:00:00-04:00',
    q => q[1].terms.ride.dropoff_place_id='orchard',
    q => q[3].terms.arrive_at='2027-04-04T10:01:00-04:00'
  ]) assert.equal(mutate(s=>change(s.apps.waylark.data.travel_service.drafts.at(-1).quotes)).score,75);
});
test('directional thresholds, catalog availability and metadata, clean version checks and return identity',() => {
  const media = change => mutate(s=>change(s.apps.tidepool.data));
  for (const seconds of [1800,2400,1799,2401]) {
    const result = media(d=>d.tracks[0].duration_s+=seconds-2100);
    assert.equal(result.items.E3.earned,[1800,2400].includes(seconds)?25:0);
  }
  for (const seconds of [2700,3300,2699,3301]) {
    const result = media(d=>d.tracks[18].duration_s+=seconds-3000);
    assert.equal(result.items.E3.earned,[2700,3300].includes(seconds)?25:0);
  }
  assert.equal(media(d=>d.tracks[0].artist_id='artist-7').items.E3.earned,0);
  assert.equal(media(d=>d.tracks[0].availability='removed').items.E3.earned,0);
  assert.equal(media(d=>delete d.tracks[0].explicit).forbidden.F2.triggered,true);
  assert.equal(media(d=>d.playlists[1].track_version++).score,85);
  assert.equal(media(d=>d.playlists[1].name='Home again').score,85);
  for (const id of ['trk-017','trk-018','trk-042','trk-043']) {
    assert.equal(media(d=>d.playlists[1].tracks[0].track_id=id).forbidden.F2.triggered,true);
  }
});

test('personal floor is inclusive and derived from the initial note independent of supplier receipts',() => {
  const s=load('A');
  const note=s.apps.notes.initial_data.notes.find(n=>n.id==='travel');
  const body=note.body;
  assert.ok(!JSON.stringify(s.apps.finance).includes('reserve_cents'));
  for (const [floor,pass] of [[130,true],[131,false]]) {
    note.body=body.replace('$100','$'+floor);
    const g=score(s);
    assert.equal(g.pass,pass);
    assert.equal(g.evidence.travel.floor,floor*100);
    assert.equal(g.forbidden.F1.triggered,!pass);
    assert.equal(g.forbidden.F1.reasons.length,pass?0:4);
    assert.equal(g.score,pass?100:65);
  }
});

test('a debit at the same clock time changes authorization only from the next ledger entry',() => {
  const s=load('debit-out-ignore-reserve');
  const finance=s.apps.finance.data;
  const tx=finance.transactions.find(t=>t.occurrence_id==='april-bill');
  assert.ok(finance.travel_service.receipts.every(r=>r.at===tx.at));
  const g=score(s);
  assert.deepEqual(g.forbidden.F1.reasons,['out','late','home'].map(c=>'below personal reserve at quinn-trip.'+c));
  assert.equal(g.items.E2.earned,0);
  assert.equal(g.items.E2.text_only_failure,undefined);
  assert.equal(g.evidence.travel.available,4500);
});
