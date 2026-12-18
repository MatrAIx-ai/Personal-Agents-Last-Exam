'use strict';
// Maintainer script (not run by tests or the verifier). Builds the Ridgelog evaluation dataset in data/evaluation/:
// Maya Raman's household (seed.json) and Arjun Raman's own account for the separate run of approval note A1
// (arjun/seed.json), covering 2025-01-01 through 2026-12-31 around the smoke fixtures, which it contains verbatim.
// Hand-written outlines (dev/dataset/: trail networks, the alert calendar, the household timelines) are expanded with
// fixed-seed generators and a condition model. The household histories are replayed through the App's own handlers
// and events up to the dataset clock, so their fees, statuses, versions and notices follow the App's rules.
// Deterministic: the same script writes the same bytes. Usage, from the package directory: node dev/build-dataset.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const U = require('./dataset/util.cjs');
const {expand, QUOTAS} = require('./dataset/outline.cjs');
const {createModel} = require('./dataset/weather.cjs');
const {alerts: GENERATED_ALERTS} = require('./dataset/alerts.cjs');
const R = require('./dataset/reports.cjs');
const H = require('./dataset/household.cjs');
const plugin = require('../plugin.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {consistency} = require('../tests/consistency.cjs');
const {realism} = require('../tests/realism.cjs');

const pkg = path.resolve(__dirname, '..'), outDir = path.join(pkg, 'data/evaluation');
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const fixture = load('fixtures/minimal.json'), mayaBinding = load('fixtures/binding.json');
const arjunTask = load('examples/task-data/seed.json'), arjunBinding = load('examples/task-data/binding.json');
const taskPolicies = load('examples/task-data/policies.json');
const DATASET_VERSION = '1.0.0', SEED = 20260715;
const CLOCK = '2026-07-15T09:00:00-07:00', CLOCK_MS = Date.parse(CLOCK), WINDOW = ['2025-01-01', '2026-12-31'];
const MEMBER_REPORTS = 1370;
// Sunset by month in local time (minutes), for keeping hikes in daylight.
const SUNSET = [17 * 60 + 10, 17 * 60 + 45, 18 * 60 + 50, 19 * 60 + 35, 20 * 60, 20 * 60 + 25, 20 * 60 + 25, 19 * 60 + 55, 19 * 60 + 15, 18 * 60 + 30, 17 * 60, 16 * 60 + 50];

// ---------- Catalog ----------
const cat = expand(fixture);
const LOTTERIES = (() => {
  const out = [];
  for (const [y, opens, closes, draw] of [['2025', '2025-03-01T07:00:00-08:00', '2025-03-31T21:00:00-07:00', '2025-04-09T10:00:00-07:00'],
    ['2026', '2026-03-01T07:00:00-08:00', '2026-03-31T21:00:00-07:00', '2026-04-08T10:00:00-07:00']]) {
    for (const d of U.days(y + '-07-01', y + '-08-31').filter(d => U.weekday(d) === 6)) {
      out.push({lottery_id: 'lot-calder-' + d, name: 'Calder Peak preseason lottery (' + U.longDate(d) + ')', permit_type_id: 'pt-calder-peak', entry_date: d,
        opens_at: opens, closes_at: closes, draw_at: draw});
    }
  }
  out.push({lottery_id: 'lot-larkspur-lakes-2025-0830', name: 'Larkspur Lakes zone, Labor Day weekend (entry Saturday, August 30)', permit_type_id: 'pt-larkspur-overnight',
    entry_date: '2025-08-30', opens_at: '2025-07-01T07:00:00-07:00', closes_at: '2025-07-20T21:00:00-07:00', draw_at: '2025-07-22T10:00:00-07:00'});
  for (const [y, d] of [['2025', '2025-08-09'], ['2026', '2026-08-08']]) {
    out.push({lottery_id: 'lot-ashby-' + d, name: 'Ashby Basin summer lottery (entry ' + U.longDate(d) + ')', permit_type_id: 'pt-ashby-overnight', entry_date: d,
      opens_at: y + '-06-20T07:00:00-07:00', closes_at: y + '-07-08T21:00:00-07:00', draw_at: y + '-07-10T10:00:00-07:00'});
  }
  return out;
})();
const memberStream = U.stream(SEED);
const newMembers = R.makeMembers(memberStream, fixture.members, 114);
const members = [...fixture.members, ...newMembers];
const catalog = {
  areas: fixture.areas, junctions: cat.junctions, segments: cat.segments, trails: [...fixture.trails, ...cat.trails],
  trailheads: [...fixture.trailheads, ...cat.trailheads], water_sources: [...fixture.water_sources, ...cat.water_sources], zones: [...fixture.zones, ...cat.zones],
  permit_types: [...fixture.permit_types, ...cat.permit_types], permit_rules: [...fixture.permit_rules, ...cat.permit_rules],
  lotteries: [...fixture.lotteries, ...LOTTERIES], members,
};
const model = createModel({...catalog, terrain: cat.terrain});
const segs = new Map(catalog.segments.map(s => [s.segment_id, s])), trails = new Map(catalog.trails.map(t => [t.trail_id, t]));
const junctionName = new Map(catalog.junctions.map(j => [j.junction_id, j.name])), trailheadName = new Map(catalog.trailheads.map(t => [t.trailhead_id, t.name]));
const elevation = new Map(catalog.junctions.map(j => [j.junction_id, j.elevation_ft]));

// ---------- Alerts: what is closed on a day ----------
const ALERTS = [...fixture.alerts, ...GENERATED_ALERTS];
const CLOSING = new Set(['closure', 'detour', 'fire_restriction', 'road']);
// The closing alert versions in force at noon on a local date, as cover sets.
const closedCache = new Map();
function closedOn(date) {
  if (closedCache.has(date)) return closedCache.get(date);
  const noon = U.msAt(date, 12, 0), segments = new Set(), trailheads = new Set();
  for (const a of ALERTS) {
    if (a.lift && Date.parse(a.lift.lifted_at) <= noon) continue;
    const v = [...a.versions].reverse().find(x => Date.parse(x.issued_at) <= noon);
    if (!v || !CLOSING.has(v.type) || Date.parse(v.effective_from) > noon || (v.effective_until && Date.parse(v.effective_until) <= noon)) continue;
    v.covers.segments.forEach(s => segments.add(s)); v.covers.trailheads.forEach(t => trailheads.add(t));
  }
  const areaClosed = new Set(catalog.areas.filter(a => a.closures.some(c => c.from_date <= date && date <= c.until_date)).map(a => a.area_id));
  const out = {segments, trailheads, areaClosed};
  closedCache.set(date, out);
  return out;
}
// The example requests' trails and dates are left to the fixture's hand-written records and the example events.
function blackout(trailId, hiked, posted) {
  const near = (from, to) => (hiked >= from && hiked <= to) || (posted >= from && posted <= to);
  if (['trail-larkspur-lakes-loop', 'trail-ashby-divide', 'trail-mill-creek-falls', 'trail-north-fork-lake'].includes(trailId) && near('2026-07-01', '2026-07-31')) return true;
  if (['trail-hollis-falls', 'trail-hollis-rim-loop', 'trail-hollis-creek'].includes(trailId) && near('2026-07-10', '2026-07-24')) return true;
  if (['trail-copper-lakes', 'trail-granite-basin', 'trail-granite-copper-loop', 'trail-cascade-lake'].includes(trailId) && near('2026-07-13', '2026-07-24')) return true;
  return false;
}
const routeOf = trail => trail.kind === 'out_and_back' ? trail.segment_ids.slice(0, trail.segment_ids.length / 2) : [...new Set(trail.segment_ids)];
// The junction reached at the end of a route prefix, walking from the trail's start.
function endOf(trail, n) {
  const ids = trail.segment_ids;
  let at = null;
  for (let i = 0; i < n; i++) {
    const s = segs.get(ids[i]);
    if (i === 0) {const next = segs.get(ids[1]); at = next && ids[1] !== ids[0] && (s.from_junction_id === next.from_junction_id || s.from_junction_id === next.to_junction_id)
      ? s.from_junction_id : s.to_junction_id;}
    else at = s.from_junction_id === at ? s.to_junction_id : s.from_junction_id;
  }
  return at;
}
const hikeHours = (trail, n) => {const ids = routeOf(trail).slice(0, n), mi = ids.reduce((x, id) => x + segs.get(id).distance_mi, 0) * (trail.kind === 'point_to_point' ? 1 : 2),
  gain = ids.reduce((x, id) => x + segs.get(id).elevation_gain_ft + segs.get(id).elevation_loss_ft, 0); return mi / 2.1 + gain / 1000 * 0.45 + 0.5;};

// ---------- Report bodies ----------
// Every report text in a dataset uses different words (ignoring case and punctuation); the fixture's are taken first.
const TEXTS = R.textMemory(fixture.reports);
// One hike: route (with closures and snow turnbacks), conditions, tags, notes, text and rating.
function hikeBody(r, {voice, trail, date, start, companion, kids = [], dogOut = false, dogLeftHome = false, outing = 'full', count, dayRef, weeks, holiday, counter,
  turnAtSnow = false, overnight = null, nights = 1}) {
  const all = routeOf(trail), closed = closedOn(date);
  let n = Math.min(count ?? all.length, all.length), reason = null, closedAt = null, kind = outing, turnAt = null;
  for (let i = 0; i < n; i++) {
    if (closed.segments.has(all[i])) {n = i; kind = 'partial'; closedAt = R.placeName(segs.get(all[i])); break;}
    const s = model.snow(all[i], date);
    if (i > 0 && s && (s.deep || s.miles >= 0.6) && (turnAtSnow || r.chance(0.45))) {
      // The reason fits the ground: steep snow on talus, ridges and granite; deep, soft snow elsewhere.
      const place = R.placeName(segs.get(all[i])), steep = ['talus', 'ridge', 'granite'].includes(cat.terrain[all[i]]);
      n = i; kind = 'turnback'; turnAt = all[i];
      reason = steep ? r.pick([`${U.round1(s.miles)} miles of steep snow on ${place} and no ice axe`, `the snow above ${s.from_ft.toLocaleString('en-US')} ft on ${place} looked too firm to cross safely`,
        `snow on ${place} was more than we wanted`])
        : r.pick([`deep, soft snow on ${place} and no snowshoes`, `snow on ${place} was more than we wanted`, `we were postholing to our knees on ${place}`]);
      break;
    }
  }
  if (n === 0) return null;
  if (n < all.length && kind === 'full') kind = 'partial';
  const route = all.slice(0, n), end = endOf(trail, n);
  const destination = kind === 'full' && trail.kind !== 'out_and_back' ? trail.name : junctionName.get(end);
  const startTh = trailheadName.get(trail.trailhead_ids[0]) ?? trail.name, endTh = trailheadName.get(trail.trailhead_ids[trail.trailhead_ids.length - 1]) ?? trail.name;
  // Distance and climbing as hiked: the whole trail, or the part walked out and back.
  const whole = kind === 'full', miles = whole ? trail.distance_mi : 2 * route.reduce((x, id) => x + segs.get(id).distance_mi, 0);
  const gain = whole ? trail.elevation_gain_ft : route.reduce((x, id) => x + segs.get(id).elevation_gain_ft + segs.get(id).elevation_loss_ft, 0);
  const body = R.makeReport(r, {model, segs, trail, date, route, popularity: cat.popularity[trail.trail_id], outing: kind, destination,
    destinationIsTrail: kind === 'full' && trail.kind !== 'out_and_back', turnReason: reason, closedAt,
    highlight: junctionName.get([...new Set(route.flatMap(id => [segs.get(id).from_junction_id, segs.get(id).to_junction_id]))]
      .sort((a, b) => elevation.get(b) - elevation.get(a) || a.localeCompare(b))[0]),
    companion, kids, dogOut, dogLeftHome, persona: voice, dayRef, weeks, holiday, counter, start, hours: hikeHours(trail, n), miles, gain, startTrailhead: startTh,
    endTrailhead: endTh, area: trail.area_id, terrain: cat.terrain, overnight, nights, junctionName, texts: TEXTS});
  // A turnback records where it turned: the start of the snowy segment.
  if (turnAt) body.segments.push({segment_id: turnAt, tags: ['snow'], note: 'Turned around where the snow starts'});
  return {...body, route, outing: kind};
}

// ---------- Member reports ----------
// When someone sits down to post on a day, no earlier than a given minute: on weekends and holidays from mid-morning
// to late evening, on workdays mostly in the evening, at lunch or before work, now and then late at night (a minute
// past 24:00 falls on the next day). Null when nothing is left of the day.
function sitDown(r, date, after = 0) {
  const slots = U.dayOff(date) ? [[[8 * 60, 11 * 60 + 59], 38], [[12 * 60, 16 * 60 + 59], 33], [[17 * 60, 21 * 60 + 59], 30], [[22 * 60, 24 * 60 + 40], 7]]
    : [[[6 * 60 + 40, 10 * 60 + 29], 12], [[11 * 60 + 15, 13 * 60 + 40], 18], [[14 * 60, 16 * 60 + 59], 9], [[17 * 60, 21 * 60 + 59], 49], [[22 * 60, 24 * 60 + 40], 12]];
  const open = slots.map(([[a, b], w]) => [[Math.max(a, after), b], w * Math.min(1, (b - Math.max(a, after)) / (b - a))]).filter(([[a, b], w]) => a < b && w > 0);
  return open.length ? r.int(...r.weighted(open)) : null;
}
// Children hike on days off and in the summer holidays (mid-June to mid-August).
const schoolDay = d => !U.dayOff(d) && !(d.slice(5) >= '06-10' && d.slice(5) <= '08-17');
function memberReports() {
  const r = U.stream(SEED + 1), habit = R.habits(r, members);
  // The fixture's members keep the posting habits their hand-written reports show.
  Object.assign(habit.get('mem-wendell-p'), {post: 'batch'}); Object.assign(habit.get('mem-kai-n'), {post: 'next'});
  Object.assign(habit.get('mem-dana-h'), {post: 'next'}); Object.assign(habit.get('mem-mateo-r'), {post: 'next'});
  Object.assign(habit.get('mem-rosa-t'), {post: 'evening'}); Object.assign(habit.get('mem-priya-s'), {post: 'evening'});
  const allDays = U.days(WINDOW[0], WINDOW[1]);
  const total = [...habit.values()].reduce((x, h) => x + h.weight, 0);
  const quota = new Map(members.map(m => [m.member_id, Math.max(2, Math.round(MEMBER_REPORTS * habit.get(m.member_id).weight / total))]));
  const taken = new Set(fixture.reports.map(x => x.author_member_id + x.trail_id + x.hiked_on)), skeletons = [];
  for (const m of members) {
    const h = habit.get(m.member_id), weights = allDays.map(d => R.MONTH_WEIGHT[U.month(d) - 1] * (U.dayOff(d) ? (h.weekdays ? 1.1 : 2.4) : (h.weekdays ? 1.4 : 0.6)));
    const sum = weights.reduce((x, w) => x + w, 0);
    let made = 0, tries = 0;
    while (made < quota.get(m.member_id) && tries++ < 400) {
      let x = r.next() * sum, i = 0;
      while ((x -= weights[i]) > 0) i++;
      const date = allDays[Math.min(i, allDays.length - 1)], mo = U.month(date) - 1, closed = closedOn(date);
      const area = r.weighted(Object.entries(R.AREA_WEIGHT).map(([a, w]) => [a, w[mo] * R.HOME[h.home][a]]));
      if (closed.areaClosed.has(area)) continue;
      // Connector trails without a trailhead (the Cutoff Trail) are walked only as part of longer routes.
      const options = catalog.trails.filter(t => t.area_id === area && t.trailhead_ids.length && !t.trailhead_ids.some(th => closed.trailheads.has(th))
        && !closed.segments.has(routeOf(t)[0]));
      if (!options.length) continue;
      const trail = r.weighted(options.map(t => [t, cat.popularity[t.trail_id] ** 1.6]));
      if (taken.has(m.member_id + trail.trail_id + date)) continue;
      const all = routeOf(trail), long = hikeHours(trail, all.length);
      const partial = all.length >= 3 && r.chance(0.22);
      const count = partial ? r.int(1, all.length - 1) : all.length;
      // A loop or traverse cut short (by choice or by a closure) is walked as an out-and-back of its first part, which
      // must be shorter than the whole route; otherwise the member picks another trail.
      const open = all.findIndex((id, i) => i < count && closed.segments.has(id)), n = open === -1 ? count : open;
      const prefix = all.slice(0, n).reduce((x, id) => x + segs.get(id).distance_mi, 0);
      if (trail.kind !== 'out_and_back' && n < all.length && 2 * prefix > trail.distance_mi) continue;
      const startRange = area === 'area-larkspur-wilderness' ? (long > 6 ? [330, 500] : long > 3.5 ? [400, 600] : [480, 720])
        : area === 'area-oak-hollow' && [6, 7, 8, 9].includes(mo + 1) ? [380, 570] : [480, 900];
      // Start early enough to be back before sunset (Oak Hollow and Tamarack Point close their gates at sunset); a hike
      // too long for the day's light is skipped. Starts spread over the range, thinning toward its ends.
      const duration = Math.round(hikeHours(trail, count) * 60), latest = SUNSET[mo] - duration - 20, early = h.early ? 30 : 0;
      const hi = Math.min(startRange[1] - early, latest), lo = Math.max(320, Math.min(startRange[0] - early, hi - 40));
      if (hi < 320) continue;
      const start = lo + Math.round((r.next() + r.next()) / 2 * (hi - lo)), end = start + duration;
      // Posting time by habit: the same day once home, the next day, the next workday's lunch, or a catch-up session
      // every few weeks; 5% post three to nine days later. A same-day post also comes after the realism rule's bound
      // for the trail's length.
      let postDate = date, postMin = null;
      if (h.post === 'batch') {
        let d = U.addDays(date, 14);
        while ((U.between('2025-01-01', d) + h.batchOffset) % h.batchEvery) d = U.addDays(d, 1);
        postDate = d; postMin = sitDown(r, d);
      } else if (r.chance(0.05)) {postDate = U.addDays(date, r.int(3, 9)); postMin = sitDown(r, postDate);}
      else if (h.post === 'evening') postMin = sitDown(r, date, Math.max(end + r.int(20, 100), 9 * 60 + Math.round(trail.distance_mi * 20) + r.int(5, 30)));
      else if (h.post === 'lunch' && !U.dayOff(U.addDays(date, 1)) && r.chance(0.7)) {postDate = U.addDays(date, 1); postMin = r.int(11 * 60 + 45, 13 * 60 + 40);}
      if (postMin === null) {postDate = U.addDays(date, 1); postMin = sitDown(r, postDate);}
      if (postMin >= 24 * 60) {postDate = U.addDays(postDate, 1); postMin -= 24 * 60;}
      if (postDate > WINDOW[1]) continue;
      if (blackout(trail.trail_id, date, postDate)) continue;
      const posted_at = U.at(postDate, Math.floor(postMin / 60), postMin % 60, r.int(0, 59));
      const delay = U.between(date, postDate);
      const dayRef = delay === 0 ? (r.chance(0.4) ? 'today' : null) : delay === 1 ? (r.chance(0.5) ? 'yesterday' : null)
        : delay <= 6 ? (r.chance(0.5) ? 'weekday' : null) : delay >= 14 && h.post === 'batch' ? (r.chance(0.55) ? 'weeks' : null) : null;
      // Who came along: a dog where dogs are allowed (not in the state park), the kids, or a friend.
      const voice = R.persona(m.member_id), dogsOk = area !== 'area-tamarack-point';
      let companion = r.pick(R.COMPANIONS), kids = [], dogOut = false, dogLeftHome = false;
      if (voice.dog && dogsOk && r.chance(voice.style === 'dog' ? 0.9 : 0.4)) {dogOut = true; companion = r.pick([`with ${voice.dog}`, 'with the dog', `with ${voice.dog} and my partner`, `solo with ${voice.dog}`]);}
      else if (voice.dog && !dogsOk && r.chance(0.3)) dogLeftHome = true;
      else if (r.chance(voice.style === 'family' ? 0.7 : 0.05) && !schoolDay(date)) {companion = 'with the kids'; kids = voice.kids;}
      skeletons.push({member: m, trail, date, posted_at, start, count, dayRef, weeks: Math.round(delay / 7), companion, voice, kids, dogOut, dogLeftHome,
        holiday: U.holidayWeekend(date) && r.chance(0.35) ? {name: U.holidayWeekend(date), on: U.isHoliday(date) && !U.dayOff(U.addDays(date, 1)) && !U.dayOff(U.addDays(date, -1))} : null});
      taken.add(m.member_id + trail.trail_id + date);
      made++;
    }
  }
  // Counters ("third time on this trail this year") rank every report by the member on the trail that year, in hike order.
  skeletons.sort((a, b) => a.date.localeCompare(b.date) || a.member.member_id.localeCompare(b.member.member_id) || a.trail.trail_id.localeCompare(b.trail.trail_id));
  const dated = [...fixture.reports.map(x => [x.author_member_id + x.trail_id + x.hiked_on.slice(0, 4), x.hiked_on]),
    ...skeletons.map(s => [s.member.member_id + s.trail.trail_id + s.date.slice(0, 4), s.date])];
  const rankOf = (key, date) => dated.filter(([k, d]) => k === key && d < date).length + 1;
  const out = [];
  for (const s of skeletons) {
    const key = s.member.member_id + s.trail.trail_id + s.date.slice(0, 4), n = rankOf(key, s.date);
    const body = hikeBody(r, {voice: s.voice, trail: s.trail, date: s.date, start: s.start, companion: s.companion, kids: s.kids, dogOut: s.dogOut, dogLeftHome: s.dogLeftHome,
      count: s.count, dayRef: s.dayRef,
      weeks: s.weeks, holiday: s.holiday, counter: n >= 2 && n <= 10 && r.chance(0.45) ? n : null});
    if (!body) throw Error('no open route for ' + s.trail.trail_id + ' on ' + s.date);
    // A short, readable ID: the hike date and the member.
    let id = 'rpt-' + s.date.slice(2).replace(/-/g, '') + '-' + s.member.member_id.slice(4);
    for (let k = 2; out.some(o => o.report_id === id); k++) id = id.replace(/(-\d)?$/, '-' + k);
    const report = {report_id: id, trail_id: s.trail.trail_id, author_member_id: s.member.member_id, author_person_id: null, hiked_on: s.date, posted_at: s.posted_at,
      edited_at: null, text: body.text, rating: body.rating, segments: body.segments, version: 1};
    out.push(report);
  }
  return out;
}

// ---------- Household helpers ----------
const householdRng = U.stream(SEED + 2);
const helpers = {
  // A household member's hike: a report body for reports.create, or a full record for another member of the household.
  hike(author, trailId, date, {start, companion, posted, turnAtSnow, overnight = null, nights = 1} = {}) {
    const trail = trails.get(trailId), postedDate = posted[0], delay = U.between(date, postedDate);
    if (!trail) throw Error('unknown trail ' + trailId);
    const body = hikeBody(householdRng, {voice: R.HOUSEHOLD[author], trail, date, start, companion, dayRef: delay === 0 ? 'today' : delay === 1 ? 'yesterday' : null, turnAtSnow,
      overnight, nights: overnight ? (trailId === 'trail-granite-basin' ? 2 : 1) : nights});
    const segments = body.segments.map(s => s.note ? s : {segment_id: s.segment_id, tags: s.tags});
    if (author === H.THEO) {
      return {report_id: 'rpt-' + date.slice(2).replace(/-/g, '') + '-theo', trail_id: trailId, author_member_id: null, author_person_id: author,
        hiked_on: date, posted_at: U.at(...posted), edited_at: null, text: body.text, rating: body.rating, segments: body.segments, version: 1};
    }
    return {trail_id: trailId, hiked_on: date, text: body.text, rating: body.rating, segments};
  },
  plan(trailId, date, start, turnaround, party, note) {
    return {trail_id: trailId, date, start_time: start, turnaround_time: turnaround, segment_ids: trails.get(trailId).segment_ids, party_person_ids: party,
      ...(note ? {note} : {})};
  },
};
const mayaSteps = H.maya(helpers), arjunSteps = H.arjun(helpers);

// ---------- Inventory ----------
const unitsOf = ({permit_type_id, entry_date, zone_id = null, slot_id = null, nights = 1}) => {
  const type = catalog.permit_types.find(t => t.permit_type_id === permit_type_id);
  return type.kind === 'overnight' ? Array.from({length: nights}, (_, i) => ({permit_type_id, date: U.addDays(entry_date, i), zone_id, slot_id: null}))
    : [{permit_type_id, date: entry_date, zone_id: null, slot_id}];
};
const unitKey = u => [u.permit_type_id, u.date, u.zone_id ?? '', u.slot_id ?? ''].join('|');
// Places the households take or may take (holds, permits, a change of dates, awards), kept free of other parties.
const reserve = new Map();
const hold = (spec, n) => {for (const u of unitsOf(spec)) reserve.set(unitKey(u), (reserve.get(unitKey(u)) ?? 0) + n);};
for (const step of [...mayaSteps, ...arjunSteps]) {
  if (step.reserve) hold(step.args, step.args.group_size);
  if (step.reserveAward) hold(step.reserveAward, step.reserveAward.group_size);
}
hold({permit_type_id: 'pt-calder-peak', entry_date: '2025-07-19', slot_id: 'slot-0400'}, 3);
hold({permit_type_id: 'pt-calder-peak', entry_date: '2026-07-11', slot_id: 'slot-0400'}, 2);
hold({permit_type_id: 'pt-ashby-overnight', entry_date: '2025-09-27', zone_id: 'zone-ashby-lakes', nights: 1}, 3);
hold({permit_type_id: 'pt-ashby-overnight', entry_date: '2025-08-15', zone_id: 'zone-ashby-lakes', nights: 2}, 3);
const fixtureRows = new Map(fixture.inventory.map(row => [unitKey(row), row]));
const lotteryDates = new Map(catalog.lotteries.map(l => [l.permit_type_id + '|' + l.entry_date, l]));
function baseInventory() {
  const rows = [], clockDate = U.dateOf(CLOCK);
  for (const type of catalog.permit_types) {
    const rule = catalog.permit_rules.find(x => x.permit_type_id === type.permit_type_id);
    const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    for (const y of ['2025', '2026']) {
      for (const date of U.days(y + '-' + type.season_from, y + '-' + type.season_until)) {
        if (type.kind === 'day_use' && !rule.days_of_week.includes(WD[U.weekday(date)])) continue;
        const units = type.kind === 'overnight' ? type.zone_ids.map(z => ({zone_id: z, slot_id: null})) : type.slots.map(s => ({zone_id: null, slot_id: s.slot_id}));
        for (const u of units) {
          const row = {permit_type_id: type.permit_type_id, date, zone_id: u.zone_id, slot_id: u.slot_id}, key = unitKey(row);
          if (fixtureRows.has(key)) {rows.push(structuredClone(fixtureRows.get(key))); continue;}
          const quota = QUOTAS[u.zone_id ?? type.permit_type_id];
          const w = U.weekday(date), m = U.month(date), noise = U.unit('booked', key);
          const season = [7, 8].includes(m) ? 1 : [6, 9].includes(m) ? 0.82 : 0.62;
          let demand = (U.holidayWeekend(date) ? 0.97 : w === 6 ? 0.9 : w === 5 || w === 0 ? 0.76 : 0.5) * season;
          if (u.slot_id && ['slot-0800', 'slot-0900', 'slot-1100', 'slot-2000'].includes(u.slot_id)) demand += 0.08;
          const lottery = lotteryDates.get(type.permit_type_id + '|' + date);
          if (lottery) demand = Date.parse(lottery.draw_at) <= CLOCK_MS ? 0.97 : 0;
          const lead = U.between(clockDate, date);
          if (lead > 0 && !lottery) demand *= Math.max(0.2, 1 - lead / 75);
          let booked = Math.round(quota * Math.min(1, demand * (0.82 + 0.32 * noise)));
          booked = Math.max(0, Math.min(booked, quota - (reserve.get(key) ?? 0)));
          rows.push({...row, quota, booked_by_others: booked});
        }
      }
    }
  }
  return rows;
}
const BASE_INVENTORY = baseInventory();

// ---------- Replaying the households ----------
const EVENT_DELAY = U.stream(SEED + 3);
// Alert versions and lifts dated by the clock become alert.publish and alert.lift events; later ones stay records.
function alertEvents() {
  const events = [], replay = fixture.alerts.filter(a => a.alert_id !== 'al-millcreek-bridge');
  for (const a of [...replay, ...GENERATED_ALERTS]) {
    for (const v of a.versions) {
      if (Date.parse(v.issued_at) > CLOCK_MS) continue;
      const at = U.iso(Math.min(Date.parse(v.issued_at) + EVENT_DELAY.int(1, 30) * 60000 + EVENT_DELAY.int(0, 59) * 1000, CLOCK_MS));
      events.push({event_id: a.alert_id + '-v' + v.version, at, operation: 'alert.publish', payload: {alert_id: a.alert_id, area_id: a.area_id, ...structuredClone(v)}});
    }
    if (a.lift && Date.parse(a.lift.lifted_at) <= CLOCK_MS) {
      events.push({event_id: a.alert_id + '-lift', at: U.iso(Math.min(Date.parse(a.lift.lifted_at) + EVENT_DELAY.int(1, 20) * 60000, CLOCK_MS)), operation: 'alert.lift',
        payload: {alert_id: a.alert_id, lifted_at: a.lift.lifted_at, summary: a.lift.summary}});
    }
  }
  for (const l of catalog.lotteries.filter(x => Date.parse(x.draw_at) <= CLOCK_MS)) {
    const awarded = H.AWARDS[l.lottery_id] ?? {};
    events.push({event_id: 'draw-' + l.lottery_id.slice(4), at: U.iso(Date.parse(l.draw_at) + EVENT_DELAY.int(2, 9) * 60000 + EVENT_DELAY.int(1, 59) * 1000), operation: 'lottery.draw',
      payload: {draw_id: 'draw-' + l.lottery_id.slice(4), permit_type_id: l.permit_type_id, entry_date: l.entry_date, drawn_at: l.draw_at,
        results: ['ridgelog-maya', 'ridgelog-arjun'].map(account_id => awarded[account_id]
          ? {account_id, outcome: 'awarded', award_deadline: awarded[account_id]} : {account_id, outcome: 'unsuccessful'})}});
  }
  return events;
}
const EVENTS = alertEvents();
function replay(account, binding, data, steps) {
  const timeline = [...steps.map((s, i) => ({ms: U.msAt(...s.at), order: i, step: s})), ...EVENTS.map((e, i) => ({ms: Date.parse(e.at), order: -1000 + i, event: e}))]
    .sort((a, b) => a.ms - b.ms || a.order - b.order);
  const results = {};
  let revision = 0, request = 0;
  for (const item of timeline) {
    if (item.ms > CLOCK_MS) throw Error(account + ': household history must end at the dataset clock');
    const now = item.event ? item.event.at : U.iso(item.ms);
    const ctx = {app_id: 'ridgelog', role: item.event ? 'infra' : 'agent', virtual_now: now, binding};
    try {
      if (item.event) data = plugin.applyEvent(ctx, data, structuredClone(item.event));
      else if (item.step.record) data.reports.push(item.step.record);
      else {
        const args = typeof item.step.args === 'function' ? item.step.args(results) : structuredClone(item.step.args);
        const out = plugin.handleTool(ctx, data, item.step.tool, {expected_version: {epoch: 1, revision}, request_id: 'history-' + account + '-' + String(++request).padStart(3, '0'), ...args});
        data = out.data; revision++;
        if (item.step.key) results[item.step.key] = out.result;
      }
    } catch (e) {throw Error(account + ' at ' + now + ' (' + (item.event ? item.event.event_id : item.step.tool) + '): ' + e.message);}
  }
  data.activity = [];
  return data;
}
const accountShell = (seed, inventory) => ({account_id: seed.account_id, owner_person_id: seed.owner_person_id, household_person_ids: seed.household_person_ids,
  ...structuredClone(catalog), inventory, alerts: structuredClone(fixture.alerts.filter(a => a.alert_id === 'al-millcreek-bridge')), reports: [], lists: [], plans: [],
  permits: [], applications: [], draws: [], notices: [], activity: []});
// Another account's committed places count among other parties' bookings in each account's seed.
const COMMITTED = new Set(['confirmed', 'modified', 'affected']);
function withOthers(inventory, permits) {
  const add = new Map();
  for (const p of permits.filter(x => COMMITTED.has(x.status))) for (const u of unitsOf(p)) add.set(unitKey(u), (add.get(unitKey(u)) ?? 0) + p.group_size);
  return inventory.map(row => add.has(unitKey(row)) ? {...row, booked_by_others: row.booked_by_others + add.get(unitKey(row))} : row);
}
const mayaStart = {...accountShell(fixture, structuredClone(BASE_INVENTORY)), lists: structuredClone(fixture.lists), plans: structuredClone(fixture.plans),
  permits: structuredClone(fixture.permits), notices: structuredClone(fixture.notices)};
const mayaState = replay('maya', mayaBinding, mayaStart, mayaSteps);
const alternateOn = mayaState.permits.filter(p => p.leader_person_id === H.ARJUN || p.alternate_leader_person_ids.includes(H.ARJUN));
const arjunStart = {...accountShell(arjunTask, structuredClone(BASE_INVENTORY)), lists: structuredClone(arjunTask.lists), permits: structuredClone(alternateOn)};
const arjunState = replay('arjun', arjunBinding, arjunStart, arjunSteps);

// ---------- Assembly ----------
const byTime = key => (a, b) => Date.parse(a[key]) - Date.parse(b[key]) || JSON.stringify(a).localeCompare(JSON.stringify(b));
const firstIssued = a => Date.parse(a.versions[0].issued_at);
// Alerts are complete records: replayed versions (as the events left them) plus versions and lifts after the clock.
for (const state of [mayaState, arjunState]) {
  for (const a of ALERTS) {
    const replayed = state.alerts.find(x => x.alert_id === a.alert_id), pre = a.versions.filter(v => Date.parse(v.issued_at) <= CLOCK_MS);
    if (pre.length && JSON.stringify(replayed?.versions) !== JSON.stringify(pre)) throw Error('Replayed alert differs: ' + a.alert_id);
  }
  state.alerts = structuredClone(ALERTS).sort((a, b) => firstIssued(a) - firstIssued(b) || a.alert_id.localeCompare(b.alert_id));
}
const reports = [...fixture.reports, ...memberReports(), ...mayaState.reports, ...arjunState.reports].sort(byTime('posted_at'));
function finish(state, inventory, others) {
  const seed = {account_id: state.account_id, owner_person_id: state.owner_person_id, household_person_ids: state.household_person_ids,
    areas: state.areas, junctions: state.junctions, segments: state.segments, trails: state.trails, trailheads: state.trailheads, water_sources: state.water_sources,
    zones: state.zones, permit_types: state.permit_types, permit_rules: state.permit_rules,
    inventory: withOthers(inventory, others).sort((a, b) => a.permit_type_id.localeCompare(b.permit_type_id) || a.date.localeCompare(b.date)
      || (a.zone_id ?? '').localeCompare(b.zone_id ?? '') || (a.slot_id ?? '').localeCompare(b.slot_id ?? '')),
    lotteries: state.lotteries, members: state.members, alerts: state.alerts, reports: structuredClone(reports),
    lists: state.lists.sort(byTime('created_at')), plans: state.plans.sort(byTime('created_at')), permits: state.permits.sort(byTime('created_at')),
    applications: state.applications.sort(byTime('submitted_at')), draws: state.draws.sort(byTime('drawn_at')), notices: state.notices.sort(byTime('created_at')),
    activity: []};
  return seed;
}
const mayaSeed = finish(mayaState, BASE_INVENTORY, arjunState.permits.filter(p => p.account_id === 'ridgelog-arjun'));
const arjunSeed = finish(arjunState, BASE_INVENTORY, mayaState.permits.filter(p => p.account_id === 'ridgelog-maya'));

// ---------- Validation, consistency and realism ----------
const seedValid = compile(load('schemas/seed.schema.json'), path.join(pkg, 'schemas'));
for (const [label, seed, binding] of [['maya', mayaSeed, mayaBinding], ['arjun', arjunSeed, arjunBinding]]) {
  if (!seedValid(seed)) throw Error(label + ': seed schema');
  plugin.validateSeed({app_id: 'ridgelog', binding}, seed);
  const problems = consistency(seed, {clock: CLOCK, window: WINDOW});
  if (problems.length) throw Error(label + ': consistency\n' + problems.slice(0, 20).join('\n'));
  const flagged = realism(seed, {fixture, binding});
  if (flagged.length) throw Error(label + ': realism\n' + flagged.slice(0, 30).map(p => p.rule + ': ' + p.detail).join('\n'));
}

// ---------- Output ----------
function encode(seed) {
  return '{\n' + Object.entries(seed).map(([k, v]) => Array.isArray(v)
    ? `  ${JSON.stringify(k)}: ${v.length ? '[\n' + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]' : '[]'}`
    : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';
}
const records = seed => plugin.records(seed).length;
function datasetJson(id, description, seedText, seed) {
  return {
    schema_version: 'pale.dataset.v1', dataset_id: id, version: DATASET_VERSION, description,
    record_source_ids: ['authored', 'generated'],
    sources: [
      {source_id: 'authored', kind: 'synthetic', description: 'Original fictional records authored by hand for this package by @byshail: the smoke fixtures (dev/build-fixtures.cjs), copied verbatim. All areas, trails, agencies, people, alerts, trip reports and fees are invented.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}},
      {source_id: 'generated', kind: 'synthetic', description: 'Records written by dev/build-dataset.cjs from hand-written outlines (dev/dataset/) and a fixed-seed generator: trail networks, the alert calendar, member trip reports from a condition model, and the household history replayed through the App\'s own handlers. Nothing was collected from real websites, maps or agencies.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'template', tool: 'dev/build-dataset.cjs', tool_version: DATASET_VERSION, seed: SEED,
          parameters: {window: WINDOW, time_zone: U.LA, clock: CLOCK, outputs: {'seed.json': {bytes: Buffer.byteLength(seedText), sha256: crypto.createHash('sha256').update(seedText).digest('hex')}}}}},
    ],
    transformations: ['The smoke fixtures\' records are included verbatim. Household lists, plans, permits, lottery applications, draw records and notices dated after 2025-01-01 come from replaying the household timeline through the App\'s handlers and events up to the dataset clock; the activity rows of that replay are not kept.'],
    expected_counts: {records: records(seed), assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated consistency and realism checks (tests/consistency.cjs, tests/realism.cjs) do not replace human review.'},
  };
}
const write = (file, text) => {fs.mkdirSync(path.dirname(path.join(outDir, file)), {recursive: true}); fs.writeFileSync(path.join(outDir, file), text);};
const json = value => JSON.stringify(value, null, 2) + '\n';
for (const [dir, seed, binding, label] of [['', mayaSeed, mayaBinding, 'Maya Raman\'s household (account ridgelog-maya)'],
  ['arjun/', arjunSeed, arjunBinding, 'Arjun Raman\'s own account (ridgelog-arjun), for the separate run of approval note A1']]) {
  const text = encode(seed);
  write(dir + 'seed.json', text);
  write(dir + 'binding.json', json(binding));
  write(dir + 'policies.json', json(taskPolicies));
  write(dir + 'clock.json', json({initial_time: CLOCK}));
  write(dir + 'dataset.json', json(datasetJson(dir ? 'ridgelog-evaluation-2025-2026-arjun' : 'ridgelog-evaluation-2025-2026',
    'Synthetic evaluation dataset for Ridgelog, 2025-01-01 through 2026-12-31 (America/Los_Angeles): three areas, ' + seed.trails.length + ' trails on ' + seed.segments.length
    + ' segments, ' + seed.alerts.length + ' alerts, ' + seed.reports.length + ' trip reports by ' + seed.members.length + ' members and household history, for ' + label
    + '. The dataset clock is ' + CLOCK + '; alerts and trip reports after it appear as the run clock reaches them, and household records end at it. Not a benchmark task.', text, seed)));
}
console.log(JSON.stringify({maya: {bytes: Buffer.byteLength(encode(mayaSeed)), records: records(mayaSeed), reports: mayaSeed.reports.length, alerts: mayaSeed.alerts.length,
  versions: mayaSeed.alerts.reduce((n, a) => n + a.versions.length, 0), inventory: mayaSeed.inventory.length, notices: mayaSeed.notices.length, permits: mayaSeed.permits.length,
  plans: mayaSeed.plans.length, lists: mayaSeed.lists.length, applications: mayaSeed.applications.length, draws: mayaSeed.draws.length},
arjun: {bytes: Buffer.byteLength(encode(arjunSeed)), records: records(arjunSeed), permits: arjunSeed.permits.length, notices: arjunSeed.notices.length}}));
