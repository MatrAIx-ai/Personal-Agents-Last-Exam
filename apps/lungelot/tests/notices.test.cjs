'use strict';
// Item 18: one notice of each kind, its CloudEvents envelope checked against Mail's two schemas [§3 Notices to Mail].
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ids = require('../src/ids.cjs');
const schema = require('../src/schema.cjs');
const notices = require('../src/notices.cjs');

// The package's byte-identical copies of Mail 1.3.0's schemas.
const DIR = path.join(__dirname, '..', 'schemas');
const load = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const wire = schema.compile(load('router-message.schema.json'), DIR), payload = schema.compile(load('email-payload.schema.json'), DIR);

const at = iso => ({since:iso});
const session = (n, start, state, extra = {}) => ({session_id:'pts-nadia-' + start.slice(0, 10).replace(/-/g, '') + (n ? '-' + n : ''),
  package_id:'ptp-nadia-20260820', trainer_id:'trn-marisol', club_id:'club-riverside', start, end:start.replace('T18', 'T19'), state,
  booked_at:'2026-08-21T10:00:00-06:00', changed_at:null, cancelled_at:null, cancel_reason:null, ics_sequence:0, note:null, ...extra});
// The account at the default clock (Wednesday 2026-11-18 09:00) [§4 examples], only the fields the builders read.
const BASE = {
  account_id:'acct-nadia',
  agreement:{terms:{billing_day:5, annual_fee_cents:4500, annual_fee_date:'02-01', past_due_grace_days:10},
    promotion:{plan_id:'all_clubs', monthly_cents:2799, from:'2025-03-12', through:'2026-12-31', lost_on:null, ended_on:null}},
  membership:{plan_id:'all_clubs', started_on:'2024-09-05', ended_on:null,
    periods:[{plan_id:'home_club', ...at('2024-09-05T00:00:00-06:00'), until:'2025-03-12T10:00:00-06:00'}, {plan_id:'all_clubs', ...at('2025-03-12T10:00:00-06:00'), until:null}]},
  plans:[{plan_id:'home_club', name:'Home Club', addons_allowed:false}, {plan_id:'all_clubs', name:'All Clubs', addons_allowed:true}],
  price_book:[['home_club', 1999, '2024-01-01'], ['all_clubs', 3099, '2024-01-01'], ['all_clubs', 3299, '2026-01-01'], ['all_clubs', 3599, '2027-01-01'],
    ['addon', 1499, '2024-01-01']].map(([plan_id, monthly_cents, effective_from]) => ({price_id:ids.priceId(plan_id, effective_from), plan_id, monthly_cents, effective_from})),
  price_notices:[{notice_id:'pcn-allclubs-2027', plan_id:'all_clubs', new_monthly_cents:3599, effective_from:'2027-01-01', noticed_at:'2026-11-10T08:00:00-07:00',
    state:'noticed', basis:{source_id:'bls-cpi-serf01', series_id:'CUUR0000SERF01', period:'2025-09', base_period:'2024-09',
      index_ids:['cpi-serf01-202409', 'cpi-serf01-202509'], change_tenths_pct:62}, event_id:'evt-4104'}],
  household:[{member_id:'mbr-owen', name:'Owen Brennan', state:'active', added_on:'2025-06-14', removal_effective:null, removed_on:null},
    {member_id:'mbr-isla', name:'Isla Brennan', state:'active', added_on:'2026-08-10', removal_effective:null, removed_on:null}],
  plan_changes:[],
  cards:[{method_id:'pm-mc-8812', brand:'credit', last4:'8812'}],
  charges:[{charge_id:'chg-20261105', kind:'dues', date:'2026-11-05', amount_cents:5797, state:'paid', attempts:[], declined_since:null, lines:[]}],
  freezes:[{freeze_id:'frz-nadia-20260605', kind:'standard', state:'completed', start:'2026-06-05', cycles:2, resume_on:'2026-08-05', fee_cents:1000,
    ended_on:null, note:null, affected:{session_ids:[], pass_ids:[]}}],
  cancellations:[],
  clubs:[{club_id:'club-riverside', name:'Riverside'}],
  trainers:[{trainer_id:'trn-marisol', name:'Marisol Vega'}],
  pt_packages:[{package_id:'ptp-nadia-20260820', size:8, expires_on:'2026-12-18', state:'active'}],
  pt_sessions:[1, 2, 3, 4].map(n => session(n, '2026-10-0' + n + 'T18:00:00-06:00', 'completed')).concat(session(0, '2026-11-24T18:00:00-07:00', 'booked'))
};
const CONFIRMATION = ids.confirmation('LGC', 'acct-nadia', 'cxl-nadia-20261118', 'req-cancel-1');
// The proposal's example notice [§3 Notices to Mail]; the delivered id carries the source epoch, the number is derived.
const PROPOSAL = {specversion:'1.0', id:'lungelot-ntc-cxl-3f9a2c71d04e8b65', source:'urn:pale:app:lungelot:account:acct-nadia', type:'org.pale.mail.notification.v1',
  datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1', time:'2026-11-18T09:14:00-07:00', subject:'cxl-nadia-20261118',
  data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-nadia'},
    source_object:{app_id:'lungelot', account_id:'acct-nadia', object_type:'cancellation', object_id:'cxl-nadia-20261118'},
    content:{title:'Lungelot: cancellation request received (LGC-7Q4M2X)', body:{format:'text/plain', text:'We received your online cancellation request on ' +
      'November 18, 2026 (confirmation LGC-7Q4M2X).\n\nYour membership and Owen\'s and Isla\'s add-ons end on January 5, 2027 (last club day January 4).\n\n' +
      'Still due: $57.97 on December 5, 2026. No annual fee on February 1, 2027. PT sessions left on January 5 are forfeited.\n\n' +
      'Reverse it until January 4 in Membership > Cancel.'}, asset_ids:[], deep_link:{app_id:'lungelot', route_id:'cancel', object_id:'cxl-nadia-20261118'}},
    extensions:[]}};

