'use strict';
// The ordered log of the dataset: Nadia Brennan's account from 2024-09-05 (records from 2025-01-01) to the end of the
// window, as hand-written storyline entries (the upgrade, the add-ons, the price notices, the reversed cancellation of
// December 2025, the March 2026 decline, the June-July 2026 freeze, both PT packages, the guest passes, the designed
// refusals and every record behind the pinned facts) and RNG routine entries (desk scans, announcements, session-note
// topics). Member actions go through the portal's write tools, desk scans, postings and club, trainer and guest decisions
// are events, and the records no operation creates are seeded-direct inserts, none after the default clock.
const assert = require('node:assert/strict');
const c = require('../../src/common.cjs');
const access = require('../../src/engines/access.cjs');
const calendar = require('../../src/engines/calendar.cjs');
const {zone, ids, money} = c;
const {rng} = require('./rng.cjs');
const {Engine} = require('./engine.cjs');
const catalog = require('./catalog.cjs');
const {T, midnight, hhmm, toMin, HOME} = catalog;

const DEFAULT_CLOCK = '2026-11-18T09:00:00-07:00', END_CLOCK = '2026-12-31T21:00:00-07:00';
const NADIA = 'mbr-nadia', OWEN = 'mbr-owen', ISLA = 'mbr-isla';
const OWEN_SPEC = {name:'Owen Brennan', birth_date:'1986-02-27', access:'all_clubs', person_id:'person-owen'};
const ISLA_SPEC = {name:'Isla Brennan', birth_date:'2011-05-14', access:'home_club', person_id:'person-isla'};
const FREEZE = {start:'2026-06-05', resume:'2026-08-05'};
const MARISOL = 'trn-marisol';

// ---- PT: both packages, every booking with its outcome -----------------------------------------------------------------
// [booked on, session date, time, outcome, outcome instant]. Outcomes: completed (the rule at the end), cancelled (her
// cancel 24 h or more ahead), late (her late cancel with accept_forfeit), trainer (pt.trainer_cancelled), club (the
// storm closure), booked (still booked at the default clock).
const PT_2025 = [
  ['2025-02-11', '2025-02-13', '18:00', 'completed'], ['2025-02-18', '2025-02-25', '18:00', 'completed'], ['2025-03-04', '2025-03-13', '18:00', 'completed'],
  ['2025-03-20', '2025-03-25', '18:00', 'cancelled', '2025-03-22T10:00'], ['2025-03-27', '2025-04-03', '18:00', 'completed'],
  ['2025-04-08', '2025-04-17', '18:00', 'club'], ['2025-04-18', '2025-04-22', '18:00', 'completed'],
  ['2025-05-01', '2025-05-10', '09:00', 'trainer', '2025-05-09T15:00'], ['2025-05-12', '2025-05-15', '18:00', 'completed'],
  ['2025-05-22', '2025-05-27', '18:00', 'late', '2025-05-27T09:00'], ['2025-06-02', '2025-06-05', '18:00', 'completed'],
  ['2025-06-24', '2025-07-03', '18:00', 'cancelled', '2025-06-30T20:00'], ['2025-07-08', '2025-07-15', '18:00', 'completed'],
  ['2025-07-22', '2025-07-31', '18:00', 'completed']
];
const PT_2026 = [
  ['2026-08-21', '2026-08-27', '18:00', 'completed'], ['2026-09-09', '2026-09-15', '18:00', 'completed'],
  ['2026-09-14', '2026-09-24', '18:00', 'trainer', '2026-09-24T13:00'], ['2026-09-30', '2026-10-06', '18:00', 'completed'],
  ['2026-10-22', '2026-10-29', '18:00', 'completed'], ['2026-11-10', '2026-11-24', '18:00', 'booked']
];
// After the default clock (examples/schedule.json): her bookings of the sessions left before the 8-pack expires.
const PT_AFTER = [['2026-11-24T12:30', '2026-11-30', '18:00'], ['2026-11-24T12:35', '2026-12-10', '18:00'], ['2026-12-01T12:30', '2026-12-15', '18:00']];
const FOCUS = ['goblet squats and hip hinges', 'single-leg balance work', 'shoulder mobility', 'deadlift setup', 'core bracing', 'push-up progressions',
  'kettlebell swings', 'split squats', 'rowing technique', 'thoracic mobility', 'step-ups', 'farmer carries', 'sled pushes on the turf', 'landmine presses'];

