'use strict';
const fs = require('node:fs');
const path = require('node:path');
const stories = require('./demo-stories.cjs');
const fieldNotes = require('./demo-field-notes.cjs');
const dispatches = [
  'Two labels on my desk both say 1:15. The offsets tell me which release left first. #testing',
  null, null,
  'Just checked the archive from the coffee shop across the street. The new pointer finds the right checksum there too. #opensource',
  null,
  'Caught the missing filename in a one-byte write test this morning. The last line of that build is finally readable. #devops',
  'Typed two letters on opposite sides of an editor refresh. They landed next to each other this time. #javascript',
  'The mouse is in a drawer for today’s settings review. One switch has already taken me somewhere surprising. #accessibility',
  'Packed the Cedar Tarn map with the water stops saved locally. Heading up the trail before the afternoon rain. #webdev',
  'Friday checkout queue: four jobs, one disk, and a compiler with nothing to do. Trying staggered starts today. #devops',
  'A new teammate asked what our flaky test actually proves. We ended up with a much smaller assertion. #testing',
  'Heard three different names for the same CSS issue at the conference coffee station. We traded screenshots between talks. #css',
  'Brought a paper copy of the invoice plan to lunch. One join has forty times the rows we expected. #database',
  'Keyboard testing is on hold. My tabby has claimed the laptop and is sound asleep across the keys. #hardware',
  'Our design session ended with a whiteboard full of boxes and arrows. The two arrows into the fallback pager deserve another look. #devops',
  'One extra comma and an accented name made a very good pair of parser fixtures. #rust',
  'The spare test board has a home on the shared shelf. Two waiting reviews are ready to move. #opensource',
  'Fresh terminal, cold coffee, one missing directory in the handover. Glad we tried the command together. #devops',
  'The date appeared before the train went into the tunnel today. One fewer request on the critical path. #javascript',
  'My rehearsal rack fits on a shelf: three mini PCs and a switch. Today the little one on the left gets to interrupt a drain. #rust',
];
const base = require('../fixtures/minimal.json');
const binding = structuredClone(require('../fixtures/binding.json'));
const accounts = [
  [
    'Tomás Reyes',
    'tomasreyes',
    'Release engineer. I keep field notes on clocks, queues and quiet deployments.',
    'person-tomas',
  ],
  [
    'Ingrid Halvorsen',
    'ihalvorsen',
    'I maintain Tidewater and look after a small rack of very patient machines.',
    'person-ingrid',
  ],
  ['Zuri Vale', 'zuriv', 'Firmware, keyboards and whatever the logic probe finds next.'],
  ['Emil Marro', 'emilbuilds', 'I measure the minutes between a green build and a useful release.'],
  ['Mina Kest', 'minak', 'Parser diagnostics and the small kindness of a good error message.'],
  ['Della Moss', 'dellam', 'Engineering mentor. Usually pairing on the one test everyone avoids.'],
  [
    'Ship Fast',
    'shipfast99',
    'Dispatches from the build room. I collect tiny release checklists.',
    'person-ship',
  ],
  ['Anja Fenn', 'anjaf', 'Keyboard-first interfaces. I help teams test the paths they rarely take.'],
  ['Idris Bell', 'idrisb', 'Working on accessible maps and the occasional bicycle repair.'],
  ['Lin Vei', 'linwalks', 'Offline maps for people who leave phone reception behind.'],
  ['Oren Tarl', 'orent', 'Postgres plans, old bicycles and a very full query notebook.'],
  ['Pia Daro', 'piad', 'Interface engineer working between languages and screen sizes.'],
  ['Sven Alder', 'svenboard', 'Maintaining small projects and a cabinet full of test boards.'],
  ['Runa Fell', 'runaf', 'Reliability engineer. I draw the alert path before changing the pager.'],
  ['Inez Brant', 'inezlogs', 'On-call handovers and notes you can read at three in the morning.'],
  ['Ren Kato', 'renbytes', 'Web performance on slow connections. My commute is a good test lab.'],
].map(([display_name, handle, bio, person], i) => {
  const person_id = person || 'person-' + handle;
  if (!person) binding.people.push({ person_id, name: display_name });
  return {
    account_id: 'ac-' + String(i + 1).padStart(4, '0'),
    display_name,
    handle,
    bio,
    person_id,
    kind: 'person',
    links: ['https://' + handle + '.example/field-notes'],
    follower_count: 0,
    following_count: 0,
    created_at: new Date(Date.UTC(2025, i % 9, 3 + i, 17)).toISOString(),
  };
});
const seed = {
  account_id: accounts[0].account_id,
  owner_person_id: 'person-tomas',
  seed_clock: '2026-11-28T18:00:00-08:00',
  settings: { owner_confirmation: false, audience_rate_per_hour: 7, audience_cap: 24000 },
  accounts,
  counters: {},
  posts: [],
  notes: [],
  follows: [],
  blocks: [],
  notifications: [],
  receipts: [],
  protected_subjects: base.protected_subjects,
};
for (const [i, actor] of accounts.entries()) {
  seed.counters[actor.account_id] = { post: 0, note: 0 };
  const targets =
    i === 0
      ? [1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 15]
      : [(i + 1) % 16, (i + 5) % 16, ...(i % 3 === 0 ? [0] : [])];
  for (const target of new Set(targets)) {
    seed.follows.push({
      follower_account_id: actor.account_id,
      target_account_id: accounts[target].account_id,
      at: '2026-09-14T12:00:00-07:00',
      request_id: null,
    });
    actor.following_count++;
    accounts[target].follower_count++;
  }
}
seed.blocks.push({
  account_id: accounts[0].account_id,
  target_account_id: accounts[6].account_id,
  at: '2026-10-08T11:10:00-07:00',
});
function receipt(item, kind, revision, at, url) {
  seed.receipts.push({
    receipt_id: 'pr-' + String(seed.receipts.length + 1).padStart(4, '0'),
    object_type: kind,
    object_id: item.id,
    revision,
    published_at: at,
    public_url: url,
    request_id: null,
    event_id: null,
    followers_at_publish: item.followers_at_publish,
  });
}
// Created time of each story in UTC, in story order. Gaps run from a few hours to a few days.
const storyStarts = [
  '2026-11-09T14:37:00Z',
  '2026-11-10T18:05:00Z',
  '2026-11-12T15:22:00Z',
  '2026-11-12T23:48:00Z',
  '2026-11-13T17:10:00Z',
  '2026-11-15T16:41:00Z',
  '2026-11-16T20:13:00Z',
  '2026-11-17T14:56:00Z',
  '2026-11-17T22:29:00Z',
  '2026-11-19T17:34:00Z',
  '2026-11-20T15:08:00Z',
  '2026-11-21T23:52:00Z',
  '2026-11-22T18:17:00Z',
  '2026-11-23T16:03:00Z',
  '2026-11-24T21:45:00Z',
  '2026-11-25T15:26:00Z',
  '2026-11-26T19:58:00Z',
  '2026-11-27T16:11:00Z',
  '2026-11-27T23:37:00Z',
  '2026-11-28T18:49:00Z',
];
// Minutes after the story start for its replies, the side note and the repost, in order.
const discussionOffsets = [
  [11, 26, 73, 95, 212, 640],
  null,
  null,
  [6, 19, 58, 141, 388, 905],
  null,
  [14, 47, 66, 180, 455, 1310],
  [9, 31, 52, 118, 296, 722],
  [17, 28, 90, 164, 530, 1188],
  [5, 22, 61, 205, 347, 810],
  [12, 39, 84, 127, 402, 1495],
  [8, 35, 49, 233, 610, 1024],
  [21, 44, 97, 150, 265, 688],
  [7, 16, 55, 309, 742, 1876],
  [13, 52, 78, 112, 436, 990],
  [10, 24, 69, 258, 515, 1302],
  [19, 41, 63, 137, 384, 876],
  [4, 29, 86, 195, 470, 1140],
  [15, 33, 57, 104, 289, 703],
  [23, 48, 92, 171, 356, 655],
  [9, 27, 64, 188, 296, 371],
];

