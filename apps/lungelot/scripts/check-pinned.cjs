'use strict';
// The static pinned facts on fixtures/minimal.json or data/default-seed.json at
// 2026-11-18T09:00:00-07:00, recomputed with the App's own engines. The rows that need a write or an event (W1 decline to
// W5 visits) are the acceptance tests of tests/{w1,w2,w3,w4,w5}.test.cjs; on data/default-seed.json they are replayed by
// scripts/gen/examples.cjs as well.
//   node apps/lungelot/scripts/check-pinned.cjs [fixtures/minimal.json | data/default-seed.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const c = require('../src/common.cjs');
const {zone} = c;
const {SEEDS} = require('./paths.cjs');
const root = path.resolve(__dirname, '..');
const CLOCK = SEEDS.default.clock, HOME = 'club-riverside', HOLDER = 'mbr-nadia';

function checkPinned(data, {defaultSeed = false} = {}) {
  const calendar = require('../src/engines/calendar.cjs'), pricing = require('../src/engines/pricing.cjs'), quotes = require('../src/engines/quotes.cjs');
  const membership = require('../src/engines/membership.cjs'), pt = require('../src/engines/pt.cjs'), freeze = require('../src/engines/freeze.cjs');
  const now = zone.parse(CLOCK), find = (list, key, id) => data[list].find(r => r[key] === id), rows = [];
  const row = (label, actual, expected) => {assert.deepEqual(actual, expected, label); rows.push(label);};
  row('clock is a Wednesday', zone.weekday(CLOCK), 'wed');
  row('plan now', [membership.planAt(data, now), data.agreement.promotion.monthly_cents, data.agreement.promotion.from, data.agreement.promotion.through,
    data.agreement.promotion.lost_on, data.agreement.promotion.ended_on], ['all_clubs', 2799, '2025-03-12', '2026-12-31', null, null]);
  const owen = find('household', 'member_id', 'mbr-owen'), isla = find('household', 'member_id', 'mbr-isla');
  row('add-ons', [owen.kind, owen.access, owen.added_on, isla.kind, isla.birth_date, isla.access, isla.home_club_id, isla.added_on, zone.ageOn(isla.birth_date, CLOCK)],
    ['adult', 'all_clubs', '2025-06-14', 'teen', '2011-05-14', 'home_club', HOME, '2026-08-10', 15]);
  row('$57.97 now and on 2026-12-05', [pricing.monthlyTotal(data, CLOCK), pricing.total(pricing.duesLines(data, '2026-12-05'))], [5797, 5797]);
  row('price book', ['home_club', 'all_clubs', 'addon'].map(p => [p, pricing.bookPrice(data, p, '2025-12-31'), pricing.bookPrice(data, p, CLOCK), pricing.bookPrice(data, p, '2027-01-01')]),
    [['home_club', 1999, 1999, 1999], ['all_clubs', 3099, 3299, 3599], ['addon', 1499, 1499, 1499]]);
  row('price notices', [zone.localDate(find('price_notices', 'notice_id', 'pcn-allclubs-2026').noticed_at), find('price_notices', 'notice_id', 'pcn-allclubs-2027').noticed_at],
    ['2025-11-14', '2026-11-10T08:00:00-07:00']);
  row('$65.97 from 2027-01-05', pricing.total(pricing.duesLines(data, '2027-01-05')), 6597);
  row('cards', ['pm-mc-8812', 'pm-dc-4410', 'pm-cc-1009'].map(id => find('cards', 'method_id', id)).map(k => [k.method_id, k.is_default, c.cardExpired(k, now)]),
    [['pm-mc-8812', true, false], ['pm-dc-4410', false, false], ['pm-cc-1009', false, true]]);
  const last = find('charges', 'charge_id', 'chg-20261105');
  row('standing', [membership.standing(data, now).balance_cents, last.amount_cents, last.state, last.receipt_id], [0, 5797, 'paid', 'rcp-20261105']);
  const frz = find('freezes', 'freeze_id', 'frz-nadia-20260605');
  row('2026 freeze', [frz.kind, frz.cycles, frz.state, ['chg-20260605', 'chg-20260705'].map(id => find('charges', 'charge_id', id).amount_cents), freeze.cap(data, '2026')],
    ['standard', 2, 'completed', [1000, 1000], {year:2026, used:2, left:1}]);
  row('open items', [data.cancellations.filter(x => x.state === 'pending').length, data.plan_changes.filter(p => p.state === 'scheduled').length,
    data.freezes.filter(f => f.state === 'scheduled').length, data.charges.filter(k => k.state === 'declined').length,
    data.passes.filter(p => p.state !== 'cancelled' && p.visit_date >= '2026-12-05' && p.visit_date < '2027-01-05').length], [0, 0, 0, 0, 0]);
  const pkg = find('pt_packages', 'package_id', 'ptp-nadia-20260820'), pts = find('pt_sessions', 'session_id', 'pts-nadia-20261124');
  row('PT package', [pkg.size, pkg.expires_on, pkg.state, pt.counts(data, pkg.package_id)], [8, '2026-12-18', 'active', {used:4, booked:1, available:3}]);
  row('booked session', [pts.start, pts.end, pts.trainer_id, pts.club_id, pts.state, pts.ics_sequence],
    ['2026-11-24T18:00:00-07:00', '2026-11-24T19:00:00-07:00', 'trn-marisol', HOME, 'booked', 0]);
  const marisol = find('trainers', 'trainer_id', 'trn-marisol');
  row('slots', [marisol.weekly, !!pt.slotOf(data, 'slot-trn-marisol-202612151800'), !!pt.slotOf(data, 'slot-trn-marisol-202612211800')],
    [[{weekday:'mon', times:['18:00']}, {weekday:'tue', times:['18:00']}, {weekday:'thu', times:['18:00']}, {weekday:'sat', times:['09:00']}], true, true]);
  const riverside = find('clubs', 'club_id', HOME);
  row('Riverside hours', [riverside.weekly.mon, riverside.weekly.sat], [{open:'05:00', close:'23:00'}, {open:'07:00', close:'21:00'}]);
  const hc = id => find('hours_changes', 'change_id', id);
  row('Eastgate closure', [hc('hrs-eastgate-20261207').kind, hc('hrs-eastgate-20261207').from, hc('hrs-eastgate-20261207').to, hc('hrs-eastgate-20261207').created_at],
    ['closure', '2026-12-07', '2026-12-20', '2026-11-12T10:00:00-07:00']);
  row('holiday entries', ['hrs-all-20261126', 'hrs-all-20261225'].map(id => [hc(id).kind, hc(id).open, hc(id).holiday.source_id]),
    [['hours', '08:00', 'opm-federal-holidays'], ['closure', null, 'opm-federal-holidays']]);
  row('ten November visits', data.checkins.filter(k => k.member_id === HOLDER && k.outcome === 'admitted' && zone.localDate(k.at) >= '2026-11-01' &&
    zone.parse(k.at) <= now).length, 10);
  const down = quotes.build('downgrade', data, {}, now);
  row('W1 downgrade quote', [down.effective_on, down.monthly_after_cents, down.promotion_ends, down.addons_ending.map(a => a.member_id).sort(), down.passes_lost.per_cycle],
    ['2026-12-05', 1999, '2026-12-05', ['mbr-isla', 'mbr-owen'], 4]);
  const trip = quotes.build('freeze_request', data, {start:'2027-01-05', cycles:2, kind:'standard'}, now);
  row('W2 trip quote', [trip.fees, trip.annual_fee_inside, trip.last_frozen_day, trip.resume_on, trip.monthly_after_cents, trip.cap, trip.addons_affected.map(a => a.member_id).sort()],
    [[{date:'2027-01-05', cents:1000}, {date:'2027-02-05', cents:1000}], [{date:'2027-02-01', cents:4500}], '2027-03-04', '2027-03-05', 6597, {year:2027, used:0, left:3},
      ['mbr-isla', 'mbr-owen']]);
  row('W3 effective date', calendar.billingDateOnOrAfter(data, zone.addDays(CLOCK, 30)), '2027-01-05');
  if (defaultSeed) {
    const old = find('pt_packages', 'package_id', 'ptp-nadia-20250210');
    row('PT 2025 package', [old.size, old.expires_on, old.state, old.forfeited_count], [12, '2025-08-09', 'expired', 2]);
    const march = find('charges', 'charge_id', 'chg-20260305'), pay = march && data.payments.find(p => p.payment_id === march.payment_ids[0]);
    row('March 2026 decline', [march.attempts.map(a => [a.attempt, zone.localDate(a.at), a.outcome]), march.state, zone.localDate(pay.at), pay.method_id],
      [[[1, '2026-03-05', 'declined'], [2, '2026-03-10', 'declined']], 'collected', '2026-03-16', 'pm-dc-4410']);
    row('March 2026 refused check-in', data.checkins.some(k => zone.localDate(k.at) === '2026-03-15' && k.reason === 'suspended_past_due'), true);
    row('annual fees', ['2025-02-01', '2026-02-01'].map(d => data.charges.filter(k => k.kind === 'annual_fee' && k.date === d && k.state !== 'declined').length), [1, 1]);
    const postings = data.charges.filter(k => (k.kind === 'dues' || k.kind === 'freeze_fee') && k.date >= '2025-01-05' && k.date <= '2026-11-05');
    row('23 monthly postings', [postings.length, postings.filter(k => k.kind === 'freeze_fee').length], [23, 2]);
  }
  return rows;
}

module.exports = {checkPinned, CLOCK};
if (require.main === module) {
  const rel = process.argv[2] || 'fixtures/minimal.json', data = JSON.parse(fs.readFileSync(path.resolve(root, rel), 'utf8'));
  const defaultSeed = path.resolve(root, rel) === path.resolve(root, SEEDS.default.file);
  const rows = checkPinned(data, {defaultSeed});
  let written = '';
  if (defaultSeed) {
    const ex = require('./gen/examples.cjs').check(data);
    if (ex.failed) throw new Error(ex.failed + ' pinned rows with a write or an event fail: ' + ex.failures.map(f => f.row + ' (' + f.error + ')').join('; '));
    written = ' and ' + ex.passed + ' rows with a write or an event';
  }
  console.log('PASS ' + rows.length + ' pinned facts' + written + ' hold on ' + rel + ' at ' + CLOCK);
}
