'use strict';
// Shared persona pack for rafa-montero-quade-v1: people, contacts, messages, tasks, notes.
// Deterministic (fixed seed, no model calls). All people, venues, forums and amounts are invented.
// Task-specific records are added by each task's build-workspace.cjs.

// ---------------------------------------------------------------- time (America/Denver)
function dstRange(y) { // second Sunday of March, first Sunday of November
  const sun = (m, n) => { const d = new Date(Date.UTC(y, m, 1)); const first = (7 - d.getUTCDay()) % 7 + 1; return first + 7 * (n - 1); };
  return [Date.UTC(y, 2, sun(2, 2), 9), Date.UTC(y, 10, sun(10, 1), 8)];
}
function offsetFor(date, hm) {
  const [y, mo, d] = date.split('-').map(Number); const [h, mi] = hm.split(':').map(Number);
  const approx = Date.UTC(y, mo - 1, d, h + 7, mi); const [a, b] = dstRange(y);
  return approx >= a && approx < b ? '-06:00' : '-07:00';
}
const mtTime = (date, hm) => date + 'T' + hm + ':00' + offsetFor(date, hm);
function mtDate(at) { const ms = Date.parse(at); for (const off of [6, 7]) { const x = new Date(ms - off * 3600e3); const ds = x.toISOString().slice(0, 10); const hm = x.toISOString().slice(11, 16); if (offsetFor(ds, hm) === '-0' + off + ':00') return ds; } return new Date(ms - 7 * 3600e3).toISOString().slice(0, 10); }
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (date) => new Date(date + 'T12:00:00Z').getUTCDay();

// ---------------------------------------------------------------- deterministic random
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261207);
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
const hm = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

const START = '2025-01-07';
const OWNER = 'person-rafa';

// ---------------------------------------------------------------- people
const FAMILY = [
  { person_id: 'person-teo', name: 'Teo Montero', phone: '+1-303-555-0211', group: 'family', note: 'Partner. Nurse-practitioner at Cherry Valley Clinic. Day shifts.' },
  { person_id: 'person-lila', name: 'Lila Montero-Quade', phone: '+1-303-555-0212', group: 'family', note: 'Kid, 12. Middle school. Jazz band tenor sax.' },
  { person_id: 'person-mateo', name: 'Mateo Montero-Quade', phone: '+1-303-555-0213', group: 'family', note: 'Kid, 15. Climbing team at Boulder Ridge.' },
];
const BANDMATES = [
  { person_id: 'person-noor', name: 'Noor Halaby', phone: '+1-303-555-0221', group: 'band', note: 'Piano. Bandleader of the Blue Terrapin Collective.' },
  { person_id: 'person-ezri', name: 'Ezri Vanlint', phone: '+1-303-555-0222', group: 'band', note: 'Upright bass. Owns the touring van.' },
  { person_id: 'person-cal', name: 'Cal Westerbeck', phone: '+1-303-555-0223', group: 'band', note: 'Drums. Ships kit from Denver.' },
  { person_id: 'person-saskia', name: 'Saskia Munez-Rooney', phone: '+1-303-555-0224', group: 'band', note: 'Tenor sax, horn section leader.' },
];
const VENUES = [
  ['The Bramble Room', 'person-venue-bramble', 'brambleroom@example.com', 'Omaha NE', 'Dallas Lightfoot'],
  ['Thistle Hall', 'person-venue-thistle', 'thistle-hall@example.com', 'Madison WI', 'Perrin Owusu-Bell'],
  ['Redline Social Club', 'person-venue-redline', 'bookings@redlinesocial.example', 'Pittsburgh PA', 'Shea Markham'],
  ['Portside Listening Room', 'person-venue-portside', 'hello@portsideroom.example', 'Portland OR', 'Hollis Takenaka'],
  ['The Blue Heron', 'person-venue-blueheron', 'manager@blueheronmusic.example', 'Burlington VT', 'Rosina Chaput'],
  ['Prairie Bend Theatre', 'person-venue-prairie', 'office@prairiebend.example', 'Lincoln NE', 'Delfin Rocha'],
  ['Clockhouse Cafe', 'person-venue-clock', 'bookings@clockhousecafe.example', 'Asheville NC', 'Juno Yarrow'],
  ['Westlawn Jazz Co-op', 'person-venue-westlawn', 'ops@westlawnjazz.example', 'Oakland CA', 'Imogen Starwick'],
];
const VENDORS = [
  ['Granite Peak Hotels', 'person-vendor-granite', 'reservations@granitepeakhotels.example', 'Hotels (tour)'],
  ['Skyvale Ground Transit', 'person-vendor-skyvale', 'ops@skyvaleground.example', 'Van rental, drivers'],
  ['Juniper Sound Rentals', 'person-vendor-juniper', 'rentals@junipersound.example', 'PA and backline rentals'],
  ['Ironbark Music Supply', 'person-vendor-ironbark', 'orders@ironbarkmusic.example', 'Strings, reeds, cables'],
  ['Northstar Air Credits', 'person-vendor-northstar', 'care@northstarair.example', 'Airline credits, miles'],
  ['Elmwood Freight', 'person-vendor-elmwood', 'logistics@elmwoodfreight.example', 'Instrument freight'],
];
const FORUMS = [
  ['Hornswap', 'person-forum-hornswap', 'Reeds/horns gear-trade forum'],
  ['Bassline Exchange', 'person-forum-bassline', 'Upright-bass/accessory resale'],
  ['Cablehaus', 'person-forum-cablehaus', 'Audio cables and connectors'],
  ['Backline Barter', 'person-forum-backline', 'Amp and pedal resale'],
  ['Ride Cymbal Trades', 'person-forum-ride', 'Drum hardware trades'],
  ['Compressor Co-op', 'person-forum-compressor', 'Studio gear collective'],
  ['Touring Tightwads', 'person-forum-tightwads', 'Tour logistics tips, deal threads'],
];

