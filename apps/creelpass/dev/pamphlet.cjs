'use strict';
// Parses the "Westside Lakes - Special Rules" entries of a Sport Fishing Rules
// edition (pdftotext -layout output) for the scoped lakes. Each row is species,
// season and additional rules; seasons are resolved into dated periods for the
// edition (July 1 to June 30). Rows that cannot be read are reported, not guessed.
const fs = require('node:fs');
const t = require('../src/time.cjs');
const MON = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12};
const pad = n => String(n).padStart(2, '0');
const HEADER = /^([A-Z0-9][A-Z0-9'’().,&#/ -]*?(?:LAKE|LAKES|POND|PONDS|RESERVOIR)(?: [A-Z0-9'().,&/ -]*?)?|(?:LAKE|LAKES) [A-Z0-9'().,&/ -]+?) - ([A-Z/ ]+?) CO(?:\.|UNTY|S?\.)/;
// Split each page into its two text columns.
function columns(text) {
  const out = [];
  for (const page of text.split('\f')) {
    const lines = page.split('\n');
    const votes = new Map();
    for (const l of lines) for (let i = 80; i < Math.min(l.length, 150); i++) if (l[i] !== ' ' && l.slice(i - 3, i) === '   ') { votes.set(i, (votes.get(i) || 0) + 1); break; }
    const split = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 100;
    out.push(lines.map(l => l.slice(0, split)), lines.map(l => l.slice(split)));
  }
  return out.flat();
}
const DATEISH = /^(Year-round|Closed|\d|4th|Last|1st|Sat\.|Fri\.|Mon\.|Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)/;
function entries(text) {
  const all = new Map();
  let cur = null;
  for (const raw of columns(text)) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;
    const h = line.trim().match(HEADER);
    if (h && line.trim() === line.trim().toUpperCase()) { cur = {name: h[1].trim(), county: h[2].trim(), rows: []}; all.set(cur.name + '|' + cur.county, cur); continue; }
    if (!cur || /Continued on next|Rules in effect|SPECIES\s+DATE|SPECIAL RULES|Washington State Sport/.test(line)) continue;
    const indent = line.match(/^\s*/)[0].length;
    const parts = line.trim().split(/\s{2,}/);
    const first = parts[0];
    const isSpecies = /^(All species|All game fish|Other game fish|Trout|Kokanee|Salmon|Largemouth bass|Smallmouth bass|Bass|Channel catfish|Walleye|Crappie|Yellow perch|Tiger muskie|Cutthroat|Rainbow|Steelhead|Bluegill|Brown trout|Eastern brook trout|Grass carp|Tiger trout|Burbot|Sturgeon|CRC)/i.test(first);
    if (isSpecies && indent < 12) {
      const row = {species: first, date: '', text: ''};
      for (const p of parts.slice(1)) { if (!row.date && !row.text && DATEISH.test(p)) row.date = p; else row.text += (row.text ? ' ' : '') + p; }
      cur.rows.push(row);
    } else if (cur.rows.length) {
      const row = cur.rows[cur.rows.length - 1];
      for (const p of parts) {
        // A date continuation ("Apr.-Oct. 31") may share a token with rule text.
        const m = p.match(/^((?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)\w*\.?-(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)\w*\.? \d{1,2})\s*(.*)$/i);
        if (m && /in$|-$/.test(row.date)) { row.date += ' ' + m[1]; if (m[2]) row.text += (row.text ? ' ' : '') + m[2]; }
        else if (DATEISH.test(p) && /in$|-$/.test(row.date)) row.date += ' ' + p;
        else row.text += (row.text ? ' ' : '') + p;
      }
    } else cur.note = (cur.note ? cur.note + ' ' : '') + line.trim();
  }
  return all;
}
// Memorial Day: the last Monday in May.
function memorialDay(year) { const d = t.nthWeekday(year, 5, 1, 5); return d.slice(5, 7) === '05' ? d : t.nthWeekday(year, 5, 1, 4); }
function md(s) { const m = s.match(/^(jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)\w*\.?\s*(\d{1,2})$/i); return m ? [MON[m[1].toLowerCase()], Number(m[2])] : null; }
// Season text -> periods within the edition July 1 (y) to June 30 (y + 1).
function periods(season, edition) {
  const y = Number(edition.slice(0, 4)), from = y + '-07-01', to = (y + 1) + '-06-30';
  const s = season.replace(/\s+/g, ' ').replace(/–/g, '-').trim();
  if (/^year-round$/i.test(s)) return [{from, to}];
  if (/^closed/i.test(s)) return [];
  let start, end;
  const [a, b] = s.split(/-(?=[A-Z0-9])/);
  if (!b) return null;
  const endMd = md(b.trim());
  if (!endMd) return null;
  const startFor = year => {
    if (/^4th Sat\.? in Apr\.?$/i.test(a.trim())) return t.lowlandOpener(year);
    if (/^Last Sat\.? in Apr\.?$/i.test(a.trim())) { let d = t.nthWeekday(year, 4, 6, 5); if (d.slice(5, 7) !== '04') d = t.nthWeekday(year, 4, 6, 4); return d; }
    if (/^Sat\.? before Memorial Day$/i.test(a.trim())) return t.addDays(memorialDay(year), -2);
    const m = md(a.trim()); return m ? year + '-' + pad(m[0]) + '-' + pad(m[1]) : null;
  };
  const out = [];
  for (const yy of [y, y + 1]) {
    start = startFor(yy); if (!start) return null;
    end = yy + '-' + pad(endMd[0]) + '-' + pad(endMd[1]);
    if (end < start) end = (yy + 1) + end.slice(4);
    const lo = start < from ? from : start, hi = end > to ? to : end;
    if (lo <= hi) out.push({from: lo, to: hi});
    // A season that wraps the new year also covers the edition's first months.
    if (end.slice(0, 4) > String(yy)) { const lo2 = from, hi2 = (yy) + end.slice(4); if (yy === y && hi2 >= from) out.push({from: lo2, to: hi2 > to ? to : hi2}); }
  }
  const uniq = []; for (const p of out.sort((a, b) => a.from.localeCompare(b.from))) if (!uniq.some(u => u.from === p.from && u.to === p.to)) uniq.push(p);
  return uniq;
}
const TARGET = [[/^all species/i, 'all'], [/^all game fish|^other game fish/i, 'game_fish'], [/^trout|^rainbow|^cutthroat|^brown trout/i, 'trout'], [/^eastern brook/i, 'brook_trout'],
  [/^kokanee/i, 'kokanee'], [/^largemouth/i, 'largemouth_bass'], [/^smallmouth/i, 'smallmouth_bass'], [/^channel catfish/i, 'channel_catfish'], [/^yellow perch/i, 'yellow_perch'],
  [/^salmon/i, 'salmon'], [/^steelhead/i, 'steelhead'], [/^tiger trout/i, 'tiger_trout']];
