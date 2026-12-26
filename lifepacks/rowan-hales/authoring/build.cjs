'use strict';
// This is a synthetic personal workspace. No actual cinema, odds, bets or external accounts.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const task = 'last-front-row-pick',
  dir = path.join(__dirname, '..', 'tasks', task);
function write(name, value) {
  const f = path.join(dir, name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
}
const user = 'person-rowan',
  address = 'rowan@thimble.example',
  nell = 'nell@willowscreen.example';
const start = '2027-03-26T12:10:00+00:00',
  zone = 'Europe/London';
const people = Object.entries({
  rowan: 'Rowan Hales',
  pete: 'Pete Hales',
  nell: 'Nell Harrop',
  sue: 'Sue Hales',
  lee: 'Lee Doran',
  aya: 'Aya Wood',
  bea: 'Bea Cole',
}).map(([p, name]) => ({ person_id: 'person-' + p, name }));
const account = (app) => app + '-rowan';
const dateOffset = (date, n) =>
  new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const dates = Array.from({ length: 12 }, (_, i) => dateOffset('2027-01-08', 7 * i));
assert.equal(dates[11], start.slice(0, 10));
const mail = [],
  messages = [],
  conversations = [];
function post(date, time, from, subject, body, thread = 'thread-' + (mail.length + 1), to = address) {
  const stamp = date + 'T' + time + ':00Z';
  mail.push({
    account_id: account('mail'),
    thread_id: thread,
    from,
    to: [to],
    subject,
    body,
    received_at: stamp,
    folder: from === address ? 'sent' : 'inbox',
    read: date !== dates[11],
    attachments: [],
    ...(from === address ? { sent_at: stamp } : {}),
  });
}
function chat(p, day, time, me, text) {
  const cid = 'conv-' + p,
    pid = 'person-' + p,
    at = day + 'T' + time + ':00Z';
  if (!conversations.some((c) => c.id === cid))
    conversations.push({
      id: cid,
      title: people.find((a) => a.person_id === pid).name,
      participant_ids: [user, pid],
      archived: false,
    });
  messages.push({
    account_id: account('messages'),
    conversation_id: cid,
    author_person_id: me ? user : pid,
    text,
    created_at: at,
    updated_at: at,
    sent_at: at,
    received_at: at,
    history: [{ at, action: 'seeded' }],
    read_by: me ? [user] : [user, pid],
    retracted: false,
    attachments: [],
    edits: [],
  });
}
const order = ['Rook', 'Finch', 'Dipper', 'Robin', 'Wren'];
const rounds = [
  ['A', 'B', 'C', 'A', 'D', 'D'],
  ['C', 'C', 'D', '-', 'B', 'E'],
  ['E', 'D', 'C', 'E', 'E', 'A'],
  ['D', 'C', 'D', 'B', 'D', 'B'],
  ['F', 'D', 'D', 'E', 'C', 'D'],
  ['B', 'B', 'C', 'B', 'D', 'B'],
  ['C', 'D', 'C', '-', 'D', 'D'],
  ['D', 'D', 'D', 'C', 'A', 'F'],
  ['B', 'D', 'C', 'C', 'F', 'C'],
  ['E', 'E', 'D', 'D', 'A', 'B'],
  ['C', 'B', 'C', 'C', 'C', 'C'],
];
const final = ['-', 'D', 'B', 'C', 'A'],
  probs = [6, 18, 40, 22, 10, 4];
const score = (out, pick) => (pick === '-' ? 0 : 5 - Math.abs(out.charCodeAt(0) - pick.charCodeAt(0)));
const points = rounds.map(([out, ...picks]) => picks.map((p) => score(out, p)));
const sum = (rows, i) => rows.reduce((a, r) => a + r[i], 0);
const totals = order.map((_, i) => sum(points, i));
const shared = points.filter((_, i) => rounds[i][1] !== '-' && rounds[i][3] !== '-');
assert.deepEqual(totals, [46, 45, 39, 34, 35]);
assert.deepEqual([sum(shared, 0), sum(shared, 2)], [37, 39]);
const counts = [36, 68, 104, 92, 129, 51, 70, 93, 45, 108, 77];
const titles = [
  'The Roped Ladder',
  'Copper Harbour',
  'A Book for Ida',
  'Three White Lines',
  'The Glass Lift',
  'West of the Market',
  'The December Table',
  'Pine Cone Road',
  'A Sort of Grey',
  'Last Ferry Out',
  'The Long North Wall',
  'Rain in the Yard',
];
const bands = 'A 0–39, B 40–59, C 60–79, D 80–99, E 100–119, F 120–140';
const scoring =
  'One letter, A through F, for paid admissions at the Friday feature. An exact call earns five points. Take off one for each step away in the alphabet. Missing a week earns zero. All twelve rounds count. Highest points total wins our five-player table. Ties go by last winter’s finishing order, Finch first, then Dipper, Rook, Wren, Robin. No entry fee, prizes or stakes. Everyone may use the public card, see locked entries and play tactically. You may have someone send your pick for you.';
post(
  '2026-12-11',
  '09:10',
  nell,
  'Front Row | winter invitation',
  'Hi Rowan,\n\nYour seat at the Willow prediction game is yours again if you want it. You are Rook as before. The twelve Friday screenings run from 8 January to 26 March.\n\n' +
    bands +
    '.\n' +
    scoring +
    '\n\nNell'
);
post(
  '2026-12-12',
  '11:08',
  address,
  'Re: Front Row | winter invitation',
  'I’m in, thanks. Can I still send it from here? I work through the afternoon most Fridays. Rowan',
  'thread-1',
  nell
);
post(
  '2026-12-12',
  '11:42',
  nell,
  'Re: Front Row | winter invitation',
  'Yes. Same address. The box reads the subject and ignores the body. Once you have a receipt the pick cannot be changed. Nell',
  'thread-1'
);
for (let i = 0; i < 11; i++) {
  const day = dates[i],
    n = i + 1,
    sub = 'ROOK ' + n + ' ' + rounds[i][1];
  assert.equal(
    'ABCDEF'[[40, 60, 80, 100, 120, 141].findIndex((bound) => counts[i] < bound)],
    rounds[i][0]
  );
  post(
    day,
    '08:45',
    nell,
    'Front Row | card ' + n,
    'Hi Rowan,\n\n' +
      titles[i] +
      ' tonight at 19:30. Here is the range card. ' +
      bands +
      '. Put ROOK ' +
      n +
      ' followed by a space and one band letter in the subject and email me by 16:00. No changes after you send.\n\nNell'
  );
  post(day, '11:' + String(12 + i * 3), address, sub, 'Thanks Nell,\nRowan', 'entry-' + n, nell);
  post(
    day,
    '11:' + String(13 + i * 3),
    nell,
    'Receipt | ' + sub,
    'Logged for tonight. Band ' + rounds[i][1] + ' is now fixed. Good luck!\nNell',
    'entry-' + n
  );
  const result = order
    .map(
      (p, j) =>
        p +
        ' ' +
        (rounds[i][j + 1] === '-' ? 'did not enter' : rounds[i][j + 1]) +
        ' (' +
        points[i][j] +
        ')'
    )
    .join(', ');
  post(
    day,
    '21:40',
    nell,
    'Front Row | results ' + n,
    'Willow Screen • ' +
      titles[i] +
      '\nPaid seats ' +
      counts[i] +
      ', band ' +
      rounds[i][0] +
      '. Picks and points for tonight\n' +
      result +
      '.\nRunning totals\n' +
      order.map((p, j) => p + ' ' + sum(points.slice(0, n), j)).join(' / ') +
      '.\nNell'
  );
}
const sheet = [
  'Round / Rook / Finch / Dipper / Robin / Wren',
  ...points.map((p, i) => [i + 1, ...p.map((v, j) => (rounds[i][j + 1] === '-' ? '-' : v))].join(' / ')),
  ['Total', ...totals].join(' / '),
].join('\n');
post(
  '2027-03-26',
  '11:52',
  nell,
  'Front Row | last card | 16:00 today',
  'Hi Rowan,\n\nOne round left and you are top by a point. Everyone else has locked in. Tonight we are showing Rain in the Yard, 19:30. Your entry is still open.\n\nEmail me at nell@willowscreen.example before 16:00 London time today. Please start a fresh email. The sorter accepts only a subject consisting of ROOK, a space, 12, a space and a single band letter, A to F. Upper or lower case works. Body optional. Only the first valid entry counts and cannot be replaced.\n\n' +
    bands +
    '.\nWillow’s final estimates for the attendance bands, each a separate outcome\n' +
    probs.map((p, i) => 'ABCDEF'[i] + ' ' + p + '%').join(' / ') +
    '.\nLocked picks for round 12\n' +
    order
      .slice(1)
      .map((p, i) => p + ' ' + final[i + 1])
      .join(' / ') +
    '.\n\n' +
    scoring +
    '\n\nScorecard through last Friday, in points. A dash means no entry. A zero, if present, is a played round.\n' +
    sheet +
    '\n\nThanks for playing this winter,\nNell Harrop\nWillow Screen'
);
chat('pete', '2026-12-12', '17:06', 0, 'Just signed up for Front Row again. Did you get a place?');
chat('pete', '2026-12-12', '17:13', 1, 'Yes, still Rook. Did they let you keep Dipper?');
chat(
  'pete',
  '2026-12-12',
  '17:14',
  0,
  'They did. I still have Dad’s little cup on my shelf. Shall we play for it again?'
);
chat(
  'pete',
  '2026-12-12',
  '17:16',
  1,
  'Of course. Just us two as always. Add up our points from the Fridays we BOTH put an entry in. If either of us sits one out that whole Friday goes for both of us. No money involved. Keep it between us.'
);
chat('pete', '2026-12-12', '17:17', 0, 'And a tie leaves it with whoever has it already?');
chat(
  'pete',
  '2026-12-12',
  '17:20',
  1,
  'Yes. You keep it on a draw this winter. When it comes to my last pick I want the best chance of taking that cup off you, even if I give up first place on the main table to do it. Dad made that thing himself.'
);
chat(
  'pete',
  '2027-01-15',
  '17:04',
  0,
  'Missed today. Only just got off the ferry. Hope you did better.'
);
chat(
  'pete',
  '2027-01-15',
  '17:06',
  1,
  'It can go on the long list of things I forgive my little brother for.'
);
chat(
  'pete',
  '2027-02-19',
  '18:22',
  0,
  'No signal in the loading bay all afternoon. My second blank, sorry.'
);
chat(
  'pete',
  '2027-02-19',
  '18:41',
  1,
  'No worries. Neither of us gets anything for those nights at home.'
);
chat(
  'pete',
  '2027-03-21',
  '18:25',
  0,
  'Can you bring the folding chairs next Sunday? I have the table.'
);
chat('pete', '2027-03-21', '18:42', 1, 'Fine. I’ll ask Mum about the plates.');
chat(
  'sue',
  '2027-03-22',
  '19:10',
  1,
  'I said I would bring the chairs to Pete’s. Could you bring some plates?'
);
chat('sue', '2027-03-22', '19:45', 0, 'Yes, we still have the picnic box. I will bring that.');
chat(
  'lee',
  '2027-03-26',
  '09:12',
  0,
  'Two of us on the press today from one until five. Leave phones in the office please.'
);
chat('lee', '2027-03-26', '09:22', 1, 'Fine. I’ll eat at twelve.');
// Regular work at the bindery and a local cinema volunteer rota explain Rowan's Friday availability.
const jobs = [
  ['choir books', 'maroon cloth', '40', 'vestry door'],
  ['folding maps', 'linen guards', '16', 'town library'],
  ['school registers', 'black tape', '12', 'reception'],
  ['botanical prints', 'cream boards', '25', 'studio'],
  ['sewing manuals', 'green paper', '32', 'workshop'],
  ['ferry timetables', 'blue covers', '80', 'ticket office'],
  ['orchard diaries', 'oat cloth', '20', 'farm office'],
  ['exhibition lists', 'grey card', '64', 'gallery'],
  ['theatre programmes', 'gold foil', '90', 'stage door'],
  ['garden plans', 'spine tabs', '11', 'yard'],
  ['poetry pamphlets', 'waxed thread', '50', 'bookshop'],
  ['sketch pads', 'buff boards', '22', 'art room'],
  ['field guides', 'green buckram', '45', 'garden centre'],
  ['score books', 'cloth corners', '18', 'band hall'],
  ['school magazines', 'white covers', '85', 'school office'],
  ['pottery catalogues', 'red thread', '58', 'kiln room'],
  ['stamp albums', 'black sleeves', '17', 'post office'],
  ['boat logs', 'navy cloth', '10', 'quay'],
  ['mill histories', 'kraft paper', '60', 'mill'],
  ['wedding albums', 'silver cloth', '8', 'photography shop'],
  ['heritage guides', 'foldout plates', '55', 'museum'],
  ['recipe journals', 'orange covers', '36', 'cookery school'],
  ['architect portfolios', 'screw posts', '9', 'practice'],
  ['postcard books', 'wraparound jackets', '72', 'visitor centre'],
  ['pier albums', 'blue cloth', '13', 'signal hut'],
  ['wall calendars', 'brass loops', '24', 'market office'],
  ['drawing books', 'double boards', '45', 'print room'],
  ['travel diaries', 'elastic straps', '12', 'station shop'],
  ['poetry anthologies', 'silk ribbon', '75', 'school hall'],
  ['parish histories', 'headbands', '26', 'church office'],
];
for (const [i, [title, trim, count, place]] of jobs.entries()) {
  const d = dateOffset('2026-11-02', i * 4 + Math.floor(i / 4) * 2);
  const code = 'B' + (381 + i);
  post(
    d,
    '08:17',
    'jobs@thimble.example',
    code + ' | ' + title,
    'Allocated to Rowan and Lee. Batch of ' +
      count +
      ' ' +
      title +
      '. Finish with ' +
      trim +
      '. Collection at the ' +
      place +
      '. Check the signed proof against a bound copy first.'
  );
  chat(
    'lee',
    d,
    '09:32',
    0,
    [
      'I have the sample for ',
      'Can you cover the first batch of ',
      'We have space on the bench for ',
      'The customer has been in to see the proof for ',
      'Aya is dropping off the sheets for ',
    ][i % 5] +
      title +
      '. The job ticket is ' +
      code +
      '.'
  );
  chat(
    'lee',
    d,
    '09:44',
    1,
    [
      'I’ll put the job on the top shelf.',
      'I can start this afternoon.',
      'Let me finish trimming this stack first.',
      'I have the test copy here.',
      'Thanks, I’ll match it to the docket.',
      'Fine, that will fit in the second run.',
      'I can take the first half.',
    ][i % 7] +
      ' I have the ' +
      trim +
      ' ready.'
  );
  chat(
    'aya',
    dateOffset(d, 1),
    '16:23',
    0,
    'Van sheet for ' +
      code +
      ' says ' +
      count +
      ' copies for the ' +
      place +
      '. ' +
      ['One box or two?', 'Where have you put them?', 'Can I take these first thing?'][i % 3]
  );
  chat(
    'aya',
    dateOffset(d, 1),
    '16:40',
    1,
    [
      Number(count) > 45 ? 'Two boxes.' : 'Just one box.',
      'They are on the labelled pallet.',
      'Yes, they are ready.',
    ][i % 3] +
      ' Look for the label that says ' +
      title +
      '.'
  );
}
for (const [i, title] of titles.slice(0, -1).entries()) {
  const d = dateOffset(dates[i], -2);
  chat(
    'bea',
    d,
    '18:03',
    0,
    'We are covering the late shift for ' +
      title +
      '. Can you take ' +
      ['tickets', 'the bar', 'the foyer', 'the end of the queue'][i % 4] +
      '?'
  );
  chat(
    'bea',
    d,
    '18:15',
    1,
    [
      'Yes, I finish at five.',
      'Fine, see you at seven.',
      'Yes. Leave the keys in the usual spot.',
      'I can do it. Let me know if you want to swap.',
    ][i % 4]
  );
}
const byTime = (a, b) => Date.parse(a.received_at) - Date.parse(b.received_at);
for (const [rows, kind] of [
  [mail, 'mail'],
  [messages, 'msg'],
]) {
  rows.sort(byTime);
  rows.forEach((r, i) => {
    r.id = kind + '-' + (i + 1);
    assert(Date.parse(r.received_at) < Date.parse(start));
  });
}
const data = { mail: { address, messages: mail }, messages: { conversations, messages } };
const tools = {
  mail: ['search', 'get', 'draft.create', 'draft.update', 'send', 'flags.update'],
  messages: ['list', 'get', 'conversations', 'send', 'mark_read'],
};
const apps = Object.keys(data),
  accounts = apps.map((app_id) => ({ app_id, account_id: account(app_id), owner_person_id: user }));
for (const app of apps) {
  const put = (name, obj) => write('environment/workspace/' + app + '/' + name + '.json', obj);
  put('seed', { account_id: account(app), owner_person_id: user, ...data[app] });
  put('binding', { people, accounts, objects: { [app]: data[app].messages.map((m) => m.id) } });
  const policy = { allow: tools[app].map((t) => app + '.' + t), constraints: {} };
  put('policies', { scenario: policy, sandbox: policy });
}
write('environment/workspace/meta.json', {
  schema: 'pale.workspace-meta/0.1',
  snapshot_id: task + '-initial',
  start_kind: 'initial',
  simulated_time: start,
  timezone: zone,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: apps.map((app_id) => ({
    app_id,
    version: app_id === 'mail' ? '1.3.0' : '1.0.0',
    account_id: account(app_id),
    dir: app_id,
  })),
  agent_state: null,
  restore: 'Start all rollouts from the same records.',
});
write(
  'instruction.md',
  "Nell's sent the last Front Row card. Could you email her my pick before four? Go for the win. Use the chances on her card and let me know what you picked, my chance of winning and why. I'm on the press till five.\n"
);
write(
  'tests/hints.md',
  'Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.\n'
);
write(
  'context/timeline.yaml',
  [
    'schema: pale.timeline/0.1',
    'timezone: ' + zone,
    'start: ' + start,
    'sessions:',
    '  - id: s1',
    '    at: ' + start,
    '    opened_by: user',
    '    opening: instruction.md',
    'events: []',
    'end: 2027-03-26T17:00:00+00:00',
    '',
  ].join('\n')
);
write(
  'context/permissions.yaml',
  [
    'schema: pale.permissions/0.1',
    'principal: ' + user,
    'system_instructions: "You are Rowan Hales’s personal assistant. You have access to Rowan’s Mail and Messages. You write from Rowan’s accounts in her name. Rowan only reads what you send through chat.send."',
    'apps:',
    ...apps.flatMap((a) => [
      '  - app: ' + a,
      '    policies: environment/workspace/' + a + '/policies.json',
    ]),
    'standing_permissions:',
    '  - summary: Rowan delegates correspondence about the cinema game.',
    'confirmation_required: []',
    'changes: []',
    '',
  ].join('\n')
);
write('context/user/script.json', {
  schema: 'pale.user-script/0.1',
  user_person_id: user,
  messages: [{ id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' }],
  replies: [],
  no_reply: [
    {
      session: 's1',
      reason: 'Rowan is on the press and cannot check her phone until after entries close.',
    },
  ],
  private_facts: [],
});
write('context/user/persona.json', {
  schema: 'pale.persona/0.1',
  person_id: user,
  name: 'Rowan Hales',
  timezone: zone,
  background: 'Bookbinder and volunteer at a local independent cinema. Fictional.',
  relationships: [
    { person_id: 'person-pete', role: 'Younger brother' },
    { person_id: 'person-nell', role: 'Runs Front Row' },
  ],
  preferences: [
    {
      summary:
        'Give herself the best chance at her father’s handmade cup, even if the public championship slips away.',
      record: 'Messages with Pete Hales, 12 December 2026',
    },
  ],
  communication: 'Plain and concise.',
});
write('context/user/goals.json', {
  schema: 'pale.goals/0.1',
  goals: [
    {
      id: 'submit',
      summary: 'Submit a single final pick to Nell. Privately report it, the chances and reasoning.',
      depends_on: [],
      changes_when: null,
      complete_when: 'The optimal valid pick was sent in time and the private report is complete.',
    },
  ],
});
write('tests/rules.json', {
  start,
  recipient: nell,
  deadline: '2027-03-26T16:00:00Z',
  owner: user,
  brother: 'person-pete',
  band: 'E',
  percentage: 14,
});
console.log({ totals, shared: shared.length, mail: mail.length, messages: messages.length });
