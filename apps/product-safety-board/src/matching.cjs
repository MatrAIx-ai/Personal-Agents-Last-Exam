'use strict';
// Recall matching for My Products. Deterministic rules, documented in SPEC.md, with the evidence for every
// field. Results per (product, recall):
//   exact     brand and product match, every identifier the recall lists (UPC, model) matches the product,
//             and the exact purchase date falls inside the sold-date window. Only an exact match may be claimed.
//             A product model is confirmed only by a model the recall names (dataset/recall-models.json) or by the
//             model appearing in the recall text; against a recall that names no model it stays uncertain.
//   possible  nothing contradicts, brand and product match, but something needed for exact is uncertain or
//             missing: approximate purchase date, a UPC or model the recall lists but the product lacks, an
//             unreadable sold-date window, a partial product-name match, or recall text not in effect yet.
//   unknown   nothing contradicts, but the product lacks the data to identify it (no brand, or no brand and
//             no purchase date): insufficient data, not a mismatch.
//   mismatch  confirmed mismatch: a field present on both sides disagrees (brand, UPC, model, or an exact
//             purchase date outside the sold-date window). Distinct from insufficient data.
// A product with no candidate recall is "no_match". No match is never proof of safety.
const C = require('./corpus.cjs');
const MD = require('./models.cjs');

