'use strict';
// Model numbers named in a recall's own text. No source record carries a structured model (Products[].Model is
// empty in every pull), so the model list is parsed from the record text at build time by
// scripts/build-models.cjs into dataset/recall-models.json; the raw text is kept unchanged in recalls.json.
//
// Two parse methods, recorded per recall:
//   labelled      a code that follows a model label ("model", "models", "model number(s)", "model no.",
//                 "Model:", "item number", "style number"), and the codes listed after it ("A, B and C");
//                 a labelled code must contain a digit, so "Model Year" or "model blade" is not a model.
//   code_pattern  a stand-alone product code written in capitals with at least one letter and two digits
//                 (for example DWA11060, BHC001, XR-8801), unless it is a measurement (65W, 30000MAH), a
//                 standard (ASTM F2194, 16 CFR 1220) or another known non-model token.
// Fields read: title, product name, product names and descriptions, and the description. Hazard, remedy and
// sold-at text are not read (they name phone numbers, dates and prices, not models).

const LABEL = /\b(?:models?(?:\s+(?:names?|numbers?|no\.?|#))?|(?:item|style|part)\s+(?:numbers?|no\.?|#))\s*(?:#|:|\s(?:is|are)\b)?\s*/gi;
const SEP = /^\s*(?:,|;|\/|&|\band\b|\bor\b|,\s*and\b|,\s*or\b)\s*/i;
const CODE = /^["'“”‘’(]?([A-Za-z0-9][A-Za-z0-9\-.]*[A-Za-z0-9]|[A-Za-z0-9])["'“”‘’)]?/;
const UNIT = /^\d+(?:\.\d+)?(?:V|W|KW|MAH|AH|WH|MM|CM|M|IN|FT|OZ|LB|LBS|KG|G|GB|TB|HZ|ML|L|QT|GAL|PC|PCS|PK|CT|K|BTU|PSI|GPM|MPH|CC|X|D|HP|A|MP|P|F|C|CFM|LX|LM|DB|RPM|T|Y|M|MO|MOS)$/i;
const NOT_MODEL = new Set(['COVID-19', 'USB-C', 'USB-A', 'H1N1', 'MP3', 'MP4', 'CO2', 'PM2.5', 'N95', 'KN95', 'IPX4', 'IPX7', 'IP67', 'IP68', 'PFAS', '3D', '4K', '1080P']);
// Codes after these words are standards, batch, lot, serial, date or retailer codes, not models.
const STANDARD_BEFORE = /\b(?:ASTM|ANSI|CFR|UL|EN|ISO|IEC|FMVSS|NFPA|CSA|SOR|section|part|batch(?:es)?|lots?|serial|VINs?|FNSKU|ASIN|UPCs?|SKUs?|barcode|date|code|codes|SN|ending\s+in)\s*(?:numbers?|no\.?|#|codes?)?\s*[:"']?\s*$/i;
const norm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const hasDigit = v => /\d/.test(v);
const fixQuotes = s => String(s || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

function plausible(code, labelled) {
  const c = code.replace(/[.-]+$/, '');
  if (c.length < 2 || c.length > 30 || !hasDigit(c)) return null;
  if (NOT_MODEL.has(c.toUpperCase()) || UNIT.test(c)) return null;
  if (/^(19|20)\d{2}(-(19|20)\d{2})?$/.test(c)) return null;           // years and year ranges
  if (/^\d{3}-\d{3}-\d{4}$/.test(c)) return null;                       // phone numbers
  if (/^\d{12,14}$/.test(c)) return null;                               // UPC / GTIN
  if (/^\d+(st|nd|rd|th)$/i.test(c)) return null;                       // ordinals
  if (/^(CR|LR|SR|BR)\d{3,4}$/i.test(c) || /XXX/i.test(c)) return null;  // coin cells, masked VINs
  if (/^X00[0-9A-Z]{7}$/.test(c) || /^UN\d{4}$/.test(c)) return null;     // Amazon FNSKU labels, UN hazmat numbers
  if (/^MY\d{4}/i.test(c) || /^\d{1,2}-\d{1,2}[A-Z]{1,2}$/i.test(c)) return null; // model years, sizes such as 4-5T
  // Label identifiers that are not models: US registered identification numbers on apparel (RN123280), Canadian
  // CA identification numbers (CA07099), wool products labels (WPL12345), FCC IDs.
  if (/^(RN|WPL)\d{4,6}$/i.test(c) || /^CA\d{5}$/i.test(c) || /^FCC/i.test(c)) return null;
  if (/^\d+\.\d+$/.test(c)) return null;                               // decimals (52.5 pounds)
  if (!labelled) {
    if (!/[A-Z]/.test(c) || /[a-z]/.test(c)) return null;               // capitals only when not labelled
    if ((c.match(/\d/g) || []).length < 2) return null;
    if ((c.match(/\d/g) || []).length >= 13) return null;              // long serial numbers
  }
  return c;
}

// Codes listed after each model label.
function labelled(text, out) {
  for (const m of text.matchAll(LABEL)) {
    let rest = text.slice(m.index + m[0].length);
    for (let i = 0; i < 40; i++) {
      const c = CODE.exec(rest);
      if (!c) break;
      const code = plausible(c[1], true);
      if (!code) break;
      // A number followed by a unit is a measurement ("1090, 90 LB"), not a model.
      if (/^\s*(?:lbs?|pounds?|inch(?:es)?|in\.|oz|ounces?|feet|foot|ft|mm|cm|volts?|watts?|%|-?(?:inch|pound|foot|volt|watt))\b/i.test(rest.slice(c[0].length))) break;
      out.add(code);
      rest = rest.slice(c[0].length);
      const s = SEP.exec(rest);
      if (!s) break;
      rest = rest.slice(s[0].length);
    }
  }
}
function patterned(text, out) {
  for (const m of text.matchAll(/(?<![A-Za-z0-9-])([A-Z0-9][A-Z0-9-]{2,28}[A-Z0-9])(?![A-Za-z0-9])/g)) {
    // The context check also covers later items of a list ("batch codes PO30592, PO30641 and PO30685").
    const before = text.slice(Math.max(0, m.index - 160), m.index).replace(/(?:["']?[A-Z0-9][A-Z0-9-]*["']?\s*(?:,\s*and|,\s*or|,|and|or|&)\s*)+$/, '');
    if (STANDARD_BEFORE.test(before.slice(-24))) continue;
    // Either end of a serial number range ("00182M243902233 - 00182M243902592", "KC21032D010001 - KC21327N999999").
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 40);
    if (m[1].length >= 5 && (/^\s*(?:-|to|through)\s*[A-Z0-9]{5,}/.test(after) || /[A-Z0-9]{5,}\s*(?:-|to|through)\s*$/.test(text.slice(Math.max(0, m.index - 40), m.index)))) continue;
    const code = plausible(m[1], false);
    if (code) out.add(code);
  }
}
const FIELDS = r => [['title', r.title], ['product_name', r.productName], ...r.products.flatMap((p, i) => [[`products[${i}].name`, p.name], [`products[${i}].description`, p.description]]), ['description', r.description]];

function parseModels(r) {
  const fromLabel = new Set(), fromPattern = new Set(), fields = new Set();
  for (const [field, raw] of FIELDS(r)) {
    const text = fixQuotes(raw);
    if (!text) continue;
    const a = fromLabel.size, b = fromPattern.size;
    labelled(text, fromLabel);
    patterned(text, fromPattern);
    if (fromLabel.size > a || fromPattern.size > b) fields.add(field);
  }
  // One spelling per normalized code; labelled spelling first.
  const seen = new Map();
  for (const c of [...fromLabel, ...fromPattern]) if (!seen.has(norm(c))) seen.set(norm(c), c);
  const labelledNorm = new Set([...fromLabel].map(norm)), patternNorm = new Set([...fromPattern].map(norm));
  const anyLabel = [...seen.keys()].some(k => labelledNorm.has(k)), anyPattern = [...seen.keys()].some(k => patternNorm.has(k) && !labelledNorm.has(k));
  const method = anyLabel && anyPattern ? 'labelled+code_pattern' : anyLabel ? 'labelled' : anyPattern ? 'code_pattern' : 'none';
  return { models: [...seen.values()], method, fields: [...fields] };
}
module.exports = { parseModels, norm };
