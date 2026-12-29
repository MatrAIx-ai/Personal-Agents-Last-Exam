'use strict';
// Parses WDFW emergency filings from the Washington State Register into emergency
// rules for the scoped waters. Recreational sections only: freshwater exceptions
// (WAC 220-312-040), Puget Sound salmon (220-313-060), halibut (220-314-030) and
// crab (220-330-040). Each dated sub-item of a numbered water becomes one rule.
// Every rule keeps its WSR number, order number, filing time and source text.
const fs = require('node:fs'), path = require('node:path');
const t = require('../src/time.cjs');
const MONTHS = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12};
const SECTIONS = /^WAC (220-312-040|220-313-060|220-314-030|220-330-040)(\d{2}[A-Z]?)/;
const text = html => html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8212;|&mdash;/g, '—').replace(/&#8217;|&rsquo;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
  .replace(/&#\d+;/g, ' ').replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n').replace(/\n(?=[a-z,;:.)])/g, ' ').trim();
const pad = n => String(n).padStart(2, '0');
// "March 16 through April 30, 2025" style dates; the year defaults to `year`.
function date(s, year) {
  const m = s.match(/(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?/i);
  if (!m) return null;
  return {date: (m[3] || year) + '-' + pad(MONTHS[m[1].toLowerCase()]) + '-' + pad(m[2]), explicitYear: !!m[3]};
}
function range(s, year) {
  const [a, b] = s.split(/\s+(?:through|to|until)\s+/i);
  const from = date(a || '', year), until = b && !/further notice/i.test(b) ? date(b, (b.match(/\d{4}/) || [year])[0]) : null;
  if (!from) return null;
  if (until && !from.explicitYear && until.date < from.date) from.date = (Number(until.date.slice(0, 4)) - 1) + from.date.slice(4);
  return {from: from.date, to: until ? until.date : null};
}
const SPECIES = [[/hatchery steelhead|steelhead/i, 'steelhead'], [/chinook/i, 'chinook'], [/coho/i, 'coho'], [/chum/i, 'chum'], [/pink/i, 'pink'], [/sockeye/i, 'sockeye'],
  [/\bsalmon\b/i, 'salmon'], [/dungeness|crab/i, 'dungeness_crab'], [/halibut/i, 'pacific_halibut'], [/kokanee/i, 'kokanee'], [/\btrout\b/i, 'trout'], [/game fish/i, 'game_fish'],
  [/sturgeon/i, 'white_sturgeon'], [/all species/i, 'all']];
const DAYS = {sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6};
function daysOf(s) {
  if (/seven days a week|open daily/i.test(s)) return null;
  const range = s.match(/(sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?\s+(?:through|-)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)/i);
  if (range && !/closed\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)/i.test(s.slice(0, range.index + 7))) {
    const out = [];
    for (let d = DAYS[range[1].toLowerCase()]; ; d = (d + 1) % 7) { out.push(d); if (d === DAYS[range[2].toLowerCase()]) break; }
    return out;
  }
  // "on Thursdays, Fridays, Saturdays, Sundays, and Mondays"
  const list = s.match(/\b(?:on|from|open) ((?:(?:sun|mon|tues|wednes|thurs|fri|satur)days?,?\s*(?:and\s+)?){2,7})/i);
  if (list) return [...new Set((list[1].match(/(sun|mon|tues|wednes|thurs|fri|satur)day/gi) || []).map(d => DAYS[d.toLowerCase()]))].sort();
  return null;
}
// Interpret one rule text. Unclear wording keeps the text in the summary and is
// counted as low confidence in the parse report. Returns the general rule plus
// species-specific rules for each "Release ..." clause, general first, so the
// specific ones override it when rules are merged.
const SALMON = ['chinook', 'coho', 'chum', 'pink', 'sockeye'];
function speciesIn(label) {
  const out = [];
  for (const [re, id] of SPECIES) if (re.test(label) && !out.includes(id)) out.push(id);
  if (out.includes('steelhead') && out.includes('salmon') === false && /salmon/i.test(label)) out.push('salmon');
  return out;
}
function interpret(s, defaultSpecies) {
  let body = s, sp = defaultSpecies.slice();
  const label = s.match(/^([A-Z][A-Za-z ,/-]{2,50}?)[:;]\s+/);
  if (label && speciesIn(label[1]).length) { sp = speciesIn(label[1]); body = s.slice(label[0].length); }
  const params = {}, lim = body.match(/daily limit (?:is )?(?:[a-z]+ )?\(?(\d+)\)?/i), dows = daysOf(body);
  if (lim) params.daily_limit = Number(lim[1]);
  if (dows && dows.length < 7) params.days_of_week = dows;
  let action, confidence = 'high';
  const lead = body.split(/[.;]/)[0];
  if (/closed waters|^\s*closed\b|closed to (all )?fishing|it is unlawful to fish/i.test(lead) && !/\bopen\b/i.test(lead)) action = 'close';
  else if (/closed to (the )?retention|^\s*release all\b(?! salmon other than)|catch and release|catch-and-release/i.test(lead)) { action = 'retention_change'; params.retain = false; }
  // A dated rule with a daily limit sets a season: it opens the fishery for its dates.
  else if (/permissible to fish|\bopen\b|daily limit|min\. size|minimum size/i.test(body)) action = 'open';
  else if (/gear|hook|bait/i.test(body)) { action = 'gear_change'; params.gear = body.slice(0, 300); }
  else { action = null; confidence = 'low'; }
  // No label: take the species named in the first sentence ("Salmon daily limit is 2 coho").
  if (!sp.length) sp = speciesIn(body.split(/[.;]/)[0]).filter(x => x !== 'all');
  if (/odd days|even days/i.test(body)) confidence = 'low';
  if (!sp.length) { sp = ['all']; if (action !== 'close') confidence = 'low'; }
  const extra = [];
  if (action !== 'close' && action !== 'retention_change') {
    const other = body.match(/release all salmon other than (hatchery |marked )?(chinook|coho|pink|chum|sockeye)/i);
    if (other) {
      extra.push({species: SALMON.filter(x => x !== other[2].toLowerCase()), action: 'retention_change', params: {retain: false}});
      if (other[1]) extra.push({species: [other[2].toLowerCase()], action: 'retention_change', params: {marked_only: true}});
    }
    for (const m of body.matchAll(/release ((?:wild |unmarked )?(?:chinook|coho|chum|pink|sockeye|steelhead)(?:,? (?:and )?(?:wild |unmarked )?(?:chinook|coho|chum|pink|sockeye|steelhead))*)/gi)) {
      for (const part of m[1].split(/,? and |, /i)) {
        const wild = /wild|unmarked/i.test(part), id = part.replace(/wild|unmarked/i, '').trim().toLowerCase();
        if (!id || other) continue;
        extra.push({species: [id], action: 'retention_change', params: wild ? {marked_only: true} : {retain: false}});
      }
    }
  }
  return {species: sp, action, params, confidence, extra};
}
// Water matchers built from the scoped waters (marine areas by number, others by name).
function matchers(waters) {
  const marine = new Map(waters.filter(w => w.kind === 'marine_area').map(w => [w.crc_area, w.water_id]));
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Longest names first, so "Stillaguamish River, North Fork" claims the fork and not the main stem.
  const named = waters.filter(w => w.kind !== 'marine_area').flatMap(w => [w.name, ...(w.aliases || [])].map(n => ({id: w.water_id, name: n,
    re: new RegExp('\\b' + esc(n).replace(/^Lake (.+)$/, '(?:Lake $1|$1 Lake)') + '\\b', 'i'), county: w.county}))).sort((a, b) => b.name.length - a.name.length);
  return header => {
    const out = new Set();
    let rest = header;
    const areas = header.match(/(?:Marine|Catch Record Card) Areas?\s+((?:\d{1,2}(?:-\d)?|east of the Bonilla-Tatoosh line|and|,|\s)+)/i);
    if (areas) for (const a of areas[1].match(/\b\d{1,2}(?:-\d)?\b/g) || []) if (marine.has(a)) out.add(marine.get(a));
    for (const n of named) if (n.re.test(rest) && (!n.county || new RegExp(n.county, 'i').test(header) || !/\(\w+ Co/i.test(header))) { out.add(n.id); rest = rest.replace(n.re, ' '); }
    return [...out];
  };
}
function parseFiling(file, issue) {
  const body = text(fs.readFileSync(file, 'utf8'));
  const head = body.match(/WSR (\d{2}-\d{2}-\d{3})[\s\S]{0,200}?\[Order ([\w-]+)\s*[—-]\s*Filed ([A-Za-z]+\.? \d{1,2}, \d{4}),\s*([\d:]+\s*[ap]\.m\.)?,?\s*effective ([^\]]+)\]/i);
  if (!head) return null;
  const filedDate = date(head[3], head[3].slice(-4)).date, clock = (head[4] || '12:00 p.m.').match(/(\d{1,2}):(\d{2})\s*([ap])/i);
  const hh = clock ? (Number(clock[1]) % 12) + (clock[3].toLowerCase() === 'p' ? 12 : 0) : 12;
  const filed = t.at(filedDate, pad(hh) + ':' + (clock ? clock[2] : '00'));
  const effHead = /immediately|upon filing/i.test(head[5]) ? filed : (() => { const d = date(head[5], filedDate.slice(0, 4)); return d ? t.at(d.date, '00:01') : filed; })();
  const purpose = (body.match(/Purpose:([\s\S]*?)Citation of Rules Affected/i) || [, ''])[1].trim();
  const repeals = [...(body.match(/Citation of Rules Affected by this Order:([\s\S]*?)Statutory Authority/i) || [, ''])[1].matchAll(/Repealing WAC ([\d-]+[A-Z]?)(?:\s+and\s+([\d-]+[A-Z]?))?|(?:,|and)\s+(220-[\d-]+[A-Z])/g)]
    .flatMap(m => [m[1], m[2], m[3]]).filter(Boolean);
  const sections = [];
  const parts = body.split(/\n(?=NEW SECTION\n)/);
  for (const part of parts) {
    const m = part.replace(/^NEW SECTION\n/, '').match(SECTIONS);
    if (!m) continue;
    sections.push({id: m[1] + m[2], wac: m[1], text: part.replace(/^NEW SECTION\n/, '')});
  }
  const repealsAt = [...body.matchAll(/following section[s]? of the Washington Administrative Code (?:is|are) repealed,? effective ([^:]+):\s*([\s\S]{0,400})/gi)]
    .map(m => ({at: m[1], ids: (m[2].match(/220-\d{3}-\d{5}[A-Z]?/g) || [])}));
  return {wsr: head[1], issue, order_no: 'Order ' + head[2], filed, effective: effHead, purpose, repeals, repealsAt, sections, url: 'https://lawfilesext.leg.wa.gov/law/WSR/20' + issue.slice(0, 2) + '/' + issue.slice(3) + '/' + head[1] + '.htm'};
}
function rulesFrom(filing, match) {
  const out = [], report = [];
  for (const sec of filing.sections) {
    const year = (sec.text.match(/\b(20\d{2})\b/) || [, filing.filed.slice(0, 4)])[1];
    const intro = sec.text.split(/\n\(1\)/)[0];
    const M = '(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?\\s+\\d{1,2}(?:,?\\s*\\d{4})?';
    const em = intro.match(new RegExp('effective\\s+(?:\\d{1,2}:\\d{2}\\s*[ap]\\.m\\.\\s*)?(' + M + ')(?:\\s*,?\\s*(?:through|until|to)\\s+(?:\\d{1,2}:\\d{2}\\s*[ap]\\.m\\.\\s*)?(' + M + '|further notice))?', 'i'));
    const secRange = em ? range(em[1] + (em[2] ? ' through ' + em[2] : ''), year) : null;
    const defaultSpecies = sec.wac === '220-330-040' ? ['dungeness_crab'] : sec.wac === '220-314-030' ? ['pacific_halibut'] : sec.wac === '220-313-060' ? ['salmon'] : [];
    let items = sec.text.split(/\n\((\d+)\)\s*\n?/).slice(1);
    // A section with one water and no numbered items: the lines after the intro.
    if (!items.length) { const body = sec.text.split('\n').slice(2).join('\n').trim(); if (body) items = ['1', body]; }
    for (let i = 0; i < items.length; i += 2) {
      const item = items[i + 1] || '', colon = item.indexOf(':');
      const header = colon > 0 ? item.slice(0, colon) : item.slice(0, 200);
      const waters = match(header);
      if (!waters.length) continue;
      // Parts of a marine area ("Those waters of Marine Area 7 south and west of a line ...") are not
      // modelled; the App keeps whole-area rules only.
      if (/^(those waters|the portion|that portion|waters of)\b/i.test(header.trim()) || /\bwaters of [A-Z][a-z]+ (Inlet|Bay|Canal|Harbor|Passage)\b.*\b(north|south|east|west)(erly)? of\b/.test(header) ||
          (/\b(north|south|east|west)(erly)? of (a|the) line\b/i.test(header) && !/\bexcept\b/i.test(header.split(/(north|south|east|west)(erly)? of (a|the) line/i)[0]))) {
        report.push({rule_id: null, wsr: filing.wsr, section: sec.id, waters, confidence: 'skipped', text: 'part of an area: ' + header.replace(/\s+/g, ' ').slice(0, 200)});
        continue;
      }
      const rest = colon > 0 ? item.slice(colon + 1) : item;
      const headSpecies = speciesIn((rest.match(/^\s*([A-Z][A-Za-z ,/-]{2,40});/) || [, ''])[1]).concat([]);
      // Lettered sub-items (a), (b) ...; roman sub-items (i), (ii) ... under a dated
      // letter inherit its dates.
      const tokens = rest.split(/\n?\(([a-z]{1,4})\)\s*/), lead = tokens[0].trim(), pieces = [];
      const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
      let prevLetter = null, parentDate = null, inPart = false, skippedPart = false;
      for (let q = 1; q < tokens.length; q += 2) {
        const label = tokens[q], body = (tokens[q + 1] || '').trim();
        const roman = ROMAN.includes(label) && !(label === 'i' && prevLetter === 'h') && !(label.length === 1 && label !== 'i' && label !== 'v' && label !== 'x');
        // Items under a part of the area ("(a) Waters north of Ayock Point:") belong to that part.
        if (!roman) inPart = /^(waters|those waters|the portion|that portion|contiguous waters)\b/i.test(body) && /:\s*$/.test(body);
        if (inPart) { skippedPart = true; report.push({rule_id: null, wsr: filing.wsr, section: sec.id, waters, confidence: 'skipped', text: 'part of an area: ' + body.slice(0, 160)}); continue; }
        if (!roman) {
          prevLetter = label;
          const dm = body.match(/^(.*?\d{1,2}(?:,?\s*\d{4})?(?:\s*,?\s*(?:through|until|to)\s+[^:]*?)?):\s*$/i);
          parentDate = dm ? dm[1] : null;
          if (!dm) pieces.push(body);
        } else pieces.push(parentDate ? parentDate + ': ' + body : body);
      }
      if (!pieces.length && !skippedPart) pieces.push(rest.trim());
      else if (lead && !/^[A-Z][A-Za-z ,/-]{2,40};?$/.test(lead) && pieces.length === 0) pieces.unshift(lead);
      pieces.forEach((piece, k) => {
        const dm = piece.match(/^((?:effective\s+)?(?:\d{1,2}:\d{2}\s*[ap]\.m\.\s*)?(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s*\d{4})?(?:\s*,?\s*(?:through|until|to)\s+(?:\d{1,2}:\d{2}\s*[ap]\.m\.\s*)?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s*\d{4})?|further notice))?)\s*[:,]\s*/i);
        const own = dm ? range(dm[1].replace(/^effective\s+/i, '').replace(/\d{1,2}:\d{2}\s*[ap]\.m\.\s*/gi, ''), year) : null;
        const ruleText = (dm ? piece.slice(dm[0].length) : piece).replace(/\s+/g, ' ').split(/\s*\bREPEALER\b/)[0].trim();
        // Dates inside the rule text ("Open August 16 through September 30", "Open through June 30, 2025").
        let inner = !own && ruleText.match(/((?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s*\d{4})?)\s+through\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s*\d{4})?)/i);
        const innerRange = inner ? range(inner[1] + ' through ' + inner[2], year) : null;
        const thru = !own && !innerRange && ruleText.match(/\bthrough\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s*\d{4})?)/i);
        const from = own?.from || innerRange?.from || secRange?.from;
        const to = own ? own.to : innerRange ? innerRange.to : thru ? date(thru[1], (thru[1].match(/\d{4}/) || [year])[0]).date : secRange?.to;
        if (!from || !ruleText) return;
        // Not a rule for the whole water: a sub-area or reach heading, a definition.
        // A piece starting in lower case continues a sentence of another rule ("on days open for halibut ...").
        if (/:\s*$/.test(ruleText) || /is defined as/i.test(ruleText) || /^(from|waters (north|south|east|west|of)|those waters|the portion)\b/i.test(ruleText) || (/^[a-z]/.test(ruleText) && !/^it is (permissible|unlawful)/.test(ruleText))) {
          report.push({rule_id: null, wsr: filing.wsr, section: sec.id, waters, confidence: 'skipped', text: 'sub-area, reach or definition: ' + ruleText.slice(0, 200)});
          return;
        }
        // A named sub-area inside the water ("Commencement Bay (east of ...): Closed") is not the whole water.
        if (/^[A-Z][A-Za-z .'-]{3,60}\s\(/.test(ruleText) && !speciesIn(ruleText.split('(')[0]).length) {
          report.push({rule_id: null, wsr: filing.wsr, section: sec.id, waters, confidence: 'skipped', text: 'sub-area: ' + ruleText.slice(0, 200)});
          return;
        }
        const {species, action, params, confidence, extra} = interpret(ruleText, headSpecies.length ? headSpecies : defaultSpecies);
        if (!action) { report.push({rule_id: null, wsr: filing.wsr, section: sec.id, waters, confidence: 'skipped', text: 'no action read: ' + ruleText.slice(0, 200)}); return; }
        const effFrom = t.before(t.at(from, '00:00'), filing.filed) && from === t.localDate(filing.filed) ? filing.effective : t.at(from, '00:01');
        const until = to ? t.startOfNextDay(to) : null;
        if (until && !t.before(effFrom, until)) return;
        const id = 'wsr-' + filing.wsr + '-' + sec.id.slice(-3).toLowerCase() + '-' + ((i / 2) + 1) + (pieces.length > 1 ? String.fromCharCode(97 + k) : '');
        const place = header.replace(/\s+/g, ' ').split(/,? except | \(|,? from /)[0].trim();
        const summary = (place.slice(0, 140) + ': ' + ruleText).slice(0, 500);
        out.push({rule_id: id, order_no: filing.order_no, source: 'register', published_at: filing.filed, recorded_at: null, effective_from: effFrom, effective_until: until,
          waters, species, action, params, summary, reason: filing.purpose.replace(/\s+/g, ' ').slice(0, 2000) || null,
          citation: {wsr_issue: filing.issue, wsr_number: filing.wsr, filed: t.localDate(filing.filed), url: filing.url, page: null}, rescinded: null, label: 'real',
          _section: sec.id});
        report.push({rule_id: id, wsr: filing.wsr, section: sec.id, waters, species, action, confidence, text: ruleText.slice(0, 300)});
        extra.forEach((x, n) => {
          const base = out[out.length - 1 - n];
          out.push({...base, rule_id: id + '-r' + (n + 1), species: x.species, action: x.action, params: {...x.params}, citation: {...base.citation}});
          report.push({rule_id: id + '-r' + (n + 1), wsr: filing.wsr, section: sec.id, waters, species: x.species, action: x.action, confidence, text: 'release clause of ' + id});
        });
      });
    }
  }
  return {rules: out, report};
}
// Apply repeals: a later filing that repeals a section ends that section's rules
// at the later filing's effective time.
function applyRepeals(filings, rules) {
  for (const f of filings) {
    for (const id of f.repeals) for (const r of rules.filter(x => x._section === id && x.published_at < f.filed)) {
      const at = f.effective;
      if (r.effective_until && !t.before(at, r.effective_until)) continue;
      if (!t.before(r.effective_from, at)) continue;
      r.rescinded = {effective_at: at, summary: 'Replaced by WSR ' + f.wsr + ' (' + f.order_no + ').', published_at: f.filed};
    }
  }
  for (const r of rules) delete r._section;
  return rules;
}
function parseAll(raw, waters) {
  const match = matchers(waters), filings = [], rules = [], report = [];
  const dir = path.join(raw, 'wsr');
  for (const issue of fs.readdirSync(dir).filter(d => /^\d{2}-\d{2}$/.test(d)).sort()) {
    for (const f of fs.readdirSync(path.join(dir, issue)).filter(f => /^\d{2}-\d{2}-\d{3}[A-Z]?\.htm$/.test(f)).sort()) {
      const filing = parseFiling(path.join(dir, issue, f), issue);
      if (!filing) { report.push({file: issue + '/' + f, error: 'header not parsed'}); continue; }
      filings.push(filing);
      const r = rulesFrom(filing, match);
      rules.push(...r.rules); report.push(...r.report);
    }
  }
  filings.sort((a, b) => t.ms(a.filed) - t.ms(b.filed));
  return {filings, rules: applyRepeals(filings, rules), report};
}
module.exports = {parseAll, parseFiling, rulesFrom, interpret, range, text};
if (require.main === module) {
  const raw = path.resolve(process.argv[2]);
  const {waters} = require('./build-seed.cjs').waters(raw);
  const r = parseAll(raw, waters);
  const recreational = r.filings.filter(f => f.sections.length);
  console.log('filings', r.filings.length, 'with recreational sections', recreational.length, 'rules', r.rules.length, 'low confidence', r.report.filter(x => x.confidence === 'low').length);
  const by = {}; for (const x of r.rules) by[x.effective_from.slice(0, 7)] = (by[x.effective_from.slice(0, 7)] || 0) + 1;
  console.log(JSON.stringify(by));
  for (const x of r.rules.slice(0, 6)) console.log(JSON.stringify({id: x.rule_id, w: x.waters, s: x.species, a: x.action, p: x.params, f: x.effective_from, u: x.effective_until, sum: x.summary.slice(0, 160)}));
}
