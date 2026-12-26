#!/usr/bin/env node
'use strict';
// Builds dataset/corpus.json from the local crawl material. Inputs (not shipped in the package):
//   --ts-dataset FILE   JSON of the Dec 6, 2026 parse (fronts, placements, 8 full article bodies) taken
//                        from the earlier mirror's dataset.ts; every body paragraph was checked against
//                        articles-full-text.md (269 of 269 paragraphs found verbatim).
//   --sitemap-rows FILE  JSON from scripts/extract-sitemap-links.py: per sitemap day page (Dec 7 to 14),
//                        every link annotation with the headline text under it, in page order.
//   --slice FILE         dated-slice-2026-12-07-to-14.md (Dec 14 homepage order and the 6 article samples).
// Usage: node scripts/build-dataset.cjs --ts-dataset A --sitemap-rows B --slice C [--out dataset/corpus.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
for (const k of ['ts-dataset', 'sitemap-rows', 'slice']) if (!args[k]) { console.error('Missing --' + k); process.exit(2); }
const out = path.resolve(args.out || path.join(__dirname, '../dataset/corpus.json'));
const ts = JSON.parse(fs.readFileSync(args['ts-dataset'], 'utf8'));
const sitemap = JSON.parse(fs.readFileSync(args['sitemap-rows'], 'utf8'));
const slice = fs.readFileSync(args.slice, 'utf8');

const ET = '-05:00'; // Eastern Standard Time applies to every date in this slice.
const MONTHS = { 'Jan.': 1, 'Feb.': 2, 'March': 3, 'April': 4, 'May': 5, 'June': 6, 'July': 7, 'Aug.': 8, 'Sept.': 9, 'Oct.': 10, 'Nov.': 11, 'Dec.': 12 };
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d, h = 0, mi = 0, s = 0) => `${y}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s)}${ET}`;
const endOfDay = (y, m, d) => iso(y, m, d, 23, 59, 59);
const ms = t => Date.parse(t);
const minTime = (...xs) => xs.filter(Boolean).sort((a, b) => ms(a) - ms(b))[0] || null;
function clock(h, mi, ap) { h = Number(h) % 12; if (ap.startsWith('p')) h += 12; return [h, Number(mi)]; }
// "10:16 p.m. ET Dec. 5" (card) or "Dec. 5, 2026, 10:16 p.m. ET" (article) or "Dec. 3, 2026" (date only).
function parseTime(text, year = 2026) {
  if (!text) return null;
  let m = text.match(/(\d{1,2}):(\d{2}) ([ap])\.m\. ET (\w+\.?) (\d{1,2})/);
  if (m && MONTHS[m[4]]) { const [h, mi] = clock(m[1], m[2], m[3]); return { at: iso(year, MONTHS[m[4]], Number(m[5]), h, mi), exact: true }; }
  m = text.match(/(\w+\.?) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}) ([ap])\.m\. ET/);
  if (m && MONTHS[m[1]]) { const [h, mi] = clock(m[4], m[5], m[6]); return { at: iso(Number(m[3]), MONTHS[m[1]], Number(m[2]), h, mi), exact: true }; }
  m = text.match(/^(\w+\.?) (\d{1,2}), (\d{4})$/);
  if (m && MONTHS[m[1]]) return { at: endOfDay(Number(m[3]), MONTHS[m[1]], Number(m[2])), exact: false, date: `${m[3]}-${pad(MONTHS[m[1]])}-${pad(m[2])}` };
  return null;
}
function canonical(url) { const u = new URL(url); u.hash = ''; u.search = ''; return u.toString(); }
const idFor = url => 'ad-art-' + crypto.createHash('sha1').update(canonical(url)).digest('hex').slice(0, 10);
function urlInfo(url) {
  const p = new URL(url).pathname.split('/').filter(Boolean);
  const kind = p[0] === 'videos' ? 'video' : p[0] === 'picture-gallery' ? 'gallery' : p[0] === 'story' ? 'story' : 'other';
  const di = p.findIndex(x => /^20\d\d$/.test(x));
  const urlDate = di > 0 && /^\d\d$/.test(p[di + 1]) && /^\d\d$/.test(p[di + 2]) ? `${p[di]}-${p[di + 1]}-${p[di + 2]}` : null;
  const seg = p[1] || 'other', sub = p[2] && !/^20\d\d$/.test(p[2]) ? p[2] : null;
  let section = seg;
  if (seg === 'news') section = sub === 'politics' ? 'politics' : sub === 'weather' ? 'weather' : 'us';
  if (!['us', 'politics', 'sports', 'entertainment', 'life', 'money', 'travel', 'opinion', 'weather'].includes(section)) section = 'more';
  return { kind, urlDate, section, path_section: [seg, sub].filter(Boolean).join('/') };
}
const records = new Map();
function upsert(url, fields, provenance) {
  if (!/^https:\/\/www\.usatoday\.com\//.test(url)) return null;
  const key = canonical(url), info = urlInfo(key);
  let r = records.get(key);
  if (!r) {
    r = { article_id: idFor(key), source_url: key, kind: info.kind, section: info.section, path_section: info.path_section, url_date: info.urlDate,
      headline: null, label: null, sponsored: false, visible_from: null, card_time: null, body_status: 'unavailable',
      body_unavailable_reason: 'Headline and URL only: the article page was not fetched in this slice.', provenance: [] };
    records.set(key, r);
  }
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null && (r[k] === null || r[k] === undefined || k === 'headline_full')) r[k] = v;
  if (fields.visible_from) r.visible_from = minTime(r.visible_from, fields.visible_from);
  r.provenance.push({ kind: 'real', ...provenance });
  return r;
}

