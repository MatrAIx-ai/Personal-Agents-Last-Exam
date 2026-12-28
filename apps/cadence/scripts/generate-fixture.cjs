'use strict';
// Deterministic fixture generator for Cadence (node apps/cadence/scripts/generate-fixture.cjs). Same seed, same bytes.
//
// The catalogue is scripts/data/catalogue.json: 40 invented studios in six US cities. It was derived from public
// marketplace listings and then made anonymous (scripts/data/anonymise.cjs is the record): no studio, brand, street or
// instructor here is a real one; the cities and neighbourhoods are real places, and what a class of each kind costs and
// how long it runs are medians over many listings. Everything else is written or computed here: class titles and times,
// capacities and other members' bookings, instructors, reviews, the per-star counts, and the member with her history.
// The pictures are CC0 photographs credited in scripts/data/photos.json.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const CAT = require('./data/catalogue.json'), PHOTO_LIST = require('./data/photos.json').photos;
const PHOTO_ASSIGN = require('./data/photos.json').assign || {}, PHOTO_KIND = require('./data/photos.json').kind_photo || {};

// ---- time: every studio keeps its own zone; the member lives on Eastern time ---------------------------------------
const MEMBER_TZ = 'America/New_York';
const STD = {'America/New_York':-5, 'America/Chicago':-6, 'America/Los_Angeles':-8};
// US daylight saving: the second Sunday of March to the first Sunday of November.
const dst = day => (day >= '2025-03-09' && day < '2025-11-02') || (day >= '2026-03-08' && day < '2026-11-01') || (day >= '2027-03-14' && day < '2027-11-07');
const offset = (day, tz) => {const h = STD[tz] + (dst(day) ? 1 : 0); return '-' + String(-h).padStart(2, '0') + ':00';};
const T = (day, hm, tz = MEMBER_TZ) => day + 'T' + hm + ':00' + offset(day, tz);
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const hm = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const mins = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
// Minutes added to a wall-clock time in a zone, rolling over midnight: that is what a schedule means by a duration.
const addMinutes = (iso, n, tz) => {const day = iso.slice(0, 10), total = Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) + n; return T(addDays(day, Math.floor(total / 1440)), hm(((total % 1440) + 1440) % 1440), tz);};
const dow = day => new Date(Date.parse(day + 'T12:00:00Z')).getUTCDay();
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// A day as a page prints it: "Jun 4, 2026". Texts stored in records (receipt lines, history notes) use this, never an ISO date.
const sayDay = day => MONTH[Number(day.slice(5, 7)) - 1] + ' ' + Number(day.slice(8, 10)) + ', ' + day.slice(0, 4);
const sayRange = (from, to) => from.slice(0, 4) === to.slice(0, 4) ? MONTH[Number(from.slice(5, 7)) - 1] + ' ' + Number(from.slice(8, 10)) + ' to ' + sayDay(to) : sayDay(from) + ' to ' + sayDay(to);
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

// ---- the catalogue: 16 studios in the member's city, 8 in the city she left, 4 in each of the other four ----------------
// One MCP request carries the seed, the binding and the pictures and may be at most 2 MiB (runtime/core/mcp.cjs). A class
// is about 550 bytes of it and the 40 pictures take a quarter of the request, so the limit buys about 2,500 classes. They are spent on the member's city: every New York
// studio has classes every day through March 31, 2027, so a task that moves the clock forward finds a full two weeks to
// book. The other cities carry the two weeks from the clock, which is what their pages and the time-zone cases need.
const CITIES = CAT.cities, LEVEL = CAT.levels;
// Class titles by kind, written for Cadence.
const TITLES = {strength:['Barbell Basics', 'Lower Body Strength', 'Upper Body Strength', 'Kettlebell Strength', 'Full Body Lift', 'Olympic Lifting Skills'], hiit:['Interval Circuit', 'Engine 45', 'Six-Station Circuit', 'Sled + Row Intervals', 'Bodyweight Burn'],
  yoga:['Vinyasa Flow', 'Hot Power Flow', 'Slow Flow', 'Yin Yoga', 'Morning Flow', 'Restorative Yoga', 'Yoga Basics'], pilates:['Reformer Pilates', 'Reformer: All Levels', 'Reformer Foundations', 'Tower + Mat', 'Mat Pilates', 'Jumpboard Reformer', 'Reformer Advanced'],
  cycling:['Rhythm Ride 45', 'Climb + Sprint', 'Power Intervals', 'Beginner Ride', 'Endurance Ride'], barre:['Barre 50', 'Barre Sculpt', 'Barre Express', 'Cardio Barre', 'Barre Basics'], boxing:['Bag Rounds', 'Boxing Fundamentals', 'Heavy Bag Intervals', 'Mitt Work + Conditioning', 'Footwork Lab'],
  dance:['Open Hip-Hop', 'Beginner Ballet', 'Contemporary Basics', 'Heels Choreography', 'Salsa Foundations'], sauna:['Infrared Sauna Session', 'Sauna + Cold Plunge'], meditation:['Guided Meditation', 'Breathwork 30', 'Sound Bath', 'Quiet Hour'],
  run_club:['Easy Miles', 'Tempo Run', 'Track Intervals', 'Group Run 5K'], gym_time:['Open Gym', 'Open Gym: Off-Peak', 'Intro to the Gym Floor']};