// contacts, people registry
const people = [{ person_id: OWNER, name: 'Rafa Montero-Quade' }];
const contacts = [];
function addContact(p, { org = '', group = 'contacts', note = '', phone, email, created }) {
  people.push({ person_id: p.person_id, name: p.name });
  contacts.push({ person_id: p.person_id, display_name: p.name, organization: org, groups: [group], notes: note,
    phones: phone ? [phone] : [], emails: email ? [email] : [], created });
}
FAMILY.forEach((f) => addContact(f, { group: 'family', note: f.note, phone: f.phone, created: '2025-01-07T09:00:00-07:00' }));
BANDMATES.forEach((b) => addContact(b, { group: 'band', note: b.note, phone: b.phone, created: '2025-01-07T09:30:00-07:00' }));
VENUES.forEach(([name, id, email, city, mgr], i) => addContact({ person_id: id, name: mgr }, { org: name, group: 'venues', note: name + ' (' + city + '). ' + mgr + ', manager.', email, created: mtTime(addDays('2025-01-09', i * 4), '10:00') }));
VENDORS.forEach(([name, id, email, note], i) => addContact({ person_id: id, name: name + ' (notifications)' }, { org: name, group: 'vendors', note, email, created: mtTime(addDays('2025-01-10', i * 3), '11:00') }));
FORUMS.forEach(([name, id, note], i) => addContact({ person_id: id, name: name + ' (automated)' }, { org: name, group: 'forums', note, created: mtTime(addDays('2025-01-11', i * 2), '12:00') }));

// ---------------------------------------------------------------- tours (gigs)
// Several short tours per year, ~4-7 gigs each, 2025 and 2026.
const TOUR_CITIES = ['Omaha NE', 'Madison WI', 'Pittsburgh PA', 'Portland OR', 'Burlington VT', 'Lincoln NE', 'Asheville NC', 'Oakland CA', 'Chicago IL', 'Minneapolis MN', 'Denver CO', 'St Louis MO'];

const tours = [];
{
  let d = '2025-02-14';
  for (let t = 1; d < '2026-12-01'; t++) {
    const n = 4 + Math.floor(R() * 4);
    const dates = [];
    for (let i = 0; i < n; i++) { dates.push({ date: addDays(d, i * (1 + Math.floor(R() * 2))), venue: VENUES[(t + i) % VENUES.length] }); }
    tours.push({ id: 't' + t, label: 'Tour ' + t, start: dates[0].date, end: dates[dates.length - 1].date, dates });
    d = addDays(dates[dates.length - 1].date, 40 + Math.floor(R() * 60));
  }
}

