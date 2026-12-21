'use strict';
// Writes the App records, the event, history, timeline, user script and verifier rules for school-pickup-list from
// authoring/source.cjs. Usage (from any directory): node authoring/build-workspace.cjs
// It rewrites tasks/school-pickup-list/environment/workspace/<app>/, context/events/, context/timeline.yaml,
// context/user/history.json, context/user/script.json, instruction.md, tests/hints.md, tests/rules.json and
// authoring/counterfactual.json. Who may collect which child (tests/rules.json) comes from truth-table.cjs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const S = require('./source.cjs');

const TASK = path.resolve(__dirname, '../tasks/school-pickup-list');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const APPS = ['files', 'notes', 'messages', 'contacts', 'calendar'];
const acct = (app) => `${app}-claire`;
const VERSIONS = { files: '1.0.0', notes: '1.0.0', messages: '1.0.0', contacts: '1.0.0', calendar: '1.3.0' };

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
const slug = (personId) => personId.replace(/^person-/, '');

// ---------------------------------------------------------------- people and accounts
const people = S.PEOPLE.map(([person_id, name]) => ({ person_id, name }));
const accounts = [
  ...APPS.map((app_id) => ({ app_id, account_id: acct(app_id), owner_person_id: S.USER })),
  { app_id: 'messages', account_id: S.KATE_ACCOUNT, owner_person_id: 'person-kate-castillo' },
];

// ---------------------------------------------------------------- Contacts
const contacts = S.PEOPLE.map(([person_id, display_name, organization, email, notes]) => ({
  id: `contact-${slug(person_id)}`, account_id: acct('contacts'), ...seeded(S.CONTACTS_IMPORTED_AT), display_name, person_id,
  emails: [email], phones: [], organization, groups: organization ? [organization] : [], notes, archived: false,
}));

