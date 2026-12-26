#!/usr/bin/env node
'use strict';
// Build data/dri.json (default targets) from the hand transcription in data/dri-sources.json.
//
// Build time only. Node built-ins only and deterministic; nothing is fetched. With --raw the transcription is
// checked against the saved public sources before anything is written:
//   - DGA 2020-2025 Tables A1-2, A1-3, A1-4 (PDF text from `pdftotext -layout`, Poppler): every table row, in
//     order, with every column, its label words and its goal type; the footnotes; nothing in the table left out.
//   - DGA Tables A2-2 and A2-3 (energy) the same way, and the DGA 2025-2030 protein sentence.
//   - NIH ODS fact sheets (saved HTML): each UL or RDA table by caption, the header, every adult row cell for
//     cell (and no adult row missed), the NASEM report the caption cites, the scope sentence, the "Updated" date.
//   - SHA-256 of every raw file, and the licence and unit-conversion quotes.
//   - A cross-check of the DGA minimums against each ODS sheet's own RDA/AI table (reported, not fatal).
//
//   node tools/build-dri.cjs [--raw <raw>]          build data/dri.json (verify against <raw> first if given)
//   node tools/build-dri.cjs --check [--raw <raw>]  rebuild in memory and require the committed bytes
// <raw> is the folder holding dga/, ods/ and fdc/pages/ (the contributor's git-ignored download folder, kept outside the repository).
//
// Rules: minimums and percent ranges from DGA Tables A1-2 (A1-3 pregnancy, A1-4 lactation); energy from A2-2;
// protein from the DGA 2025-2030 rule; maximums (ULs) from ODS, unchanged apart from the unit conversions in
// dri-sources.json (vitamin D IU / 40 = µg, copper mcg / 1000 = mg). A UL that ODS limits to supplements,
// fortified foods or one chemical form is not a limit on the food total Morselog computes, so it goes to the
// separate form_specific_uls list (for display), never to values. A nutrient with no source value gets no row.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

const APP_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(APP_DIR, 'data');
const SOURCES_FILE = path.join(DATA_DIR, 'dri-sources.json');
const NUTRIENTS_FILE = path.join(DATA_DIR, 'nutrients.json');
const OUT_FILE = path.join(DATA_DIR, 'dri.json');

// Groups: adults 19+ in the age bands of Table A1-2 (51+ split at 70/71 by its footnotes and by ODS), plus the
// pregnancy and lactation columns of Tables A1-3 and A1-4 for ages 19-30 and 31-50.
const GROUPS = [];
for (const sex of ['female', 'male']) {
  for (const [min, max] of [[19, 30], [31, 50], [51, 70], [71, null]]) {
    GROUPS.push({id: `${sex}-${min}-${max === null ? 'plus' : max}`, sex, age_min: min, age_max: max, life_stage: 'general'});
  }
}
for (const [min, max] of [[19, 30], [31, 50]]) {
  for (const t of [1, 2, 3]) GROUPS.push({id: `pregnancy-${min}-${max}-t${t}`, sex: 'female', age_min: min, age_max: max, life_stage: 'pregnancy', trimester: t});
}
for (const [min, max] of [[19, 30], [31, 50]]) {
  for (const [a, b] of [[0, 6], [7, 12]]) {
    GROUPS.push({id: `lactation-${min}-${max}-${a}-${b}m`, sex: 'female', age_min: min, age_max: max, life_stage: 'lactation',
      postpartum_months_min: a, postpartum_months_max: b});
  }
}
const GROUP_BY_ID = new Map(GROUPS.map(g => [g.id, g]));
const KINDS = ['minimum', 'maximum'];
const ODS_COLUMNS = [g => g.life_stage === 'general' && g.sex === 'male', g => g.life_stage === 'general' && g.sex === 'female',
  g => g.life_stage === 'pregnancy', g => g.life_stage === 'lactation'];
const ACTIVITIES = ['sedentary', 'moderately_active', 'active'];

// ---------------------------------------------------------------------------------------------------------
// Small helpers.

const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const words = s => s.replace(/\s+/g, ' ').trim();
const num = s => Number(s.replace(/,/g, ''));
const round6 = x => Number(x.toFixed(6));