// ---- guest passes ------------------------------------------------------------------------------------------------------
const GUESTS = {maya:['Maya Torres', '1990-04-12'], daniel:['Daniel Okoro', '1987-11-03'], hannah:['Hannah Lindqvist', '1995-02-20'],
  marcus:['Marcus Bell', '1983-08-30'], sofia:['Sofia Ramirez', '1999-12-05'], ethan:['Ethan Clarke', '1992-06-18'], grace:['Grace Whitaker', '1978-01-25'],
  leo:['Leo Fischer', '1989-09-09'], priya:['Priya Shah', '1999-06-02']};
// [issued at, host, guest, visit date, club, outcome, host scan time, outcome instant]. used: the host's desk scan, then
// the guest's visit 10 minutes later (a first visit signs the waiver at the desk); refused_then_used: the guest arrives
// before the host has scanned; cancelled: her cancel before the date; expired: nobody came.
const PASSES = [
  ['2025-03-17T20:10', NADIA, 'maya', '2025-03-22', HOME, 'used', '09:40'],
  ['2025-04-06T19:45', NADIA, 'daniel', '2025-04-12', HOME, 'used', '10:05'],
  ['2025-04-27T18:30', NADIA, 'maya', '2025-05-03', 'club-summit', 'used', '09:20'],
  ['2025-05-18T20:00', NADIA, 'hannah', '2025-05-24', HOME, 'cancelled', null, '2025-05-22T18:30'],
  ['2025-06-15T09:30', OWEN, 'grace', '2025-06-21', HOME, 'used', '10:00'],
  ['2025-07-13T21:05', OWEN, 'leo', '2025-07-19', 'club-northfield', 'refused_then_used', '09:55'],
  ['2025-08-10T19:15', NADIA, 'hannah', '2025-08-16', HOME, 'used', '09:10'],
  ['2025-09-07T20:20', NADIA, 'marcus', '2025-09-13', HOME, 'expired'],
  ['2025-10-05T18:50', NADIA, 'maya', '2025-10-11', 'club-lakeview', 'used', '10:15'],
  ['2025-11-02T09:45', OWEN, 'leo', '2025-11-08', HOME, 'used', '10:20'],
  ['2026-01-10T19:30', NADIA, 'sofia', '2026-01-17', HOME, 'cancelled', null, '2026-01-15T07:45'],
  ['2026-02-08T20:00', NADIA, 'sofia', '2026-02-14', HOME, 'used', '09:30'],
  ['2026-04-12T18:40', NADIA, 'ethan', '2026-04-18', 'club-westbrook', 'used', '09:50'],
  ['2026-05-03T19:10', OWEN, 'grace', '2026-05-09', HOME, 'used', '09:40'],
  ['2026-08-16T20:30', NADIA, 'daniel', '2026-08-22', HOME, 'expired'],
  ['2026-09-13T19:05', NADIA, 'hannah', '2026-09-19', HOME, 'used', '09:35'],
  ['2026-10-10T18:20', OWEN, 'leo', '2026-10-17', 'club-foothills', 'cancelled', null, '2026-10-15T20:10'],
  ['2026-11-08T19:40', NADIA, 'ethan', '2026-11-14', HOME, 'used', '09:15'],
  ['2026-11-18T12:00', NADIA, 'priya', '2026-12-12', HOME, 'used', '09:58', null, 'evt-4109']
];

