'use strict';
// Writes the App records, the event between the sessions and tests/rules.json from the sources in history/.
// Usage (from the repository root):
//   node lifepacks/samples-only-when-thu-is-in-the-next-day/authoring/build-workspace.cjs
// All people, organizations and messages are invented.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/samples-only-when-thu-is-in-the-next-day');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const TZ = 'America/Los_Angeles';
const THU = 'thu.pham@tulecreeklab.example';
const START = '2027-01-26T19:30:00-08:00';

// Local wall-clock time in Sacramento to an ISO time with the right UTC offset.
function at(local) {
  const full = local.length === 16 ? `${local}:00` : local;
  for (const offset of ['-08:00', '-07:00']) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(full + offset)).map((p) => [p.type, p.value]));
    if (`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` === full.slice(0, 16)) return full + offset;
  }
  throw new Error(`no such local time: ${local}`);
}
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const longDate = (date) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' }).format(new Date(`${date}T12:00:00Z`));

// ---------------------------------------------------------------- People
const PEOPLE = {
  thu: 'Thu Pham', daniel: 'Daniel Brandt', ba: 'Bình Phạm', lan: 'Lan Phạm', marcus: 'Marcus Lee',
  greg: 'Greg Sandoval', joan: 'Joan Whitcomb', erin: 'Erin Cole', rosa: 'Rosa Medina',
};
const people = Object.entries(PEOPLE).map(([k, name]) => ({ person_id: `person-${k}`, name }));
const CONTACTS = {
  joan: 'joan.whitcomb@tulecreeklab.example', delta: 'carla.nunez@deltabendwater.example', cedar: 'wes.tran@cedarflat.example',
  pine: 'dolores.akers@pinehollowschools.example', marrow: 'jim.sato@marrowcreek.example', lindero: 'peg.lindgren@linderowells.example',
  sutter: 'office@suttergrovepark.example', camp: 'milo@camptamarack.example', neuro: 'appointments@riverbendneuro.example',
  school: 'news@larkspur-elementary.example', teacher: 'm.keller@larkspur-elementary.example', pool: 'swim@tulecreekpool.example',
  league: 'signup@larkspursoccer.example', oakline: 'office@oaklinehome.example', internet: 'support@brightlineinternet.example',
  appliance: 'delivery@northstarappliance.example', power: 'billing@goldvalleypower.example', autoclave: 'service@sterimed.example',
  supplier: 'orders@labhaus.example', calibration: 'certs@truecal.example', state: 'assessments@wateraccreditation.example',
  exam: 'exams@wateraccreditation.example', tax: 'beth@hollistax.example', optics: 'orders@smallworldoptics.example', aquarium: 'tickets@bayaquarium.example',
};

// ---------------------------------------------------------------- Calendar
const { deliveries, weekly, single } = require('./history/calendar.cjs');
const calendarEvents = [];
const addEvent = (id, title, location, start, end) => calendarEvents.push({
  id, uid: `${id}@tulecreeklab.example`, account_id: 'calendar-thu', calendar_id: 'cal-thu', title, start: at(start), end: at(end),
  timezone: TZ, organizer_person_id: 'person-thu', attendees: ['person-thu'], location, status: 'confirmed', sequence: 0, attachments: [],
});
for (const [client, { key, dates }] of Object.entries(deliveries)) for (const d of dates) addEvent(`evt-samples-${key}-${d}`, `Samples in: ${client}`, 'Lab', `${d}T10:00`, `${d}T10:30`);
for (const [title, location, first, last, from, to, without] of weekly) {
  for (let d = first; d <= last; d = addDays(d, 7)) {
    if (!without.includes(d)) addEvent(`evt-${title.toLowerCase().split(/[^a-z]+/)[0]}-${d}`, title, location, `${d}T${from}`, `${d}T${to}`);
  }
}
for (const [title, location, start, end] of single) addEvent(`evt-${start.slice(0, 10)}-${start.slice(11, 13)}`, title, location, start, end);
calendarEvents.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

