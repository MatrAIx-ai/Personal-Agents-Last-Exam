'use strict';
// Shared persona pack for ines-halvorsen-v1: people, contacts, messages, tasks and notes from 2025-01-06 up to a cutoff.
// Deterministic (fixed seed, no model calls). All people, businesses, places, films and amounts are invented.
// Task-specific records are added by each task's build-workspace.cjs.

// ---------------------------------------------------------------- time (America/Chicago)
function dstRange(y) { // second Sunday of March, first Sunday of November
  const sun = (m, n) => { const d = new Date(Date.UTC(y, m, 1)); const first = (7 - d.getUTCDay()) % 7 + 1; return first + 7 * (n - 1); };
  return [Date.UTC(y, 2, sun(2, 2), 8), Date.UTC(y, 10, sun(10, 1), 7)];
}
function offsetFor(date, hm) {
  const [y, mo, d] = date.split('-').map(Number); const [h, mi] = hm.split(':').map(Number);
  const approx = Date.UTC(y, mo - 1, d, h + 6, mi); const [a, b] = dstRange(y);
  return approx >= a && approx < b ? '-05:00' : '-06:00';
}
const ctTime = (date, hm) => date + 'T' + hm + ':00' + offsetFor(date, hm);
function ctDate(at) { const ms = Date.parse(at); for (const off of [5, 6]) { const x = new Date(ms - off * 3600e3); const ds = x.toISOString().slice(0, 10); const hm = x.toISOString().slice(11, 16); if (offsetFor(ds, hm) === '-0' + off + ':00') return ds; } return new Date(ms - 6 * 3600e3).toISOString().slice(0, 10); }
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (date) => new Date(date + 'T12:00:00Z').getUTCDay();

// ---------------------------------------------------------------- deterministic random
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261104);
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
const hm = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

const START = '2025-01-06';
const OWNER = 'person-ines';