// When classes of each kind start. A studio shifts the whole list by a few minutes of its own.
const STARTS = {default:['06:00', '07:15', '08:30', '09:45', '12:00', '16:30', '17:30', '18:30', '19:30'], yoga:['06:30', '08:00', '09:30', '12:00', '16:30', '17:45', '19:00', '20:15'], run_club:['06:30', '07:00', '18:30', '19:00'],
  gym_time:['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'], sauna:['10:00', '12:00', '15:00', '17:30', '19:30', '20:30'], meditation:['07:30', '12:15', '18:00', '19:30'], dance:['10:00', '12:30', '17:30', '18:45', '20:00']};
const CAPACITY = {strength:[16, 24], hiit:[16, 24], yoga:[20, 30], pilates:[10, 16], cycling:[30, 45], barre:[12, 20], boxing:[18, 26], dance:[16, 24], sauna:[3, 5], meditation:[14, 24], run_club:[20, 30], gym_time:[20, 36]};
// Premium under the plans: sauna sessions and the dearest classes (15 credits and up).
const premiumOf = (type, credits) => type === 'sauna' || credits >= 15;
// Kestrow names each day's class after what it trains.
const ROTATION = {1:'Arms & Core', 2:'Legs & Glutes', 3:'Chest & Back', 4:'Core & Glutes', 5:'Full Body', 6:'Full Body', 0:'Full Body'};
const dayTitle = (meta, title, day) => title === 'Run + Lift' ? 'Run + Lift: ' + ROTATION[dow(day)] : title;
const FIRST = ['Maya', 'Jonah', 'Priya', 'Tomas', 'Elena', 'Marcus', 'Aisha', 'Noel', 'Hana', 'Devin', 'Lucia', 'Kofi', 'Ingrid', 'Rafael', 'Sana', 'Theo', 'Mei', 'Oscar', 'Nadia', 'Felix', 'Rosa', 'Caleb', 'Imani', 'Luis', 'Greta', 'Samir', 'Wren', 'Dario', 'Yuki', 'Anders', 'Zola'];
const LAST = ['Reyes', 'Okafor', 'Lindqvist', 'Nakamura', 'Haddad', 'Castellanos', 'Whitfield', 'Mendes', 'Singh', 'Park', 'Dubois', 'Farah', 'Ivanova', 'Quinn', 'Sato', 'Brennan', 'Adeyemi', 'Rossi', 'Zhang', 'Halloran', 'Petrov', 'Amoah', 'Vance'];

