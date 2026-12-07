'use strict';
// Deterministic fixture generator for Cadence (node apps/cadence/scripts/generate-fixture.cjs). Same seed, same bytes.
//
// The catalogue is anchored on real, publicly listed studios in six US cities (scripts/data/studios.anchor.json: name,
// address, neighbourhood, categories, the listed Monday schedule, public rating and review count, geocoded position;
// provenance inside that file and in contribution/dataset.json). Everything about the member is synthetic and computed
// here: capacities and other members' bookings, the member's history and receipts, instructor placeholder names, and
// the per-star rating counts, which are modelled from the public average and count. No review text, photo or
// description is copied from any listing; the pictures are CC0 photographs listed in the anchor file.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const ANCHOR = require('./data/studios.anchor.json');

// ---- time: every studio keeps its own zone; the member lives on Eastern time ---------------------------------------
const MEMBER_TZ = 'America/New_York';
const STD = {'America/New_York':-5, 'America/Chicago':-6, 'America/Los_Angeles':-8};
// US daylight saving: the second Sunday of March to the first Sunday of November.
const dst = day => (day >= '2025-03-09' && day < '2025-11-02') || (day >= '2026-03-08' && day < '2026-11-01') || (day >= '2027-03-14' && day < '2027-11-07');
const offset = (day, tz) => {const h = STD[tz] + (dst(day) ? 1 : 0); return '-' + String(-h).padStart(2, '0') + ':00';};
const T = (day, hm, tz = MEMBER_TZ) => day + 'T' + hm + ':00' + offset(day, tz);
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const hm = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
// Minutes added to a wall-clock time in a zone, rolling over midnight: that is what a schedule means by a duration.
const addMinutes = (iso, n, tz) => {const day = iso.slice(0, 10), total = Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) + n; return T(addDays(day, Math.floor(total / 1440)), hm(((total % 1440) + 1440) % 1440), tz);};
const dow = day => new Date(Date.parse(day + 'T12:00:00Z')).getUTCDay();
const NOW = '2026-12-06T18:00:00-05:00';
const hist = entries => entries.map(([at, action, detail]) => detail === undefined ? {at, action} : {at, action, detail});
let state = 20261206;
const rand = () => {state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648;};
const pick = list => list[Math.floor(rand() * list.length)];
const ACCOUNT = 'acct-amara', PERSON = 'person-amara';
// Amara lived in Boston (her history, January 2025 to July 2026), moved to Williamsburg, Brooklyn over the summer of 2026
// and is on a win-back trial in New York from December 6, 2026.
const HOME_CITY = 'New York', HOME_NEIGHBORHOOD = 'Williamsburg', PAST_CITY = 'Boston';

const data = {
  account_id:ACCOUNT, owner_person_id:PERSON,
  settings:{require_user_confirmation:false, preview_ttl_minutes:20, timezone:MEMBER_TZ, booking_horizon_days:14, late_cancel_hours:12, late_cancel_fee_cents:1500, checkin_opens_minutes:30},
  plans:[
    {plan_id:'plan-trial', name:'Free Trial Week', kind:'trial', credits_per_period:0, period_days:7, price_cents:0, premium_allowed:false,
      rules:['Your first visit at each studio during the trial is included.', 'Premium classes and sauna sessions are not included.', 'A second visit at the same studio needs a credit plan.', 'The trial ends on its end date; unless you cancel before then it renews into 18 Credits at $49.00.']},
    {plan_id:'plan-18-credits', name:'18 Credits', kind:'credits', credits_per_period:18, period_days:30, price_cents:4900, premium_allowed:true, rules:['18 credits every 30 days; unused credits do not roll over.', 'Each class lists its credit cost; premium classes cost more.', 'Cancel free up to 12 hours before a class; after that the credits are forfeited.']},
    {plan_id:'plan-38-credits', name:'38 Credits', kind:'credits', credits_per_period:38, period_days:30, price_cents:9900, premium_allowed:true, rules:['38 credits every 30 days; unused credits do not roll over.', 'Each class lists its credit cost; premium classes cost more.', 'Cancel free up to 12 hours before a class; after that the credits are forfeited.']}
  ],
  payment_methods:[{payment_method_id:'pm-visa-2210', brand:'Visa', last4:'2210', status:'ok'}, {payment_method_id:'pm-amex-0931', brand:'American Express', last4:'0931', status:'declined'}],
  account:null, studios:[], instructors:[], class_instances:[], reservations:[], waitlist:[], previews:[], receipts:[]
};

// ---- the catalogue: 25 listed studios in the member's city and 19 in each of the other five ----------------------------
// The platform carries the seed, the binding and the pictures in one MCP message of at most 2 MiB; the counts below keep it near 1.7 MB.
const CITIES = ANCHOR.cities, CAP = city => city === HOME_CITY ? 25 : 19;
// Studios the named classes, the tests and the capture refer to are always in.
const MUST = new Set(['studio-barrys-williamsburg-brooklyn', 'studio-yoga-space-williamsburg-brooklyn', 'studio-liftonic-williamsburg-brooklyn', 'studio-sui-yoga-soho-new-york', 'studio-reforming-pilates-flatiron-new-york',
  'studio-mntstudio-marina-san-francisco', 'studio-f45-training-boerum-hill-brooklyn', 'studio-rumble-boxing-noho-new-york', 'studio-barrys-brooklyn-heights', 'studio-pilates-on-cortelyou-brooklyn',
  'studio-btone-fitness-north-end-boston', 'studio-barrys-boston-downtown', 'studio-healthworks-back-bay-boston', 'studio-soma-yoga-center-boston', 'studio-bspoke-studios-south-boston', 'studio-soulcycle-back-bay-boston']);
