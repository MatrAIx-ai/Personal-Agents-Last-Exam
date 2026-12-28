'use strict';
// Recall matching for My Products. Deterministic rules, documented in SPEC.md, with the evidence for every
// field. Results per (product, recall):
//   exact     brand and product match, every identifier the recall lists (UPC, model) matches the product,
//             and the exact purchase date falls inside the sold-date window. Only an exact match may be claimed.
//   possible  nothing contradicts, brand and product match, but something needed for exact is uncertain or
//             missing: approximate purchase date, a UPC or model the recall lists but the product lacks, an
//             unreadable sold-date window, a partial product-name match, or recall text not in effect yet.
//   unknown   nothing contradicts, but the product lacks the data to identify it (no brand, or no brand and
//             no purchase date): insufficient data, not a mismatch.
//   mismatch  confirmed mismatch: a field present on both sides disagrees (brand, UPC, model, or an exact
//             purchase date outside the sold-date window). Distinct from insufficient data.
// A product with no candidate recall is "no_match". No match is never proof of safety.
const C = require('./corpus.cjs');

const STOP = new Set(['a', 'an', 'the', 'and', 'of', 'for', 'with', 'in', 'to', 'by', 'on', 'or', 'recall', 'recalls', 'recalled', 'due', 'risk']);
const stem = t => (t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
const tokens = text => String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/)
  .filter(t => t.length > 1 && !STOP.has(t)).map(stem);
const words = text => ' ' + tokens(text).join(' ') + ' ';
const hasWords = (haystack, phrase) => { const p = tokens(phrase); return p.length > 0 && p.every(t => haystack.includes(' ' + t + ' ')); };

// ---- Sold-date window from the sold-at text (derived from the real record text; never invented).
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MON = '(' + MONTHS.join('|') + ')';
const PT = `${MON}(?:\\s+(\\d{1,2})(?!\\d))?,?\\s*(?:of\\s+)?(\\d{4})?`;
const RANGE = new RegExp(`${PT}\\s*(?:to|through|thru|until|and|-)\\s*${PT}`, 'gi');
const SINGLE = new RegExp(`\\bin\\s+${MON}\\s+(\\d{4})`, 'gi');
const YEARS = /\b(?:from\s+)?((?:19|20)\d{2})\s*(?:to|through|-)\s*((?:19|20)\d{2})\b/gi;
const SINCE = new RegExp(`\\bsince\\s+(?:${MON}\\s+)?((?:19|20)\\d{2})`, 'gi');
const pad = n => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const monthIndex = m => MONTHS.indexOf(m.toLowerCase()) + 1;
function soldWindow(text, recallDate) {
  const ranges = [];
  const s = String(text || '');
  for (const m of s.matchAll(RANGE)) {
    if (!m[6]) continue;
    const em = monthIndex(m[4]), ey = Number(m[6]), sm = monthIndex(m[1]);
    const sy = m[3] ? Number(m[3]) : (sm > em ? ey - 1 : ey);
    const sd = m[2] ? Number(m[2]) : 1, ed = m[5] ? Number(m[5]) : lastDay(ey, em);
    ranges.push([`${sy}-${pad(sm)}-${pad(sd)}`, `${ey}-${pad(em)}-${pad(ed)}`]);
  }
  for (const m of s.matchAll(SINGLE)) { const mm = monthIndex(m[1]), y = Number(m[2]); ranges.push([`${y}-${pad(mm)}-01`, `${y}-${pad(mm)}-${pad(lastDay(y, mm))}`]); }
  if (!ranges.length) for (const m of s.matchAll(YEARS)) ranges.push([`${m[1]}-01-01`, `${m[2]}-12-31`]);
  if (!ranges.length) for (const m of s.matchAll(SINCE)) ranges.push([m[1] ? `${m[2]}-${pad(monthIndex(m[1]))}-01` : `${m[2]}-01-01`, recallDate]);
  if (!ranges.length) return null;
  return { from: ranges.map(r => r[0]).sort()[0], to: ranges.map(r => r[1]).sort().at(-1), derived_from: 'sold_at text' };
}

function nameScore(product, x) {
  const brand = new Set(tokens(product.brand));
  const want = [...new Set(tokens(product.name))].filter(t => !brand.has(t));
  if (!want.length) return 0;
  const have = new Set(tokens([x.r.title, x.r.productName, ...x.r.products.map(p => p.name)].join(' ')));
  return want.filter(t => have.has(t)).length / want.length;
}

// Evaluate one product against one visible recall at `now`. Returns null when the recall is not a candidate.
function evaluate(product, x, content, now) {
  const text = C.textAvailable(x, now), e = text ? C.effective(x, content, now) : null;
  const brandText = words([x.r.title, x.r.productName, ...x.r.products.map(p => p.name), ...(text ? [x.r.description, ...x.firms] : [])].join(' '));
  const recallUpcs = e ? e.upcs.map(C.digits) : [];
  const upc = product.upc ? C.digits(product.upc) : null;
  const upcMatch = !!upc && recallUpcs.includes(upc);
  const brandMatch = product.brand ? hasWords(brandText, product.brand) : null;
  const score = nameScore(product, x);
  if (!upcMatch && !(brandMatch && score >= 0.5) && score < 0.75) return null;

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
  // Model
  const recallModels = e ? e.models.map(m => m.toLowerCase()) : [];
  if (recallModels.length) {
    if (!product.model) note('model', 'missing', `The recall lists models (${e.models.join(', ')}); the product has none.`);
    else if (recallModels.includes(product.model.toLowerCase())) note('model', 'match', `Model ${product.model} is listed in the recall.`);
    else note('model', 'mismatch', `Model ${product.model} is not among the recall's models.`);
  } else if (product.model && text) {
    const inText = hasWords(words([x.r.title, x.r.description, ...x.r.products.map(p => p.description)].join(' ')), product.model);
    note('model', inText ? 'match' : 'not_listed', inText ? `Model ${product.model} appears in the recall description.` : 'The recall lists no structured model; the product model does not appear in its text.');
  } else note('model', 'not_listed', 'The recall lists no structured model number.');
  // Sold-date window
  const window = e ? soldWindow(e.sold_at, x.r.date) : null;
  if (!window) note('sold_date', 'uncertain', text ? 'The sold-date window cannot be read from the recall text.' : 'The sold-date text is not in effect yet.');
  else if (!product.purchased_at) note('sold_date', product.purchased_approx ? 'uncertain' : 'missing', product.purchased_approx
    ? `Purchase date is approximate ("${product.purchased_approx}"); sold ${window.from} to ${window.to}.` : `No purchase date; sold ${window.from} to ${window.to}.`);
  else if (product.purchased_at >= window.from && product.purchased_at <= window.to) note('sold_date', 'match', `Bought ${product.purchased_at}, inside the sold window ${window.from} to ${window.to}.`);
  else note('sold_date', 'mismatch', `Bought ${product.purchased_at}, outside the sold window ${window.from} to ${window.to}.`);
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
function checkProduct(product, content, now) {
  const results = [];
  for (const x of C.corpus().records) if (C.isVisible(x, content, now)) { const v = evaluate(product, x, content, now); if (v) results.push(v); }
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
