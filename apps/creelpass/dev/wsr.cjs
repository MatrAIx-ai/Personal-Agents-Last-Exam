'use strict';
// Parses WDFW emergency filings from the Washington State Register into emergency
// rules for the scoped waters. Recreational sections only: freshwater exceptions
// (WAC 220-312-040), Puget Sound salmon (220-313-060), halibut (220-314-030) and
// crab (220-330-040). Every rule keeps its WSR number, order number, filing time and
// source text.
//
// A section reads as: an opening clause (dates, and for crab and halibut "it is
// unlawful to fish ... except as provided", which closes the named areas), then
// numbered items. An item names a place (marine areas, a part of an area, a river
// reach) and holds segments: text with its own place and dates. Sub-items that share
// a place and dates are read together, so "(i) Open Fridays through Mondays (ii) Daily
// limit 2" is one opening limited to those days. A part of an area that the App does
// not model as its own water is kept as `params.part`; the rest of the area is not
// changed by it. Anything that cannot be read is reported, not guessed.
const fs = require('node:fs'), path = require('node:path');
const t = require('../src/time.cjs');
const MONTHS = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12};
const SECTIONS = /^WAC (220-312-040|220-313-060|220-314-030|220-330-040)(\d{2}[A-Z]?)/;
const text = html => html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8212;|&mdash;/g, '—').replace(/&#8217;|&rsquo;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
  .replace(/&#\d+;/g, ' ').replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n').replace(/\n(?=[a-z,;:.)])/g, ' ').trim();
const pad = n => String(n).padStart(2, '0');
const MON = '(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\\.?';
const CLOCK = '(?:\\d{1,2}:\\d{2}\\s*[ap]\\.?m\\.?\\s*)';
const DAY = MON + '\\s+\\d{1,2}(?:,?\\s*\\d{4})?';
// "March 16 through April 30, 2025" style dates; the year defaults to `year`.
function date(s, year) {
  const m = s.match(/(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?/i);
  if (!m) return null;
  return {date: (m[3] || year) + '-' + pad(MONTHS[m[1].toLowerCase().slice(0, 3)]) + '-' + pad(m[2]), explicitYear: !!m[3]};
}
function range(s, year) {
  const [a, b] = s.replace(new RegExp(CLOCK, 'gi'), '').split(/\s+(?:through|to|until)\s+/i);
  const yearOf = x => (x.match(/\d{4}/) || [year])[0];
  const until = b && !/further notice/i.test(b) ? date(b, yearOf(b)) : null;
  const from = date(a || '', until && !/\d{4}/.test(a) ? until.date.slice(0, 4) : yearOf(a));
  if (!from) return null;
  if (until && !from.explicitYear && until.date < from.date) from.date = (Number(until.date.slice(0, 4)) - 1) + from.date.slice(4);
  return {from: from.date, to: until ? until.date : null, open_ended: !!b && /further notice/i.test(b)};
}
// A list of dates in one sentence: "April 30; May 1, 3, 7, and 31; June 4, 2026".
function dateList(s, year) {
  const y = (s.match(/\b(20\d{2})\b/) || [, year])[1], out = [];
  for (const m of s.matchAll(new RegExp('(' + MON + ')\\s+((?:\\d{1,2}(?:,?\\s*(?:and\\s+)?)?)+)', 'gi'))) {
    const mon = MONTHS[m[1].toLowerCase().replace(/\./, '').slice(0, 3)];
    for (const d of m[2].match(/\b\d{1,2}\b/g) || []) if (Number(d) <= 31) out.push(y + '-' + pad(mon) + '-' + pad(d));
  }
  return [...new Set(out)].sort();
}
const SPECIES = [[/dolly varden|bull trout/i, '-'], [/hatchery steelhead|steelhead/i, 'steelhead'], [/chinook/i, 'chinook'], [/coho/i, 'coho'], [/\bchum\b/i, 'chum'], [/\bpink/i, 'pink'], [/sockeye/i, 'sockeye'],
  [/\bsalmon\b/i, 'salmon'], [/dungeness|\bcrab\b/i, 'dungeness_crab'], [/halibut/i, 'pacific_halibut'], [/kokanee/i, 'kokanee'], [/\btrout\b/i, 'trout'], [/game ?fish/i, 'game_fish'],
  [/white sturgeon|sturgeon/i, 'white_sturgeon'], [/^all species\b/i, 'all']];
const SALMON = ['chinook', 'coho', 'chum', 'pink', 'sockeye'];
function speciesIn(label) {
  const out = [];
  // Dolly Varden and bull trout are not App species, and "bull trout" is not the trout group.
  const named = /dolly varden|bull trout/i.test(label) ? label.replace(/dolly varden|bull trout/gi, '') : label;
  for (const [re, id] of SPECIES) if (id !== '-' && re.test(named) && !out.includes(id)) out.push(id);
  return out;
}
const DAYS = {sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6};
const dayNo = s => DAYS[s.toLowerCase().slice(0, 3)];
const WD = '(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?s?';
// Days of the week a sentence limits fishing to, or null for every day.
function daysOf(s) {
  if (/seven days a week|open daily|every day/i.test(s)) return null;
  const span = s.match(new RegExp('\\b(' + WD + ')\\s+(?:through|-)\\s+(' + WD + ')\\b', 'i'));
  if (span && !/closed\s*$/i.test(s.slice(0, span.index))) {
    const out = [];
    for (let d = dayNo(span[1]); ; d = (d + 1) % 7) { out.push(d); if (d === dayNo(span[2])) break; }
    return out.sort();
  }
  const list = s.match(new RegExp('\\b(?:on|from|open)\\s+((?:' + WD + ',?\\s*(?:and\\s+|or\\s+)?){2,7})', 'i'));
  if (list) return [...new Set((list[1].match(new RegExp(WD, 'gi')) || []).map(dayNo))].sort();
  return null;
}
// "from 12:01 a.m. Friday through 11:59 a.m. Monday each week"
function weeklyWindow(s) {
  const m = s.match(new RegExp('from\\s+(\\d{1,2}):(\\d{2})\\s*([ap])\\.?m\\.?\\s+(' + WD + ')\\s+(?:through|until|to)\\s+(\\d{1,2}):(\\d{2})\\s*([ap])\\.?m\\.?\\s+(' + WD + ')\\s+each week', 'i'));
  if (!m) return null;
  const hhmm = (h, mm, ap) => pad((Number(h) % 12) + (ap.toLowerCase() === 'p' ? 12 : 0)) + ':' + mm;
  return {from_day: dayNo(m[4]), from_time: hhmm(m[1], m[2], m[3]), to_day: dayNo(m[8]), to_time: hhmm(m[5], m[6], m[7])};
}
// --- places ---------------------------------------------------------------
const AREAS = ['5', '6', '7', '8-1', '8-2', '9', '10', '11', '12', '13'];
const ALL_AREAS = ['1', '2', '3', '4', ...AREAS];
// Short, stable names for the parts of areas that orders and the pamphlet name, so an
// order about a part meets the pamphlet's rule for the same part.
const PARTS = [
  [/tulalip terminal area/i, 'Tulalip Terminal Area'], [/tulalip bay/i, 'Tulalip Bay'],
  [/north of (?:a line projected due east from )?ayock point/i, 'Waters north of Ayock Point'],
  [/south of (?:a line projected due east from )?ayock point/i, 'Waters south of Ayock Point'],
  [/south\s*and west of a line projected from village point/i, 'Waters south and west of the Village Point line'],
  [/north and east of a line projected from village point/i, 'Waters north and east of the Village Point line'],
  [/year-round piers/i, 'Year-round piers'], [/bellingham bay/i, 'Bellingham Bay'], [/commencement bay|cliff house restaurant|sperry ocean dock/i, 'Commencement Bay'],
  [/south of a line (?:drawn )?from foulweather bluff to olele point|northern hood canal/i, 'Northern Hood Canal (south of Foulweather Bluff-Olele Point)'],
  [/edmonds public fishing pier/i, 'Edmonds Public Fishing Pier'], [/port angeles harbor/i, 'Port Angeles Harbor'], [/dungeness bay/i, 'Dungeness Bay'],
  [/east of a true north[-\/]south line through the (?:number|#) ?2 buoy/i, 'Waters east of the Ediz Hook buoy line'],
  [/west of a true north[-\/]south line through the (?:number|#) ?2 buoy/i, 'Waters west of the Ediz Hook buoy line'], [/freshwater bay/i, 'Freshwater Bay'],
  [/shilshole bay|elliott bay/i, 'Shilshole Bay and Elliott Bay'], [/agate pass/i, 'Agate Pass'],
  [/hoodsport|finch creek/i, 'Hoodsport hatchery zone (Finch Creek)'], [/from marine drive/i, 'From Marine Drive to the forks'],
  [/north of the hwy\.? 520 bridge/i, 'Waters north of the SR 520 Bridge and east of the Montlake Bridge'], [/kydaka point|shipwreck point/i, 'Kydaka Point Area'],
  [/johnson point|devil'?s head/i, 'Waters north and west of the Johnson Point-Devils Head line'], [/carr inlet/i, 'Carr Inlet'], [/sinclair inlet/i, 'Sinclair Inlet and Port Orchard'], [/east of the bonilla-tatoosh line/i, null]
];
function partName(s) {
  const clean = s.replace(/\s+/g, ' ').trim();
  for (const [re, name] of PARTS) if (re.test(clean)) return name;
  let name = clean.replace(/^(the|those|that) (portion|waters) of /i, '').replace(/\s*\([^)]*\)/g, '').replace(/\s*\(.*$/, '').replace(/[.,;:\s]+$/, '');
  if (name.length > 160) name = name.slice(0, 160).replace(/\s+\S*$/, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}
// Marine areas named in a heading: "Marine Areas 5 through 10", "Marine areas 4 east of
// the Bonilla-Tatoosh line, 5, 6, 8-1, 8-2, and 9", "Catch Record Card Area 8-2; the
// Tulalip Terminal Area", "12 north of a line projected due east from Ayock Point".
function marineAreas(s) {
  const m = s.match(/(?:Marine|Catch Record Card)\s+Areas?,?\s+([\s\S]*)$/i);
  if (!m) return [];
  let body = m[1].split(/[:;(]/)[0];
  body = body.replace(/\bMarine Areas?\s*/gi, '');
  const out = [];
  for (const tok of body.split(/,\s*(?:and\s+)?|\s+and\s+(?=\d)/i)) {
    const r = tok.trim().match(/^(\d{1,2}(?:-\d)?)(?:\s+(?:through|to)\s+(\d{1,2}(?:-\d)?))?\s*(.*)$/i);
    if (!r) continue;
    const exp = a => a === '8' ? ['8-1', '8-2'] : [a];
    let list = exp(r[1]);
    if (r[2]) { const i = ALL_AREAS.indexOf(exp(r[1])[0]), j = ALL_AREAS.indexOf(exp(r[2]).slice(-1)[0]); if (i >= 0 && j >= i) list = ALL_AREAS.slice(i, j + 1); }
    const rest = r[3].replace(/,?\s*except\b.*$/i, '').trim();
    for (const a of list) out.push({area: a, part: rest && /\b(north|south|east|west)(erly)?\b|\bwaters of\b/i.test(rest) ? partName(rest) : null});
  }
  return out;
}
function exceptions(s) {
  const m = s.match(/,?\s*except\s+(?:for\s+)?([\s\S]+)$/i);
  if (!m) return [];
  // Parentheses describe a part ("year-round piers (A, B and C)"); drop them before splitting the list.
  let body = m[1].replace(/\s+/g, ' '), prev;
  do { prev = body; body = body.replace(/\([^()]*\)/g, ''); } while (body !== prev);
  return [...new Set(body.split(/,\s*(?:and\s+)?|\s+and\s+(?=(?:waters|the|areas|year-round))|\.\s+/i).map(x => x.trim().replace(/\s+remain closed[\s\S]*$/i, ''))
    .filter(x => x && !/closed to salmon|permanent rule|areas closed/i.test(x)).map(partName))];
}
function placeMatcher(waters) {
  const marine = new Map(waters.filter(w => w.kind === 'marine_area').map(w => [w.crc_area, w.water_id]));
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = waters.filter(w => w.kind !== 'marine_area').flatMap(w => [w.name, ...(w.aliases || [])].map(n => ({id: w.water_id, kind: w.kind, name: n,
    re: new RegExp('^\\s*' + esc(n).replace(/^Lake (.+)$/, '(?:Lake $1|$1 Lake)').replace(/^(.+) River$/, '$1(?: \\([A-Za-z]+\\))? River') + '\\b(?!,? (?:North|South|Middle|East|West) Fork)', 'i')})))
    .sort((a, b) => b.name.length - a.name.length);
  // Returns {targets: [{water_id, part}], except: [part]} or null when no scoped water is named.
  return heading => {
    const h = heading.replace(/\s+/g, ' ').trim();
    const sub = h.match(/^(?:those waters|the portion|that portion|waters) of (?:Marine|Catch Record Card) Area (\d{1,2}(?:-\d)?)\b\s*([\s\S]*)$/i);
    if (sub) {
      const id = marine.get(sub[1]);
      return id ? {targets: [{water_id: id, part: partName(sub[2])}], except: []} : null;
    }
    if (/^(?:Marine|Catch Record Card) Areas?\b/i.test(h)) {
      const semi = h.match(/^([^;]*);\s*(?:the\s+)?(.+)$/);
      const areas = marineAreas(semi ? semi[1] : h).filter(a => marine.has(a.area));
      if (!areas.length) return null;
      const semiExcept = semi && /^except\b/i.test(semi[2]);
      const part = semi && !semiExcept ? partName(semi[2]) : null;
      return {targets: areas.map(a => ({water_id: marine.get(a.area), part: a.part || part})), except: exceptions(semiExcept ? h.replace(/;\s*except/i, ', except') : semi ? semi[1] : h)};
    }
    for (const n of named) {
      const m = h.match(n.re);
      if (!m) continue;
      const after = h.slice(m[0].length).replace(/^\s*(?:\([^)]*\))?\s*[,;]?\s*/, '');
      const reach = after.match(/^((?:from|waters)\b[\s\S]*)$/i);
      return {targets: [{water_id: n.id, part: reach ? partName(reach[1]) : null}], except: exceptions(after.replace(/^(?:from|waters)\b[\s\S]*$/i, ''))};
    }
    return null;
  };
}
// --- reading rule text ----------------------------------------------------
// One segment's text -> rules. Returns [] when it holds no rule the App can apply.
function interpret(s, defaultSpecies, year, period) {
  const body = s.replace(/\s+/g, ' ').trim();
  const lead = body.split(/[.;]/)[0];
  let sp = defaultSpecies.slice();
  const label = body.match(/^([A-Z][A-Za-z ,/-]{2,50}?)[:;]\s+/);
  let rest = body;
  if (label && speciesIn(label[1]).length) { sp = speciesIn(label[1]); rest = body.slice(label[0].length); }
  else if (/^(salmon|halibut|crab|steelhead|chinook|coho)\b/i.test(lead)) sp = speciesIn(lead.split(/\b(daily|open|closed|release|min)/i)[0]) .length ? speciesIn(lead.split(/\b(daily|open|closed|release|min)/i)[0]) : sp;
  if (!sp.length) sp = speciesIn(lead).filter(x => !/release/i.test(lead) || true);
  // "Closed Waters." with no species named closes the place to all fishing.
  if (!sp.length && /^closed waters\b/i.test(rest.trim())) sp = ['all'];
  if (!sp.length) return {rules: [], note: 'no species the App tracks'};
  // Text about other species only (sablefish, bottomfish, landing rules) is not a fishing rule here.
  if (/sablefish|bottomfish|land(?:ed|ing)? (?:halibut )?into a port|annual limit|clean and portion|punishable under/i.test(rest) && !/\bopen\b|closed|daily limit/i.test(rest.replace(/sablefish[\s\S]*/i, ''))) return {rules: [], note: 'not a season or limit'};
  const params = {};
  const lim = rest.match(/daily limit (?:is )?(?:of )?(?:[a-z]+ )?\(?(\d+)\)?/i);
  if (lim) params.daily_limit = Number(lim[1]);
  const exceptSize = rest.match(/except (cutthroat trout|wild rainbow trout|[a-z ]+?)(?: and (cutthroat trout|wild rainbow trout))?,? min(?:imum|\.)? size (?:is )?(\d+(?:\.\d+)?)/i);
  const min = (exceptSize ? rest.replace(exceptSize[0], '') : rest).match(/min(?:imum|\.)? size (?:is )?(\d+(?:\.\d+)?)/i);
  if (min) params.min_size_in = Number(min[1]);
  const weekly = weeklyWindow(rest), dows = weekly ? null : daysOf(rest);
  if (weekly) params.weekly = weekly;
  if (dows && dows.length < 7) params.days_of_week = dows;
  if (/\bodd(?:-numbered)? days/i.test(rest)) params.day_parity = 'odd';
  else if (/\beven(?:-numbered)? days/i.test(rest)) params.day_parity = 'even';
  const out = [];
  const exceptOpen = rest.match(/closed,? except open (?:for one day |on )?([\s\S]+?)(?:\.|$)/i);
  const exceptClosed = rest.match(/except closed ((?:on )?[\s\S]+?)(?:[.;]|$)/i) ||
    rest.match(new RegExp('(?:fishery is |salmon is |is )?closed on (?:' + WD + ',?\\s+)?(' + DAY + '(?:\\s*(?:,|and)\\s*(?:' + WD + ',?\\s+)?' + DAY + ')*)', 'i'));
  let action;
  if (exceptOpen) {
    out.push({species: sp, action: 'close', params: {}});
    out.push({species: sp, action: 'open', params: {...params, dates: dateList(exceptOpen[1], year)}});
  } else if (/closed to (?:the )?retention|^(?:[a-z]+\s+)?release all (?!salmon other than)|catch[- ]and[- ]release/i.test(rest.trim().split(/[.;]/)[0])) {
    out.push({species: sp, action: 'retention_change', params: {retain: false}});
  } else if (/^(?:it is unlawful to fish|closed\b|closed to (?:all )?fishing|closed waters|closed until further notice)/i.test(rest.trim()) ||
      (/\bclosed\b/i.test(rest.trim().split(/[.;]/)[0]) && !/\bopen\b|permissible/i.test(rest.trim().split(/[.;]/)[0]))) {
    action = 'close';
    out.push({species: sp, action, params: pick(params, ['days_of_week', 'dates', 'day_parity', 'weekly'])});
  } else if (/permissible to fish|\bopen\b|daily limit|min(?:imum|\.)? size/i.test(rest)) {
    // An explicit list of open days: "open April 30; May 1, 3, 7 ... 2026".
    const listed = rest.match(new RegExp('\\bopen\\s+(' + DAY + '(?:\\s*[;,]\\s*(?:and\\s+)?(?:' + MON + '\\s+)?\\d{1,2}(?:,?\\s*\\d{4})?)+)', 'i'));
    if (listed && !/through|to\s/i.test(listed[1])) { const d = dateList(listed[1], year); if (d.length > 1) params.dates = d; }
    // "Open August 16 through September 30": dates of its own inside the period.
    const inner = !params.dates && rest.match(new RegExp('\\bopen\\s+(?:from\\s+)?(' + DAY + ')\\s+(?:through|to)\\s+(' + DAY + ')', 'i'));
    const thru = !inner && !params.dates && rest.match(new RegExp('\\bopen\\s+(?:immediately,?\\s+)?(?:through|until)\\s+(' + DAY + ')', 'i'));
    const own = inner ? range(inner[1] + ' through ' + inner[2], year) : thru ? {from: null, to: date(thru[1], (thru[1].match(/\\d{4}/) || [year])[0]).date} : null;
    out.push({species: sp, action: 'open', params: {...params}, period: own});
  } else if (/gear|hook|bait/i.test(rest)) {
    out.push({species: sp, action: 'gear_change', params: {gear: rest.slice(0, 300)}});
  } else return {rules: [], note: 'no action read'};
  if (exceptClosed && out.length) {
    const d = dateList(exceptClosed[1], year);
    if (d.length) out.push({species: sp, action: 'close', params: {dates: d}});
  }
  if (exceptSize && out.some(r => r.action === 'open') && /cutthroat/i.test(exceptSize[0]))
    out.push({species: ['cutthroat_trout'], action: 'limit_change', params: {min_size_in: Number(exceptSize[3])}});
  // Release clauses inside an opening: "Release chum, sockeye, wild Chinook, and wild coho".
  if (out.some(r => r.action === 'open')) {
    const salmonOnly = sp.every(x => x === 'salmon' || SALMON.includes(x));
    const other = rest.match(/release all salmon other than (hatchery |marked )?(chinook|coho|pink|chum|sockeye)/i);
    if (other && salmonOnly) {
      out.push({species: SALMON.filter(x => x !== other[2].toLowerCase()), action: 'retention_change', params: {retain: false}});
      if (other[1]) out.push({species: [other[2].toLowerCase()], action: 'retention_change', params: {marked_only: true}});
    }
    for (const m of rest.matchAll(/\brelease\s+((?:all\s+)?(?:wild |unmarked |adult )?(?:chinook|coho|chum|pink|sockeye|steelhead)(?:,?\s*(?:and\s+)?(?:wild |unmarked |adult )?(?:chinook|coho|chum|pink|sockeye|steelhead))*)/gi)) {
      if (other) break;
      for (const part of m[1].replace(/^all\s+/i, '').split(/,\s*(?:and\s+)?|\s+and\s+/i)) {
        const wild = /wild|unmarked/i.test(part), id = part.replace(/wild|unmarked|adult/i, '').trim().toLowerCase();
        if (!id) continue;
        out.push({species: [id], action: 'retention_change', params: wild ? {marked_only: true} : {retain: false}});
      }
    }
    // "Daily limit 2 salmon; up to 1 may be a Chinook" / "no more than 1 Chinook".
    const sub = rest.match(/(?:up to|no more than|only)\s+(?:[a-z]+\s+)?\(?(\d+)\)?\s+(?:may be (?:a |an )?)?(?:hatchery |wild |adult )?(chinook|coho|chum|pink|sockeye)/i);
    if (sub && salmonOnly) out.push({species: [sub[2].toLowerCase()], action: 'limit_change', params: {daily_limit: Number(sub[1])}});
    // "Daily limit 2 salmon, plus 2 additional pink": pink count on top of the limit.
    const extra = rest.match(/plus\s+(?:[a-z]+\s+)?\(?(\d+)\)?\s+additional (pink|coho|sockeye|chum)/i);
    if (extra && salmonOnly && 'daily_limit' in out[0].params) out.push({species: [extra[2].toLowerCase()], action: 'limit_change', params: {daily_limit: out[0].params.daily_limit + Number(extra[1])}});
    // Release rules follow the opening's days.
    const days = pick(out[0].params, ['days_of_week', 'dates', 'day_parity', 'weekly']);
    for (const r of out.slice(1)) if (r.action !== 'close') Object.assign(r.params, days);
  }
  return {rules: out};
}
const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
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
  for (const part of body.split(/\n(?=NEW SECTION\n)/)) {
    const m = part.replace(/^NEW SECTION\n/, '').match(SECTIONS);
    if (!m) continue;
    sections.push({id: m[1] + m[2], wac: m[1], text: part.replace(/^NEW SECTION\n/, '').split(/\nREPEALER\b/)[0]});
  }
  return {wsr: head[1], issue, order_no: 'Order ' + head[2], filed, effective: effHead, purpose, repeals, sections,
    url: 'https://lawfilesext.leg.wa.gov/law/WSR/20' + issue.slice(0, 2) + '/' + issue.slice(3) + '/' + head[1] + '.htm'};
}
const DATE_LEAD = new RegExp('^(?:effective\\s+)?(?:' + CLOCK + ')?(' + DAY + '|immediately)(?:\\s*,?\\s*(?:through|until|to)\\s+(?:' + CLOCK + ')?(' + DAY + '|further notice))?\\s*[:,.]\\s*', 'i');
// Split an item body into segments {place, dates, text}. A sub-item that is only a
// heading (a place, a date range or a species) applies to the sub-items under it.
function segments(body, match) {
  const tokens = body.split(/\n?\(([a-z]{1,4}|[A-H])\)\s*/);
  const ROMAN = /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)$/;
  let romanCtx = null;
  const out = [];
  let ctx = {place: null, dates: null, species: null}, letterCtx = null;
  const push = (txt, c) => {
    const key = JSON.stringify([c.place, c.dates, c.species]);
    const last = out.find(s => s.key === key);
    if (last) last.text += ' ' + txt; else out.push({key, place: c.place, dates: c.dates, effective: c.effective, species: c.species, text: txt});
  };
  const read = (raw, base) => {
    let txt = raw.replace(/\s+/g, ' ').trim(), c = {...base};
    for (let guard = 0; guard < 4 && txt; guard++) {
      // A place heading: "Waters north of Ayock Point:" / "Catch Record Card Area 8-2, except ...:".
      const ph = txt.match(/^((?:those waters|the portion|that portion|waters|catch record card area|marine areas?)\b[^:]{0,700}?):\s*/i) ||
        txt.match(/^([A-Z][A-Za-z.'-]+(?: [A-Z][A-Za-z.'-]+){0,4} (?:Bay|Harbor|Pass|Inlet|Pier|Piers|Terminal Area|Spit|Canal)\b[^:]{0,400}?):\s*/);
      if (ph && !/is defined as/i.test(ph[1])) {
        const placed = match(ph[1]);
        c.place = placed ? placed : {targets: null, partOnly: partName(ph[1]), except: []};
        txt = txt.slice(ph[0].length); continue;
      }
      const rh = txt.match(/^(from\b[^:]{3,300}?):\s*/i);
      if (rh && base.place !== undefined) { c.place = {targets: null, partOnly: partName(rh[1]), except: []}; txt = txt.slice(rh[0].length); continue; }
      const dh = txt.match(DATE_LEAD);
      if (dh) { c.dates = (/immediately/i.test(dh[1]) ? 'IMMEDIATELY' : dh[1]) + (dh[2] ? ' through ' + dh[2] : ''); c.effective = /^effective/i.test(dh[0]); txt = txt.slice(dh[0].length); continue; }
      const sh = txt.match(/^([A-Z][A-Za-z ,/-]{2,40})[:;]\s*/);
      // A sub-item only about species the App does not track (Dolly Varden/bull trout) is left out.
      if (sh && /dolly varden|bull trout/i.test(sh[1]) && !speciesIn(sh[1]).length) { c.skip = true; txt = ''; break; }
      if (sh && speciesIn(sh[1]).length && !/daily limit|release/i.test(sh[1])) { c.species = speciesIn(sh[1]); txt = txt.slice(sh[0].length); continue; }
      break;
    }
    return {txt, c};
  };
  const lead = read(tokens[0], ctx);
  ctx = lead.c;
  if (lead.txt) push(lead.txt, ctx);
  for (let q = 1; q < tokens.length; q += 2) {
    // (a) letters, (i) roman numerals under a letter, (A) capitals under a numeral or letter.
    const upper = /^[A-H]$/.test(tokens[q]) && (romanCtx || letterCtx);
    const roman = !upper && ROMAN.test(tokens[q]) && letterCtx;
    const base = upper ? (romanCtx || letterCtx) : roman ? letterCtx : ctx;
    const r = read(tokens[q + 1] || '', base);
    if (upper) { /* keeps its parent */ } else if (roman) romanCtx = r.c; else { letterCtx = r.c; romanCtx = null; }
    if (r.txt && !r.c.skip && !/is defined as/i.test(r.txt)) push(r.txt, r.c);
  }
  return out;
}
function rulesFrom(filing, match, waters) {
  const out = [], report = [];
  const scopedMarine = waters.filter(w => w.kind === 'marine_area').map(w => w.water_id);
  for (const sec of filing.sections) {
    const year = (sec.text.match(/\b(20\d{2})\b/) || [, filing.filed.slice(0, 4)])[1];
    const parts = sec.text.split(/\n\(?(\d+)\)\s*\n?/);
    const intro = parts[0].split('\n').slice(1).join(' ').replace(/\s+/g, ' ');
    const em = intro.match(new RegExp('(?:effective\\s+)?(?:' + CLOCK + ')?(' + DAY + '|immediately)\\s*,?\\s*(?:through|until|to)\\s+(?:' + CLOCK + ')?(' + DAY + '|further notice)', 'i')) ||
      (() => { const one = intro.match(new RegExp('effective\\s+(?:the day of\\s+)?(' + DAY + '),?\\s+only', 'i')); return one ? [one[0], one[1], one[1]] : null; })();
    const secRange = em ? (/immediately/i.test(em[1]) ? {from: t.localDate(filing.filed), to: em[2] && !/further/i.test(em[2]) ? date(em[2], year).date : null, now: true}
      : range(em[1] + ' through ' + em[2], year)) : null;
    const defaultSpecies = sec.wac === '220-330-040' ? ['dungeness_crab'] : sec.wac === '220-314-030' ? ['pacific_halibut'] : sec.wac === '220-313-060' ? ['salmon'] : [];
    let n = 0;
    const emit = (targets, except, rule, from, to, srcText, label) => {
      const effFrom = from === t.localDate(filing.filed) && t.before(t.at(from, '00:01'), filing.filed) ? filing.effective : t.at(from, '00:01');
      const until = to ? t.startOfNextDay(to) : null;
      if (until && !t.before(effFrom, until)) return;
      const byPart = new Map();
      for (const x of targets) { const k = x.part || ''; if (!byPart.has(k)) byPart.set(k, []); byPart.get(k).push(x.water_id); }
      for (const [part, ws] of byPart) {
        const id = 'wsr-' + filing.wsr + '-' + sec.id.slice(-3).toLowerCase() + '-' + label + (byPart.size > 1 ? '-' + (++n) : '');
        const params = {...rule.params};
        // A part with its own exclusions keeps them in its name ("..., except Freshwater Bay").
        if (part) params.part = except.length ? (part + ', except ' + except.join(', ')).slice(0, 200) : part;
        if (except.length && !part) params.except = except;
        // Summary: the place, then the rule text ("Marine Area 10: it is permissible to fish for crab ... on Sundays, and Mondays").
        const byId = new Map(waters.map(w => [w.water_id, w]));
        const marine = ws.filter(x => byId.get(x)?.kind === 'marine_area').map(x => byId.get(x).crc_area);
        const others = ws.filter(x => byId.get(x)?.kind !== 'marine_area').map(x => byId.get(x)?.name || x);
        const place = [marine.length ? (marine.length > 1 ? 'Marine Areas ' + marine.slice(0, -1).join(', ') + ' and ' + marine.slice(-1) : 'Marine Area ' + marine[0]) : null, ...others].filter(Boolean).join(', ') +
          (params.part ? ' (' + params.part + ')' : '') + (params.except ? ', except ' + params.except.join(', ') : '');
        const text = srcText.replace(/^opening clause:\s*/i, '').replace(/\s+/g, ' ').trim();
        out.push({rule_id: id, order_no: filing.order_no, source: 'register', published_at: filing.filed, recorded_at: null, effective_from: effFrom, effective_until: until,
          waters: ws, species: rule.species, action: rule.action, params, summary: (place + ': ' + text.charAt(0).toUpperCase() + text.slice(1)).slice(0, 500),
          reason: filing.purpose.replace(/\s+/g, ' ').slice(0, 2000) || null,
          citation: {wsr_issue: filing.issue, wsr_number: filing.wsr, filed: t.localDate(filing.filed), url: filing.url, page: null}, rescinded: null, label: 'real', _section: sec.id});
        report.push({rule_id: id, wsr: filing.wsr, section: sec.id, waters: ws, part: part || null, except, species: rule.species, action: rule.action, params, from, to, text: srcText.slice(0, 400)});
      }
    };
    // Opening clause: "it is unlawful to fish for crab ... in all waters of Marine Areas ... except as provided".
    if (secRange && /it is unlawful to fish for(?: or possess)? (crab|halibut|salmon)/i.test(intro) && /except as provided/i.test(intro)) {
      const listed = marineAreas(intro.replace(/^[\s\S]*?(?=(?:Marine|Catch Record Card) Areas?)/i, '')).filter(a => AREAS.includes(a.area));
      const targets = listed.length ? listed.map(a => ({water_id: 'ma-' + a.area, part: a.part})) : scopedMarine.map(id => ({water_id: id, part: null}));
      emit(targets.filter(x => scopedMarine.includes(x.water_id)), [], {species: defaultSpecies, action: 'close', params: {}}, secRange.from, secRange.to, 'Opening clause: ' + intro, '0');
    }
    // A section with no numbered items: the place is in the opening clause.
    let items = [];
    for (let i = 1; i < parts.length; i += 2) items.push({no: parts[i], body: parts[i + 1] || ''});
    if (!items.length) items = [{no: '1', body: sec.text.split('\n').slice(2).join('\n'), placeFrom: intro}];
    for (const item of items) {
      const colon = item.body.indexOf(':');
      let heading = colon > 0 ? item.body.slice(0, colon) : '';
      let place = heading ? match(heading) : null;
      let lead = '';
      const stop = heading.search(/\.\s+[A-Z]/);
      if (stop > 0 && match(heading.slice(0, stop))) { lead = heading.slice(stop + 1).trim() + ': '; heading = heading.slice(0, stop); place = match(heading); }
      if (!place && item.placeFrom) heading = '';
      if (!place && item.placeFrom) {
        const m = item.placeFrom.match(/(?:for|in)\s+((?:Catch Record Card|Marine) (?:areas?|Areas?)\s+[\d\-, and]+(?:\s*Tulalip Terminal Area)?)/i);
        place = m ? match(m[1].replace(/\s+Tulalip Terminal Area/i, '; the Tulalip Terminal Area')) : null;
      }
      if (!place) {
        // Intro names the place for the whole section ("salmon rules for Catch Record Card Area 10 shall be modified").
        const m = intro.match(/rules for ((?:Catch Record Card|Marine) (?:areas?|Areas?)\s+[\d\-, and]+(?:\s+Tulalip Terminal Area)?)/i);
        if (m && !/^\s*(?:Catch Record Card|Marine) Area|^\s*(?:those waters|the portion)/i.test(heading)) place = match(m[1].replace(/\s+Tulalip Terminal Area/i, '; the Tulalip Terminal Area'));
      }
      let bodyText = heading && place ? lead + item.body.slice(colon + 1) : item.body;
      // "Marine Area 10, except: Shilshole Bay ... and year-round piers (...). (a) ...": the list follows the colon.
      if (place && /,?\s*except\s*$/i.test(heading)) {
        const list = bodyText.split(/\n?\([a-z]\)\s/)[0];
        place = {...place, except: exceptions('except ' + list)};
        bodyText = bodyText.slice(list.length);
      }
      if (!place) { report.push({rule_id: null, wsr: filing.wsr, section: sec.id, item: item.no, confidence: 'skipped', text: 'no scoped water: ' + item.body.replace(/\s+/g, ' ').slice(0, 160)}); continue; }
      const segs = segments(bodyText, match);
      let k = 0;
      for (const seg of segs) {
        const sp = place && seg.place && seg.place.targets ? seg.place : place;
        let targets = (seg.place && seg.place.targets) ? seg.place.targets : place.targets;
        let except = (seg.place && seg.place.targets) ? seg.place.except : place.except;
        // A sub-part inside an item is its own place; the item's exclusions are not part of it.
        if (seg.place && !seg.place.targets) { targets = place.targets.map(x => ({...x, part: seg.place.partOnly})); except = []; }
        void sp;
        let dr = seg.dates ? range(seg.dates.replace(/^effective\s+/i, '').replace(/^IMMEDIATELY/, 'January 1, 1900'), year) : null;
        if (dr && /^IMMEDIATELY/.test(seg.dates)) dr.from = t.localDate(filing.filed);
        // "July 31, 2025:" is that day; "Effective July 16:" runs to the end of the section.
        if (dr && !/through/i.test(seg.dates) && !dr.open_ended) dr.to = seg.effective ? (secRange ? secRange.to : null) : dr.from;
        const res = interpret(seg.text, seg.species || defaultSpecies, year, dr || secRange);
        if (!res.rules.length) { report.push({rule_id: null, wsr: filing.wsr, section: sec.id, item: item.no, confidence: 'skipped', text: res.note + ': ' + seg.text.slice(0, 200)}); continue; }
        for (const r of res.rules) {
          const p = r.period || dr || secRange;
          if (!p || !(p.from || (dr || secRange || {}).from)) { report.push({rule_id: null, wsr: filing.wsr, section: sec.id, item: item.no, confidence: 'skipped', text: 'no dates: ' + seg.text.slice(0, 200)}); continue; }
          // Dates of an item outside the section's dates are cut to them.
          let from = p.from || (dr || secRange || {}).from, to = p.to;
          if (secRange && !r.period && !dr) { from = secRange.from; to = secRange.to; }
          if (!from) { report.push({rule_id: null, wsr: filing.wsr, section: sec.id, item: item.no, confidence: 'skipped', text: 'no start date: ' + seg.text.slice(0, 200)}); continue; }
          k++;
          emit(targets, except || [], r, from, to, seg.text, item.no + '-' + k);
        }
      }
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
  const match = placeMatcher(waters), filings = [], rules = [], report = [];
  const dir = path.join(raw, 'wsr');
  for (const issue of fs.readdirSync(dir).filter(d => /^\d{2}-\d{2}$/.test(d)).sort()) {
    for (const f of fs.readdirSync(path.join(dir, issue)).filter(f => /^\d{2}-\d{2}-\d{3}[A-Z]?\.htm$/.test(f)).sort()) {
      const filing = parseFiling(path.join(dir, issue, f), issue);
      if (!filing) { report.push({file: issue + '/' + f, error: 'header not parsed'}); continue; }
      filings.push(filing);
      const r = rulesFrom(filing, match, waters);
      rules.push(...r.rules); report.push(...r.report);
    }
  }
  filings.sort((a, b) => t.ms(a.filed) - t.ms(b.filed));
  return {filings, rules: applyRepeals(filings, rules), report};
}
module.exports = {parseAll, parseFiling, rulesFrom, interpret, range, dateList, text, placeMatcher, marineAreas, partName};
if (require.main === module) {
  const raw = path.resolve(process.argv[2]);
  const {waters} = require('./build-seed.cjs').waters(raw);
  const r = parseAll(raw, waters);
  console.log('filings', r.filings.length, 'rules', r.rules.length, 'skipped', r.report.filter(x => x.confidence === 'skipped').length);
}