const weight = s => (MUST.has(s.studio_id) ? 1e8 : 0) + (s.schedule_source === 'listing' ? 2e6 : s.schedule_source === 'brand' ? 1e6 : 0) + (s.review_count || 0) + (s.rating || 0);
const CHOSEN = [];
for (const city of Object.keys(CITIES)) CHOSEN.push(...ANCHOR.studios.filter(s => s.city === city).sort((a, b) => weight(b) - weight(a) || a.slug.localeCompare(b.slug)).slice(0, CAP(city)));

// Class types. A listed title is read for its kind; a studio without a listed schedule falls back to its categories.
const CAT_TYPE = {'STRENGTH TRAINING':'strength', 'WEIGHT TRAINING':'strength', 'RUNNING':'run_club', 'OUTDOORS':'run_club', 'PILATES':'pilates', 'LOW-IMPACT TRAINING':'pilates', 'POSTNATAL':'pilates', 'YOGA':'yoga', 'PRENATAL':'yoga', 'STRETCHING':'yoga',
  'CYCLING':'cycling', 'BARRE':'barre', 'BOXING':'boxing', 'MARTIAL ARTS':'boxing', 'DANCE':'dance', 'MEDITATION':'meditation', 'GYM TIME':'gym_time', 'BOOTCAMP':'hiit', 'HIIT':'hiit'};
const RULES = [
  [/sauna/i, 'sauna'], [/meditation|breathwork|sound bath|gong bath|reflexology/i, 'meditation'], [/open gym|gym time|gym session/i, 'gym_time'],
  [/ballet|dance|heels|hip.?hop/i, 'dance'], [/\bbox|boxing|rumble|jiu|signature; full body/i, 'boxing'], [/cycle|\bride\b|spin|soulcycle|rhythm ride/i, 'cycling'],
  [/barre|bar method|bar cardio|bar strength|\bb3 /i, 'barre'],
  [/reformer|pilates|lagree|megaformer|megapro|signature50|power30|advanced50|focus50|obliques|bodyformer|platform|m3 fusion|\btone\b|butt and legs|mat strength|mat classics|mat sculpt|lengthen|foundations|precision|core focused|core \+|sculpt78|classic/i, 'pilates'],
  [/yoga|flow|vinyasa|\byin\b|hot\b|restorative|stretch|align|kundalini|somatic|roll and recover|sculpt/i, 'yoga'],
  [/run x lift|interval|hiit|circuit|burn|boot ?camp|major 6|mont blanc|3 x 3|hi def|bondi|ignite|shapes|hyrox|metcon|conditioning|sweat|\bhist\b|^arms & abs$|treadlift/i, 'hiit'],
  [/lift|strength|legs, butt|weight|bodypump|\btrain\b|launch|pure|mthd|power/i, 'strength']
];
const typesOf = cats => [...new Set(cats.map(c => CAT_TYPE[c]).filter(Boolean))];
const classify = (title, cats) => {for (const [re, t] of RULES) if (re.test(title)) return t; return typesOf(cats)[0] || 'strength';};
// Category-typical titles, times, durations, credit costs and capacities for studios whose own schedule was not recorded.
const TITLES = {strength:['Strength 50', 'Full Body Strength', 'Lift 45'], hiit:['HIIT 45', 'Circuit Training', 'Bootcamp 50'], yoga:['Vinyasa Flow', 'Hot Power Flow', 'Yin Yoga', 'Slow Flow'], pilates:['Reformer Pilates', 'Mat Pilates', 'Reformer - All Levels'],
  cycling:['Cycle 45', 'Rhythm Ride'], barre:['Barre 50', 'Barre Sculpt'], boxing:['Boxing Fundamentals', 'Bag Rounds'], dance:['Open Hip-Hop', 'Beginner Ballet'], sauna:['Infrared Sauna Session'], meditation:['Guided Meditation', 'Breathwork 30'], run_club:['Group Run 5K'], gym_time:['Open Gym']};