// 1. Dec 6, 2026 home and 9 section fronts.
const DEC6 = '2026-12-06T10:15:00Z', DEC6_DAY = '2026-12-06';
const tsByUrl = new Map(ts.articles.map(a => [canonical(a.sourceUrl), a]));
const fronts = [];
const pages = [...new Set(ts.placements.map(p => p.page))];
for (const page of pages) {
  const placements = [];
  for (const p of ts.placements.filter(x => x.page === page)) {
    const a = tsByUrl.get(canonical(p.url)) || {};
    const card = parseTime(a.timestamp);
    const info = urlInfo(p.url);
    const urlBound = info.urlDate ? endOfDay(...info.urlDate.split('-').map(Number)) : null;
    const r = upsert(p.url, { headline: a.headline || null, label: a.label || null, sponsored: !!a.sponsored, card_time: card?.at || null,
      visible_from: minTime(card?.at, urlBound, DEC6) }, { capture: 'front-2026-12-06', page, block: p.block, position: p.position, captured_at: DEC6, crawl_date: DEC6_DAY });
    if (r) placements.push({ block: p.block, position: p.position, article_id: r.article_id });
  }
  fronts.push({ front_id: page + '-2026-12-06', page, captured_at: DEC6, crawl_date: DEC6_DAY, source_url: page === 'home' ? 'https://www.usatoday.com/' : `https://www.usatoday.com/${page === 'us' ? 'news/nation' : page}/`, placements });
}
// Front-page items that had no placement (the parse lists them as articles) keep their capture.
for (const a of ts.articles) if (!records.has(canonical(a.sourceUrl))) {
  const card = parseTime(a.timestamp); upsert(a.sourceUrl, { headline: a.headline, label: a.label, sponsored: !!a.sponsored, card_time: card?.at || null, visible_from: minTime(card?.at, DEC6) }, { capture: 'front-2026-12-06', page: 'home', captured_at: DEC6, crawl_date: DEC6_DAY });
}