// One state per kind, changed as its handler would before building the notice.
const CASES = [
  ['cancellation_update', 'online_received', 'cxl-nadia-20261118', {request_id:'req-cancel-1', nowMs:'2026-11-18T09:14:00-07:00'}, d => d.cancellations.push({
    cancellation_id:'cxl-nadia-20261118', state:'pending', channel:'online', requested_at:'2026-11-18T09:14:00-07:00', received_on:'2026-11-18',
    effective_on:'2027-01-05', confirmation:CONFIRMATION, reversal_confirmation:null, reversed_at:null})],
  ['payment_failed', null, 'chg-20261205', {event_id:'evt-4102', nowMs:'2026-12-05T03:00:00-07:00'}, d => d.charges.push({charge_id:'chg-20261205', kind:'dues',
    date:'2026-12-05', amount_cents:5797, state:'declined', declined_since:'2026-12-05', lines:[],
    attempts:[{attempt:1, at:'2026-12-05T03:00:00-07:00', outcome:'declined', method_id:'pm-mc-8812', event_id:'evt-4102', request_id:null}]})],
  ['price_change', null, 'pcn-allclubs-2027', {event_id:'evt-4104', nowMs:'2026-11-10T08:00:00-07:00'}, () => {}],
  ['freeze_update', 'scheduled', 'frz-nadia-20270105', {request_id:'req-freeze-1', nowMs:'2026-11-18T09:30:00-07:00'}, d => d.freezes.push({
    freeze_id:'frz-nadia-20270105', kind:'standard', state:'scheduled', start:'2027-01-05', cycles:2, resume_on:'2027-03-05', fee_cents:1000,
    ended_on:null, note:null, affected:{session_ids:[], pass_ids:[]}})],
  ['pt_session_update', 'trainer', 'pts-nadia-20261124', {event_id:'evt-4106', nowMs:'2026-11-23T19:40:00-07:00'}, d => Object.assign(d.pt_sessions[4], {
    state:'cancelled_by_trainer', cancel_reason:'trainer', changed_at:'2026-11-23T19:40:00-07:00', cancelled_at:'2026-11-23T19:40:00-07:00', ics_sequence:1})]
];
function built() {
  return CASES.map(([kind, subkind, object_id, call, change]) => {
    const data = structuredClone(BASE);
    change(data);
    return notices.build(kind, subkind, data, {object_id, ...call});
  });
}

test('one notice of each kind passes Mail\'s router-message and email-payload schemas under the epoch-bearing id', () => {
  const list = built(), epoch = 3;
  assert.deepEqual(list.map(n => n.kind).sort(), Object.keys(notices.KINDS).sort());
  for (const n of list) {
    assert.match(n.notice_id, new RegExp(ids.PATTERNS.notice));
    assert.match(n.title + n.body, /^[\x20-\x7e\n]+$/);
    const m = notices.envelope(n, {account:'acct-nadia', person:'person-nadia', epoch});
    assert.equal(m.id, 'lungelot-' + epoch + '-' + n.notice_id);
    assert.ok(m.id.length <= notices.MAX_ID);
    assert.ok(wire(m), n.kind + ' passes router-message');
    assert.ok(payload(m.data), n.kind + ' passes email-payload');
  }
  const [cxl, pay, price, frz, pts] = list;
  const swap = s => s.split('LGC-7Q4M2X').join(CONFIRMATION);
  const expected = structuredClone(PROPOSAL);
  expected.id = 'lungelot-' + epoch + '-' + cxl.notice_id;
  expected.data.content.title = swap(expected.data.content.title);
  expected.data.content.body.text = swap(expected.data.content.body.text);
  assert.deepEqual(notices.envelope(cxl, {account:'acct-nadia', person:'person-nadia', epoch}), expected);
  assert.match(pay.body, /\$57\.97 for your dues of December 5, 2026 was declined on December 5, 2026 \(Credit card ending 8812\)/);
  assert.match(pay.body, /check-ins are refused from December 15, 2026/);
  assert.match(price.body, /from \$32\.99 to \$35\.99 a month on January 1, 2027/);
  assert.match(price.body, /Your own dues from January 5, 2027: \$65\.97 a month with Owen's and Isla's add-ons\./);
  assert.match(price.body, /This change follows the 6\.2% rise in the U\.S\. consumer price index for club membership and participant sports fees over the 12 months to September 2025\./);
  assert.match(frz.body, /Freeze fees: \$10\.00 on January 5, 2027 and \$10\.00 on February 5, 2027\. The \$45\.00 annual fee on February 1, 2027 is still charged\./);
  assert.match(frz.body, /through March 4, 2027 .*access returns on March 5, 2027/);
  assert.match(pts.body, /4 sessions left, valid for sessions through December 18, 2026/);
  assert.deepEqual([cxl.request_id, cxl.event_id, pts.event_id, pts.deep_link], ['req-cancel-1', null, 'evt-4106', {route_id:'pt', object_id:'pts-nadia-20261124'}]);
});

test('control: the same envelope without recipient, or with an asset ID, fails both schemas', () => {
  const m = notices.envelope(built()[0], {account:'acct-nadia', person:'person-nadia', epoch:1});
  const noRecipient = structuredClone(m), withAsset = structuredClone(m);
  delete noRecipient.data.recipient;
  withAsset.data.content.asset_ids = ['asset-1'];
  for (const bad of [noRecipient, withAsset]) {
    assert.equal(wire(bad), false);
    assert.equal(payload(bad.data), false);
  }
});