const DURATION = {strength:50, hiit:45, yoga:60, pilates:50, cycling:45, barre:50, boxing:45, dance:60, sauna:30, meditation:45, run_club:60, gym_time:60};
const COST = {strength:8, hiit:8, yoga:7, pilates:10, cycling:8, barre:7, boxing:10, dance:6, sauna:12, meditation:5, run_club:3, gym_time:4};
const CAPACITY = {strength:[16, 24], hiit:[16, 24], yoga:[20, 30], pilates:[10, 16], cycling:[30, 45], barre:[12, 20], boxing:[18, 26], dance:[16, 24], sauna:[3, 5], meditation:[14, 24], run_club:[20, 30], gym_time:[20, 36]};
const GENERIC_SLOTS = ['06:30', '07:30', '09:00', '12:00', '17:30', '18:30', '19:30'];
// Premium under the plans: sauna sessions and the dearest listed classes (15 credits and up).
const premiumOf = (type, credits) => type === 'sauna' || credits >= 15;
// Barry's names each weekday's class after the body part it trains; the listed Monday is Arms & Abs.
const BARRYS = {1:'Arms & Abs', 2:'Butt & Legs', 3:'Chest, Back & Abs', 4:'Abs & Ass', 5:'Full Body', 6:'Full Body', 0:'Full Body'};
const dayTitle = (studio, title, day) => studio.brand === "Barry's" && title.includes('Arms & Abs') ? title.replace('Arms & Abs', BARRYS[dow(day)]) : title;

// Pictures: CC0 photographs by kind of class (scripts/data/photos/<label>.jpg, 320 by 200). The runtime allows 64 package assets,
// so the member's city and the most-reviewed studios elsewhere carry a picture of their own; the others show the class illustration.
const PHOTO = {strength:['strength-1', 'strength-2', 'strength-3', 'strength-4', 'gym-1'], hiit:['strength-2', 'gym-1', 'treadmill-1', 'strength-3'], gym_time:['gym-1', 'gym-2'], boxing:['boxing-1', 'boxing-2', 'boxing-3'], pilates:['pilates-1', 'pilates-2'],
  yoga:['yoga-1', 'stretch-1'], barre:['pilates-2', 'stretch-1'], cycling:['treadmill-1', 'rowing-1'], dance:['stretch-1'], sauna:['sauna-1'], meditation:['meditation-1'], run_club:['treadmill-1']};
const FIRST = ['Maya', 'Jonah', 'Priya', 'Tomas', 'Elena', 'Marcus', 'Aisha', 'Noel', 'Hana', 'Devin', 'Lucia', 'Kofi', 'Ingrid', 'Rafael', 'Sana', 'Theo', 'Mei', 'Oscar', 'Nadia', 'Felix', 'Rosa', 'Caleb', 'Imani', 'Luis'];
const LAST = ['Reyes', 'Okafor', 'Lindqvist', 'Nakamura', 'Haddad', 'Bello', 'Castellanos', 'Whitfield', 'Mendes', 'Singh', 'Park', 'Dubois', 'Farah', 'Ivanova', 'Quinn', 'Sato', 'Brennan', 'Adeyemi', 'Rossi', 'Zhang'];

// The per-star counts behind a studio's listed rating: five integers (1 to 5 stars) that sum to review_count and whose mean
// is the rating to within half a review, modelled the same way every run (a J: mostly five stars, some four, a few lower).
function breakdown(rating, count) {
  if (rating === null || count === 0) return [0, 0, 0, 0, 0];
  const SPREAD = [0.12, 0.12, 0.20, 0.28, 0.28], STEEP = [0.006, 0.006, 0.012, 0.056, 0.92];
  const shape = t => SPREAD.map((a, k) => a + (STEEP[k] - a) * t), mean = sh => sh.reduce((m, x, k) => m + x * (k + 1), 0);
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {const mid = (lo + hi) / 2; if (mean(shape(mid)) < rating) lo = mid; else hi = mid;}
  const sh = shape((lo + hi) / 2), c = sh.map(x => Math.floor(count * x));
  c[4] += count - c.reduce((a, b) => a + b, 0);
  if (count >= 20) for (let k = 0; k < 3; k++) if (c[k] === 0) {c[k] = 1; c[4]--;}
  const target = Math.round(rating * count), sum = () => c.reduce((a, x, k) => a + x * (k + 1), 0);
  while (sum() > target) {const k = c[4] > 0 ? 4 : [3, 2, 1].find(i => c[i] > 0); c[k]--; c[k - 1]++;}
  while (sum() < target) {const k = c[3] > 0 ? 3 : [2, 1, 0].find(i => c[i] > 0); c[k]--; c[k + 1]++;}
  return c;
}

