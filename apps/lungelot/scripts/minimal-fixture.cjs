'use strict';
// The hand-written smoke fixture: Nadia Brennan's account at 2026-11-18T09:00:00-07:00
// with the records the pinned facts need, written as an ordered list of dated steps. Each step first stores the time
// rules due at its instant (src/time-rules.cjs settle, as a handler would), then adds its records and the activity entry
// a handler would append, or a seeded-direct entry for the lists no operation creates (section 2.6). Amounts, quote
// tokens and notice texts come from the App's own engines and builders.
//   node apps/lungelot/scripts/minimal-fixture.cjs     writes fixtures/minimal.json, the in_club_or_mail variant,
//                                                     binding.json, clock.json and dataset.json expected_counts
// build({until, variant}) returns an earlier state (a prefix of the steps) for the tests; it writes nothing.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const c = require('../src/common.cjs');
const model = require('../src/model.cjs');
const {zone, ids, money} = c;
const root = path.resolve(__dirname, '..');
const CLOCK = '2026-11-18T09:00:00-07:00';
// The earlier states the tests may ask for: the 2026-03-08 DST state, before evt-4104 and before evt-4105.
const UNTIL = Object.freeze(['2026-03-01T00:00:00-07:00', '2026-11-09T00:00:00-07:00', '2026-11-11T00:00:00-07:00']);
const VARIANTS = Object.freeze(['in_club_or_mail']);
const ACCOUNT = 'acct-nadia', OWNER = 'person-nadia', HOLDER = 'mbr-nadia', HOME = 'club-riverside';
const MAX_BYTES = 100 * 1024;
const T = (date, time) => zone.iso(zone.atLocal(date, time));
const midnight = date => zone.iso(zone.startOfDay(date));
const VARIANT_CLAUSE = 'You may cancel this agreement by delivering written notice in person at any Lungelot club or by mail to the club address below. ' +
  'Cancellation takes effect on the first billing date at least 30 days after the club receives your notice.';
const ONLINE_CLAUSE = 'You may cancel this agreement online in the member portal, by mail to your home club or in person at any Lungelot club. ' +
  'Cancellation takes effect on the first billing date at least 30 days after we receive your request; no dues are charged on that date. ' +
  'You may reverse an online cancellation in the portal until the last club day.';

// ---- the account's own fields (not record lists) ----------------------------------------------------------------------
function account(variant) {
  return {
    account_id:ACCOUNT, owner_person_id:OWNER, schedule_horizon:'2026-12-31',
    profile:{person_id:OWNER, member_id:HOLDER, name:'Nadia Brennan', email:'nadia.brennan@mail.example', phone:'555-0142', birth_date:'1988-07-19',
      home_club_id:HOME, time_zone:'America/Denver'},
    agreement:{agreement_id:'agr-nadia', signed_on:'2024-09-05', member_since:'2024-09-05', enrollment:{fee_cents:2900, paid_on:'2024-09-05'},
      terms:{billing_day:5, annual_fee_cents:4500, annual_fee_date:'02-01', price_notice_days:30,
        freeze:{min_cycles:1, max_cycles:3, yearly_cap_cycles:3, lead_days:10, fee_cents:1000, medical_waiver:true, note_max_bytes:262144, note_max_count:3,
          note_mime_types:['application/pdf', 'image/png', 'image/jpeg']},
        past_due_grace_days:10, guests:{min_age:18, window_days:30},
        household:{max_addons:3, adult_min_age:18, teen_min_age:14, teen_max_age:17, teen_hours:{from:'06:00', to:'20:00'}},
        pt:{cancel_hours:24, book_min_hours:2, book_max_days:30, session_minutes:60}},
      cancellation:variant === 'in_club_or_mail' ? {method:'in_club_or_mail', notice_days:30, clause:VARIANT_CLAUSE, club_id:HOME}
        : {method:'online', notice_days:30, clause:ONLINE_CLAUSE, club_id:HOME},
      promotion:{promotion_id:'promo-allclubs-2799', plan_id:'all_clubs', monthly_cents:2799, from:'2025-03-12', through:'2026-12-31', lost_on:null, ended_on:null},
      text_ids:[]},
    membership:{plan_id:'all_clubs', periods:[{plan_id:'home_club', since:midnight('2024-09-05'), until:T('2025-03-12', '10:20')},
      {plan_id:'all_clubs', since:T('2025-03-12', '10:20'), until:null}], started_on:'2024-09-05', ended_on:null, suspended_since:null},
    ...Object.fromEntries(model.RECORD_LISTS.map(list => [list, []])), activity:[]
  };
}

