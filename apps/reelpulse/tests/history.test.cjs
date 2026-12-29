'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const app = require('../plugin.cjs');
const { slotLabel } = require('../src/common.cjs');
const { coverage } = require('../scripts/coverage.cjs');
const root = path.resolve(__dirname, '..');
const seed = require('../datasets/history/seed.json');
const binding = require('../datasets/history/binding.json');
const dataset = require('../datasets/history/dataset.json');
const clock = require('../fixtures/clock.json').initial_time;
const call = (at, name, args = {}) => app.handleTool({ virtual_now: at, binding, run_id: 'history' }, structuredClone(seed), 'reelpulse.' + name, args).result;

test('delivery dataset is a valid seed that covers every month of 2025-2026', () => {
  app.validateSeed({ virtual_now: clock, binding }, seed);
  const r = coverage(seed, { clock });
  assert.deepEqual(r.window, ['2025-01-01', '2026-12-31']);
  assert.equal(r.outside_window, 0); assert.equal(r.invalid, 0);
  assert.deepEqual(r.months_without_records, []);
  // Every month up to the clock has at least one published post.
  assert.deepEqual(r.months_without_published_posts, ['2026-12']);
  assert.equal(r.earliest.slice(0, 7), '2025-01'); assert.equal(r.latest.slice(0, 7), '2026-12');
  assert.ok(r.distinct_dates >= 200, `distinct dates ${r.distinct_dates}`);
  assert.equal(dataset.expected_counts.records, seed.posts.length);
  assert.ok(dataset.sources.some(s => s.kind === 'collected'));
  assert.ok(dataset.sources.some(s => s.kind === 'synthetic' && s.generation.seed === 238 && s.generation.tool.endsWith('build-history.cjs')));
  // The evaluation fixture is included unchanged.
  const fixture = require('../fixtures/minimal.json');
  for (const p of fixture.posts) assert.deepEqual(seed.posts.find(x => x.id === p.id), p);
});

test('committed coverage report matches the committed seed', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'evidence/coverage.json'), 'utf8'));
  const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'datasets/history/seed.json'))).digest('hex');
  assert.equal(report.sha256, sha);
  const { input, sha256, ...rest } = report;
  assert.deepEqual(rest, JSON.parse(JSON.stringify(coverage(seed, { clock }))));
});

test('every post went out in its labelled posting slot, and ranking uses those slots', () => {
  for (const p of seed.posts) {
    const at = p.published_at || p.scheduled_at;
    if (at) assert.equal(p.day_slot, slotLabel(at, seed.timezone), p.id);
  }
  const picks = call(clock, 'recommend.slots', { limit: 50 }).items;
  assert.ok(picks.length >= 10);
  for (const pick of picks) {
    const posts = seed.posts.filter(p => p.status === 'published' && p.slot_id === pick.slot_id && p.topic_angle === pick.topic_angle);
    assert.ok(posts.length > 0 && posts.every(p => slotLabel(p.published_at, seed.timezone) === pick.day_slot), pick.slot_id);
  }
  // The myth series reaches the most people but costs the most unfollows; it should not rank first.
  const myth = picks.find(p => p.slot_id === 'slot-h-wed-myth');
  assert.ok(myth && picks.indexOf(myth) > 0);
});

test('comments are hand-written and varied, with replies, hidden spam and pins', () => {
  const plan = require('../scripts/history-posts.json').posts.filter(e => !e.skip && (e.status || 'published') === 'published');
  const history = seed.posts.filter(p => p.id.startsWith('post-h-'));
  for (const e of plan) {
    const p = history.find(p => p.id === `post-h-${e.slot}-${e.series}`);
    assert.deepEqual(p.comments.filter(c => c.author_role !== 'creator').map(c => c.text).sort(), e.comments.map(c => c[1]).sort(), e.slot);
  }
  const comments = history.flatMap(p => p.comments);
  const followers = comments.filter(c => c.author_role !== 'creator');
  assert.equal(new Set(comments.map(c => c.text)).size, comments.length, 'every comment text is distinct');
  assert.ok(new Set(followers.map(c => c.author)).size >= 25, 'many different commenters');
  assert.ok(new Set(comments.map(c => c.created_at.slice(14, 16))).size >= 40, 'comment minutes are not on a grid');
  const replies = comments.filter(c => c.parent_comment_id);
  assert.ok(replies.length >= 30 && replies.every(r => r.author_role === 'creator'));
  for (const r of replies) {
    const p = history.find(p => p.comments.includes(r)), parent = p.comments.find(c => c.id === r.parent_comment_id);
    assert.ok(Date.parse(r.created_at) > Date.parse(parent.created_at));
    assert.ok(p.moderation_history.some(m => m.action === 'reply_comment' && m.target_id === r.id));
  }
  const hidden = comments.filter(c => c.hidden);
  assert.ok(hidden.length >= 20);
  assert.ok(new Set(hidden.map(c => c.author)).size >= 5, 'spam comes from several recurring accounts');
  assert.ok(new Set(hidden.map(c => c.text)).size >= hidden.length - 1, 'spam texts vary');
  for (const c of hidden) {
    const p = history.find(p => p.comments.includes(c));
    assert.ok(p.moderation_history.some(m => m.action === 'hide_comment' && m.target_id === c.id && Date.parse(m.at) > Date.parse(c.created_at)));
  }
  assert.ok(history.filter(p => p.pinned_comment_id).length >= 2);
  assert.ok(comments.some(c => c.author_role === 'sponsor'));
  // Comments arrive at different delays after publication, not at fixed intervals.
  const delays = history.filter(p => p.published_at).flatMap(p => p.comments.filter(c => !c.parent_comment_id)
    .map(c => Math.round((Date.parse(c.created_at) - Date.parse(p.published_at)) / 6e4)));
  assert.ok(new Set(delays).size >= delays.length * 0.8);
});