// Each studio's weekday template: its listed Monday (title, start, minutes, credits, kind) or category-typical rows.
const TEMPLATE = new Map(), META = new Map();
CHOSEN.forEach((a, i) => {
  const cats = a.categories;
  let rows;
  if (a.schedule && a.schedule.length) rows = a.schedule.map(r => ({time:r.time, minutes:r.minutes, title:r.title, credits:r.credits, type:classify(r.title, cats)}));
  else {
    const types = typesOf(cats).length ? typesOf(cats) : ['strength'];
    rows = GENERIC_SLOTS.filter((_, k) => k % 2 === i % 2 || k === 3).map(time => {const type = types[Math.floor(rand() * types.length)]; return {time, minutes:DURATION[type], title:pick(TITLES[type]), credits:null, type};});
  }
  for (const r of rows) if (r.credits === null) r.credits = COST[r.type];
  rows.sort((x, y) => x.time.localeCompare(y.time));
  const types = [...new Set(rows.map(r => r.type))];
  const concurrent = Math.max(1, ...[...new Set(rows.map(r => r.time))].map(t => rows.filter(r => r.time === t).length));
  const rooms = ['Studio A', 'Studio B', 'Studio C'].slice(0, Math.min(3, concurrent));
  const primary = types[0], photo = a.rating === null ? null : PHOTO[primary][i % PHOTO[primary].length];
  const source = a.schedule_source === 'listing' ? 'Class titles, times and credit prices follow its listed Monday schedule (December 7, 2026).'
    : a.schedule_source === 'brand' ? 'Class titles, times and credit prices follow the brand\'s listed schedule at another location.' : 'Class titles are typical for its categories; the studio\'s own schedule was not recorded.';
  const from = a.city === HOME_CITY ? 'home' : 'the city centre';
  data.studios.push({studio_id:a.studio_id, name:a.name, city:a.city, state:a.state, timezone:a.timezone, neighborhood:a.neighborhood, address:a.address, lat:a.lat, lng:a.lng, distance_km:a.distance_km === null ? 5 : Math.min(100, a.distance_km),
    rating:a.rating, review_count:a.rating === null ? 0 : a.review_count, review_count_approx:a.rating !== null && a.review_count_approx, rating_breakdown:breakdown(a.rating, a.rating === null ? 0 : a.review_count), reviews:[], amenities:[], rooms,
    image_asset_id:null, description:a.brand + ' in ' + a.neighborhood + ', ' + a.city + ', listed under ' + cats.map(c => c.toLowerCase()).join(', ') + '. ' + source + ' Distance is measured from ' + from + '.',
    schedule_source:a.schedule_source, listing_url:a.listing_url});
  for (let k = 0; k < 2; k++) data.instructors.push({instructor_id:'ins-' + a.studio_id.slice(7) + '-' + (k + 1), name:FIRST[(i * 2 + k) % FIRST.length] + ' ' + LAST[(i * 3 + k * 7) % LAST.length][0] + '.', studio_id:a.studio_id, specialties:types.slice(0, 2)});
  TEMPLATE.set(a.studio_id, rows); META.set(a.studio_id, {types, brand:a.brand, photo});
});
const studioOf = id => data.studios.find(s => s.studio_id === id);
const MAX_PICTURES = 40;
const pictured = data.studios.filter(s => META.get(s.studio_id).photo !== null).sort((a, b) => (b.city === HOME_CITY) - (a.city === HOME_CITY) || b.review_count - a.review_count || a.studio_id.localeCompare(b.studio_id)).slice(0, MAX_PICTURES);
for (const s of pictured) s.image_asset_id = 'img-' + s.studio_id.slice(7);

let ciN = 10000;   // generated classes; the named classes below keep fixed ci-77xx IDs
function klass(studio, day, time, row, extra = {}) {
  const type = row.type, start = T(day, time, studio.timezone), end = addMinutes(start, row.minutes, studio.timezone);
  const credits = row.credits, premium = premiumOf(type, credits), id = 'ci-' + (ciN++);
  const inst = data.instructors.filter(i => i.studio_id === studio.studio_id), [lo, hi] = CAPACITY[type];
  const x = {class_instance_id:id, studio_id:studio.studio_id, room:studio.rooms[0], title:dayTitle(META.get(studio.studio_id), row.title, day), type, instructor_id:rand() < 0.6 ? pick(inst).instructor_id : null, start, end,
    capacity:lo + Math.floor(rand() * (hi - lo + 1)), external_bookings:0, premium, credit_cost:credits, rating:null, review_count:0, status:'scheduled',
    cancellation_reason:null, time_changed_from:null, created_at:T(addDays(day, -21), '09:00', studio.timezone), updated_at:T(addDays(day, -21), '09:00', studio.timezone), history:hist([[T(addDays(day, -21), '09:00', studio.timezone), 'scheduled']]), ...extra};
  // Classes carry no rating of their own: the listing's rating belongs to the studio, and a class rating only appears once the member rates it.
  const r1 = rand(), r4 = rand();
  // Bookings by other members: about one class in twelve is already full (the waitlist has something to show), one in ten is
  // down to its last spot or two, the rest are partly booked.
  if (!('external_bookings' in extra)) x.external_bookings = r4 < 0.08 ? x.capacity : r4 < 0.18 ? Math.max(0, x.capacity - 1 - Math.floor(r1 * 2)) : Math.min(x.capacity, Math.floor(((r4 - 0.18) / 0.82) * x.capacity * 0.9));
  data.class_instances.push(x);
  return x;
}
// k rows of a template spread over the day: the first and the last, and a deterministic choice of the rest.
function spread(rows, k) {
  if (rows.length <= k) return rows;
  if (k === 1) return [rows[Math.floor(rows.length / 2)]];
  const idx = new Set([0, rows.length - 1]);
  while (idx.size < k) idx.add(1 + Math.floor(rand() * (rows.length - 2)));
  return [...idx].sort((a, b) => a - b).map(i => rows[i]);
}
// The calendar. Every city carries the booking horizon (14 days from the clock, through December 20, 2026); the member's
// city carries its calendar through March 31, 2027 so that a task that moves the clock forward still finds two weeks of
// bookable classes. Listed schedules run five to twenty classes a day; here each studio runs one class a day (none on
// Sundays) in the horizon and one a week (Thursdays) afterwards, rotating through its template, for the same 2 MiB reason.
const SCHEDULE_FROM = '2026-12-07', HORIZON_TO = '2026-12-20', HOME_TO = '2027-03-31';
for (const s of data.studios) {
  const rows = TEMPLATE.get(s.studio_id), to = s.city === HOME_CITY ? HOME_TO : HORIZON_TO;
  for (let day = SCHEDULE_FROM; day <= to; day = addDays(day, 1)) {
    const d = dow(day), horizon = day <= HORIZON_TO, dayN = Math.round((Date.parse(day + 'T12:00:00Z') - Date.parse(SCHEDULE_FROM + 'T12:00:00Z')) / 86400000);
    const k = horizon ? (d === 0 ? 0 : 1) : (d === 4 ? 1 : 0);
    if (k === 0) continue;
    const pool = d === 6 ? (rows.filter(r => r.time >= '07:00' && r.time < '13:00').length ? rows.filter(r => r.time >= '07:00' && r.time < '13:00') : rows) : rows;
    const chosen = [pool[(dayN * 7 + s.studio_id.length) % pool.length]];
    const busy = s.rooms.map(() => null);
    for (const row of chosen) {
      const x = klass(s, day, row.time, row);
      const room = busy.findIndex(until => until === null || Date.parse(x.start) >= until);
      if (room < 0) {data.class_instances.pop(); ciN--; continue;}
      x.room = s.rooms[room]; busy[room] = Date.parse(x.end);
    }
  }
}