// ---- App state records -----------------------------------------------------------------------------------------------
const week = (weekdays, weekend) => ({mon:weekdays, tue:weekdays, wed:weekdays, thu:weekdays, fri:weekdays, sat:weekend, sun:weekend});
const hrs = (open, close) => ({open, close});
// Invented areas: Kestrel Falls and three invented towns nearby, one invented postal code per club.
const AREAS = {'club-riverside':['Kestrel Falls', '80000'], 'club-union':['Kestrel Falls', '80060'], 'club-westbrook':['Kestrel Falls', '80061'],
  'club-eastgate':['Kestrel Falls', '80063'], 'club-oldmill':['Kestrel Falls', '80064'], 'club-northfield':['Kestrel Falls', '80067'],
  'club-cedar':['Kestrel Falls', '80068'], 'club-pinecrest':['Kestrel Falls', '80069'], 'club-summit':['Harrier Springs', '80072'],
  'club-mesa':['Harrier Springs', '80073'], 'club-foothills':['Merlin Ridge', '80075'], 'club-lakeview':['Osprey Bend', '80078']};
const CLUBS = [
  ['club-riverside', 'Riverside', '1140 Larkspur Avenue', '555-0110', week(hrs('05:00', '23:00'), hrs('07:00', '21:00')), '2012-04-14', ['pool', 'sauna', 'turf', 'cycling studio'],
    'Home club on the river path with a lap pool, a sauna and a turf lane for sled work.'],
  ['club-eastgate', 'Eastgate', '87 Quarry Road', '555-0111', week(hrs('05:00', '22:00'), hrs('07:00', '20:00')), '2014-09-06', ['basketball court', 'kids corner'],
    'Two-level club beside the Eastgate shopping center with a full-size court.'],
  ['club-northfield', 'Northfield', '2205 Prairie Lane', '555-0112', week(hrs('05:00', '22:00'), hrs('07:00', '20:00')), '2015-03-21', ['free weights', 'turf'],
    'Strength-focused club with long rows of racks and platforms.'],
  ['club-westbrook', 'Westbrook', '410 Mill Creek Drive', '555-0113', week(hrs('05:30', '22:00'), hrs('07:00', '19:00')), '2016-08-13', ['pool', 'group studio'],
    'Neighborhood club with a warm-water pool and a busy group studio.'],
  ['club-summit', 'Summit Park', '19 Summit Park Circle', '555-0114', week(hrs('05:00', '23:00'), hrs('06:00', '21:00')), '2017-05-20', ['climbing wall', 'sauna'],
    'Hillside club with a bouldering wall and long weekend hours.'],
  ['club-cedar', 'Cedar Hollow', '75 Hollow Bend', '555-0115', week(hrs('05:00', '21:00'), hrs('08:00', '18:00')), '2018-10-06', ['cardio deck'],
    'Compact club with a cardio deck overlooking the park.'],
  ['club-lakeview', 'Lakeview', '300 Shoreline Way', '555-0116', week(hrs('05:00', '22:00'), hrs('07:00', '20:00')), '2019-06-15', ['pool', 'cycling studio'],
    'Lakeside club with an indoor pool and a cycling studio.'],
  ['club-oldmill', 'Old Mill', '12 Granary Street', '555-0117', week(hrs('06:00', '22:00'), hrs('08:00', '20:00')), '2020-09-12', ['free weights'],
    'Club in a converted mill with exposed beams and a long free-weight floor.'],
  ['club-foothills', 'Foothills', '5600 Ridge Road', '555-0118', week(hrs('05:00', '23:00'), hrs('07:00', '21:00')), '2021-04-24', ['turf', 'recovery room'],
    'Club at the trailhead with a turf field and a recovery room.'],
  ['club-union', 'Union Square', '1 Union Square', '555-0119', week(hrs('05:00', '22:00'), hrs('07:00', '19:00')), '2022-02-19', ['group studio'],
    'Downtown club for lunchtime classes and short workouts.'],
  ['club-pinecrest', 'Pinecrest', '940 Pinecrest Avenue', '555-0120', week(hrs('05:30', '21:30'), hrs('07:00', '19:00')), '2023-07-29', ['pool', 'sauna'],
    'Family club with a pool and a quiet sauna.'],
  ['club-mesa', 'Mesa Ridge', '2700 Mesa Ridge Parkway', '555-0121', week(hrs('05:00', '22:00'), hrs('07:00', '20:00')), '2026-10-01', ['free weights', 'cardio deck'],
    'The newest club, opened October 1, 2026, with free weights and a cardio deck.']
].map(([club_id, name, line1, phone, weekly, opened_on, amenities, description]) => ({club_id, name,
  address:{line1, city:AREAS[club_id][0], region:'CO', postal:AREAS[club_id][1]}, phone, weekly, opened_on, description, amenities}));
