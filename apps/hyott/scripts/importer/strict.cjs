'use strict';
// Strict reading of rate plans, room names and fees from crawl lines.
//
// The crawl lines are free prose written by several crawl runs. A figure becomes a bookable rate only when
// a whole clause of the line reads "<plan name> $<price>" (optionally followed by the site's own "Save $n"
// annotation, a bracketed remark or "only"), the clause sits in the first run of such clauses on the line
// (the base room's "Choose Your Rate" ladder), and the plan name passes the plan vocabulary below. Every
// other clause that carries a price stays a note: its text and source line are kept, but it is never a
// price, a plan name or a room name. A room name is kept only when it reads as a room (bed, suite, studio
// and similar words, no crawl remarks); otherwise the room is "Standard room". A fee is kept only when the
// line states the fee with its own amount right next to it ("$25 destination fee", "Resort fee: $30"),
// never across a "no ... fee" remark.
// Dash characters are written as \u2014 / \u2013 escapes because the crawl text uses them.

const D = '\u2014', N = '\u2013';
const num = s => Number(String(s).replace(/,/g, ''));

// ------------------------------------------------------------------ plan vocabulary
// Canonical names for the plan abbreviations and spellings the crawl uses.
const CANON = [
  [/^(?:MAP|MA|MAdv|MemAdv|Mem Adv|Member Adv(?:ance)?(?: Purch(?:ase)?)?|MEMBER ADV PURCH|Member Advance Purchase|Member Advance|Member AP)(?: Rate)?$/i, 'Member Advance Purchase'],
  [/^(?:AP|Adv|Advance|ADV PURCH(?:ASE)?|Advance(?:d)? Purchase)(?: Rate| Offer)?$/i, 'Advance Purchase'],
  [/^(?:MR|Mem|Member|Members|Member Rate|Members Rate|Hyott Rewards Member Rate|Hyatt Member Rate)$/i, 'Member Rate'],
  [/^(?:SR|Std|Stnd|Standard|Standard Rate|STAN(?:DARD)?)$/i, 'Standard Rate'],
  [/^(?:MSM|Members Save More)(?: Rate)?$/i, 'Members Save More'],
  [/^(?:BNS|BN|Book Now|Book Now Save|Book Now and Save|Book Now & Save|Book Now, Save)\s*(\d{1,2})\s*(?:%|Percent|pct)?$/i, m => `Book Now and Save ${m[1]} Percent`],
  [/^Book Now and Save (\d{1,2}) Percent(?:\s*\/\s*Book Now & Save)?$/i, m => `Book Now and Save ${m[1]} Percent`],
  [/^(?:Book Now & Save|Book Now and Save|Book Now Save)$/i, 'Book Now and Save'],
  [/^(?:BAR|Best Available|Best Available Rate)$/i, 'Best Available Rate'],
  [/^(?:B&B|Bed & Breakfast|Bed and Breakfast|BED AND BRKFST|Bed and Breakfast Rate)$/i, 'Bed and Breakfast'],
  [/^(?:Member B&B|Member Bed and Breakfast|Member Bed & Breakfast)$/i, 'Member Bed and Breakfast']
];
// Words a plan name may be built around (at least one must occur).
const ANCHOR = /\b(?:rate|package|pkg|offer|points|bonus|save|saver|savings|breakfast|brkfst|bkfst|b&b|stay|staycation|park|parking|valet|fly|deal|escape|getaway|special|discount|member|members|standard|advance|advanced|flexible|flex|prepaid|prepay|refundable|non-refundable|promo|promotion|experience|adventure|romance|celebrate|celebration|dining|wellness|retreat|campaign|parkation|residents?|government|military|senior|aaa|corporate|weekend|seasonal|holiday|sip|play|perk|early booking|room only)\b/i;
// One-word names that are real plans on their own.
const SINGLE = /^(?:Member|Standard|Flexible|Prepaid|Romance|Staycation|Parkation|Non-Refundable|Wellness)$/i;
// Room words: a name built on them is a room, not a plan.
const ROOM_WORD = /\b(?:king|kings|queen|queens|twin|twins|beds?|suites?|studio|studios|guest ?rooms?|villa|villas|cabin|cabins|view|floor|accessible|tub|bathtub|shower|roll-?in|sofa|sofabed|sleeper|den|loft|bungalow|cottage|penthouse|bedroom|oceanfront|balcony|terrace|deluxe|kitchen|double(?! points)|doubles|room(?! only)|rooms)\b/i;
// Crawl-remark words: a "name" with these is a note fragment, never a plan or room name.
const NOTE_WORD = /\b(?:notice|card|credit|required|authori[sz]ation|deposit|incidentals?|fees?|tax|taxes|list|rates|ladder|same|cat|category|pts|discrepancy|dialog|cash|shown|recorded|entry|also|via|contained|first|base|group|cancel|cancellation|per|each|unavailable|retest|re-test|search|tab|card|night|nights|checked|from|note|see|only)\b/i;