function encode(entry, edition, waterId, page) {
  const rules = [], skipped = [];
  const gear = entry.rows.filter(r => /^all species/i.test(r.species) && !r.date && !/closed waters/i.test(r.text)).map(r => r.text).join(' ');
  entry.rows.forEach((r, i) => {
    const tgt = TARGET.find(([re]) => re.test(r.species));
    if (!tgt) { skipped.push(r.species + ': not an App species'); return; }
    const closedWaters = /closed waters/i.test(r.text);
    if (/^all species/i.test(r.species) && !closedWaters && !r.date) return;
    const ps = closedWaters ? [] : periods(r.date || 'Year-round', edition);
    if (!ps) { skipped.push(r.species + ' "' + r.date + '": season not read'); return; }
    const lim = r.text.match(/daily limit (?:of trout and kokanee is )?(\d+)/i), min = r.text.match(/min\. size (\d+(?:\.\d+)?)/i);
    const statewide = /statewide min\. size\/daily limit/i.test(r.text);
    rules.push({rule_id: 'pam-' + edition + '-' + waterId.replace(/^w-/, '') + '-' + (i + 1), edition, water_id: waterId, default_for: null, target: tgt[1], open_periods: ps,
      season_text: closedWaters ? 'Closed waters' : (r.date || 'Year-round'), daily_limit: lim ? Number(lim[1]) : null, min_size_in: min ? Number(min[1]) : null,
      marked_only: /release (all )?wild|marked/i.test(r.text) && !/release all trout/i.test(r.text), retain: !/catch-and-release|catch and release/i.test(r.text),
      gear: gear || null, notes: r.text.slice(0, 1000) || null, page, limits_from_statewide: statewide});
  });
  return {rules, skipped};
}
function parse(file, edition, lakes) {
  const text = fs.readFileSync(file, 'utf8'), found = entries(text), out = [], report = [];
  for (const w of lakes) {
    const names = [w.name.toUpperCase(), w.name.toUpperCase().replace(/^LAKE (.+)$/, '$1 LAKE'), ...(w.aliases || []).map(a => a.toUpperCase())];
    const hit = [...found.values()].find(e => names.includes(e.name) && e.county.split('/').some(c => c.trim() === (w.county || '').toUpperCase()));
    if (!hit) { report.push({water_id: w.water_id, edition, result: 'statewide rules (not listed)'}); continue; }
    const r = encode(hit, edition, w.water_id, null);
    out.push(...r.rules);
    report.push({water_id: w.water_id, edition, result: r.rules.length + ' rows', entry: hit.name + ' - ' + hit.county + ' CO.', skipped: r.skipped});
  }
  return {rules: out, report};
}
module.exports = {parse, periods, entries, memorialDay};