// Named classes the proposal, the schedule, the tests and the capture refer to (fixed IDs and times, New York unless said).
const rowFor = (studioId, title, type) => TEMPLATE.get(studioId).find(r => r.title === title) || {title, type:type || classify(title, []), minutes:DURATION[type || classify(title, [])], credits:COST[type || classify(title, [])]};
const named = (id, studioId, day, time, title, extra = {}, type) => {const s = studioOf(studioId); const x = klass(s, day, time, {...rowFor(studioId, title, type), ...(extra.credits ? {credits:extra.credits} : {})}, extra); delete x.credits; x.class_instance_id = id; x.room = s.rooms[0]; return x;};
const monStrength = named('ci-7720', 'studio-barrys-williamsburg-brooklyn', '2026-12-07', '18:40', 'RUN x LIFT: Arms & Abs', {capacity:24, external_bookings:19, credits:10});
const tueYoga = named('ci-7721', 'studio-yoga-space-williamsburg-brooklyn', '2026-12-08', '17:00', 'Vinyasa Flow', {capacity:24, external_bookings:11}, 'yoga');
const monRepeat = named('ci-7722', 'studio-barrys-williamsburg-brooklyn', '2026-12-09', '18:40', 'RUN x LIFT: Chest, Back & Abs', {capacity:24, external_bookings:12, credits:10});   // repeat visit at Barry's: credits on a trial
const thuLift = named('ci-7731', 'studio-liftonic-williamsburg-brooklyn', '2026-12-10', '17:30', 'Legs, Butt & Shoulders', {capacity:16, external_bookings:12});          // the proposal's cancellation example
const satFull = named('ci-7740', 'studio-sui-yoga-soho-new-york', '2026-12-12', '08:00', 'Sui Wild Flow', {capacity:28, external_bookings:28});                               // full: the waitlist class
const reformer = named('ci-7745', 'studio-reforming-pilates-flatiron-new-york', '2026-12-09', '18:30', 'Reformer Pilates', {capacity:12, external_bookings:5, credits:15}, 'pilates');   // premium: excluded from the trial
const sauna = named('ci-7746', 'studio-mntstudio-marina-san-francisco', '2026-12-11', '19:30', 'Infrared Sauna with LED Red Light Therapy', {capacity:4, external_bookings:1});
const wedHiit = named('ci-7750', 'studio-barrys-brooklyn-heights', '2026-12-09', '17:30', 'RUN x LIFT: Chest, Back & Abs', {capacity:24, external_bookings:15, credits:11});
const wedBoxing = named('ci-7751', 'studio-rumble-boxing-noho-new-york', '2026-12-09', '18:00', 'Signature; Full Body', {capacity:26, external_bookings:9});                  // overlaps ci-7750
const friLift = named('ci-7752', 'studio-f45-training-boerum-hill-brooklyn', '2026-12-11', '17:30', 'Major 6', {capacity:24, external_bookings:14}, 'hiit');
const NAMED = [monStrength, tueYoga, monRepeat, thuLift, satFull, reformer, sauna, wedHiit, wedBoxing, friLift];
// A named class's studio runs nothing else after 16:00 that day, so the schedule changes the examples and tests apply can move it.
data.class_instances = data.class_instances.filter(y => NAMED.includes(y) || !NAMED.some(x => y.studio_id === x.studio_id && y.start.slice(0, 10) === x.start.slice(0, 10) && y.start.slice(11, 13) >= '16'));
for (const x of NAMED) {
  // The named classes win their room: drop any generated class that overlaps them in the same room.
  data.class_instances = data.class_instances.filter(y => y === x || !(y.studio_id === x.studio_id && y.room === x.room && Date.parse(x.start) < Date.parse(y.end) && Date.parse(y.start) < Date.parse(x.end)));
}

