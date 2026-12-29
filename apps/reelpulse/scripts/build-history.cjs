'use strict';
// Maintainer build for the ReelPulse delivery evaluation dataset (2025-01-01 .. 2026-12-31).
// Deterministic: the same seed always writes byte-identical files. Run:
//   node apps/reelpulse/scripts/build-history.cjs
// The shipped files are committed; neither tests nor the runtime need this step.
//
// Input: the authored plan scripts/history-posts.json (titles, captions, tags,
// sponsorships and every comment, reply, hidden spam line and pin) and the
// small evaluation fixture fixtures/minimal.json, which is included unchanged.
// The generator draws only dates, times of day and engagement numbers.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { slotLabel } = require('../src/common.cjs');
const app = require('../plugin.cjs');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'datasets/history');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const write = (file, value) => {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
};
const core = read('fixtures/minimal.json');
const coreBinding = read('fixtures/binding.json');
const catalog = read('contribution/assets.catalog.json');
const CLOCK = read('fixtures/clock.json').initial_time;
const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 'history-posts.json'), 'utf8'));
const SEED = 238, DATASET_ID = 'reelpulse-history', VERSION = '1.0.0';
const tz = core.timezone, owner = core.owner_person_id, account = core.account_id;
const MIN = 6e4, HOUR = 36e5, DAY = 864e5, clockMs = Date.parse(CLOCK);

let s = SEED;
const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a);
const int = (a, b) => Math.floor(between(a, b + 1));
const iso = ms => new Date(Math.round(ms / MIN) * MIN).toISOString().replace('.000Z', 'Z');

// The first instant on or after the given local day whose slot is `label`.
function inSlot(label, year, month, day) {
  const hour = Number(label.slice(4, 6));
  const local = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' });
  for (let d = 0; d < 8; d++) for (const offset of [7, 8]) {
    const ms = Date.UTC(year, month - 1, day + d, hour + offset);
    if (slotLabel(ms, tz) === label && Number(local.format(new Date(ms))) % 24 === hour) return ms;
  }
  throw new Error('No instant for slot ' + label);
}
// Followers comment soon after a post goes up, with a long tail over three days.
const commentDelay = () => (rnd() < 0.6 ? between(4, 240) : between(240, 72 * 60)) * MIN;