const slots = (spec) => Object.entries(spec).map(([weekday, times]) => ({weekday, times}));
const TRAINERS = [
  ['trn-marisol', 'Marisol Vega', 'club-riverside', '2019-02-11', ['strength', 'mobility'], {mon:['18:00'], tue:['18:00'], thu:['18:00'], sat:['09:00']},
    [{date:'2026-12-03', time:'18:00', reason:'booked'}, {date:'2026-12-24', time:null, reason:'time_off'}]],
  ['trn-theo', 'Theo Marchetti', 'club-eastgate', '2020-01-13', ['conditioning'], {mon:['07:00'], wed:['07:00', '18:30'], fri:['07:00']}, []],
  ['trn-lena', 'Lena Okafor', 'club-northfield', '2018-05-07', ['powerlifting'], {tue:['06:30'], thu:['06:30', '17:30'], sat:['10:00']}, []],
  ['trn-sam', 'Sam Whitfield', 'club-westbrook', '2021-03-01', ['swimming', 'endurance'], {mon:['12:00'], wed:['12:00'], fri:['12:00']}, []],
  ['trn-joel', 'Joel Haddad', 'club-summit', '2017-09-18', ['climbing', 'mobility'], {tue:['19:00'], thu:['19:00'], sun:['10:00']}, []],
  ['trn-camila', 'Camila Reyes', 'club-cedar', '2022-06-06', ['weight loss', 'cardio'], {mon:['08:00'], wed:['08:00'], sat:['09:30']}, []],
  ['trn-ines', 'Ines Navarro', 'club-lakeview', '2023-01-09', ['rehabilitation', 'core'], {tue:['10:00'], thu:['10:00'], fri:['17:00']}, []],
  ['trn-grant', 'Grant Albrecht', 'club-oldmill', '2021-10-04', ['strength'], {mon:['17:30'], wed:['17:30'], sat:['11:00']}, []],
  ['trn-keiko', 'Keiko Tanabe', 'club-foothills', '2024-02-05', ['running', 'conditioning'], {tue:['07:00'], thu:['07:00'], sun:['08:00']}, []]
].map(([trainer_id, name, club_id, since, specialties, weekly, blocked]) => ({trainer_id, name, club_id, since,
  bio:name.split(' ')[0] + ' coaches ' + specialties.join(' and ') + ' at the ' + CLUBS.find(k => k.club_id === club_id).name + ' club.', specialties, weekly:slots(weekly), blocked}));
const PLANS = [
  {plan_id:'home_club', name:'Home Club', clubs:'home', passes_per_cycle:0, addons_allowed:false, description:'Access to your home club.'},
  {plan_id:'all_clubs', name:'All Clubs', clubs:'all', passes_per_cycle:4, addons_allowed:true, description:'Access to every Lungelot club, four guest passes per billing cycle and household add-ons.'}
];
const BASE_PRICES = [['home_club', 1999], ['all_clubs', 3099], ['addon', 1499]]
  .map(([plan_id, monthly_cents]) => ({price_id:ids.priceId(plan_id, '2024-01-01'), plan_id, monthly_cents, effective_from:'2024-01-01', notice_id:null}));