// ---- explicit desk scans: the designed refusals and the scans the storyline needs --------------------------------------
// [member, date, time, club, expected reason or null (admitted), event_id or null].
const REFUSALS = [
  [NADIA, '2025-02-22', '10:15', 'club-northfield', 'club_not_on_plan'], [NADIA, '2025-04-17', '06:00', HOME, 'club_closed'],
  [OWEN, '2025-12-25', '09:30', HOME, 'club_closed'], [NADIA, '2026-03-15', '08:10', HOME, 'suspended_past_due'],
  [OWEN, '2026-06-13', '09:20', HOME, 'frozen'], [NADIA, '2026-06-20', '08:45', HOME, 'frozen'], [OWEN, '2026-07-11', '10:05', 'club-northfield', 'frozen'],
  [ISLA, '2026-08-27', '20:15', HOME, 'outside_access_hours'], [ISLA, '2026-09-17', '20:40', HOME, 'outside_access_hours'],
  [ISLA, '2026-10-08', '20:30', HOME, 'outside_access_hours'], [ISLA, '2026-10-30', '20:05', HOME, 'outside_access_hours'],
  [ISLA, '2026-11-18', '20:30', HOME, 'outside_access_hours', 'evt-4101'], [OWEN, '2026-12-09', '07:10', 'club-eastgate', 'club_closed']
];
// Nadia's November 2026 scans up to the clock (exactly 10, all admitted) and two of Owen's, as in the minimal fixture.
const NOVEMBER = [[NADIA, '2026-11-02', '06:10'], [NADIA, '2026-11-03', '06:05'], [NADIA, '2026-11-04', '17:45'], [NADIA, '2026-11-06', '06:20'],
  [OWEN, '2026-11-07', '10:00'], [NADIA, '2026-11-08', '08:30'], [NADIA, '2026-11-10', '06:15'], [NADIA, '2026-11-12', '17:30'], [NADIA, '2026-11-14', '09:15'],
  [OWEN, '2026-11-14', '10:30', 'club-eastgate'], [NADIA, '2026-11-16', '06:10'], [NADIA, '2026-11-18', '06:20']];

// ---- routine scans: visit chances per weekday, clubs and hour windows (hand-set weights) -------------------------------
const RATES = {[NADIA]:{wk:0.68, sat:0.55, sun:0.35}, [OWEN]:{wk:0.42, sat:0.6, sun:0.3}, [ISLA]:{wk:0.36, sat:0.45, sun:0.25}};
const WINDOWS = {
  [NADIA]:{wk:[[[330, 450], 5], [[720, 780], 1], [[1035, 1170], 4]], we:[[[450, 690], 7], [[900, 1050], 3]]},
  [OWEN]:{wk:[[[360, 450], 3], [[1080, 1260], 7]], we:[[[480, 720], 6], [[840, 1020], 4]]},
  [ISLA]:{wk:[[[930, 1140], 1]], we:[[[540, 960], 1]]}
};
const NADIA_CLUBS = [[HOME, 78], ['club-eastgate', 5], ['club-northfield', 5], ['club-summit', 4], ['club-westbrook', 3], ['club-lakeview', 3], ['club-foothills', 2]];
const OWEN_CLUBS = [[HOME, 60], ['club-northfield', 25], ['club-union', 10], ['club-eastgate', 5]];