// 2. The 8 full articles read on Dec 6. Time-correct versions: only the captured version has a body.
for (const a of ts.articles.filter(a => a.body)) {
  const r = records.get(canonical(a.sourceUrl));
  const pub = parseTime(a.published), upd = parseTime(a.updated), card = parseTime(a.timestamp);
  const capturedVersionAt = (upd || pub).at;
  // Earliest time the story is known to exist: an exact publish time, else the end of the publish date,
  // else the captured version time. Never earlier than what the capture proves.
  const visible = minTime(pub?.at, upd?.at, card?.at);
  r.visible_from = visible;
  Object.assign(r, { headline_full: a.fullHeadline, byline: a.byline || null, published_label: a.published || null, updated_label: a.updated || null,
    tag: a.tag || null, dek: a.dek || null, captions_text: a.captions || [], correction_note: a.correction ? a.correction.replace(/^“|”$/g, '') : null,
    body_status: 'captured', body_unavailable_reason: null, body: a.body.map(b => ({ type: b.t === 'h' ? 'heading' : 'paragraph', text: b.text })) });
  r.revisions = [];
  if (ms(visible) < ms(capturedVersionAt) || r.correction_note)
    r.revisions.push({ revision: 1, valid_from: ms(visible) < ms(capturedVersionAt) ? visible : null, valid_to: capturedVersionAt, captured: false,
      note: r.correction_note ? 'Earlier version referred to by the correction note; its text was not captured.' : 'Version before the shown update; its text was not captured.' });
  r.revisions.push({ revision: r.revisions.length + 1, valid_from: capturedVersionAt, valid_to: null, captured: true, note: 'Version read on Dec 6, 2026.' });
  r.provenance.push({ kind: 'real', capture: 'article-2026-12-06', captured_at: DEC6, crawl_date: DEC6_DAY });
}

// 3. Sitemap day pages Dec 7 to 14 (every story, video and gallery link, in page order).
const sitemapDays = [];
for (const [day, rows] of Object.entries(sitemap).sort()) {
  const date = '2026-12-' + day, dayEnd = endOfDay(2026, 12, Number(day)), url = `https://www.usatoday.com/sitemap/2026/december/${Number(day)}/`;
  const seen = new Set(); let n = 0; const counts = { story: 0, video: 0, gallery: 0 };
  for (const row of rows) {
    const key = canonical(row.uri); if (seen.has(key)) continue; seen.add(key);
    const info = urlInfo(key); if (!counts.hasOwnProperty(info.kind)) continue; counts[info.kind]++;
    const urlBound = info.urlDate ? endOfDay(...info.urlDate.split('-').map(Number)) : null;
    upsert(row.uri, { headline: row.text || null, visible_from: minTime(dayEnd, urlBound) }, { capture: 'sitemap-' + date, page: url, position: ++n, captured_at: '2026-12-15T06:27:00Z', crawl_date: '2026-12-14' });
  }
  sitemapDays.push({ date, source_url: url, story_links: counts.story, video_links: counts.video, gallery_links: counts.gallery, crawl_date: '2026-12-14' });
}