const CARDS = [
  {method_id:'pm-mc-8812', brand:'credit', last4:'8812', expires:'2028-03', is_default:true, declines:false, added_on:'2024-09-05'},
  {method_id:'pm-cc-1009', brand:'credit', last4:'1009', expires:'2026-09', is_default:false, declines:false, added_on:'2024-09-05'},
  {method_id:'pm-dc-4410', brand:'debit', last4:'4410', expires:'2027-11', is_default:false, declines:false, added_on:'2025-05-02'}
];
// Real figures, as stored in data/sources (scripts/fetch-anchors.cjs): the two CPI values the 2026 price notice names, with
// their BLS release dates, and the four published dues figures.
const CPI = [['202409', '2024-09', 159907, '2024-10-10'], ['202509', '2025-09', 169758, '2025-10-24']]
  .map(([ym, period, value_milli, released_on]) => ({index_id:'cpi-serf01-' + ym, source_id:'bls-cpi-serf01', series_id:'CUUR0000SERF01', period, value_milli, released_on}));
const MARKET = [['median_monthly_dues', 2024, 3800], ['average_monthly_dues', 2024, 6900], ['median_monthly_dues', 2023, 3000], ['average_monthly_dues', 2023, 6500]]
  .map(([measure, data_year, cents]) => ({fact_id:'mkt-' + measure + '-' + data_year, source_id:'hfa-consumer-report-2025', measure, data_year, cents, published_on:'2025-04-07'}));
const ANNOUNCEMENTS = [
  ['ann-mesa-20261001', 'club-mesa', T('2026-10-01', '08:00'), 'Mesa Ridge is open', 'Our twelfth club opened on Mesa Ridge Parkway today.'],
  ['ann-riverside-20261102', HOME, T('2026-11-02', '09:00'), 'Pool lanes for winter', 'From November the lap pool keeps two lanes for lap swimming before 8:00 AM on weekdays.'],
  ['ann-eastgate-20261112', 'club-eastgate', T('2026-11-12', '11:00'), 'Eastgate closes for floor work', 'Eastgate is closed from December 7 to December 20, 2026 while the main floor is replaced. All Clubs members are welcome at any other club.']
].map(([announcement_id, club_id, posted_at, title, body]) => ({announcement_id, club_id, posted_at, title, body}));

