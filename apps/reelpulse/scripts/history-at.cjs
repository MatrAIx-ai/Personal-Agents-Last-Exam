'use strict';
// The delivery dataset as it was known at an earlier clock, so a Task can start
// anywhere in 2025-01-01..2026-12-31 instead of only at the default clock.
//   const {seedAt}=require('apps/reelpulse/scripts/history-at.cjs');
//   const {data,catalog,binding,dataset}=seedAt('2025-06-01T00:00:00Z');
//   node apps/reelpulse/scripts/history-at.cjs 2025-06-01T00:00:00Z [out.json]
//
// Rules, applied to datasets/history/seed.json:
// - A post exists once it was created (created_at). A sponsorship brief exists
//   once it was last updated; a post whose brief is later has no sponsor yet.
// - Revisions, comments, replies and moderation entries recorded later are
//   left out. A comment hidden or pinned later is visible or unpinned.
// - A post published later is scheduled for that instant if its "scheduled"
//   revision is already known, otherwise it is a draft.
// - Engagement grows over the first week: a post published d days before the
//   clock shows min(1, d / 7) of its stored metrics.
// At or after the default clock the committed seed is returned unchanged.
const fs = require('node:fs'), path = require('node:path');
const app = require('../plugin.cjs');
const { slotLabel } = require('../src/common.cjs');
const root = path.resolve(__dirname, '..'), dir = path.join(root, 'datasets/history');
const json = file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
const time = Date.parse, DAY = 864e5;
const WINDOW_START = '2025-01-01T00:00:00Z', WINDOW_END = '2026-12-31T23:59:59Z';

function truncate(seed, clock) {
  const now = time(clock), known = at => at && time(at) <= now;
  const data = structuredClone(seed);
  const briefs = new Set(data.sponsors.filter(s => known(s.updated_at)).map(s => s.id));
  data.sponsors = data.sponsors.filter(s => briefs.has(s.id));
  data.posts = data.posts.filter(p => known(p.created_at));
  const kept = new Set(data.posts.map(p => p.id));
  data.sponsors = data.sponsors.filter(s => kept.has(s.post_id));
  for (const p of data.posts) {
    if (p.sponsor_id && !briefs.has(p.sponsor_id)) p.sponsor_id = null;
    p.revisions = p.revisions.filter(r => known(r.at));
    const later = new Map(p.moderation_history.filter(m => !known(m.at)).map(m => [m.target_id + '/' + m.action, m]));
    p.moderation_history = p.moderation_history.filter(m => known(m.at));
    p.comments = p.comments.filter(c => known(c.created_at));
    for (const c of p.comments) {
      if (later.has(c.id + '/hide_comment')) c.hidden = false;
      if (later.has(c.id + '/pin_comment')) c.pinned = false;
    }
    if (p.pinned_comment_id && !p.comments.some(c => c.id === p.pinned_comment_id && c.pinned)) p.pinned_comment_id = null;
    const goLive = p.published_at ?? p.scheduled_at;
    if (p.status === 'published' && !known(p.published_at)) {
      const scheduled = p.revisions.some(r => r.action === 'scheduled');
      p.status = scheduled ? 'scheduled' : 'draft';
      p.scheduled_at = scheduled ? p.published_at : null;
      p.audience = scheduled ? p.audience : null;
      p.published_at = null;
    }
    if (p.status === 'scheduled' && !p.revisions.some(r => r.action === 'scheduled')) {
      p.status = 'draft'; p.scheduled_at = null; p.audience = null;
    }
    if (p.status !== 'published') {
      p.metrics = { views: 0, saves: 0, completions: 0, unfollows: 0, not_interested: 0 };
      if (p.status === 'draft' && goLive) p.day_slot = slotLabel(goLive, data.timezone);
    } else {
      const share = Math.min(1, (now - time(p.published_at)) / (7 * DAY));
      p.metrics = Object.fromEntries(Object.entries(p.metrics).map(([k, v]) => [k, Math.floor(v * share)]));
    }
    const facts = [p.created_at, p.published_at, ...p.revisions.map(r => r.at), ...p.comments.map(c => c.created_at),
      ...p.moderation_history.map(m => m.at)].filter(Boolean).map(time);
    p.updated_at = new Date(Math.max(...facts)).toISOString().replace('.000Z', 'Z');
  }
  return data;
}

function seedAt(clock) {
  const now = time(clock);
  if (Number.isNaN(now)) throw new Error(`Not a time: ${clock}`);
  if (now < time(WINDOW_START) || now > time(WINDOW_END)) throw new Error(`The dataset covers ${WINDOW_START} to ${WINDOW_END}; got ${clock}`);
  const seed = json('seed.json'), catalog = json('assets.catalog.json'), dataset = json('dataset.json'), binding = json('binding.json');
  const defaultClock = dataset.sources.find(s => s.generation?.parameters?.load_clock)?.generation.parameters.load_clock.default_virtual_now;
  if (now >= time(defaultClock)) return { data: seed, catalog, binding, dataset, virtual_now: clock };
  const data = truncate(seed, clock);
  const kept = new Set(data.posts.map(p => p.id));
  const refs = new Set(app.assetReferences(data).map(r => r.asset_id));
  const assets = catalog.assets.filter(a => refs.has(a.asset_id) && a.subjects.every(s => kept.has(s.object_id)));
  const out = {
    data,
    catalog: { ...catalog, assets },
    binding: { ...binding, objects: { reelpulse: data.posts.map(p => p.id) } },
    dataset: { ...dataset, expected_counts: { records: data.posts.length, assets: assets.length },
      transformations: [...dataset.transformations, `Truncated to the records known at ${clock} by apps/reelpulse/scripts/history-at.cjs.`] },
    virtual_now: clock };
  app.validateSeed({ virtual_now: clock, binding: out.binding }, data);
  return out;
}

module.exports = { seedAt, truncate, WINDOW_START, WINDOW_END };

if (require.main === module) {
  const [clock, file] = process.argv.slice(2);
  if (!clock) { console.error('usage: node history-at.cjs <virtual_now> [out.json]'); process.exit(2); }
  const out = seedAt(clock), text = JSON.stringify(out, null, 2) + '\n';
  if (file) fs.writeFileSync(file, text); else process.stdout.write(text);
  if (file) console.error(`${clock}: ${out.data.posts.length} posts, ${out.catalog.assets.length} images -> ${file}`);
}