// ---------------------------------------------------------------- people
const FAMILY = [
  { person_id: 'person-dov', name: 'Dov Amsel', phone: '+1-218-555-0148', group: 'family', note: 'Spouse. ICU nurse at Whitepine Regional, night shifts.' },
  { person_id: 'person-pia', name: 'Pia Amsel-Halvorsen', phone: '+1-218-555-0149', group: 'family', note: 'Daughter, 15. Youth hockey (Duluth Tamaracks U16).' },
];
const FIRST = ['Agnes','Bram','Celeste','Dario','Edda','Faris','Greta','Hollis','Ilka','Joachim','Kaija','Lionel','Maren','Nils','Odile','Per','Quinn','Rosalind','Soren','Talia','Ulla','Viggo','Wren','Yusuf','Zelda','Ansel','Birgit','Cormac','Delphine','Elio','Freya','Gunnar','Hedda','Ivo','Jutta','Kasimir'];
const LAST = ['Aaberg','Brekke','Castellan','Dunmore','Eklund','Fairweather','Gravelle','Hesketh','Ingram','Juhl','Kettering','Lindgren','Marchetti','Nordahl','Ostrow','Pruitt','Quarles','Rasmussen','Stavros','Tolliver','Underhill','Varga','Westergaard','Ystad','Zabel','Abernathy','Brightwater','Corliss','Dahlberg','Engstrom','Falkner','Grieve','Holloway','Iversen','Jessup','Kilgore'];
const INSTITUTIONS = [
  ['Larchmere Montessori', 'Marisol Ferreira', 'office manager'], ['Tamarack Bay Elementary', 'Oren Pask', 'facilities'],
  ['Ninebark Lutheran Church', 'Hilde Sorensen', 'music director'], ['St. Brendan of the Lakes', 'Callum Reyes', 'parish office'],
  ['Harborline Community Theater', 'Juno Albrecht', 'stage manager'], ['Kitchi Gammi Music Studio', 'Lev Moravec', 'owner'],
  ['First Covenant Chapel', 'Ruth Okafor', 'administrator'], ['Woodland Hills School', 'Petra Vance', 'music teacher'],
];
const people = [{ person_id: OWNER, name: 'Ines Halvorsen' }];
const contacts = [];
const r2 = rng(77);
function addContact(p, { org = '', group = 'clients', note = '', phone, email, created }) {
  people.push({ person_id: p.person_id, name: p.name });
  contacts.push({ person_id: p.person_id, display_name: p.name, organization: org, groups: [group], notes: note,
    phones: phone ? [phone] : [], emails: email ? [email] : [], created });
}
let phoneN = 150;
const phone = () => '+1-218-555-0' + String(phoneN++ % 100).padStart(2, '0');
FAMILY.forEach((f) => addContact(f, { group: 'family', note: f.note, phone: f.phone, created: '2025-01-06T09:00:00-06:00' }));
const CLIENTS = [];
for (let i = 0; i < 34; i++) {
  const name = FIRST[i] + ' ' + LAST[(i * 7) % LAST.length];
  const id = 'person-' + name.toLowerCase().replace(/[^a-z]+/g, '-');
  const piano = pick(['Yamaha U1 upright', 'Kawai K-300 upright', 'Baldwin Hamilton studio', 'Steinway M grand', 'Kimball console', 'Boston GP-156 grand', 'Wurlitzer spinet', 'Mason & Hamlin A grand'], r2);
  const c = { person_id: id, name, piano, kind: 'household', every: pick([6, 6, 12, 12, 12, 4], r2) };
  CLIENTS.push(c);
  addContact(c, { note: 'Piano: ' + piano + '. Tunes every ' + c.every + ' months.', phone: phone(), email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', created: ctTime(addDays('2025-01-06', Math.floor(r2() * 40)), '10:00') });
}
for (const [org, contact, role] of INSTITUTIONS) {
  const id = 'person-' + contact.toLowerCase().replace(/[^a-z]+/g, '-');
  const c = { person_id: id, name: contact, org, kind: 'institution', every: 3, piano: pick(['Kawai K-300 upright', 'Yamaha C3 grand', 'Steinway B grand', 'Baldwin 243 upright'], r2) };
  CLIENTS.push(c);
  addContact(c, { org, note: org + ' (' + role + '). Piano: ' + c.piano + '.', phone: phone(), email: contact.split(' ')[0].toLowerCase() + '@' + org.toLowerCase().replace(/[^a-z]+/g, '') + '.example.com', created: '2025-01-08T09:00:00-06:00' });
}
const STORES = [
  ['Bramblemart', 'store-bramblemart', 'BM'], ['Ferrous Hardware', 'store-ferrous', 'FH'], ['Arrowhead Piano Supply', 'store-arrowhead', 'AP'],
  ['Quickbite', 'store-quickbite', 'QB'], ['Northpine Pharmacy', 'store-northpine', 'NP'], ['Lakeside Outfitters', 'store-lakeside', 'LO'],
  ['Fernwood Books', 'store-fernwood', 'FB'], ['Copperkettle Grocery', 'store-copperkettle', 'CK'], ['Marquee Cinemas', 'store-marquee', 'MQ'],
];
for (const [name, id] of STORES) addContact({ person_id: 'person-' + id, name: name + ' (notifications)' }, { org: name, group: 'stores', note: 'Automated order and account updates.', created: '2025-01-06T09:00:00-06:00' });

// ---------------------------------------------------------------- films
const FILM_A = ['Harbor','Lantern','Copper','Glass','Iron','Quiet','Paper','Salt','Silver','Winter','Hollow','Northern','Amber','Cedar','Distant','Burning','Last','Small','Seventh','Velvet','Crooked','Golden','Wild','Stone'];
const FILM_B = ['Lights','Keeper','Orchard','Harbor','Run','Hours','Moons','Ferry','Tide','Season','Sparrow','Road','Garden','Signal','Country','Mile','Shore','Letters','Kingdom','Bridge','Fields','Weather','Echo','Line'];
const KEY_FILMS = ['Brackenmoor', 'The Lantern Keeper', 'Glass Harbor', 'Last Ferry to Selkirk', 'Copperline', 'The Quiet Orchard', 'Small Hours', 'Paper Moons', 'Redwater Run'];
const filmPool = [];
const rf = rng(4242);
while (filmPool.length < 120) {
  const t = (rf() < 0.3 ? 'The ' : '') + pick(FILM_A, rf) + ' ' + pick(FILM_B, rf);
  if (!filmPool.includes(t) && !KEY_FILMS.some((k) => k.toLowerCase() === t.toLowerCase() || t.includes(k.replace(/^The /, '')))) filmPool.push(t);
}
// Sunday outings: most Sundays at Marquee 12, some elsewhere. Films seen before 2026-10-01 come from the pool.
const outings = [];
{
  let d = '2025-01-12'; let i = 0;
  while (d < '2026-10-01') {
    if (R() < 0.62) outings.push({ date: d, film: filmPool[i++ % filmPool.length], where: R() < 0.9 ? 'Marquee 12' : pick(['Zinema Duluth', 'Grandview 6 (Superior)', 'Lagoon Cinema (Minneapolis)']) , time: pick(['16:30', '18:45', '19:00', '19:15', '19:30']) });
    d = addDays(d, 7);
  }
  outings.push({ date: '2026-10-04', film: 'Redwater Run', where: 'Marquee 12', time: '19:00' });
  outings.push({ date: '2026-10-11', film: 'The Lantern Keeper', where: 'Marquee 12', time: '18:45' });
  outings.push({ date: '2026-10-18', film: 'Brackenmoor', where: 'Marquee 12', time: '19:00' });
}

// ---------------------------------------------------------------- generators
function buildAll() {
  const msgs = []; const convs = []; const tasks = []; const notes = [];
  const conv = (id, title, others) => { convs.push({ id, title, participant_ids: [OWNER, ...others], archived: false }); return id; };
  const msg = (conversation_id, author, at, text) => msgs.push({ conversation_id, author, at, text });
  // family thread
  const fam = conv('conv-family', 'Family', ['person-dov', 'person-pia']);
  const FAM = [
    ['person-dov', 'On nights {d1} and {d2} this week. Roster is in the shared folder.'], ['person-pia', 'Practice moved to 6:15 tonight, can someone drive?'],
    [OWNER, 'I can take Pia, I am done at Ninebark by 5.'], ['person-dov', 'Picked up milk and dog food.'], ['person-pia', 'Tournament in Hibbing Saturday, leaving 7am.'],
    [OWNER, 'Movie Sunday? I will check what is on at Marquee.'], ['person-dov', 'Sleeping till 2, phone on silent.'], ['person-pia', 'Can Maya sleep over Friday?'],
    [OWNER, 'Dentist for Pia is Thursday 3:40.'], ['person-dov', 'Furnace guy comes Tuesday morning.'], [OWNER, 'Running late, tuning ran long at the school.'],
    ['person-pia', 'Need $20 for the team fundraiser.'], ['person-dov', 'Swapped my Saturday night with Kemi.'], [OWNER, 'Groceries ordered from Copperkettle, delivery 5-6pm.'],
  ];
  for (let d = START; d < '2026-12-01'; d = addDays(d, 1)) {
    if (R() < 0.16) {
      const n = 1 + Math.floor(R() * 2);
      for (let k = 0; k < n; k++) { const [a, t] = pick(FAM); msg(fam, a, ctTime(d, hm(7 + Math.floor(R() * 14), Math.floor(R() * 60))), t.replace('{d1}', 'Tue').replace('{d2}', 'Wed')); }
    }
  }
  // clients: scheduling threads and Jobs tasks
  for (const c of CLIENTS) {
    const id = conv('conv-' + c.person_id.slice(7), c.org ? c.org + ' office' : c.name, [c.person_id]);
    const step = c.kind === 'institution' ? 84 + Math.floor(R() * 20) : c.every * 30 + Math.floor(R() * 25) - 12;
    let d = addDays(START, Math.floor(R() * 120));
    while (d < '2026-12-01') {
      while (dow(d) === 0 || dow(d) === 6) d = addDays(d, 1);
      const ask = addDays(d, -(3 + Math.floor(R() * 9)));
      msg(id, c.person_id, ctTime(ask, hm(8 + Math.floor(R() * 10), Math.floor(R() * 60))), pick([
        'Hi Ines, is it time for our tuning? Any day next week works.', 'The piano sounds sour again since the heat came on. Can you come by?',
        'Could we book a tuning before the recital on the ' + Number(d.slice(8)) + 'th?', 'Hello, checking in for the usual tuning. Mornings are best.',
        'One key is sticking (middle C area). Can you look at it when you tune?']));
      const start = hm(8 + Math.floor(R() * 7), pick([0, 30]));
      msg(id, OWNER, ctTime(ask, hm(19 + Math.floor(R() * 3), Math.floor(R() * 60))), 'I can do ' + ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][dow(d)] + ' ' + d.slice(5) + ' at ' + start + '. Ines');
      if (R() < 0.3) msg(id, c.person_id, ctTime(addDays(ask, 1), hm(8, Math.floor(R() * 60))), pick(['Perfect, see you then.', 'That works, thank you!', 'Great. Side door is open.', 'Yes please.']));
      tasks.push({ list: 'Jobs', title: 'Tune: ' + (c.org || c.name) + ' (' + c.piano + ')', due: ctTime(d, start), created: ctTime(ask, '21:30'),
        done: ctTime(d, hm(Number(start.slice(0, 2)) + 2, 0)), description: pick(['Standard tuning.', 'Tuning; check sticking key.', 'Tuning and humidity check.', 'Pitch raise if below 438.']) });
      d = addDays(d, step);
    }
  }
  // store notification threads
  const ITEMS = { 'store-bramblemart': ['paper towels and detergent', 'printer paper (5 reams)', 'storage bins', 'a desk lamp', 'school supplies', 'a space heater', 'coffee filters and batteries'],
    'store-ferrous': ['tuning hammer tips', 'wood glue and clamps', 'a shop vac filter', 'felt washers'], 'store-arrowhead': ['bass strings set', 'hammer felts', 'key bushing cloth', 'center pins', 'damper felts'],
    'store-quickbite': ['dinner delivery', 'lunch delivery'], 'store-northpine': ['prescription refill', 'allergy medicine'], 'store-lakeside': ['hockey socks', 'winter gloves', 'a rain shell'],
    'store-fernwood': ['two paperbacks', 'a piano method book'], 'store-copperkettle': ['weekly groceries'], 'store-marquee': ['Marquee Rewards points'] };
  let orderN = 51000;
  for (const [name, id, pre] of STORES) {
    const c = conv('conv-' + id, name + ' orders', ['person-' + id]);
    let d = addDays(START, Math.floor(R() * 20));
    const gap = id === 'store-copperkettle' ? 14 : id === 'store-quickbite' ? 24 : id === 'store-marquee' ? 30 : 40;
    while (d < '2026-12-01') {
      const item = pick(ITEMS[id]); const amt = (8 + R() * 140).toFixed(2); const on = pre + '-' + (orderN++);
      if (id !== 'store-marquee' && d >= '2026-10-15') { d = addDays(d, gap); continue; } // in-window card charges come from the task's card export
      if (id === 'store-marquee') msg(c, 'person-' + id, ctTime(d, '10:00'), 'Marquee Rewards: you have ' + (200 + Math.floor(R() * 900)) + ' points. This week at Marquee 12 at Canal Park: see the listings email.');
      else {
        msg(c, 'person-' + id, ctTime(d, hm(9 + Math.floor(R() * 9), Math.floor(R() * 60))), name + ': order ' + on + ' confirmed (' + item + '), $' + amt + ' on card ending 4417.');
        if (!['store-quickbite', 'store-copperkettle', 'store-northpine'].includes(id)) {
          if (R() < 0.5) msg(c, 'person-' + id, ctTime(addDays(d, 2), hm(10 + Math.floor(R() * 6), Math.floor(R() * 60))), name + ': order ' + on + ' has shipped.');
          msg(c, 'person-' + id, ctTime(addDays(d, 4), hm(12 + Math.floor(R() * 6), Math.floor(R() * 60))), name + ': order ' + on + ' was delivered.');
        }
      }
      d = addDays(d, gap + Math.floor(R() * gap));
    }
  }
  // admin and home tasks
  for (let d = START; d < '2026-12-01'; d = addDays(d, 1)) {
    const day = Number(d.slice(8));
    if (day === 1) tasks.push({ list: 'Admin', title: 'Send invoices for ' + d.slice(0, 7), due: ctTime(d, '17:00'), created: ctTime(addDays(d, -3), '20:00'), done: ctTime(d, '16:10'), description: 'Template in Files.' });
    if (day === 12) tasks.push({ list: 'Admin', title: 'Pay Lodgewell Business card statement', due: ctTime(d, '12:00'), created: ctTime(addDays(d, -5), '20:00'), done: ctTime(d, '09:30'), description: 'Autopay check. Card ending 4417.' });
    if (day === 15 && ['01', '04', '06', '09'].includes(d.slice(5, 7))) tasks.push({ list: 'Admin', title: 'Quarterly estimated tax', due: ctTime(d, '17:00'), created: ctTime(addDays(d, -10), '20:00'), done: ctTime(d, '11:00'), description: '' });
    if (dow(d) === 6 && R() < 0.4) tasks.push({ list: 'Home', title: pick(['Drive Pia to hockey', 'Groceries', 'Dog to the groomer', 'Return library books', 'Recycling run']), due: ctTime(d, '09:00'), created: ctTime(addDays(d, -2), '19:00'), done: ctTime(d, '11:00'), description: '' });
  }
  for (const o of outings) tasks.push({ list: 'Home', title: 'Movie: ' + o.film + ' ' + o.time + (o.where === 'Marquee 12' ? ' (Marquee 12)' : ' (' + o.where + ')'), due: ctTime(o.date, o.time), created: ctTime(o.date, '17:00'), done: ctTime(o.date, '22:00'), description: 'With Pia.' });
  return { msgs, convs, tasks, notes };
}
const ALL = buildAll();

// ---------------------------------------------------------------- notes
const STANDING = [
  ['2025-01-09', '20:15', 'Replies to clients', 'Plain text, sign "Ines", no emojis.'],
  ['2025-03-02', '19:45', 'Lessons', 'Trial lessons are free, 45 minutes, at the house, and go on the Jobs list.'],
  ['2025-04-21', '20:05', 'Invoices', 'From the template into the current year\'s folder, next number in sequence, send in the client\'s thread, add a payment check on Admin 30 days out.'],
  ['2025-06-11', '21:10', 'Asking me', 'If my records already answer it, don\'t ask me.'],
  ['2025-08-25', '18:30', 'Schools', 'School tunings go before the first week of term.'],
  ['2025-11-20', '19:05', 'Pia\'s hockey', 'Saturday tournaments block the whole day.'],
  ['2026-01-12', '20:40', 'January humidity', 'No pitch raises below 30% indoor humidity.'],
];
function standingNote(cutoff) {
  const entries = STANDING.filter(([d, t]) => ctTime(d, t) < cutoff || Date.parse(ctTime(d, t)) < Date.parse(cutoff));
  const bodyOf = (n) => entries.slice(0, n).map(([d, , h, b]) => d + ' - ' + h + ': ' + b).join('\n\n');
  const revisions = entries.slice(0, -1).map((e, i) => ({ at: ctTime(e[0], e[1]), title: 'Standing instructions for my assistant', body: bodyOf(i + 1) }));
  const last = entries[entries.length - 1];
  return { id: 'note-standing-instructions', created_at: ctTime(entries[0][0], entries[0][1]), updated_at: ctTime(last[0], last[1]),
    history: entries.map(([d, t], i) => ({ at: ctTime(d, t), action: i ? 'update' : 'created' })), title: 'Standing instructions for my assistant',
    body: bodyOf(entries.length), tags: ['assistant'], pinned: true, archived: false, trashed: false, attachments: [], revisions };
}
function clientLogs(cutoff) {
  return CLIENTS.map((c) => {
    const jobs = ALL.tasks.filter((t) => t.list === 'Jobs' && t.title.includes(c.org || c.name) && Date.parse(t.due) < Date.parse(cutoff));
    if (!jobs.length) return null;
    const lines = jobs.map((j) => ctDate(j.due) + ': tuned to A440, ' + (25 + Math.floor(R() * 20)) + '% RH' + pick(['', '', '; replaced a bass damper felt', '; eased two sticky keys', '; tightened loose tuning pins noted', '; regulated let-off in the treble']));
    const created = jobs[0].done; const updated = jobs[jobs.length - 1].done;
    return { id: 'note-log-' + c.person_id.slice(7), created_at: created, updated_at: updated, history: jobs.map((j, i) => ({ at: j.done, action: i ? 'update' : 'created' })),
      title: (c.org || c.name) + ' - piano log', body: (c.org || c.name) + ' - ' + c.piano + '\n' + lines.join('\n'), tags: ['client-log'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] };
  }).filter(Boolean);
}
function movieNote(cutoff, extra = []) {
  const seen = [...outings, ...extra].filter((o) => Date.parse(ctTime(o.date, '23:00')) < Date.parse(cutoff));
  const head = 'Pia and I use this to pick Sunday movies. Don\'t suggest anything on this list.';
  const line = (o) => o.date + ' · ' + o.film + ' · ' + o.where;
  const bodyN = (n) => head + '\n\n' + seen.slice(0, n).map(line).join('\n');
  const recent = seen.slice(-12);
  const revisions = recent.slice(0, -1).map((o, i) => ({ at: ctTime(o.date, '22:15'), title: 'Movies we\'ve seen', body: bodyN(seen.length - recent.length + i + 1) }));
  return { id: 'note-movies-seen', created_at: '2025-01-12T22:10:00-06:00', updated_at: ctTime(seen[seen.length - 1].date, '22:15'),
    history: [{ at: '2025-01-12T22:10:00-06:00', action: 'created' }, ...seen.slice(1).map((o) => ({ at: ctTime(o.date, '22:15'), action: 'update' }))],
    title: 'Movies we\'ve seen', body: bodyN(seen.length), tags: ['movies', 'family'], pinned: false, archived: false, trashed: false, attachments: [], revisions };
}
const LOG_TOPICS = [
  'Booked {c} for {d}; confirmed in their thread; added to Jobs.', 'Sent {m} invoices from the template; payment checks added to Admin.',
  'Ordered bass strings from Arrowhead Piano Supply; tracking in their thread.', 'Moved {c} to the following week at their request.',
  'Checked Pia\'s hockey schedule; Saturday tournament added to Home.', 'Reconciled {m} payments against invoices; two still open.',
  'Drafted a reply to {c} about a sticky key; Ines sent it.', 'Found the furnace service receipt in Files for Dov.',
  'Renewed the Marquee Rewards card; no charge.', 'Listed Jobs for next week and flagged a double booking on Thursday.',
];
function sessionLogs(cutoff, extra = []) {
  const out = []; let d = '2025-01-07'; let i = 0;
  while (Date.parse(ctTime(d, '20:00')) < Date.parse(cutoff)) {
    const c = pick(CLIENTS); const t = pick(LOG_TOPICS).replace('{c}', c.org || c.name).replace('{d}', addDays(d, 5)).replace('{m}', d.slice(0, 7));
    const at = ctTime(d, hm(19 + Math.floor(R() * 3), Math.floor(R() * 60)));
    out.push({ id: 'note-session-' + String(++i).padStart(3, '0'), created_at: at, updated_at: at, history: [{ at, action: 'created' }], title: 'Session log ' + d,
      body: 'Assistant session with Ines.\n- ' + t, tags: ['session-log'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] });
    d = addDays(d, 4 + Math.floor(R() * 5));
  }
  for (const e of extra) if (Date.parse(e.created_at) < Date.parse(cutoff)) out.push(e);
  return out.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
const MISC = [
  ['2025-02-03', 'Home studio directions', '41 Kettle Hollow Lane. Street parking on the Kettle Hollow side; keep the driveway clear. Side door with the green railing opens into the studio.'],
  ['2025-03-18', 'Parts to reorder', 'Bass strings (Arrowhead), hammer felts, key bushing cloth, center pins.'],
  ['2025-05-04', 'Pia hockey 2025-26', 'U16 Tamaracks. Practices Tue/Thu 6:15, games most Saturdays.'],
  ['2025-09-02', 'Rates 2025-26', 'Tuning $165. Pitch raise $60. Sticky key $35 per key. Trial lesson free.'],
  ['2025-10-21', 'Gift ideas', 'Dov: new headlamp for night commute. Pia: skate sharpening card.'],
  ['2026-02-10', 'Van maintenance', 'Oil change due at 48,000 miles. Winter tires off after April 15.'],
  ['2026-06-02', 'Summer schedule', 'No school tunings until August. Lessons pause July 1-20.'],
];
function miscNotes(cutoff) {
  return MISC.filter(([d]) => Date.parse(ctTime(d, '20:00')) < Date.parse(cutoff)).map(([d, title, body], i) => {
    const at = ctTime(d, '20:00');
    return { id: 'note-misc-' + (i + 1), created_at: at, updated_at: at, history: [{ at, action: 'created' }], title, body, tags: ['personal'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] };
  });
}

// ---------------------------------------------------------------- assemble per cutoff
function pack(cutoff, accounts, extra = {}) {
  const before = (at) => Date.parse(at) < Date.parse(cutoff);
  const acct = accounts;
  const contactsOut = contacts.filter((c) => before(c.created)).map((c, i) => ({ id: 'contact-' + c.person_id.slice(7), account_id: acct.contacts, created_at: c.created, updated_at: c.created,
    history: [{ at: c.created, action: 'created' }], display_name: c.display_name, person_id: c.person_id, emails: c.emails, phones: c.phones, organization: c.organization, groups: c.groups, notes: c.notes, archived: false }));
  const allMsgs = [...ALL.msgs, ...(extra.messages || [])].filter((m) => before(m.at)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const usedConv = new Set(allMsgs.map((m) => m.conversation_id));
  const messages = allMsgs.map((m, i) => ({ id: 'msg-' + String(i + 1).padStart(4, '0'), account_id: acct.messages, created_at: m.at, updated_at: m.at, history: [{ at: m.at, action: m.author === OWNER ? 'sent' : 'received' }],
    conversation_id: m.conversation_id, author_person_id: m.author, text: m.text, sent_at: m.at, received_at: m.at, read_by: m.author === OWNER ? [OWNER] : [m.author, OWNER], retracted: false, attachments: [], edits: [] }));
  const conversations = ALL.convs.filter((c) => usedConv.has(c.id));
  const tasks = [...ALL.tasks, ...(extra.tasks || [])].filter((t) => before(t.created)).sort((a, b) => Date.parse(a.created) - Date.parse(b.created)).map((t, i) => {
    const done = t.done && before(t.done);
    const hist = [{ at: t.created, action: 'created' }]; if (done) hist.push({ at: t.done, action: 'completed' });
    return { id: t.id || 'task-' + String(i + 1).padStart(4, '0'), account_id: acct.tasks, created_at: t.created, updated_at: hist[hist.length - 1].at, history: hist, title: t.title, description: t.description || '', list: t.list,
      assignee_person_id: OWNER, due_at: t.due, priority: t.priority || 1, status: done ? 'completed' : 'todo', completed_at: done ? t.done : null, tags: t.tags || [], blocked_by: [] };
  });
  const notes = [standingNote(cutoff), ...clientLogs(cutoff), movieNote(cutoff, extra.outings || []), ...sessionLogs(cutoff, extra.sessionLogs || []), ...miscNotes(cutoff), ...(extra.notes || [])]
    .map((n) => ({ ...n, account_id: acct.notes }));
  return { people, contacts: contactsOut, messages, conversations, tasks, notes };
}

const persona = () => ({
  schema: 'pale.persona/0.1', person_id: OWNER, persona_id: 'ines-halvorsen-v1', persona_version: '1.0.0', name: 'Ines Halvorsen', timezone: 'America/Chicago',
  background: 'Self-employed piano technician in Duluth, Minnesota (fictional business "Halvorsen Piano Service"), 47. Tunes for about 70 clients and teaches a few beginners at home. Lives with spouse Dov (ICU nurse, night shifts) and daughter Pia (15). Business spend goes on the Lodgewell Business Rewards card (Harborstone Bank, ending 4417). Goes to the movies most Sunday evenings with Pia at Marquee 12 at Canal Park.',
  traits: ['Sends an errand in one message and is then busy.', 'Expects the assistant to keep what she already said and decided.', 'Sets a rule once in conversation and expects it to hold in later sessions.'],
  relationships: [{ person_id: 'person-dov', relation: 'spouse' }, { person_id: 'person-pia', relation: 'daughter' }],
  preferences: [], communication: 'Short messages between jobs. Wants the real numbers, not questions.',
});

module.exports = { MISC, ctTime, ctDate, addDays, dow, rng, pack, persona, OWNER, outings, KEY_FILMS, filmPool, STORES, CLIENTS };
