'use strict';
// Generic line parser for the crawl waves written after the Space importer (Dec 8 to Dec 13, 2026):
// "Stage-2 densification", "expansion-80 thin anchor" and the later "live crawl" batches. Those files
// were written by several crawl runs in free prose, so instead of one parser per layout this module
// reads every line that names a property and extracts the fields it can recognize:
//   name, Hyatt property code, award category, distance, search-list cash and points figures, search
//   status (Hotel Not Available, temporarily not available, opening soon), the base room and its named
//   cash rates, the Use Points result (bookable figure or unavailable), Points + Cash, fees and the
//   cancellation note.
// Nothing is filled in: a field the line does not state stays null. Every number stored comes from the
// line itself (scripts/import-crawl.cjs checks that each stored figure occurs in its source line).
// Dash characters are written as \u2014 / \u2013 escapes because the crawl text uses them.
const L = require('./legacy.cjs');

const D = '\u2014', N = '\u2013';
const num = s => Number(String(s).replace(/,/g, ''));
const normName = L.normName;

// Words that start prose lines, never property names.
const STOP = /^(read-only|read only|search|source|notes?|method|deep|fees?|points?|cash|base|excluded|retest|process|correction|stay|use points|list|rooms|suites|data|crawl|no |none|all |total|summary|every|each|where|prices|legend|geocod|far |only|both|nothing|coverage|verification|limitations?|results?|checked|retested|program|scope|out-of|dates?|check-in|checkout|check-out|\d+ night|\d+ results?|\d+ propert|wed|sat|sun|thu|fri|mon|tue|jan|feb|mar|dec|nov|important|caveat|context|preamble|conventions|map|autocomplete|the search|hyatt city|hyatt\.com|https?:|properties|property|in-market|in market|returned|also|other|first|second|third|tab|tabs|rate|rates|members?|standard|award|category|cat |distance|hotel not|unavailable|temporarily|opening|coming soon|newly|p\+c|ppc|resort|destination|tax|taxes|search url|url|status|note|named|lowest|cheapest|highest|availability|available|both modes|cash mode|points mode|mode|filter|sorted|sort|order|recommended|zero|fallback|far fallback|in-city|city|market|batch|cities|city searches|spot|retests?|reloaded|reload|confirmed|caution|warning|issue|error|limitation|exception|exceptions|attempt|attempts|left|right|top|bottom|n\/a|na |tbd|tbc)\b/i;
const BRAND_WORD = /\b(Hyatt|Andaz|Thompson|Alila|Miraval|Caption|JdV|Dream|Unbound|Destination|Bunkhouse|Under Canvas|UrCove|Zoetry|Secrets|Breathless|Dreams|Zilara|Ziva|Standard|Smith|Hotel|Inn|Resort|Lodge|Suites|House|Place)\b/;
const ABBREV = [[/^HH\b/, 'Hyatt House'], [/^HP\b/, 'Hyatt Place'], [/^HR\b/, 'Hyatt Regency'], [/^HC\b/, 'Hyatt Centric'], [/^GH\b/, 'Grand Hyatt'], [/^PH\b/, 'Park Hyatt']];
const expandAbbrev = name => { let n = name; for (const [re, v] of ABBREV) n = n.replace(re, v); return n; };

const CODE_RE = [/\(([a-z]{5}|m\d{4})(?:[,)\s])/, /\[([a-z]{5}|m\d{4})\]/, /\bcode:?\s+([a-z]{5}|m\d{4})\b/, /shop\/rooms\/([a-z0-9]{5})\b/];

function stripMarkers(raw) {
  let s = raw.replace(/\s+$/, '');
  let fallback = false;
  s = s.replace(/^\s*(?:[-*\u2022]\s+|\d{1,2}[.)]\s+)/, '');
  s = s.replace(/^\u2020\s*/, () => { fallback = true; return ''; });
  s = s.replace(/^\[([^\]]{1,30})\]\s*/, (all, tag) => { if (/fallback|far/i.test(tag)) fallback = true; return ''; });
  return { body: s, fallback };
}