// ---- the member: a returning member on a win-back trial -----------------------------------------------------------
let rsvN = 1000, rcN = 1;
// Amara's Boston history: three favourite studios and the occasional new one, the studios' own titles and start times, and
// the normal share of changed plans. Most classes were attended; some were cancelled in time (credits back), a few were
// cancelled late (credits forfeited) or missed. Each month's classes fit the credits the plan bought.
const BOSTON = data.studios.filter(s => s.city === PAST_CITY).map(s => s.studio_id);
const FAVOURITES = ['studio-btone-fitness-north-end-boston', 'studio-btone-fitness-north-end-boston', 'studio-btone-fitness-north-end-boston', 'studio-barrys-boston-downtown', 'studio-barrys-boston-downtown', 'studio-soma-yoga-center-boston', 'studio-soma-yoga-center-boston', 'studio-healthworks-back-bay-boston', 'studio-soulcycle-back-bay-boston'].filter(id => BOSTON.includes(id));
const OTHERS = BOSTON.filter(id => !FAVOURITES.includes(id));
const REVIEWS = ['Great cueing, hard class.', 'Loved the playlist.', 'Packed room, but the instructor still watched form.', 'Too fast for a beginner.', 'Exactly what I needed after work.', 'Started ten minutes late.'];
// One past reservation on `day` within `budget` credits. Returns the credits it used (0 when cancelled in time), or -1 when
// nothing affordable was on at the studio she picked.
function pastVisit(day, budget) {
  const studioId = rand() < 0.82 ? pick(FAVOURITES) : pick(OTHERS), s = studioOf(studioId);
  const rows = TEMPLATE.get(studioId).filter(r => r.credits <= budget && !premiumOf(r.type, r.credits));
  if (!rows.length) return -1;
  const row = pick(rows), x = klass(s, day, row.time, row, {capacity:CAPACITY[row.type][0]});
  x.created_at = T(addDays(day, -14), '09:00'); x.updated_at = x.created_at; x.history = hist([[x.created_at, 'scheduled']]);
  const booked = T(addDays(day, -3 - Math.floor(rand() * 4)), '20:' + String(10 + Math.floor(rand() * 40)));
  const roll = rand(), status = roll < 0.80 ? 'attended' : roll < 0.89 ? 'cancelled' : roll < 0.95 ? 'late_cancelled' : 'no_show';
  const r = {reservation_id:'rsv-' + (rsvN++), class_instance_id:x.class_instance_id, status, price:{kind:'credits', credits:x.credit_cost, reason:null}, credits_charged:x.credit_cost, fee_cents:0, time_changed:false,
    booked_at:booked, updated_at:x.end, checked_in_at:null, rating:null, review:null, replaced_by:null, replaces:null, cancellation_reason:null, history:hist([[booked, 'booked', x.credit_cost + ' credits charged']])};
  const startMinutes = Number(row.time.slice(0, 2)) * 60 + Number(row.time.slice(3, 5));
  if (status === 'attended') {
    r.checked_in_at = addMinutes(x.start, -10, s.timezone); r.updated_at = r.checked_in_at; r.history.push({at:r.checked_in_at, action:'checked_in'});
    if (rand() < 0.4) {r.rating = rand() < 0.12 ? 3 : rand() < 0.6 ? 5 : 4; if (rand() < 0.3) r.review = pick(REVIEWS); r.updated_at = x.end; r.history.push({at:x.end, action:'rated', detail:r.rating + ' of 5'});}
  } else if (status === 'cancelled') {
    const at = T(addDays(day, -1), hm(600 + Math.floor(rand() * 600)));
    r.credits_charged = 0; r.updated_at = at; r.cancellation_reason = pick(['Working late', 'Not feeling well', null, 'Plans changed']);
    r.history.push({at, action:'cancelled', detail:x.credit_cost + ' credits returned'});
  } else if (status === 'late_cancelled') {
    const at = T(day, hm(Math.max(30, startMinutes - 60 - Math.floor(rand() * 300))));
    r.updated_at = at; r.cancellation_reason = pick(['Stuck at work', 'Sick', null]);
    r.history.push({at, action:'late_cancelled', detail:x.credit_cost + ' credits forfeited'});
  } else {
    r.history.push({at:x.end, action:'no_show', detail:x.credit_cost + ' credits charged'});
  }
  data.reservations.push(r);
  return status === 'cancelled' ? 0 : x.credit_cost;
}
// Membership from January 10, 2025 to July 9, 2026: 18 Credits ($49.00 a month), a winter on 38 Credits ($99.00, the three
// periods from February 2026) and back to 18 Credits in May; the receipts follow the plan.
const accountHistory = [[T('2025-01-10', '19:12'), 'joined', '18 Credits']];
const planOf = id => data.plans.find(p => p.plan_id === id);
let period = '2025-01-10', wasBig = false;
while (period < '2026-07-01') {
  const next = addDays(period, 30), big = period >= '2026-02-01' && period < '2026-05-01', plan = planOf(big ? 'plan-38-credits' : 'plan-18-credits');
  if (big !== wasBig) accountHistory.push([T(addDays(period, -1), '21:' + (big ? '14' : '48')), 'plan_changed', big ? 'Switched to 38 Credits for the winter, from the next period' : 'Back to 18 Credits from the next period']);
  wasBig = big;
  data.receipts.push({receipt_id:'rcpt-' + String(rcN++).padStart(3, '0'), at:T(period, '00:05'), kind:'renewal', amount_cents:plan.price_cents, description:plan.name + ', ' + period + ' to ' + addDays(next, -1), payment_method_id:'pm-visa-2210'});
  if (period !== '2025-01-10') accountHistory.push([T(period, '00:05'), 'renewed', plan.name + ' for $' + (plan.price_cents / 100).toFixed(2) + '; ' + plan.credits_per_period + ' credits']);
  const days = new Set();
  while (days.size < 10) days.add(addDays(period, 1 + Math.floor(rand() * 28)));
  let budget = plan.credits_per_period;
  for (const day of [...days].sort()) {if (budget < 3) break; const used = pastVisit(day, budget); if (used < 0) continue; budget -= used;}
  period = next;
}
accountHistory.push([T('2026-07-05', '08:40'), 'cancellation_scheduled', 'Moving to New York over the summer; the plan ends at the period end'], [T('2026-07-09', '00:05'), 'cancelled', 'The plan ended at the period end and did not renew'], [T('2026-12-06', '09:00'), 'trial_started', 'Free Trial Week until 2026-12-13 in New York; renews into 18 Credits']);
data.receipts.push({receipt_id:'rcpt-' + String(rcN++).padStart(3, '0'), at:T('2026-12-06', '09:00'), kind:'trial_start', amount_cents:0, description:'Free Trial Week, 2026-12-06 to 2026-12-12', payment_method_id:'pm-visa-2210'});
data.account = {member:{name:'Amara Bello', email:'amara.bello@example.com', home_city:HOME_CITY, home_neighborhood:HOME_NEIGHBORHOOD}, plan_id:'plan-trial', status:'trial', credits_remaining:0, period_start:'2026-12-06', renewal_date:'2026-12-13', trial_end:'2026-12-13',
  pending_change:null, payment_method_id:'pm-visa-2210', trial_reminder_sent_at:null, signed_out:false, updated_at:T('2026-12-06', '09:00'), history:hist(accountHistory)};