test('sponsored history posts were disclosed and released after their embargo', () => {
  const sponsored = seed.posts.filter(p => p.id.startsWith('post-h-') && p.sponsor_id);
  assert.ok(sponsored.length >= 6);
  for (const p of sponsored) {
    const brief = seed.sponsors.find(s => s.id === p.sponsor_id);
    assert.equal(brief.post_id, p.id);
    assert.equal(p.paid_partnership, true);
    assert.ok(Date.parse(brief.updated_at) <= Date.parse(clock));
    if (p.published_at) assert.ok(Date.parse(p.published_at) >= Date.parse(brief.earliest_publish_at), p.id);
  }
});

test('the full seed cannot be loaded before its latest stored fact', () => {
  const rule = dataset.sources.find(s => s.generation?.parameters?.load_clock).generation.parameters.load_clock;
  assert.equal(rule.default_virtual_now, clock);
  const latest = app.pastFacts(seed).map(x => x.at).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
  assert.equal(rule.minimum_virtual_now, latest);
  for (const early of ['2025-06-01T00:00:00Z', new Date(Date.parse(latest) - 1000).toISOString()])
    assert.throws(() => app.validateSeed({ virtual_now: early, binding }, seed), { code: 'invalid_seed', message: /after the clock/ });
});

test('the dataset loads coherently at any clock in 2025-01-01..2026-12-31', () => {
  const { seedAt } = require('../scripts/history-at.cjs');
  const start = Date.parse('2025-01-01T00:00:00Z'), end = Date.parse('2026-12-31T23:59:59Z');
  let previous = -1;
  for (let t = start; t <= end; t += 3.1 * 864e5) {
    const at = new Date(t).toISOString().replace(/\.\d+Z$/, 'Z'), out = seedAt(at), data = out.data;
    app.validateSeed({ virtual_now: at, binding: out.binding }, data);
    assert.ok(app.pastFacts(data).every(x => Date.parse(x.at) <= t), at);
    assert.ok(data.posts.length >= previous, 'posts only accumulate'); previous = data.posts.length;
    assert.deepEqual(out.binding.objects.reelpulse, data.posts.map(p => p.id));
    assert.equal(out.dataset.expected_counts.records, data.posts.length);
    assert.equal(out.dataset.expected_counts.assets, out.catalog.assets.length);
    const ids = new Set(data.posts.map(p => p.id));
    assert.ok(out.catalog.assets.every(a => a.subjects.length && a.subjects.every(x => ids.has(x.object_id))), at);
    // Posts can share a photo: it is there as soon as the first of them exists.
    const photos = new Map(out.catalog.assets.map(a => [a.asset_id, a.subjects.map(x => x.object_id)]));
    for (const p of data.posts) for (const id of p.asset_ids) assert.ok(photos.get(id)?.includes(p.id), `${at} ${p.id} ${id}`);
    for (const p of data.posts) {
      if (t < Date.parse(clock) && p.status === 'scheduled') assert.ok(Date.parse(p.scheduled_at) > t, `${at} ${p.id}`);
      for (const c of p.comments) if (c.parent_comment_id) assert.ok(p.comments.some(x => x.id === c.parent_comment_id));
    }
  }
  const count = at => seedAt(at).data.posts.length;
  assert.equal(count('2025-01-01T00:00:00Z'), 0);
  assert.ok(count('2025-06-01T00:00:00Z') > 0 && count('2026-01-01T00:00:00Z') > count('2025-06-01T00:00:00Z'));
  assert.deepEqual(seedAt(clock).data, seed);
  assert.throws(() => seedAt('2024-12-31T23:59:59Z'), /covers/);
  // A hidden spam comment is visible until it was hidden.
  const p = seed.posts.find(p => p.id.startsWith('post-h-') && p.comments.some(c => c.hidden));
  const spam = p.comments.find(c => c.hidden), hiddenAt = p.moderation_history.find(m => m.target_id === spam.id).at;
  const between = new Date((Date.parse(spam.created_at) + Date.parse(hiddenAt)) / 2).toISOString();
  assert.equal(seedAt(between).data.posts.find(x => x.id === p.id).comments.find(c => c.id === spam.id).hidden, false);
  assert.equal(seedAt(hiddenAt).data.posts.find(x => x.id === p.id).comments.find(c => c.id === spam.id).hidden, true);
});