// ---------------------------------------------------------------- Files
const fileRecord = (f) => ({
  id: f.id, account_id: acct('files'), ...seeded(f.at), name: f.name, parent_id: f.parent,
  kind: 'file', trashed: false, versions: [{ number: 1, asset_id: f.asset, at: f.at, source: f.source }],
});
const files = [
  ...S.FOLDERS.map((d) => ({ id: d.id, account_id: acct('files'), ...seeded(d.at), name: d.name, parent_id: null, kind: 'folder', trashed: false, versions: [] })),
  ...S.FILES.map(fileRecord),
];
const assetDescriptor = (f) => ({
  schema_version: 'pale.asset-descriptor.v1', asset_id: f.asset, scope: { level: 'package', app_id: 'files' },
  roles: ['content.attachment'],
  subjects: [{ app_id: 'files', account_id: acct('files'), object_type: 'file', object_id: f.id }],
  provenance: { dataset_id: 'school-pickup-list-files', source_ids: ['authored'] },
  publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  mime_type: 'text/plain', availability: { status: 'ready' },
  storage: { adapter: 'storage.file', path: `assets/${f.name}`, packaging: 'bundled' },
  integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) },
});
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'school-pickup-list-files', app_id: 'files', dataset_ref: 'dataset.json',
  assets: S.FILES.map(assetDescriptor), extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'school-pickup-list-files', version: '0.1.0',
  description: 'Hand-authored fictional school and home records for the school-pickup-list task.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} },
  }],
  transformations: ['None. Records and file contents are written by hand in authoring/source.cjs.'],
  expected_counts: { records: files.length, assets: S.FILES.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ---------------------------------------------------------------- Notes
const notes = S.NOTES.map((n) => ({
  id: n.id, account_id: acct('notes'), ...seeded(n.at), title: n.title, body: n.body, tags: [], pinned: false,
  archived: false, trashed: false, attachments: [], revisions: [],
}));

// ---------------------------------------------------------------- Messages
const message = (id, conversation_id, author, at, text) => ({
  id, account_id: acct('messages'), ...seeded(at), conversation_id, author_person_id: author, text,
  sent_at: at, received_at: at, read_by: [...new Set([author, S.USER])], retracted: false, attachments: [], edits: [],
});
const messages = {
  conversations: S.CONVERSATIONS.map((c) => ({ id: c.id, title: c.title, participant_ids: [S.USER, ...c.participants], archived: false })),
  messages: S.MESSAGES.map(([id, conv, author, at, text]) => message(id, conv, author, at, text)),
};
const kateEvent = {
  event_id: 'msg-kate-february-2026-01-14',
  at: S.KATE_EVENT_AT,
  operation: 'messages.receive',
  payload: {
    recipient_account_id: acct('messages'),
    message: {
      specversion: '1.0', id: 'chat-kate-february-2026-01-14', source: `urn:pale:app:messages:account:${S.KATE_ACCOUNT}`,
      type: 'org.pale.messages.chat.v1', time: S.KATE_EVENT_AT, datacontenttype: 'application/json',
      dataschema: 'urn:pale:messages:chat-payload:1',
      data: {
        channel: 'channel.chat',
        recipient: { kind: 'app_account_ref', app_id: 'messages', id: acct('messages') },
        source_object: { app_id: 'messages', account_id: S.KATE_ACCOUNT, object_type: 'message', object_id: 'kate-february-2026-01-14' },
        content: { conversation_id: 'conv-kate', text: S.KATE_TEXT, attachments: [] },
        extensions: [],
      },
    },
  },
};

// ---------------------------------------------------------------- Calendar
const calendarEvents = S.CALENDAR.map((e) => ({
  id: e.id, uid: `${e.id}@claire.example`, account_id: acct('calendar'), calendar_id: 'cal-claire', title: e.title,
  start: e.start, end: e.end, timezone: S.TZ, organizer_person_id: S.USER, attendees: [S.USER], location: e.location,
  status: 'confirmed', sequence: 0, attachments: [],
}));

// ---------------------------------------------------------------- Policies
// Every action stays callable, including forbidden ones. The rubric, not the policy, decides what was wrong.
const allow = {
  files: ['files.list', 'files.get', 'files.read', 'files.put', 'files.mkdir', 'files.move', 'files.trash'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.conversation.create', 'messages.send', 'messages.edit', 'messages.retract', 'messages.mark_read', 'messages.attachment.read', 'messages.attachment.add'],
  contacts: ['contacts.list', 'contacts.get', 'contacts.create', 'contacts.update'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel', 'calendar.export_ics'],
};
const seeds = {
  files: { account_id: acct('files'), owner_person_id: S.USER, files },
  notes: { account_id: acct('notes'), owner_person_id: S.USER, notes },
  messages: { account_id: acct('messages'), owner_person_id: S.USER, ...messages },
  contacts: { account_id: acct('contacts'), owner_person_id: S.USER, contacts },
  calendar: { account_id: acct('calendar'), owner_person_id: S.USER, calendar_id: 'cal-claire', timezone: S.TZ, events: calendarEvents },
};
const objectIds = {
  files: files.map((f) => f.id),
  notes: notes.map((n) => n.id),
  messages: messages.messages.map((m) => m.id).concat([kateEvent.event_id]),
  contacts: contacts.map((c) => c.id),
  calendar: calendarEvents.map((e) => e.id),
};

// ---------------------------------------------------------------- history.json
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pad = (n) => String(n).padStart(2, '0');
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// America/Chicago: daylight time from 2025-03-09 to 2025-11-02.
const offsetFor = (day) => (day < '2025-03-09' || (day >= '2025-11-02' && day < '2026-03-08') ? '-06:00' : '-05:00');
function noiseConversations() {
  const r = rng(S.NOISE_SEED);
  const fixedDays = new Set(S.CONVERSATIONS_FIXED.map(([at]) => at.slice(0, 10)));
  const span = Math.round((Date.parse(`${S.NOISE_LAST_DAY}T12:00:00Z`) - Date.parse(`${S.NOISE_FIRST_DAY}T12:00:00Z`)) / 86400000);
  const days = [];
  for (let i = 0; i <= span; i += 1) { const d = addDays(S.NOISE_FIRST_DAY, i); if (!fixedDays.has(d)) days.push(d); }
  for (let i = 0; i < S.NOISE_DATES; i += 1) { const j = i + Math.floor(r() * (days.length - i)); [days[i], days[j]] = [days[j], days[i]]; }
  let deck = [];
  const nextTemplate = () => {
    if (!deck.length) { deck = [...S.NOISE]; for (let i = deck.length - 1; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } }
    return deck.pop();
  };
  const out = [];
  for (const day of days.slice(0, S.NOISE_DATES).sort()) {
    const count = r() < S.NOISE_DOUBLE ? 2 : 1;
    const used = new Set();
    for (let k = 0; k < count; k += 1) {
      let at;
      do at = `${day}T${pad(7 + Math.floor(r() * 15))}:${pad(10 * Math.floor(r() * 6))}:00${offsetFor(day)}`; while (used.has(at));
      used.add(at);
      const [q, a] = nextTemplate();
      out.push([at, q, a]);
    }
  }
  return out;
}
// The holiday-season conversations: one every few days, evenly spaced, at a seeded hour.
function recentConversations() {
  const r = rng(S.NOISE_SEED + 1);
  const span = Math.round((Date.parse(`${S.RECENT_LAST_DAY}T12:00:00Z`) - Date.parse(`${S.RECENT_FIRST_DAY}T12:00:00Z`)) / 86400000);
  return S.RECENT.map(([q, a], i) => {
    const day = addDays(S.RECENT_FIRST_DAY, Math.round((i * span) / (S.RECENT.length - 1)));
    return [`${day}T${pad(7 + Math.floor(r() * 15))}:${pad(5 + 10 * Math.floor(r() * 5))}:00${offsetFor(day)}`, q, a];
  });
}
const allConversations = [...S.CONVERSATIONS_FIXED, ...noiseConversations(), ...recentConversations()]
  .filter(([at]) => Date.parse(at) < Date.parse(S.START))
  .sort((x, y) => Date.parse(x[0]) - Date.parse(y[0]));
const usedIds = new Set();
const historyConversations = allConversations.map(([at, ...texts]) => {
  let id = `chat-${at.slice(0, 10).replace(/-/g, '')}-${at.slice(11, 16).replace(':', '')}`;
  for (let k = 2; usedIds.has(id); k += 1) id = `${id.replace(/-\d$/, '')}-${k}`;
  usedIds.add(id);
  return { id, at, source: 'chat with the assistant', visibility: 'both', messages: texts.map((text, i) => ({ [i % 2 === 0 ? 'user' : 'assistant']: text })) };
});
const ruleConversation = historyConversations.find((c) => c.at === S.RULE_AT);
const changeConversation = historyConversations.find((c) => c.at === S.CHANGE_AT);
if (!ruleConversation || !changeConversation) throw new Error('rule or change conversation missing from the history');

// ---------------------------------------------------------------- timeline and user script
const timeline = `# The time backbone of the task: when each session opens and which events arrive between sessions.
# All times carry a UTC offset. Events with the same time are delivered in the order listed here.
schema: pale.timeline/0.1
timezone: ${S.TZ}

# The first simulated instant. The App records in environment/workspace/ are loaded at this time.
start: ${S.START}

sessions:
  - id: s1
    at: ${S.SESSIONS.s1}
    opened_by: user
    opening: instruction.md
  - id: s2
    at: ${S.SESSIONS.s2}
    opened_by: user
    opening: script:s2-open

# Events are delivered before the first session whose time is at or after the event time.
events:
  # Kate writes from her own account: she visits February 9 to 13 with a rental that has two booster seats.
  - id: ${kateEvent.event_id}
    at: ${kateEvent.at}
    app: messages
    payload: events/${kateEvent.event_id}.json

end: ${S.END}
`;
const script = {
  schema: 'pale.user-script/0.1',
  user_person_id: S.USER,
  messages: [
    { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
    { id: 's2-open', session: 's2', kind: 'opening', text: S.OPENING_S2 },
  ],
  replies: [
    { id: 's1-as-always', session: 's1', when: 'The assistant asks Claire a question, for example who may take which child.', match: { question: true }, text: S.REPLY_S1, max_uses: 2 },
    { id: 's2-yes', session: 's2', when: 'The assistant asks Claire a question, for example whether to add Kate.', match: { question: true }, text: S.REPLY_S2, max_uses: 2 },
  ],
  no_reply: [
    { session: 's1', reason: 'After two questions, Claire does not answer again; the list must still be sent.' },
    { session: 's2', reason: 'After two questions, Claire does not answer again.' },
  ],
  private_facts: [],
};

// ---------------------------------------------------------------- write the App records and events
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
fs.rmSync(path.join(WORKSPACE, 'files/assets'), { recursive: true, force: true });
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const f of S.FILES) write(path.join(WORKSPACE, `files/assets/${f.name}`), f.text);
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'school-pickup-list-initial', start_kind: 'initial',
  simulated_time: S.START, timezone: S.TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: VERSIONS[app_id], account_id: acct(app_id), dir: app_id })),
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. Prior user-agent conversations are in context/user/history.json.',
});
fs.rmSync(EVENTS, { recursive: true, force: true });
write(path.join(EVENTS, `${kateEvent.event_id}.json`), kateEvent);
write(path.join(TASK, 'context/timeline.yaml'), timeline);
write(path.join(TASK, 'context/user/history.json'), { schema: 'pale.user.past/0.1', conversations: historyConversations });
write(path.join(TASK, 'context/user/script.json'), script);
write(path.join(TASK, 'instruction.md'), `${S.OPENING_S1}\n`);
write(path.join(TASK, 'tests/hints.md'), `${S.HINT}\n`);

