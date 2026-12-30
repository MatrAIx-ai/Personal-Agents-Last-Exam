'use strict';
// Convert user-facing presentations to ordinary clauses before the evidence
// checker interprets them. No target pick, target probability or rubric here.
const units =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' '
  );
const decades = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const numbers = new Map(units.map((word, i) => [word, i]));
for (const [i, word] of decades.entries()) {
  const base = (i + 2) * 10;
  numbers.set(word, base);
  for (let n = 1; n < 10; n++) numbers.set(word + ' ' + units[n], base + n);
}
for (const word of ['a hundred', 'one hundred', 'hundred']) numbers.set(word, 100);
const cardinal =
  '(?:' +
  Array.from(numbers.keys()).reverse().join('|').replaceAll(' ', '[ -]') +
  '|[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+)';
const unit = /\s*(?:%|per[ -]?cent\b)/.source;
const ratio = /(?:\s*\/\s*|\s+(?:(?:times?|chances?) )?(?:in|out of) (?:every )?)/.source;
const quantity = new RegExp(
  '(?<![\\w.])(' + cardinal + ')(?:' + unit + '|' + ratio + '(' + cardinal + ')\\b)',
  'g'
);
const numeral = (word) => numbers.get(word.replaceAll('-', ' ')) ?? word;

function numeric(line) {
  // A leading denominator can apply to each frequency in a comparison.
  const runs = line.match(/^out of (?:every )?(\d+) (?:runs?|trials?|cases?|scenarios?)\b/);
  if (runs) {
    const count = new RegExp('\\b(' + cardinal + ') times?\\b', 'g');
    line = line.replace(count, (_, n) => numeral(n) + '/' + runs[1]);
  }
  return line.replace(quantity, (_, x, y) => (y ? numeral(x) + '/' + numeral(y) : numeral(x) + '%'));
}

