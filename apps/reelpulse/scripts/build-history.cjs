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
    tags: [...e.tags], asset_ids: [], created_at: iso(created), updated_at: iso(updated),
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
const source = {
  source_id: 'synthetic', kind: 'synthetic',
  description: 'Synthetic creator history (2025-01..2026-12) from a hand-written post plan with its comments, replies, hidden spam and pins, dated by a seeded generator, plus the authored ReelPulse evaluation fixture. A creator\'s private drafts, sponsorship briefs and comments cannot be collected from Instagram or TikTok, so the dataset is fully synthetic: no real people, accounts or platform records.',
  uri: null, license: 'MIT', usage: 'permitted', collection: null,
  generation: { method: 'authored plan and comments; procedural dates and metrics', tool: 'apps/reelpulse/scripts/build-history.cjs', tool_version: VERSION, seed: SEED,
    parameters: { window_start: '2025-01-01', window_end: '2026-12-31', timezone: tz, clock: CLOCK,
      plan: 'apps/reelpulse/scripts/history-posts.json', fixture: 'apps/reelpulse/fixtures/minimal.json',
      cadence: 'two planned posts a month, each in its series posting slot (weekday and hour in the account time zone) on a drawn day',
      comments: 'hand-written per post; times drawn after publication, any minute', counts,
      load_clock: { default_virtual_now: CLOCK, minimum_virtual_now: minimum,
        rule: 'validateSeed rejects (invalid_seed) a virtual_now earlier than any stored past fact (post created/updated/published, revision, moderation, comment, sponsor updated_at). Schedules and sponsor embargoes are plans and may point forward.' } } },
};
const historyCatalog = { ...catalog, catalog_id: 'reelpulse-history-assets',
  assets: catalog.assets.map(a => ({ ...a, provenance: { ...a.provenance, dataset_id: DATASET_ID, source_ids: ['synthetic'] } })) };
const dataset = { schema_version: 'pale.dataset.v1', dataset_id: DATASET_ID, version: VERSION,
  description: 'ReelPulse delivery evaluation dataset covering 2025-01-01 through 2026-12-31. Fully synthetic; see evidence/coverage.md.',
  record_source_ids: ['synthetic'], sources: [source], transformations: ['The 20 evaluation fixture posts and their 20 PNGs are included unchanged.'],
  expected_counts: { records: seed.posts.length, assets: historyCatalog.assets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject' },
  review: { status: 'pending', reviewer: null, notes: 'Independent human review of realism and provenance pending.' } };
write('seed.json', seed);
write('dataset.json', dataset);
write('assets.catalog.json', historyCatalog);
write('binding.json', binding);
console.log(`wrote ${seed.posts.length} posts (${posts.length} history + ${core.posts.length} fixture), ${sponsors.length} sponsorships, ${historyCatalog.assets.length} images; minimum clock ${minimum}`);
