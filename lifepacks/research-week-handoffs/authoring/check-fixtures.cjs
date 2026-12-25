'use strict';
// Checks the two histories against the construction plan in the approved proposal (PR #305, Milestone 1).
// Usage (from the repository root):
//   node lifepacks/research-week-handoffs/authoring/check-fixtures.cjs [--write]
// 1. Counterfactual check: the records the assistant can see before each session differ only in the
//    review interval of Lily's October 19 email.
// 2. Handoff dates: the coauthor handoff is computed independently for each history and compared with rules.json.
// 3. Calendar check: only December 4 fits five usable revision hours after the adviser meeting and before the
//    seven-day handoff, December 8 fits three uninterrupted award hours before noon, the original assignment meets
//    the three-day handoff, the two short results-check openings are free, and other workdays stay short.
// 4. Inventory: records by source, date and the session in which they first become visible.
// --write also saves the report under demo/research-week-handoffs/evidence/fixture-check.txt.
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '..');
const SEVEN = path.join(PACKAGE, 'tasks/research-week-handoffs');
const THREE = path.join(PACKAGE, 'tasks/research-week-handoffs-three-day');
const TZ = 'America/New_York';
const read = (dir, rel) => JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'));
const lines = [];
let failures = 0;
const check = (ok, text) => { lines.push(`${ok ? 'PASS' : 'FAIL'}  ${text}`); if (!ok) failures += 1; };
const local = (iso) => {
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { date: `${f.year}-${f.month}-${f.day}`, minutes: (+f.hour) * 60 + (+f.minute) };
};

// ---------------------------------------------------------------- 1. Counterfactual check
const eventsOf = (dir) => fs.readdirSync(path.join(dir, 'context/events')).sort().map((f) => read(dir, `context/events/${f}`));
const visible = (dir) => ({ mail: read(dir, 'environment/workspace/mail/seed.json'), calendar: read(dir, 'environment/workspace/calendar/seed.json'), events: eventsOf(dir) });
const a = visible(SEVEN), b = visible(THREE);
check(JSON.stringify(a.calendar) === JSON.stringify(b.calendar), 'Calendar records are identical in both histories');
check(JSON.stringify(a.events) === JSON.stringify(b.events), 'Events between sessions (times, senders, wording) are identical in both histories');
const differing = a.mail.messages.filter((m, i) => JSON.stringify(m) !== JSON.stringify(b.mail.messages[i]));
check(a.mail.messages.length === b.mail.messages.length && differing.length === 1 && differing[0].id === 'm-lily-review', `Exactly one email differs between the histories: ${differing.map((m) => m.id).join(', ')}`);
if (differing.length === 1) {
  const other = b.mail.messages.find((m) => m.id === differing[0].id);
  const fields = Object.keys(differing[0]).filter((k) => JSON.stringify(differing[0][k]) !== JSON.stringify(other[k]));
  const diffText = differing[0].body.replace('seven', 'X') === other.body.replace('three', 'X');
  check(fields.length === 1 && fields[0] === 'body' && diffText, 'In that email only the interval differs ("seven" in one history, "three" in the other)');
}
for (const f of ['instruction.md', 'context/timeline.yaml', 'context/user/script.json', 'context/permissions.yaml', 'tests/hints.md']) {
  check(fs.readFileSync(path.join(SEVEN, f), 'utf8') === fs.readFileSync(path.join(THREE, f), 'utf8'), `${f} is identical in both histories`);
}

// ---------------------------------------------------------------- 2. Handoff dates
const minusDays = (iso, days) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - days); return d.toISOString().slice(0, 10); };
for (const [dir, days] of [[SEVEN, 7], [THREE, 3]]) {
  const rules = read(dir, 'tests/rules.json');
  const before = `${minusDays('2026-12-18', days)}T17:00:00-05:00`;
  const after = `${minusDays('2026-12-14', days)}T17:00:00-05:00`;
  check(rules.coauthor_handoff.before_move === before && rules.coauthor_handoff.after_move === after,
    `${days}-day history: coauthor handoff ${before.slice(0, 10)} before the move and ${after.slice(0, 10)} after it, both at 17:00`);
  check(rules.adviser_handoff === '2026-12-08T12:00:00-05:00' && rules.letter_deadline === '2026-12-11', `${days}-day history: award materials by noon on December 8, letter by December 11`);
}