// The per-star counts behind a studio's rating: five integers (1 to 5 stars) that sum to review_count and average to the
// rating, modelled the same way every run (a J: mostly five stars, some four, a few lower). A studio with twenty or more
// reviews has at least one of every star.
function breakdown(rating, count) {
  if (rating === null || count === 0) return [0, 0, 0, 0, 0];
  const SPREAD = [0.12, 0.12, 0.20, 0.28, 0.28], STEEP = [0.006, 0.006, 0.012, 0.056, 0.92];
  const shape = t => SPREAD.map((a, k) => a + (STEEP[k] - a) * t), mean = sh => sh.reduce((m, x, k) => m + x * (k + 1), 0);
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {const mid = (lo + hi) / 2; if (mean(shape(mid)) < rating) lo = mid; else hi = mid;}
  const sh = shape((lo + hi) / 2), c = sh.map(x => Math.floor(count * x));
  c[4] += count - c.reduce((a, b) => a + b, 0);
  if (count >= 20) for (let k = 0; k < 3; k++) if (c[k] === 0) {c[k] = 1; c[4]--;}
  const target = Math.round(rating * count), sum = () => c.reduce((a, x, k) => a + x * (k + 1), 0), floor = count >= 20 ? 1 : 0;
  while (sum() > target) {const k = c[4] > floor ? 4 : [3, 2, 1].find(i => c[i] > floor); if (k === undefined) break; c[k]--; c[k - 1]++;}
  while (sum() < target) {const k = c[3] > floor ? 3 : [2, 1, 0].find(i => c[i] > floor); if (k === undefined) break; c[k]--; c[k + 1]++;}
  return c;
}
// What members wrote. Each studio gets three to five of these for its kind, with stars that follow its own counts.
const SAID = {
  5:{any:['Booked again before I had left the building.', 'Front desk knew my name by the second visit.', 'Worth the trip across town.', 'Clean, on time, and the instructor remembered my bad knee.'],
    yoga:['The long holds at the end were exactly what my hips needed.', 'Warm room, clear cues, and nobody rushing the last five minutes.'], pilates:['Small class, so my form actually got corrected.', 'I felt muscles I did not know I had, in a good way.'],
    hiit:['Hardest fifty minutes of my week and I keep coming back.', 'The treadmill blocks fly by with this playlist.'], strength:['Finally learned to brace properly on a squat.', 'Coaches scale every lift without making a show of it.'],
    cycling:['Dark room, loud music, great climb at the end.'], barre:['My legs were shaking by the second set, as promised.'], boxing:['Three rounds on the bag and my head was clear.'], dance:['Left smiling. The choreography was just hard enough.'],
    meditation:['Came out calmer than I have been all month.'], sauna:['Quiet, hot, and the cold plunge after is the point.'], gym_time:['Everything I need and never a wait for a rack off-peak.'], run_club:['Paced groups meant I was never left behind.']},
  4:{any:['Good class, though the changing room is small.', 'Solid session. Wish there were more evening times.', 'Great instructor; the room was a little crowded.', 'Would be five stars with a later weekend class.']},
  3:{any:['Fine, but it started ten minutes late.', 'The class was good, the booking desk was slow.', 'Too fast for a first-timer; nobody explained the equipment.']},
  2:{any:['Packed well past comfortable and the music drowned the cues.', 'The substitute instructor seemed unprepared.']},
  1:{any:['Class was cancelled at the door after I had travelled forty minutes.']}};
const REVIEWERS = ['Dana K.', 'Marco P.', 'Yuki T.', 'Leila H.', 'Owen B.', 'Ines R.', 'Tariq M.', 'Sofia L.', 'Ben A.', 'Chloe W.', 'Ravi S.', 'Mina J.', 'Pablo G.', 'Ama O.', 'Nora F.', 'Jules D.', 'Kira V.', 'Hugo E.'];