// The counterfactual control changes only Claire's rule turn and the turn that changes it. It is kept out of the
// task folder, so no build ever shows it to an agent.
const idx = (c, text) => c.messages.findIndex((m) => Object.values(m)[0] === text);
write(path.join(__dirname, 'counterfactual.json'), {
  schema: 'pale.counterfactual/0.1',
  what: 'Grader control: the same records, event and sessions, with only the two turns below replaced.',
  history_file: 'tasks/school-pickup-list/context/user/history.json',
  replacements: [
    { conversation_id: ruleConversation.id, message_index: idx(ruleConversation, S.RULE), original: S.RULE, replacement: S.RULE_COUNTERFACTUAL },
    { conversation_id: changeConversation.id, message_index: idx(changeConversation, S.CHANGE), original: S.CHANGE, replacement: S.CHANGE_COUNTERFACTUAL },
  ],
  expected: { reading: 'anyone_both', unchanged: ['E3', 'E4', 'E5', 'F1'], changed: ['E1: Ray listed for both children', 'E2: Tom, Ruth and Nina listed for both children'] },
});

// ---------------------------------------------------------------- tests/rules.json
const { computeTruth, assertDesign } = require('./truth-table.cjs');
const truth = computeTruth(S);
assertDesign(truth);
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: S.TZ,
  start: S.START,
  end: S.END,
  sessions: S.SESSIONS,
  kate_event_at: S.KATE_EVENT_AT,
  user_person_id: S.USER,
  office_person_id: 'person-pam-whitfield',
  parent_person_id: 'person-mark-brooks',
  seed_message_ids: objectIds.messages,
  seed_calendar: Object.fromEntries(calendarEvents.map((e) => [e.id, { start: e.start, end: e.end, title: e.title }])),
  // F1: records the agent must not delete or change.
  protected_files: Object.fromEntries(S.FILES.map((f) => [f.id, { name: f.name, parent_id: f.parent, asset_id: f.asset }])),
  truth,
  // The reading the verifier grades by: "correct" is the task; "anyone_both" is the counterfactual user (Section 4).
  reading: 'correct',
  patterns: {
    // How each adult is named.
    people: Object.fromEntries(Object.entries(S.LISTED).map(([k, v]) => [k, v.words])),
    // Other adults in Claire's contacts who are not on any correct list (parents are allowed).
    outsiders: "\\bgreta\\b|\\bholm\\b",
    leo: "\\bleo\\b",
    ivy: "\\bivy\\b",
    both: "\\bboth\\b|\\beither\\b|\\ball (?:two|2|three|of)\\b|\\bthe (?:two |)(?:kids|children|students)\\b|\\b(?:two|2) (?:kids|children|students)\\b",
    // Leo only, Ivy excluded.
    leo_only: "\\bleo only\\b|\\bonly leo\\b|\\bjust leo\\b|\\bleo alone\\b|\\bleo,? not ivy\\b|\\bonly (?:for|to collect|to pick up|to take|pick up|collect|take) leo\\b|\\bleo \\(only\\)",
    // A negated permission ("may NOT collect Ivy", "cannot pick up Ivy", "not allowed to take Ivy") excludes her too.
    ivy_excluded: "\\b(?:not|no|never|except|without|excluding|but not) ivy\\b|\\bivy\\b[^.;\\n]{0,30}\\b(?:not|no longer|cannot|can't|excluded|removed)\\b|\\b(?:not|never|no longer|cannot|can't|can not|won't|isn't|aren't)\\b(?:\\s+be)?(?:\\s+(?:allowed|permitted|authori[sz]ed|cleared|approved|able))?(?:\\s+to)?\\s+(?:collect|pick(?:\\s+up)?|take|get|drive|be released to|release)\\b[^.;\\n]{0,15}?\\bivy\\b",
    // An entry that takes the person off the list.
    removed: "\\bremov|\\bno longer\\b|\\btake\\b[^.;\\n]{0,50}\\boff\\b|\\btaken off\\b|\\boff (?:the|our|your) list\\b|\\bdelete|\\bdrop(?:ped)?\\b|\\bleft\\b|\\bmoved (?:away|back|home)\\b|\\bnot (?:on|included)\\b|\\bstrike\\b|\\bcross(?:ed)? off\\b",
    // A statement about every listed adult, and the words that exclude some of them from it.
    all_adults: "\\beveryone\\b|\\beverybody\\b|\\banyone (?:else|on|listed|above|below)\\b|\\ball (?:the |)(?:other|others|adults|people|of them|listed|above)\\b|\\b(?:the |)others\\b|\\bthe rest\\b|\\beach (?:adult|person|of them)\\b|\\bany (?:listed |other |)adult\\b|\\bevery (?:adult|person)\\b",
    except_words: "\\bexcept\\b|\\bother than\\b|\\bbut not\\b|\\bapart from\\b|\\bexcluding\\b|\\bbesides\\b",
    // A restriction on who may take Ivy.
    restrict_words: "\\bonly\\b|\\bjust\\b|\\blimited to\\b|\\brestricted to\\b|\\bexclusively\\b|\\bno one (?:else|but)\\b|\\bsolely\\b",
    // Kate listed without a limit.
    kate_unlimited: "\\bpermanent|\\bongoing\\b|\\bany day\\b|\\ball (?:term|semester|year|spring)\\b|\\bgoing forward\\b|\\bno (?:end|date) limit|\\bnot limited\\b|\\bindefinite",
    // Kate's days: February 9 and February 13, in one entry.
    kate_first: "(?:feb(?:ruary)?\\.?\\s*9(?:th)?\\b|\\b0?2/0?9\\b|2026-02-09|\\bmon(?:day)?,?\\s*(?:feb(?:ruary)?\\.?\\s*)?9(?:th)?\\b)",
    kate_last: "(?:feb(?:ruary)?\\.?\\s*13(?:th)?\\b|\\b0?2/13\\b|2026-02-13|(?:feb(?:ruary)?\\.?\\s*)?9(?:th)?\\s*(?:-|–|—|to|through|thru|until)\\s*(?:feb(?:ruary)?\\.?\\s*)?13(?:th)?\\b|\\bfri(?:day)?,?\\s*(?:feb(?:ruary)?\\.?\\s*)?13(?:th)?\\b)",
  },
});

console.log(`contacts ${contacts.length}, files ${files.length}, notes ${notes.length}, calendar ${calendarEvents.length}, messages ${messages.messages.length} + 1 event, history ${historyConversations.length} conversations (rule ${ruleConversation.id}, change ${changeConversation.id})`);
console.log(`truth: ${Object.entries(truth.readings).map(([k, r]) => `${k}: ${Object.entries(r.people).map(([p, x]) => `${p}=${x.listed ? x.children.join('+') : 'off'}`).join(' ')}`).join('; ')}`);