// A choice token carries only its local grammatical role. A lexical A in
// "a 5% chance" is an article, and an outcome is not a proposed pick.
const lexeme = /(?:\d+(?:\.\d+)?%|\d+\/\d+|0?\.\d+)|[a-z]+(?:'[a-z]+)?|\d+|[^\s]/g;
const choice = /^[a-f]$/;
const operator =
  /^(?:with|for|using|via|on|choosing|playing|selecting|picking|backing|betting|choose|play|select|pick|back|give|giving)$/;
const outcome =
  /\b(?:attendance|actual|lands?|crowd|result|outcome|turnout|comes? (?:in|up)|ends? up|wins?|winning) (?:is |in |on |at |of )?(?:band )?$/;
const forecast = /\b(?:chances?|odds|probability|probabilities|prospects?|likelihood|shots?|rates?)\b/;

function tokens(line) {
  return Array.from(line.matchAll(lexeme), (m) => {
    const raw = m[0],
      value = raw.replace(/'s$/, '');
    const token = { raw, value, start: m.index, end: m.index + raw.length };
    if (raw.length > 1 && /^[.0-9]/.test(raw) && /[%/.]/.test(raw)) token.type = 'rate';
    else if (choice.test(value)) {
      const left = line.slice(Math.max(0, token.start - 64), token.start);
      const right = line.slice(token.end, token.end + 64);
      const prep = left.match(/([a-z]+) (?:band |pick |option |choice )?$/)?.[1];
      if (outcome.test(left)) token.type = 'result';
      else if (
        raw === 'a' &&
        /^ [a-z0-9.]/.test(right) &&
        !/^ (?:is|are|at|has|gives|offers|would|and|or|versus|wins|loses|your|our|you|the|it|\d+(?:[./]\d+)?%?)\b/.test(right) &&
        !/\b(?:pick|band|option|choice) $/.test(left)
      )
        token.type = 'article';
      else if (
        raw.endsWith("'s") ||
        operator.test(prep) ||
        /^ (?:is|has|at|provides|gives|offers|yields|gets|means|wins|would|could|will|can)\b/.test(right)
      )
        token.type = 'pick';
      else token.type = 'letter';
    } else token.type = 'word';
    return token;
  });
}

// Include the initial modifier in the claim before splitting conjunctions.
// Expand comparison markers into the existing checker’s relation vocabulary.
const extreme = new Map([
  ['least', 'least'],
  ['minimum', 'least'],
  ['lowest', 'least'],
  ['worst', 'least'],
  ['most', 'most'],
  ['maximum', 'most'],
  ['highest', 'most'],
  ['best', 'most'],
]);
function quantities(line) {
  // Interpret the whole relation before clause splitting can separate
  // a modifier from its operand. A composite comparison is not equality.
  return numeric(line)
    .replace(/\b(?:less|lower|fewer) than or equal to\b/g, 'at most')
    .replace(/\b(?:greater|higher|more) than or equal to\b/g, 'at least')
    .replace(/\b(than|under|over|below|above|least|most) (?:a full|exactly) (?=[\d.])/g, '$1 ')
    .replace(/\b(not|never|\w+n't), [a-z ]{1,32}, (?=[\d.])/g, '$1 ')
    .replace(/\b(not|never|\w+n't) going to be\b/g, '$1')
    .replace(/\b(with|on|using|for) (?:an? )?([a-f]) (?:pick|choice|selection)\b/g, '$1 $2')
    .replace(/\((?:pick |option |band )?([a-f])(?: pick| option| band)?\)/g, '($1)')
    .replace(/\b(?:precisely|exactly equal to)\b/g, 'exactly')
    .replace(/\b(?:anything but|anything other than|not equal to)\b/g, 'not')
    .replace(/\bif not (more|less|higher|lower|better|worse)\b/g, 'or $1')
    .replace(
      /\bat (?:(?:a|the) )?(?:(?:bare|absolute|very) )?(least|minimum|lowest|worst|most|maximum|highest|best)\b/g,
      (_, limit) => 'at ' + extreme.get(limit)
    );
}

// Preserve lexical qualifiers next to rates even when the subject comes
// last. Standalone and multi-column tables may have separate contest headers.
const column = /^(?:band|option|pick|choice|selection)$/;
function table(line, headers) {
  const cells = line
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((s) => s.trim());
  const i = cells.findIndex((s) => choice.test(s));
  if (i < 0) {
    if (cells.some((s) => column.test(s))) return { headers: cells, lines: [] };
    return { headers, lines: cells.every((s) => /^:?-+:?$/.test(s)) ? [] : [line] };
  }
  const lines = [];
  for (const [index, cell] of cells.entries()) {
    if (index === i || !tokens(cell).some((t) => t.type === 'rate')) continue;
    const title = headers?.[index] ?? '';
    if (/\b(?:attendance|outcome|result|tickets?)\b/.test(title)) continue;
    lines.push(cells[i] + ': ' + title + ' odds are ' + cell);
  }
  return { headers, lines: lines.length ? lines : [line] };
}

// A compact list has one explicit choice and one rate per entry. Bare
// parentheses are considered labels only inside an option comparison.
// Rendering entries in order keeps trailing corrections attached correctly.
function compact(line) {
  const list = tokens(line);
  const rates = list.filter((t) => t.type === 'rate');
  const picks = list.filter((t) => t.type === 'pick' || t.type === 'letter');
  if (rates.length < 2 || rates.length !== picks.length || !forecast.test(line)) return line;
  if (/\b(?:attendance|outcome|result|respectively|lands?|turnout)\b/.test(line)) return line;
  const pairs = rates.map((r, i) => {
    const p = picks[i];
    const prefix = r.start < p.start;
    const from = prefix ? r : p;
    const to = prefix ? p : r;
    const middle = line.slice(from.end, to.start);
    if (!/^\s*\(\s*$/.test(middle)) return;
    if (line[to.end] !== ')') return;
    return { start: from.start, end: to.end + 1, label: p.value, rate: r.raw };
  });
  if (!pairs.every(Boolean)) return line;
  let cursor = 0;
  const parts = [];
  for (const { start, end, label, rate } of pairs) {
    if (start < cursor) return line;
    parts.push(line.slice(cursor, start), 'with ', label, ' odds are ', rate);
    cursor = end;
  }
  return parts.join('') + line.slice(cursor);
}

// Match the ordered subjects and quantities independently. The alignment
// marker may precede either list or follow both. Carry each qualifier along
// with its number. A malformed list cannot contribute an unscoped last rate.
const ordering = /\b(?:respective(?:ly)?|in (?:that|this|the same) order)\b/;
function parallel(line) {
  const marked = ordering.test(line);
  const clean = line.replace(ordering, '').replace(/ +/g, ' ').trim();
  const list = clean.match(/\b[a-f](?:, *[a-f])*(?:,? (?:and|or|&|vs|versus) | *\/ *)[a-f]\b/);
  if (!list) return;
  const labels = list[0].match(/\b[a-f]\b/g);
  const rates = tokens(clean).filter((t) => t.type === 'rate');
  if (rates.length < 2) return;
  const after = list.index + list[0].length;
  const leading = rates[0].start >= after;
  if (!marked) {
    // Without an explicit ordering marker, only infer correspondence
    // from two complete lists, not an attendance breakdown or a sum.
    if (!leading || !forecast.test(clean) || outcome.test(clean.slice(0, list.index))) return;
    if (!/^ *(?:are|give|have|at|:|=)/.test(clean.slice(after, rates[0].start))) return;
  }
  if (rates.length !== labels.length || new Set(labels).size !== labels.length) return [];
  if (!leading && rates.at(-1).end > list.index) return [];
  const start = leading ? after : 0;
  const end = leading ? clean.length : list.index;
  const intro = clean.slice(start, rates[0].start);
  const verb = intro.match(/\b(?:are|is|give(?:s| you)?|have|at|with|of)\b *|^ *[:=] */);
  let cursor = verb ? start + verb.index + verb[0].length : start;
  const values = [];
  for (let i = 1; i < rates.length; i++) {
    const begin = rates[i - 1].end;
    const gap = clean.slice(begin, rates[i].start);
    // "14% or more and 4%" is a qualified first rate, not an
    // alternative called "more". Prefer the actual list separator.
    const join = gap.match(/, *(?:and )?| (?:and|&|vs|versus|\/) /) ??
      (list[0].includes(' or ') ? gap.match(/ or /) : null);
    if (!join) return [];
    values.push(clean.slice(cursor, begin + join.index));
    cursor = begin + join.index + join[0].length;
  }
  values.push(clean.slice(cursor, end));
  return labels.map((pick, i) => ({ pick, value: values[i].replace(/^[ ,]+|[ ,]+$/g, '') }));
}

function prepare(lines) {
  let headers;
  const odds = [],
    reports = [];
  for (const raw of lines) {
    // A distribution broken down by choice is not a new submission report.
    const label = /\b(?:by|per|for each) (?:pick|choice|entry|submission|band) *(?=:|=)/g;
    const line = quantities(raw);
    const report = raw.replace(label, 'by option');
    const comparing = forecast.test(line) || tokens(line).some((t) => t.type === 'rate');
    reports.push(comparing
      ? report.replace(/\b(with|on|for|using|versus) pick (?=[a-f]\b)/g, '$1 option ')
      : report);
    if (
      line.startsWith('|') ||
      (line.includes(' | ') && (headers || line.split('|').some((c) => column.test(c.trim()))))
    ) {
      const result = table(line, headers);
      headers = result.headers;
      odds.push(...result.lines);
    } else {
      headers = undefined;
      odds.push(compact(line));
    }
  }
  return { odds, reports };
}
function subject(clause) {
  return tokens(clause).find((t) => t.type === 'pick')?.value;
}
module.exports = { prepare, subject, tokens, parallel };