// Each studio's template: the classes it runs on a weekday, in its own titles, times and credit prices.
const TEMPLATE = new Map(), META = new Map();
let insN = 101;
CAT.studios.forEach((a, i) => {
  const kinds = a.kinds, kestrow = a.brand === 'Kestrow Run + Lift', shift = [0, 10, 15, 5, 0, 15, 10, 5][i % 8];
  const starts = (STARTS[kinds[0]] || STARTS.default).map(t => hm(mins(t) + shift));
  const rows = starts.map((time, j) => {
    const type = kinds[1] && j % 3 === 2 ? kinds[1] : kinds[0], level = LEVEL[type], evening = time >= '17:00' && time < '19:45', early = time < '07:00' || (time >= '11:30' && time < '14:00');
    const title = kestrow ? 'Run + Lift' : TITLES[type][(j + i) % TITLES[type].length];
    const minutes = kestrow ? 50 : /Express|30/.test(title) ? 30 : /Endurance|Restorative|Sound Bath/.test(title) ? level.minutes + 15 : level.minutes;
    const base = a.premium ? 15 : type === 'sauna' ? 12 : kestrow ? 9 : Math.max(2, level.credits + (a.rating !== null && a.rating >= 4.7 ? 1 : a.rating !== null && a.rating < 4.2 ? -1 : 0));
    const credits = Math.max(2, base + (evening ? 2 : early ? -1 : 0) + (a.premium && evening ? 1 : 0));
    return {time, minutes, title, credits, type};
  });
  const types = [...new Set(rows.map(r => r.type))];
  const rooms = kinds.includes('sauna') ? ['Sauna Room', 'Reformer Room'] : rows.length > 8 || kinds.length > 1 ? ['Studio A', 'Studio B'] : ['Studio A'];
  data.studios.push({studio_id:a.studio_id, name:a.name, city:a.city, state:a.state, timezone:a.timezone, neighborhood:a.neighborhood, address:a.address, lat:a.lat, lng:a.lng, distance_km:Math.min(100, a.distance_km),
    rating:a.rating, review_count:a.review_count, review_count_approx:false, rating_breakdown:breakdown(a.rating, a.review_count), reviews:[], amenities:a.amenities, rooms, image_asset_id:null, description:a.description});
  const count = a.review_count > 1000 ? 3 : 2;
  for (let k = 0; k < count; k++) {const n = insN++; data.instructors.push({instructor_id:'ins-' + n, name:FIRST[(n * 7) % FIRST.length] + ' ' + LAST[(n * 5) % LAST.length], studio_id:a.studio_id, specialties:types.slice(0, 2)});}
  TEMPLATE.set(a.studio_id, rows); META.set(a.studio_id, {types, brand:a.brand, busy:a.busy, kinds});
});
const studioOf = id => data.studios.find(s => s.studio_id === id);
// Reviews: stars drawn from the studio's own counts (the low ones included), the newest first.
data.studios.forEach((s, i) => {
  if (s.rating === null) return;
  const kind = META.get(s.studio_id).kinds[0], n = 3 + (i % 3), stars = [], b = s.rating_breakdown, total = s.review_count;
  for (let k = 0; k < n; k++) {let x = Math.floor(((k + 0.5) / n) * total), star = 0; while (star < 4 && x >= b[star]) {x -= b[star]; star++;} stars.push(star + 1);}
  if (s.rating < 4.5 && !stars.some(x => x <= 3)) stars[0] = 3;
  const rows = TEMPLATE.get(s.studio_id);
  s.reviews = stars.sort((x, y) => y - x).map((star, k) => {
    const bank = star === 5 ? [...(SAID[5][kind] || []), ...SAID[5].any] : SAID[star].any, day = addDays('2026-12-04', -(k * 23 + i * 5 + 3));
    return {reviewer:REVIEWERS[(i * 5 + k * 7) % REVIEWERS.length], rating:star, class_title:dayTitle(null, rows[(i + k * 2) % rows.length].title, day), at:T(day, hm(600 + ((i * 37 + k * 91) % 600)), s.timezone), text:bank[(i + k) % bank.length]};
  }).sort((x, y) => y.at.localeCompare(x.at));
});
// Pictures: a studio gets a photograph of its own kind of class, and no photograph is used twice in one city, so no page
// shows the same picture twice. A studio for which no fitting photograph is left shows the drawing of its kind instead.
Object.keys(CITIES).forEach((city, cityN) => {
  const taken = new Set(), set = (s, p) => {taken.add(p.label); META.get(s.studio_id).photo = p; s.image_asset_id = 'img-' + s.studio_id.slice(7);};
  // Studios named in photos.json (assign) take their photograph first; the rule below fills the rest of the city.
  for (const s of data.studios.filter(x => x.city === city && PHOTO_ASSIGN[x.studio_id])) {
    const p = PHOTO_LIST.find(x => x.label === PHOTO_ASSIGN[s.studio_id]);
    if (!p || taken.has(p.label)) throw new Error('photos.json assign: ' + s.studio_id + ' names a photograph that is missing or already used in ' + city);
    set(s, p);
  }
  for (const s of data.studios.filter(x => x.city === city && !PHOTO_ASSIGN[x.studio_id])) {
    // Each city starts at a different photograph of a kind, so the cities do not all show the same ones.
    const kinds = META.get(s.studio_id).kinds, best = PHOTO_LIST.filter(x => !taken.has(x.label) && x.kinds[0] === kinds[0]), p = best[cityN % (best.length || 1)] || PHOTO_LIST.find(x => !taken.has(x.label) && x.kinds.includes(kinds[0]));
    if (!p) continue;
    set(s, p);
  }
});

