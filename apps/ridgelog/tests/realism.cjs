'use strict';
// Record-by-record realism checks for a Ridgelog seed, written independently of dev/build-dataset.cjs: its own
// calendar, holidays and school terms, and rules about time spread, plausible hours, what a text may say on its own
// date, snow by elevation and month, how reports may disagree, fees, quotas and names, and how much report texts
// repeat themselves (sentences and word 5-grams) and how posting times spread over the day. Each rule returns problems as
// {rule, detail}. tests/business.test.cjs runs it on the delivered dataset (no problems) and on a deliberately bad copy
// with one mutation per rule (each rule fires). Records copied from the hand-written fixture are left out of the
// spread rules, as they are few and hand-timed.
const TZ = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function local(iso) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(Date.parse(iso))).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute), sec: Number(p.second), hhmm: `${p.hour}:${p.minute}`};
}
const day = d => new Date(Date.parse(d + 'T12:00:00Z'));
const weekdayOf = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day(d).getUTCDay()];
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const month = d => Number(d.slice(5, 7));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const WORDS = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12};

// US holidays (2025, 2026) and the long weekends around them.
const HOLIDAYS = {
  'New Year\'s Day': ['2025-01-01', '2026-01-01'], 'Martin Luther King Jr. Day': ['2025-01-20', '2026-01-19'], 'Presidents\' Day': ['2025-02-17', '2026-02-16'],
  'Memorial Day': ['2025-05-26', '2026-05-25'], 'Juneteenth': ['2025-06-19', '2026-06-19'], 'Fourth of July': ['2025-07-04', '2026-07-04'],
  'Labor Day': ['2025-09-01', '2026-09-07'], 'Thanksgiving': ['2025-11-27', '2026-11-26'], 'Christmas': ['2025-12-25', '2026-12-25'],
};
const holidayDates = new Set(Object.values(HOLIDAYS).flat());
const offDay = d => ['Saturday', 'Sunday'].includes(weekdayOf(d)) || holidayDates.has(d) || [...holidayDates].some(h => addDays(h, 1) === d && weekdayOf(h) === 'Thursday');
// Within a holiday's long weekend: Saturday to Monday for a Monday holiday, Thursday to Sunday for Thanksgiving.
function nearHoliday(name, d) {
  return HOLIDAYS[name].some(h => {const w = weekdayOf(h), from = w === 'Monday' ? addDays(h, -2) : h, to = w === 'Thursday' ? addDays(h, 3) : w === 'Friday' ? addDays(h, 2)
    : w === 'Saturday' ? addDays(h, 1) : h; return d >= addDays(from, -1) && d <= addDays(to, 1);});
}
// A teenager's school days (district calendar): weekdays in term, less breaks and holidays.
const TERMS = [['2025-01-06', '2025-06-06'], ['2025-08-20', '2025-12-19'], ['2026-01-05', '2026-06-05'], ['2026-08-19', '2026-12-18']];
const BREAKS = [['2025-03-31', '2025-04-04'], ['2025-11-24', '2025-11-28'], ['2026-03-30', '2026-04-03'], ['2026-11-23', '2026-11-27']];
const schoolDay = d => !offDay(d) && TERMS.some(([a, b]) => d >= a && d <= b) && !BREAKS.some(([a, b]) => d >= a && d <= b);