// A DGA cell: "1,000b" (number + footnote letter), "45-65" (percent range), "<10" (percent maximum).
function dgaCell(cell) {
  let m;
  if ((m = cell.match(/^(\d[\d,]*(?:\.\d+)?)([a-d])?$/))) return {value: num(m[1]), mark: m[2] || null};
  if ((m = cell.match(/^(\d+)-(\d+)$/))) return {min: Number(m[1]), max: Number(m[2])};
  if ((m = cell.match(/^<(\d+)$/))) return {min: null, max: Number(m[1])};
  throw new Error('unreadable DGA cell ' + JSON.stringify(cell));
}
// An ODS cell: "2,500 mg", "100 mcg (4,000 IU)".
function odsCell(cell, unit) {
  const m = cell.match(/^(\d[\d,]*(?:\.\d+)?) (mg|mcg)(?: \((\d[\d,]*) IU\))?$/);
  if (!m) throw new Error('unreadable ODS cell ' + JSON.stringify(cell));
  if (m[2] !== unit) throw new Error(`ODS cell ${cell} is not in ${unit}`);
  if (m[3] && num(m[3]) !== num(m[1]) * 40) throw new Error(`ODS cell ${cell}: IU is not 40 x mcg`);
  return num(m[1]);
}
// An ODS age label: "19–50 years", "19+ years", ">70 years", "71+ years".
function odsAges(label) {
  let m;
  if ((m = label.match(/^(\d+)–(\d+) years$/))) return [Number(m[1]), Number(m[2])];
  if ((m = label.match(/^(\d+)\+ years$/))) return [Number(m[1]), null];
  if ((m = label.match(/^>(\d+) years$/))) return [Number(m[1]) + 1, null];
  throw new Error('unreadable ODS age ' + JSON.stringify(label));
}
const inBand = (g, [min, max]) => g.age_min >= min && (max === null || (g.age_max !== null && g.age_max <= max));

function convert(src, id, value) {
  if (!id) return value;
  const c = src.conversions.find(x => x.id === id);
  if (!c) throw new Error('unknown conversion ' + id);
  return round6(value / c.divide_by);
}
const unitName = u => (u === 'mcg' ? 'µg' : u);

