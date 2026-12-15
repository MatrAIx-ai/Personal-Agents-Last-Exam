'use strict';
// The account's own fields and the App-state catalog of the seeds: the agreement, the profile and the membership at its
// start (Home Club since 2024-09-05), and the records no operation creates (plans, base prices, clubs, trainers, cards,
// CPI values, dues figures, announcements, PT packages). Clubs, trainers, plans, base prices, cards and the terms are
// the minimal fixture's (scripts/minimal-fixture.cjs build(), which writes nothing), so both datasets share them; the
// drafted texts come from the bank by key. Hours changes (22 OPM holidays and five other changes) and announcements are
// planned here with their briefs.
const c = require('../../src/common.cjs');
const model = require('../../src/model.cjs');
const {zone, money} = c;
const {rng} = require('./rng.cjs');

const HOME = 'club-riverside';
const midnight = date => zone.iso(zone.startOfDay(date));
const T = (date, time) => zone.iso(zone.atLocal(date, time));
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const toMin = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const list = items => (items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]);
const hoursText = h => (h ? h.open + ' to ' + h.close : 'closed');

// The 12 drafted agreement sections (agreement:<section>): what each paragraph is about and the terms it may cite.
function agreementSections(a, home) {
  const t = a.terms, h = t.household, g = t.guests, p = t.pt;
  const addr = home.name + ', ' + home.address.line1 + ', ' + home.address.city + ', ' + home.address.region + ' ' + home.address.postal;
  return [
    ['welcome', 'A welcome paragraph that opens the agreement: who the parties are and what the membership gives access to.',
      {chain:'Lungelot', clubs:12, metro:'Kestrel Falls', home_club:home.name, member_since:a.member_since}],
    ['check_in', 'How members enter a club: the desk scan and the digital key in the member app, and that both are personal.',
      {methods:['desk scan of the member card', 'digital key in the member app'], teen_access_hours:h.teen_hours.from + ' to ' + h.teen_hours.to}],
    ['club_rules', 'General conduct rules on the club floor: re-racking weights, wiping equipment, sharing machines, respectful behaviour.', {}],
    ['guests', 'The guest policy in plain words.',
      {guest_min_age:g.min_age, waiver:'on file or signed at the desk', guests_per_member_per_day:1, host_checks_in:'the same day at the same club',
        passes_per_cycle_all_clubs:4, passes_per_cycle_home_club:0}],
    ['household', 'Household add-ons: who may be added and how access works for adults and teens.',
      {max_addons:h.max_addons, adult_min_age:h.adult_min_age, teen_ages:h.teen_min_age + ' to ' + h.teen_max_age,
        teen_access:'home club only, ' + h.teen_hours.from + ' to ' + h.teen_hours.to, removal:'at the next billing date'}],
    ['personal_training', 'How personal-training packages and sessions work.',
      {packages:['8 sessions valid 120 days', '12 sessions valid 180 days'], cancel_hours:p.cancel_hours, book_min_hours:p.book_min_hours,
        book_max_days:p.book_max_days, session_minutes:p.session_minutes, on_cancellation:'sessions left when a cancellation takes effect are forfeited'}],
    ['payments', 'Payments and cards on file: when dues are charged and what happens after a declined charge.',
      {billing_day:t.billing_day, card:'the default card on file', declined:'the account becomes past due',
        check_ins_refused_from:'day ' + t.past_due_grace_days + ' after the first unpaid charge', ends:'when the balance is paid'}],
    ['lockers', 'Day-use lockers and personal property in the clubs.', {lockers:'day use only', overnight:'lockers left locked overnight are opened'}],
    ['hours_and_closures', 'Club hours, holiday hours and closures, and where members find them.',
      {where:'the Clubs view of the member portal', closures:'booked PT sessions inside a closure are returned and guest passes for it are voided'}],
    ['notices', 'How Lungelot sends notices and where members can read them again.',
      {channel:'e-mail to the address on file', also:'the Notices list of the member portal'}],
    ['records', 'What account records Lungelot keeps and how members can see them.',
      {records:['visits', 'charges and receipts', 'freezes', 'cancellations', 'guest passes', 'PT sessions'], where:'the member portal'}],
    ['questions', 'How to ask a question or raise a billing dispute.', {contact:'the home club', address:addr, phone:home.phone}]
  ].map(([section, about, facts]) => ({key:'agreement:' + section, about, facts}));
}