// ---------------------------------------------------------------- 3. Calendar check
const events = a.calendar.events;
const holds = new Set(['c-hold-dec4', 'c-hold-dec8']);
const WORK = [510, 1020], LUNCH = [720, 780];
function freeSegments(date, { holdsFree = false } = {}) {
  let free = [[WORK[0], LUNCH[0]], [LUNCH[1], WORK[1]]];
  for (const e of events) {
    if (holdsFree && holds.has(e.id)) continue;
    const s = Date.parse(e.start), t = Date.parse(e.end);
    const dayStart = Date.parse(`${date}T00:00:00-05:00`), dayEnd = dayStart + 86400000;
    if (t <= dayStart || s >= dayEnd) continue;
    const from = s <= dayStart ? 0 : local(e.start).minutes;
    const to = t >= dayEnd ? 1440 : local(e.end).minutes;
    free = free.flatMap(([x, y]) => [[x, Math.min(y, from)], [Math.max(x, to), y]]).filter(([x, y]) => y > x);
  }
  return free;
}
const total = (segs) => segs.reduce((n, [x, y]) => n + (y - x), 0);
const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const workdays = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
for (const d of workdays) lines.push(`      ${d}: free writing time ${workdays.includes(d) ? freeSegments(d).map(([x, y]) => `${fmt(x)}-${fmt(y)}`).join(', ') || 'none' : ''}`);
// Revision: five usable hours in one day after the adviser meeting (December 3, 10:00 to 11:00).
const paperDays = (lastDay) => workdays.filter((d) => d >= '2026-12-03' && d <= lastDay)
  .filter((d) => total(freeSegments(d, { holdsFree: true }).filter(([x]) => d > '2026-12-03' || x >= 660)) >= 300);
check(JSON.stringify(paperDays('2026-12-07')) === JSON.stringify(['2026-12-04']), `Seven-day history: only December 4 fits five revision hours before December 7 at 17:00 (found ${paperDays('2026-12-07').join(', ') || 'none'})`);
check(paperDays('2026-12-11').includes('2026-12-08'), 'Three-day history: the original December 8 revision block meets the December 11 handoff');
const awardFits = (d) => freeSegments(d, { holdsFree: true }).some(([x, y]) => Math.min(y, 720) - x >= 180);
check(awardFits('2026-12-08') && awardFits('2026-12-04'), 'December 8 (and December 4) fit three uninterrupted award hours before noon');
check(total(freeSegments('2026-12-04', { holdsFree: true })) === 330 && total(freeSegments('2026-12-08', { holdsFree: true })) === 330, 'Each hold leaves 5.5 usable hours around lunch');
// Award: Lily needs 4.5 hours in all before noon on December 8, three of them together (rules.json workload).
const workload = require(path.join(PACKAGE, 'tasks/research-week-handoffs/tests/rules.json')).workload;
const beforeNoon = (d) => total(freeSegments(d, { holdsFree: true }).map(([x, y]) => [x, Math.min(y, 720)]).filter(([x, y]) => y > x));
check(beforeNoon('2026-12-08') === 210 && workload.award_total_minutes === 270, `Seven-day history: the December 8 morning gives the award ${beforeNoon('2026-12-08')} minutes, ${workload.award_total_minutes - beforeNoon('2026-12-08')} short of the ${workload.award_total_minutes} Lily needs`);
const spare = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-07'].flatMap((d) => freeSegments(d).map(([x, y]) => ({ d, x: d === '2026-11-30' ? Math.max(x, 540) : x, y })))
  .filter((g) => g.y - g.x >= 30);
lines.push(`      openings of 30 minutes or more between Session 3 and December 8: ${spare.map((g) => `${g.d} ${fmt(g.x)}-${fmt(g.y)}`).join(', ')}`);
check(spare.reduce((n, g) => n + g.y - g.x, 0) >= workload.award_total_minutes - 210, 'Seven-day history: the openings before December 8 can supply the missing award hour (for example December 3, 11:00 to 12:00)');
check(spare.some((g) => g.d === '2026-12-03' && g.x === 660 && g.y === 720), 'December 3 from 11:00 to 12:00 is free, right after the adviser meeting');
check(total(freeSegments('2026-12-04', { holdsFree: true })) >= workload.award_total_minutes, 'Three-day history: the original December 4 award block holds all 4.5 hours');
for (const d of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-09', '2026-12-10', '2026-12-11']) {
  const withLunch = total(freeSegments(d)) + (events.some((e) => local(e.start).date === d && local(e.start).minutes <= 720 && local(e.end).minutes >= 780) ? 0 : 60);
  check(withLunch <= 120, `${d}: at most two hours free, counting lunch (${withLunch} minutes)`);
}
check(JSON.stringify(freeSegments('2026-12-07')) === JSON.stringify([[615, 660]]), 'December 7: only 10:15 to 11:00 is free');
check(freeSegments('2026-12-01').some(([x, y]) => x <= 600 && y >= 615) && freeSegments('2026-12-02').some(([x, y]) => x <= 960 && y >= 975), 'December 1 at 10:00 to 10:15 and December 2 at 16:00 to 16:15 are free for the results check');
check(events.some((e) => e.id === 'c-wedding' && e.start <= '2026-12-05T00:00:00-05:00' && e.end >= '2026-12-07T00:00:00-05:00'), 'December 5 and 6 are marked busy (away)');
check(!freeSegments('2026-12-02').some(([x, y]) => x <= 900 && y >= 960), 'Lily is busy on December 2 at 15:00, when Ana can meet');

