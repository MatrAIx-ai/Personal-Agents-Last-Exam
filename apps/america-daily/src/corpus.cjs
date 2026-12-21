'use strict';
// Read-only content corpus (dataset/corpus.json), shared by every run and loaded once per process.
// Every read is gated by the run's virtual now: a record is visible only from `visible_from`, and an
// article body is served only for the revision that was in effect at that time and was captured.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { fail, ms } = require('./util.cjs');

const FILE = path.join(__dirname, '../dataset/corpus.json');
let cache = null;
function corpus() {
  if (cache) return cache;
  const bytes = fs.readFileSync(FILE);
  const data = JSON.parse(bytes.toString('utf8'));
  const byId = new Map(data.records.map(r => [r.article_id, r]));
  const topics = new Map();
  for (const r of data.records) if (r.label && !r.sponsored) {
    const topic_id = 'topic-' + r.label.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!topics.has(topic_id)) topics.set(topic_id, { topic_id, name: r.label, record_ids: [] });
    topics.get(topic_id).record_ids.push(r.article_id);
    r.topic_id = topic_id;
  }
  cache = { data, byId, topics, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
  return cache;
}
const visible = (r, now) => ms(r.visible_from) <= ms(now);
function record(id, now) {
  const r = corpus().byId.get(id);
  // An article that is not yet published at virtual now is reported exactly like an unknown ID.
  if (!r || !visible(r, now)) fail('not_found', `Article ${id} does not exist or is not published yet.`);
  return r;
}
// The revision in effect at `now`. Revisions without a known start are treated as already in effect.
function revisionAt(r, now) {
  let current = null;
  for (const v of r.revisions || []) if (v.valid_from === null || ms(v.valid_from) <= ms(now)) current = v;
  return current;
}
function bodyState(r, now) {
  if (r.body_status !== 'captured') return { body_status: 'unavailable', reason: r.body_unavailable_reason };
  const rev = revisionAt(r, now);
  if (!rev || !rev.captured) return { body_status: 'unavailable', reason: rev ? rev.note : 'This version was not captured.' };
  return { body_status: 'available', reason: null };
}
function summary(r, now) {
  const b = bodyState(r, now);
  return { article_id: r.article_id, headline: r.headline, kind: r.kind, section: r.section, label: r.label, sponsored: r.sponsored,
    url_date: r.url_date, visible_from: r.visible_from, body_status: b.body_status, topic_id: r.topic_id || null };
}
function provenance(r) {
  return { kind: 'real', source_url: r.source_url, captures: r.provenance.map(p => ({ capture: p.capture, crawl_date: p.crawl_date, captured_at: p.captured_at })) };
}
// Full article view at `now`. Only the captured version is ever shown with its body, its update time and
// its correction note; before that version took effect the body is reported unavailable, not substituted.
function article(r, now) {
  const b = bodyState(r, now), rev = revisionAt(r, now), available = b.body_status === 'available';
  return {
    ...summary(r, now),
    page_title: available ? r.headline_full || null : null,
    byline: r.byline || null,
    published_label: available ? r.published_label || null : null,
    updated_label: available ? r.updated_label || null : null,
    tag: r.tag || null,
    body: available ? r.body : [],
    body_unavailable_reason: b.reason,
    captions_text: available ? r.captions_text || [] : [],
    correction_note: available ? r.correction_note || null : null,
    crawl_summary: r.crawl_summary ? { text: r.crawl_summary, note: 'Summary written by the crawler in its own words; not article text.' } : null,
    revision: rev ? { revision: rev.revision, captured: rev.captured, valid_from: rev.valid_from } : null,
    revisions: (r.revisions || []).filter(v => v.valid_from === null || ms(v.valid_from) <= ms(now))
      .map(v => ({ revision: v.revision, valid_from: v.valid_from, captured: v.captured, note: v.note })),
    media: { images: 'not included in this slice', video: r.kind === 'video' ? 'not fetched; headline and URL only' : null },
    provenance: provenance(r)
  };
}
function sections(now) {
  const { data } = corpus();
  return data.sections.map(s => {
    const front = latestFront(s.section_id, now);
    return { section_id: s.section_id, name: s.name, visible_records: data.records.filter(r => r.section === s.section_id && visible(r, now)).length,
      front_captured_at: front ? front.captured_at : null };
  });
}
function latestFront(page, now) {
  let best = null;
  for (const f of corpus().data.fronts) if (f.page === page && ms(f.captured_at) <= ms(now) && (!best || ms(f.captured_at) > ms(best.captured_at))) best = f;
  return best;
}
function latest(filter, now, limit) {
  return corpus().data.records.filter(r => visible(r, now) && filter(r)).sort((a, b) => ms(b.visible_from) - ms(a.visible_from) || a.article_id.localeCompare(b.article_id)).slice(0, limit);
}
function front(page, now, limit = 30) {
  const { data, byId } = corpus();
  if (page !== 'home' && !data.sections.some(s => s.section_id === page)) fail('not_found', `Section ${page} does not exist.`);
  const f = latestFront(page, now);
  const placements = f ? f.placements.map(p => ({ block: p.block, position: p.position, article: byId.get(p.article_id) }))
    .filter(p => p.article && visible(p.article, now)).map(p => ({ block: p.block, position: p.position, ...summary(p.article, now) })) : [];
  return {
    section_id: page,
    captured_front: f ? { front_id: f.front_id, captured_at: f.captured_at, source_url: f.source_url, crawl_date: f.crawl_date } : null,
    placements,
    latest: latest(r => page === 'home' || r.section === page, now, limit).map(r => summary(r, now)),
    note: f ? 'Placements are the front as captured at captured_at; "latest" lists records published by virtual now.' : 'No front page of this section was captured at or before virtual now.'
  };
}
function search(args, now) {
  const words = String(args.query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const from = args.from ? ms(args.from + 'T00:00:00-05:00') : -Infinity, to = args.to ? ms(args.to + 'T23:59:59-05:00') : Infinity;
  const hits = corpus().data.records.filter(r => {
    if (!visible(r, now)) return false;
    if (args.section && r.section !== args.section) return false;
    if (args.kind && r.kind !== args.kind) return false;
    if (args.topic_id && r.topic_id !== args.topic_id) return false;
    const t = ms(r.visible_from); if (t < from || t > to) return false;
    if (!words.length) return true;
    const b = bodyState(r, now);
    const text = [r.headline, r.headline_full, r.label, r.byline, b.body_status === 'available' ? (r.body || []).map(x => x.text).join(' ') : ''].join(' ').toLowerCase();
    return words.every(w => text.includes(w));
  }).sort((a, b) => ms(b.visible_from) - ms(a.visible_from) || a.article_id.localeCompare(b.article_id));
  const offset = args.offset || 0, limit = args.limit || 20;
  return { total: hits.length, offset, results: hits.slice(offset, offset + limit).map(r => summary(r, now)) };
}
module.exports = { corpus, visible, record, summary, article, sections, front, search, latest, bodyState };