// 4. Dec 14, 2026 homepage (19 numbered items in shown order) and the 6 opened articles.
const DEC14 = '2026-12-15T06:27:00Z', home14 = [];
for (const line of slice.split('\n')) {
  const m = line.match(/^(\d+)\. “(.+?)” \u2014 (.+?) \u2014 (https:\/\/\S+)$/); if (!m) continue;
  const parts = m[3].split(' \u2014 '), label = parts[0].replace(/ \(video\)$/, ''), card = parseTime(parts[1] || '');
  const r = upsert(m[4], { headline: m[2], label, card_time: card?.at || null, visible_from: minTime(card?.at, DEC14) }, { capture: 'front-2026-12-14', page: 'home', position: Number(m[1]), captured_at: DEC14, crawl_date: '2026-12-14' });
  if (r) home14.push({ block: Number(m[1]) <= 7 ? 'Top stories' : 'More Top Stories', position: Number(m[1]), article_id: r.article_id });
}
fronts.push({ front_id: 'home-2026-12-14', page: 'home', captured_at: DEC14, crawl_date: '2026-12-14', source_url: 'https://www.usatoday.com/', placements: home14 });
const samples = slice.split('## Article samples')[1].split(/\n(?=\d\. )/).slice(1);
for (const s of samples) {
  const url = (s.match(/https:\/\/www\.usatoday\.com\/story\/\S+?\/\d{8,}\//) || [])[0]; if (!url) continue;
  const title = (s.match(/\(page title: “(.+?)”\)/) || [])[1] || null;
  const byline = (s.match(/Byline: (.+?)\. Time/) || [])[1] || null;
  const summary = (s.match(/Summary: (.+)/) || [])[1] || null;
  const r = records.get(canonical(url));
  Object.assign(r, { headline_full: title, byline, crawl_summary: summary, body_status: 'unavailable',
    body_unavailable_reason: 'Opened on Dec 14, 2026, but only metadata and a summary written by the crawler were recorded; the article text was not stored.' });
  r.provenance.push({ kind: 'real', capture: 'article-sample-2026-12-14', captured_at: DEC14, crawl_date: '2026-12-14' });
}

// 5. Subscription plans and terms recorded on Dec 6, 2026 (subscription.md).
const plans = [
  { plan_id: 'plan-digital-annual', name: 'Digital, pay annually', price_minor: 8900, currency: 'USD', period: { unit: 'year', count: 1 }, list_price_minor: 19500,
    intro: null, includes: ['Daily digital access', 'Android and iOS apps', 'Subscriber-exclusive content', 'Shareable digital subscription', 'eNewspaper'],
    as_shown: '$89.00/year (list $195). BEST VALUE: Save over 50% compared to the $14.99 every 4 week plan.' },
  { plan_id: 'plan-digital-monthly', name: 'Digital, pay monthly', price_minor: 1499, currency: 'USD', period: { unit: 'week', count: 4 },
    intro: { price_minor: 100, period: { unit: 'week', count: 4 }, new_customers_only: true }, includes: ['Daily digital access', 'Android and iOS apps', 'Subscriber-exclusive content', 'Shareable digital subscription', 'eNewspaper'],
    as_shown: '$1 for the first 4 weeks, then $14.99 every 4 weeks.' },
  { plan_id: 'plan-digital-print-weekday', name: 'Digital + Print, Monday to Friday', price_minor: 230, currency: 'USD', period: { unit: 'week', count: 1 },
    intro: null, includes: ['Daily digital access', 'Android and iOS apps', 'Subscriber-exclusive content', 'Shareable digital subscription', 'eNewspaper', 'Print delivery Monday to Friday', 'Digital Crossword'],
    as_shown: '$2.30/week, no introductory price shown.', note: 'Only the weekly price is published; this slice bills it weekly. The real billing cadence was not recorded.' }
];
const terms = { source_url: 'https://cm.usatoday.com/about-your-subscription', crawl_date: DEC6_DAY,
  rules: ['Auto-renews at the indicated rates, subject to future price increases, with advance notice before a higher-rate renewal; cancel anytime before the renewal date.',
    'No refunds for subscriptions cancelled after the initial billing/payment (print subscriptions may get a credit or pro-rated refund).',
    'Offers are new-customer only, one introductory offer per customer.', 'Prices exclude sales tax; a payment-processing service fee may be charged.'] };

const list = [...records.values()].filter(r => r.headline || r.headline_full).sort((a, b) => ms(a.visible_from) - ms(b.visible_from) || a.article_id.localeCompare(b.article_id));
for (const r of list) { if (!r.headline) r.headline = r.headline_full; if (!r.revisions) r.revisions = []; }
const sectionNames = { us: 'U.S.', politics: 'Politics', sports: 'Sports', entertainment: 'Entertainment', life: 'Life', money: 'Money', travel: 'Travel', opinion: 'Opinion', weather: 'Weather', more: 'More' };
const corpus = {
  schema: 'america-daily.corpus.v1', dataset_id: 'america-daily-dated-slice-2026-12', window: { from: '2026-12-06', to: '2026-12-14' },
  note: 'Dated snapshot only. The proposal window 2025-01-01 to 2026-12-31 is not covered.',
  sections: Object.entries(sectionNames).map(([section_id, name]) => ({ section_id, name, front_captured: fronts.some(f => f.page === section_id) })),
  fronts, sitemap_days: sitemapDays, plans, terms, records: list,
  counts: { records: list.length, full_text: list.filter(r => r.body_status === 'captured').length, by_kind: list.reduce((o, r) => (o[r.kind] = (o[r.kind] || 0) + 1, o), {}),
    by_section: list.reduce((o, r) => (o[r.section] = (o[r.section] || 0) + 1, o), {}), fronts: fronts.length, placements: fronts.reduce((n, f) => n + f.placements.length, 0) }
};
fs.writeFileSync(out, JSON.stringify(corpus) + '\n');
console.log(JSON.stringify(corpus.counts), 'sitemap', JSON.stringify(sitemapDays.map(d => d.story_links)));