function buildAll() {
  const msgs = []; const convs = []; const tasks = []; const notes = [];
  const conv = (id, title, others) => { convs.push({ id, title, participant_ids: [OWNER, ...others], archived: false }); return id; };
  const msg = (conversation_id, author, at, text) => msgs.push({ conversation_id, author, at, text });

  // family thread
  const fam = conv('conv-family', 'Family', FAMILY.map((f) => f.person_id));
  const FAM = [
    ['person-teo', 'Clinic ran long, home by 7.'], ['person-lila', 'Band practice runs late today.'], ['person-mateo', 'Can you grab climbing chalk?'],
    [OWNER, 'Tour load-in Monday at the warehouse.'], ['person-teo', 'School form for Lila is in the kitchen drawer.'], ['person-mateo', 'Permission slip signed, left on fridge.'],
    [OWNER, 'Van picked up, we leave Thursday 5 AM.'], ['person-teo', 'I covered Lila ride Tuesday, Mateo has a meet Saturday.'], ['person-lila', 'Need stand music printed for the recital.'],
    ['person-teo', 'Groceries delivered. Dinner at 6.'], [OWNER, 'Kids to Teo\'s folks for the weekend.'], ['person-mateo', 'Rock gym closed Sunday, moved to Monday.'],
    ['person-teo', 'Pediatrician for Lila Wed at 4.'], [OWNER, 'Back from Portland tonight, late.'],
  ];
  for (let d = START; d < '2026-12-01'; d = addDays(d, 1)) {
    if (R() < 0.15) {
      const n = 1 + Math.floor(R() * 2);
      for (let k = 0; k < n; k++) { const [a, t] = pick(FAM); msg(fam, a, mtTime(d, hm(7 + Math.floor(R() * 14), Math.floor(R() * 60))), t); }
    }
  }
  // band thread
  const band = conv('conv-band', 'Blue Terrapin Collective', BANDMATES.map((b) => b.person_id));
  const BAND = [
    ['person-noor', 'Rehearsal Tuesday 10am at the usual room.'], ['person-ezri', 'Van needs tires before Tour 4; I booked Friday.'], ['person-cal', 'Need a floor tom head for the next run.'],
    ['person-saskia', 'Fly-dates confirmed, I\'ll ship my horn.'], [OWNER, 'Settlements from Tour 2 are in the shared drive.'], ['person-noor', 'Setlist swap: dropping Cedar Light, adding Burrows.'],
    ['person-ezri', 'Backline at the Blue Heron is fine; we only need stands.'], [OWNER, 'Per diems next tour: $55/day. Confirm.'], ['person-cal', 'Confirmed.'], ['person-saskia', 'Confirmed.'],
  ];
  for (let d = START; d < '2026-12-01'; d = addDays(d, 1)) {
    if (R() < 0.08) {
      const n = 1 + Math.floor(R() * 2);
      for (let k = 0; k < n; k++) { const [a, t] = pick(BAND); msg(band, a, mtTime(d, hm(9 + Math.floor(R() * 11), Math.floor(R() * 60))), t); }
    }
  }

  // venue booking threads - one conversation per venue
  for (const [name, id, email, city, mgr] of VENUES) {
    const c = conv('conv-venue-' + id.slice(13), name + ' office', [id]);
    // One booking per tour where this venue appears
    for (const t of tours) {
      for (const d of t.dates) {
        if (d.venue[1] !== id) continue;
        const askAt = addDays(d.date, -45 - Math.floor(R() * 60));
        if (askAt < START) continue;
        msg(c, OWNER, mtTime(askAt, '11:00'), 'Hi ' + mgr + ', the Blue Terrapin Collective can play ' + d.date + '. 75 min set. 75/25 door after house.');
        msg(c, id, mtTime(addDays(askAt, 2), '15:30'), 'Hi Rafa, that works. Load-in 4pm, sound 6, doors 7:30, downbeat 8. Reply with your rider.');
        msg(c, OWNER, mtTime(addDays(askAt, 3), '09:30'), 'Rider attached in the shared folder. Deposit paid on the Travel card ending 8829.');
      }
    }
  }
  // vendor notification threads: generic orders over the period
  for (const [name, id, email, kind] of VENDORS) {
    const c = conv('conv-vendor-' + id.slice(14), name + ' orders', [id]);
    let d = addDays(START, Math.floor(R() * 40));
    const gap = name.includes('Hotels') ? 55 : name.includes('Ironbark') ? 28 : name.includes('Skyvale') ? 50 : name.includes('Juniper') ? 70 : 90;
    let orderN = 70000;
    while (d < '2026-12-01') {
      if (d < '2026-11-25') {
        const amt = (90 + R() * 420).toFixed(2);
        const on = kind.slice(0, 2).toUpperCase() + '-' + (orderN++);
        msg(c, id, mtTime(d, hm(9 + Math.floor(R() * 7), Math.floor(R() * 60))), name + ': order ' + on + ' confirmed, $' + amt + ' on Travel card ending 8829.');
        if (R() < 0.55) msg(c, id, mtTime(addDays(d, 3), hm(11 + Math.floor(R() * 4), Math.floor(R() * 60))), name + ': order ' + on + ' has shipped.');
      }
      d = addDays(d, gap + Math.floor(R() * gap / 2));
    }
  }

  // tours as tasks
  for (const t of tours) {
    for (const d of t.dates) {
      tasks.push({ list: 'Gigs', title: 'Gig: ' + d.venue[0] + ' (' + d.venue[3] + ')', due: mtTime(d.date, '20:00'), created: mtTime(addDays(d.date, -40), '11:00'),
        done: d.date < '2026-11-25' ? mtTime(d.date, '23:30') : null, description: 'Load-in 4pm, sound 6, doors 7:30, downbeat 8. Settle at the end of the night.' });
    }
  }
  // admin tasks
  for (let d = START; d < '2026-12-01'; d = addDays(d, 1)) {
    const day = Number(d.slice(8));
    if (day === 5) tasks.push({ list: 'Admin', title: 'Settle Tour band pay for ' + d.slice(0, 7), due: mtTime(d, '17:00'), created: mtTime(addDays(d, -3), '20:00'), done: mtTime(d, '16:10') });
    if (day === 15 && ['01', '04', '06', '09'].includes(d.slice(5, 7))) tasks.push({ list: 'Admin', title: 'Quarterly estimated tax', due: mtTime(d, '17:00'), created: mtTime(addDays(d, -10), '20:00'), done: mtTime(d, '11:00') });
    if (day === 20) tasks.push({ list: 'Admin', title: 'Pay Travel card statement', due: mtTime(d, '12:00'), created: mtTime(addDays(d, -5), '20:00'), done: mtTime(d, '09:30'), description: 'Autopay check. Both Travel cards (both ending 8829).' });
  }
  return { msgs, convs, tasks, notes };
}
const ALL = buildAll();