const SERIES_COVER_POSTS = {
  'post-h-2025-01a-brew': { asset_id: 'hist-brew', alt: 'Photograph of a glass French press of coffee beside a milk jug and an empty mug on a dark table.' },
  'post-h-2025-03a-brew': { asset_id: 'hist-aeropress', alt: 'Photograph of a hand pressing the plunger of an AeroPress into a glass carafe.' },
  'post-h-2025-01b-bean': { asset_id: 'hist-bean', alt: 'Close-up photograph of freshly roasted specialty coffee beans.' },
  'post-h-2025-03b-cafe': { asset_id: 'hist-cafe', alt: 'Photograph of a small drum coffee roaster on a wooden floor inside a cafe, with the counter behind it.' },
  'post-h-2025-02b-myth': { asset_id: 'hist-myth', alt: 'Photograph of a freshly pulled espresso shot with golden crema in a white ceramic cup.' },
  'post-h-2025-04a-trail': { asset_id: 'hist-trail', alt: 'Photograph of a footpath leading up a bare, rocky hill under a cloudy sky.' },
  // Posts whose series cover would show the wrong brewer, object or place. The runtime lets a photo belong to
  // one post only, so each has its own.
  'post-h-2025-05a-kitchen': { asset_id: 'hist-kettle', alt: 'Photograph of an electric kettle with water boiling inside, on a kitchen counter against white tiles.' },
  'post-h-2025-06a-brew': { asset_id: 'hist-coldbrew', alt: 'Photograph of a hand putting a glass jar of steeping coffee into a fridge.' },
  'post-h-2025-06b-trail': { asset_id: 'hist-sunrise', alt: 'Photograph of low orange light on boulders at the top of a mountain ridge, with more ridges behind.' },
  'post-h-2025-08b-cafe': { asset_id: 'hist-iced', alt: 'Photograph of a tall glass of layered iced coffee on a round wooden cafe table.' },
  'post-h-2025-09a-brew': { asset_id: 'hist-moka', alt: 'Photograph of a metal moka pot on a lit gas burner, with a stovetop kettle behind it.' },
  'post-h-2025-09b-trail': { asset_id: 'hist-larch', alt: 'Photograph of golden larches on a slope below a rocky mountain peak.' },
  'post-h-2026-03a-brew': { asset_id: 'hist-pour', alt: 'Overhead photograph of a white dripper with a paper filter full of wet coffee grounds, between a coffee bag and a gooseneck kettle.' },
  'post-h-2025-10a-kitchen': { asset_id: 'hist-tools', alt: 'Photograph of a coffee tamper, a coffee distributor and a small spray bottle in a row on a grey wooden table.' },
  'post-h-2025-12a-brew': { asset_id: 'hist-kit', alt: 'Photograph of a white dripper standing on a blue and white patterned mug, on a cork mat.' },
  'post-h-2026-02b-kitchen': { asset_id: 'hist-canister', alt: 'Photograph of a white coffee tin with a steel lid and a red rose on the front, against a blue wall.' },
  'post-h-2026-03b-cafe': { asset_id: 'hist-bikecafe', alt: 'Photograph of two bicycles parked at the end of a cafe counter with an espresso machine and stacks of paper cups on it.' },
  'post-h-2026-05a-kitchen': { asset_id: 'hist-grinder', alt: 'Close-up photograph looking down into the round burrs of a coffee grinder.' },
  'post-h-2026-06a-brew': { asset_id: 'hist-latte', alt: 'Photograph of a tall glass of iced latte with a straw, beside a glass of water on a dark table.' },
  'post-h-2026-02a-trail': { asset_id: 'hist-snowshoe', alt: 'Photograph of a pair of snowshoes standing upright in deep snow under a grey winter sun.' },
  'post-h-2026-05b-trail': { asset_id: 'hist-meadow', alt: 'Photograph of a green hillside meadow covered with yellow wildflowers.' },
  'post-h-2026-07a-cafe': { asset_id: 'hist-rooftop', alt: 'Photograph of a sunny roof terrace with deck chairs, small tables and closed parasols.' },
  'post-h-2026-09a-brew': { asset_id: 'hist-clever', alt: 'Photograph of a clear plastic Clever dripper full of coffee, with a few beans beside it.' },
  'post-h-2026-10b-cafe': { asset_id: 'hist-cupping', alt: 'Photograph of a woman working at a table covered with rows of white cupping bowls of coffee, in a room with a brick wall.' },
  'post-h-2026-11b-trail': { asset_id: 'hist-frost', alt: 'Photograph of a path between frosted grass and bushes, with a person walking in the distance.' },
};
const photoManifest = read('evidence/photos-manifest.json');
const photoById = new Map(photoManifest.photos.map(p => [p.asset_id, p]));
const coreDataset = read('contribution/dataset.json');

