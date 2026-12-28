'use strict';
// News releases and product safety warnings: read-only content from dataset/news.json, gated by virtual time like
// recalls (visible from the end of the item date in US Eastern time) and by the run overlay (items held back until a
// psb.news.publish event). The slot ships empty until real items are imported with scripts/import-news.cjs; then
// every tool answers with an empty result and the reason, never with invented items.
const fs = require('node:fs'), path = require('node:path');
const { fail, ms, endOfDayET } = require('./util.cjs');

const FILE = path.join(__dirname, '../dataset/news.json');
let cache = null;
function dataset(raw) {
  if (cache && !raw) return cache;
  raw = raw || JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const items = raw.items.map(i => ({ ...i, visible_from: endOfDayET(i.date) }));
  cache = { raw, items, byId: new Map(items.map(i => [i.item_id, i])), status: items.length ? 'loaded' : 'empty', reason: raw._provenance.reason };
  return cache;
}
const lower = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘`´]/g, '');
const KIND_WORD = { news: 'news release', warning: 'product safety warning' };
function visibleFrom(item, content) {
  if (content.news_held_back.includes(item.item_id)) { const r = content.news_released.find(x => x.item_id === item.item_id); return r ? r.at : null; }
  return item.visible_from;
}
const isVisible = (item, content, now) => { const f = visibleFrom(item, content); return f !== null && ms(f) <= ms(now); };
const summary = (i, content) => ({ item_id: i.item_id, kind: i.kind, title: i.title, date: i.date, visible_from: visibleFrom(i, content), categories: i.categories, recall_ids: i.recall_ids,
  excerpt: String(i.body || '').slice(0, 280) });
const detail = (i, content) => ({ ...summary(i, content), body: i.body, hazard: i.hazard || null, source: { kind: 'real', source_url: i.url, crawled_at: i.crawled_at || null } });
function datasetNote(kind) {
  const d = dataset();
  return d.status === 'empty' ? `No ${KIND_WORD[kind]}s are in this package yet: ${d.reason}` : null;
}
function search(kind, args, content, now) {
  if (args.date_from && args.date_to && args.date_from > args.date_to) fail('invalid_arguments', 'The start date is after the end date.');
  const words = lower(args.query).split(/\s+/).filter(Boolean);
  const hits = dataset().items.filter(i => i.kind === kind && isVisible(i, content, now)
    && (!args.category_id || i.categories.includes(args.category_id))
    && (!args.date_from || i.date >= args.date_from) && (!args.date_to || i.date <= args.date_to)
    && words.every(w => lower(i.title + ' ' + i.body + ' ' + (i.hazard || '')).includes(w)));
  hits.sort((a, b) => (args.sort === 'date_asc' ? 1 : -1) * (a.date.localeCompare(b.date) || a.item_id.localeCompare(b.item_id)));
  const offset = args.offset || 0, limit = args.limit || 20;
  return { total: hits.length, offset, limit, results: hits.slice(offset, offset + limit).map(i => summary(i, content)), dataset_status: dataset().status, note: datasetNote(kind) };
}
function get(kind, id, content, now) {
  const i = dataset().byId.get(id);
  if (!i || i.kind !== kind || !isVisible(i, content, now)) fail('not_found', `${KIND_WORD[kind][0].toUpperCase() + KIND_WORD[kind].slice(1)} ${id} does not exist or is not published at the current time.` + (datasetNote(kind) ? ' ' + datasetNote(kind) : ''));
  return { item: detail(i, content), dataset_status: dataset().status };
}
// Tests only: use another news file (the output of scripts/import-news.cjs run on a test input), or null to go
// back to dataset/news.json.
function useFile(file) { cache = null; if (file) dataset(JSON.parse(fs.readFileSync(file, 'utf8'))); }
module.exports = { useFile, dataset, isVisible, visibleFrom, search, get, summary, KIND_WORD, lower };