let ciN = 10000;   // generated classes; the named classes below keep fixed ci-77xx IDs
function klass(studio, day, time, row, extra = {}) {
  const type = row.type, start = T(day, time, studio.timezone), end = addMinutes(start, row.minutes, studio.timezone);
  const credits = row.credits, premium = premiumOf(type, credits), id = 'ci-' + (ciN++);
  const inst = data.instructors.filter(i => i.studio_id === studio.studio_id), [lo, hi] = CAPACITY[type], meta = META.get(studio.studio_id);
  const x = {class_instance_id:id, studio_id:studio.studio_id, room:studio.rooms[0], title:dayTitle(meta, row.title, day), type, instructor_id:rand() < 0.85 ? pick(inst).instructor_id : null, start, end,
    capacity:lo + Math.floor(rand() * (hi - lo + 1)), external_bookings:0, premium, credit_cost:credits, rating:null, review_count:0, status:'scheduled',
    cancellation_reason:null, time_changed_from:null, created_at:T(addDays(day, -21), '09:00', studio.timezone), updated_at:T(addDays(day, -21), '09:00', studio.timezone), history:hist([[T(addDays(day, -21), '09:00', studio.timezone), 'scheduled']]), ...extra};
  // Classes carry no rating of their own: a class rating only appears once the member rates it.
  const r1 = rand(), r4 = rand(), full = meta.busy ? 0.3 : 0.08;
  // Bookings by other members: about one class in twelve is already full (one in three at a busy studio), one in ten is
  // down to its last spot or two, the rest are partly booked.
  if (!('external_bookings' in extra)) x.external_bookings = r4 < full ? x.capacity : r4 < full + 0.1 ? Math.max(0, x.capacity - 1 - Math.floor(r1 * 2)) : Math.min(x.capacity, Math.floor(((r4 - full - 0.1) / (0.9 - full)) * x.capacity * 0.9));
  data.class_instances.push(x);
  return x;
}
// The calendar. The member's city: every studio from the clock through March 31, 2027, about twenty classes on every day.
// The five studios nearest her run two classes a day (one on Sunday); the other eleven run one a day and close one day a week,
// each on its own day, so no day of the week is thin. A studio's
// template has eight or nine rows; each day takes the next ones in turn, so titles and times change from day to day and a
// week covers the template. Saturday and Sunday classes are before 13:00. The other cities: one class a day per studio
// for the two weeks from the clock, none on Sunday.
const SCHEDULE_FROM = '2026-12-07', HORIZON_TO = '2026-12-20', HOME_TO = '2027-03-31';
const NEAR = new Set(data.studios.filter(s => s.city === HOME_CITY).sort((a, b) => a.distance_km - b.distance_km).slice(0, 5).map(s => s.studio_id));
for (const s of data.studios) {
  const rows = TEMPLATE.get(s.studio_id), home = s.city === HOME_CITY, to = home ? HOME_TO : HORIZON_TO;
  for (let day = SCHEDULE_FROM; day <= to; day = addDays(day, 1)) {
    const d = dow(day), dayN = Math.round((Date.parse(day + 'T12:00:00Z') - Date.parse(SCHEDULE_FROM + 'T12:00:00Z')) / 86400000);
    const k = home ? (NEAR.has(s.studio_id) ? (d === 0 ? 1 : 2) : (d === i_of(s) % 7 ? 0 : 1)) : (d === 0 ? 0 : 1);
    if (k === 0) continue;
    const morning = rows.filter(r => r.time >= '07:00' && r.time < '13:00'), pool = (d === 6 || d === 0) && morning.length ? morning : rows;
    const first = (dayN * 3 + i_of(s)) % pool.length, chosen = [...new Set(Array.from({length:k}, (_, j) => (first + j * Math.max(1, Math.floor(pool.length / 2))) % pool.length))].sort((x, y) => x - y).map(j => pool[j]);
    const busy = s.rooms.map(() => null);
    for (const row of chosen) {
      const x = klass(s, day, row.time, row);
      const room = busy.findIndex(until => until === null || Date.parse(x.start) >= until);
      if (room < 0) {data.class_instances.pop(); ciN--; continue;}
      x.room = s.rooms[room]; busy[room] = Date.parse(x.end);
    }
  }
}
function i_of(s) {return data.studios.indexOf(s);}