// One line per row for the long arrays, so a diff shows exactly which row changed.
function layout(obj, compactArrays) {
  const lines = ['{'];
  const keys = Object.keys(obj);
  keys.forEach((k, idx) => {
    const v = obj[k], comma = idx < keys.length - 1 ? ',' : '';
    if (Array.isArray(v) && compactArrays.includes(k)) {
      lines.push('  ' + JSON.stringify(k) + ': [');
      v.forEach((item, j) => lines.push('    ' + JSON.stringify(item) + (j < v.length - 1 ? ',' : '')));
      lines.push('  ]' + comma);
    } else {
      lines.push('  ' + JSON.stringify(k) + ': ' + JSON.stringify(v, null, 2).replace(/\n/g, '\n  ') + comma);
    }
  });
  lines.push('}');
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------------------------------------
// Shape checks on the transcription itself (always run).

function checkSources(src) {
  const errors = [];
  const ids = new Set(src.sources.map(s => s.id));
  for (const t of src.dga_tables) {
    const n = t.columns.length;
    if (!ids.has(t.source)) errors.push(`${t.id}: unknown source ${t.source}`);
    for (const [col, groups] of Object.entries(t.groups)) {
      if (!t.columns.includes(col)) errors.push(`${t.id}: group column ${col} is not a table column`);
      for (const g of groups) if (!GROUP_BY_ID.has(g)) errors.push(`${t.id}: unknown group ${g}`);
    }
    if (t.rows[0].label !== t.header_row) errors.push(`${t.id}: the first row must be the header row ${t.header_row}`);
    const marks = new Set(t.footnotes.map(f => f.mark));
    for (const r of t.rows) {
      if (r.cells.length !== n) { errors.push(`${t.id} ${r.label}: ${r.cells.length} cells, table has ${n} columns`); continue; }
      let parsed;
      try { parsed = r.cells.map(dgaCell); } catch (e) { errors.push(`${t.id} ${r.label}: ${e.message}`); continue; }
      if (!r.use) { if (!r.why) errors.push(`${t.id} ${r.label}: an unused row needs a reason`); continue; }
      const kind = r.use.kind;
      if (kind === 'percent_range' && parsed.some(p => p.max === undefined)) errors.push(`${t.id} ${r.label}: percent cells must be ranges`);
      if (kind !== 'percent_range' && parsed.some(p => p.value === undefined)) errors.push(`${t.id} ${r.label}: cells must be numbers`);
      for (const p of parsed) if (p.mark && !marks.has(p.mark)) errors.push(`${t.id} ${r.label}: footnote ${p.mark} is not transcribed`);
    }
    for (const f of t.footnotes) for (const o of f.overrides) {
      const row = t.rows.find(r => r.use && r.use.nutrient === o.nutrient && r.use.kind === 'minimum');
      if (!row) { errors.push(`${t.id} footnote ${f.mark}: no ${o.nutrient} row`); continue; }
      for (const g of o.groups) {
        const col = Object.keys(t.groups).find(c => t.groups[c].includes(g));
        const cell = col && row.cells[t.columns.indexOf(col)];
        if (!cell || !cell.endsWith(f.mark)) errors.push(`${t.id} footnote ${f.mark}: the ${g} cell does not carry the mark`);
      }
    }
  }
  const pr = src.protein_rule;
  if (!pr.quote.includes(`${pr.value}–${pr.upper} grams of protein per kilogram`)) errors.push('protein rule: value and upper are not the quoted numbers');
  const e = src.energy_table;
  let next = 19;
  e.rows.forEach((r, i) => {
    if (r.length !== e.columns.length) errors.push(`A2-2 ${r[0]}: ${r.length} cells`);
    const m = r[0].match(/^(\d+)-(\d+)$/) || r[0].match(/^(\d+) and up$/);
    if (!m || Number(m[1]) !== next) errors.push(`A2-2: age band ${r[0]} does not follow ${next - 1}`);
    if (m) next = m[2] ? Number(m[2]) + 1 : null;
    if (!m[2] && i !== e.rows.length - 1) errors.push('A2-2: only the last band may be open-ended');
    for (const s of [1, 4]) {
      const k = r.slice(s, s + 3).map(num);
      if (!(k[0] <= k[1] && k[1] <= k[2])) errors.push(`A2-2 ${r[0]}: kcal must not fall with activity`);
    }
  });
  for (const u of [...src.ods_uls, ...src.ods_minimums]) {
    if (!src.ods_fact_sheets.some(s => s.nutrient === u.nutrient)) errors.push(`ODS ${u.nutrient}: no fact sheet entry`);
    if (!u.cites) errors.push(`ODS ${u.nutrient}: no cited NASEM report`);
    if (u.kind === 'ul_form_specific' && !(u.scope_quote && u.why_not_maximum)) errors.push(`ODS ${u.nutrient}: a form-specific UL needs its scope quote and reason`);
    for (const r of u.rows) {
      if (r.length !== 5) { errors.push(`ODS ${u.nutrient} ${r[0]}: ${r.length} cells`); continue; }
      try { odsAges(r[0]); r.slice(1).forEach(c => c === '' || odsCell(c, u.unit)); } catch (err) { errors.push(`ODS ${u.nutrient}: ${err.message}`); }
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------------------------------------
// Build.

function build(src, registry) {
  const unitOf = new Map(registry.map(n => [n.id, n.unit]));
  const values = [], percentRanges = [], formSpecific = [];
  const sources = src.sources.map(s => ({id: s.id, title: s.title, url: s.url, retrieved: s.retrieved, sha256: s.sha256, basis: s.basis}));

  for (const t of src.dga_tables) {
    for (const r of t.rows) {
      if (!r.use) continue;
      for (const [col, groups] of Object.entries(t.groups)) {
        const cell = r.cells[t.columns.indexOf(col)];
        for (const g of groups) {
          const override = t.footnotes.flatMap(f => f.overrides.map(o => ({...o, mark: f.mark, text: f.text})))
            .find(o => o.nutrient === r.use.nutrient && o.groups.includes(g));
          const used = override ? override.cell : cell;
          const p = dgaCell(used);
          if (r.use.kind === 'percent_range') {
            percentRanges.push({group: g, nutrient: r.use.nutrient, min_pct: p.min, max_pct: p.max, basis: r.goal, source: t.source, table: t.id});
            continue;
          }
          const row = {group: g, nutrient: r.use.nutrient, kind: r.use.kind, value: convert(src, r.use.convert, p.value),
            unit: r.use.convert ? src.conversions.find(c => c.id === r.use.convert).to : r.use.unit,
            basis: r.use.basis || r.goal, source: t.source, table: t.id, row: r.label, printed: used};
          if (override) row.footnote = `${override.mark}: ${override.text}`;
          values.push(row);
        }
      }
    }
  }

  const odsRows = (u, kind, basis) => {
    const sheet = src.ods_fact_sheets.find(s => s.nutrient === u.nutrient);
    const tableNo = u.caption.match(/^Table (\d+)/)[1];
    const id = `ods-${u.nutrient.replace(/_/g, '-')}-${basis.toLowerCase()}`;
    const entry = {id, title: `${sheet.title}, Table ${tableNo}`, url: sheet.url, retrieved: sheet.retrieved || '2026-12-18', sha256: sheet.sha256,
      basis: 'public domain: ODS Site Policies, Public Use Policy, quoted', updated: sheet.updated, caption: u.caption, cites: u.cites};
    if (u.scope_quote) entry.scope = u.scope_quote;
    if (u.why_not_maximum) entry.not_applied_to_food_totals = u.why_not_maximum;
    sources.push(entry);
    const covered = new Map();
    for (const r of u.rows) {
      const band = odsAges(r[0]);
      r.slice(1).forEach((cell, c) => {
        if (cell === '') return;
        for (const g of GROUPS.filter(ODS_COLUMNS[c]).filter(x => inBand(x, band))) {
          if (covered.has(g.id)) throw new Error(`ODS ${u.nutrient}: ${g.id} is covered twice`);
          covered.set(g.id, true);
          const row = {group: g.id, nutrient: u.nutrient, kind, value: convert(src, u.convert, odsCell(cell, u.unit)),
            unit: u.convert ? src.conversions.find(x => x.id === u.convert).to : unitName(u.unit), basis, source: id,
            table: `Table ${tableNo}`, printed: cell, url: sheet.url};
          if (kind === 'ul_form_specific') { delete row.kind; row.applies_to = u.scope_quote; formSpecific.push(row); } else values.push(row);
        }
      });
    }
    const missing = GROUPS.filter(g => !covered.has(g.id)).map(g => g.id);
    if (missing.length) throw new Error(`ODS ${u.nutrient}: no value for ${missing.join(', ')}`);
  };
  for (const u of src.ods_minimums) odsRows(u, 'minimum', u.basis || 'RDA');
  for (const u of src.ods_uls) odsRows(u, u.kind, 'UL');

  // Registry units after conversion.
  for (const v of [...values, ...formSpecific]) {
    if (!unitOf.has(v.nutrient)) throw new Error('unknown nutrient ' + v.nutrient);
    if (unitOf.get(v.nutrient) !== v.unit) throw new Error(`${v.nutrient}: unit ${v.unit}, registry has ${unitOf.get(v.nutrient)}`);
  }

  const order = new Map(registry.map(n => [n.id, n.order]));
  const gIndex = new Map(GROUPS.map((g, i) => [g.id, i]));
  values.sort((a, b) => gIndex.get(a.group) - gIndex.get(b.group) || order.get(a.nutrient) - order.get(b.nutrient) ||
    KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  percentRanges.sort((a, b) => gIndex.get(a.group) - gIndex.get(b.group) || order.get(a.nutrient) - order.get(b.nutrient));
  formSpecific.sort((a, b) => gIndex.get(a.group) - gIndex.get(b.group) || order.get(a.nutrient) - order.get(b.nutrient));

  const e = src.energy_table, energy = [];
  for (const sex of ['female', 'male']) {
    for (const r of e.rows) {
      const m = r[0].match(/^(\d+)-(\d+)$/) || r[0].match(/^(\d+) and up$/);
      ACTIVITIES.forEach((activity, i) => {
        const col = e.columns.indexOf(`${sex} ${activity}`);
        energy.push({sex, age_min: Number(m[1]), age_max: m[2] ? Number(m[2]) : null, activity, kcal: num(r[col]), source: e.source, table: e.id});
      });
    }
  }
  const a = src.energy_adjustments;
  const energyAdjustments = a.rows.map(r => {
    const out = {life_stage: r.life_stage};
    for (const k of ['trimester', 'postpartum_months_min', 'postpartum_months_max']) if (r[k] !== undefined) out[k] = r[k];
    out.kcal_change = Number(r.cell.match(/^\+ (\d+) calories/)[1]);
    return Object.assign(out, {source: a.source, table: a.id, printed: r.cell.replace(/calories[bc]$/, 'calories'), scope: a.scope});
  });
  const pr = src.protein_rule;
  const perKg = [{nutrient: pr.nutrient, kind: pr.kind, value: pr.value, upper: pr.upper, unit: pr.unit, source: pr.source,
    page: pr.pdf_page, quote: pr.quote}];

  // Nutrients that end up with no default at all, and those with only one side.
  const sides = new Map(registry.filter(n => n.id !== 'energy').map(n => [n.id, new Set()]));
  for (const v of values) sides.get(v.nutrient).add(v.kind);
  for (const r of percentRanges) { if (r.min_pct !== null) sides.get(r.nutrient).add('minimum'); if (r.max_pct !== null) sides.get(r.nutrient).add('maximum'); }
  for (const r of perKg) { sides.get(r.nutrient).add('minimum'); if (r.upper !== null) sides.get(r.nutrient).add('maximum'); }
  const coverage = [...sides].map(([id, s]) => ({nutrient: id, minimum: s.has('minimum'), maximum: s.has('maximum')}));

  const dri = {
    schema: 'morselog.dri.v1',
    note: 'Generated by tools/build-dri.cjs from data/dri-sources.json; see data/PROVENANCE.md. Values are per day. ' +
      'values rows (kind "minimum" or "maximum") and percent_ranges are default target sides. form_specific_uls are ODS ULs ' +
      'that apply only to supplements, fortified foods or one chemical form (see applies_to); they are for display and are ' +
      'never compared with food totals. ' +
      'Energy for pregnancy and lactation is the A2-2 value plus energy_adjustments (Table A2-3).',
    sources,
    groups: GROUPS,
    values,
    percent_ranges: percentRanges,
    per_kg: perKg,
    form_specific_uls: formSpecific,
    energy,
    energy_adjustments: energyAdjustments,
    activity_definitions: e.activity_definitions,
    conversions: src.conversions.map(c => ({id: c.id, from: c.from, to: c.to, divide_by: c.divide_by, reason: c.reason})),
    coverage
  };
  return dri;
}

const COMPACT = ['groups', 'values', 'percent_ranges', 'per_kg', 'form_specific_uls', 'energy', 'energy_adjustments', 'coverage'];
const render = dri => layout(dri, COMPACT);

// ---------------------------------------------------------------------------------------------------------
// Checks on the built file.

function checkDri(dri, registry, log) {
  const errors = [];
  const reg = new Map(registry.map(n => [n.id, n]));
  const groupIds = new Set(dri.groups.map(g => g.id));
  if (groupIds.size !== dri.groups.length) errors.push('duplicate group ids');
  const sourceIds = new Set(dri.sources.map(s => s.id));
  const keys = new Map([...groupIds].map(g => [g, new Set()]));
  for (const v of [...dri.values, ...dri.form_specific_uls.map(x => ({...x, kind: 'form_specific'}))]) {
    if (!groupIds.has(v.group)) errors.push('unknown group ' + v.group);
    if (!reg.has(v.nutrient)) errors.push('unknown nutrient ' + v.nutrient);
    else if (reg.get(v.nutrient).unit !== v.unit) errors.push(`${v.group} ${v.nutrient}: unit ${v.unit}`);
    if (![...KINDS, 'form_specific'].includes(v.kind)) errors.push('unknown kind ' + v.kind);
    if (!sourceIds.has(v.source)) errors.push('unknown source ' + v.source);
    if (!(Number.isFinite(v.value) && v.value > 0)) errors.push(`${v.group} ${v.nutrient}: value ${v.value}`);
    const k = v.nutrient + '/' + v.kind;
    if (keys.get(v.group).has(k)) errors.push(`${v.group} ${k}: two rows`);
    keys.get(v.group).add(k);
  }
  // Every group carries the same nutrient/kind set (a missing pregnancy or 71+ row shows up here).
  const ref = [...keys.values()][0];
  for (const [g, s] of keys) if (s.size !== ref.size || [...s].some(k => !ref.has(k))) errors.push(`${g}: nutrient/kind set differs from ${dri.groups[0].id}`);
  for (const g of groupIds) {
    const rows = dri.values.filter(v => v.group === g);
    for (const min of rows.filter(v => v.kind === 'minimum')) {
      const max = rows.find(v => v.nutrient === min.nutrient && v.kind === 'maximum');
      if (max && !(min.value < max.value)) errors.push(`${g} ${min.nutrient}: minimum ${min.value} is not below maximum ${max.value}`);
    }
    const pr = dri.percent_ranges.filter(r => r.group === g).map(r => r.nutrient).sort().join(',');
    if (pr !== 'added_sugars,carbs,fat,saturated') errors.push(`${g}: percent ranges ${pr}`);
  }
  for (const r of dri.percent_ranges) if (r.min_pct !== null && !(r.min_pct < r.max_pct)) errors.push(`${r.group} ${r.nutrient}: percent range`);
  if (dri.energy.length !== 2 * 13 * 3) errors.push(`energy: ${dri.energy.length} rows, expected 78`);
  for (const sex of ['female', 'male']) for (const act of ACTIVITIES) {
    const rows = dri.energy.filter(e => e.sex === sex && e.activity === act);
    rows.forEach((e, i) => {
      if (i === 0 && e.age_min !== 19) errors.push('energy must start at 19');
      if (i > 0 && e.age_min !== rows[i - 1].age_max + 1) errors.push(`energy ${sex} ${act}: gap before ${e.age_min}`);
    });
    if (rows[rows.length - 1].age_max !== null) errors.push('the last energy band must be open-ended');
  }
  for (const g of dri.groups) {
    const fits = e => e.sex === g.sex && e.age_min <= g.age_min;
    if (!dri.energy.some(fits)) errors.push(`${g.id}: no energy row`);
  }
  if (!(dri.per_kg.length === 1 && dri.per_kg[0].value < dri.per_kg[0].upper)) errors.push('per_kg: expected one protein rule with value < upper');
  log(`dri: ${dri.groups.length} groups, ${dri.values.length} values (${KINDS.map(k => dri.values.filter(v => v.kind === k).length + ' ' + k).join(', ')}), ` +
    `${dri.percent_ranges.length} percent ranges, ${dri.form_specific_uls.length} form-specific ULs, ${dri.energy.length} energy rows, ${dri.sources.length} sources`);
  return errors;
}

// ---------------------------------------------------------------------------------------------------------
// Verification against the raw sources (--raw).

const ENT = {nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘',
  ldquo: '“', rdquo: '”', micro: 'µ', mu: 'μ', deg: '°', hellip: '…', eacute: 'é', middot: '·', le: '≤', ge: '≥', times: '×'};
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENT[e] !== undefined ? ENT[e] : m));
const htmlText = s => words(decode(s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')));
const cellText = s => words(decode(s.replace(/<[^>]*>/g, '')));

function htmlTables(html) {
  return (html.match(/<table[\s\S]*?<\/table>/gi) || []).map(t => {
    const cap = (t.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i) || [null, ''])[1];
    return {
      caption: cellText(cap).replace(/\s*\[\d+(?:,\s*\d+)*\]\s*/g, ' ').replace(/\*/g, '').trim(),
      refs: [...cap.matchAll(/href="#(en\d+)"/g)].map(m => m[1]),
      rows: (t.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(r => [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(m => cellText(m[1]))).filter(r => r.length)
    };
  });
}
function endnote(html, id) {
  const m = html.match(new RegExp('id="' + id + '"[^>]*>([\\s\\S]*?)</li>'));
  return m ? cellText(m[1]).replace(/\s*\[(PubMed abstract|Full text|PubMed|Free full text)\]/gi, '').trim() : null;
}

function pdfText(file, first, last, layoutMode) {
  const args = [...(layoutMode ? ['-layout'] : []), '-f', String(first), '-l', String(last), file, '-'];
  try { return execFileSync('pdftotext', args, {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024}); } catch (e) {
    throw new Error('pdftotext (Poppler) is needed for --raw: ' + e.message);
  }
}
const CELL_TOKEN = /^(<\d+|\d+-\d+|\d[\d,]*(?:\.\d+)?[a-d]?)$/;

// Every row of a DGA nutrient table, in order: the last N number tokens of a line equal the row's cells, the
// row's block of lines carries every word of its label and goal, and no other row with N values is present.
function verifyDgaTable(t, text) {
  const errors = [];
  const lines = text.split('\n');
  const n = t.columns.length;
  const subheader = t.columns.map(c => c.split(' ').pop()).join(' ');
  const header = t.rows[0].cells.join(' ');
  const block = k => {
    let a = k, b = k;
    while (a > 0 && lines[a - 1].trim()) a--;
    while (b < lines.length - 1 && lines[b + 1].trim()) b++;
    return words(lines.slice(a, b + 1).join(' '));
  };
  let i = 0;
  lines.forEach((line, k) => {
    const tokens = line.trim().split(/\s+/);
    let run = 0;
    while (run < tokens.length && CELL_TOKEN.test(tokens[tokens.length - 1 - run])) run++;
    if (run < n) return;
    const cells = tokens.slice(tokens.length - n).join(' ');
    if (cells === subheader) return;
    if (i < t.rows.length && cells === t.rows[i].cells.join(' ')) {
      const r = t.rows[i], tokens = new Set(block(k).split(' '));
      for (const w of [...r.label.split(' '), ...(r.goal ? r.goal.split(' ') : [])]) {
        if (!tokens.has(w)) errors.push(`${t.id} ${r.label}: "${w}" not beside the row in the PDF`);
      }
      i++;
    } else if (i > 0 && cells === header) {
      // the header row repeated at the top of a continued page
    } else {
      errors.push(`${t.id}: PDF row "${words(line)}" does not match the transcription (expected ${i < t.rows.length ? t.rows[i].label : 'no more rows'})`);
    }
  });
  if (i !== t.rows.length) errors.push(`${t.id}: ${t.rows.length - i} transcribed rows not found in order, from ${t.rows[i] && t.rows[i].label}`);
  const flat = words(text);
  if (!flat.includes(`Table ${t.id}`) || !flat.includes(t.title)) errors.push(`${t.id}: title not found`);
  for (const f of t.footnotes) if (!flat.includes(`${f.mark} ${f.text}`)) errors.push(`${t.id}: footnote ${f.mark} text not found`);
  return errors;
}

function verifyRaw(src, raw, log) {
  const errors = [];
  const file = rel => path.join(raw, rel);
  const hashes = [...src.sources, ...src.licences, ...src.ods_fact_sheets].map(s => [s.raw, s.sha256]);
  for (const [rel, want] of hashes) {
    if (!fs.existsSync(file(rel))) { errors.push('missing raw file ' + rel); continue; }
    if (sha256(file(rel)) !== want) errors.push(`${rel}: SHA-256 differs from dri-sources.json`);
  }
  if (errors.length) return errors;
  const textCache = new Map();
  const pageText = rel => { if (!textCache.has(rel)) textCache.set(rel, htmlText(fs.readFileSync(file(rel), 'utf8'))); return textCache.get(rel); };
  for (const l of src.licences) if (!pageText(l.raw).includes(l.quote)) errors.push(`${l.raw}: licence quote not found`);
  if (!pageText(src.ods_ul_definition.raw).includes(src.ods_ul_definition.quote)) errors.push('ODS UL definition not found');
  for (const c of src.conversions) for (const q of c.quotes || []) if (!pageText(q.raw).includes(q.quote)) errors.push(`${q.raw}: conversion quote not found`);

  // DGA tables.
  const dga = new Map(src.sources.map(s => [s.id, file(s.raw)]));
  let dgaRows = 0;
  for (const t of src.dga_tables) {
    const errs = verifyDgaTable(t, pdfText(dga.get(t.source), t.pdf_pages[0], t.pdf_pages[t.pdf_pages.length - 1], true));
    errors.push(...errs);
    dgaRows += t.rows.length;
  }
  const e = src.energy_table;
  const eText = pdfText(dga.get(e.source), e.pdf_pages[0], e.pdf_pages[e.pdf_pages.length - 1], true);
  const dataLines = eText.split('\n').map(l => l.trim().split(/\s+/)).filter(tk => tk.length >= 7 && /^\d+(-\d+)?$/.test(tk[0]) &&
    tk.slice(-6).every(x => /^\d,\d{3}$/.test(x))).map(tk => tk.join(' '));
  const fromAdult = dataLines.slice(dataLines.findIndex(l => l.startsWith(e.first_adult_row + ' ')));
  const want = e.rows.map(r => r.join(' '));
  if (fromAdult.join('\n') !== want.join('\n')) errors.push('A2-2: adult rows differ from the PDF:\n' + fromAdult.join('\n'));
  const eFlat = words(eText);
  if (!eFlat.includes('Table A2-2') || !eFlat.includes(e.title)) errors.push('A2-2: title not found');
  if (!/Males\s+Females/.test(eFlat)) errors.push('A2-2: Males/Females column order not found');
  for (const d of Object.values(e.activity_definitions)) if (!eFlat.includes(d)) errors.push('A2-2: activity definition not found: ' + d.slice(0, 40));
  const a = src.energy_adjustments;
  const aText = pdfText(dga.get(a.source), a.pdf_pages[0], a.pdf_pages[a.pdf_pages.length - 1], true);
  const aLines = new Set(aText.split('\n').map(words));
  for (const r of a.rows) if (!aLines.has(`${r.label} ${r.cell}`)) errors.push(`A2-3: row "${r.label} ${r.cell}" not found`);
  const aFlat = words(aText);
  if (!aFlat.includes('Table A2-3') || !aFlat.includes(a.scope)) errors.push('A2-3: title or scope sentence not found');
  if (!/Estimated Change in Calorie Needs During Pregnancy and Lactation for Women With a Healthya? Prepregnancy Weight/.test(aFlat)) errors.push('A2-3: title not found');
  const p = src.protein_rule;
  if (!words(pdfText(dga.get(p.source), p.pdf_page, p.pdf_page, false)).includes(p.quote)) errors.push('DGA 2025-2030: protein sentence not found on page ' + p.pdf_page);

  // ODS fact sheets.
  let odsRows = 0;
  const html = new Map(src.ods_fact_sheets.map(s => [s.nutrient, fs.readFileSync(file(s.raw), 'utf8')]));
  for (const s of src.ods_fact_sheets) {
    const h = html.get(s.nutrient), t = pageText(s.raw);
    if (!t.includes('Updated: ' + s.updated)) errors.push(`ODS ${s.nutrient}: "Updated: ${s.updated}" not found`);
    const h1 = (h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [null, ''])[1];
    if (cellText(h1) !== s.title.split(':')[0] || !t.includes('Fact Sheet for Health Professionals')) errors.push(`ODS ${s.nutrient}: title differs`);
  }
  for (const u of [...src.ods_uls, ...src.ods_minimums]) {
    const sheet = src.ods_fact_sheets.find(s => s.nutrient === u.nutrient);
    const h = html.get(u.nutrient);
    const table = htmlTables(h).find(x => x.caption === u.caption);
    if (!table) { errors.push(`ODS ${u.nutrient}: no table captioned "${u.caption}"`); continue; }
    const head = table.rows[0];
    if (!(head[0] === 'Age' && /^Males?$/.test(head[1]) && /^Females?$/.test(head[2]) && /^Pregnan/.test(head[3]) && /^Lactat/.test(head[4]))) {
      errors.push(`ODS ${u.nutrient}: header ${JSON.stringify(head)}`);
    }
    for (const r of u.rows) {
      const got = table.rows.find(x => x[0] === r[0]);
      if (!got || JSON.stringify(got) !== JSON.stringify(r)) errors.push(`ODS ${u.nutrient} ${r[0]}: sheet has ${JSON.stringify(got)}`);
      odsRows++;
    }
    for (const x of table.rows.slice(1)) {
      if (/^(19|[2-9]\d|>\d)/.test(x[0]) && !u.rows.some(r => r[0] === x[0])) errors.push(`ODS ${u.nutrient}: adult row ${x[0]} not transcribed`);
    }
    const cites = [...new Set(table.refs)].map(id => endnote(h, id));
    if (cites.length !== 1 || cites[0] !== u.cites) errors.push(`ODS ${u.nutrient}: the caption cites ${JSON.stringify(cites)}`);
    if (u.scope_quote && !pageText(sheet.raw).includes(u.scope_quote)) errors.push(`ODS ${u.nutrient}: scope sentence not found`);
  }
  for (const n of src.ods_no_ul) {
    const tables = htmlTables(html.get(n));
    if (tables.some(x => /Upper Intake Level/i.test(x.caption))) errors.push(`ODS ${n}: the sheet has a UL table`);
  }
  log(`verified against ${raw}: ${src.dga_tables.length} DGA nutrient tables (${dgaRows} rows), A2-2 (${e.rows.length} adult rows), ` +
    `A2-3 (${a.rows.length} rows), the protein rule, ${src.ods_uls.length + src.ods_minimums.length} ODS tables (${odsRows} rows), ` +
    `${src.ods_no_ul.length} sheets without a UL, ${hashes.length} file hashes`);
  return {errors, html};
}

// DGA minimums against each ODS sheet's own RDA/AI table. Both restate the same NASEM values, so a difference
// points to a transcription slip (or to an ODS update since December 2020). Reported, not fatal.
function crossCheck(dri, src, html, log) {
  const notes = [];
  let same = 0;
  for (const s of src.ods_fact_sheets) {
    const table = htmlTables(html.get(s.nutrient)).find(x => /^Table \d+: (Daily )?(Recommended Dietary Allowances|Adequate Intakes)/.test(x.caption));
    if (!table) { notes.push(`${s.nutrient}: no RDA/AI table`); continue; }
    for (const r of table.rows.slice(1)) {
      let band;
      try { band = odsAges(r[0]); } catch { continue; }
      if (band[0] < 19) continue;
      r.slice(1, 5).forEach((cell, c) => {
        const m = cell.match(/^(\d[\d,]*(?:\.\d+)?) ?(mg|mcg)/);
        if (!m) return;
        let v = num(m[1]);
        if (s.nutrient === 'copper') v = v / 1000;
        for (const g of GROUPS.filter(ODS_COLUMNS[c]).filter(x => inBand(x, band))) {
          const row = dri.values.find(x => x.group === g.id && x.nutrient === s.nutrient && x.kind === 'minimum');
          if (!row || !row.source.startsWith('dga-')) continue;
          if (Math.abs(row.value - v) < 1e-9) same++;
          else notes.push(`${s.nutrient} ${g.id}: dri.json ${row.value} (${row.source} ${row.table}), ODS ${s.nutrient} ${cell}`);
        }
      });
    }
  }
  log(`cross-check of minimums against ODS RDA/AI tables: ${same} agree, ${notes.length} differ`);
  for (const n of notes) log('  differs: ' + n);
  return notes;
}

// ---------------------------------------------------------------------------------------------------------

function main() {
  const args = process.argv.slice(2);
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const raw = opt('--raw') ? path.resolve(opt('--raw')) : null;
  const checkOnly = args.includes('--check');
  const log = m => process.stdout.write(m + '\n');
  const src = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf8'));
  const registry = JSON.parse(fs.readFileSync(NUTRIENTS_FILE, 'utf8')).nutrients;

  let failures = checkSources(src);
  if (failures.length) { process.stderr.write('TRANSCRIPTION SHAPE CHECK FAILED:\n  ' + failures.join('\n  ') + '\n'); process.exit(1); }
  let dri;
  try { dri = build(src, registry); } catch (e) { process.stderr.write('BUILD FAILED: ' + e.message + '\n'); process.exit(1); }
  const text = render(dri);
  if (raw) {
    const {errors, html} = verifyRaw(src, raw, log);
    failures = failures.concat(errors);
    if (!errors.length) crossCheck(dri, src, html, log);
  }
  failures = failures.concat(checkDri(dri, registry, log));
  if (checkOnly) {
    const same = fs.existsSync(OUT_FILE) && fs.readFileSync(OUT_FILE, 'utf8') === text;
    log(same ? 'rebuild: identical to the committed data/dri.json' : 'rebuild: DIFFERS from the committed data/dri.json');
    if (!same) failures.push('committed data/dri.json differs from a rebuild');
  } else if (!failures.length) {
    fs.writeFileSync(OUT_FILE, text);
    log(`wrote ${path.relative(process.cwd(), OUT_FILE)} (${Buffer.byteLength(text)} bytes)`);
  }
  if (failures.length) { process.stderr.write('CHECK FAILED:\n  ' + failures.join('\n  ') + '\n'); process.exit(1); }
  log('check: passed');
}

if (require.main === module) main();
module.exports = {GROUPS, dgaCell, odsCell, odsAges};