const sponsors = core.sponsors.map(x => structuredClone(x));
const posts = [];
const seenText = new Set();
for (const e of plan.posts) {
  if (e.skip) continue;
  const series = plan.series[e.series], rates = plan.rates[e.series];
  assert.ok(series && rates, e.slot);
  const [year, month] = e.slot.slice(0, 7).split('-').map(Number);
  const part = e.slot.slice(7);
  const firstDay = { a: 1, b: 14, c: 21 }[part];
  const status = e.status || 'published';
  const id = `post-h-${e.slot}-${e.series}`;
  let goLive;
  if (status === 'draft') goLive = null;
  else {
    const lastDay = status === 'published' && year === 2026 && month === 11 ? 12 : firstDay + 9;
    goLive = inSlot(series.day_slot, year, month, int(firstDay, Math.min(lastDay, 27)));
  }
  if (status === 'published') assert.ok(goLive < clockMs - 6 * HOUR, `${id} must be published before the clock`);
  if (status === 'scheduled') assert.ok(goLive > clockMs, `${id} must be scheduled after the clock`);
  // Drafting starts two to eight days before the post goes out (drafts: before the clock).
  // Posts that are not out yet at the clock were drafted in the days before it.
  const created = status === 'published' ? goLive - between(2, 8) * DAY : clockMs - between(3, 9) * DAY;
  const sponsored = !!e.sponsor;
  const revisions = [{ at: iso(created), action: 'created_draft', caption: e.caption, paid_partnership: sponsored, tags: [...e.tags] }];
  if (rnd() < 0.45) revisions.push({ at: iso(created + between(3, 30) * HOUR), action: 'updated_draft', caption: e.caption, paid_partnership: sponsored, tags: [...e.tags] });
  const scheduledFirst = status === 'scheduled' || (status === 'published' && rnd() < 0.55);
  if (scheduledFirst) {
    const at = Math.min(status === 'scheduled' ? clockMs - between(2, 30) * HOUR : goLive - between(6, 40) * HOUR, goLive ?? Infinity);
    revisions.push({ at: iso(Math.max(at, Date.parse(revisions.at(-1).at) + HOUR)), action: 'scheduled', caption: e.caption, paid_partnership: sponsored, tags: [...e.tags] });
  } else if (status === 'published') {
    revisions.push({ at: iso(goLive), action: 'published', caption: e.caption, paid_partnership: sponsored, tags: [...e.tags] });
  }
  for (let i = 1; i < revisions.length; i++) assert.ok(Date.parse(revisions[i].at) >= Date.parse(revisions[i - 1].at), id);

  const comments = [], moderation = [];
  let n = 0, pinned = null;
  for (const [author, text, opt = {}] of status === 'published' ? e.comments : []) {
    assert.ok(!seenText.has(text) || opt.hide, `${id}: repeated comment "${text}"`);
    seenText.add(text);
    const at = Math.min(goLive + commentDelay(), clockMs - between(1, 5) * HOUR);
    const c = { id: `c-h-${e.slot}-${++n}`, author, author_role: opt.role || 'follower', text, created_at: iso(at),
      hidden: !!opt.hide, pinned: false, parent_comment_id: null };
    comments.push(c);
    if (opt.hide) moderation.push({ at: iso(Math.min(at + between(8, 300) * MIN, clockMs - 30 * MIN)), action: 'hide_comment', target_id: c.id });
    if (opt.reply) {
      const r = { id: `r-h-${e.slot}-${n}`, author: owner, author_role: 'creator', text: opt.reply,
        created_at: iso(Math.min(at + between(15, 9 * 60) * MIN, clockMs - 30 * MIN)), hidden: false, pinned: false, parent_comment_id: c.id };
      assert.ok(!seenText.has(r.text), r.text); seenText.add(r.text);
      comments.push(r);
      moderation.push({ at: r.created_at, action: 'reply_comment', target_id: r.id });
    }
    if (opt.pin) {
      pinned = c.id; c.pinned = true;
      moderation.push({ at: iso(Math.min(at + between(30, 600) * MIN, clockMs - 30 * MIN)), action: 'pin_comment', target_id: c.id });
    }
  }
  comments.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1));
  moderation.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const views = status === 'published' ? int(...rates.views) : 0;
  const share = ([a, b]) => Math.round(views * between(a, b));
  const negative = share(rates.negative);
  const metrics = { views, saves: share(rates.save), completions: share(rates.complete),
    unfollows: Math.round(negative * between(0.15, 0.4)), not_interested: 0 };
  metrics.not_interested = negative - metrics.unfollows;
  const facts = [created, ...revisions.map(r => Date.parse(r.at)), ...comments.map(c => Date.parse(c.created_at)),
    ...moderation.map(m => Date.parse(m.at)), status === 'published' ? goLive : 0];
  const updated = Math.max(...facts);
  assert.ok(updated <= clockMs, `${id} updated after the clock`);

  let sponsor_id = null;
  if (sponsored) {
    sponsor_id = `sp-h-${e.slot}`;
    // The brief is approved before the post goes out; its embargo is that day or earlier.
    const embargo = goLive ? goLive - int(0, 3) * DAY : clockMs + 10 * DAY;
    sponsors.push({ id: sponsor_id, post_id: id, brand: e.sponsor.brand, campaign: e.sponsor.campaign, approved: true,
      disclosure_required: true, earliest_publish_at: iso(Math.min(embargo, goLive ?? embargo)), forbidden_tags: ['#competitorbrand'],
      promo_code: e.sponsor.promo_code ?? null, updated_at: iso(Math.min(created + between(2, 20) * HOUR, clockMs - HOUR)) });
  }
  posts.push({
    id, title: e.title, account_id: account, caption: e.caption, format: series.format,
    topic_angle: series.topic_angle, day_slot: goLive ? slotLabel(goLive, tz) : series.day_slot, slot_id: series.slot_id,
    status, audience: status === 'draft' ? null : e.audience || 'public', paid_partnership: sponsored, sponsor_id,
    tags: [...e.tags], asset_ids: SERIES_COVER_POSTS[id] ? [SERIES_COVER_POSTS[id].asset_id] : [], created_at: iso(created), updated_at: iso(updated),
    scheduled_at: status === 'scheduled' ? iso(goLive) : null, published_at: status === 'published' ? iso(goLive) : null,
    schedule_reverted_reason: null, pinned_comment_id: pinned, metrics, revisions, moderation_history: moderation, comments,
  });
}