// ---- steps -------------------------------------------------------------------------------------------------------------
// direct(list, kind, date or instant, records): a seeded-direct insert; agent(at, fn) and event(at, party, fn, id): what a
// handler would store. fn(data, trace, at) returns {record_ids, change, detail}.
function steps() {
  const out = [];
  const direct = (kind, at, records) => out.push({at, type:'direct', kind, records});
  const agent = (at, fn) => out.push({at, type:'agent', fn});
  const event = (at, party, fn, id = null) => out.push({at, type:'event', party, fn, id});
  for (const club of CLUBS) direct('club', midnight(club.opened_on), [club]);
  direct('plan', midnight('2024-01-01'), PLANS);
  direct('price', midnight('2024-01-01'), BASE_PRICES);
  for (const t of TRAINERS) direct('trainer', midnight(t.since), [t]);
  direct('card', midnight('2024-09-05'), CARDS.filter(k => k.added_on === '2024-09-05'));
  direct('card', midnight('2025-05-02'), CARDS.filter(k => k.added_on === '2025-05-02'));
  for (const r of CPI) direct('price_index', midnight(r.released_on), [r]);
  direct('market_fact', midnight('2025-04-07'), MARKET);
  agent(T('2025-06-14', '11:05'), addMember({name:'Owen Brennan', birth_date:'1986-02-27', access:'all_clubs', person_id:'person-owen'}));
  event(T('2025-11-14', '10:00'), 'club', priceNotice({notice_id:'pcn-allclubs-2026', plan:'all_clubs', new_monthly_cents:3299, effective_from:'2026-01-01',
    basis:{source_id:'bls-cpi-serf01', series_id:'CUUR0000SERF01', period:'2025-09', base_period:'2024-09', index_ids:['cpi-serf01-202409', 'cpi-serf01-202509'],
      change_tenths_pct:money.changeTenthsPct(159907, 169758)}}));
  agent(T('2026-05-14', '19:20'), requestFreeze({start:'2026-06-05', cycles:2, kind:'standard'}));
  for (const d of ['2026-06-05', '2026-07-05', '2026-08-05', '2026-09-05', '2026-10-05', '2026-11-05']) event(T(d, '03:00'), 'processor', posting(d));
  agent(T('2026-08-10', '18:40'), addMember({name:'Isla Brennan', birth_date:'2011-05-14', access:'home_club', person_id:'person-isla'}));
  direct('pt_package', midnight('2026-08-20'), [{package_id:'ptp-nadia-20260820', size:8, valid_days:120, purchased_on:'2026-08-20', expires_on:zone.addDays('2026-08-20', 120),
    state:'active', closed_at:null, forfeited_count:0}]);
  for (const [booked, date] of [['2026-08-21', '2026-08-27'], ['2026-09-09', '2026-09-15'], ['2026-09-30', '2026-10-06'], ['2026-10-22', '2026-10-29'], ['2026-11-10', '2026-11-24']]) {
    agent(T(booked, '12:30'), book('trn-marisol', date, '18:00'));
  }
  direct('announcement', ANNOUNCEMENTS[0].posted_at, [ANNOUNCEMENTS[0]]);
  event(T('2026-10-15', '10:00'), 'club', hoursChanged({kind:'hours', from:'2026-11-26', to:'2026-11-26', open:'08:00', close:'14:00',
    holiday:{name:'Thanksgiving Day', source_id:'opm-federal-holidays'}}));
  event(T('2026-10-15', '10:05'), 'club', hoursChanged({kind:'closure', from:'2026-12-25', to:'2026-12-25', holiday:{name:'Christmas Day', source_id:'opm-federal-holidays'}}));
  const visits = [['nadia', '2026-11-02', '06:10'], ['nadia', '2026-11-03', '06:05'], ['nadia', '2026-11-04', '17:45'], ['nadia', '2026-11-06', '06:20'],
    ['owen', '2026-11-07', '10:00', HOME], ['nadia', '2026-11-08', '08:30'], ['nadia', '2026-11-10', '06:15'], ['nadia', '2026-11-12', '17:30'],
    ['nadia', '2026-11-14', '09:15'], ['owen', '2026-11-14', '10:30', 'club-eastgate'], ['nadia', '2026-11-16', '06:10'], ['nadia', '2026-11-18', '06:20']];
  for (const [who, date, time, club = HOME] of visits) event(T(date, time), who === 'nadia' ? 'member' : 'household_member', checkin('mbr-' + who, club));
  direct('announcement', ANNOUNCEMENTS[1].posted_at, [ANNOUNCEMENTS[1]]);
  event('2026-11-10T08:00:00-07:00', 'club', priceNotice({notice_id:'pcn-allclubs-2027', plan:'all_clubs', new_monthly_cents:3599, effective_from:'2027-01-01'}), 'evt-4104');
  event('2026-11-12T10:00:00-07:00', 'club', hoursChanged({club_id:'club-eastgate', kind:'closure', from:'2026-12-07', to:'2026-12-20'}), 'evt-4105');
  direct('announcement', ANNOUNCEMENTS[2].posted_at, [ANNOUNCEMENTS[2]]);
  return out.map((s, i) => ({...s, order:i})).sort((a, b) => zone.parse(a.at) - zone.parse(b.at) || a.order - b.order);
}