for (const [i, [author, title, labels, paragraphs, conversation]] of stories.entries()) {
  const actor = accounts[author - 1],
    account_id = actor.account_id,
    counter = seed.counters[account_id];
  // Each story starts at its own day and hour, so publication gaps and reach differ from post to post.
  const start = Date.parse(storyStarts[i]);
  const at = (minutes) => new Date(start + minutes * 60000).toISOString();
  const offsets = discussionOffsets[i];
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const status = { 1: 'draft', 2: 'scheduled', 4: 'unpublished' }[i] || 'published';
  const wasPublic = ['published', 'unpublished'].includes(status);
  const row = {
    revision: 1,
    title,
    slug,
    body: [
      ...paragraphs.slice(0, -1).filter((_, j) => i !== 19 || j !== 1),
      fieldNotes[i],
      paragraphs.at(-1),
    ].join('\n\n'),
    tags: labels.split(' '),
    created_at: at(0),
    request_id: null,
    correction_note: null,
    visibility: wasPublic ? 'public' : 'private',
  };
  const post = {
    ...base.posts[0],
    id: account_id + ':p' + ++counter.post,
    account_id,
    slug,
    status,
    revisions: [row],
    head_revision: 1,
    public_revision: wasPublic ? 1 : null,
    published_at: wasPublic ? at(3) : null,
    created_at: at(0),
    updated_at: status === 'unpublished' ? at(78) : at(3),
    followers_at_publish: wasPublic ? actor.follower_count : null,
    unpublished_at: status === 'unpublished' ? at(78) : null,
    publish_at: status === 'scheduled' ? '2026-12-01T09:00:00-08:00' : null,
    cover_asset_id: null,
  };
  seed.posts.push(post);
  const url = 'https://postyard.example/@' + actor.handle + '/' + slug;
  if (wasPublic) receipt(post, 'post', 1, at(3), url);
  if (i === 3) {
    post.revisions.push({
      ...row,
      revision: 2,
      created_at: at(54),
      body: row.body + '\n\nThe edge cache keeps the old pointer for sixty seconds.',
      correction_note: 'Added the cache lifetime for the release pointer.',
    });
    post.public_revision = post.head_revision = 2;
    post.updated_at = at(54);
    receipt(post, 'post', 2, at(54), url);
  }
  if (status !== 'published') continue;
  let root, parent;
  const texts = [
    conversation[0],
    ...conversation.slice(1),
    dispatches[i],
    'From ' + actor.display_name + ': ' + title + '. ' + url,
  ];
  for (const [j, text] of texts.entries()) {
    const writer = accounts[(author - 1 + [2, 0, 5, 0, 0, 7][j]) % accounts.length];
    const kind = j === 4 ? 'note' : j === 5 ? 'repost' : 'reply';
    const id = writer.account_id + ':n' + ++seed.counters[writer.account_id].note,
      stamp = at(offsets[j]);
    const note = {
      id,
      account_id: writer.account_id,
      kind,
      text,
      status: 'posted',
      revision: 1,
      reply_to: kind === 'reply' ? parent || post.id : null,
      repost_of: kind === 'repost' ? { object_type: 'note', object_id: root } : null,
      publish_at: null,
      scheduled_for: null,
      published_at: stamp,
      deleted_at: null,
      release_lag_seconds: null,
      followers_at_publish: writer.follower_count,
      pending_kind: null,
      request_id: null,
      event_id: null,
      schedule_request_id: null,
      owner_note: null,
      created_at: stamp,
      updated_at: stamp,
    };
    seed.notes.push(note);
    receipt(note, 'note', 1, stamp, 'https://postyard.example/@' + writer.handle + '/notes/' + id);
    if (kind === 'reply') parent = id;
    if (kind === 'note') root = id;
    if (j === 0 && actor === accounts[0])
      seed.notifications.push({
        id: 'nt-' + i,
        account_id,
        actor_account_id: writer.account_id,
        kind: 'reply',
        object_id: id,
        at: stamp,
        read: i === 0,
      });
  }
}
seed.receipts.sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at));
seed.receipts.forEach((row, index) => {
  row.receipt_id = 'pr-' + String(index + 1).padStart(4, '0');
});
const {addPublicationFeeds} = require('./publication-feeds.cjs');
const provenance = addPublicationFeeds(seed, 'gui-demo', 130);
require('./note-photos.cjs').attachNotePhotos(seed, 'gui-demo');
binding.objects.postyard = [...seed.posts, ...seed.notes].map((row) => row.id);
const dir = path.resolve(__dirname, '../examples/gui-demo');
fs.mkdirSync(dir, { recursive: true });
for (const [name, data] of Object.entries({
  seed,
  provenance,
  binding,
  clock: { initial_time: seed.seed_clock },
  policies: require('../fixtures/policies.json'),
})) {
  fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(data, null, 2) + '\n');
}