// The account at its start and the static catalog, with drafted texts from the bank.
function account(fixture, text) {
  const data = {account_id:fixture.account_id, owner_person_id:fixture.owner_person_id, schedule_horizon:fixture.schedule_horizon,
    profile:structuredClone(fixture.profile), agreement:structuredClone(fixture.agreement),
    membership:{plan_id:'home_club', periods:[{plan_id:'home_club', since:midnight(fixture.membership.started_on), until:null}],
      started_on:fixture.membership.started_on, ended_on:null, suspended_since:null},
    ...Object.fromEntries(model.RECORD_LISTS.map(l => [l, []])), activity:[]};
  const home = fixture.clubs.find(k => k.club_id === HOME);
  const sections = agreementSections(data.agreement, home);
  for (const s of sections) text.brief(s.key, {record_id:data.agreement.agreement_id, kind:'agreement', words:[160, 240], max_chars:2200, about:s.about, facts:s.facts});
  data.agreement.text_ids = sections.map(s => s.key);
  const plans = structuredClone(fixture.plans).map(p => {
    const t = text.brief('plan:' + p.plan_id + ':description', {record_id:p.plan_id, kind:'plan', words:[45, 75], max_chars:900,
      about:'A short description of the plan for the plan comparison.', facts:{plan:p.name, clubs:p.clubs === 'all' ? 'all 12 Lungelot clubs' : 'the home club only',
        guest_passes_per_cycle:p.passes_per_cycle, household_addons:p.addons_allowed ? 'allowed, up to 3' : 'not allowed', prices:'not stated (they change)'}});
    return {...p, description:t.text};
  });
  const clubs = structuredClone(fixture.clubs).map(k => {
    const w = k.weekly;
    const t = text.brief('club:' + k.club_id + ':description', {record_id:k.club_id, kind:'club', words:[60, 100], max_chars:1200,
      about:'A profile of the club for the Clubs view.', facts:{club:k.name, address:k.address.line1 + ', ' + k.address.city, opened:k.opened_on.slice(0, 4),
        amenities:k.amenities, weekday_hours:w ? hoursText(w.mon) : 'regular hours are still being set', weekend_hours:w ? hoursText(w.sat) : 'regular hours are still being set'}});
    return {...k, description:t.text};
  });
  const trainers = structuredClone(fixture.trainers).map(tr => {
    const club = clubs.find(k => k.club_id === tr.club_id);
    const t = text.brief('trainer:' + tr.trainer_id + ':bio', {record_id:tr.trainer_id, kind:'trainer', words:[70, 110], max_chars:1200,
      about:'A coach profile in the third person for the personal-training view.', facts:{trainer:tr.name, club:club.name, coaching_at_lungelot_since:tr.since.slice(0, 4),
        specialties:tr.specialties, session_days:tr.weekly.map(x => zone.WEEKDAY_NAMES[zone.WEEKDAYS.indexOf(x.weekday)])}});
    return {...tr, bio:t.text};
  });
  const prices = fixture.price_book.filter(p => p.notice_id === null).map(p => structuredClone(p));
  return {data, catalog:{plans, prices, clubs, trainers, cards:structuredClone(fixture.cards)}};
}

