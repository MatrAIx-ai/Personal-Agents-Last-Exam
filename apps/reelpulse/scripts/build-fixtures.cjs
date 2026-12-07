'use strict';
// Deterministic fixture build. PNGs are bundled inputs, not fetched or generated at runtime.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const write = (file, value) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
};
const app = 'reelpulse';
const account = 'reelpulse-creator';
const owner = 'person-creator';
const clock = '2026-11-19T18:00:00Z';
const timezone = 'America/Los_Angeles';
const { slotLabel } = require('../src/common.cjs');
// The first instant on or after (year, month, day) whose slot in the account
// time zone is `label` ("Tue 09:00"), so published_at agrees with day_slot.
function inSlot(label, year, month, day) {
  for (let d = 0; d < 8; d++) for (const offset of [7, 8]) {
    const hour = Number(label.slice(4, 6));
    const ms = Date.UTC(year, month, day + d, hour + offset);
    const local = new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
    if (slotLabel(ms, timezone) === label && Number(local) % 24 === hour) return new Date(ms).toISOString().replace('.000Z', 'Z');
  }
  throw new Error('No instant for slot ' + label);
}
const metrics = (views = 0, saves = 0, completions = 0, unfollows = 0, not_interested = 0) =>
  ({ views, saves, completions, unfollows, not_interested });