// Snow on a segment needs a high point at least this high in the month of the hike (ft).
const SNOW_FLOOR = {1: 3500, 2: 3500, 3: 4000, 4: 5000, 5: 6000, 6: 7500, 7: 8600, 8: 9800, 9: 8800, 10: 7500, 11: 5000, 12: 4000};
// Words a report may use only in some months (of hiked_on): [rule name, pattern, months].
const SEASON_WORDS = [
  ['wildflowers', /\bwildflowers?\b|\blupine\b|\bpoppies\b|paintbrush|shooting stars|sea pinks|goldfields/i, [3, 4, 5, 6, 7, 8]],
  ['fall color', /aspens?\b.*\b(gold|turning)|fall color/i, [9, 10]],
  ['gray whales', /gray whales?/i, [12, 1, 2, 3, 4]],
  ['frost', /\bfrost\b/i, [10, 11, 12, 1, 2, 3, 4]],
  ['mosquitoes', /mosquito/i, [5, 6, 7, 8, 9]],
  ['ticks', /\bticks?\b/i, [3, 4, 5, 6]],
  ['heat', /\bhot\b|\bheat\b/i, [5, 6, 7, 8, 9, 10]],
  ['green hills', /hills are bright green|everything is green|green grass/i, [11, 12, 1, 2, 3, 4, 5]],
  ['golden hills', /golden (hills|grass)/i, [6, 7, 8, 9, 10]],
  ['snowshoes', /(?<!no )snowshoe/i, [11, 12, 1, 2, 3, 4]],
  ['elk bugling', /bugl/i, [9, 10]],
  ['rattlesnakes', /rattlesnake/i, [4, 5, 6, 7, 8, 9, 10]],
];
// Texts may not name real parks, peaks or services.
const REAL_PLACES = /\b(Yosemite|Half Dome|Sierra Nevada|Lake Tahoe|Mount Whitney|Mt\.? Whitney|Rainier|Enchantments|Shasta|Big Sur|Point Reyes|Muir Woods|Mount Diablo|Mission Peak|Joshua Tree|Zion|Yellowstone|AllTrails|Recreation\.gov|North Cascades)\b/;

// Sunset by month in local time (minutes), about 38 degrees north with daylight saving time.
const SUNSET = [1030, 1065, 1130, 1175, 1200, 1225, 1225, 1195, 1155, 1110, 1020, 1010];
const share = (n, of) => of ? n / of : 0;

// Repetition and spread limits for datasets of 200 reports or more. A sentence (clock times read as #T, other numbers
// as #) may appear in at most 2% of reports; at most 0.05% of report pairs may share 20% or more of their word 5-grams
// (Jaccard); every posting hour from 07:00 to 22:59 has reports and no hour holds more than 15% of them.
const LIMITS = {min_reports: 200, sentence_share: 0.02, jaccard: 0.2, pair_share: 0.0005, hours: [7, 22], hour_share: 0.15};
const normalized = text => text.replace(/\b\d{1,2}:\d\d\s?[ap]m\b/gi, '#T').replace(/\d[\d,.]*/g, '#');
const sentencesOf = text => [...new Set((normalized(text).match(/[^.!?]+[.!?]+/g) ?? []).map(x => x.trim()))];
function shingles(text) {
  const w = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), out = new Set();
  for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' '));
  return out;
}
// Sentence counts (each counted once per report), the share of report pairs at or above the 5-gram threshold, and
// the posting hours (local) of the reports not copied from the fixture.
function textStats(seed, {fixture} = {}) {
  const reports = seed.reports, fxReports = new Set((fixture?.reports ?? []).map(r => r.report_id));
  const counts = new Map();
  for (const r of reports) for (const x of sentencesOf(r.text)) counts.set(x, (counts.get(x) ?? 0) + 1);
  const sentences = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const sets = reports.map(r => shingles(r.text)), index = new Map();
  sets.forEach((set, i) => {for (const g of set) {if (!index.has(g)) index.set(g, []); index.get(g).push(i);}});
  let close = 0;
  for (let i = 0; i < sets.length; i++) {
    const shared = new Map();
    for (const g of sets[i]) for (const j of index.get(g)) if (j > i) shared.set(j, (shared.get(j) ?? 0) + 1);
    for (const [j, n] of shared) if (n / (sets[i].size + sets[j].size - n) >= LIMITS.jaccard) close++;
  }
  const pairs = reports.length * (reports.length - 1) / 2, hours = Array(24).fill(0), generated = reports.filter(r => !fxReports.has(r.report_id));
  for (const r of generated) hours[Math.floor(local(r.posted_at).min / 60)]++;
  return {reports: reports.length, sentence_limit: Math.floor(reports.length * LIMITS.sentence_share), top_sentences: sentences.slice(0, 10).map(([sentence, n]) => ({sentence, reports: n})),
    over_limit: sentences.filter(([, n]) => n > reports.length * LIMITS.sentence_share).map(([sentence, n]) => ({sentence, reports: n})),
    jaccard: LIMITS.jaccard, pairs, close_pairs: close, close_pair_share: share(close, pairs), posting_hours: hours, generated: generated.length};
}
const topShare = values => {const c = new Map(); for (const v of values) c.set(v, (c.get(v) ?? 0) + 1); return values.length ? Math.max(...c.values()) / values.length : 0;};