// ---- hours changes: the 22 OPM holidays and five other changes ---------------------------------------------------------
// [{key date, at (created), payload, holiday?}] in creation order; the change IDs follow the handler (hrs-<club|all>-<from>).
function hoursChanges(holidays, clubs, text) {
  const out = [];
  // The proposal's evt-4105 is replayed verbatim (no reason field); every other entry carries a drafted reason.
  const add = (createdAt, payload, about, facts, eventId = null) => {
    const id = 'hrs-' + (payload.club_id ? payload.club_id.replace(/^club-/, '') : 'all') + '-' + payload.from.replace(/-/g, '');
    if (eventId) return out.push({id, at:createdAt, payload, event_id:eventId});
    const t = text.brief('hours:' + id + ':reason', {record_id:id, kind:'hours', words:[15, 35], max_chars:300, about, facts});
    out.push({id, at:createdAt, payload:{...payload, reason:t.text}, event_id:null});
  };
  for (const h of holidays) {
    const closed = /^Christmas/.test(h.name);
    const createdAt = h.date === '2026-11-26' ? T('2026-10-15', '10:00') : h.date === '2026-12-25' ? T('2026-10-15', '10:05') : T(zone.addDays(h.date, -28), '10:00');
    const payload = closed ? {kind:'closure', from:h.date, to:h.date, holiday:{name:h.name, source_id:'opm-federal-holidays'}}
      : {kind:'hours', from:h.date, to:h.date, open:'08:00', close:'14:00', holiday:{name:h.name, source_id:'opm-federal-holidays'}};
    add(createdAt, payload, 'A one-sentence note on the holiday hours shown with the entry.',
      {holiday:h.name, date:zone.weekdayDate(h.date), applies_to:'all clubs', hours:closed ? 'closed all day' : 'open 08:00 to 14:00'});
  }
  const name = id => clubs.find(k => k.club_id === id).name;
  add(T('2025-04-17', '04:30'), {kind:'closure', from:'2025-04-17', to:'2025-04-17'}, 'A one-sentence note on a same-day closure of every club.',
    {applies_to:'all clubs', date:zone.weekdayDate('2025-04-17'), cause:'a spring snowstorm and unsafe roads', hours:'closed all day',
      personal_training:'booked sessions that day are returned to their packages'});
  add(T('2025-07-14', '10:00'), {club_id:'club-northfield', kind:'closure', from:'2025-08-11', to:'2025-08-17'}, 'A one-sentence note on a renovation closure.',
    {club:name('club-northfield'), from:zone.weekdayDate('2025-08-11'), to:zone.weekdayDate('2025-08-17'), cause:'renovation of the strength floor'});
  add(T('2026-01-12', '10:00'), {club_id:'club-lakeview', kind:'hours', from:'2026-02-02', to:'2026-02-15', open:'06:00', close:'20:00'},
    'A one-sentence note on reduced hours while the pool is closed.',
    {club:name('club-lakeview'), from:zone.weekdayDate('2026-02-02'), to:zone.weekdayDate('2026-02-15'), hours:'open 06:00 to 20:00', cause:'the pool is closed for resurfacing'});
  add(T('2026-10-01', '06:30'), {club_id:'club-mesa', kind:'hours', from:'2026-10-01', to:'2026-10-31', open:'06:00', close:'21:00'},
    'A one-sentence note on the hours of a new club during its opening month.',
    {club:name('club-mesa'), from:zone.weekdayDate('2026-10-01'), to:zone.weekdayDate('2026-10-31'), hours:'open 06:00 to 21:00',
      after:'regular hours are posted once the opening weeks settle'});
  add('2026-11-12T10:00:00-07:00', {club_id:'club-eastgate', kind:'closure', from:'2026-12-07', to:'2026-12-20'}, null, null, 'evt-4105');
  return out.sort((a, b) => zone.parse(a.at) - zone.parse(b.at));
}