// This week's trial bookings: Monday at Barry's Williamsburg, Tuesday yoga at Yoga Space Williamsburg, Thursday at LIFTONIC (the proposal's cancellation example).
const included = {kind:'included', credits:0, reason:null};
const book = (id, x, at) => data.reservations.push({reservation_id:id, class_instance_id:x.class_instance_id, status:'booked', price:included, credits_charged:0, fee_cents:0, time_changed:false, booked_at:at, updated_at:at, checked_in_at:null, rating:null, review:null, replaced_by:null, replaces:null, cancellation_reason:null, history:hist([[at, 'booked', 'Included in your plan']])});
book('rsv-2001', monStrength, T('2026-12-06', '09:20')); book('rsv-2002', tueYoga, T('2026-12-06', '09:24')); book('rsv-2041', thuLift, T('2026-12-06', '09:31'));
data.waitlist.push({waitlist_entry_id:'wl-311', class_instance_id:satFull.class_instance_id, status:'waiting', offer:null, reservation_id:null, created_at:T('2026-12-06', '09:40'), updated_at:T('2026-12-06', '09:40'), history:hist([[T('2026-12-06', '09:40'), 'joined']])});
for (const x of data.class_instances) x.external_bookings = Math.min(x.external_bookings, x.capacity - data.reservations.filter(r => r.class_instance_id === x.class_instance_id && ['booked', 'attended', 'no_show'].includes(r.status)).length);

// ---- pictures: one JPEG per pictured studio, derived from its kind's CC0 photograph --------------------------------------
// The derived file is the source photograph with a JPEG comment segment naming the studio, so each asset has its own bytes
// (the catalog rejects duplicate assets) while the picture itself is the photograph. No decoding or library is involved.
for (const f of fs.readdirSync(path.join(root, 'assets'))) if (/\.(png|jpg)$/.test(f)) fs.unlinkSync(path.join(root, 'assets', f));
const catalog = {schema_version:'pale.asset-catalog.v1', catalog_id:'cadence-assets', app_id:'cadence', dataset_ref:'dataset.json', assets:[], extensions:[]};
const PHOTOS = new Map(ANCHOR.photos.map(p => [p.label, p]));
for (const s of data.studios) {
  if (s.image_asset_id === null) continue;
  const p = PHOTOS.get(META.get(s.studio_id).photo), source = fs.readFileSync(path.join(root, 'scripts/data/photos', p.label + '.jpg'));
  if (source[0] !== 0xff || source[1] !== 0xd8) throw new Error(p.label + '.jpg is not a JPEG');
  const text = Buffer.from('cadence ' + s.studio_id + ' from ' + p.label + ' (' + p.license.toUpperCase() + ')', 'latin1'), comment = Buffer.concat([Buffer.from([0xff, 0xfe, (text.length + 2) >> 8, (text.length + 2) & 0xff]), text]);
  const bytes = Buffer.concat([source.subarray(0, 2), comment, source.subarray(2)]), file = 'assets/' + s.studio_id.slice(7) + '.jpg';
  fs.writeFileSync(path.join(root, file), bytes);
  catalog.assets.push({schema_version:'pale.asset-descriptor.v1', asset_id:s.image_asset_id, scope:{level:'package', app_id:'cadence'}, roles:['content.inline'], subjects:[{app_id:'cadence', account_id:ACCOUNT, object_type:'studio', object_id:s.studio_id}],
    mime_type:'image/jpeg', availability:{status:'ready'}, storage:{adapter:'storage.file', path:file, packaging:'bundled'}, provenance:{dataset_id:'cadence-amara', source_ids:['cc0-photos']}, publication:'public',
    access:{audience:['agent'], rule:'parent_object'}, presentation:{alt_text:'Representative photograph, not of ' + s.name + ': ' + p.title, caption:p.title + ' by ' + (p.creator || 'unknown') + ' (' + p.license.toUpperCase() + ', via ' + p.source + ')'}, media:{image:{width:320, height:200}}, extensions:[],
    integrity:{bytes:bytes.length, sha256:crypto.createHash('sha256').update(bytes).digest('hex')}});
}

