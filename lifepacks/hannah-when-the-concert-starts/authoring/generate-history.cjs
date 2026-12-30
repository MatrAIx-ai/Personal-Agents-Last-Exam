'use strict';
// Makes authoring/hannah-when-the-concert-starts.source.json from two files in authoring/history/:
//   fixed-records.json  the records drafted one by one (all decisive records are here)
//   everyday-texts.json the everyday messages, notes and calendar titles, one text per slot
// A seeded generator fixes the slots: the date, the time, the conversation and the order of senders.
// The same seed and the same two files always give the same bytes.
// Usage: node generate-history.cjs           writes the source file
//        node generate-history.cjs --slots   prints the slots without texts
const fs = require('node:fs');
const path = require('node:path');

const SEED = 789;
const FIRST_DAY = '2025-06-01';
const LAST_DAY = '2027-02-08';
const EXCHANGES = { dom: 47, shaz: 52, kirsty: 56, aunt: 43, olly: 17, mum: 21, jess: 13 };
const PEOPLE = { dom: 'person-dom', shaz: 'person-shaz', kirsty: 'person-kirsty', aunt: 'person-aunt-bea', olly: 'person-olly-loxley', mum: 'person-mum', jess: 'person-jess-rowan' };
const NOTES = 88;
const ENTRIES = { own: 23, house: 25 };
const EXTRA_SAME_DAY = 21;

const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'history', name), 'utf8'));
const fixed = read('fixed-records.json');

