'use strict';
// Read-only recall corpus: dataset/recalls.json is the single source of truth, loaded once per process and
// shared by every run. Nothing here writes. Every read is gated by the run's virtual now and by the run's
// content overlay (held-back recalls and event revisions stored in the account data under `content`).
//
// Time rules (see SPEC.md):
// - A recall is visible from the end of its RecallDate in US Eastern time (the latest moment a date-only
//   publish date can mean). A held-back recall is hidden until a psb.recall.publish event releases it.
// - The detail text of a record whose LastPublishDate is later than its RecallDate is the version last
//   published on LastPublishDate; the earlier text was not captured (historyUnavailable). Before the end of
//   LastPublishDate those fields are reported unavailable instead of showing later information.
// - Event revisions (recall updates, expansions, remedy changes) apply only from their event time.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { fail, ms, endOfDayET } = require('./util.cjs');

const FILE = path.join(__dirname, '../dataset/recalls.json');
const POOL = path.join(__dirname, '../dataset/image-pool.json');
const MODELS = path.join(__dirname, '../dataset/recall-models.json');
const DATASET_ID = 'product-safety-board-cpsc-2025-2026';
const recallId = number => 'psb-rcl-' + number;
const categoryId = id => 'psb-cat-' + id;
const digits = v => String(v || '').replace(/\D/g, '');
// Lower case, with apostrophes (straight or curly) and accents dropped, so "children's" and "children’s" read alike.
const lower = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘`´]/g, '');
const normModel = v => lower(v).replace(/[^a-z0-9]/g, '');

let cache = null;
function corpus() {
  if (cache) return cache;
  const bytes = fs.readFileSync(FILE);
  const raw = JSON.parse(bytes.toString('utf8'));
  // Photos are found by pool key, or by the URL they were served at (scripts/import-images.cjs adds by URL).
  const entries = JSON.parse(fs.readFileSync(POOL, 'utf8')).images;
  const pool = new Map([...entries.map(i => [i.poolKey, i]), ...entries.map(i => ['url:' + i.sourceUrl, i])]);
  // Model numbers parsed from each record's text at build time (scripts/build-models.cjs).
  const parsed = new Map(JSON.parse(fs.readFileSync(MODELS, 'utf8')).recalls.map(m => [m.recall_id, m]));
  const records = raw.recalls.map(r => {
    const visible_from = endOfDayET(r.date);
    const text_from = r.historyUnavailable && r.lastPublishDate > r.date ? endOfDayET(r.lastPublishDate) : visible_from;
    const firms = [...r.manufacturers, ...r.importers, ...r.distributors, ...r.extraRetailers];
    return {
      recall_id: recallId(r.recallNumberRaw), r, visible_from, text_from, visible_ms: ms(visible_from), text_ms: ms(text_from), firms,
      category_id: r.categoryId ? categoryId(r.categoryId) : null,
      identity_text: lower([r.title, r.productName, ...r.products.map(p => p.name), r.number, r.recallNumberRaw].join(' ')),
      detail_text: lower([r.description, r.hazard, r.remedy, r.soldAt, ...firms, ...r.countries, ...r.products.map(p => p.description)].join(' ')),
      firm_text: lower([r.title, ...firms].join(' ')),
      upcs: r.upcs.map(digits),
      models: [...new Set([...r.models, ...(parsed.get(recallId(r.recallNumberRaw))?.models || [])])],
      model_parse: parsed.get(recallId(r.recallNumberRaw))?.method || 'none'
    };
  });
  const byId = new Map(records.map(x => [x.recall_id, x]));
  const categories = new Map();
  for (const x of records) if (x.category_id && !categories.has(x.category_id)) categories.set(x.category_id, { category_id: x.category_id, name: x.r.productType, source_category_id: x.r.categoryId });
  cache = { raw, records, byId, pool, categories, dataset_id: DATASET_ID, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
  return cache;
}

// Run content overlay helpers. `content` lives in the account data so it is reset with the run.
const heldBack = (content, id) => content.held_back.includes(id);
const release = (content, id) => content.released.find(x => x.recall_id === id) || null;
function visibleFrom(x, content) {
  if (heldBack(content, x.recall_id)) { const rel = release(content, x.recall_id); return rel ? rel.at : null; }
  return x.visible_from;
}
function isVisible(x, content, now) { const from = visibleFrom(x, content); return from !== null && ms(from) <= ms(now); }
const textAvailable = (x, now) => x.text_ms <= ms(now);
// Event revisions in effect at `now`, oldest first.
const revisionsAt = (content, id, now) => content.revisions.filter(v => v.recall_id === id && ms(v.at) <= ms(now));

function find(id, content, now) {
  const x = corpus().byId.get(id);
  // A recall that is not public at virtual now is reported exactly like an unknown ID.
  if (!x || !isVisible(x, content, now)) fail('not_found', `Recall ${id} does not exist or is not published at the current time.`);
  return x;
}
function image(im) {
  const entry = (im.poolKey && corpus().pool.get(im.poolKey)) || (im.sourceUrl && corpus().pool.get('url:' + im.sourceUrl)) || null;
  return { caption: im.caption, source_url: im.sourceUrl, pool_key: im.poolKey || null, available: !!entry,
    file: entry ? 'dataset/' + entry.file : null, unavailable_reason: entry ? null : im.placeholderReason || 'Photo file not in the image pool.' };
}
// Current detail values at `now`: the corpus text, then each event revision in order.
function effective(x, content, now) {
  const r = x.r, revs = revisionsAt(content, x.recall_id, now);
  const v = { remedy: r.remedy, remedy_options: [...r.remedyOptions], units: r.units, upcs: [...r.upcs], models: [...x.models], sold_at: r.soldAt };
  for (const rev of revs) {
    const c = rev.changes;
    if (c.remedy !== undefined) v.remedy = c.remedy;
    if (c.remedy_options) v.remedy_options = [...c.remedy_options];
    if (c.units !== undefined) v.units = c.units;
    if (c.add_upcs) v.upcs = [...new Set([...v.upcs, ...c.add_upcs])];
    if (c.add_models) v.models = [...new Set([...v.models, ...c.add_models])];
    if (c.sold_at !== undefined) v.sold_at = c.sold_at;
  }
  return { ...v, revisions: revs };
}
function summary(x, content, now) {
  const r = x.r, text = textAvailable(x, now), first = r.images[0];
  return {
    recall_id: x.recall_id, recall_number: r.number, date: r.date, last_publish_date: r.lastPublishDate, visible_from: visibleFrom(x, content),
    title: r.title, product_name: r.productName, product_type: r.productType || null, category_id: x.category_id,
    hazard: text ? r.hazard : null, remedy_options: text ? effective(x, content, now).remedy_options : [],
    text_status: text ? 'available' : 'unavailable', image: first ? image(first) : null
  };
}
const UNAVAILABLE = 'Only the version last published on %s was captured; the text in effect at the current time was not captured, so it is not shown.';
// Oddities of the source record, shown as filed with a neutral note (review #24): nothing is moved or filled in.
const HAZARD_WORDS = /\b(?:posing|pose|poses|hazard|risk of)\b/i;
function sourceNotes(r, e) {
  const notes = [];
  if (!String(r.hazard || '').trim()) {
    notes.push(HAZARD_WORDS.test(e.remedy || '')
      ? { field: 'hazard', note: 'The source record has no separate hazard statement; the hazard is described in the text filed under remedy details.' }
      : { field: 'hazard', note: 'The source record has no separate hazard statement.' });
  }
  for (const o of e.remedy_options) {
    if (o.length < 3) notes.push({ field: 'remedy_options', note: `The source record lists this remedy option only as "${o}". See the remedy details.` });
    else if (o.length > 60) notes.push({ field: 'remedy_options', note: 'The source record files the remedy text as its remedy option; it is shown under remedy options as filed.' });
  }
  return notes;
}
function detail(x, content, now) {
  const r = x.r, text = textAvailable(x, now), e = effective(x, content, now);
  const gated = value => text ? value : null;
  return {
    ...summary(x, content, now),
    text_unavailable_reason: text ? null : UNAVAILABLE.replace('%s', r.lastPublishDate),
    history_unavailable: r.historyUnavailable,
    products: r.products.map(p => ({ name: p.name, description: gated(p.description || null), model: p.model, type: p.type || null, units: gated(p.numberOfUnits || null) })),
    description: gated(r.description), hazard: gated(r.hazard), remedy: gated(e.remedy), remedy_options: text ? e.remedy_options : [],
    units: gated(e.units), injuries: gated(r.injuries), sold_at_label: r.soldAtLabel || null, sold_at: gated(e.sold_at),
    retailers: gated(r.extraRetailers), importers: gated(r.importers), distributors: gated(r.distributors), manufacturers: gated(r.manufacturers),
    manufactured_in: gated([...new Set(r.countries)]), upcs: text ? e.upcs : [], models: text ? e.models : [],
    models_source: text ? (x.model_parse === 'none' && !e.revisions.some(v => (v.changes.add_models || []).length) ? 'none named' : 'parsed from the recall text') : null,
    contact: gated({ text: r.contact, website: r.contactWebsite, email: r.contactEmail, phone: r.contactPhone }),
    joint_recalls: gated(r.inconjunctions), images: r.images.map(image),
    revisions: e.revisions.map(v => ({ revision_id: v.revision_id, at: v.at, kind: v.kind, note: v.note, origin: v.origin, source_recall_id: v.source_recall_id || null })),
    source_notes: text ? sourceNotes(r, e) : [],
    source: { kind: 'real', source_url: r.sourceUrl, source_recall_id: r.id, crawled_at: r.provenance.crawledAt, source_file: 'dataset/' + r.provenance.sourceFile }
  };
}
function categories(content, now) {
  const counts = new Map();
  let uncategorized = 0;
  for (const x of corpus().records) if (isVisible(x, content, now)) { if (x.category_id) counts.set(x.category_id, (counts.get(x.category_id) || 0) + 1); else uncategorized++; }
  const list = [...corpus().categories.values()].filter(c => counts.has(c.category_id)).map(c => ({ ...c, visible_recalls: counts.get(c.category_id) }))
    .sort((a, b) => b.visible_recalls - a.visible_recalls || a.name.localeCompare(b.name));
  return { categories: list, uncategorized_visible_recalls: uncategorized, note: 'Category comes from the source record; most 2025 records carry none and are counted as uncategorized.' };
}
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function search(args, content, now) {
  const words = lower(args.query).split(/\s+/).filter(Boolean);
  const has = (text, value) => lower(value).split(/\s+/).filter(Boolean).every(w => text.includes(w));
  if (args.date_from && args.date_to && args.date_from > args.date_to) fail('invalid_arguments', 'date_from is after date_to.');
  const upc = args.upc ? digits(args.upc) : null;
  const model = args.model ? lower(args.model).trim() : null;
  const modelRe = model ? new RegExp('(^|[^a-z0-9])' + model.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])') : null;
  const hits = corpus().records.filter(x => {
    if (!isVisible(x, content, now)) return false;
    const r = x.r, text = textAvailable(x, now);
    if (args.date_from && r.date < args.date_from) return false;
    if (args.date_to && r.date > args.date_to) return false;
    if (args.category_id && x.category_id !== args.category_id) return false;
    if (args.product && !has(x.identity_text, args.product)) return false;
    // Fields below come from the detail text, so they only match once that text is in effect.
    if (args.manufacturer && !(text ? has(x.firm_text, args.manufacturer) : has(lower(r.title), args.manufacturer))) return false;
    if (args.hazard && !(text && has(lower(r.hazard), args.hazard))) return false;
    if (upc && !(text && effective(x, content, now).upcs.map(digits).includes(upc))) return false;
    if (modelRe) {
      const e = text ? effective(x, content, now) : null;
      const structured = e ? e.models.some(m => normModel(m) === normModel(model)) : false;
      if (!structured && !(text && modelRe.test(lower([r.title, r.description, ...r.products.map(p => p.description)].join(' '))))) return false;
    }
    if (words.length) {
      // The query box also takes a UPC (digits, separators ignored) or a model number (case and separators ignored).
      const q = lower(args.query).trim(), qDigits = digits(q), qModel = normModel(q);
      const upcHit = text && /^[0-9 -]+$/.test(q) && qDigits.length >= 8 && effective(x, content, now).upcs.some(u => digits(u) === qDigits);
      const modelHit = text && qModel.length >= 3 && /\d/.test(qModel) && effective(x, content, now).models.some(m => normModel(m) === qModel);
      const all = x.identity_text + ' ' + (text ? x.detail_text : '');
      if (!upcHit && !modelHit && !words.every(w => all.includes(w))) return false;
    }
    return true;
  });
  const dir = args.sort === 'date_asc' ? 1 : -1;
  hits.sort((a, b) => dir * (a.r.date.localeCompare(b.r.date) || a.r.id - b.r.id));
  const offset = args.offset || 0, limit = args.limit || 20;
  const out = { total: hits.length, offset, limit, results: hits.slice(offset, offset + limit).map(x => summary(x, content, now)) };
  if (model) out.note = 'Model numbers are read from the recall text (no source record has a separate model field); the search also matches the model as a whole word in the title or description.';
  return out;
}
module.exports = { corpus, recallId, digits, find, isVisible, visibleFrom, textAvailable, summary, detail, effective, categories, search, image, DATE_RE };