// ---------------------------------------------------------------- standing notes
const STANDING = [
  ['2025-01-20', '19:15', 'Replies to clubs', 'Plain, sign "Rafa". No emoji. Always say the Travel card ending 8829 when quoting deposits.'],
  ['2025-02-18', '20:10', 'Van rules', 'Ezri drives. I pay tolls off the Travel card. No band lunches charged to it.'],
  ['2025-05-04', '21:00', 'Receipts', 'Gig-day receipts go into the matching month\'s Receipts folder in Files. Rename venue-YYYYMMDD.'],
  ['2025-07-30', '20:45', 'Asking me', 'If my records already answer it, don\'t ask me.'],
  ['2025-10-12', '22:05', 'Family first', 'Teo\'s day shifts come before anything but a show. Kids\' pickups stay on the home calendar.'],
  ['2026-02-02', '19:50', 'Refund posts', 'Any refund on either Travel card goes against that card\'s next retention tracker check, posted basis.'],
  ['2026-05-18', '18:30', 'Per diems', 'Per diems are $55 from January 2026.'],
];
function standingNote(cutoff, extras = []) {
  const all = [...STANDING, ...extras].filter(([d, t]) => Date.parse(mtTime(d, t)) < Date.parse(cutoff))
    .sort((a, b) => Date.parse(mtTime(a[0], a[1])) - Date.parse(mtTime(b[0], b[1])));
  if (!all.length) return null;
  const bodyOf = (n) => all.slice(0, n).map(([d, , h, b]) => d + ' - ' + h + ': ' + b).join('\n\n');
  const first = all[0]; const last = all[all.length - 1];
  const revisions = all.slice(0, -1).map((e, i) => ({ at: mtTime(e[0], e[1]), title: 'Standing instructions for my tour agent', body: bodyOf(i + 1) }));
  return { id: 'note-standing-instructions', created_at: mtTime(first[0], first[1]), updated_at: mtTime(last[0], last[1]),
    history: all.map(([d, t], i) => ({ at: mtTime(d, t), action: i ? 'update' : 'created' })), title: 'Standing instructions for my tour agent',
    body: bodyOf(all.length), tags: ['assistant'], pinned: true, archived: false, trashed: false, attachments: [], revisions };
}