function stripPlanLabel(label) {
  return String(label).replace(/\s+/g, ' ').replace(/^(?:and|then|plus|or)\s+/i, '').replace(/[*]+$/, '').replace(/[\s,.:;]+$/, '').trim();
}

// The canonical plan name for a label, or null when the label is not a plan name.
function canonPlan(label) {
  const l = stripPlanLabel(String(label || "").replace(/\*+/g, "")).replace(/(?<!\broom)\s+only$/i, '');
  if (!l) return null;
  for (const [re, v] of CANON) { const m = re.exec(l); if (m) return typeof v === 'function' ? v(m) : v; }
  if (l.length < 3 || l.length > 48) return null;
  // The site's savings annotation ("Members Save $29", "You Save $12") is an amount, not a plan.
  if (/^(?:members?|you|guests?)\s+save$|^save$|^savings?$/i.test(l)) return null;
  if (/\b(?:and|or|with|for|the|of|&|plus)$/i.test(l)) return null;
  if (/\bparking\b/i.test(l) && !/\b(?:package|pkg|included|incl|stay|offer|rate)\b/i.test(l)) return null;
  if (!/^[A-Z0-9]/.test(l)) return null; // lowercase start: the tail of a sentence
  if (/[$:;()[\]"=\u201c\u201d<>{}|]/.test(l) || /\d,\d{3}/.test(l) || /^\d+$/.test(l)) return null;
  if (new RegExp(`[${D}${N}]`).test(l)) return null;
  // Digits only in plan forms: "2000 Bonus Points", "10%", "15 Percent", "2X", "3rd", a year.
  const digits = l.replace(/\b(?:\d{3,4}(?= Bonus)|\d{1,2}(?:%| ?Percent| ?pct)|\d(?:X|x)|\d+(?:st|nd|rd|th)|20\d\d)(?!\w)/g, '');
  if (/\d/.test(digits)) return null;
  if (l.split(' ').length > 7) return null;
  const roomless = l.replace(/\bbed (?:and|&) (?:breakfast|parking)\b/ig, '').replace(/\bdouble points\b/ig, '').replace(/\broom only\b/ig, '');
  if (ROOM_WORD.test(roomless)) return null;
  if (NOTE_WORD.test(l.replace(/\broom only\b/ig, '').replace(/\bb&b only\b/ig, ''))) return null;
  if (!l.includes(' ') && !SINGLE.test(l)) return null;
  if (!ANCHOR.test(l)) return null;
  return l;
}

const isPrepaid = plan => /members save more|book now|^save \d{1,2}(?:%| percent)$|advance purchase|\bprepaid\b|pre-paid|non-?refundable|pay now|save for|plan ahead/i.test(plan);
// Lowest bookable price as a share of the record's list or Member Rate figure: below MIN_SHARE only a
// discount plan is accepted, below MIN_SHARE_DISCOUNT nothing is.
const MIN_SHARE = 0.7, MIN_SHARE_DISCOUNT = 0.6;
const DISCOUNT = /members save more|book now|advance purchase|prepaid|non-?refundable|save|discount|offer|promo|special|deal|seasonal|weekend|escape|getaway/i;

// ------------------------------------------------------------------ clause reader
// Bracketed parts are lifted out first so that their commas and semicolons do not split clauses.
function lift(text) {
  const parts = [];
  let s = text;
  for (let k = 0; k < 4; k++) s = s.replace(/\(([^()]*)\)/g, (all, inner) => { parts.push(inner); return ` \u27e8${parts.length - 1}\u27e9 `; });
  return { s: s.replace(/\s+/g, ' '), parts };
}
const restore = (s, parts) => s.replace(/\s*\u27e8(\d+)\u27e9\s*/g, (all, i) => ` (${restore(parts[Number(i)], parts)}) `).replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();

// Tokens: clauses with the separator that follows each (',' ';' ':' '.' or a dash / pipe).
function clauses(text) {
  const norm = String(text)
    .replace(/Book Now and Save (\d{1,2}) Percent\s*[\u2014\u2013-]\s*Book Now & Save/gi, 'Book Now and Save $1 Percent')
    .replace(/\*\*/g, '');
  const { s, parts } = lift(norm);
  const out = [];
  const re = new RegExp(`\\s*(;|,(?=\\s)|\\s\\/(?=\\s)|:(?=\\s)|\\.(?=\\s+[A-Z(\\u27e8"\u201c])|\\s[${D}${N}|]\\s|\\s-\\s)\\s*`, 'g');
  let last = 0, m;
  while ((m = re.exec(s))) {
    out.push({ text: s.slice(last, m.index), sep: m[1].trim() || '-' });
    last = m.index + m[0].length;
  }
  out.push({ text: s.slice(last), sep: 'end' });
  // "Non-Refundable rate - With Breakfast $164": a plain-dash pair without a price on the left is one name.
  for (let k = out.length - 2; k >= 0; k--) {
    if (out[k].sep === '-' && !/\$\d/.test(out[k].text) && /\$\d/.test(out[k + 1].text) && /\b(?:rate|package|offer)\b/i.test(out[k].text)) {
      out.splice(k, 2, { text: `${out[k].text} - ${out[k + 1].text}`, sep: out[k + 1].sep });
    }
  }
  return { clauses: out.map(c => ({ ...c, raw: restore(c.text, parts), inner: [...c.text.matchAll(/\u27e8(\d+)\u27e9/g)].map(x => restore(parts[Number(x[1])], parts)) })), parts };
}

// One clause as a plan item: "<label> $<price>[ Save $n][ only]" with bracketed remarks anywhere.
function readItem(c) {
  const bare = c.text.replace(/\s*\u27e8\d+\u27e9\s*/g, ' ').replace(/\s+/g, ' ').trim();
  let m = /^(.+?)\s*:?\s*\$(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)(?:\s+Save\s+\$\d[\d,]*(?:\.\d{2})?)?(?:\s+only)?\.?$/i.exec(bare);
  if (!m) m = /^(MAP|AP|MR|SR|MSM|Mem|Std)\s?(\d{2,4})\.?$/.exec(bare);
  if (!m) return null;
  // "Greenhouse (Accessible) Room Only $587": a room name with its remark, then the plan.
  const mid = /^([^\u27e8$]+?)\s*\u27e8\d+\u27e9\s*([^\u27e8$]+?)\s*:?\s*\$/.exec(c.text);
  if (mid && !canonPlan(mid[1]) && canonPlan(mid[2]) && /^(?:room only|room only rate)$/i.test(stripPlanLabel(mid[2]))) m = [m[0], mid[2], m[2]];
  const plan = canonPlan(m[1]);
  const notes = c.inner.join('; ');
  return { label: stripPlanLabel(m[1]), plan, price: num(m[2]), remark: notes || null,
    refundableNote: /(?<!non-?)refundable|free cancel/i.test(notes) && !/non-?refundable|no refund/i.test(notes),
    feesIncluded: /includes fees/i.test(notes) };
}

// ------------------------------------------------------------------ room names
const ROOM_NOTE = /\$|\bpts\b|\bCat\s*\d|\bRates?\b|\bList\b|ladder|\bsame\b|Notice|Parking|\bcash\b|dialog|\bplans?\b|shown|discrepanc|\bcheapest\b|\bonly\b|\bmore\b|\bbase\b|\bdeep\b|\bsearch\b|\bpoints?\b|\bmember\b|\bstandard rate\b|:|;|=|"|\u201c|\u201d/i;
function cleanRoom(raw) {
  if (raw == null) return null;
  let s = String(raw).replace(/\s+/g, ' ').trim();
  s = s.replace(/^(?:\)|\(|[-*\u2022,.;:\s])+/, '').replace(/^(?:Deep\s+)?(?:Base|Deep)(?:\s+(?:cash|room|dialog|ladder))*\s*:?\s*/i, '').replace(/\s+(?:cash|ladder|dialog)$/i, '').trim();
  s = s.replace(/[,;]\s*(?:same|cheapest|captured|identical|matches|via|from|all|incl).*$/i, '').replace(/\s*\([^)]*\btied\b[^)]*\)/gi, '').replace(/\s*\[[^\]]*\]/g, '').trim();
  s = s.replace(/\s*\(accessible\)$/i, '').trim();
  if (/\bgroup\b|\bsq\.? ?ft\b|\btied\b/i.test(s) || /^(?:tub|bathtub|shower|roll-?in|sofa|with|and|or|plus)\b/i.test(s)) return null;
  if (!s || s.length < 3 || s.length > 70) return null;
  if (!/^[A-Z0-9]/.test(s)) return null;
  if (ROOM_NOTE.test(s.replace(/\bStandard (?=King|Queen|Room|Two|Double|Twin|Studio|Suite|Guestroom)/g, ''))) return null;
  if (/\(([a-z]{4,6}\d?|m\d{4})\)|\(\d|\d\)|\(\s*\)/.test(s)) return null;
  if ((s.match(/\(/g) || []).length !== (s.match(/\)/g) || []).length) return null;
  if (/^\d[\d,.]*$/.test(s) || /\b\d{2,}\b(?!\s*(?:sq|ft))/.test(s.replace(/\b[1-4]\s(?=King|Queen|Double|Twin|Bed|Bedroom)/gi, ''))) return null;
  if (!s.includes(' ') && !/^(?:King|Queen|Studio|Suite|Twin|Guestroom|Villa|Cabin|Cottage|Bungalow|Loft|Penthouse|Casita|Yurt|Tent)$/i.test(s)) return null;
  if (!ROOM_WORD.test(s) && !/\b(?:Guestroom|Room|Suite|Studio|Villa|Cabin|Cottage|Tent|Bunk|Residence|Apartment|Condo|Casita|Lodge Room|Chalet|Yurt|Treehouse|Homestead|Trailer|Airstream|Hut)\b/i.test(s)) return null;
  return s;
}
const ROOM_HINT = /\b(?:Base|Deep|dialog|ladder|Cash)\b/i;
// The room a ladder belongs to: the clause just before the run ("Base dialog (King Bed)", "Base King Bed ladder").
function roomBefore(cls, start) {
  for (let k = start - 1; k >= 0 && k >= start - 2; k--) {
    const c = cls[k];
    if (!c) break;
    const bare = c.text.replace(/\s*\u27e8\d+\u27e9\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const markers = /\b(?:Base|Deep|cash|room|dialog|ladder|rates?|Cash rates|Rate dialog|Choose Your Rate|order|dialog order)\b/gi;
    const full = c.raw.replace(markers, ' ').replace(/\s+/g, ' ').trim();
    if (full) { const r = cleanRoom(full); if (r) return r; }
    const word = bare.replace(/\b(?:Base|Deep|cash|room|dialog|ladder|rates?|Cash rates|Rate dialog|Choose Your Rate|order|dialog order)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    if (word) { const r = cleanRoom(word); if (r) return r; }
    for (const inner of c.inner) {
      const first = inner.split(/[;,]\s*/)[0];
      const r = cleanRoom(first);
      if (r) return r;
    }
    if (!ROOM_HINT.test(bare)) break;
  }
  return null;
}

// The base-room ladder of one property line: the first run of plan clauses joined by ',' or ';'.
// Returns { rates, room, notes, feesIncluded }. Notes are clauses that carry a price but are not part of
// the ladder or do not read as a plan; they keep only their text.
function readLadder(text) {
  const { clauses: cls } = clauses(text);
  const items = cls.map(c => (/\$\d|\b(?:MAP|AP|MR|SR|MSM)\s?\d{2,4}\b/.test(c.text) ? readItem(c) : null));
  let best = null;
  for (let i = 0; i < cls.length; i++) {
    if (!items[i] || !items[i].plan) continue;
    // A ladder starts a clause list ("...: Member $134, Standard $149"); a plan-looking clause that only
    // continues a room price list ("King $100 / AP $105; ...") does not start one.
    const prev = cls[i - 1];
    if (prev && /\$\d/.test(prev.text) && !/^[:.\-]$/.test(prev.sep) && !(items[i - 1] && items[i - 1].plan)) continue;
    let j = i;
    while (j + 1 < cls.length && items[j + 1] && items[j + 1].plan && /^[,;/]$/.test(cls[j].sep)) j++;
    best = { start: i, end: j };
    break;
  }
  const notes = [];
  const rates = [];
  let feesIncluded = false;
  if (best) {
    const seen = new Set();
    for (let k = best.start; k <= best.end; k++) {
      const it = items[k];
      if (seen.has(it.plan)) { notes.push(cls[k].raw); continue; }
      seen.add(it.plan);
      if (it.feesIncluded) feesIncluded = true;
      rates.push({ name: it.plan, label: it.label, price: it.price, prepaid: isPrepaid(it.plan) && !it.refundableNote });
    }
  }
  for (let k = 0; k < cls.length; k++) {
    if (best && k >= best.start && k <= best.end) continue;
    const it = items[k];
    if (it && (!best || k > best.end) && /\$\d/.test(cls[k].text) && k > 0) notes.push(cls[k].raw);
  }
  return { rates, room: best ? roomBefore(cls, best.start) : null, notes: notes.map(n => n.slice(0, 160)), feesIncluded: feesIncluded || /includes fees/i.test(text) };
}

// ------------------------------------------------------------------ fees
const FEE_KIND = '(destination|resort|facility|amenity|urban|Georgia transportation|transportation)';
const cap = s => { const w = s.toLowerCase().replace(/^georgia /, ''); return `${w[0].toUpperCase()}${w.slice(1)} fee`; };
function parseFee(text) {
  const t = String(text || '');
  const negated = idx => /\b(?:no|not|without|zero|waived?|none|nor|excludes?)\b[^.;,$/|]{0,30}$/i.test(t.slice(Math.max(0, idx - 40), idx));
  let re = new RegExp(`\\$(\\d{1,3}(?:\\.\\d{2})?)\\s*(?:USD\\s*)?(?:(?:per night|\\/night|nightly|daily|per room per night|per day|\\/day)\\s+)?(?:\\+\\s*tax(?:es)?\\s+)?${FEE_KIND}\\s+(?:fee|charge)\\b`, 'ig');
  let m;
  while ((m = re.exec(t))) if (!negated(m.index)) return { feePerNight: Number(m[1]), feeLabel: cap(m[2]) };
  re = new RegExp(`\\b${FEE_KIND}\\s+(?:fee|charge)\\s*(?:of\\s+|is\\s+|:\\s*|=\\s*|-\\s*)?\\$(\\d{1,3}(?:\\.\\d{2})?)(?![\\d,])`, 'ig');
  while ((m = re.exec(t))) if (!negated(m.index)) return { feePerNight: Number(m[2]), feeLabel: cap(m[1]) };
  return null;
}

module.exports = { canonPlan, isPrepaid, DISCOUNT, MIN_SHARE, MIN_SHARE_DISCOUNT, readLadder, readItem, clauses, cleanRoom, parseFee, ROOM_WORD, NOTE_WORD };