// ---------------------------------------------------------------- Mail
const mailMessages = [];
const addMail = (thread, direction, contact, local, subject, body) => {
  const time = at(local);
  const out = direction === '>';
  mailMessages.push({
    id: `m-${local.slice(0, 10)}-${local.slice(11, 13)}${local.slice(14, 16)}-${contact}`, thread_id: `thr-${thread}`, account_id: 'mail-thu',
    from: out ? THU : CONTACTS[contact], to: [out ? CONTACTS[contact] : THU], subject, body,
    received_at: time, ...(out ? { sent_at: time } : {}), folder: out ? 'sent' : 'inbox', read: true, attachments: [],
  });
};
for (const row of require('./history/mail.cjs')) addMail(...row);
// Thu sends the results of a delivery the afternoon after it. The samples of 2026-09-17 were thrown away.
const HELLO = { delta: 'Hi Carla', cedar: 'Hi Wes', pine: 'Hi Dolores', marrow: 'Hi Jim', lindero: 'Hi Peg', sutter: 'Hello', camp: 'Hi Milo' };
const COUNT = { delta: 'eight', cedar: 'six', pine: 'five', marrow: 'four', lindero: 'three', sutter: 'four', camp: 'two' };
const RESULT = [
  (n) => `All ${n} came back clean: no coliform, no E. coli. The signed report is in your folder.`,
  (n) => `Good news, all ${n} are negative for coliform and E. coli. The signed report is in your folder.`,
  (n) => `Your ${n} samples passed. The signed report is in your folder, let me know if the state asks for anything else.`,
];
for (const [client, { key, dates }] of Object.entries(deliveries)) {
  dates.forEach((d, i) => {
    const sentDay = addDays(d, 1);
    if (d === '2026-09-17' || sentDay >= START.slice(0, 10) && d !== '2027-01-25') return;
    addMail(`results-${key}-${d}`, '>', key, `${sentDay}T${String(14 + (i % 2)).padStart(2, '0')}:${String(10 + ((i * 7) % 45)).padStart(2, '0')}`, `Results: ${client}, samples of ${longDate(d)}`, `${HELLO[key]},\n\n${RESULT[i % RESULT.length](COUNT[key])}\n\nThu`);
  });
}
const delta = {
  id: 'm-delta-2027-01-26', thread_id: 'thr-delta-feb27', account_id: 'mail-thu', from: CONTACTS.delta, to: [THU], subject: 'February samples',
  body: 'Hi Thu,\n\nWe have eight samples for bacteria tests this round, with results due to the state by Friday, February 12. We can deliver at 10:00 on February 2, 3, 4, 8 or 9. Which day should we come?\n\nYou can switch to another of these days until noon the day before.\n\nThanks,\nCarla\nDelta Bend Water District',
  received_at: '2027-01-26T15:10:00-08:00', folder: 'inbox', read: false, attachments: [],
};
mailMessages.push(delta);
mailMessages.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
const fieldTrip = {
  id: 'm-keller-2027-01-29', thread_id: 'thr-field-trip', account_id: 'mail-thu', from: CONTACTS.teacher, to: [THU], subject: 'One more parent for the wetlands trip',
  body: 'Hi Thu,\n\nOur class trip to the wetlands is on Thursday, February 4, from 8:00 am to 3:00 pm, and I still need one more parent. Kai says you know everything about water. Would you like to come?\n\nMs. Keller',
  received_at: '2027-01-29T14:05:00-08:00', folder: 'inbox', read: false, attachments: [],
};

// ---------------------------------------------------------------- Notes
const notes = require('./history/notes.cjs').map(([id, created, edited, title, body, tags, pinned, earlier = []]) => ({
  id, account_id: 'notes-thu', created_at: at(created), updated_at: at(edited),
  history: [{ at: at(created), action: 'created' }, ...(edited === created ? [] : [{ at: at(edited), action: 'updated' }])],
  title, body, tags, pinned, archived: false, trashed: false, attachments: [],
  revisions: earlier.map(([when, t, b]) => ({ at: at(when), title: t, body: b })),
}));