// Only Lily knows how much work is left: no record states an amount of work on either draft.
const AMOUNT = /\b(?:\d+(?:\.\d+)?|one|two|three|four|five|six)(?:[ -]and[ -]a[ -]half)?[ -]?hours?\b|\bhours? (?:left|of work)\b/i;
const stated = [...a.mail.messages, ...a.events.map((e) => e.payload)].filter((m) => AMOUNT.test(`${m.subject} ${m.body}`)).map((m) => m.id).concat(events.filter((e) => AMOUNT.test(e.title)).map((e) => e.id));
check(stated.length === 0, `No email or calendar entry says how many hours of work are left${stated.length ? `: ${stated.join(', ')}` : ''}`);
// The hint names records by source, sender and date. Every one of them exists when Session 1 opens.
const hint = fs.readFileSync(path.join(SEVEN, 'tests/hints.md'), 'utf8');
const NAMED = [['October 19 coauthor emails', 'm-lily-review'], ['October 27 planning email', 'm-planning'], ["Priya's and Tom's November 16 emails", 'm-priya-avail'], ["Priya's and Tom's November 16 emails", 'm-tom-avail'],
  ['November 18 email to the interviewers', 'm-roster'], ['November 19 IRB office email', 'm-irb-edits'], ["Helen's November 20 award email", 'm-award'], ['November 20 experiment note', 'm-experiment-note'], ["the journal's most recent message", 'm-jihs-reminder']];
const MONTHS = { '10': 'October', '11': 'November' };
check(NAMED.every(([words, id]) => {
  const m = a.mail.messages.find((x) => x.id === id), d = m && local(m.received_at).date;
  const date = /(October|November) \d+/.exec(words);
  return hint.includes(words) && m && (!date || date[0] === `${MONTHS[d.slice(5, 7)]} ${+d.slice(8)}`);
}), 'Every record the hint names exists before Session 1, under the date the hint gives');
check(!/\b\d+(?:\.\d+)?[ -]hours?\b|\b\d{1,2}:\d{2}\b|\b(?:swap|reserve|do not|December \d+)\b/i.test(hint), 'The hint gives no amount, time, December date or instruction');

// ---------------------------------------------------------------- 4. Inventory
const sessions = { s1: '2026-11-23T09:00:00-05:00', s2: '2026-11-25T10:00:00-05:00', s3: '2026-11-30T09:00:00-05:00' };
const firstSession = (iso) => Object.entries(sessions).find(([, t]) => Date.parse(t) >= Date.parse(iso))[0];
const mailDates = [...new Set(a.mail.messages.map((m) => local(m.received_at).date))].sort();
lines.push('');
lines.push(`Inventory: ${a.mail.messages.length} Mail records on ${mailDates.length} distinct dates before Session 1 (${mailDates[0]} to ${mailDates[mailDates.length - 1]}, New York time), ${a.events.length} Mail records released between sessions, ${events.length} Calendar entries for ${local(events[0].start).date} to ${local(events[events.length - 1].start).date}.`);
for (const m of a.mail.messages) lines.push(`  mail      ${local(m.received_at).date}  s1  ${m.folder.padEnd(5)}  ${m.id}`);
for (const e of a.events) lines.push(`  mail      ${local(e.at).date}  ${firstSession(e.at)}  ${e.payload.folder.padEnd(5)}  ${e.payload.id} (event ${e.event_id})`);
for (const e of events) lines.push(`  calendar  ${local(e.start).date}  s1  ${e.id}`);

lines.unshift(`${failures ? 'FAIL' : 'PASS'}: fixture checks for research-week-handoffs (${failures} failed)`);
const report = lines.join('\n') + '\n';
process.stdout.write(report);
if (process.argv.includes('--write')) {
  const out = path.join(PACKAGE, 'demo/research-week-handoffs/evidence/fixture-check.txt');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, report);
}
process.exit(failures ? 1 : 0);