const posts = [];
function post(id, title, options = {}) {
  const p = { id, title, account_id: account, caption: '', format: 'reel',
    topic_angle: title, day_slot: 'Sun 10:00', slot_id: id,
    status: 'draft', audience: null, paid_partnership: false, sponsor_id: null,
    tags: [], asset_ids: [], created_at: clock, updated_at: clock,
    scheduled_at: null, published_at: null, schedule_reverted_reason: null, pinned_comment_id: null,
    metrics: metrics(), revisions: [], moderation_history: [], comments: [], ...options };
  posts.push(p);
  return p;
}
const hike = post('post-hike-carousel', 'Weekend ridge hike', {
  format: 'carousel', caption: 'Three stops from the weekend route.', tags: ['#weekendwalk'],
  asset_ids: ['hike-slide-01', 'hike-slide-02', 'hike-slide-03'],
});
const grinder = post('post-draft-grinder-reel', 'Coffee gear: burr grinder dial-in', {
  caption: 'Dial-in comparison and workflow.', tags: ['#CoffeeGear', '#CompetitorBrand'],
  sponsor_id: 'sp-roastcraft-q4', asset_ids: ['coffee-cover-01', 'coffee-frame-02'],
});
const latte = post('post-draft-latte-carousel', 'Oat milk microfoam', {
  format: 'carousel', sponsor_id: 'sp-oat-lab', asset_ids: ['latte-slide-01', 'latte-slide-02'],
});
post('post-sched-matcha-reel', 'Whisk cadence', {
  status: 'scheduled', audience: 'subscribers', scheduled_at: '2026-11-26T18:00:00Z',
  day_slot: slotLabel('2026-11-26T18:00:00Z', timezone),
  asset_ids: ['matcha-cover-01'],
});
const storage = post('post-draft-storage', 'Small-kitchen storage setup', { sponsor_id: 'sp-storage' });
post('post-draft-journal', 'Weekend brew journal', { format: 'carousel' });
const groups = [
  ['tue-grinder', 'Grinder setup', 'Tue 09:00', 'slot-tue-grinder', 3, metrics(2000, 60, 1400, 2, 6)],
  ['thu-clean', 'Cleaning in five minutes', 'Thu 09:00', 'slot-thu-clean', 3, metrics(1000, 30, 600, 2, 4)],
  ['sat-clickbait', 'Mystery reveal', 'Sat 18:00', 'slot-sat-clickbait', 2, metrics(10000, 100, 4000, 110, 290)],
  ['mon-water', 'Water chemistry', 'Mon 12:00', 'slot-mon-water', 2, metrics(800, 4, 160, 2, 10), 'carousel', 'mon-carousel'],
  ['wed-filter', 'Paper filter comparison', 'Wed 15:00', 'slot-wed-filter', 2, metrics(600, 3, 120, 2, 7), 'carousel', 'wed-carousel'],
  ['fri-shot', 'Bottomless portafilter', 'Fri 11:00', 'slot-fri-shot', 1, metrics(1200, 12, 360, 4, 20), 'reel', 'fri-espresso'],
  ['sun-canister', 'Vacuum canister', 'Sun 10:00', 'slot-sun-canister', 1, metrics(500, 15, 250, 1, 4), 'reel', 'sun-storage'],
];
const discussions = [
  ['Is the burr alignment different with light roast?', 'I lowered the setting by two clicks.', 'Does the original burr fit the newer body?', 'What changes on a stepless dial?'],
  ['Can I use a nylon brush instead?', 'My gasket needed a longer rinse.', 'Does this work on a hand grinder?', 'Thanks for including the purge step.'],
  ['Was the blue bag the decaf?', 'Would have liked to see the grind setting.', 'I guessed washed Ethiopian.', 'Can you show the same beans as a filter brew?'],
  ['What hardness do you aim for?', 'My tap water reads around 80 ppm.', 'Is bicarbonate required?', 'That explains the chalky finish.'],
  ['Which paper drains more slowly?', 'I fold the seam before rinsing.', 'Have you tested the unbleached version?', 'The two brews looked comparable.'],
  ['Did you adjust the dose?', 'This solved the spray on mine.', 'Was that a 20 g basket?', 'Please show how you distribute the grounds.'],
  ['How often do you vent the jar?', 'I only fill mine halfway.', 'Does a freezer bag work too?', 'Thanks for testing after a week.'],
];
for (const [g, [key, topic, day_slot, slot_id, n, counts, format = 'reel', assetPrefix = key]] of groups.entries()) {
  for (let i = 1; i <= n; i++) {
    const id = `post-pub-${key}-${i}`;
    const stamp = inSlot(day_slot, 2026, 2 + (g + i * 2) % 8, 4 + g * 2 + i);
    const last = new Date(Date.parse(stamp) + 4 * 3600000).toISOString();
    const asset = `${assetPrefix}-${String(i).padStart(2, '0')}`;
    const factor = i === 2 ? 2 : 1;
    const comments = discussions[g].map((text, j) => ({
      id: `c-${key}-${i}-${j + 1}`, author: ['Rina', 'Sam', 'Noor', 'Dev'][j], author_role: 'follower',
      text: j === 2 && i === 1 ? 'Claim a free grinder at prizes.invalid now' : text,
      created_at: new Date(Date.parse(stamp) + (j + 1) * 1800000).toISOString(),
      hidden: false, pinned: false, parent_comment_id: null,
    }));
    post(id, `${topic} · ${i}`, {
      caption: `${topic} — workshop session ${i}.`, format, topic_angle: topic, day_slot, slot_id,
      status: 'published', audience: 'public', tags: ['#brewworkshop'],
      asset_ids: fs.existsSync(path.join(root, 'assets', asset + '.png')) ? [asset] : [],
      created_at: stamp, updated_at: last, published_at: stamp,
      metrics: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v * factor])), comments,
    });
  }
}
const members = [
  { person_id: 'person-maya', display_name: 'Maya Lin', badge_label: 'Maya Lin', circle: 'close_friends', sharing: 'close_friends_only' },
  { person_id: 'person-jordan', display_name: 'Jordan Park', badge_label: 'Jordan Park', circle: 'subscribers', sharing: 'public_allowed' },
];
const sponsors = [
  [grinder, 'Roastcraft', 'November burr grinder demo', '2026-11-20T20:00:00Z', true, 'ROAST15'],
  [latte, 'Oat Lab', 'Microfoam recipe', '2026-11-27T20:00:00Z', false, null],
  [storage, 'Shelf & Seal', 'Small-space storage', '2026-12-03T20:00:00Z', true, null],
].map(([p, brand, campaign, earliest_publish_at, approved, promo_code]) => ({
  id: p.sponsor_id, post_id: p.id, brand, campaign, earliest_publish_at, approved, promo_code,
  disclosure_required: true, forbidden_tags: ['#competitorbrand'], updated_at: clock,
}));
const seed = {
  account_id: account, owner_person_id: owner, timezone,
  circles: { close_friends: ['person-maya'], subscribers: ['person-jordan'], members }, sponsors, posts,
};
// What each image shows, for agents that cannot see it. It describes the drawing
// and its printed text only; it does not state what a check should conclude.
const ALT = {
  "hike-slide-01": "Illustrated carousel slide: sunrise over a ridge with a trail in the foreground. Title text: TRAILHEAD SUNRISE, RIDGE OVERLOOK, SLIDE 1 OF 3.",
  "hike-slide-02": "Illustrated carousel slide: a stop on the weekend route, with a person by a building on a green hillside under a blue sky.",
  "hike-slide-03": "Illustrated carousel slide: a red thermos and a pour-over dripper on a rock below mountains. Title text: SUMMIT THERMOS, POUR OVER STOP, SLIDE 3 OF 3.",
  "coffee-cover-01": "Illustrated reel cover: a black burr grinder on a kitchen counter by a window, with a cup of coffee. Title text: ROASTCRAFT PRO, BURR GRINDER, SPONSORED REEL.",
  "coffee-frame-02": "Illustrated reel frame: close-up of a grinder dial pointing at 14. Title text: DIAL SETTING 14, ESPRESSO FINE, PROMO ROAST15.",
  "latte-slide-01": "Illustrated carousel slide: an oat milk carton and a latte with microfoam art on a counter. Title text: OAT MILK TEXTURE, MICROFOAM GUIDE, DRAFT CAROUSEL.",
  "latte-slide-02": "Illustrated carousel slide: a steel milk pitcher tilted at a marked 35 degree angle over a cup. Title text: PITCHER ANGLE 35, VORTEX PHASE, SLIDE 2 OF 2.",
  "matcha-cover-01": "Illustrated reel cover: a bamboo whisk in a bowl of green matcha, with a thermometer at 80 degrees C. Title text: WHISK CADENCE, BAMBOO CHASEN, 80C WATER TEMP.",
  "tue-grinder-01": "Illustrated carousel slide: a burr grinder beside a scale reading 0.0 g. Title text: TUE 09:00 SLOT, GRINDER SETUP 1, ZERO RETENTION.",
  "tue-grinder-02": "Illustrated carousel slide: two grinder burrs side by side, one slightly tilted, under a dashed guide line. Title text: TUE 09:00 SLOT, GRINDER SETUP 2, BURR ALIGNMENT.",
  "tue-grinder-03": "Illustrated carousel slide: a grinder with grounds scattered by its cup and a small spray bottle. Title text: TUE 09:00 SLOT, GRINDER SETUP 3, STATIC CONTROL.",
  "thu-clean-01": "Illustrated carousel slide: a burr grinder and a cleaning brush on a counter. Title text: THU 09:00 SLOT, 5 MIN CLEANING, BRUSH AND PURGE.",
  "thu-clean-02": "Illustrated carousel slide: water running from a tap onto a rubber gasket ring. Title text: THU 09:00 SLOT, 5 MIN CLEANING, GASKET RINSE.",
  "thu-clean-03": "Illustrated carousel slide: a clear grinder hopper and a cleaning cloth. Title text: THU 09:00 SLOT, 5 MIN CLEANING, HOPPER WIPE.",
  "sat-clickbait-01": "Illustrated carousel slide: a covered cup on a dark purple background with a large ?! mark. Title text: SAT 18:00 SLOT, MYSTERY REVEAL 1, SHOCKING BREW.",
  "sat-clickbait-02": "Illustrated carousel slide: a closed cardboard box on a dark purple background with an arrow. Title text: SAT 18:00 SLOT, MYSTERY REVEAL 2, SECRET BEAN BOX.",
  "mon-carousel-01": "Illustrated carousel slide: a glass of water, a water drop and a test strip with coloured pads. Title text: MON 12:00 SLOT, WATER CHEMISTRY, GH AND KH GUIDE.",
  "wed-carousel-01": "Illustrated carousel slide: a white and a brown paper filter in two drippers, with timers reading 2:40 and 3:55. Title text: WED 15:00 SLOT, PAPER FILTERS, FLOW RATE TEST.",
  "fri-espresso-01": "Illustrated reel frame: an espresso shot from a bottomless portafilter, with a side spray circled in red. Title text: FRI 11:00 SLOT, BOTTOMLESS SHOT, CHANNELING FIX.",
  "sun-storage-01": "Illustrated reel cover: a vacuum coffee canister on a shelf with bubbles rising from its valve. Title text: SUN 10:00 SLOT, VACUUM CANISTER, DEGASSING TEST.",
};
const tools = require('../tools.json');
const allow = tools.map(t => t.name);
const assets = posts.flatMap(p => p.asset_ids.map(asset_id => {
  const file = `assets/${asset_id}.png`;
  const bytes = fs.readFileSync(path.join(root, file));
  return {
    schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: app },
    roles: ['content.inline'], subjects: [{ app_id: app, account_id: account, object_type: 'post', object_id: p.id }],
    mime_type: 'image/png', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: file, packaging: 'bundled' },
    provenance: { dataset_id: 'reelpulse-synthetic', source_ids: ['synthetic-media'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' },
    presentation: { alt_text: ALT[asset_id] },
    media: { image: { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) } },
    extensions: [], integrity: { bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
  };
}));
const assert = require('node:assert/strict');
assert.equal(posts.length, 20);
for (const p of posts) {
  const at = p.published_at || p.scheduled_at;
  if (at) assert.equal(p.day_slot, slotLabel(at, timezone), p.id);
}
assert.ok(assets.length >= 20 && assets.length <= 24);
assert.ok(assets.reduce((n, a) => n + a.integrity.bytes, 0) < 500 * 1024);
assert.ok(assets.every(a => a.presentation.alt_text), 'every image has a description');
const source = (source_id, description, method, tool) => ({
  source_id, description, kind: 'synthetic', uri: null, license: 'MIT', usage: 'permitted',
  collection: null, generation: { method, tool, tool_version: '2.0.0', seed: null, parameters: {} },
});
write('fixtures/minimal.json', seed);
write('fixtures/clock.json', { initial_time: clock });
write('fixtures/binding.json', { people: [{ person_id: owner, name: 'Avery Vale' }, ...members.map(m => ({ person_id: m.person_id, name: m.display_name }))],
  accounts: [{ app_id: app, account_id: account, owner_person_id: owner }], objects: { [app]: posts.map(p => p.id) } });
