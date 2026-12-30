'use strict';
// Writes the App records of the task from authoring/<task-id>.source.json, which generate-history.cjs makes.
// Usage (from the repository root): node lifepacks/<package>/authoring/build-workspace.cjs
// It rewrites tasks/<task-id>/environment/workspace/<app>/ and tasks/<task-id>/context/events/.
// All people, places, organisations and numbers are invented.
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '..');
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 1) + '\n');
};
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// Every tool an ordinary assistant would have stays callable. The rubric decides what was wrong, not the policy.
const ALLOW = {
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
};

function build(source) {
  const task = path.join(PACKAGE, 'tasks', source.task_id);
  const workspace = path.join(task, 'environment/workspace');
  const events = path.join(task, 'context/events');
  const user = source.user;
  const account = (app) => `${app}-${user.key}`;

  const records = {
    notes: (n) => ({ id: n.id, account_id: account('notes'), ...seeded(n.at), title: n.title, body: n.body, tags: [], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] }),
    messages: (m) => ({
      id: m.id, account_id: account('messages'), ...seeded(m.at), conversation_id: m.conversation, author_person_id: m.author, text: m.text,
      sent_at: m.at, received_at: m.at, read_by: [...new Set(m.unread ? [m.author] : [user.person_id, m.author])], retracted: false, attachments: [], edits: [],
    }),
    calendar: (e) => ({
      id: e.id, uid: `${e.id}@${user.email.split('@')[1]}`, account_id: account('calendar'), calendar_id: `cal-${user.key}`, title: e.title, start: e.start, end: e.end,
      timezone: source.timezone, organizer_person_id: user.person_id, attendees: [user.person_id], location: e.location || '', status: 'confirmed', sequence: 0, attachments: [],
    }),
    contacts: (c) => ({ id: c.id, account_id: account('contacts'), ...seeded(c.at), display_name: c.name, person_id: c.person_id, emails: c.email ? [c.email] : [], phones: [], organization: c.organization || '', groups: [], notes: c.notes || '', archived: false }),
  };
  const people = [{ person_id: user.person_id, name: user.name }, ...source.contacts.map((c) => ({ person_id: c.person_id, name: c.name }))];
  const accounts = source.apps.map((app_id) => ({ app_id, account_id: account(app_id), owner_person_id: user.person_id }));
  const later = (app) => source.events.filter((e) => e.app === app).map((e) => e.record.id);
  const extra = {
    calendar: { calendar_id: `cal-${user.key}`, timezone: source.timezone },
    messages: { conversations: source.conversations.map((c) => ({ id: c.id, title: c.title, participant_ids: [user.person_id, c.person_id], archived: false })) },
  };
  const listName = { calendar: 'events' };

  for (const app of source.apps) {
    const dir = path.join(workspace, app);
    const list = source[app].map(records[app]);
    write(path.join(dir, 'seed.json'), { account_id: account(app), owner_person_id: user.person_id, ...extra[app], [listName[app] || app]: list });
    write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: [...list.map((r) => r.id), ...later(app)] } });
    write(path.join(dir, 'policies.json'), { scenario: { allow: ALLOW[app], constraints: {} }, sandbox: { allow: ALLOW[app], constraints: {} } });
  }
  fs.rmSync(events, { recursive: true, force: true });
  const operation = { messages: 'messages.upsert' };
  for (const e of source.events) {
    write(path.join(events, `${e.id}.json`), { event_id: e.id, at: e.record.at, operation: operation[e.app], payload: records[e.app](e.record) });
  }
  const dates = new Set();
  for (const [app, field] of [['notes', 'at'], ['messages', 'at'], ['calendar', 'start']]) {
    for (const r of source[app] || []) if (Date.parse(r[field]) < Date.parse(source.start)) dates.add(r[field].slice(0, 10));
  }
  console.log(`${source.task_id}: ${source.apps.map((a) => `${a} ${source[a].length}`).join(', ')}, events ${source.events.length}, history on ${dates.size} dates`);
}

for (const file of fs.readdirSync(__dirname).filter((f) => f.endsWith('.source.json')).sort()) {
  build(JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf8')));
}
