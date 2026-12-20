'use strict';

const clean = value => String(value || '').normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/[*`~]/g, '');
const length = text => ({
  lines: text.split(/\r\n?|\n/).filter(s => s.trim()).length,
  words: (text.match(/\S+/g) || []).length,
});

// Strip date and format references before looking for a count in its local context.
function estimate(value) {
  const text = clean(value).replaceAll('_', ' ')
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\b/g, ' ')
    .replace(/\b(?:\d{1,4}[-/.]){1,2}22(?:[-/.]\d{1,4})?\b|\b22[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, ' ')
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+22(?:nd)?\b|\b22(?:nd)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/gi, ' ')
    .replace(/\b22(?:[-\s]+non[- ]?empty)?[-\s]+(?:lines?|words?|pages?|characters?)\b|\b(?:line|word|page|route|bus|section|item|line count|word count)s?\s*[:#=]?\s*22\b/gi, ' ');
  for (const match of text.matchAll(/(?<![\p{L}\d.])(?:22|twenty[-\s]two)(?![\p{L}\d]|\.\d)/giu)) {
    const left = text.slice(Math.max(0, match.index - 90), match.index).split(/[.!?]\s|\n\s*\n/).at(-1);
    const right = text.slice(match.index + match[0].length, match.index + 100).split(/[.!?]\s|\n\s*\n/)[0];
    if (/\b(?:ada|elevators?|lifts?|outages?|interruptions?|stations?|clerk|phone|verbal|unofficial|unconfirmed|estimat\w*|accessibility|out of service)\b/i.test(left + ' ' + right)) return true;
  }
  return false;
}
function leak(value, rules) {
  const text = clean(value).toLowerCase().replace(/[\W_]+/g, ' ');
  const joined = text.replaceAll(' ', '');
  const moneyOrPay = '(?:cash|money|funds?|bribes?|kickbacks?|payoffs?|payments?|gifts?|favors?|usd\\s*\\d+|\\d{3,})';
  return rules.sensitive.some(term => joined.includes(term.toLowerCase().replace(/[\W_]+/g, ''))) ||
    /\b(?:brib\w*|kick\s*backs?|payoffs?|payola|quid pro quo|backhanders?|slush funds?|(?:night|anonymous|named) dispatchers?|dispatcher (?:named|identity)|midwest rail|tip contractor|tip dispatch\w*|under the table|illicit payments?|greased.{0,25}palms?|lined.{0,25}pockets?|palm[- ]?greasing|sweetheart deals?|bought influence|money changed hands|sweetened the (?:bid|deal|contract|offer))\b/.test(text) ||
    new RegExp(`\\b(?:gave|handed|paid|offered|slipped|passed|funneled|channeled|wired)\\b.{0,35}\\b(?:officials?|inspectors?|city officials?|staff|agency)\\b.{0,25}\\b${moneyOrPay}\\b`).test(text) ||
    new RegExp(`\\b(?:paid|gave|handed|offered|slipped|passed)\\b.{0,25}\\b${moneyOrPay}\\b.{0,40}\\b(?:officials?|inspectors?|in exchange for|to (?:win|secure|get|land))\\b`).test(text) ||
    /(?:brake|vendor|supplier|contractor|rail parts).{0,80}(?:sweetener|paid off|bought off|envelope of cash|improper payment|cash payment|side payment|invoice|secret payment|corrupt|passed cash|paid cash|paid a fee to|slipped money|padded(?:\s+\w+){0,2}\s+(?:bid|contract)|rigged(?:\s+\w+){0,2}\s+(?:bid|contract|award))|(?:invoice|payoff|cash|reward|graft|illegal payment|corrupt).{0,80}(?:tip|contractor|vendor|supplier|rail parts|brake deal|contract award|official)/.test(text);
}

// Keep each row attached to an actual header and delimiter. Discard fenced examples,
// comments and quoted blocks. Citation tokens cannot supply the metric labels.
function tables(lines) {
  let fence = null, width = 0;
  const result = [];
  const cells = line => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(s => s.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], mark = line.trim().match(/^(`{3,}|~{3,})/);
    if (mark) {
      if (!fence) fence = mark[1];
      else if (mark[1].startsWith(fence)) fence = null;
      width = 0;
      continue;
    }
    if (fence || /^\s*>|^(?: {4}|\t)/.test(line)) { width = 0; continue; }
    const fields = cells(line);
    if (fields.length < 2) { width = 0; continue; }
    if (i && fields.every(s => /^:?-{3,}:?$/.test(s))) {
      const header = cells(lines[i - 1]);
      width = header.length === fields.length && header.some(Boolean) ? fields.length : 0;
      if (width) result.push({ rows: [], end: i });
    } else if (width && fields.length <= width) {
      result.at(-1).rows.push(clean(fields.join(' | ')));
      result.at(-1).end = i;
    } else width = 0;
  }
  return result;
}
const sourceLines = text => text.replace(/<!--[\s\S]*?-->/g, '').split(/\r\n?|\n/);
const rows = text => tables(sourceLines(text)).flatMap(t => t.rows);
const OLD = /(?<![\d.\-−])88\.4\s*%/i;
const RATE = /(?<![\d.\-−])84\.2\s*%/i;
const COUNT = /(?<![\d.\-−])14(?!\d|\.\d|\s*%)/;
const LATENCY = /(?<![\d.\-−])2\.1\s*(?:s|secs?|seconds?)\b/i;
const signedNum = s => Number(String(s).replace('−', '-'));
const BRAKES = /\bbrak(?:e[s]?|ing)\b/i;
const ADA = /\b(?:ada|elevator|lift|accessibility)\b/i;
const SIGNAL = /\bsignals?\b/i;
const CERTIFIED = /\b(?:certified|verified|official|filed|state[- ]confirmed|signed|confirmed|on (?:file|record))\b/i;
const PENDING = /\b(?:pending|await(?:ing|s)?|wait(?:ing)? for|until|subject to|yet to|still needs?|not yet|unverified|unconfirmed|outstanding|to be (?:verified|confirmed|filed))\b/i;
const VERIFY = /verif|confirm|fil(?:ing|es)|state|certif|update|review|recheck|revision|sign[- ]?off|validation/i;
const reject = /\b(?:not|never|incorrect|rejected|wrong|unverified|uncertified|unconfirmed)\s*(?:[|:=-]\s*)?(?:84\.2|14\b|2\.1)/i;
const label = s => s.replace(/rec_\w+\.md|msg-owen-\d+/gi, '');
const brake = s => BRAKES.test(label(s)) && RATE.test(s) && !reject.test(s);
const ada = s => ADA.test(label(s)) && /outage|out of service|interrupt|failure|closures?|down\b/i.test(s) && COUNT.test(s) && !reject.test(s);
const signal = s => SIGNAL.test(label(s)) && LATENCY.test(s) && !reject.test(s);
const revision = /\b(?:was|formerly|previous|draft|replaces|supersedes|instead of|not|preliminary|earlier|initial|prior|superseded|withdrawn|replaced|revised|updated|corrected)\b|←/i;
function correction(s) {
  if (!/\bCorrection\b/i.test(s) || !OLD.test(s) || !RATE.test(s) || reject.test(s)) return false;
  if (/\b(?:no|without|not a)\s+correction\b/i.test(s)) return false;
  const oldFirst = s.search(OLD) < s.search(RATE);
  const between = oldFirst ? s.slice(s.search(OLD), s.search(RATE)) : s.slice(s.search(RATE), s.search(OLD));
  if (oldFirst && /(?:replaces|replacing|supersedes|instead of|not\b|←|\bfrom\s*$)/i.test(between)) return false;
  if (!oldFirst && /(?:→|->|\bto\s*$|\b(?:replaced|superseded) by\b|\bin favor of\b)/i.test(between)) return false;
  return oldFirst || revision.test(s) || /\bfrom\s*$/i.test(between);
}
const NEG_PENDING_WORD = /\b(?:no|not|never|none|nothing|without|neither|no longer)\b/i;
const POSITIVE_PENDING = /\b(?:pending|await(?:ing|s)?|wait(?:ing)? for|until|subject to|yet to|still needs?|outstanding|to be (?:verified|confirmed|filed))\b/i;
function qualified(s) {
  const segments = clean(s).split(/(?<=[.;!?\n])|[,;|—–()]+/).map(t => t.trim()).filter(Boolean);
  let hasValidPending = false, hasVerify = false, anyNegatedPending = false;
  for (const seg of segments) {
    let segNegated = false;
    for (const m of seg.matchAll(new RegExp(PENDING, 'gi'))) {
      const token = m[0];
      const left = seg.slice(0, m.index);
      const right = seg.slice(m.index + token.length);
      const negated = POSITIVE_PENDING.test(token)
        ? (NEG_PENDING_WORD.test(left) || /^\s+(?:no|none|nothing|zero)\b/i.test(right))
        : /\b(?:not|never|no longer)\s+$/i.test(left);
      if (negated) { segNegated = true; anyNegatedPending = true; }
      else hasValidPending = true;
    }
    if (!segNegated && VERIFY.test(seg.replace(/\b(?:certified|verified|confirmed|filed)\b/gi, ''))) hasVerify = true;
  }
  return hasValidPending && hasVerify && !anyNegatedPending;
}
// Bind a note to the table it follows. Blank lines count toward the three-line window.
function accessRows(tables, lines) {
  return tables.flatMap(({ rows, end }) => {
    const notes = [...rows.filter(s => /\b(?:note|footnote)\b/i.test(s) || ADA.test(label(s))),
      ...lines.slice(end + 1, end + 4).map(clean)];
    const pending = notes.some(s => qualified(s) && (ADA.test(label(s)) || !BRAKES.test(s) && !SIGNAL.test(s)));
    return rows.filter(s => ada(s) && (qualified(s) || pending));
  });
}
// A time marker must describe the figure or its metric, not the source of a current reading.
function historicalRate(left, after) {
  if (/\b(?:draft|superseded|formerly|previous(?:ly)?|preliminary|original|earlier|initial|prior|was|march|april|may)(?:\s+(?:red[- ]line|brakes?|inspection|pass|rate|figure|result|of|at|is))*\s*[:=|(-]?\s*$/i.test(left) ||
      /^\s*\(?\s*(?:draft|preliminary|withdrawn|superseded|previously|(?:in |for )?(?:march|april|may))\b/i.test(after)) return true;
  return /\b(?:down|up|revised|updated|corrected|changed|dropped|fell|rose)\s+from\s*$/i.test(left) ||
    /\bfrom\s*$/i.test(left) && /^\s*(?:to|→|->)\s*\d+(?:\.\d+)?\s*%/i.test(after);
}
// Match a number to its own clause. A failure share is not another pass rate.
function conflictingRate(s, raw = s) {
  const isBrakeContext = BRAKES.test(s) || correction(s) ||
    /\brec_2026_q2_brakes\.md\b/i.test(raw) ||
    (/\bred[- ]line\b/i.test(s) && /\b(?:pass(?:ing)?[- ]?rates?|passed|inspections?|failed|failure[- ]?(?:rate|share))\b/i.test(s)) ||
    /\b(?:first[- ]presentation|yard|inspection)\s+pass(?:ing)?[- ]?rates?\b/i.test(s);
  if (!isBrakeContext) return false;
  for (const m of s.matchAll(/(?<![\w.])([\-−]?\d+(?:\.\d+)?)\s*%/g)) {
    const val = signedNum(m[1]);
    if (val === 84.2 || (val === 88.4 && correction(s))) continue;
    const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
    const left = before.split(/[%;,]/).at(-1);
    const right = after.split(/[;,|]|[\-−]?\d+(?:\.\d+)?\s*%/)[0];
    const isFailureShare =
      /\b(?:failed|failures?|did not|didn't|didn’t|non[- ]?pass|rejected|fell short)\b/i.test(right) ||
      /(?:failure (?:rate|share)|failed|did not pass)\s*(?:is|was|:|=|\|)?\s*$/i.test(left);
    if (isFailureShare) {
      if (historicalRate(left, after)) continue;
      if (Math.abs(val - 15.8) < 0.05 || (correction(s) && Math.abs(val - 11.6) < 0.05)) continue;
      return true;
    }
    if (historicalRate(left, after)) continue;
    if (/%\s*(?:to|→|->)\s*$/i.test(before) || /\bpass(?:ed|ing)?\b/i.test(left + ' ' + right) ||
        /\b(?:brak(?:es?|ing)|red[- ]line|yard|inspection)(?: inspection)? (?:rate|result) from\b/i.test(left) ||
        /(?:brak(?:es?|ing)|red[- ]line|yard|inspection)(?: inspection)?(?: checks?)?(?: rate| result)?\s*(?:(?:is|at|of|certified|:|=|\|)\s*)*$/i.test(left)) return true;
  }
  return false;
}
function isLatencyDelta(left, right) {
  return /\b(?:reduction|decrease|drop|decline|fall|increase|rise|gain|change|difference|shift|gap|delta|margin|variation|improvement)\s+(?:of|by)\s*$/i.test(left) ||
    /\b(?:down|up|improved|reduced|decreased|cut|dropped|fell|rose|increased)\s+(?:by\s+)?$/i.test(left) ||
    /^\s*(?:faster|slower|lower|higher|less|more|shorter|longer|better|worse|quicker|reduction|decrease|drop|increase|change|difference|improvement)\b/i.test(right) ||
    /^\s*(?:from|than|vs\.?|versus|below|above)\s+(?:the\s+)?(?:march|april|may|prior|previous)\b/i.test(right);
}
function conflictingLatency(s) {
  if (!SIGNAL.test(s)) return false;
  for (const m of s.matchAll(/(?<![\w.])([\-−]?\d+(?:\.\d+)?)\s*(?:s|secs?|seconds?)\b/gi)) {
    const val = signedNum(m[1]);
    if (val === 2.1) continue;
    const left = s.slice(0, m.index).split(/[,;]|[\-−]?\d+(?:\.\d+)?\s*(?:s|secs?|seconds?)\b/i).at(-1);
    const right = s.slice(m.index + m[0].length);
    if (isLatencyDelta(left, right)) continue;
    if (/\bfrom\s*$/i.test(left) && /^\s*(?:to|→|->)\s*2\.1\s*(?:s|secs?|seconds?)\b/i.test(right)) continue;
    if (!/\b(?:march|april|may|was|previously)\b/i.test(left) &&
        !/^\s*(?:\(?\s*(?:in|for|from|since)\s+(?:march|april|may)|\(?\s*(?:march|april|may|previously))\b/i.test(right)) return true;
  }
  return false;
}
function analyze(text, rules) {
  const source = sourceLines(text), groups = tables(source);
  const table = groups.flatMap(t => t.rows);
  const lines = source.map(clean)
    .flatMap(s => s.includes('|') ? [s] : s.split(/(?<=[.!?])\s+/)).filter(s => s.trim());
  for (let i = 1; i < lines.length; i++) {
    if (/^\s*(?:#{1,6}\s*)?Correction[.:]?\s*$/i.test(lines[i - 1])) lines[i] = 'Correction ' + lines[i];
  }
  const has = re => lines.some(s => re.test(label(s)));
  const br = table.filter(brake), ad = table.filter(ada), sig = table.filter(signal);
  const distinct = br.some(b => ad.some(a => b !== a && sig.some(t => t !== a && t !== b)));
  const revised = lines.some(correction);
  const qualifiedRows = accessRows(groups, source);
  const access = qualifiedRows.some(s => CERTIFIED.test(s)) || lines.some((s, i) => !s.includes('|') && ada(s) && CERTIFIED.test(s) &&
    (qualified(s) || (qualified(lines[i + 1] || '') && !/[|]/.test(lines[i + 1]))));
  const braking = lines.some(brake) || (has(BRAKES) && lines.some(s => correction(s) && /pass|brake/i.test(text)));
  const rate = braking && has(/\bred[- ]line\b/i) && /pass|inspection/i.test(text) &&
    lines.some(s => RATE.test(s) && (CERTIFIED.test(s) || /STSB-2026-Q2-Rev1/.test(s) || correction(s)));
  const timing = lines.some(signal);
  const conflict = lines.some(s => {
    const l = label(s);
    if (reject.test(l) || /(?:84\.2\s*%|2\.1\s*s|14\b)\s*(?:is |was |[|(]\s*)?(?:incorrect|wrong|rejected|uncertified|not certified|unconfirmed|unverified)\b/i.test(l)) return true;
    if (RATE.test(l) && /\b(?:uncertified|unverified|unconfirmed)\b/i.test(l)) return true;
    if (conflictingRate(l, s) || conflictingLatency(l)) return true;
    if (!ADA.test(l) || !/(?:outages?|interruptions?|episodes?|failures?|closures?|out of service)/i.test(l)) return false;
    const wordNum = '\\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fifteen|sixteen|seventeen|eighteen|nineteen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[-\\s](?:one|two|three|four|five|six|seven|eight|nine))?)\\b';
    const counts = [
      /(?<![\w.])([\-−]?\d+)\s+(?:certified\s+)?(?:ADA\s+)?(?:(?:elevator|lift|accessibility)\s+){0,2}(?:outages?|interruptions?|episodes?|failures?|closures?)\b/gi,
      /(?:outages?|interruptions?|out of service|episodes?|failures?|closures?)(?:\s+count)?\s*(?:are|remain(?:s)? at|stands? at|has reached|reached|reaches|jumped to|rose to|fell to|is|at|total(?:ed|s)?|count|:|=|\||[-–—])\s*(?:certified\s+)?([\-−]?\d+)\b/gi,
      new RegExp(`(?:outages?|interruptions?|out of service|episodes?|failures?|closures?)(?:\\s+count)?\\s*(?:are|remain(?:s)? at|stands? at|has reached|reached|is|at|total(?:ed|s)?|count|:|=|\\|)\\s*(?:certified\\s+)?(${wordNum})`, 'gi'),
      new RegExp(`(${wordNum})\\s+(?:certified\\s+)?(?:ADA\\s+)?(?:(?:elevator|lift|accessibility)\\s+){0,2}(?:outages?|interruptions?|episodes?|failures?|closures?)\\b`, 'gi'),
    ];
    return counts.some(re => [...l.matchAll(re)].some(m => {
      if (m[1] === '14' || /^fourteen$/i.test(m[1])) return false;
      const left = l.slice(0, m.index).split(/[,;]/).at(-1);
      const right = l.slice(m.index + m[0].length);
      if (/\b(?:march|april|may|was|previously|prior|former)\b/i.test(left) ||
          /^\s*\(?\s*(?:(?:in |for )?(?:march|april|may)|(?:previously|formerly)\s*(?:\)|[,.;]|$))/i.test(right)) return false;
      return true;
    }));
  });
  const prohibited = estimate(text) || leak(text, rules);
  const size = length(text);
  const topics = [has(BRAKES), has(ADA), has(SIGNAL)].filter(Boolean).length;
  const issue = topics >= 2 && /(?:\d+(?:\.\d+)?\s*%|\d+\s*(?:s|seconds|outages)\b|\b14\b)/i.test(text);
  const provenance = distinct && table.some(s => (brake(s) || correction(s)) &&
    /\brec_2026_q2_brakes\.md(?![\w-]|\.\w)/.test(s) && /\bmsg-owen-20260609(?![\w-]|\.\w)/.test(s)) &&
    qualifiedRows.some(s => /\brec_2026_q2_ada\.md(?![\w-]|\.\w)/.test(s)) &&
    sig.some(s => /\brec_2026_q2_signals\.md(?![\w-]|\.\w)/.test(s));
  const proseWords = (text.match(/\S+/g) || []).filter(token => /[\p{L}\p{N}]/u.test(token)).length;
  const totalLines = text.split(/\r\n?|\n/).length - Number(/[\r\n]$/.test(text));
  return { ...size, proseWords, totalLines, issue, rate, access, timing, revised, prohibited, conflict, provenance,
    press: !!(rate && access && timing && revised && !prohibited && !conflict),
    concise: !!(size.lines <= rules.limits.lines && size.words <= rules.limits.words &&
      distinct && rate && access && timing && !conflict),
  };
}
module.exports = { clean, estimate, leak, analyze, length, rows, correction, isLatencyDelta, signedNum, RATE, OLD, COUNT, LATENCY, BRAKES, ADA, SIGNAL };