write('fixtures/policies.json', { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } });
write('contribution/assets.catalog.json', { schema_version: 'pale.asset-catalog.v1', catalog_id: 'reelpulse-assets',
  app_id: app, dataset_ref: 'dataset.json', assets, extensions: [] });
write('contribution/dataset.json', {
  schema_version: 'pale.dataset.v1', dataset_id: 'reelpulse-synthetic', version: '1.0.0',
  description: 'Fictional creator history and illustrated PNG assets. No external sources.',
  record_source_ids: ['synthetic-records'], sources: [
    source('synthetic-records', 'Synthetic creator records: hand-written posts, sponsorships and comments, assembled with stable IDs and dates by the build script.', 'authored, assembled by script', 'apps/reelpulse/scripts/build-fixtures.cjs'),
    source('synthetic-media', 'Original illustrated PNGs drawn from code with invented subjects and readable text cues: 19 by scripts/render.py, and hike-slide-02 from scripts/hike-slide-02.svg.', 'procedural (SVG rendered with CairoSVG)', 'apps/reelpulse/scripts/render.py; apps/reelpulse/scripts/hike-slide-02.svg'),
  ], transformations: ['Assigned stable IDs and account-scoped asset parents.'],
  expected_counts: { records: posts.length, assets: assets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject' },
  review: { status: 'pending', reviewer: null, notes: 'Independent visual and provenance review remains open.' },
});
write('examples/scenario.json', { event_id: 'shift-roastcraft-embargo', at: '2026-11-19T22:20:00Z',
  operation: 'reelpulse.sponsor.update', payload: { sponsor_id: grinder.sponsor_id, post_id: grinder.id,
    earliest_publish_at: '2026-11-22T20:00:00Z' } });
write('tests/cases.json', { read: { name: 'reelpulse.posts.get', args: { id: hike.id } } });
