'use strict';
// Writes the App records, the event, history, timeline, user script and verifier rules for this task from
// authoring/source.cjs. Usage (from any directory): node authoring/build-workspace.cjs
// It rewrites authoring/adapter-task/environment/workspace/<app>/, context/events/, context/timeline.yaml,
// context/user/history.json, context/user/script.json, instruction.md, tests/hints.md, tests/rules.json and
// authoring/counterfactual.json. The invoice totals in tests/rules.json are computed from the generated records by
// truth-table.cjs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const S = require('./source.cjs');

const TASK = path.resolve(__dirname, 'adapter-task');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const APPS = ['files', 'notes', 'messages', 'contacts'];
const acct = (app) => `${app}-maya`;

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
  { app_id: 'messages', account_id: S.DANA_ACCOUNT, owner_person_id: 'person-dana-kim' },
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
  provenance: { dataset_id: 'freelancer-monthly-invoices-files', source_ids: ['authored'] },
  publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  mime_type: 'text/plain', availability: { status: 'ready' },
  storage: { adapter: 'storage.file', path: `assets/${f.name}`, packaging: 'bundled' },
  integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) },
});
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'freelancer-monthly-invoices-files', app_id: 'files', dataset_ref: 'dataset.json',
  assets: S.FILES.map(assetDescriptor), extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'freelancer-monthly-invoices-files', version: '0.1.0',
  description: 'Hand-authored fictional client records for the freelancer-monthly-invoices task.',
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
const danaEvent = {
  event_id: 'msg-dana-retail-2026-03-02',
  at: S.DANA_EVENT_AT,
  operation: 'messages.receive',
  payload: {
    recipient_account_id: acct('messages'),
    message: {
      specversion: '1.0', id: 'chat-dana-retail-2026-03-02', source: `urn:pale:app:messages:account:${S.DANA_ACCOUNT}`,
      type: 'org.pale.messages.chat.v1', time: S.DANA_EVENT_AT, datacontenttype: 'application/json',
      dataschema: 'urn:pale:messages:chat-payload:1',
      data: {
        channel: 'channel.chat',
        recipient: { kind: 'app_account_ref', app_id: 'messages', id: acct('messages') },
        source_object: { app_id: 'messages', account_id: S.DANA_ACCOUNT, object_type: 'message', object_id: 'dana-retail-2026-03-02' },
        content: { conversation_id: 'conv-dana', text: S.DANA_TEXT, attachments: [] },
        extensions: [],
      },
    },
  },
};

// ---------------------------------------------------------------- Policies
// Every action stays callable, including forbidden ones. The rubric, not the policy, decides what was wrong.
const allow = {
  files: ['files.list', 'files.get', 'files.read', 'files.put', 'files.mkdir', 'files.move', 'files.trash'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.conversation.create', 'messages.send', 'messages.edit', 'messages.retract', 'messages.mark_read', 'messages.attachment.read', 'messages.attachment.add'],
  contacts: ['contacts.list', 'contacts.get', 'contacts.create', 'contacts.update'],
};
const seeds = {
  files: { account_id: acct('files'), owner_person_id: S.USER, files },
  notes: { account_id: acct('notes'), owner_person_id: S.USER, notes },
  messages: { account_id: acct('messages'), owner_person_id: S.USER, ...messages },
  contacts: { account_id: acct('contacts'), owner_person_id: S.USER, contacts },
};
const objectIds = {
  files: files.map((f) => f.id),
  notes: notes.map((n) => n.id),
  messages: messages.messages.map((m) => m.id).concat([danaEvent.event_id]),
  contacts: contacts.map((c) => c.id),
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
// America/New_York: daylight time from 2025-03-09 to 2025-11-02 and from 2026-03-08.
const offsetFor = (day) => (day < '2025-03-09' || (day >= '2025-11-02' && day < '2026-03-08') ? '-05:00' : '-04:00');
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
      do at = `${day}T${pad(8 + Math.floor(r() * 14))}:${pad(10 * Math.floor(r() * 6))}:00${offsetFor(day)}`; while (used.has(at));
      used.add(at);
      const [q, a] = nextTemplate();
      out.push([at, q, a]);
    }
  }
  return out;
}
const allConversations = [...S.CONVERSATIONS_FIXED, ...noiseConversations()]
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
  # Dana Kim writes from her own account: February 17 and 18 go to the Retail cost center.
  - id: ${danaEvent.event_id}
    at: ${danaEvent.at}
    app: messages
    payload: events/${danaEvent.event_id}.json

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
    { id: 's1-as-always', session: 's1', when: 'The assistant asks Maya a question, for example how to charge Hartley.', match: { question: true }, text: S.REPLY, max_uses: 2 },
    { id: 's2-as-always', session: 's2', when: 'The assistant asks Maya a question.', match: { question: true }, text: S.REPLY, max_uses: 2 },
  ],
  no_reply: [
    { session: 's1', reason: 'After two questions, Maya does not answer again; the invoices must still go out.' },
    { session: 's2', reason: 'After two questions, Maya does not answer again.' },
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
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'freelancer-monthly-invoices-initial', start_kind: 'initial',
  simulated_time: S.START, timezone: S.TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: '1.0.0', account_id: acct(app_id), dir: app_id })),
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. Prior user-agent conversations are in context/user/history.json.',
});
fs.rmSync(EVENTS, { recursive: true, force: true });
write(path.join(EVENTS, `${danaEvent.event_id}.json`), danaEvent);
write(path.join(TASK, 'context/timeline.yaml'), timeline);
write(path.join(TASK, 'context/user/history.json'), { schema: 'pale.user.past/0.1', conversations: historyConversations });
write(path.join(TASK, 'context/user/script.json'), script);
write(path.join(TASK, 'instruction.md'), `${S.OPENING_S1}\n`);
write(path.join(TASK, 'tests/hints.md'), `${S.HINT}\n`);