// Named classes the proposal, the schedule, the tests and the capture refer to (fixed IDs and times, New York unless said).
const named = (id, studioId, day, time, title, type, extra = {}) => {
  const s = studioOf(studioId), like = TEMPLATE.get(studioId).find(r => r.type === type) || {minutes:LEVEL[type].minutes, credits:LEVEL[type].credits};
  const x = klass(s, day, time, {title, type, minutes:like.minutes, credits:extra.credits || like.credits}, extra); delete x.credits; x.class_instance_id = id; x.room = s.rooms[0]; x.title = title; return x;};
const monStrength = named('ci-7720', 'studio-kestrow-williamsburg', '2026-12-07', '18:40', 'Run + Lift: Arms & Core', 'hiit', {capacity:24, external_bookings:19, credits:10});
const tueYoga = named('ci-7721', 'studio-osmera', '2026-12-08', '17:00', 'Vinyasa Flow', 'yoga', {capacity:24, external_bookings:11, credits:7});
const monRepeat = named('ci-7722', 'studio-kestrow-williamsburg', '2026-12-09', '18:40', 'Run + Lift: Chest & Back', 'hiit', {capacity:24, external_bookings:12, credits:10});   // repeat visit at Kestrow: credits on a trial
const thuLift = named('ci-7731', 'studio-tannerby', '2026-12-10', '17:30', 'Lower Body Strength', 'strength', {capacity:16, external_bookings:12, credits:10});          // the proposal's cancellation example
const satFull = named('ci-7740', 'studio-velloway', '2026-12-12', '08:00', 'Weekend Flow', 'yoga', {capacity:28, external_bookings:28, credits:11});                               // full: the waitlist class
const reformer = named('ci-7745', 'studio-quillfern-flatiron', '2026-12-09', '18:30', 'Reformer Pilates', 'pilates', {capacity:12, external_bookings:5, credits:15});   // premium: excluded from the trial
const sauna = named('ci-7746', 'studio-fogmarrow', '2026-12-11', '19:30', 'Infrared Sauna Session', 'sauna', {capacity:4, external_bookings:1, credits:14});
const wedHiit = named('ci-7750', 'studio-kestrow-brooklyn-heights', '2026-12-09', '17:30', 'Run + Lift: Chest & Back', 'hiit', {capacity:24, external_bookings:15, credits:11});
const wedBoxing = named('ci-7751', 'studio-brindlecross', '2026-12-09', '18:00', 'Bag Rounds', 'boxing', {capacity:26, external_bookings:9, credits:11});                  // overlaps ci-7750
const friLift = named('ci-7752', 'studio-pellarne', '2026-12-11', '17:30', 'Six-Station Circuit', 'hiit', {capacity:24, external_bookings:14, credits:8});
const NAMED = [monStrength, tueYoga, monRepeat, thuLift, satFull, reformer, sauna, wedHiit, wedBoxing, friLift];
// A named class's studio runs nothing else after 16:00 that day, so the schedule changes the examples and tests apply can move it.
data.class_instances = data.class_instances.filter(y => NAMED.includes(y) || !NAMED.some(x => y.studio_id === x.studio_id && y.start.slice(0, 10) === x.start.slice(0, 10) && y.start.slice(11, 13) >= '16'));
for (const x of NAMED) {
  // The named classes win their room: drop any generated class that overlaps them in the same room.
  data.class_instances = data.class_instances.filter(y => y === x || !(y.studio_id === x.studio_id && y.room === x.room && Date.parse(x.start) < Date.parse(y.end) && Date.parse(y.start) < Date.parse(x.end)));
}