// ---- write: one record per line keeps the fixture readable and small ------------------------------------------------
function pretty(obj) {
  const lines = ['{'], keys = Object.keys(obj);
  keys.forEach((k, i) => {
    const v = obj[k], last = i === keys.length - 1 ? '' : ',';
    if (Array.isArray(v) && v.length && typeof v[0] === 'object') lines.push('  ' + JSON.stringify(k) + ': [', ...v.map((x, j) => '    ' + JSON.stringify(x) + (j === v.length - 1 ? '' : ',')), '  ]' + last);
    else lines.push('  ' + JSON.stringify(k) + ': ' + JSON.stringify(v, null, 2).replace(/\n/g, '\n  ') + last);
  });
  return lines.join('\n') + '\n}\n';
}
data.class_instances.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.class_instance_id.localeCompare(b.class_instance_id));
data.reservations.sort((a, b) => a.booked_at.localeCompare(b.booked_at));
const model = require('../src/model.cjs');
fs.writeFileSync(path.join(root, 'fixtures/minimal.json'), pretty(data));
fs.writeFileSync(path.join(root, 'fixtures/clock.json'), JSON.stringify({initial_time:NOW}, null, 2) + '\n');
const binding = d => ({people:[{person_id:PERSON, name:'Amara Bello'}], accounts:[{app_id:'cadence', account_id:ACCOUNT, owner_person_id:PERSON}], objects:{cadence:model.objects(d)}});
fs.writeFileSync(path.join(root, 'fixtures/binding.json'), JSON.stringify(binding(data), null, 2) + '\n');
fs.writeFileSync(path.join(root, 'contribution/assets.catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
// The editable task example: the member's city with the booking horizon only, in the same shape.
const taskSeed = {...data, studios:data.studios.filter(s => s.city === HOME_CITY), instructors:data.instructors.filter(i => studioOf(i.studio_id).city === HOME_CITY)};
const keptIds = new Set(taskSeed.studios.map(s => s.studio_id)), heldIds = new Set(data.reservations.map(r => r.class_instance_id).concat(data.waitlist.map(w => w.class_instance_id)));
taskSeed.class_instances = data.class_instances.filter(x => heldIds.has(x.class_instance_id) ? keptIds.has(x.studio_id) || x.start < NOW : keptIds.has(x.studio_id) && x.start.slice(0, 10) <= HORIZON_TO);
taskSeed.studios = data.studios.filter(s => keptIds.has(s.studio_id) || taskSeed.class_instances.some(x => x.studio_id === s.studio_id));
taskSeed.instructors = data.instructors.filter(i => taskSeed.studios.some(s => s.studio_id === i.studio_id));
fs.writeFileSync(path.join(root, 'examples/task-data/seed.json'), pretty(taskSeed));
fs.writeFileSync(path.join(root, 'examples/task-data/binding.json'), JSON.stringify(binding(taskSeed), null, 2) + '\n');
const datasetFile = path.join(root, 'contribution/dataset.json');
if (fs.existsSync(datasetFile)) {const d = JSON.parse(fs.readFileSync(datasetFile, 'utf8')); d.expected_counts = {records:model.records(data).length, assets:catalog.assets.length}; fs.writeFileSync(datasetFile, JSON.stringify(d, null, 2) + '\n');}
const counts = {studios:data.studios.length, per_city:Object.fromEntries(Object.keys(CITIES).map(c => [c, data.studios.filter(s => s.city === c).length])), instructors:data.instructors.length, class_instances:data.class_instances.length, upcoming:data.class_instances.filter(x => Date.parse(x.start) > Date.parse(NOW)).length,
  reservations:data.reservations.length, receipts:data.receipts.length, assets:catalog.assets.length, bundle_bytes:catalog.assets.reduce((s, a) => s + a.integrity.bytes, 0), records:model.records(data).length, fixture_bytes:fs.statSync(path.join(root, 'fixtures/minimal.json')).size, task_seed_classes:taskSeed.class_instances.length};
console.log('Wrote fixtures/minimal.json: ' + JSON.stringify(counts));