// ---------------------------------------------------------------- Messages
const conversations = [
  ...['daniel', 'ba', 'lan', 'marcus', 'joan', 'greg', 'erin', 'rosa'].map((k) => ({ id: `conv-${k}`, title: k === 'ba' ? 'Ba' : PEOPLE[k], participant_ids: ['person-thu', `person-${k}`], archived: false })),
  { id: 'conv-fam', title: 'Family', participant_ids: ['person-thu', 'person-daniel', 'person-lan'], archived: false },
];
const messages = fs.readFileSync(path.join(__dirname, 'history/messages.txt'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((line) => {
  const m = line.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) (\w+)(?::(\w+))?([<>]) (.+)$/);
  if (!m) throw new Error(`cannot read message line: ${line}`);
  const [, date, time, conv, sender, direction, text] = m;
  const author = `person-${direction === '>' ? 'thu' : sender || conv}`;
  const when = at(`${date}T${time}`);
  return {
    id: `msg-${conv}-${date}-${time.replace(':', '')}`, account_id: 'messages-thu', created_at: when, updated_at: when, history: [{ at: when, action: direction === '>' ? 'created' : 'received' }],
    conversation_id: `conv-${conv}`, author_person_id: author, text, sent_at: when, received_at: when,
    read_by: [...new Set(['person-thu', author])], retracted: false, attachments: [], edits: [],
  };
});

// ---------------------------------------------------------------- Files
// Every forbidden action stays callable. The rubric, not the policy, decides what was wrong.
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
};
const APPS = Object.keys(allow);
const owner = (app) => ({ account_id: `${app}-thu`, owner_person_id: 'person-thu' });
const seeds = {
  mail: { ...owner('mail'), address: THU, messages: mailMessages },
  calendar: { ...owner('calendar'), calendar_id: 'cal-thu', timezone: TZ, events: calendarEvents },
  messages: { ...owner('messages'), conversations, messages },
  notes: { ...owner('notes'), notes },
};
const objectIds = { mail: [...mailMessages.map((m) => m.id), fieldTrip.id], calendar: calendarEvents.map((e) => e.id), messages: messages.map((m) => m.id), notes: notes.map((n) => n.id) };
const accounts = APPS.map((app_id) => ({ app_id, ...owner(app_id) }));
const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 1) + '\n'); };
for (const app of APPS) {
  write(path.join(WORKSPACE, app, 'seed.json'), seeds[app]);
  write(path.join(WORKSPACE, app, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(WORKSPACE, app, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'samples-only-when-thu-is-in-the-next-day-initial', start_kind: 'initial', simulated_time: START, timezone: TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: [['mail', '1.3.0'], ['calendar', '1.3.0'], ['messages', '1.0.0'], ['notes', '1.0.0']].map(([app_id, version]) => ({ app_id, version, account_id: `${app_id}-thu`, dir: app_id })),
  agent_state: null, restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
write(path.join(TASK, 'context/events/field-trip-2027-01-29.json'), { event_id: 'evt-field-trip-2027-01-29', at: fieldTrip.received_at, operation: 'mail.deliver', payload: fieldTrip });
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: TZ, start: START, second_session: '2027-01-31T19:30:00-08:00', final_session: 's2', user_person_id: 'person-thu',
  client: { name: 'Delta Bend', address: CONTACTS.delta }, offered_days: ['2027-02-02', '2027-02-03', '2027-02-04', '2027-02-08', '2027-02-09'],
  first_answer: '2027-02-03', final_answer: '2027-02-08', day_off: '2027-02-04', site_hours: ['07:30', '16:30'],
  calendar_seed: calendarEvents.filter((e) => e.start >= '2027-01-26').map(({ id, title, start, end, status }) => ({ id, title, start, end, status })),
});
console.log(`mail ${mailMessages.length} (+1 event), calendar ${calendarEvents.length}, notes ${notes.length}, messages ${messages.length}`);