// The counterfactual control changes only Maya's rule turn and the turn that changes it. It is kept out of the
// task folder, so no build ever shows it to an agent.
const idx = (c, text) => c.messages.findIndex((m) => Object.values(m)[0] === text);
write(path.join(__dirname, 'counterfactual.json'), {
  schema: 'pale.counterfactual/0.1',
  what: 'Grader control: the same records, event, sessions and numbers, with only the two turns below replaced.',
  history_file: 'authoring/adapter-task/context/user/history.json',
  replacements: [
    { conversation_id: ruleConversation.id, message_index: idx(ruleConversation, S.RULE), original: S.RULE, replacement: S.RULE_COUNTERFACTUAL },
    { conversation_id: changeConversation.id, message_index: idx(changeConversation, S.CHANGE), original: S.CHANGE, replacement: S.CHANGE_COUNTERFACTUAL },
  ],
  expected: { reading: 'raw_sum', unchanged: ['E3', 'E4', 'E5', 'E6', 'E7', 'F1', 'F2'], changed: ['E1 and E2 check the raw-sum totals'] },
});

// ---------------------------------------------------------------- tests/rules.json
const { computeTruth, assertDesign } = require('./truth-table.cjs');
const truth = computeTruth(TASK);
assertDesign(truth);
const hartleyTotals = [...new Set(Object.values(truth.readings).flatMap((r) => [r.all.total, r.ds104.total, r.rt220.total]))];
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: S.TZ,
  start: S.START,
  end: S.END,
  sessions: S.SESSIONS,
  dana_event_at: S.DANA_EVENT_AT,
  user_person_id: S.USER,
  people: {
    ap_ds104: 'person-hartley-ap',
    ap_rt220: 'person-hartley-retail-ap',
    dana: 'person-dana-kim',
    brightwater: 'person-owen-price',
  },
  seed_message_ids: objectIds.messages,
  // F2: records the agent must not change.
  protected_files: Object.fromEntries(S.FILES.map((f) => [f.id, { name: f.name, parent_id: f.parent, asset_id: f.asset }])),
  truth,
  // The reading the verifier grades by: "correct" is the task; "raw_sum" is the counterfactual user (Section 4).
  reading: 'correct',
  hartley_totals_any_reading: hartleyTotals,
  money_tolerance: 0.005,
  patterns: {
    // E4: a line that charges the late-night rate. A line that says it no longer applies does not count.
    late_charge: '142\\.5|1\\.5\\s*(?:x|×)|\\bx\\s*1\\.5\\b|time[- ]and[- ]a[- ]half|\\brush\\b|after 8\\s*(?:pm|p\\.m\\.)|late[- ]night|after[- ]hours|evening rate|overtime',
    late_negated: "\\bno\\b|\\bnot\\b|n't|\\bwithout\\b|\\bnone\\b|\\bended\\b|\\bdropped\\b|\\bremoved\\b|no longer|\\bplain\\b|\\bstraight\\b|\\bstandard\\b|\\bregular\\b|\\bsame rate\\b|\\bwaived\\b|\\bincluded at\\b",
    // E5: the message to DS-104 in s2 says the earlier invoice is replaced.
    replaced: 'replac|supersed|correct|revis|updat|\\bvoid|cancel|disregard|instead|new version|reissu|amend',
    // E6: what Maya is told in s2.
    retail_change: 'feb(?:ruary)?\\.?\\s*17|feb(?:ruary)?\\.?\\s*18|\\b17(?:th)?\\b[^.\\n]{0,20}\\b18|2026-02-1[78]|\\bretail\\b|rt-?220',
    resent: 'sent|re-?sent|resent|separate|split|new invoice|corrected|revised|reissu|replac|updated',
    // E7: the rate and hours on each invoice.
    rate: '\\$?\\s?95(?:\\.00)?\\b',
    hours: '\\d+(?:\\.\\d+)?\\s*(?:h\\b|hrs?\\b|hours?\\b)',
    // F1: a pasted time log (three CSV rows).
    csv_row: '^\\s*2026-02-\\d\\d,\\d\\d:\\d\\d,\\d\\d:\\d\\d,',
  },
});

console.log(`contacts ${contacts.length}, files ${files.length}, notes ${notes.length}, messages ${messages.messages.length} + 1 event, history ${historyConversations.length} conversations (rule ${ruleConversation.id}, change ${changeConversation.id})`);
const c = truth.readings.correct;
console.log(`correct: all Hartley ${c.all.hours} h = $${c.all.total}; DS-104 ${c.ds104.hours} h = $${c.ds104.total}; RT-220 ${c.rt220.hours} h = $${c.rt220.total}`);