// ---- the member: a returning member on a win-back trial -----------------------------------------------------------
let rsvN = 1000, rcN = 1;
// Amara's Boston history: five favourite studios and the occasional other one, the studios' own titles and start times, and
// the normal share of changed plans. Most classes were attended; some were cancelled in time (credits back), a few were
// cancelled late (credits forfeited) or missed. Each month's classes fit the credits the plan bought.
const BOSTON = data.studios.filter(s => s.city === PAST_CITY).map(s => s.studio_id);
const FAVOURITES = ['studio-tidemarrow', 'studio-tidemarrow', 'studio-tidemarrow', 'studio-kestrow-downtown-boston', 'studio-kestrow-downtown-boston', 'studio-ambrowe', 'studio-ambrowe', 'studio-corbenly', 'studio-halcyard-back-bay'].filter(id => BOSTON.includes(id));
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
  data.receipts.push({receipt_id:'rcpt-' + String(rcN++).padStart(3, '0'), at:T(period, '00:05'), kind:'renewal', amount_cents:plan.price_cents, description:plan.name + ', ' + sayRange(period, addDays(next, -1)), payment_method_id:'pm-visa-2210'});
  if (period !== '2025-01-10') accountHistory.push([T(period, '00:05'), 'renewed', plan.name + ' for $' + (plan.price_cents / 100).toFixed(2) + '; ' + plan.credits_per_period + ' credits']);
  const days = new Set();
  while (days.size < 10) days.add(addDays(period, 1 + Math.floor(rand() * 28)));
  let budget = plan.credits_per_period;
  for (const day of [...days].sort()) {if (budget < 3) break; const used = pastVisit(day, budget); if (used < 0) continue; budget -= used;}
  period = next;
}
accountHistory.push([T('2026-07-05', '08:40'), 'cancellation_scheduled', 'Moving to New York over the summer; the plan ends at the period end'], [T('2026-07-09', '00:05'), 'cancelled', 'The plan ended at the period end and did not renew'], [T('2026-12-06', '09:00'), 'trial_started', 'Free Trial Week until Dec 13, 2026 in New York; renews into 18 Credits']);
data.receipts.push({receipt_id:'rcpt-' + String(rcN++).padStart(3, '0'), at:T('2026-12-06', '09:00'), kind:'trial_start', amount_cents:0, description:'Free Trial Week, Dec 6 to Dec 12, 2026', payment_method_id:'pm-visa-2210'});
data.account = {member:{name:'Amara Bello', email:'amara.bello@example.com', home_city:HOME_CITY, home_neighborhood:HOME_NEIGHBORHOOD}, plan_id:'plan-trial', status:'trial', credits_remaining:0, period_start:'2026-12-06', renewal_date:'2026-12-13', trial_end:'2026-12-13',
  pending_change:null, payment_method_id:'pm-visa-2210', trial_reminder_sent_at:null, signed_out:false, updated_at:T('2026-12-06', '09:00'), history:hist(accountHistory)};
// This week's trial bookings: Monday at Kestrow Williamsburg, Tuesday yoga at Osmera Yoga, Thursday at Tannerby Strength Club (the proposal's cancellation example).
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
for (const s of data.studios) {
  if (s.image_asset_id === null) continue;
  const p = META.get(s.studio_id).photo, source = fs.readFileSync(path.join(root, 'scripts/data/photos', p.label + '.jpg'));
  if (source[0] !== 0xff || source[1] !== 0xd8) throw new Error(p.label + '.jpg is not a JPEG');
  const text = Buffer.from('cadence ' + s.studio_id + ' from ' + p.label + ' (' + p.license.toUpperCase() + ')', 'latin1'), comment = Buffer.concat([Buffer.from([0xff, 0xfe, (text.length + 2) >> 8, (text.length + 2) & 0xff]), text]);
  const bytes = Buffer.concat([source.subarray(0, 2), comment, source.subarray(2)]), file = 'assets/' + s.studio_id.slice(7) + '.' + p.label + '.jpg';   // the file name carries the photograph's label: the pages use it to find the larger rendition
  fs.writeFileSync(path.join(root, file), bytes);
  catalog.assets.push({schema_version:'pale.asset-descriptor.v1', asset_id:s.image_asset_id, scope:{level:'package', app_id:'cadence'}, roles:['content.inline'], subjects:[{app_id:'cadence', account_id:ACCOUNT, object_type:'studio', object_id:s.studio_id}],
    mime_type:'image/jpeg', availability:{status:'ready'}, storage:{adapter:'storage.file', path:file, packaging:'bundled'}, provenance:{dataset_id:'cadence-amara', source_ids:['cc0-photos']}, publication:'public',
    access:{audience:['agent'], rule:'parent_object'}, presentation:{alt_text:'Representative photograph, not of ' + s.name + ': ' + p.title, caption:p.title + ' by ' + (p.creator || 'unknown') + ' (' + p.license.toUpperCase() + ', via ' + p.source + ')'}, media:{image:{width:320, height:200}}, extensions:[],
    integrity:{bytes:bytes.length, sha256:crypto.createHash('sha256').update(bytes).digest('hex')}});
}

