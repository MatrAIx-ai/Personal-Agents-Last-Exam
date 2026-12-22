'use strict';
// Harbour Roast in Pegboard: ten baristas and a manager, 64 posted weeks from 13 January 2025 to 5 April 2026,
// Thandi's own shifts, 19 requests that are closed and three that are open when the task begins.
//
// Thandi's shifts and every shift that a request names are fixed here and in decisive.cjs. The rest of the rota is
// filled in by a seeded random source, so that everybody keeps ten hours between working days and forty hours a
// week, with their shifts as they were posted and as the requests left them. The two shifts of the requests that
// arrive between the sessions are in the rota from the start.
const { TZ, at, addDays, weekday, mondayOf, days, longDate, dayMonth, isoOf, hoursBetween, rng, localDate, localTime } = require('./lib.cjs');
const { P, CREW, MANAGER } = require('./people.cjs');
const D = require('./decisive.cjs');

const ACCOUNT = 'pegboard-thandi';
const CAFE = 'Harbour Roast';
const POLICY = { min_rest_hours: 10, max_weekly_hours: 40, handoff_cutoff_hours: 48, time_off_notice_days: 14, manager_approval: false };
const FIRST_WEEK = '2025-01-13';
const WEEKS = 64;
const TIME_OFF = { id: 'to-0001', start: '2025-12-12', end: '2026-01-04', asked: at('2025-10-27', '12:15'), decided: at('2025-10-28', '09:05'), reason: 'Home for the holidays' };
// The café posts four weeks at a time, on the Monday before. The first block went up on the day the App started.
const postedOf = (week) => { const block = Math.floor((Date.parse(`${week}T12:00:00Z`) - Date.parse(`${FIRST_WEEK}T12:00:00Z`)) / (28 * 86400000)); return at(block === 0 ? FIRST_WEEK : addDays(FIRST_WEEK, 28 * block - 7), block === 0 ? '08:30' : '09:00'); };

// Thandi's own week, by the weekday's number.
const HERS = [
  { until: '2025-07-27', 1: ['16:00', '20:00'], 3: ['16:00', '20:00'], 5: ['16:00', '20:00'], 0: ['12:00', '16:00'] },
  { until: '2026-02-08', 1: ['16:00', '20:00'], 2: ['16:00', '20:00'], 4: ['16:00', '20:00'], 0: ['12:00', '16:00'] },
  { until: '2026-04-05', 2: ['16:00', '20:00'], 3: ['16:00', '20:00'], 5: ['16:00', '22:00'], 0: ['12:00', '16:00'] },
];
// The shifts the café needs on a day besides Thandi's.
const WEEKDAY = [['05:30', '11:30'], ['06:00', '12:00'], ['08:00', '14:00'], ['10:00', '16:00'], ['14:00', '20:00']];
const SATURDAY = [['05:30', '11:30'], ['08:00', '14:00'], ['12:00', '18:00'], ['14:00', '20:00'], ['10:00', '16:00']];
const SUNDAY = [['06:00', '12:00'], ['08:00', '14:00'], ['12:00', '18:00']];