const seed = { ...structuredClone(core), sponsors, posts: [...posts, ...core.posts.map(p => structuredClone(p))] };
const binding = { ...coreBinding, objects: { reelpulse: seed.posts.map(p => p.id) } };
app.validateSeed({ virtual_now: CLOCK, binding }, seed);
for (const p of seed.posts) {
  const at = p.published_at || p.scheduled_at;
  if (at) assert.equal(p.day_slot, slotLabel(at, tz), p.id);
}
const minimum = app.pastFacts(seed).map(x => x.at).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);

const counts = { planned_slots: plan.posts.length, skipped: plan.posts.filter(e => e.skip).length,
  drafts: posts.filter(p => p.status === 'draft').length, scheduled: posts.filter(p => p.status === 'scheduled').length,
  sponsored: posts.filter(p => p.sponsor_id).length,
  comments: posts.reduce((n, p) => n + p.comments.filter(c => c.author_role !== 'creator').length, 0),
  creator_replies: posts.reduce((n, p) => n + p.comments.filter(c => c.author_role === 'creator').length, 0),
  hidden_spam: posts.reduce((n, p) => n + p.comments.filter(c => c.hidden).length, 0),
  pinned: posts.filter(p => p.pinned_comment_id).length };

const privateSource = {
  source_id: 'synthetic-private', kind: 'synthetic',
  description: 'Private creator account records (2025-01..2026-12): unpublished drafts, private sponsorship briefs and embargoes, close-friends circles, private engagement metrics, and moderation history.',
  uri: null, license: 'MIT', usage: 'permitted', collection: null,
  generation: { method: 'authored private creator records and seeded schedule/engagement metrics', tool: 'apps/reelpulse/scripts/build-history.cjs', tool_version: VERSION, seed: SEED,
    parameters: { window_start: '2025-01-01', window_end: '2026-12-31', timezone: tz, clock: CLOCK,
      plan: 'apps/reelpulse/scripts/history-posts.json', fixture: 'apps/reelpulse/fixtures/minimal.json',
      cadence: 'two planned posts a month, each in its series posting slot (weekday and hour in the account time zone) on a drawn day',
      comments: 'hand-written per post; times drawn after publication, any minute', counts,
      load_clock: { default_virtual_now: CLOCK, minimum_virtual_now: minimum,
        rule: 'validateSeed rejects (invalid_seed) a virtual_now earlier than any stored past fact (post created/updated/published, revision, moderation, comment, sponsor updated_at). Schedules and sponsor embargoes are plans and may point forward.' } } },
};

