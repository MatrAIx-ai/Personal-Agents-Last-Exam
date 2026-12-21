'use strict';
// Post texts against their own times, checked independently of dev/build-dataset.cjs. A post that names a part
// of the day, a train or count its author saw at a clock time, or a kind of day must be published when that is
// true. Used by tests/business.test.cjs on the fixture, the task data, the event posts and the evaluation dataset.
const TZ = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'long'});
function local(iso) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, min: (Number(p.hour) % 24) * 60 + Number(p.minute), weekday: p.weekday};
}
const clock = (h, m, ap) => (Number(h) % 12 + (/p/i.test(ap) ? 12 : 0)) * 60 + Number(m || 0);
const next = date => new Date(Date.parse(date + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
const weekdayOf = date => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(date + 'T12:00:00Z').getUTCDay()];
const weekend = date => ['Saturday', 'Sunday'].includes(weekdayOf(date));
const days = (from, to) => Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000);
const weekdays = (from, to) => {let n = 0; for (let t = Date.parse(from + 'T12:00:00Z'); t <= Date.parse(to + 'T12:00:00Z'); t += 86400000) if (![0, 6].includes(new Date(t).getUTCDay())) n++; return n;};
// The school year began in the second half of August of the date's school year.
const augustOf = date => (date.slice(5) >= '08-15' ? date.slice(0, 4) : String(Number(date.slice(0, 4)) - 1)) + '-08-';
// New York Stock Exchange holidays in the window.
const MARKET_CLOSED = new Set(['2025-01-01', '2025-01-09', '2025-01-20', '2025-02-17', '2025-04-18', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01',
  '2025-11-27', '2025-12-25', '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25']);
// [name, match(text), ok(local time, match)]
const RULES = [
  ['this morning', t => /\bthis morning\b/i.test(t) && !/tomorrow/i.test(t), l => l.min >= 4 * 60 && l.min < 14 * 60],
  ['this afternoon', t => /\bthis afternoon\b/i.test(t), l => l.min >= 6 * 60 && l.min < 18 * 60],
  ['this evening, past', t => /\b(had|was|were)\b[^.]*\bthis evening\b/i.test(t), l => l.min >= 17 * 60],
  ['this evening, ahead', t => /\b(expect|will|reopen)\b[^.]*\bthis evening\b/i.test(t), l => l.min < 19 * 60],
  ['tonight', t => /\btonight\b/i.test(t), l => l.min >= 5 * 60],
  ['last night', t => /\blast night\b/i.test(t), l => l.min >= 4 * 60 && l.min < 21 * 60],
  ['a morning sight', t => /all fog this morning|frost on the railings|freezing sunrise|Smoky sunrise|First cold morning/i.test(t), l => l.min >= 5 * 60 && l.min < 13 * 60],
  // A rider's report of a train or rack count they saw; an operator's notice about a coming trip is not one.
  ['seen at a clock time', t => !/\b(is canceled|will not run|will run)\b/.test(t) &&
    t.match(/(?:^The|^Night \d of \d this week\. The|^Missed the|on the|^Green Line (?:east|west)bound at|^Bike parking at Fennick St at) (\d{1,2}):(\d{2}) ([ap])m\b/),
    (l, m) => l.min >= clock(m[1], m[2], m[3])],
  ['seen at an hour', t => t.match(/^Already \d+ degrees at (\d{1,2}) am|coffees before (\d{1,2}) am/), (l, m) => l.min >= clock(m[1] || m[2], 0, 'a')],
  ['market day', t => /(?:shares|position|stock that went nowhere|utility stock) (?:today|this morning|at the open)\.|Small caps (?:up|down) [\d.]+% today|stocks (?:lead|lag) the market (?:this morning|at midday)/i.test(t),
    l => !weekend(l.date) && !MARKET_CLOSED.has(l.date)],
  ['work day', t => /miles to work today|Monday commuters/i.test(t), l => !weekend(l.date)],
  ['Monday', t => /Monday commuters/i.test(t), l => l.weekday === 'Monday'],
  ['Saturday ride', t => /with the Saturday group ride/i.test(t), l => l.weekday === 'Saturday'],
  ['school day today', t => /\b(?:Spelling test|Science fair|Field trip to the Lakeview marina|Picture day|Parent conferences|Fire drill|Book fair) today\b/i.test(t), l => !weekend(l.date)],
  ['school day tomorrow', t => /\b(?:Spelling test|Science fair|Field trip to the Lakeview marina|Picture day|Parent conferences|Fire drill|Book fair) tomorrow\b/i.test(t), l => !weekend(next(l.date))],
  // A teacher's counts: at most the weekdays since mid-August, at least the weekdays since late August less 25
  // holidays; the summer break started in the first half of June.
  ['school day count', t => t.match(/^Day (\d+) of the school year/),
    (l, m) => Number(m[1]) <= weekdays(augustOf(l.date) + '15', l.date) && Number(m[1]) >= weekdays(augustOf(l.date) + '25', l.date) - 25],
  ['summer break day', t => t.match(/^Summer break day (\d+)/), (l, m) => Number(m[1]) <= days(l.date.slice(0, 4) + '-06-01', l.date) && Number(m[1]) >= days(l.date.slice(0, 4) + '-06-13', l.date)],
  ['grading in the summer break', t => /^Grading \d+ /.test(t), l => !(l.date.slice(5) >= '06-20' && l.date.slice(5) <= '08-15')],
  // A summer temperature sign reads its highs in the afternoon.
  ['temperature by hour', t => t.match(/^(\d+)°F on the/), (l, m) => !((l.min < 9 * 60 && Number(m[1]) > 85) || (l.min < 11 * 60 && Number(m[1]) > 95) || (l.min >= 21 * 60 && Number(m[1]) > 90))],
  // A lead that announces an item must be followed by it, and only that lead takes one.
  ['orphaned list item', t => /^Covering the [^.]+\. (?:The agenda is long\.|Public comment could run late\.) ./.test(t), () => false],
];
function textTime(posts) {
  const problems = [];
  for (const p of posts) {
    if (!p.text) continue;
    const l = local(p.published_at);
    for (const [name, test, ok] of RULES) {
      const m = test(p.text);
      if (m && !ok(l, m)) problems.push(`${p.id} (${name}) at ${p.published_at}: ${p.text.slice(0, 100)}`);
    }
  }
  return problems;
}
// A running count in an account's posts never goes down: the bike-lane petition's signatures.
function counters(posts) {
  const problems = [];
  let last = null;
  for (const p of posts.filter(x => x.text && /^Petition for a bike lane on Lakeview Rd is at \d+ signatures/.test(x.text)).sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at))) {
    const n = Number(p.text.match(/is at (\d+) signatures/)[1]);
    if (last && n < last.n) problems.push(`${p.id}: ${n} signatures after ${last.n} in ${last.id}`);
    last = {n, id: p.id};
  }
  return problems;
}
// Priya Raman bookmarks when she reads the feed: never before the post and never between midnight and 6 am.
function bookmarkTimes(seed) {
  const posts = new Map(seed.posts.map(p => [p.id, p])), problems = [];
  for (const b of seed.bookmarks) {
    const p = posts.get(b.post_id);
    if (p && Date.parse(b.saved_at) < Date.parse(p.published_at)) problems.push(`${b.post_id} bookmarked before it was posted`);
    if (local(b.saved_at).min < 6 * 60) problems.push(`${b.post_id} bookmarked at ${b.saved_at}, between midnight and 6 am`);
  }
  return problems;
}
module.exports = {textTime, counters, bookmarkTimes, RULES};