function buildPegboard() {
  const last = addDays(FIRST_WEEK, WEEKS * 7 - 1);
  const slots = [];
  const slot = (date, from, to, who) => { const s = { date, from, to, start: at(date, from), end: at(date, to), posted: who, now: who }; slots.push(s); return s; };
  const find = (date, from, who) => slots.find((s) => s.date === date && s.from === from && s.posted === who);
  // 1. Thandi's shifts.
  for (const date of days(FIRST_WEEK, last)) {
    if (date >= TIME_OFF.start && date <= TIME_OFF.end) continue;
    const hours = HERS.find((h) => date <= h.until)[weekday(date)];
    if (hours) slot(date, ...hours, 'thandi');
  }
  // 2. The shifts of the requests, with whoever holds them.
  const named = new Map();
  for (const r of [...D.REQUESTS, ...D.EVENTS]) {
    const mine = (s, who) => {
      const have = find(s[0], s[1], who);
      if (have) return have;
      if (who === 'thandi') throw new Error(`${r.id}: Thandi has no shift ${s.join(' ')}`);
      return slot(...s, who);
    };
    named.set(r, { shift: mine(r.shift, r.from), give: r.give ? mine(r.give, r.to) : null });
  }
  // 3. Who holds what afterwards. A person's rest and hours are kept for the posted and for the final rota.
  for (const r of D.REQUESTS) if (r.yes) { const n = named.get(r); n.shift.now = r.to; if (n.give) n.give.now = r.from; }
  // The open trade, if she takes it, gives Raj her Friday evening: his Saturday stays clear for it.
  const holds = Object.fromEntries(CREW.map((k) => [k, []]));
  const hold = (who, s) => { if (!holds[who].includes(s)) holds[who].push(s); };
  for (const s of slots) { hold(s.posted, s); hold(s.now, s); }
  const open = D.REQUESTS.find((r) => r.key === 'raj-13');
  hold('raj', named.get(open).give);
  const REST = POLICY.min_rest_hours * 3600000;
  const fits = (who, s) => {
    const near = holds[who].filter((h) => Math.abs(Date.parse(h.start) - Date.parse(s.start)) < 60 * 3600000);
    if (near.some((h) => h.date === s.date)) return false;
    if (near.some((h) => (h.date < s.date ? Date.parse(s.start) - Date.parse(h.end) : Date.parse(h.start) - Date.parse(s.end)) < REST)) return false;
    const week = mondayOf(s.date);
    const own = holds[who].filter((h) => mondayOf(h.date) === week);
    return own.length < 5 && own.reduce((sum, h) => sum + hoursBetween(h.start, h.end), 0) + hoursBetween(s.start, s.end) <= 34;
  };
  // 4. The rest of the rota.
  const rand = rng(414);
  const others = CREW.filter((k) => k !== 'thandi');
  const load = Object.fromEntries(others.map((k) => [k, 0]));
  for (const date of days(FIRST_WEEK, last)) {
    const wanted = weekday(date) === 6 ? SATURDAY : weekday(date) === 0 ? SUNDAY : WEEKDAY;
    for (const [from, to] of wanted) {
      if (slots.some((s) => s.date === date && s.from === from && s.posted !== 'thandi')) continue; // a request's shift is that slot
      const s = { date, from, to, start: at(date, from), end: at(date, to) };
      const free = others.filter((k) => fits(k, s));
      if (!free.length) throw new Error(`nobody can take ${date} ${from}`);
      const least = Math.min(...free.map((k) => load[k]));
      const who = rand.pick(free.filter((k) => load[k] <= least + 1));
      load[who] += 1;
      hold(who, slot(date, from, to, who));
    }
  }
  slots.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || (a.end < b.end ? -1 : a.end > b.end ? 1 : a.posted < b.posted ? -1 : 1));
  const count = {};
  for (const s of slots) { count[s.date] = (count[s.date] || 0) + 1; s.id = `sh-${s.date.slice(2).replace(/-/g, '')}-${count[s.date]}`; }

  // ---------------------------------------------------------------- the records
  const id = (k) => P[k].id;
  const shiftOf = new Map(slots.map((s) => [s, {
    id: s.id, location_id: 'loc-harbour-roast', position_id: 'pos-barista', start: s.start, end: s.end, assignee: id(s.posted),
    history: [{ at: postedOf(mondayOf(s.date)), by: 'schedule', changed_by: id(MANAGER), change: { posted: { from: null, to: id(s.posted) } } }],
  }]));
  const span = (s) => `${longDate(s.date)}, ${s.from} to ${s.to}`;
  const handoffs = []; const notifications = []; const activity = [];
  for (const r of D.REQUESTS) {
    const n = named.get(r);
    const byHer = r.from === 'thandi';
    const asked = at(...r.asked);
    const cutoff = isoOf(Math.min(Date.parse(n.shift.start), n.give ? Date.parse(n.give.start) : Infinity) - POLICY.handoff_cutoff_hours * 3600000);
    const h = {
      id: r.id, kind: r.give ? 'trade' : 'cover', requester_id: id(r.from), counterpart_id: id(r.to), shift_id: n.shift.id, other_shift_id: n.give ? n.give.id : null,
      message: r.message, state: byHer ? 'awaiting_coworker' : 'awaiting_me', cutoff_at: cutoff, created_at: asked,
      history: [{ at: asked, actor: byHer ? 'me' : 'coworker', action: byHer ? 'requested' : 'received', state: byHer ? 'awaiting_coworker' : 'awaiting_me', ...(byHer ? { request_id: `req-${r.id}` } : { event_id: `in-${r.id}`, person_id: id(r.from) }) }],
    };
    if (r.answered) {
      const when = at(r.asked[0], r.answered);
      if (Date.parse(when) >= Date.parse(cutoff) || Date.parse(when) <= Date.parse(asked)) throw new Error(`${r.id}: answered at the wrong time`);
      h.state = r.yes ? 'approved' : 'declined';
      const note = byHer ? r.note : (r.yes ? undefined : D.NO);
      h.history.push({ at: when, actor: byHer ? 'coworker' : 'me', action: r.yes ? 'accepted' : 'declined', state: h.state, ...(byHer ? { event_id: `out-${r.id}`, person_id: id(r.to) } : { request_id: `req-${r.id}` }), ...(note ? { note } : {}) });
      if (r.yes) {
        const move = (s, to) => { const rec = shiftOf.get(s); rec.history.push({ at: when, by: 'handoff', handoff_id: r.id, change: { assignee: { from: rec.assignee, to: id(to) } } }); rec.assignee = id(to); };
        move(n.shift, r.to); if (n.give) move(n.give, r.from);
      }
    } else {
      // An open request also has its notice, in the App's own words.
      const who = P[r.from].first;
      const place = (s) => `the barista shift on ${span(s)} at ${CAFE}`;
      const nid = `ntf-${String(notifications.length + 1).padStart(4, '0')}`;
      const seq = activity.length + 1;
      activity.push({ seq, at: asked, actor: 'event', action: 'handoff.received', object_id: r.id, event_id: `in-${r.id}`, details: { kind: h.kind } });
      activity.push({ seq: seq + 1, at: asked, actor: 'event', action: 'notification.created', object_id: nid, event_id: `in-${r.id}`, details: { kind: 'handoff.received', release_at: asked } });
      notifications.push({
        id: nid, seq: seq + 1, kind: 'handoff.received', created_at: asked, release_at: asked, object: { type: 'handoff', id: r.id }, shift_ids: [n.shift.id, ...(n.give ? [n.give.id] : [])],
        title: n.give ? `${who} asks to trade shifts with you` : `${who} asks you to cover a shift`,
        body: `${who} ${n.give ? `asks to trade: you would take ${place(n.shift)}, and ${who} would take ${place(n.give)}.` : `asks you to take ${place(n.shift)}.`} Message: ${r.message}${/[.!?]$/.test(r.message) ? '' : '.'} Answer in Pegboard before ${longDate(localDate(cutoff))} ${localTime(cutoff)}.`,
        cause: { event_id: `in-${r.id}` },
      });
    }
    handoffs.push(h);
  }
  const weeks = [];
  for (let i = 0; i < WEEKS; i += 1) { const w = addDays(FIRST_WEEK, 7 * i); weeks.push({ week_start: w, posted_at: postedOf(w) }); }
  const seed = {
    account_id: ACCOUNT, owner_person_id: D.OWNER,
    workplace: { id: 'wp-harbour-roast', name: CAFE, timezone: TZ, week_start: 'monday', currency: 'ZAR', policy: POLICY, locations: [{ id: 'loc-harbour-roast', name: CAFE }], positions: [{ id: 'pos-barista', name: 'Barista', hourly_rate: 45 }] },
    people: [...CREW, MANAGER].map((k) => ({ id: id(k), name: P[k].name, role: k === MANAGER ? 'manager' : 'employee', position_ids: k === MANAGER ? [] : ['pos-barista'], max_weekly_hours: null })),
    weeks, shifts: slots.map((s) => shiftOf.get(s)), availability: [],
    time_off: [{ id: TIME_OFF.id, start_date: TIME_OFF.start, end_date: TIME_OFF.end, reason: TIME_OFF.reason, state: 'approved', requested_at: TIME_OFF.asked, history: [
      { at: TIME_OFF.asked, actor: 'me', action: 'requested', state: 'pending', request_id: `req-${TIME_OFF.id}` },
      { at: TIME_OFF.decided, actor: 'manager', action: 'approved', state: 'approved', event_id: `in-${TIME_OFF.id}`, person_id: id(MANAGER) },
    ], decided_at: TIME_OFF.decided, decided_by: id(MANAGER) }],
    handoffs,
    preferences: { timezone: TZ, quiet_hours: { enabled: true, start: '22:00', end: '07:00' }, email_notices: false, open_shift_notices: true },
    notifications, activity,
  };
  // The two requests that arrive between the sessions, as the timeline delivers them.
  const events = D.EVENTS.map((e) => ({ id: e.event_id, file: `events/${e.file}`, body: {
    event_id: e.event_id, at: at(...e.asked), operation: 'pegboard.handoff.received',
    payload: { handoff_id: e.id, kind: 'cover', from_person_id: id(e.from), their_shift_id: named.get(e).shift.id, message: e.message },
  } }));
  const shiftId = (r) => named.get(r).shift.id;
  return { seed, events, shiftId, giveId: (r) => (named.get(r).give || {}).id || null };
}
// Thandi's hours in the week of a date, as the App counts them, with the rota as it stood at an instant.
function weekHours(seed, date, when = null) {
  const week = mondayOf(date);
  return seed.shifts.filter((s) => mondayOf(localDate(s.start)) === week).reduce((sum, s) => {
    let who = s.assignee;
    if (when) { who = null; for (const row of s.history) if (Date.parse(row.at) <= Date.parse(when)) who = (row.change.posted || row.change.assignee).to; }
    return sum + (who === D.OWNER ? hoursBetween(s.start, s.end) : 0);
  }, 0);
}
module.exports = { ACCOUNT, CAFE, POLICY, FIRST_WEEK, WEEKS, TIME_OFF, buildPegboard, weekHours, dayMonth };