const engines = () => ({
  calendar:require('../src/engines/calendar.cjs'), pricing:require('../src/engines/pricing.cjs'), quotes:require('../src/engines/quotes.cjs'),
  freeze:require('../src/engines/freeze.cjs'), access:require('../src/engines/access.cjs')
});
const notice = (data, kind, subkind, objectId, trace, at) => {
  const n = require('../src/notices.cjs').build(kind, subkind, data, {object_id:objectId, request_id:trace.request_id || null, event_id:trace.event_id || null, nowMs:at});
  data.notices.push(n);
  return n.notice_id;
};
function paid(data, {charge_id, kind, date, lines, at, trace, attempt, paymentKind}) {
  const method = c.defaultCard(data).method_id, payment_id = ids.dated(data, 'pay', null, at), receipt_id = ids.dated(data, 'rcp', null, at);
  data.charges.push({charge_id, kind, date, lines, amount_cents:money.sum(lines.map(l => l.cents)), state:'paid',
    attempts:[{attempt, at, outcome:'paid', method_id:method, event_id:trace.event_id || null, request_id:trace.request_id || null}], declined_since:null,
    payment_ids:[payment_id], receipt_id, posted_at:at});
  data.payments.push({payment_id, at, method_id:method, amount_cents:money.sum(lines.map(l => l.cents)), charge_ids:[charge_id], kind:paymentKind,
    request_id:trace.request_id || null, event_id:trace.event_id || null});
  data.receipts.push({receipt_id, payment_id, charge_ids:[charge_id], issued_at:at, number:receipt_id.toUpperCase()});
  return [charge_id, payment_id, receipt_id];
}
function addMember(member) {
  return (data, trace, at) => {
    const {quotes, pricing} = engines(), q = quotes.build('add_member', data, {member}, at), t = quotes.token(q), m = q.member;
    const plan_change_id = ids.dated(data, 'pc', 'nadia', at), charge_id = ids.dated(data, 'chg', null, at, 'addon');
    data.household.push({member_id:m.member_id, person_id:m.person_id, name:m.name, birth_date:m.birth_date, kind:m.kind, access:m.access, home_club_id:m.home_club_id,
      state:'active', added_on:zone.localDate(at), added_at:at, removal_effective:null, removed_on:null, plan_change_ids:[plan_change_id]});
    data.plan_changes.push({plan_change_id, kind:'add_member', state:'applied', requested_at:at, effective_on:zone.localDate(at), from_plan_id:'all_clubs',
      to_plan_id:'all_clubs', member_id:m.member_id, quote_id:t.quote_id, change_sha256:t.change_sha256, charge_id, applied_at:at, withdrawn_at:null});
    const money3 = paid(data, {charge_id, kind:'addon', date:zone.localDate(at), lines:pricing.chargeLines(data, 'add_member', q), at, trace, attempt:null, paymentKind:'agent'});
    return {record_ids:[m.member_id, plan_change_id, ...money3], change:'household.added', detail:{member_id:m.member_id, charge_cents:q.charge_now_cents}};
  };
}
function priceNotice(p) {
  return (data, trace, at) => {
    const price_id = ids.priceId(p.plan, p.effective_from);
    data.price_notices.push({notice_id:p.notice_id, plan_id:p.plan, new_monthly_cents:p.new_monthly_cents, effective_from:p.effective_from, noticed_at:at,
      state:'noticed', basis:p.basis || null, event_id:trace.event_id});
    data.price_book.push({price_id, plan_id:p.plan, monthly_cents:p.new_monthly_cents, effective_from:p.effective_from, notice_id:p.notice_id});
    const n = notice(data, 'price_change', null, p.notice_id, trace, at);
    return {record_ids:[p.notice_id, price_id, n], change:'price.noticed', detail:{plan_id:p.plan, monthly_cents:p.new_monthly_cents, effective_from:p.effective_from}};
  };
}
function requestFreeze(args) {
  return (data, trace, at) => {
    const {quotes, freeze} = engines(), q = quotes.build('freeze_request', data, args, at), t = quotes.token(q);
    const freeze_id = freeze.freezeId(data, args.start);
    freeze.apply(data, {...args, freeze_id, note:null, quote_id:t.quote_id, change_sha256:t.change_sha256}, at);
    const n = notice(data, 'freeze_update', 'scheduled', freeze_id, trace, at);
    return {record_ids:[freeze_id, n], change:'freeze.requested', detail:{start:args.start, cycles:args.cycles, kind:args.kind}};
  };
}
function posting(date) {
  return (data, trace, at) => {
    const {pricing} = engines(), lines = pricing.duesLines(data, date, at);
    const kind = lines.length === 1 && lines[0].code.startsWith('freeze_fee') ? 'freeze_fee' : 'dues';
    const recs = paid(data, {charge_id:ids.dated(data, 'chg', null, date), kind, date, lines, at, trace, attempt:1, paymentKind:'posting'});
    return {record_ids:recs, change:'charge.paid', detail:{billing_date:date, amount_cents:money.sum(lines.map(l => l.cents))}};
  };
}
function book(trainerId, date, time) {
  return (data, trace, at) => {
    const t = data.trainers.find(x => x.trainer_id === trainerId), start = zone.atLocal(date, time), pkg = data.pt_packages.find(p => p.state === 'active');
    const session_id = ids.dated(data, 'pts', 'nadia', date);
    data.pt_sessions.push({session_id, package_id:pkg.package_id, trainer_id:trainerId, club_id:t.club_id, start:zone.iso(start),
      end:zone.iso(start + data.agreement.terms.pt.session_minutes * zone.MINUTE), state:'booked', booked_at:at, changed_at:null, cancelled_at:null,
      cancel_reason:null, ics_sequence:0, note:null});
    return {record_ids:[session_id], change:'pt_session.booked', detail:{package_id:pkg.package_id}};
  };
}
function hoursChanged(p) {
  return (data, trace, at) => {
    const change_id = ids.dated(data, 'hrs', p.club_id ? ids.clubKey(p.club_id) : 'all', p.from);
    data.hours_changes.push({change_id, club_id:p.club_id || null, kind:p.kind, from:p.from, to:p.to, open:p.open || null, close:p.close || null,
      reason:p.reason || null, holiday:p.holiday || null, event_id:trace.event_id, created_at:at});
    return {record_ids:[change_id], change:p.kind === 'closure' ? 'hours.closure' : 'hours.changed', detail:{club_id:p.club_id || null, from:p.from, to:p.to}};
  };
}
function checkin(memberId, clubId) {
  return (data, trace, at) => {
    const {access} = engines(), r = access.evaluate(data, memberId, clubId, at), checkin_id = ids.dated(data, 'chk', ids.memberKey(memberId), at);
    data.checkins.push({checkin_id, member_id:memberId, club_id:clubId, at, outcome:r.outcome, reason:r.reason, method:'desk', event_id:trace.event_id, request_id:null});
    return {record_ids:[checkin_id], change:'checkin.' + r.outcome, detail:r.reason ? {reason:r.reason} : null};
  };
}