function realism(seed, {fixture, binding} = {}) {
  const problems = [], flag = (rule, detail) => problems.push({rule, detail});
  const fx = id => new Set((fixture?.[id] ?? []).map(x => JSON.stringify(x)));
  const fxReports = new Set((fixture?.reports ?? []).map(r => r.report_id)), fxAlerts = new Set((fixture?.alerts ?? []).map(a => a.alert_id));
  const seg = new Map(seed.segments.map(s => [s.segment_id, s])), trail = new Map(seed.trails.map(t => [t.trail_id, t]));
  const reports = seed.reports, generated = reports.filter(r => !fxReports.has(r.report_id));
  const own = (list, key) => list.filter(x => !fx(key).has(JSON.stringify(x)));

  // 1. No fixed clock time for a kind of record; seconds vary where the system records them.
  const kinds = [['report posted_at', generated.map(r => r.posted_at)], ['alert issued_at', seed.alerts.filter(a => !fxAlerts.has(a.alert_id)).flatMap(a => a.versions.map(v => v.issued_at))],
    ['notice created_at', own(seed.notices, 'notices').map(n => n.created_at)], ['plan created_at', own(seed.plans, 'plans').map(p => p.created_at)],
    ['permit created_at', own(seed.permits, 'permits').map(p => p.created_at)], ['application submitted_at', seed.applications.map(a => a.submitted_at)]];
  for (const [kind, times] of kinds) {
    if (times.length < 10) continue;
    const s = topShare(times.map(t => local(t).hhmm));
    if (s > 0.1 && s * times.length >= 3) flag('fixed clock time', `${kind}: ${Math.round(s * 100)}% at one clock time`);
    if (kind !== 'alert issued_at' && share(times.filter(t => local(t).sec === 0).length, times.length) > 0.25) flag('fixed clock time', `${kind}: most on a whole minute`);
  }
  // 2. No constant delays: posting after the hike, confirming after a hold, notices after the alert, planning ahead.
  const delays = [['posting delay', generated.map(r => Date.parse(r.posted_at) - Date.parse(r.hiked_on + 'T00:00:00Z'))],
    ['hold to confirm', own(seed.permits, 'permits').filter(p => p.confirmed_at && p.source.kind === 'reservation').map(p => Date.parse(p.confirmed_at) - Date.parse(p.created_at))],
    ['plan lead time', own(seed.plans, 'plans').map(p => daysBetween(local(p.created_at).date, p.date))]];
  for (const [kind, values] of delays) {
    if (values.length >= 5 && new Set(values).size < Math.max(3, values.length * 0.5)) flag('constant delay', `${kind}: only ${new Set(values).size} distinct values in ${values.length}`);
  }
  // 3. Reports are posted at plausible hours, mostly in the evening or on days off.
  const night = generated.filter(r => local(r.posted_at).min < 6 * 60);
  if (share(night.length, generated.length) > 0.05) flag('posting hour', `${night.length} of ${generated.length} reports posted between midnight and 6 am`);
  const eveningOrOff = generated.filter(r => {const l = local(r.posted_at); return l.min >= 17 * 60 || offDay(l.date);});
  if (generated.length >= 20 && share(eveningOrOff.length, generated.length) < 0.6) flag('posting hour', `only ${eveningOrOff.length} of ${generated.length} reports posted in the evening or on a day off`);
  // 4. A report posted on the day of the hike comes after the hike could have ended.
  for (const r of reports) {
    const l = local(r.posted_at), t = trail.get(r.trail_id);
    if (l.date === r.hiked_on && l.min < 9 * 60 + Math.round(t.distance_mi * 20)) flag('posted before the hike ended', `${r.report_id} posted at ${l.hhmm} for a ${t.distance_mi}-mile hike`);
  }
  // 5. Planned hikes start at plausible hours and turn around later; long hikes start early.
  for (const x of seed.plans) {
    const [h, m] = x.start_time.split(':').map(Number), [th, tm] = x.turnaround_time.split(':').map(Number), start = h * 60 + m, turn = th * 60 + tm;
    const miles = x.segment_ids.reduce((n, id) => n + seg.get(id).distance_mi, 0);
    if (start < 5 * 60 || start > 15 * 60 || turn - start < 45 || (miles >= 10 && start > 9 * 60 + 30)) flag('plan start time', `${x.plan_id} starts at ${x.start_time} for ${miles.toFixed(1)} miles`);
  }
  // 6. Day words agree with the hike date and the posting date.
  for (const r of reports) {
    const posted = local(r.posted_at).date, delay = daysBetween(r.hiked_on, posted), t = r.text;
    for (const m of t.matchAll(/\b(?:on|Walked out) (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b(?!'s)/g)) {
      if (m[1] !== weekdayOf(r.hiked_on)) flag('day words', `${r.report_id} says ${m[0]} but was hiked on a ${weekdayOf(r.hiked_on)}`);
    }
    if (/\byesterday\b/i.test(t) && delay !== 1) flag('day words', `${r.report_id} says yesterday but was posted ${delay} days after the hike`);
    if (/\btoday\b|\bthis morning\b/i.test(t) && delay !== 0) flag('day words', `${r.report_id} says today but was posted ${delay} days after the hike`);
    const weeks = t.match(/\b(\w+) weeks ago\b/);
    if (weeks) {const n = WORDS[weeks[1].toLowerCase()] ?? Number(weeks[1]); if (!(Math.abs(delay - 7 * n) <= 3)) flag('day words', `${r.report_id} says ${weeks[0]} but was posted ${delay} days after the hike`);}
  }
  // 7. Every "Weekday, Month day" in a text names the right weekday.
  const texts = [...seed.alerts.flatMap(a => [...a.versions.map(v => [a.alert_id, v.summary, v.issued_at]), ...(a.lift ? [[a.alert_id + ' lift', a.lift.summary, a.lift.lifted_at]] : [])]),
    ...seed.notices.map(n => [n.notice_id, n.summary, n.created_at]), ...seed.lotteries.map(l => [l.lottery_id, l.name, l.opens_at]),
    ...reports.map(r => [r.report_id, r.text, r.posted_at])];
  for (const [id, text, at] of texts) {
    for (const m of text.matchAll(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})\b/g)) {
      // The year: the record's own, or the next one when the date would otherwise fall more than two months before it.
      const rec = local(at).date, y0 = Number(rec.slice(0, 4)), mo = MONTHS.indexOf(m[2]) + 1, mmdd = `${String(mo).padStart(2, '0')}-${m[3].padStart(2, '0')}`;
      const y = daysBetween(`${y0}-${mmdd}`, rec) > 62 ? y0 + 1 : y0, d = `${y}-${mmdd}`;
      if (weekdayOf(d) !== m[1]) flag('weekday and date', `${id}: "${m[0]}" but ${d} is a ${weekdayOf(d)}`);
    }
  }
  // 8. Holiday words only near the holiday.
  for (const r of reports) {
    for (const name of Object.keys(HOLIDAYS)) {
      const re = new RegExp(name.replace(/[.']/g, m => '\\' + m).replace('Fourth of July', '(?:Fourth of July|July 4th)'), 'i');
      if (re.test(r.text) && !nearHoliday(name, r.hiked_on)) flag('holiday words', `${r.report_id} mentions ${name} on ${r.hiked_on}`);
    }
  }
  // 9. Season words only in their months.
  for (const r of reports) for (const [name, re, months] of SEASON_WORDS) {
    if (re.test(r.text) && !months.includes(month(r.hiked_on))) flag('season words', `${r.report_id} mentions ${name} in ${MONTHS[month(r.hiked_on) - 1]}`);
  }
  // 10. Snow and ice by elevation and month.
  for (const r of reports) for (const s of r.segments) {
    const hi = seg.get(s.segment_id).high_point_ft, mo = month(r.hiked_on);
    if (s.tags.includes('snow') && hi < SNOW_FLOOR[mo]) flag('snow by elevation', `${r.report_id}: snow at ${hi} ft on ${s.segment_id} in ${MONTHS[mo - 1]}`);
    if (s.tags.includes('ice') && !s.tags.includes('snow') && ![10, 11, 12, 1, 2, 3, 4, 5, 6].includes(mo)) flag('snow by elevation', `${r.report_id}: ice on ${s.segment_id} in ${MONTHS[mo - 1]}`);
  }
  // 11. Reports disagree only across days: no contradiction on one segment on one hike day.
  const CONTRA = [['snow', 'clear'], ['ice', 'clear'], ['mud', 'clear'], ['blowdown', 'clear'], ['water_flowing', 'water_dry']];
  const bySegDay = new Map();
  for (const r of reports) for (const s of r.segments) {const k = s.segment_id + r.hiked_on; bySegDay.set(k, [...(bySegDay.get(k) ?? []), [r.report_id, s.tags]]);}
  for (const [k, list] of bySegDay) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      for (const [a, b] of CONTRA) if ((list[i][1].includes(a) && list[j][1].includes(b)) || (list[i][1].includes(b) && list[j][1].includes(a))) {
        flag('same-day contradiction', `${list[i][0]} and ${list[j][0]} disagree (${a} / ${b}) on ${k.slice(0, -10)} the same day`);
      }
    }
  }
  // 12. A text's claims match its tags, and its snow and downed trees are in the text or notes.
  for (const r of reports) {
    const tags = new Set(r.segments.flatMap(s => s.tags)), t = r.text, notes = r.segments.map(s => s.note ?? '').join(' ');
    const positiveSnow = /snow/i.test(t.replace(/\bno snow\b|snow-free|snowmelt|snow advisory/gi, ''));
    const claims = [['snow', positiveSnow], ['bugs', /mosquito|\bticks?\b/i.test(t)], ['blowdown', /trees? down|downed trees/i.test(t.replace(/no trees down/gi, ''))],
      ['mud', /\bmud|boggy|\bclay\b/i.test(t.replace(/\bno mud\b/gi, ''))], ['ice', /\bic[ey]\b(?! axe)/i.test(t)], ['crowded', /lot was full|crowded|lots of people|\bbusy\b/i.test(t)],
      ['water_dry', /(?:Creek|Spring|spring|Falls|pond|seep|trough|stream) (?:is|was) dry|No water at/.test(t)]];
    for (const [tag, said] of claims) if (said && !tags.has(tag)) flag('text and tags', `${r.report_id} mentions ${tag} but no segment is tagged ${tag}`);
    if (tags.has('snow') && !/snow/i.test(t + notes)) flag('text and tags', `${r.report_id} is tagged snow but never mentions it`);
    if (tags.has('blowdown') && !/tree/i.test(t + notes)) flag('text and tags', `${r.report_id} is tagged blowdown but never mentions trees`);
  }
  // 13. "Third time on this trail this year" counts the author's reports on the trail that year, in hike order.
  const rank = new Map(), counted = new Map();
  for (const r of [...reports].sort((a, b) => a.hiked_on.localeCompare(b.hiked_on) || a.report_id.localeCompare(b.report_id))) {
    const k = (r.author_member_id ?? r.author_person_id) + r.trail_id + r.hiked_on.slice(0, 4); counted.set(k, (counted.get(k) ?? 0) + 1); rank.set(r.report_id, counted.get(k));
  }
  for (const r of reports) {
    const m = r.text.match(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) time (?:on this trail|up here|out here) this year/i);
    if (m && ORD.indexOf(m[1].toLowerCase()) + 1 !== rank.get(r.report_id)) flag('counters', `${r.report_id} says ${m[1]} time but is report ${rank.get(r.report_id)} on the trail that year`);
  }
  // 14. Fees follow the permit type: the reservation fee and per-person fee, charged on confirmation, refunds within it.
  const types = new Map(seed.permit_types.map(t => [t.permit_type_id, t]));
  for (const x of seed.permits) {
    const t = types.get(x.permit_type_id), base = t.reservation_fee_cents + t.per_person_fee_cents * (x.changes[0]?.from.group_size ?? x.group_size);
    if (x.fees.reservation_fee_cents !== t.reservation_fee_cents || x.fees.per_person_fee_cents !== t.per_person_fee_cents) flag('fees', `${x.permit_id} fees differ from its permit type`);
    const changeCharges = x.changes.reduce((n, c) => n + c.charged_cents, 0), changeRefunds = x.changes.reduce((n, c) => n + c.refunded_cents, 0);
    if (x.confirmed_at && x.fees.charged_cents !== base + changeCharges) flag('fees', `${x.permit_id} charged ${x.fees.charged_cents}, expected ${base + changeCharges}`);
    if (!x.confirmed_at && x.fees.charged_cents !== 0) flag('fees', `${x.permit_id} charged before confirmation`);
    if (x.fees.refunded_cents > x.fees.charged_cents || (x.status !== 'cancelled' && x.fees.refunded_cents !== changeRefunds)) flag('fees', `${x.permit_id} refunds do not follow its changes`);
  }
  // 15. Quotas and caps: one quota per zone or slot, others' bookings within it, parties within their caps.
  const quota = new Map();
  for (const row of seed.inventory) {
    const k = row.zone_id ?? row.permit_type_id + '/' + row.slot_id;
    if (quota.has(k) && quota.get(k) !== row.quota) flag('quotas and caps', `${k} quota is ${row.quota} on ${row.date}, ${quota.get(k)} elsewhere`);
    quota.set(k, row.quota);
    if (row.booked_by_others > row.quota) flag('quotas and caps', `${k} on ${row.date}: ${row.booked_by_others} booked of ${row.quota}`);
  }
  const zone = new Map(seed.zones.map(z => [z.zone_id, z]));
  for (const x of [...seed.permits, ...seed.applications]) {
    const t = types.get(x.permit_type_id ?? seed.lotteries.find(l => l.lottery_id === x.lottery_id).permit_type_id), cap = x.zone_id ? zone.get(x.zone_id).party_cap : t.party_cap;
    if (x.group_size > cap) flag('quotas and caps', `${x.permit_id ?? x.application_id}: ${x.group_size} people over the cap of ${cap}`);
  }
  // 16. Names are varied: unique display names, many different first names, unique trail names.
  const names = seed.members.map(m => m.display_name), firsts = names.map(n => n.split(' ')[0]);
  if (new Set(names).size !== names.length) flag('names', 'two members share a display name');
  const firstCount = new Map(); for (const f of firsts) firstCount.set(f, (firstCount.get(f) ?? 0) + 1);
  if ([...firstCount.values()].some(n => n > 2) || new Set(firsts).size < firsts.length * 0.8) flag('names', `only ${new Set(firsts).size} first names for ${firsts.length} members`);
  if (new Set(seed.trails.map(t => t.name)).size !== seed.trails.length) flag('names', 'two trails share a name');
  // 17. Invented places only.
  for (const [id, text] of [...texts.map(([i, t]) => [i, t]), ...seed.trails.map(t => [t.trail_id, t.name + ' ' + t.description]), ...seed.areas.map(a => [a.area_id, a.name + ' ' + a.agency])]) {
    const m = text.match(REAL_PLACES);
    if (m) flag('real places', `${id} names ${m[0]}`);
  }
  // 18. In winter (December to February) most reports come from the state park and the open space.
  const winter = generated.filter(r => [12, 1, 2].includes(month(r.hiked_on))), wild = winter.filter(r => trail.get(r.trail_id).area_id === 'area-larkspur-wilderness');
  if (winter.length >= 20 && share(wild.length, winter.length) > 0.3) flag('winter areas', `${wild.length} of ${winter.length} winter reports are from the wilderness`);
  // 19. The household's teenager is not hiking on school days.
  for (const x of seed.plans) if (x.party_person_ids.includes('person-ivy') && x.status !== 'cancelled' && schoolDay(x.date)) flag('school days', `${x.plan_id} takes Ivy out on ${x.date}, a school day`);
  for (const r of reports) if (/\bIvy\b/.test(r.text) && schoolDay(r.hiked_on)) flag('school days', `${r.report_id} hikes with Ivy on ${r.hiked_on}, a school day`);
  // 20. People hike more on days off.
  const off = generated.filter(r => offDay(r.hiked_on));
  if (generated.length >= 50 && share(off.length, generated.length) < 0.45) flag('days off', `only ${off.length} of ${generated.length} reports were hiked on a weekend or holiday`);
  // 21. Household records are made at waking hours.
  for (const [kind, list] of [['list', own(seed.lists, 'lists').map(x => [x.list_id, x.created_at])], ['plan', own(seed.plans, 'plans').map(x => [x.plan_id, x.created_at])],
    ['permit', own(seed.permits, 'permits').map(x => [x.permit_id, x.created_at])], ['application', seed.applications.map(x => [x.application_id, x.submitted_at])]]) {
    for (const [id, at] of list) if (local(at).min < 6 * 60) flag('waking hours', `${kind} ${id} made at ${local(at).hhmm}`);
  }
  // 23. A stated start time leaves room to finish the hike in daylight (about half an hour after sunset at the latest).
  for (const r of reports) {
    const t = trail.get(r.trail_id), hiked = r.segments.filter(s => !/Turned around/.test(s.note ?? '')), ids = new Set(hiked.map(s => s.segment_id));
    const sum = hiked.reduce((n, s) => n + seg.get(s.segment_id).distance_mi, 0);
    const miles = t.kind !== 'out_and_back' && [...new Set(t.segment_ids)].every(id => ids.has(id)) ? t.distance_mi : 2 * sum;
    for (const m of r.text.matchAll(/(?:Started at|On the trail (?:by|at)|Left the car at|trailhead at|starting (?:at|around)|Out at|start at|around|Parked at|Walking by|Got going at|^|\. )\s*(\d{1,2}):(\d{2}) (am|pm)/gi)) {
      const start = (Number(m[1]) % 12 + (m[3].toLowerCase() === 'pm' ? 12 : 0)) * 60 + Number(m[2]), end = start + Math.round((miles / 2.2 + 0.4) * 60);
      if (end > SUNSET[month(r.hiked_on) - 1] + 30) flag('daylight', `${r.report_id}: a ${miles.toFixed(1)}-mile hike starting at ${m[1]}:${m[2]} ${m[3]} ends after dark in ${MONTHS[month(r.hiked_on) - 1]}`);
    }
  }
  // 24-26. Report texts do not repeat stock sentences or share long runs of words, and posting times spread over the day.
  if (reports.length >= LIMITS.min_reports || generated.length >= LIMITS.min_reports) {
    const st = textStats(seed, {fixture});
    if (reports.length >= LIMITS.min_reports) {
      for (const x of st.over_limit) flag('repeated sentences', `"${x.sentence}" is in ${x.reports} of ${st.reports} reports (limit ${st.sentence_limit})`);
      if (st.close_pair_share > LIMITS.pair_share) flag('shared phrasing', `${st.close_pairs} of ${st.pairs} report pairs (${(st.close_pair_share * 100).toFixed(4)}%) share ${LIMITS.jaccard * 100}% or more of their word 5-grams; the limit is ${LIMITS.pair_share * 100}%`);
    }
    if (generated.length >= LIMITS.min_reports) {
      for (let h = LIMITS.hours[0]; h <= LIMITS.hours[1]; h++) if (!st.posting_hours[h]) flag('posting spread', `no report is posted between ${String(h).padStart(2, '0')}:00 and ${String(h).padStart(2, '0')}:59`);
      st.posting_hours.forEach((n, h) => {if (share(n, generated.length) > LIMITS.hour_share) flag('posting spread', `${n} of ${generated.length} reports (${Math.round(share(n, generated.length) * 100)}%) are posted in the ${String(h).padStart(2, '0')}:00 hour`);});
    }
  }
  // 22. Agencies issue routine alerts in working hours; only closures and fire restrictions come at any hour.
  for (const a of seed.alerts) for (const v of a.versions) {
    const m = local(v.issued_at).min;
    if (['advisory', 'road', 'detour'].includes(v.type) && (m < 6 * 60 || m > 20 * 60)) flag('alert hours', `${a.alert_id} version ${v.version} (${v.type}) issued at ${local(v.issued_at).hhmm}`);
  }
  return problems;
}

const RULES = ['fixed clock time', 'constant delay', 'posting hour', 'posted before the hike ended', 'plan start time', 'day words', 'weekday and date', 'holiday words',
  'season words', 'snow by elevation', 'same-day contradiction', 'text and tags', 'counters', 'fees', 'quotas and caps', 'names', 'real places', 'winter areas',
  'school days', 'days off', 'waking hours', 'alert hours', 'daylight', 'repeated sentences', 'shared phrasing', 'posting spread'];
module.exports = {realism, RULES, LIMITS, textStats, schoolDay, offDay};