// ---- announcements: about three per club per year, posted on or before the default clock ----------------------------------
const TOPICS = [
  ['equipment', null, r => ({item:r.pick(['rowing machines', 'squat racks', 'treadmills', 'cable stations', 'stationary bikes', 'adjustable benches']), count:r.int(4, 10)}),
    'New equipment arriving on the floor.'],
  ['locker_rooms', null, (r, d) => ({work:'locker room refresh', from:zone.addDays(d, 7), to:zone.addDays(d, 9), open:'the club stays open; one locker room at a time'}),
    'A locker-room refresh and what members should expect.'],
  ['parking', null, (r, d) => ({work:'parking lot resurfacing', from:zone.addDays(d, 10), to:zone.addDays(d, 11), open:'the club stays open; street parking nearby'}),
    'Parking lot work on the given dates.'],
  ['refill_stations', null, r => ({item:'bottle refill stations', count:r.int(2, 4)}), 'New water bottle refill stations.'],
  ['food_drive', null, (r, d) => ({drive:'food drive', from:d, to:zone.addDays(d, 14), where:'a collection bin at the front desk'}),
    'A community food drive at the club.'],
  ['deep_clean', null, (r, d) => ({work:'overnight deep clean of the main floor', date:zone.addDays(d, 5), open:'regular hours'}), 'An overnight deep clean.'],
  ['bike_racks', null, r => ({item:'covered bike racks at the entrance', count:r.int(8, 16)}), 'New bike racks outside the club.'],
  ['pool', 'pool', (r, d) => ({work:'lap lane schedule', lanes:r.int(2, 3), before:'08:00', days:'weekdays', from:zone.addDays(d, 3)}), 'The lap-lane schedule of the pool.'],
  ['sauna', 'sauna', (r, d) => ({work:'sauna maintenance', date:zone.addDays(d, 6), sauna:'closed that day'}), 'Planned sauna maintenance.'],
  ['studio', 'group studio', (r, d) => ({work:'new studio flooring', from:zone.addDays(d, 8), to:zone.addDays(d, 10), studio:'closed on those days'}),
    'New flooring in the group studio.'],
  ['cycling', 'cycling studio', r => ({item:'new bikes in the cycling studio', count:r.int(12, 20)}), 'New bikes in the cycling studio.'],
  ['turf', 'turf', (r, d) => ({work:'turf lane replacement', date:zone.addDays(d, 9), turf:'closed that day'}), 'The turf lane is replaced.'],
  ['court', 'basketball court', (r, d) => ({work:'court refinishing', from:zone.addDays(d, 10), to:zone.addDays(d, 12), court:'closed on those days'}),
    'The basketball court is refinished.'],
  ['climbing', 'climbing wall', r => ({work:'new bouldering problems set on the climbing wall', count:r.int(10, 18)}), 'New climbing routes.'],
  ['weights', 'free weights', r => ({item:'new dumbbell pairs up to the heaviest rack', count:r.int(6, 12)}), 'More free weights.']
];
const FIXED_ANNOUNCEMENTS = [
  ['ann-mesa-20261001', 'club-mesa', T('2026-10-01', '08:00'), 'opening', {event:'the twelfth Lungelot club opens today', street:'Mesa Ridge Parkway',
    hours:'regular hours are posted once the opening weeks settle'}, 'The new club opens.'],
  ['ann-riverside-20261102', HOME, T('2026-11-02', '09:00'), 'pool', {work:'lap lane schedule', lanes:2, before:'08:00', days:'weekdays', from:'2026-11-02'},
    'The winter lap-lane schedule of the pool.'],
  ['ann-eastgate-20261112', 'club-eastgate', T('2026-11-12', '11:00'), 'closure', {work:'main floor replacement', from:'2026-12-07', to:'2026-12-20',
    status:'the club is closed on those dates', members:'All Clubs members are welcome at any other club'}, 'The two-week closure for floor work.']
];
function announcements(clubs, text, clockDate) {
  const plan = [];
  const per = {[HOME]:3, 'club-eastgate':2, 'club-mesa':0};
  for (const k of clubs) {
    const n = per[k.club_id] === undefined ? 3 : per[k.club_id], r = rng('announcements|' + k.club_id);
    const usable = TOPICS.filter(([, need]) => need === null || k.amenities.includes(need));
    const topics = r.shuffle(usable).slice(0, n);
    const span = zone.daysBetween('2025-01-06', '2026-10-20'), step = Math.floor(span / n);
    topics.forEach(([topic, , facts, about], i) => {
      const d = zone.addDays('2025-01-06', i * step + r.int(0, step - 14)), at = T(d, hhmm(r.int(96, 132) * 5));
      plan.push({club:k, at, topic, facts:facts(r, d), about});
    });
  }
  for (const [id, clubId, at, topic, facts, about] of FIXED_ANNOUNCEMENTS) plan.push({id, club:clubs.find(k => k.club_id === clubId), at, topic, facts, about});
  plan.sort((a, b) => zone.parse(a.at) - zone.parse(b.at) || (a.club.club_id < b.club.club_id ? -1 : 1));
  const used = new Set(), out = [];
  for (const p of plan) {
    if (zone.localDate(p.at) > clockDate) throw new Error('An announcement after the default clock: ' + p.at);
    const base = p.id || 'ann-' + p.club.club_id.replace(/^club-/, '') + '-' + zone.localDate(p.at).replace(/-/g, '');
    let id = base;
    for (let n = 2; used.has(id); n++) id = base + '-' + n;
    used.add(id);
    const facts = {club:p.club.name, posted:zone.weekdayDate(p.at), topic:p.topic, ...p.facts};
    for (const k of Object.keys(facts)) if (typeof facts[k] === 'string' && zone.isDate(facts[k])) facts[k] = zone.weekdayDate(facts[k]);
    const t = text.brief('announcement:' + id, {record_id:id, kind:'announcement', words:[80, 130], max_chars:1400, title_chars:80,
      about:'A club news post with a short title and a body. ' + p.about, facts});
    out.push({announcement_id:id, club_id:p.club.club_id, posted_at:p.at, title:t.title, body:t.text});
  }
  return out;
}

module.exports = {HOME, T, midnight, hhmm, toMin, list, account, hoursChanges, announcements, agreementSections, money};