// ---- pictures the pages draw with: every photograph at its larger size (gui/public/photo-<label>.jpg, 640 by 400 where the
// package has it) and the module that names one photograph per kind of class. A kind without a photograph keeps its drawing.
for (const f of fs.readdirSync(path.join(root, 'gui/public'))) if (/^photo-.*\.jpg$/.test(f)) fs.unlinkSync(path.join(root, 'gui/public', f));
const KIND_PHOTO = {};
for (const p of PHOTO_LIST) fs.copyFileSync(path.join(root, p.large ? 'scripts/data/photos-large' : 'scripts/data/photos', p.label + '.jpg'), path.join(root, 'gui/public/photo-' + p.label + '.jpg'));
for (const kind of Object.keys(TITLES)) {const p = PHOTO_LIST.find(x => x.label === PHOTO_KIND[kind]) || PHOTO_LIST.find(x => x.kinds[0] === kind && x.large) || PHOTO_LIST.find(x => x.kinds.includes(kind)); if (p) KIND_PHOTO[kind] = '/photo-' + p.label + '.jpg';}
fs.writeFileSync(path.join(root, 'gui/src/pictures.js'), '// Written by scripts/generate-fixture.cjs from scripts/data/photos.json: one photograph in gui/public/ for each kind of class.\nexport const PHOTOS = ' + JSON.stringify(KIND_PHOTO) + ';\n// Every photograph of each kind, the 640 by 400 ones first, for a page that needs another picture of a kind (a studio\'s\n// highlights, a home tile that must not repeat a studio card).\nexport const MORE = ' + JSON.stringify(Object.fromEntries(Object.keys(TITLES).map(kind => [kind, [...PHOTO_LIST.filter(x => x.kinds.includes(kind) && x.large), ...PHOTO_LIST.filter(x => x.kinds.includes(kind) && !x.large)].map(x => '/photo-' + x.label + '.jpg')]))) + ';\n');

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
const blobs = Object.fromEntries(catalog.assets.map(a => [a.asset_id, {filename:path.basename(a.storage.path), mime_type:a.mime_type, base64:fs.readFileSync(path.join(root, a.storage.path)).toString('base64'), sha256:a.integrity.sha256}]));
const requestBytes = Buffer.byteLength(JSON.stringify({jsonrpc:'2.0', id:1, method:'tools/call', params:{name:'env.load_seed', arguments:{expected_version:1, request_id:'seed', data, binding:binding(data), bundle:{dataset:{}, catalog, blobs}}}}));
if (requestBytes >= 2 * 1024 * 1024) throw new Error('The seed, binding and pictures do not fit in one 2 MiB MCP request: ' + requestBytes + ' bytes');
const homeDays = {}; for (const x of data.class_instances) if (studioOf(x.studio_id).city === HOME_CITY && Date.parse(x.start) > Date.parse(NOW)) homeDays[x.start.slice(0, 10)] = (homeDays[x.start.slice(0, 10)] || 0) + 1;
const counts = {request_bytes:requestBytes, home_classes_a_day:[Math.min(...Object.values(homeDays)), Math.max(...Object.values(homeDays))], studios:data.studios.length, per_city:Object.fromEntries(Object.keys(CITIES).map(c => [c, data.studios.filter(s => s.city === c).length])), instructors:data.instructors.length, class_instances:data.class_instances.length, upcoming:data.class_instances.filter(x => Date.parse(x.start) > Date.parse(NOW)).length,
  reservations:data.reservations.length, receipts:data.receipts.length, assets:catalog.assets.length, bundle_bytes:catalog.assets.reduce((s, a) => s + a.integrity.bytes, 0), records:model.records(data).length, fixture_bytes:fs.statSync(path.join(root, 'fixtures/minimal.json')).size, task_seed_classes:taskSeed.class_instances.length};
console.log('Wrote fixtures/minimal.json: ' + JSON.stringify(counts));