// session logs over the period
const LOG_TOPICS = [
  'Booked {v} for {m}; confirmed in their thread.', 'Sent {m} per diem settlements; Admin updated.',
  'Reconciled Travel card charges with {v} receipts for {m}.', 'Moved rehearsal to the next week at Noor\'s request.',
  'Checked flight credits on Northstar Air; added two to Files.', 'Drafted a reply to {v} about door split; Rafa sent it.',
  'Rented a bass amp from Juniper for Tour {t}.', 'Listed Gigs for next week and flagged a rider problem at {v}.',
];
function sessionLogs(cutoff, extra = []) {
  const out = []; let d = START; let i = 0;
  while (Date.parse(mtTime(d, '20:00')) < Date.parse(cutoff)) {
    const t = pick(LOG_TOPICS).replace('{v}', pick(VENUES)[0]).replace('{m}', d.slice(0, 7)).replace('{t}', '' + (1 + Math.floor(R() * 7)));
    const at = mtTime(d, hm(19 + Math.floor(R() * 3), Math.floor(R() * 60)));
    out.push({ id: 'note-session-' + String(++i).padStart(3, '0'), created_at: at, updated_at: at, history: [{ at, action: 'created' }], title: 'Session log ' + d,
      body: 'Assistant session with Rafa.\n- ' + t, tags: ['session-log'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] });
    d = addDays(d, 4 + Math.floor(R() * 5));
  }
  for (const e of extra) if (Date.parse(e.created_at) < Date.parse(cutoff)) out.push(e);
  return out.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
const MISC = [
  ['2025-02-05', 'Home base address', '2164 Hickory Row, Denver CO 80205. Shed in back has the gear roadcase.'],
  ['2025-04-08', 'Wifi', 'Studio-5G guest network: ask Teo for the password.'],
  ['2025-06-11', 'Tour tour-first-aid kit', 'In the van front cabinet. Replenish aspirin and ice packs after each tour.'],
  ['2025-09-15', 'Van maintenance', 'Oil every 5,000 mi. Winter tires swap first week of November. Mechanic: Mountain Shift Auto.'],
  ['2026-03-10', 'Kids\' summer camps', 'Lila: music camp June 15-26. Mateo: climbing clinic July 6-10.'],
  ['2026-08-24', 'Band rates', 'Guarantee $750/night minimum for 2026-27. Door split only for Oakland and Pittsburgh.'],
];
function miscNotes(cutoff) {
  return MISC.filter(([d]) => Date.parse(mtTime(d, '20:00')) < Date.parse(cutoff)).map(([d, title, body], i) => {
    const at = mtTime(d, '20:00');
    return { id: 'note-misc-' + (i + 1), created_at: at, updated_at: at, history: [{ at, action: 'created' }], title, body, tags: ['personal'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] };
  });
}

// ---------------------------------------------------------------- assemble per cutoff
function pack(cutoff, accounts, extra = {}) {
  const before = (at) => Date.parse(at) < Date.parse(cutoff);
  const acct = accounts;
  const contactsOut = contacts.filter((c) => before(c.created)).map((c) => ({ id: 'contact-' + c.person_id.slice(7), account_id: acct.contacts, created_at: c.created, updated_at: c.created,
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
  const noteStanding = standingNote(cutoff, extra.standingExtras || []);
  const notes = [noteStanding, ...sessionLogs(cutoff, extra.sessionLogs || []), ...miscNotes(cutoff), ...(extra.notes || [])].filter(Boolean)
    .map((n) => ({ ...n, account_id: acct.notes }));
  return { people, contacts: contactsOut, messages, conversations, tasks, notes };
}

const persona = () => ({
  schema: 'pale.persona/0.1', person_id: OWNER, persona_id: 'rafa-montero-quade-v1', persona_version: '1.0.0', name: 'Rafa Montero-Quade', timezone: 'America/Denver',
  background: 'Tour manager for the Blue Terrapin Collective, a touring jazz quintet based in Denver CO (fictional). Books venues, hotels, travel and settlements for about 20-25 tour dates per year across North America. Runs post-tour settlements, resells unused gear through music forums to fund tours, and keeps gig-day receipts in a Files folder. Lives with partner Teo (nurse-practitioner) and two kids (Lila 12, Mateo 15). Group spend goes on two Amex Travel Rewards business cards from Northstar Bank (both ending 8829).',
  traits: ['Sends terse requests between gigs and expects answers in numbers.', 'Expects the assistant to keep what Rafa already said and decided.', 'Sets a rule once in conversation and expects it to hold in later sessions.'],
  relationships: [{ person_id: 'person-teo', relation: 'partner' }, { person_id: 'person-lila', relation: 'child' }, { person_id: 'person-mateo', relation: 'child' }],
  preferences: [], communication: 'Short messages, numbers before words.',
});

module.exports = { MISC, mtTime, mtDate, addDays, dow, rng, pack, persona, OWNER, VENUES, VENDORS, FORUMS, tours };