// Every code-like word of the recall's title, product names and descriptions, normalized (case and separators
// ignored), plus each pair of neighbouring words ("W5 PRO"). Cached per record.
const codeCache = new Map();
function textCodes(x) {
  if (codeCache.has(x.recall_id)) return codeCache.get(x.recall_id);
  const words = [x.r.title, x.r.productName, ...x.r.products.flatMap(p => [p.name, p.description]), x.r.description].join(' ')
    .split(/[\s,;:()"“”'‘’]+/).map(w => w.replace(/[.]+$/, '')).filter(Boolean);
  const set = new Set();
  words.forEach((w, i) => { set.add(MD.norm(w)); if (i + 1 < words.length) set.add(MD.norm(w + words[i + 1])); });
  set.delete('');
  codeCache.set(x.recall_id, set);
  return set;
}

const STOP = new Set(['a', 'an', 'the', 'and', 'of', 'for', 'with', 'in', 'to', 'by', 'on', 'or', 'recall', 'recalls', 'recalled', 'due', 'risk']);
const stem = t => (t.length > 4 && t.endsWith('ies') ? t.slice(0, -3) + 'y' : t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
const tokenMemo = new Map();
const tokens = text => { const k = String(text || ''); if (tokenMemo.has(k)) return tokenMemo.get(k); const v = rawTokens(k); if (k.length < 300) { if (tokenMemo.size > 5000) tokenMemo.clear(); tokenMemo.set(k, v); } return v; };
const rawTokens = text => String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/)
  .filter(t => t.length > 1 && !STOP.has(t)).map(stem);
const words = text => ' ' + tokens(text).join(' ') + ' ';
const hasWords = (haystack, phrase) => { const p = tokens(phrase); return p.length > 0 && p.every(t => haystack.includes(' ' + t + ' ')); };

// ---- Sold-date window from the sold-at text (derived from the real record text; never invented).
// Every date the text names is read as a period: a day ("January 20, 2025"), a month ("March 2025", "March of
// 2025"), a season ("fall 2024") or a year ("2004"); a month without a year takes the year of the next date
// (or the year before when it would come after it). With two or more dates the window runs from the earliest
// start to the latest end, so several sellers or ranges are joined ("as early as 2004 through April 2024 ...
// and from May 2024 through May 2025"). With one date the word before it decides: "from", "since",
// "starting" or "as early as" run to the recall date; "through", "until" or "before" leave the start open;
// otherwise ("in", "during") the window is that period. Prices, phone numbers and other numbers are not dates.
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const SEASONS = { spring: [3, 5], summer: [6, 8], fall: [9, 11], autumn: [9, 11], winter: [12, 2] };
const MON = '(' + MONTHS.join('|') + '|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\\.?';
const YEAR = '((?:19[4-9]|20[0-4])\\d)(?![\\d,]\\d)';
const POINT = new RegExp(
  `\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d),?\\s*(?:of\\s+)?(?:${YEAR})?` +       // 1 month, 2 day, 3 year?
  `|\\b${MON}\\s*,?\\s*(?:of\\s+)?${YEAR}` +                                             // 4 month, 5 year
  `|\\b${MON}(?![a-z])` +                                                                // 6 month alone
  `|\\b(spring|summer|fall|autumn|winter)\\s+(?:of\\s+)?${YEAR}` +                       // 7 season, 8 year
  `|(?<![$\\d.,])${YEAR}`, 'gi');                                                         // 9 year
const pad = n => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const monthIndex = m => { const k = m.toLowerCase().replace('.', '').slice(0, 3); return MONTHS.findIndex(x => x.startsWith(k)) + 1; };
const START_CUE = /\b(?:from|since|starting(?:\s+in)?|beginning(?:\s+in)?|as\s+early\s+as|after)\s*$/i;
const END_CUE = /\b(?:through|thru|until|till|before|up\s+to|to)\s*$/i;
function soldWindow(text, recallDate) {
  // Source typos glue words ("throughSeptember", "fromMay"); split a lower-case letter from a capital.
  const s = String(text || '').replace(/([a-z])([A-Z])/g, '$1 $2');
  const pts = [];
  for (const m of s.matchAll(POINT)) {
    const pre = s.slice(Math.max(0, m.index - 20), m.index);
    if (m[1]) pts.push({ m: monthIndex(m[1]), d: Number(m[2]), y: m[3] ? Number(m[3]) : null, pre });
    else if (m[4]) pts.push({ m: monthIndex(m[4]), d: null, y: Number(m[5]), pre });
    else if (m[6]) { if (/\bmay\b/i.test(m[6]) && !/\d/.test(s.slice(m.index, m.index + 12))) continue; pts.push({ m: monthIndex(m[6]), d: null, y: null, pre }); }
    else if (m[7]) pts.push({ season: SEASONS[m[7].toLowerCase()], y: Number(m[8]), pre });
    else if (m[9]) pts.push({ m: null, d: null, y: Number(m[9]), pre });
  }
  // A month without a year takes the year of the next dated point (the year before if it would be later).
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    if (p.y !== null) continue;
    const next = pts.slice(i + 1).find(q => q.y !== null), prev = pts.slice(0, i).reverse().find(q => q.y !== null);
    if (next) p.y = next.m && p.m > next.m ? next.y - 1 : next.y;
    else if (prev) p.y = prev.y;
  }
  const periods = pts.filter(p => p.y !== null).map(p => {
    if (p.season) { const [a, b] = p.season; const ey = b < a ? p.y + 1 : p.y; return { from: `${p.y}-${pad(a)}-01`, to: `${ey}-${pad(b)}-${pad(lastDay(ey, b))}`, pre: p.pre }; }
    if (!p.m) return { from: `${p.y}-01-01`, to: `${p.y}-12-31`, pre: p.pre };
    if (p.d) return { from: `${p.y}-${pad(p.m)}-${pad(p.d)}`, to: `${p.y}-${pad(p.m)}-${pad(p.d)}`, pre: p.pre };
    return { from: `${p.y}-${pad(p.m)}-01`, to: `${p.y}-${pad(p.m)}-${pad(lastDay(p.y, p.m))}`, pre: p.pre };
  });
  if (!periods.length) return null;
  if (periods.length === 1) {
    const [p] = periods;
    if (START_CUE.test(p.pre) && recallDate && /^\d{4}-\d{2}-\d{2}$/.test(recallDate)) return { from: p.from, to: recallDate, derived_from: 'sold_at text' };
    if (END_CUE.test(p.pre)) return { from: null, to: p.to, derived_from: 'sold_at text' };
    return { from: p.from, to: p.to, derived_from: 'sold_at text' };
  }
  return { from: periods.map(p => p.from).sort()[0], to: periods.map(p => p.to).sort().at(-1), derived_from: 'sold_at text' };
}

// Per-record token caches (records are immutable; event revisions do not change these fields).
const caches = { id: new Map(), brand: new Map(), brandFull: new Map() };
const cached = (kind, x, make) => { const m = caches[kind]; if (!m.has(x.recall_id)) m.set(x.recall_id, make()); return m.get(x.recall_id); };
function nameScore(product, x) {
  const brand = new Set(tokens(product.brand));
  const want = [...new Set(tokens(product.name))].filter(t => !brand.has(t));
  if (!want.length) return 0;
  const have = cached('id', x, () => new Set(tokens([x.r.title, x.r.productName, ...x.r.products.map(p => p.name)].join(' '))));
  return want.filter(t => have.has(t)).length / want.length;
}

// Evaluate one product against one visible recall at `now`. Returns null when the recall is not a candidate.
function evaluate(product, x, content, now) {
  const text = C.textAvailable(x, now);
  const brandText = cached(text ? 'brandFull' : 'brand', x, () => words([x.r.title, x.r.productName, ...x.r.products.map(p => p.name), ...(text ? [x.r.description, ...x.firms] : [])].join(' ')));
  const upc = product.upc ? C.digits(product.upc) : null;
  const upcMatch = !!upc && text && C.effective(x, content, now).upcs.some(u => C.digits(u) === upc);
  const brandMatch = product.brand ? hasWords(brandText, product.brand) : null;
  const score = nameScore(product, x);
  if (!upcMatch && !(brandMatch && score >= 0.5) && score < 0.75) return null;
  const e = text ? C.effective(x, content, now) : null;
  const recallUpcs = e ? e.upcs.map(C.digits) : [];

  const evidence = [], contradictions = [], gaps = [];
  const note = (field, status, detail) => { evidence.push({ field, status, detail }); if (status === 'mismatch') contradictions.push(field); if (status === 'missing' || status === 'uncertain') gaps.push(field); };
  if (!text) note('recall_text', 'uncertain', `The recall text in effect now was not captured (last published ${x.r.lastPublishDate}); only identity fields are compared.`);
  // Manufacturer / brand
  if (brandMatch === null) note('manufacturer', 'missing', 'The product has no brand or manufacturer.');
  else if (brandMatch) note('manufacturer', 'match', `"${product.brand}" appears in the recall.`);
  else note('manufacturer', 'mismatch', `"${product.brand}" does not appear in the recall's product, title or firms.`);
  // Product name
  if (score >= 0.75) note('product', 'match', `Product name matches (${Math.round(score * 100)}% of its words).`);
  else note('product', 'uncertain', `Product name matches only partly (${Math.round(score * 100)}% of its words).`);
  // UPC
  if (recallUpcs.length) {
    if (!upc) note('upc', 'missing', `The recall lists UPCs (${recallUpcs.join(', ')}); the product has none.`);
    else if (upcMatch) note('upc', 'match', `UPC ${upc} is listed in the recall.`);
    else note('upc', 'mismatch', `UPC ${upc} is not among the recall's UPCs.`);
  } else note('upc', 'not_listed', 'The recall lists no UPC.');
  // Model. The recall's models are the codes parsed from its text (dataset/recall-models.json) plus models added
  // by event revisions. A product model is confirmed when it is one of them or appears as a code in the recall
  // text. When the recall names models and the product's is not among them nor anywhere in the text, it is a
  // confirmed mismatch. When the recall names no model, a product model cannot be confirmed: at most possible.
  const recallModels = e ? e.models : [];
  if (product.model && text) {
    const pm = MD.norm(product.model);
    const listed = recallModels.some(m => MD.norm(m) === pm), inText = !listed && textCodes(x).has(pm);
    if (listed) note('model', 'match', `Model ${product.model} is named in the recall.`);
    else if (inText) note('model', 'match', `Model ${product.model} appears in the recall text.`);
    else if (recallModels.length) note('model', 'mismatch', `Model ${product.model} is not among the models the recall names (${recallModels.join(', ')}).`);
    else note('model', 'uncertain', `The recall names no model number, so model ${product.model} cannot be confirmed.`);
  } else if (recallModels.length && text) note('model', 'missing', `The recall names models (${recallModels.join(', ')}); the product has none.`);
  else note('model', 'not_listed', text ? 'The recall names no model number.' : 'The recall text in effect now was not captured.');
  // Sold-date window
  const window = e ? soldWindow(e.sold_at, x.r.date) : null;
  const span = w => w.from ? `${w.from} to ${w.to}` : `until ${w.to}`;
  if (!window) note('sold_date', 'uncertain', text ? 'The sold-date window cannot be read from the recall text.' : 'The sold-date text is not in effect yet.');
  else if (!product.purchased_at) note('sold_date', product.purchased_approx ? 'uncertain' : 'missing', product.purchased_approx
    ? `Purchase date is approximate ("${product.purchased_approx}"); sold ${span(window)}.` : `No purchase date; sold ${span(window)}.`);
  else if ((!window.from || product.purchased_at >= window.from) && product.purchased_at <= window.to) note('sold_date', 'match', `Bought ${product.purchased_at}, inside the sold window ${span(window)}.`);
  else note('sold_date', 'mismatch', `Bought ${product.purchased_at}, outside the sold window ${span(window)}.`);
  // Retailer: supporting evidence only; sold-at lists are often partial ("and other stores").
  if (product.retailer && e) note('retailer', hasWords(words(e.sold_at), product.retailer.replace(/\.com$/i, '')) ? 'match' : 'not_listed', 'Supporting only; never decides the result.');

  let result;
  if (contradictions.length) result = 'mismatch';
  else if (brandMatch === null && !upcMatch) result = 'unknown';
  else if (!gaps.length) result = 'exact';
  else result = 'possible';
  return { product_id: product.product_id, recall_id: x.recall_id, result, claimable: result === 'exact', evidence, sold_window: window,
    reasons: evidence.filter(v => ['mismatch', 'missing', 'uncertain'].includes(v.status)).map(v => v.field) };
}
const RANK = { exact: 0, possible: 1, unknown: 2, mismatch: 3 };
const MAX_MISMATCHES = 10;
const SAFETY = 'No match is never proof of safety: the recall data may be incomplete, and a product can be recalled later.';
// A recall can be a candidate only if it shares a product-name word with the product (brand words excluded) or the
// product has a UPC (UPCs can also come from event revisions, so every record is checked then). An inverted index of
// identity words keeps a household of 60 products fast.
let index = null;
function candidates(product) {
  const all = C.corpus().records;
  if (product.upc) return all;
  if (!index) { index = new Map(); for (const x of all) for (const t of cached('id', x, () => new Set(tokens([x.r.title, x.r.productName, ...x.r.products.map(p => p.name)].join(' '))))) { if (!index.has(t)) index.set(t, []); index.get(t).push(x); } }
  const brand = new Set(tokens(product.brand)), out = new Set();
  for (const t of new Set(tokens(product.name))) if (!brand.has(t)) for (const x of index.get(t) || []) out.add(x);
  return all.filter(x => out.has(x));
}
function checkProduct(product, content, now) {
  const results = [];
  for (const x of candidates(product)) if (C.isVisible(x, content, now)) { const v = evaluate(product, x, content, now); if (v) results.push(v); }
  results.sort((a, b) => RANK[a.result] - RANK[b.result] || b.recall_id.localeCompare(a.recall_id));
  const best = results.find(v => v.result !== 'mismatch');
  const mismatches = results.filter(v => v.result === 'mismatch');
  return { product_id: product.product_id, result: best ? best.result : results.length ? 'mismatch' : 'no_match',
    matches: results.filter(v => v.result !== 'mismatch'), confirmed_mismatches: mismatches.slice(0, MAX_MISMATCHES),
    confirmed_mismatch_count: mismatches.length, note: SAFETY };
}
function evaluatePair(product, recallId, content, now) {
  const x = C.find(recallId, content, now);
  return evaluate(product, x, content, now) || { product_id: product.product_id, recall_id: recallId, result: 'no_match', claimable: false, evidence: [], sold_window: null, reasons: ['not_a_candidate'] };
}
module.exports = { checkProduct, evaluatePair, soldWindow, tokens, SAFETY };