// mulberry32
let state = SEED;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const whole = (low, high) => low + Math.floor(random() * (high - low + 1));
const pick = (list) => list[Math.floor(random() * list.length)];
const weighted = (pairs) => { let r = random() * pairs.reduce((s, [, w]) => s + w, 0); for (const [v, w] of pairs) if ((r -= w) < 0) return v; return pairs[0][0]; };
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = whole(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();
const weekend = (day) => [0, 6].includes(weekday(day));
const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Europe/London: summer time from the last Sunday of March to the last Sunday of October.
const lastSunday = (year, month) => { const d = new Date(Date.UTC(year, month, 0)); return new Date(d - d.getUTCDay() * 864e5).toISOString().slice(0, 10); };
const offset = (day) => (day >= lastSunday(+day.slice(0, 4), 3) && day < lastSunday(+day.slice(0, 4), 10) ? '+01:00' : '+00:00');
const stamp = (day, m) => `${day}T${clock(m)}:00${offset(day)}`;

const allDays = [];
for (let d = FIRST_DAY; d <= LAST_DAY; d = addDays(d, 1)) allDays.push(d);
// Nobody writes anything ordinary on a day that holds a fixed record.
const taken = new Set([...fixed.messages.map((m) => m.at.slice(0, 10)), ...fixed.calendar.map((e) => e.start.slice(0, 10))]);
const free = allDays.filter((d) => !taken.has(d));

// Spread n days evenly over the list, each moved a little.
const spread = (list, n) => {
  const step = list.length / n;
  return Array.from({ length: n }, (_, i) => list[Math.min(list.length - 1, Math.floor((i + random() * 0.95) * step))]);
};

function makeSlots() {
  const total = Object.values(EXCHANGES).reduce((s, n) => s + n, 0);
  const messageDays = spread(free, total - EXTRA_SAME_DAY);
  const days = [...messageDays, ...shuffle(messageDays).slice(0, EXTRA_SAME_DAY)].sort();
  // Hand out conversations so that no day has the same person twice and the last two exchanges are with other people.
  const left = { ...EXCHANGES };
  const recent = [];
  const slots = [];
  for (const day of days) {
    const options = Object.entries(left).filter(([k, n]) => n > 0 && !recent.includes(k));
    const who = weighted((options.length ? options : Object.entries(left).filter(([, n]) => n > 0)));
    left[who]--; recent.push(who); if (recent.length > 2) recent.shift();
    const length = weighted(who === 'jess' ? [[2, 6], [3, 3], [4, 1]] : [[1, 8], [2, 36], [3, 27], [4, 17], [5, 8], [6, 4]]);
    // Hannah works on weekdays and keeps her phone away until lunch and until the evening.
    const [from, to] = weekend(day) ? pick([[510, 720], [720, 1020], [1020, 1290]]) : weighted([[[425, 495], 2], [[735, 790], 2], [[1045, 1300], 6]]);
    let sender = random() < 0.5 ? 'hannah' : who;
    const senders = [];
    for (let i = 0; i < length; i++) { senders.push(sender); if (random() > 0.12) sender = sender === 'hannah' ? who : 'hannah'; }
    const gaps = senders.slice(1).map(() => Math.ceil(Math.exp(random() * 3.4)));
    const sum = gaps.reduce((a, b) => a + b, 0);
    const room = to - from;
    const scaled = sum > room * 0.8 ? gaps.map((g) => Math.max(1, Math.floor((g * room * 0.8) / sum))) : gaps;
    let at = whole(from, Math.max(from, to - scaled.reduce((a, b) => a + b, 0)));
    const times = [at, ...scaled.map((g) => (at += g))];
    slots.push({ who, day, senders, times });
  }
  slots.sort((a, b) => (a.day + clock(a.times[0]) < b.day + clock(b.times[0]) ? -1 : 1));
  const count = {};
  for (const s of slots) s.id = `${s.who}-${String((count[s.who] = (count[s.who] || 0) + 1)).padStart(2, '0')}`;

  const used = new Set(days);
  const quiet = free.filter((d) => !used.has(d));
  const noteDays = [...spread(quiet, NOTES - 22), ...spread(free, 22)].sort();
  const notes = noteDays.map((day, i) => ({ id: `note-${String(i + 1).padStart(2, '0')}`, day, at: weekend(day) ? whole(440, 1330) : pick([whole(400, 490), whole(1040, 1340), whole(1040, 1340)]) }));

  const wanted = [...Array(ENTRIES.own).fill('own'), ...Array(ENTRIES.house).fill('house')];
  const entryDays = spread(free, wanted.length);
  const entries = shuffle(wanted).map((kind, i) => ({ id: `entry-${String(i + 1).padStart(2, '0')}`, kind, day: entryDays[i] }));
  return { slots, notes, entries };
}

const { slots, notes, entries } = makeSlots();
if (process.argv.includes('--slots')) {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const line = (d) => `${names[weekday(d)]} ${d}`;
  console.log(JSON.stringify({
    exchanges: slots.map((s) => ({ id: s.id, who: s.who, day: line(s.day), times: s.times.map(clock), senders: s.senders })),
    notes: notes.map((n) => ({ id: n.id, day: line(n.day), at: clock(n.at) })),
    entries: entries.map((e) => ({ id: e.id, kind: e.kind, day: line(e.day) })),
  }, null, 1));
  process.exit(0);
}

const texts = read('everyday-texts.json');
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
const messages = fixed.messages.map((m) => ({ ...m }));
for (const s of slots) {
  const written = texts.exchanges[s.id];
  if (!written || written.length !== s.senders.length) throw new Error(`${s.id}: ${s.senders.length} texts expected`);
  written.forEach((text, i) => messages.push({ conversation: `conv-${s.who}`, author: s.senders[i] === 'hannah' ? fixed.user.person_id : PEOPLE[s.who], at: stamp(s.day, s.times[i]), text }));
}
const byTime = (field) => (a, b) => Date.parse(a[field]) - Date.parse(b[field]);
const number = {};
const withIds = messages.sort(byTime('at')).map((m) => {
  const base = `msg-${m.conversation.slice(5)}-${m.at.slice(0, 10)}`;
  number[base] = (number[base] || 0) + 1;
  return { id: `${base}-${number[base]}`, conversation: m.conversation, author: m.author, at: m.at, text: m.text };
});
const unique = (make) => { const seen = new Set(); return (r) => { const base = make(r); let id = base; for (let i = 2; seen.has(id); i++) id = `${base}-${i}`; seen.add(id); return id; }; };
const noteId = unique((n) => `note-${n.day}-${slug(texts.notes[n.id].title)}`);
const entryId = unique((e) => `evt-${e.start.slice(0, 10)}-${slug(e.title)}`);
const minutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const calendar = [...fixed.calendar, ...entries.map((e) => { const t = texts.entries[e.id]; return { title: t.title, start: stamp(e.day, minutes(t.start)), end: stamp(e.day, minutes(t.end)) }; })];

const source = {
  task_id: fixed.task_id, timezone: fixed.timezone, start: fixed.start, user: fixed.user, apps: fixed.apps, contacts: fixed.contacts, conversations: fixed.conversations,
  notes: notes.map((n) => ({ id: noteId(n), at: stamp(n.day, n.at), title: texts.notes[n.id].title, body: texts.notes[n.id].body })).sort(byTime('at')),
  messages: withIds,
  calendar: calendar.sort(byTime('start')).map((e) => ({ id: entryId(e), title: e.title, start: e.start, end: e.end })),
  events: fixed.events.map((e) => ({ id: `event-${e.app}-${e.record.at.slice(0, 10)}`, app: e.app, record: { id: `msg-${e.record.conversation.slice(5)}-${e.record.at.slice(0, 10)}-1`, ...e.record } })),
};
fs.writeFileSync(path.join(__dirname, `${fixed.task_id}.source.json`), JSON.stringify(source, null, 1) + '\n');
console.log(`${fixed.task_id}: ${source.messages.length} messages, ${source.notes.length} notes, ${source.calendar.length} calendar entries (seed ${SEED})`);