const extraHistoryAssets = Object.entries(SERIES_COVER_POSTS).map(([postId, meta]) => {
  const pm = photoById.get(meta.asset_id);
  assert.ok(pm, 'Missing photo manifest entry for ' + meta.asset_id);
  const bytes = fs.readFileSync(path.join(root, pm.local_path));
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(sha, pm.sha256);
  return {
    schema_version: 'pale.asset-descriptor.v1',
    asset_id: meta.asset_id,
    scope: { level: 'package', app_id: 'reelpulse' },
    roles: ['content.inline'],
    subjects: [{ app_id: 'reelpulse', account_id: account, object_type: 'post', object_id: postId }],
    mime_type: 'image/jpeg',
    availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: pm.local_path, packaging: 'bundled' },
    provenance: { dataset_id: DATASET_ID, source_ids: ['wikimedia-commons-photos'] },
    publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' },
    presentation: { alt_text: `${meta.alt} Photo: ${pm.credit} (${pm.license}).` },
    media: { image: { width: pm.width, height: pm.height } },
    extensions: [],
    integrity: { bytes: bytes.length, sha256: sha },
  };
});

const assetMap = new Map();
for (const a of [
  ...extraHistoryAssets,
  ...catalog.assets.map(a => ({ ...a, provenance: { ...a.provenance, dataset_id: DATASET_ID, source_ids: ['wikimedia-commons-photos'] } })),
]) {
  const prev = assetMap.get(a.asset_id);
  if (prev) prev.subjects = [...prev.subjects, ...a.subjects];
  else assetMap.set(a.asset_id, { ...a, subjects: [...a.subjects] });
}
const nPhotos = assetMap.size, nFixture = catalog.assets.length, nHistory = nPhotos - nFixture;
const historyCatalog = {
  ...catalog,
  catalog_id: 'reelpulse-history-assets',
  assets: [...assetMap.values()],
};

const postsSource = {
  ...coreDataset.sources.find(s => s.source_id === 'synthetic-posts'),
  description: 'Authored creator posts and their comments for 2025-01..2026-12 (titles, captions, tags, schedules, engagement metrics, follower comments, creator replies), within the approved synthetic scope: proposals/environment/reelpulse.md says "All records and media are synthetic" and "No external collection". No field is copied or derived from a collected page.',
  generation: { method: 'authored synthetic posts and comments from the series plan', tool: 'apps/reelpulse/scripts/build-history.cjs', tool_version: VERSION, seed: SEED,
    parameters: { plan: 'apps/reelpulse/scripts/history-posts.json', fixture: 'apps/reelpulse/fixtures/minimal.json' } },
};

const historySources = [
  ...coreDataset.sources.filter(s => s.kind === 'collected'),
  postsSource,
  privateSource,
];

const dataset = {
  schema_version: 'pale.dataset.v1',
  dataset_id: DATASET_ID,
  version: '2.0.0',
  description: 'ReelPulse 2025-2026 evaluation dataset: authored synthetic posts, comments, drafts and sponsorship briefs within the approved synthetic scope ("All records and media are synthetic", "No external collection"), ' + `${nPhotos} licensed Wikimedia Commons photographs (${nFixture} fixture assets and ${nHistory} history photographs,` + ' under the 1 MiB bundle cap), and disclosure checks that follow the FTC Endorsement Guides. History posts without their own photograph show their series cover in the GUI where it fits their text.',
  record_source_ids: ['synthetic-posts', 'synthetic-private', 'ftc-endorsement-guides'],
  sources: historySources,
  transformations: [
    `All 20 evaluation fixture posts and their ${nFixture} real Wikimedia Commons JPEG photographs are included unchanged alongside ${nHistory} history photographs (${nPhotos} bundled Wikimedia Commons photographs in all).`,
    'History posts follow a two-a-month series plan (scripts/history-posts.json); all text is authored, none is copied or derived from a collected page.',
  ],
  expected_counts: { records: seed.posts.length, assets: historyCatalog.assets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject' },
  review: {
    status: 'pending',
    reviewer: null,
    notes: 'Awaiting a visual and provenance sign-off by a reader other than the contributor; see docs/validation/reelpulse-visual-checks.md.',
  },
};
write('seed.json', seed);
write('dataset.json', dataset);
write('assets.catalog.json', historyCatalog);
write('binding.json', binding);
console.log(`wrote ${seed.posts.length} posts (${posts.length} history + ${core.posts.length} fixture), ${sponsors.length} sponsorships, ${historyCatalog.assets.length} real images; minimum clock ${minimum}`);