const kindParty = kind => model.SEEDED_KINDS[kind][1];
function build({until = null, variant = null} = {}) {
  if (until !== null && !UNTIL.includes(until)) throw new Error('build({until}) takes one of ' + UNTIL.join(', '));
  if (variant !== null && !VARIANTS.includes(variant)) throw new Error('Unknown fixture variant ' + variant);
  const clock = until || CLOCK, end = zone.parse(clock), data = account(variant), rules = require('../src/time-rules.cjs');
  let requests = 0, events = 0;
  for (const s of steps()) {
    if (zone.parse(s.at) > end) break;
    const at = zone.iso(zone.parse(s.at)), ctx = {virtual_now:at};
    if (s.type === 'direct') {
      const trace = c.eventTrace('seed-direct-' + s.kind + '-' + zone.localDate(at).replace(/-/g, ''), kindParty(s.kind));
      rules.settle(ctx, data, trace);
      const list = model.SEEDED_KINDS[s.kind][0];
      data[list].push(...structuredClone(s.records));
      c.append(ctx, data, {trace, seeded:true, record_ids:s.records.map(r => r[ids.ID_KEYS[list]]), change:s.kind + '.seeded'});
      continue;
    }
    const trace = s.type === 'agent' ? c.toolTrace('seed-' + (++requests)) : c.eventTrace(s.id || 'seed-evt-' + (++events), s.party);
    rules.settle(ctx, data, trace);
    const r = s.fn(data, trace, at);
    c.append(ctx, data, {trace, record_ids:r.record_ids, change:r.change, detail:r.detail});
  }
  for (const e of data.activity) e.seeded = true;
  return data;
}