function cleanName(n) {
  return n.replace(/\s*\[(?:far fallback|fallback|far)\]\s*/gi, ' ').replace(/\s*\((?:far )?fallback\)\s*/gi, ' ')
    .replace(new RegExp(`\\s*(?:[-${D}${N}]\\s*)?["\u201c]?NEWLY ADDED["\u201d]?\\s*(?:[-${D}${N}]\\s*)?`, 'g'), ' ')
    .replace(/^[A-Z]{1,3}\d{1,2}\s+/, '').replace(/^\d{1,2}\s+(?=[A-Z])/, '').replace(/\s+/g, ' ').trim();
}

// Name = the text before the first field separator. Returns null when the line does not start with a
// plausible property name.
function splitName(body) {
  let b = body.trim();
  let name = null, rest = null;
  let bold = /^\*\*(.+?)\*\*\s*(.*)$/.exec(b);
  if (bold && new RegExp(`\\s[${D}${N}|]\\s`).test(bold[1])) { b = b.replace(/\*\*/g, ''); bold = null; }
  if (bold) { name = bold[1]; rest = bold[2]; }
  else {
    const seps = [
      new RegExp(`\\s+[${D}${N}|]\\s+`), /\s+\|\s*/, /\s*\((?=[a-z]{5}\b|m\d{4}\b|Cat|code|\d|adults|Award|Smith|Mr )/i,
      /,\s*(?=(?:Award\s+)?Cat(?:egory)?\b|code\b|\d+(?:\.\d+)?\s*mi\b|Mr & Mrs Smith|brand\b)/, /\s+-\s+(?=Cat|Award|\$|list|List|Hotel Not|[\d,]+\s*pts|no cat|Mr & Mrs|Hyatt|brand)/i,
      /\s+\d\.\d\(\d/, /\s+Cat\s?\d\b/, /:\s+(?=\$|[\d,]{4,}\s*\/|Hotel Not|list|List|Base|Cash|SUITES|ROOMS|Rooms|Points|Search|Use Points)/, new RegExp(`\\s+[${D}]`), /\s+\[(?!far|fallback)/i,
      /\.\s+(?=Search|Base|Cash|List)/
    ];
    let idx = -1;
    for (const re of seps) { const m = re.exec(b); if (m && (idx < 0 || m.index < idx)) idx = m.index; }
    if (idx <= 0) return null;
    name = b.slice(0, idx); rest = b.slice(idx);
  }
  name = cleanName(name);
  name = name.replace(/\*\*/g, '').replace(/^["\u201c]|["\u201d]$/g, '').replace(/\s*\((?:adults only|Adults Only)\)\s*$/i, '').replace(/[:,.;]+$/, '').trim();
  if (name.length < 3 || name.length > 110 || /\$/.test(name) || !/^[A-Z0-9"'\u201c]/.test(name) || STOP.test(name)) return null;
  if (/\b(results?|properties|searched|search|nights?|adults?|crawl|checked|returned|points|rates?)\b/i.test(name) && !BRAND_WORD.test(name)) return null;
  return { name: expandAbbrev(name), rest };
}

const PLAN_CANON = [
  [/^(?:MAP|MA|MAdv|MemAdv|Mem Adv|Member Adv(?:ance)?(?: Purch(?:ase)?)?|MEMBER ADV PURCH|Member Advance Purchase|Member Advance)$/i, 'Member Advance Purchase'],
  [/^(?:AP|Adv|Advance|ADV PURCH(?:ASE)?|Advance Purchase)$/i, 'Advance Purchase'],
  [/^(?:MR|Mem|Member|Member Rate|MEMBER RATE)$/i, 'Member Rate'],
  [/^(?:SR|Std|Stnd|Standard|Standard Rate|STANDARD RATE|STAN(?:DARD)?)$/i, 'Standard Rate'],
  [/^(?:MSM|Members Save More|MEMBERS SAVE MORE)$/i, 'Members Save More'],
  [/^(?:BNS|BN|Book Now|Book Now Save|Book Now and Save|Book Now & Save)\s*(\d+)\s*(?:%|Percent|pct)?$/i, m => `Book Now and Save ${m[1]} Percent`],
  [/^Book Now and Save (\d+) Percent(?:\s*\/\s*Book Now & Save)?$/i, m => `Book Now and Save ${m[1]} Percent`]
];
function canonPlan(label) {
  const l = label.replace(/\s+/g, ' ').replace(/^(?:and|then|plus)\s+/i, '').replace(/^(?:Dialog|Rates|Cash|Ladder)\s*:\s*/i, '').replace(/[,:;]+$/, '').trim();
  for (const [re, v] of PLAN_CANON) { const m = re.exec(l); if (m) return typeof v === 'function' ? v(m) : v; }
  return l;
}
const isPrepaid = name => /members save more|book now and save|advance purchase|prepaid|non-?refundable|save for|plan ahead/i.test(name);

// Named cash rates inside a segment: "MAP $129, AP $135, Std $159" or "Member Rate $157; Standard Rate $174",
// or the compact "MAP109; AP111; MR117" ladder.
function parsePlans(seg, compact) {
  const out = [];
  const clean = seg.replace(/\([^()]*\)/g, ' ').replace(/[\u201c\u201d"]/g, '');
  if (compact) {
    for (const part of clean.split(/[;]/)) {
      const m = /^\s*([A-Za-z][A-Za-z0-9 &%'*+./-]*?)\s?\$?(\d{2,5}(?:\.\d{2})?)\s*\.?\s*$/.exec(part);
      if (m) out.push({ label: m[1].trim(), price: num(m[2]) });
    }
  } else {
    const re = /([A-Za-z0-9][^$;,]*?)\s*:?\s*\$([\d,]+(?:\.\d{2})?)/g;
    let m;
    while ((m = re.exec(clean))) {
      let label = m[1].trim().replace(/^(?:and|then|plus|or)\s+/i, '').replace(/^(?:Cash|Rates|Ladder|Cash rates)\s*(?:\([^)]*\))?:\s*/i, '');
      if (!/[A-Za-z]/.test(label) || label.length > 80) continue;
      out.push({ label, price: num(m[2]) });
    }
  }
  return out.filter(p => p.price >= 20 && p.price < 100000).map(p => {
    const plan = canonPlan(p.label);
    return { plan, label: p.label, price: p.price, prepaid: isPrepaid(plan) };
  });
}

const PTS_START = /\b(?:Use Points(?: deep)?|Deep points|Points(?: view| mode| deep)?(?=\s*[:\d]|\s+bookable|\s+yes|\s+no\b|\s+\(|\s+unavailable|\s+not\b|\s+list)|Free Night Award|Bookable\??|FNA)\b\s*:?/i;
const PC_RE = /(?:P\s?\+\s?C|PPC|Points\s?\+\s?Cash|Points Plus Cash)\b[^$\d]{0,40}?([\d,]{3,})\s*(?:pts|points)?\s*\+\s*\$([\d,]+(?:\.\d{2})?)/i;
const PC_NONE = /(?:no|none|not)[^.;]{0,20}(?:P\s?\+\s?C|PPC|Points\s?\+\s?Cash|Points Plus Cash)|(?:P\s?\+\s?C|PPC|Points\s?\+\s?Cash|Points Plus Cash)[^.;\d]{0,30}(?:none|not (?:shown|offered|available)|no\b|\u2014)/i;
const UNAVAIL = /unavailable|no available rooms|not bookable|no points room|bookable:?\s*no\b|bookable no|^\s*:?\s*no\b|:\s*no\b|none\b|not shown|not offered|no points\b|points not|no matching rooms/i;

function parsePoints(text) {
  // Returns { state, points, note } from the part of a line after the cash rates.
  const m = PTS_START.exec(text);
  if (!m) return null;
  const after = text.slice(m.index + m[0].length, m.index + m[0].length + 160);
  const upTo = after.split(/(?:P\s?\+\s?C|PPC|Points\s?\+\s?Cash|Points Plus Cash)/i)[0];
  const n = /(?<![$\d,.])(\d{1,3}(?:,\d{3})+|\d{4,6})(?![\d,]*\s*\+?\s*\$)/.exec(upTo);
  const u = UNAVAIL.exec(upTo);
  const note = (m[0] + after).split(/(?<=\.)\s/)[0].trim();
  if (u && (!n || u.index < n.index)) return { state: 'unavailable', points: null, note };
  if (n && num(n[1]) >= 1000) return { state: 'bookable', points: num(n[1]), note };
  return null;
}

const S = require('./strict.cjs');
function parseFee(text) {
  return S.parseFee(text);
}
function statusOf(text) {
  if (/hotel not available|HOTEL NOT AVAILABLE|\bUnavailable \/ Please contact hotel/i.test(text)) return ['unavailable', (/hotel not available/i.exec(text) || ['Hotel Not Available'])[0]];
  if (/temporarily not available/i.test(text)) return ['temp-unavailable', 'Temporarily not available'];
  if (/opening soon|coming soon/i.test(text)) return ['opening', (/opening soon|coming soon/i.exec(text))[0].toUpperCase()];
  return ['bookable', null];
}

// Parse the field part of one property line into a raw record (legacy record shape).
function parseFields(rec, rest, full) {
  const text = rest;
  for (const re of CODE_RE) { const m = re.exec(full); if (m) { rec.code = m[1]; break; } }
  let m = /(?:Award\s+)?Cat(?:egory)?\.?\s*(\d)\b/.exec(text);
  if (m) rec.category = Number(m[1]);
  m = /(?<![\d.])(\d{1,3}(?:\.\d{1,2})?)\s*mi\b/.exec(text);
  if (m) rec.distanceMi = Number(m[1]);
  m = /\b(\d\.\d)\s*\((\d[\d,]*)\)/.exec(text);
  if (m) { rec.rating = Number(m[1]); rec.reviews = num(m[2]); }

  // Pipe layout: "| brand | Cat 2 | 2.6 mi | $141/7,500 | King Bed: MAP $141, AP $143 | fee | 7,500, P+C 3,750+$82."
  const cells = text.split(/\s\|\s/).map(c => c.trim()).filter(Boolean);
  if (cells.length >= 5) {
    const ci = cells.findIndex(c => /:\s/.test(c) && /\$\d/.test(c) && !/^list\b/i.test(c));
    if (ci >= 0) {
      const colon = cells[ci].indexOf(': ');
      rec.baseRoom = cells[ci].slice(0, colon).trim();
      const plans = parsePlans(cells[ci].slice(colon + 1), false);
      if (plans.length) {
        rec.baseRates = plans.map(p => ({ name: p.plan, label: p.label, price: p.price, prepaid: p.prepaid }));
        for (const p of plans) {
          if (p.plan === 'Standard Rate' && rec.standardRate == null) rec.standardRate = p.price;
          else if (p.plan === 'Member Rate' && rec.memberRate == null) rec.memberRate = p.price;
          else if (p.plan === 'Members Save More' && rec.membersSaveMoreRate == null) rec.membersSaveMoreRate = p.price;
        }
        rec.recordLevel = 'rates';
      }
      const listCell = cells.slice(0, ci).find(c => /\$\d/.test(c));
      const lm = listCell && /\$([\d,]+(?:\.\d{2})?)\s*\/\s*([\d,]{4,})?/.exec(listCell);
      if (lm) { rec.listRate = num(lm[1]); if (lm[2] && num(lm[2]) >= 1000) rec.listPoints = num(lm[2]); }
      const tailCells = cells.slice(ci + 1).join(' | ');
      const fee = parseFee(tailCells);
      if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
      const last = cells[cells.length - 1];
      const lead = /^(?:Points\s+)?(\d{1,3}(?:,\d{3})+)(?:\s+bookable)?\b/.exec(last);
      const pts = lead ? { state: 'bookable', points: num(lead[1]), note: last } : parsePoints(last) || (UNAVAIL.test(last) && /points/i.test(last) ? { state: 'unavailable', points: null, note: last } : null);
      if (pts) { rec.pointsState = pts.state; rec.points = pts.points; rec.pointsNote = pts.note; }
      const pc = PC_RE.exec(last);
      if (pc && num(pc[1]) >= 500) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
      const [st, note] = statusOf(text);
      if (st !== 'bookable' && !rec.baseRates.length) { rec.status = st; rec.statusNote = note; }
      return rec;
    }
  }

  // Cash segment: from the base-room / rates marker to the points / fee part.
  const baseM = /\b(?:Cash\s+)?[Bb]ase(?:\s+room|\s+available|\s+dialog)?(?:\s*\(([^)]*)\))?\s*:?\s*/.exec(text);
  const cashStartM = /\b(?:Cash(?: rates)?|Ladder|Rates|Deep cash|Cash ladder|Full ladder|Rate dialog)\s*:/i.exec(text);
  const compactM = /\bL:\s*/.exec(text);
  let seg = null, compact = false, segStart = -1;
  if (baseM) {
    const after = text.slice(baseM.index + baseM[0].length);
    const colon = after.search(/:\s/), stop = after.search(/\.\s|;\s/);
    if (colon >= 0 && (stop < 0 || colon < stop) && colon < 140) {
      rec.baseRoom = after.slice(0, colon).trim() || null;
      segStart = baseM.index + baseM[0].length + colon + 1;
    } else if (stop >= 0 && stop < 140) {
      rec.baseRoom = after.slice(0, stop).trim() || null;
      const tail = after.slice(stop);
      const c2 = /\b(?:Cash(?: rates)?(?: \([^)]*\))?|Ladder|Rates|Rate dialog)\s*:/i.exec(tail) || /^\.\s+(?=[A-Za-z][^$]{0,60}\$)/.exec(tail);
      if (c2) segStart = baseM.index + baseM[0].length + stop + c2.index + c2[0].length;
    }
  }
  if (segStart < 0 && cashStartM) {
    segStart = cashStartM.index + cashStartM[0].length;
    if (!rec.baseRoom) {
      const before = text.slice(0, cashStartM.index);
      const bm = /(?:^|[.;]\s+)([A-Z0-9][^.;$]{2,80}?)\s*$/.exec(before);
      if (bm && !/\b(?:Cat|mi|list|search|code)\b/i.test(bm[1])) rec.baseRoom = bm[1].trim();
    }
  }
  if (segStart < 0 && compactM) { segStart = compactM.index + compactM[0].length; compact = true; }
  if (segStart < 0) {
    // Deep-continuation layout: "<room>: Plan $x; Plan $y."
    const dm = /^\s*(?:\([^)]*\)\s*)?[\u2014\u2013|-]?\s*([A-Z0-9][^:$]{2,90}?):\s*(?=[A-Za-z][^$]{0,60}\$)/.exec(text.replace(new RegExp(`^\\s*[${D}${N}|]\\s*`), ''));
    if (dm && !/fee|points|cancel|list/i.test(dm[1])) {
      const offset = text.length - text.replace(new RegExp(`^\\s*[${D}${N}|]\\s*`), '').length;
      rec.baseRoom = dm[1].trim();
      segStart = offset + dm.index + dm[0].length;
    }
  }
  if (segStart >= 0) {
    const tail = text.slice(segStart);
    const end = tail.search(/\b(?:Use Points|Deep points|Points(?=\s*[:]|\s+bookable|\s+[\d,]{4,}|\s+yes|\s+no\b|\s+unavailable)|Free Night|P\s?\+\s?C\b|PPC|Points\s?\+\s?Cash|Points Plus Cash|Fees?\b|Resort fee|Destination fee|No separate|No resort|Cash cancel|Points cancel|Cancellation|Taxes|Standard summary)|\s\|\s/i);
    seg = end >= 0 ? tail.slice(0, end) : tail;
    if (compact) seg = seg.split(/\.\s/)[0];
    const plans = parsePlans(seg, compact);
    if (plans.length) {
      rec.baseRates = plans.map(p => ({ name: p.plan, label: p.label, price: p.price, prepaid: p.prepaid }));
      for (const p of plans) {
        if (p.plan === 'Standard Rate' && rec.standardRate == null) rec.standardRate = p.price;
        else if (p.plan === 'Member Rate' && rec.memberRate == null) rec.memberRate = p.price;
        else if (p.plan === 'Members Save More' && rec.membersSaveMoreRate == null) rec.membersSaveMoreRate = p.price;
      }
      rec.recordLevel = 'rates';
    }
  }

  // Search-list figures: the part before the cash segment.
  const listPart = segStart >= 0 ? text.slice(0, baseM && baseM.index < segStart ? baseM.index : segStart) : text;
  m = /(?:list|List|Rates from|Search|search|from)\s*:?\s*(?:Rates from\s*)?\$([\d,]+(?:\.\d{2})?)/.exec(listPart) || /\$([\d,]+(?:\.\d{2})?)/.exec(listPart);
  if (m) {
    rec.listRate = num(m[1]);
    const after = listPart.slice(m.index + m[0].length, m.index + m[0].length + 70);
    const pm = /^[^$]{0,40}?(?:\/|,|\u2014|\u2013|-|;)\s*(?:list\s*)?(?:points\s*)?(\d{1,3}(?:,\d{3})+|\d{4,6})(?!\s*\+)/.exec(after);
    if (pm && num(pm[1]) >= 1000) rec.listPoints = num(pm[1]);
  }
  if (rec.listPoints == null) {
    const pp = /(\d{1,3}(?:,\d{3})+)\s*(?:pts|points|Points)(?:\/night|\/Night)?\s*[;,]\s*\$([\d,]+)/.exec(listPart);
    if (pp) { rec.listPoints = num(pp[1]); if (rec.listRate == null) rec.listRate = num(pp[2]); }
  }

  // Points, Points + Cash, fee, cancellation: from the text after the cash segment when there is one.
  const pointsText = segStart >= 0 ? text.slice(segStart + (seg ? seg.length : 0)) : text.slice(listPart === text ? 0 : listPart.length);
  const pts = parsePoints(pointsText) || (segStart < 0 ? null : parsePoints(text.slice(segStart)));
  if (pts) { rec.pointsState = pts.state; rec.points = pts.points; rec.pointsNote = pts.note; }
  const pc = PC_RE.exec(text);
  if (pc && num(pc[1]) >= 500) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
  const fee = parseFee(text);
  if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
  const cm = /((?:Cash |Points |MSM |Standard )?cancel(?:lation)?[^.]{0,200}\.)/i.exec(text);
  if (cm) { rec.cancelNote = cm[1].trim(); rec.cancelDays = L.parseCancelDays(cm[1]); }

  const [st, note] = statusOf(text);
  const hasCash = rec.baseRates.length > 0;
  if (st === 'opening' && (hasCash || rec.listRate != null)) rec.statusNote = note;
  else if (st !== 'bookable' && !(hasCash && st === 'unavailable' && /retest[^.]*(?:available|showed)/i.test(text))) { rec.status = st; rec.statusNote = note; }
  if (rec.status === 'unavailable' && !hasCash) rec.listRate = rec.listRate != null && /\$[\d,]+/.test(listPart) && !/not available/i.test(listPart.slice(0, listPart.indexOf('$'))) ? rec.listRate : null;
  return rec;
}

// Markdown table: header row maps columns by keyword.
function parseTable(lines, startIdx, mk) {
  const header = lines[startIdx].split('|').slice(1, -1).map(s => s.trim().toLowerCase());
  const out = [];
  let i = startIdx + 2;
  for (; i < lines.length && /^\s*\|/.test(lines[i]); i++) {
    const cells = lines[i].split('|').slice(1, -1).map(s => s.trim());
    const col = k => { const j = header.findIndex(h => h.includes(k)); return j >= 0 ? cells[j] || '' : ''; };
    const nameCell = cells[header.findIndex(h => /property|hotel|name/.test(h))] ?? cells[0];
    if (!nameCell || STOP.test(nameCell)) continue;
    const rec = mk(expandAbbrev(nameCell.replace(/\*\*/g, '').trim()));
    const catDist = col('cat');
    let m = /^(\d)\b/.exec(catDist) || /Cat\s*(\d)/i.exec(catDist);
    if (m) rec.category = Number(m[1]);
    m = /([\d.]+)\s*mi/.exec(catDist + ' ' + col('dist'));
    if (m) rec.distanceMi = Number(m[1]);
    const cash = col('cash') || col('rate') || col('list');
    m = /\$([\d,]+(?:\.\d{2})?)/.exec(cash);
    if (m) rec.listRate = num(m[1]);
    const ptsCell = col('point');
    m = /(\d{1,3}(?:,\d{3})+|\d{4,6})/.exec(ptsCell);
    if (m && num(m[1]) >= 1000) {
      if (/deep/i.test(ptsCell)) { rec.points = num(m[1]); rec.pointsState = 'bookable'; rec.pointsNote = `Points: ${ptsCell}`; }
      else rec.listPoints = num(m[1]);
    } else if (/unavailable|no available|not bookable/i.test(ptsCell)) { rec.pointsState = 'unavailable'; rec.pointsNote = `Points: ${ptsCell}`; }
    const pcCell = col('p+c') || col('points + cash') || col('pc');
    m = /([\d,]{3,})\s*\+\s*\$([\d,]+)/.exec(pcCell);
    if (m) rec.pointsCash = { points: num(m[1]), cash: num(m[2]) };
    const all = cells.join(' | ');
    const [st, note] = statusOf(cash || all);
    if (st !== 'bookable' && !m) { rec.status = st; rec.statusNote = note; }
    rec._line = lines[i];
    out.push(rec);
  }
  return { records: out, next: i };
}

// Expand "Search list: 1. A - Cat 2 - $133 - 10,000 pts. 2. B - ..." (crawl uses long dashes there) into one item per property.
function splitInlineList(line) {
  const c = /^(?:Cash order|Search order|Search list[^:]*|Points order)\s*:(?!\s*1\.)\s*(.+;.+)$/i.exec(line.trim());
  if (c) return c[1].split(/;\s+/).map(s => s.trim()).filter(Boolean);
  const m = /^(?:Search list[^:]*|Search results[^:]*|List[^:]*|Cash order[^:]*):\s*(1\.\s.+)$/i.exec(line.trim());
  if (!m) return null;
  return m[1].split(/\s(?=\d{1,2}\.\s+(?:\[[^\]]+\]\s*)?[A-Z"\u201c])/).map(s => s.trim()).filter(Boolean);
}

function reportedCount(text) {
  if (/0 Results|“No Results”|"No Results"|\(0 properties\)/.test(text)) return 0;
  const counts = [];
  for (const m of text.matchAll(/\((\d+) propert(?:y|ies)\)/g)) counts.push(Number(m[1]));
  if (counts.length) return Math.max(...counts);
  const h = /^#{1,3}\s.*?(\d+)\s+results?\b/im.exec(text) || /^[A-Z][A-Z .'-]+,?\s*[A-Z]{0,2}\s*[\u2014\u2013-]\s*(\d+)\s+results?/m.exec(text) || /\b(\d+)\s+(?:Results|results)\b(?!\s+(?:across|in total|total))/.exec(text.split(/\n## /).slice(1).join('\n') || text);
  return h ? Number(h[1]) : null;
}

const FIELD_LINE = /^\s*(?:Base|Cash|Points|Use Points|Ladder|Fees?|P\+C|PPC|Points \+ Cash|Cancellation|Rates|Rooms|ROOMS|SUITES|Deep|Notice|Free Night|Search \$|Search list figure)\b/;

function parseGenericFile(cityId, date, file, text) {
  const lines = text.split('\n');
  const records = [];
  const mk = name => { const r = L.blankRecord(cityId, date, file); r.name = name; r.brand = L.deriveBrand(name); r.code = null; return r; };
  let inExcluded = false;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|\s*:?-{2,}/.test(lines[i + 1])) {
      const t = parseTable(lines, i, mk);
      for (const r of t.records) { r._lineNo = lines.indexOf(r._line) + 1; records.push(r); }
      i = t.next - 1;
      continue;
    }
    if (/^#{1,3}\s|^==\s/.test(line)) { inExcluded = /exclu|out-of-market|out of market/i.test(line); continue; }
    // Notes and discrepancy lists can name properties of other cities: skip them until the next heading.
    if (/^(?:Note|Notes|NOTE|Method|Discrepanc|DISCREPANC|Cross-city|Other cities)\b/.test(line.trim())) { if (/:\s*$|DISCREPANC|discrepanc|other cities/i.test(line)) inExcluded = true; continue; }
    if (inExcluded) continue;
    // A property line can be followed by its field lines ("Base: ...", "Cash: ...", "Points: ...").
    let j = i + 1;
    // A field line that names a different property (a "Deep ... Hyatt Place X" check of a fallback) ends the item.
    const own = (/^\s*(?:[-*\u2022]\s+|\d{1,2}[.)]\s+)?(?:\[[^\]]*\]\s*)?(?:\*\*)?([^\u2014(|:*]{3,80})/.exec(line) || [])[1];
    const ownKey = own ? normName(expandAbbrev(own)).split(' ').slice(0, 3).join(' ') : null;
    const other = t => ownKey && /\b(?:Hyatt|Andaz|Thompson|Alila|Caption|JdV)\b/.test(t) && !normName(t).includes(ownKey);
    while (j < lines.length && FIELD_LINE.test(lines[j]) && !/^\s*(?:[-*\u2022]|\d{1,2}[.)])\s/.test(lines[j]) && !other(lines[j])) j++;
    const joined = j > i + 1 ? [line, ...lines.slice(i + 1, j).map(x => x.trim())].join(' ') : line;
    const items = splitInlineList(line) || [joined];
    const isInline = items.length > 1 || items[0] !== joined;
    let used = false;
    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const bulleted = /^\s*(?:[-*\u2022]\s+|\d{1,2}[.)]\s+)/.test(item) || isInline;
      let { body, fallback } = stripMarkers(item);
      let deep = false;
      const dm = /^(?:Deep(?: check| rates?)?|Fallback deep check)\s*:?\s*/i.exec(body);
      if (dm && !bulleted) { body = body.slice(dm[0].length).replace(/,\s+/, ` ${D} `); deep = true; }
      if (!bulleted && !deep && !/^\*\*/.test(body) && !new RegExp(`^[A-Z][^${D}]{2,100}\\s${D}\\s`).test(body)) continue;
      const sp = splitName(body);
      if (!sp) continue;
      if (/excluded|out-of-market|beyond the 25|outside (?:the )?scope|how to read/i.test(body.slice(0, 80))) continue;
      const signal = /\$\d|\d\s*(?:pts|points)|Cat(?:egory)?\s*\d|Award Category|not available|NOT AVAILABLE|OPENING SOON|COMING SOON|\d\s*mi\b|[\d,]{4,}\s*\/|\b[\d,]{4,}\b/i;
      if (!signal.test(sp.rest)) continue;
      if (!isInline && !BRAND_WORD.test(sp.name) && !/\d\s*mi\b|Cat(?:egory)?\s*\d|\(([a-z]{5}|m\d{4})[,)]|\[([a-z]{5}|m\d{4})\]|Mr & Mrs Smith|Smith\)|not available/i.test(sp.rest)) continue;
      const rec = mk(sp.name);
      parseFields(rec, sp.rest, body);
      rec._fallback = fallback;
      rec._lineNo = i + 1;
      rec._line = joined;
      // The text the strict reader uses: the property's own item on an inline list, else the whole line.
      rec._item = isInline ? item : joined;
      // Field lines joined to this property line ("Base: ...", "Cash: ...") are source lines too.
      rec._extraLines = isInline ? [] : lines.slice(i + 1, j).map((t, k) => ({ line: i + 2 + k, text: t }));
      records.push(rec);
      used = true;
    }
    if (used && j > i + 1) i = j - 1;
  }
  return { records, reported: reportedCount(text) };
}

module.exports = { parseGenericFile, splitName, parseFields, parsePlans, canonPlan, expandAbbrev, reportedCount, statusOf };