function build(root, {fixture, text, sources, binding}) {
  const clockDate = zone.localDate(DEFAULT_CLOCK);
  const {data, catalog:cat} = catalog.account(fixture, text);
  const E = new Engine(data, binding);
  const stats = {routine:{planned:0, recorded:0, skipped:{}}, designed:{admitted:0, refused:0}};
  const at = (date, time) => zone.atLocal(date, time);
  const inst = s => (s.length === 16 ? zone.atLocal(s.slice(0, 10), s.slice(11)) : zone.parse(s));

  // ---- seeded-direct records, one entry per kind and local date ------------------------------------------------------
  const groups = new Map();
  const direct = (kind, list, key, when, record) => {
    const date = zone.localDate(when), g = groups.get(kind + '|' + date) || {kind, list, key, at:zone.parse(midnight(date)), records:[]};
    g.records.push(record);
    g.at = Math.max(g.at, zone.parse(when));
    groups.set(kind + '|' + date, g);
  };
  for (const k of cat.clubs) direct('club', 'clubs', 'club_id', midnight(k.opened_on), k);
  for (const p of cat.plans) direct('plan', 'plans', 'plan_id', midnight('2024-01-01'), p);
  for (const p of cat.prices) direct('price', 'price_book', 'price_id', midnight(p.effective_from), p);
  for (const t of cat.trainers) direct('trainer', 'trainers', 'trainer_id', midnight(t.since), t);
  for (const k of cat.cards) direct('card', 'cards', 'method_id', midnight(k.added_on), k);
  const index = sources.price_index.filter(r => (r.period >= '2025-01' || r.period === '2024-09') && r.released_on <= clockDate);
  for (const r of index) direct('price_index', 'price_index', 'index_id', midnight(r.released_on), r);
  for (const r of sources.market_facts.filter(x => x.published_on <= clockDate)) direct('market_fact', 'market_facts', 'fact_id', midnight(r.published_on), r);
  for (const a of catalog.announcements(cat.clubs, text, clockDate, sources.holidays)) direct('announcement', 'announcements', 'announcement_id', a.posted_at, a);
  for (const [id, size, days, bought] of [['ptp-nadia-20250210', 12, 180, '2025-02-10'], ['ptp-nadia-20260820', 8, 120, '2026-08-20']]) {
    direct('pt_package', 'pt_packages', 'package_id', midnight(bought), {package_id:id, size, valid_days:days, purchased_on:bought, expires_on:zone.addDays(bought, days),
      state:'active', closed_at:null, forfeited_count:0});
  }
  for (const g of groups.values()) {
    if (g.at > zone.parse(DEFAULT_CLOCK)) throw new Error('A seeded-direct insert after the default clock: ' + g.kind);
    E.push(g.at, 'direct ' + g.kind, t => E.direct(g.kind, t, d => {
      d[g.list].push(...structuredClone(g.records));
      return g.records.map(r => r[g.key]);
    }));
  }

  // ---- hours changes (events of the club) -------------------------------------------------------------------------------
  for (const h of catalog.hoursChanges(sources.holidays, cat.clubs, text)) {
    E.push(zone.parse(h.at), 'hours ' + h.id, t => {
      E.event('club.hours_changed', h.payload, t, h.event_id);
      assert.ok(E.data.hours_changes.some(x => x.change_id === h.id), 'hours change ' + h.id);
    });
  }

  // ---- membership, billing and the storyline ------------------------------------------------------------------------------
  const quoted = (quoteTool, quoteArgs, writeTool, writeArgs, t) => {
    const q = E.read(quoteTool, quoteArgs, t);
    return E.tool(writeTool, {...writeArgs, quote_id:q.quote_id}, t);
  };
  E.push(at('2025-03-12', '10:20'), 'upgrade', t => {
    const r = quoted('plan.quote', {kind:'upgrade'}, 'plan.change', {kind:'upgrade'}, t);
    assert.equal(r.charge_id, 'chg-20250312-upgrade');
    assert.equal(E.data.charges.find(x => x.charge_id === r.charge_id).amount_cents, 619, 'upgrade proration 619');
  });
  for (const [when, spec, cents] of [['2025-06-14T11:05', OWEN_SPEC, 1049], ['2026-08-10T18:40', ISLA_SPEC, 1257]]) {
    E.push(inst(when), 'add ' + spec.name, t => {
      const r = quoted('plan.quote', {kind:'add_member', member:spec}, 'household.add', {member:spec}, t);
      assert.equal(E.data.charges.find(x => x.charge_id === r.charge_id).amount_cents, cents, spec.name + ' proration');
    });
  }
  E.push(at('2025-11-14', '10:00'), 'price notice 2026', t => {
    const [a, b] = ['cpi-serf01-202409', 'cpi-serf01-202509'].map(id => E.data.price_index.find(r => r.index_id === id));
    assert.ok(a && b, 'the CPI basis records are loaded');
    E.event('price.change_notice', {notice_id:'pcn-allclubs-2026', plan:'all_clubs', new_monthly_cents:3299, effective_from:'2026-01-01',
      basis:{source_id:'bls-cpi-serf01', series_id:'CUUR0000SERF01', period:'2025-09', base_period:'2024-09', index_ids:[a.index_id, b.index_id],
        change_tenths_pct:money.changeTenthsPct(a.value_milli, b.value_milli)}}, t);
  });
  E.push(zone.parse('2026-11-10T08:00:00-07:00'), 'evt-4104', t => E.event('price.change_notice',
    {notice_id:'pcn-allclubs-2027', plan:'all_clubs', new_monthly_cents:3599, effective_from:'2027-01-01'}, t, 'evt-4104'));
  let cxl = null;
  E.push(at('2025-12-03', '19:30'), 'cancel request', t => {
    cxl = quoted('cancel.quote', {}, 'cancel.request', {}, t);
    assert.equal(cxl.effective_on, '2026-01-05');
  });
  E.push(at('2025-12-10', '08:15'), 'cancel reverse', t => E.tool('cancel.reverse', {id:cxl.cancellation_id}, t));
  E.push(at('2026-05-14', '19:20'), 'freeze request', t => {
    const args = {start:FREEZE.start, cycles:2, kind:'standard'};
    const r = quoted('freeze.quote', args, 'freeze.request', args, t);
    assert.equal(r.freeze_id, 'frz-nadia-20260605');
  });
  // Postings at 03:00 on every billing date and the annual fees at 03:10; March 2026 declines twice and is paid on 03-16.
  for (let d = '2025-01-05'; d <= '2026-12-05'; d = zone.addMonths(d, 1)) {
    const date = d, evt = date === '2026-12-05' ? 'evt-4102' : null, outcome = date === '2026-03-05' || date === '2026-12-05' ? 'declined' : 'paid';
    E.push(at(date, '03:00'), 'dues ' + date, t => E.event('dues.charged', {billing_date:date, attempt:1, outcome}, t, evt));
  }
  E.push(at('2026-03-10', '03:00'), 'dues retry', t => E.event('dues.charged', {billing_date:'2026-03-05', attempt:2, outcome:'declined'}, t));
  E.push(at('2026-03-16', '12:40'), 'pay March', t => E.tool('billing.pay', {amount_cents:4298, method_id:'pm-dc-4410'}, t));
  E.push(at('2026-12-06', '09:30'), 'pay December', t => E.tool('billing.pay', {amount_cents:5797, method_id:'pm-dc-4410'}, t));
  for (const f of ['2025-02-01', '2026-02-01']) E.push(at(f, '03:10'), 'annual fee ' + f, t => E.event('annual_fee.charged', {fee_date:f, attempt:1, outcome:'paid'}, t));

  // ---- explicit desk scans --------------------------------------------------------------------------------------------
  const busy = new Set(), key = (m, d) => m + '|' + d;
  const scan = (member, date, time, club, expect, eventId = null) => {
    busy.add(key(member, date));
    E.push(at(date, time), 'scan ' + member + ' ' + date, t => {
      const checkin_id = eventId === 'evt-4101' ? 'chk-isla-20261118' : ids.dated(E.data, 'chk', ids.memberKey(member), zone.iso(t));
      E.event('checkin.recorded', {checkin_id, member_id:member, club_id:club}, t, eventId);
      const k = E.data.checkins.find(x => x.checkin_id === checkin_id);
      assert.equal(k.reason, expect, 'designed scan ' + checkin_id + ' gives ' + (expect || 'admitted') + ', not ' + (k.reason || 'admitted'));
      stats.designed[expect ? 'refused' : 'admitted']++;
    });
  };
  for (const [m, d, time, club, reason, evt] of REFUSALS) scan(m, d, time, club, reason, evt || null);
  for (const [m, d, time, club] of NOVEMBER) scan(m, d, time, club || HOME, null);
  for (let d = '2026-11-01'; d <= clockDate; d = zone.addDays(d, 1)) busy.add(key(NADIA, d));

  // ---- PT: bookings, cancellations, completions and the trainer's notes ----------------------------------------------------
  const sessionId = date => 'pts-nadia-' + date.replace(/-/g, '');
  const ptRows = [...PT_2025.map(r => ['ptp-nadia-20250210', ...r]), ...PT_2026.map(r => ['ptp-nadia-20260820', ...r])];
  // Each note follows on from the package's previous note: a repeated plan keeps both items, any other plan carries the
  // newer item over and adds one.
  const lastNote = new Map();
  for (const [pkg, booked, date, time, outcome, when] of ptRows) {
    const id = sessionId(date), start = at(date, time), slot = ids.slotId(MARISOL, start);
    E.push(at(booked, '12:30'), 'book ' + id, t => {
      const r = E.tool('pt.book', {id:slot, package_id:pkg}, t);
      assert.equal(r.session_id, id);
    });
    if (outcome === 'cancelled' || outcome === 'late') {
      E.push(inst(when), 'cancel ' + id, t => E.tool('pt.cancel', outcome === 'late' ? {id, accept_forfeit:true} : {id}, t));
    } else if (outcome === 'trainer') {
      E.push(inst(when), 'trainer cancels ' + id, t => E.event('pt.trainer_cancelled', {session_id:id}, t));
    } else if (outcome === 'completed') {
      scan(NADIA, date, hhmm(toMin(time) - 10), HOME, null);
      const r = rng('note|' + id), drawn = r.shuffle(FOCUS), prev = lastNote.get(pkg);
      const focus = !prev ? drawn.slice(0, 2) : prev.next_time === 'repeat the same plan' ? prev.worked_on.slice()
        : [prev.worked_on[1], drawn.find(x => !prev.worked_on.includes(x))];
      const facts = {member:'Nadia', worked_on:focus,
        next_time:r.pick(['add a little load', 'slow the tempo', 'more rest between sets', 'repeat the same plan', 'a short warm-up on the bike first'])};
      if (prev) facts.last_plan = prev.next_time;
      lastNote.set(pkg, facts);
      const t = text.brief('session:' + id + ':note', {record_id:id, kind:'session', words:[25, 45], max_chars:800,
        about:'The short note Marisol Vega, the member\'s trainer, types after a completed personal-training session, to Nadia in the first person. ' +
          'The view already shows the trainer, the date and the session number: no self-introduction, date, package or session number and no signature. ' +
          (prev ? 'Follow on from last time\'s plan (last_plan), then say ' : 'Say ') + 'what you worked on and give a goal for next time.', facts});
      const end = start + 60 * zone.MINUTE;
      E.push(end, 'note ' + id, tt => E.direct('pt_session', tt, d => {
        const s = d.pt_sessions.find(x => x.session_id === id);
        assert.equal(s.state, 'completed', id + ' is completed when its note is added');
        s.note = t.text;
        return [id];
      }));
    }
  }
  for (const [when, date, time] of PT_AFTER) {
    const id = sessionId(date), slot = ids.slotId(MARISOL, at(date, time));
    E.push(inst(when), 'book ' + id, t => assert.equal(E.tool('pt.book', {id:slot}, t).session_id, id));
    scan(NADIA, date, hhmm(toMin(time) - 10), HOME, null);
  }
  E.push(zone.parse('2026-11-23T19:40:00-07:00'), 'evt-4106', t => E.event('pt.trainer_cancelled', {session_id:'pts-nadia-20261124'}, t, 'evt-4106'));

  // ---- guest passes --------------------------------------------------------------------------------------------------
  for (const [issued, host, g, visit, club, outcome, scanTime, when, visitEvent] of PASSES) {
    const [name, birth] = GUESTS[g], ref = {pass_id:null};
    E.push(inst(issued), 'pass ' + visit, t => {
      const args = {guest:{name, birth_date:birth}, visit_date:visit, club_id:club};
      if (host !== NADIA) args.host_member_id = host;
      ref.pass_id = E.tool('guests.issue', args, t).pass_id;
    });
    if (outcome === 'cancelled') E.push(inst(when), 'cancel pass ' + visit, t => E.tool('guests.cancel', {id:ref.pass_id}, t));
    if (outcome === 'used' || outcome === 'refused_then_used') {
      const hostKey = ids.memberKey(host), scanAt = at(visit, scanTime), checkinId = 'chk-' + hostKey + '-' + visit.replace(/-/g, '');
      if (!(host === NADIA && visit === '2026-11-14')) scan(host, visit, scanTime, club, null);
      if (outcome === 'refused_then_used') {
        E.push(scanAt - 5 * zone.MINUTE, 'guest early ' + visit, t => {
          E.event('guest.visit_recorded', {pass_id:ref.pass_id, host_checkin_id:checkinId}, t);
          assert.equal(E.data.passes.find(p => p.pass_id === ref.pass_id).attempts.slice(-1)[0].reason, 'host_not_checked_in');
        });
      }
      E.push(scanAt + (visitEvent ? 7 : 10) * zone.MINUTE, 'guest visit ' + visit, t => {
        const first = !E.data.guests.some(x => x.name === name && x.waiver === 'on_file');
        E.event('guest.visit_recorded', first ? {pass_id:ref.pass_id, host_checkin_id:checkinId, waiver_signed_at_desk:true}
          : {pass_id:ref.pass_id, host_checkin_id:checkinId}, t, visitEvent || null);
        assert.equal(E.data.passes.find(p => p.pass_id === ref.pass_id).state, 'used', ref.pass_id + ' used');
      });
    }
  }

  // ---- routine desk scans, planned day by day with a stream per day ---------------------------------------------------------
  const clubsById = new Map(cat.clubs.map(k => [k.club_id, k]));
  const window = (member, D, r, club) => {
    const wd = zone.weekday(D), we = wd === 'sat' || wd === 'sun', weekly = clubsById.get(club).weekly;
    const day = weekly ? weekly[wd] : {open:'06:00', close:'21:00'};
    let [lo, hi] = r.weighted(WINDOWS[member][we ? 'we' : 'wk']);
    lo = Math.max(lo, toMin(day.open) + 10);
    hi = Math.min(hi, toMin(day.close) - 45);
    return hi >= lo ? hhmm(5 * Math.floor(r.int(lo, hi) / 5)) : null;
  };
  const chooseClub = (member, D, r) => {
    if (member === ISLA) return HOME;
    if (member === OWEN) return r.weighted(OWEN_CLUBS);
    if (D <= '2025-03-12') return HOME;
    return D >= '2026-10-01' && r.chance(0.02) ? 'club-mesa' : r.weighted(NADIA_CLUBS);
  };
  const routine = (member, club, t) => {
    const r = access.evaluate(E.data, member, club, zone.iso(t));
    if (r.outcome !== 'admitted') { stats.routine.skipped[r.reason] = (stats.routine.skipped[r.reason] || 0) + 1; return; }
    E.event('checkin.recorded', {checkin_id:ids.dated(E.data, 'chk', ids.memberKey(member), zone.iso(t)), member_id:member, club_id:club}, t);
    stats.routine.recorded++;
  };
  for (let D = '2025-01-01'; D <= '2026-12-31'; D = zone.addDays(D, 1)) {
    const day = D;
    E.push(at(day, '00:00'), 'plan ' + day, () => {
      const r = rng('checkins|' + day), wd = zone.weekday(day), kind = wd === 'sat' ? 'sat' : wd === 'sun' ? 'sun' : 'wk';
      for (const member of [NADIA, OWEN, ISLA]) {
        const go = r.next(), clubDraw = rng('club|' + member + '|' + day), timeDraw = rng('time|' + member + '|' + day);
        const since = member === OWEN ? '2025-06-15' : member === ISLA ? '2026-08-11' : '2025-01-01';
        if (day < since || busy.has(key(member, day)) || (day >= FREEZE.start && day < FREEZE.resume)) continue;
        if (go >= RATES[member][kind]) continue;
        const club = chooseClub(member, day, clubDraw), time = window(member, day, timeDraw, club);
        if (!time) continue;
        stats.routine.planned++;
        E.push(at(day, time), 'routine ' + member + ' ' + day, t => routine(member, club, t));
      }
    });
  }
  return {E, stats, index, DEFAULT_CLOCK, END_CLOCK};
}

module.exports = {build, DEFAULT_CLOCK, END_CLOCK, PASSES, REFUSALS, PT_2025, PT_2026, PT_AFTER, GUESTS, calendar};