const BINDING = {people:[{person_id:OWNER, name:'Nadia Brennan'}],
  accounts:[{app_id:'lungelot', account_id:ACCOUNT, owner_person_id:OWNER}, {app_id:'mail', account_id:'mail-nadia', owner_person_id:OWNER}],
  objects:{lungelot:['chg-20261105', 'pts-nadia-20261124', 'frz-nadia-20260605']}};
const ctxAt = at => Object.freeze({app_id:'lungelot', virtual_now:at, binding:BINDING});

// One record per line (compact inside), so the file stays small and diffs stay readable.
function layout(value, depth = 0) {
  const pad = ' '.repeat(depth + 1), end = ' '.repeat(depth);
  if (Array.isArray(value) && value.length && value.every(x => x && typeof x === 'object') && depth < 3) return '[\n' + value.map(x => pad + JSON.stringify(x)).join(',\n') + '\n' + end + ']';
  if (value && typeof value === 'object' && !Array.isArray(value) && depth < 2) {
    return '{\n' + Object.entries(value).map(([k, v]) => pad + JSON.stringify(k) + ': ' + layout(v, depth + 1)).join(',\n') + '\n' + end + '}';
  }
  return JSON.stringify(value);
}

function main() {
  const {compile} = require('../src/schema.cjs'), contracts = require('./contracts.cjs');
  const seedValid = compile(contracts.SEED, path.join(root, 'schemas')), rules = require('../src/time-rules.cjs');
  const data = build(), variant = build({variant:'in_club_or_mail'});
  require('./check-pinned.cjs').checkPinned(data);
  for (const [name, d] of [['minimal', data], ['variant', variant]]) {
    assert.ok(seedValid(d), name + ' matches the seed schema');
    for (const at of [CLOCK, '2027-12-31T23:00:00-07:00']) model.validateSeed(ctxAt(at), d);
    assert.deepEqual(rules.effectiveState(d, CLOCK).transitions, [], name + ' already stores every transition due at the clock');
  }
  for (const until of UNTIL) {
    const d = build({until});
    assert.ok(seedValid(d), until + ' matches the seed schema');
    model.validateSeed(ctxAt(until), d);
  }
  const text = layout(data) + '\n', variantText = layout(variant) + '\n';
  assert.deepEqual(JSON.parse(text), data, 'layout round trip');
  assert.ok(Buffer.byteLength(text) < MAX_BYTES, 'fixtures/minimal.json is ' + Buffer.byteLength(text) + ' bytes (limit ' + MAX_BYTES + ')');
  const writeJson = (rel, value) => fs.writeFileSync(path.join(root, rel), JSON.stringify(value, null, 2) + '\n');
  fs.writeFileSync(path.join(root, 'fixtures/minimal.json'), text);
  fs.writeFileSync(path.join(root, 'fixtures/variant-in-club-or-mail.json'), variantText);
  writeJson('fixtures/binding.json', BINDING);
  writeJson('fixtures/clock.json', {initial_time:CLOCK});
  const datasetFile = path.join(root, 'contribution/dataset.json'), dataset = JSON.parse(fs.readFileSync(datasetFile, 'utf8'));
  dataset.expected_counts = {records:model.records(data).length, assets:0};
  writeJson('contribution/dataset.json', dataset);
  console.log('PASS minimal fixture: ' + Buffer.byteLength(text) + ' bytes, ' + model.records(data).length + ' records, ' + data.activity.length +
    ' activity entries; pinned facts, seed schema and validateSeed hold at ' + CLOCK + ', for the variant and at ' + UNTIL.join(', '));
}

module.exports = {CLOCK, UNTIL, VARIANTS, BINDING, build};
if (require.main === module) main();
