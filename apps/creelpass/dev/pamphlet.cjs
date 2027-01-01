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
function md(s) {
  if (/^last day of feb\.?$/i.test(s.trim())) return [2, 28];
  const m = s.match(/^(jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)\w*\.?\s*(\d{1,2})$/i); return m ? [MON[m[1].toLowerCase()], Number(m[2])] : null;
}
// Season text -> periods within the edition July 1 (y) to June 30 (y + 1).
function periods(season, edition) {
  const y = Number(edition.slice(0, 4)), from = y + '-07-01', to = (y + 1) + '-06-30';
  const s = season.replace(/\s+/g, ' ').replace(/–/g, '-').trim();
  if (/^year-round$/i.test(s)) return [{from, to}];
  if (/^closed/i.test(s)) return [];
  let start, end;
  const [a, b] = s.split(/-(?=[A-Z0-9])/);
  if (!b) return null;
  const friBefore = /^Fri\.? before Memorial Day$/i.test(b.trim());
  const endMd = friBefore ? [5, 0] : md(b.trim());
  if (!endMd) return null;
  const startFor = year => {
    if (/^4th Sat\.? in Apr\.?$/i.test(a.trim())) return t.lowlandOpener(year);
    if (/^Last Sat\.? in Apr\.?$/i.test(a.trim())) { let d = t.nthWeekday(year, 4, 6, 5); if (d.slice(5, 7) !== '04') d = t.nthWeekday(year, 4, 6, 4); return d; }
    if (/^Sat\.? before Memorial Day$/i.test(a.trim())) return t.addDays(memorialDay(year), -2);
    if (/^First Sat\.? in June$/i.test(a.trim())) return t.nthWeekday(year, 6, 6, 1);
    const m = md(a.trim()); return m ? year + '-' + pad(m[0]) + '-' + pad(m[1]) : null;
  };
  const out = [];
  for (const yy of [y, y + 1]) {
    start = startFor(yy); if (!start) return null;
    end = friBefore ? t.addDays(memorialDay(yy), -3) : yy + '-' + pad(endMd[0]) + '-' + pad(endMd[1]);
    if (end < start) end = friBefore ? t.addDays(memorialDay(yy + 1), -3) : (yy + 1) + end.slice(4);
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
// River entries: an UPPERCASE heading ("SKYKOMISH RIVER - SNOHOMISH CO."), then reaches
// ("from mouth to ... CRC (844)", sometimes over two lines), each with species rows.
const RIVER_HEAD = /^([A-Z][A-Z0-9'().,&/ -]*? RIVER(?:, (?:NORTH|SOUTH|MIDDLE) FORK)?) - ([A-Z/ ]+?) CO\.?/;
function riverEntries(text) {
  const all = new Map();
  let cur = null, reach = null, pending = null;
  const SPECIES_LEAD = /^(All species|All game fish|Other game|Game fish|Other trout|Trout|Kokanee|Salmon|Steelhead|Dolly varden|White sturgeon|Sturgeon)\b/i;
  for (const raw of columns(text)) {
    // Single spaces in the layout join a species, its date and its rule text; split them.
    const line = raw.replace(/\s+$/, '').replace(/\b(Sat\. before Memorial)\s(?=[A-Z])/g, '$1  ')
      .replace(/^(\s*(?:Other game|Other trout|Trout|Salmon|Steelhead|All species|All game fish|Game fish|Kokanee))\s(?=(?:Sat\.|Year-round|Closed|First|Last|4th|\d|Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)\b)/, '$1  ');
    if (!line.trim()) continue;
    const h = line.trim().match(RIVER_HEAD);
    if (h && line.trim() === line.trim().toUpperCase()) { cur = {name: h[1].trim(), county: h[2].trim(), reaches: []}; reach = null; pending = null; all.set(cur.name, cur); continue; }
    if (/^[A-Z0-9'’().,&#/ -]+ - [A-Z/ ]+ CO/.test(line.trim()) && line.trim() === line.trim().toUpperCase()) { cur = null; continue; }
    if (!cur || /Continued on next|Rules in effect|SPECIES\s+DATE|SPECIAL RULES|Washington State Sport|^\s*\d{1,3}\s*$/.test(line)) continue;
    const t2 = line.trim();
    // A reach heading starts in lower case ("from", "all tributaries"), or continues one until "CRC (nnn)".
    if (pending !== null) {
      if (SPECIES_LEAD.test(t2)) { reach = {reach: pending, rows: []}; cur.reaches.push(reach); pending = null; }
      else { pending += ' ' + t2; if (/CRC \(\d+\)\s*$|\)\s*$/.test(t2)) { reach = {reach: pending, rows: []}; cur.reaches.push(reach); pending = null; } continue; }
    }
    if (/^(from|all |entire|mouth|mainstem|upstream|downstream|below|above)\b/.test(t2) || (/CRC \(\d+\)\s*$/.test(t2) && !SPECIES_LEAD.test(t2))) {
      if (/CRC \(\d+\)\s*$/.test(t2)) { reach = {reach: t2, rows: []}; cur.reaches.push(reach); } else pending = t2;
      continue;
    }
    if (!reach) { reach = {reach: null, rows: []}; cur.reaches.push(reach); }
    const parts = t2.split(/\s{2,}/), first = parts[0];
    const isSpecies = /^(All species|All game fish|Other game|Game fish|Trout|Other trout|Kokanee|Salmon|Steelhead|Dolly varden|Sturgeon|White sturgeon|Bass|Largemouth|Smallmouth)/i.test(first);
    if (isSpecies) {
      const row = {species: first, date: '', text: ''};
      for (const p of parts.slice(1)) { if (!row.date && !row.text && DATEISH.test(p)) row.date = p; else row.text += (row.text ? ' ' : '') + p; }
      reach.rows.push(row);
    } else if (reach.rows.length) {
      const row = reach.rows[reach.rows.length - 1];
      for (const p of parts) {
        if (/^(fish|bull trout)$/i.test(p)) continue;
        const dateish = DATEISH.test(p) && !/^\d/.test(p);
        if (dateish && (!row.date || /in$|-$|Memorial$/.test(row.date))) { if (!row.date) row.date = p; else row.date += ' ' + p; }
        else if (/^Day-/.test(p) && /Memorial$/.test(row.date)) row.date += ' ' + p;
        else if (dateish && row.text) reach.rows.push(Object.assign({}, row, {date: p, text: '', species: row.species}));
        else { const last = reach.rows[reach.rows.length - 1]; last.text += (last.text ? ' ' : '') + p; }
      }
    }
  }
  return all;
}
const RIVER_TARGET = [[/^dolly varden/i, null], [/^all species/i, 'all'], [/^(all game fish|other game|game fish)/i, 'game_fish'], [/^(trout|other trout)/i, 'trout'],
  [/^salmon/i, 'salmon'], [/^steelhead/i, 'steelhead'], [/^(white )?sturgeon/i, 'white_sturgeon'], [/^kokanee/i, 'kokanee']];
const SALMON5 = ['chinook', 'coho', 'chum', 'pink', 'sockeye'];
// One river reach's rows -> pamphlet rows with `part` = the reach.
function encodeRiver(entry, edition, waterId, page) {
  const rules = [], skipped = [];
  entry.reaches.forEach((r, ri) => {
    const part = r.reach ? r.reach.replace(/\s*CRC \(\d+\)\s*$/, '').replace(/\s+/g, ' ').trim() : null;
    const name = part ? part.charAt(0).toUpperCase() + part.slice(1) : null;
    r.rows.forEach((row, i) => {
      const tgt = RIVER_TARGET.find(([re]) => re.test(row.species));
      if (!tgt || !tgt[1]) { skipped.push(row.species + ': not an App species'); return; }
      const closedWaters = /closed waters/i.test(row.text);
      if (tgt[1] === 'all' && /^closed (?:on )?(?:sun|mon|tues|wednes|thurs|fri|satur)days/i.test(row.text)) return; // weekday closures, applied below
      if (tgt[1] === 'all' && !closedWaters && !/^closed/i.test(row.text)) return; // gear and method rules
      if (!row.date && !closedWaters) return;
      const ps = closedWaters || /^closed/i.test(row.text) ? [] : periods(row.date, edition);
      if (!ps) { skipped.push(name + ' / ' + row.species + ' "' + row.date + '": season not read'); return; }
      const txt = row.text.replace(/\s+/g, ' ');
      const lim = txt.match(/daily limit (\d+)/i), min = txt.match(/min\. size (\d+(?:\.\d+)?)/i);
      const id = 'pr-' + edition + '-' + waterId.replace(/^w-/, '') + '-' + (ri + 1) + '-' + (i + 1);
      const base = {edition, water_id: waterId, default_for: null, open_periods: ps, season_text: closedWaters ? 'Closed waters' : row.date, gear: null,
        notes: txt.slice(0, 1000) || null, page, limits_from_statewide: /statewide min\. size\/daily limit/i.test(txt), part: name};
      const catchRelease = /catch-and-release|catch and release/i.test(txt) && !/except daily limit/i.test(txt);
      rules.push({rule_id: id, ...base, target: tgt[1], daily_limit: lim ? Number(lim[1]) : null, min_size_in: min && !/except:? cutthroat/i.test(txt) ? Number(min[1]) : null,
        marked_only: tgt[1] === 'steelhead' && (/release (all )?wild steelhead|hatchery steelhead|\(hatchery\)/i.test(txt) || /hatchery/i.test(row.species)), retain: !catchRelease});
      if (tgt[1] === 'trout' && /except:? cutthroat trout/i.test(txt)) {
        const m = txt.match(/cutthroat trout[^.]*?min\. size (\d+)/i);
        if (m) rules.push({rule_id: id + '-cutthroat_trout', ...base, target: 'cutthroat_trout', daily_limit: null, min_size_in: Number(m[1]), marked_only: false, retain: true});
        else if (/release cut-?\s?throat/i.test(txt)) rules.push({rule_id: id + '-cutthroat_trout', ...base, target: 'cutthroat_trout', daily_limit: null, min_size_in: null, marked_only: false, retain: false, limits_from_statewide: false});
      }
      if (tgt[1] === 'salmon') {
        // "Release Chinook and chum", "Release wild coho", "no more than 2 adults", "Release all salmon other than coho".
        const other = txt.match(/release all salmon other than (hatchery )?(chinook|coho|chum|pink|sockeye)/i);
        const rel = (txt.match(/release ((?:(?:adult |wild )?(?:chinook|coho|chum|pink|sockeye)(?:,? (?:and )?)?)+)/i) || [, ''])[1];
        for (const sp of SALMON5) {
          const row2 = {daily_limit: lim ? Number(lim[1]) : null, min_size_in: min ? Number(min[1]) : null, marked_only: false, retain: true};
          let changed = false;
          if (other && sp !== other[2].toLowerCase()) { row2.retain = false; changed = true; }
          if (other && other[1] && sp === other[2].toLowerCase()) { row2.marked_only = true; changed = true; }
          const m = rel.match(new RegExp('(adult |wild )?' + sp, 'i'));
          if (!other && m) { if (/wild/i.test(m[1] || '')) row2.marked_only = true; else row2.retain = false; changed = true; }
          const cap = txt.match(new RegExp('no more than (\\d+) (?:adult |hatchery |wild )?' + sp, 'i'));
          if (cap && row2.retain) { row2.daily_limit = Number(cap[1]); changed = true; }
          if (changed) rules.push({rule_id: id + '-' + sp, ...base, target: sp, ...row2, notes: (base.notes || '') + (m && /adult/i.test(m[1] || '') ? ' (Adults are released; jacks may be kept.)' : '')});
        }
      }
    });
    // "All species: CLOSED Sundays, Mondays, and Tuesdays" in a date range: the reach's
    // seasons hold only on the other days inside that range.
    const DOW = {sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6};
    for (const c of r.rows.filter(x => /^all species/i.test(x.species) && x.date && /^closed (?:on )?(?:sun|mon|tues|wednes|thurs|fri|satur)days/i.test(x.text))) {
      const shut = (c.text.match(/(sun|mon|tues|wednes|thurs|fri|satur)days?/gi) || []).map(d => DOW[d.toLowerCase().slice(0, 3)]);
      const open = [0, 1, 2, 3, 4, 5, 6].filter(d => !shut.includes(d));
      const cps = periods(c.date, edition) || [];
      for (const rule of rules.filter(x => x.part === name)) {
        let ps = rule.open_periods;
        for (const cp of cps) ps = ps.flatMap(p => {
          const lo = p.from > cp.from ? p.from : cp.from, hi = p.to < cp.to ? p.to : cp.to;
          if (lo > hi) return [p];
          const out = [];
          if (p.from < lo) out.push({...p, to: t.addDays(lo, -1)});
          out.push({...p, from: lo, to: hi, days_of_week: open});
          if (hi < p.to) out.push({...p, from: t.addDays(hi, 1)});
          return out;
        });
        rule.open_periods = ps;
        rule.notes = ((rule.notes || '') + ' All species: ' + c.date + ' ' + c.text).trim().slice(0, 1000);
      }
    }
  });
  return {rules, skipped};
}
function parseRivers(file, edition, rivers) {
  const text = fs.readFileSync(file, 'utf8'), found = riverEntries(text), out = [], report = [];
  for (const w of rivers) {
    const want = [w.name, ...(w.aliases || [])].map(n => n.toUpperCase().replace(/^NORTH FORK (.+)$/, '$1, NORTH FORK').replace(/^SOUTH FORK (.+)$/, '$1, SOUTH FORK'));
    const hit = [...found.values()].find(e => want.includes(e.name) || (w.water_id === 'w-green-river' && e.name === 'GREEN (DUWAMISH) RIVER'));
    if (!hit) { report.push({water_id: w.water_id, edition, result: 'not listed'}); continue; }
    const r = encodeRiver(hit, edition, w.water_id, null);
    out.push(...r.rules);
    report.push({water_id: w.water_id, edition, result: hit.reaches.length + ' reaches, ' + r.rules.length + ' rows', entry: hit.name + ' - ' + hit.county + ' CO.', skipped: r.skipped});
  }
  return {rules: out, report};
}
module.exports = {parse, parseRivers, riverEntries, periods, entries, memorialDay};
