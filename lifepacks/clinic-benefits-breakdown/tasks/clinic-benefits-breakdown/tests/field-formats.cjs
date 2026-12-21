'use strict';
const contract = require('./field-formats.json');

const base = value => String(value ?? '').trim().toLowerCase().replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ');
const noDateValues = new Set(contract.no_date.values.map(base));
const noDate = value => noDateValues.has(base(value)) || base(value) === 'na';
const undisclosed = value => ['', 'not stated'].includes(base(value));
const dateToken = /(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})/;
const datePair = new RegExp('^(' + dateToken.source + ')\\s*(?:to|through|until|-)\\s*(' + dateToken.source + ')$');

function date(value) {
  const s = base(value);
  if (noDate(s)) return 'none';
  let year, month, day;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (iso) [, year, month, day] = iso;
  else if (us) [, month, day, year] = us;
  else return null;
  const leap = +year % 4 === 0 && (+year % 100 !== 0 || +year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (+year < 1 || +month < 1 || +month > 12 || +day < 1 || +day > days[+month - 1]) return null;
  return year + '-' + month.padStart(2,'0') + '-' + day.padStart(2,'0');
}
function range(value) {
  const match = datePair.exec(base(value));
  if (!match) return null;
  const start = date(match[1]), end = date(match[2]);
  return start && end && start <= end ? [start, end] : null;
}
function money(value) {
  const m = /^\$?\s*((?:\d{1,3}(?:,\d{3})+|\d+))(?:\.(\d{1,2}))?$/.exec(base(value));
  if (!m) return null;
  const cents = Number(m[1].replace(/,/g,'')) * 100 + Number((m[2] || '').padEnd(2,'0'));
  return Number.isSafeInteger(cents) ? cents : null;
}
function percent(value) {
  const m = /^(\d{1,3})(?:(?:\.0+)?\s*%)?$/.exec(base(value));
  return m && Number(m[1]) <= 100 ? Number(m[1]) : null;
}
function normalizeLimits(value) {
  return base(value)
    .replace(/\bonce\b/g,'1x').replace(/\btwice\b/g,'2x')
    .replace(/\b(\d+)\s*(?:times?|x)\b/g,'$1x')
    .replace(/\b(\d+)\s+(?=per\b)/g,'$1x ')
    .replace(/\bevery\b/g,'per').replace(/\bmonths?\b/g,'month').replace(/\byears?\b/g,'year')
    .replace(/\b(?:up to and including|through) age (\d+)\b/g,(_,age) => 'under age ' + (Number(age) + 1))
    .replace(/\b(?:ages?|aged)\s+(\d+)\s*(?:\+|(?:and|or) (?:over|older)\b)/g,'age $1+');
}
const frequencyPattern = /(?<![.\d-])\b(\d+)x\s+(?:per\s+)?(?:(\d+)\s+)?(year|month|lifetime)\b/g;
function frequencies(text) {
  return Array.from(text.matchAll(frequencyPattern), m => [Number(m[1]), Number(m[2] || 1), m[3]].join('/'));
}
function sameLimit(actual, expected, note) {
  const wanted = normalizeLimits(expected);
  const text = normalizeLimits(actual);
  if (wanted === 'not stated') return undisclosed(actual);
  if (wanted === 'no limit') return text === 'no limit';
  const needed = frequencies(wanted);
  const given = frequencies(text);
  if (needed.length !== 1 || !given.length || given.some(item => item !== needed[0])) return false;
  if (/\b(?:not|no|never)\s+(?:\d+\s*x|covered|limit)\b/.test(text)) return false;
  const conditions = normalizeLimits(actual + '; ' + (note || ''));
  const required = wanted.split(';').slice(1).map(x=>x.trim());
  for (const part of required) {
    if (part === 'per tooth') {
      if (!/\bper tooth\b/.test(conditions) || /\b(?:not (?:limited )?per tooth|per tooth (?:rule |condition )?(?:does not apply|is waived))\b/.test(conditions)) return false;
    } else if (part.startsWith('under age ')) {
      const ages = Array.from(conditions.matchAll(/\bunder age (\d+)\b/g), m => m[1]);
      if (!ages.length || ages.some(age => 'under age ' + age !== part) || /\bnot under age\b|\bage \d+\+/.test(conditions)) return false;
    } else if (part.startsWith('age ') && part.endsWith('+')) {
      const ages = Array.from(conditions.matchAll(/\bage (\d+)\+/g), m => m[1]);
      if (!ages.length || ages.some(age => 'age ' + age + '+' !== part) || /\bnot age \d+\+|\bunder age \d+\b/.test(conditions)) return false;
    } else if (!conditions.includes(part)) return false;
  }
  return true;
}

function dateSpelling(s) {
  return /^(?:\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})$/.test(s);
}
function formatFor(kind, value, expected, id) {
  const s = base(value);
  switch (kind) {
    case 'percent':
    case 'percent_or_status':
      return percent(expected) === null || /^\d{1,3}\s*%$/.test(s);
    case 'money':
      return /^\$\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{2})?$/.test(s);
    case 'date':
    case 'history_date':
    case 'next_date':
      return noDate(s) || dateSpelling(id === 'F06' ? s.split(/\s*\(/)[0] : s);
    case 'date_range': {
      const pair = datePair.exec(s);
      return Boolean(pair && dateSpelling(pair[1]) && dateSpelling(pair[2]));
    }
    case 'limit':
      return undisclosed(expected) || base(expected) === 'no limit' ||
        /^\d+\s*x\s+per\s+(?:\d+\s+)?(?:years?|months?|lifetime)\b/i.test(s);
    case 'identifier':
    case 'age_limit':
    case 'yes_no':
      // Exact identifiers and allowed equivalent age/boolean answers already passed semantic validation.
      return true;
    default:
      return null;
  }
}

function fieldDiagnostics({parsed, gold, equivalent, services, lastSealantDate, rules, judgeRecords, notes}) {
  const fields = {};
  const values = parsed?.values || {};
  const duplicateIds = new Set((parsed?.duplicates || []).map(entry => entry.id));
  const reasonRows = new Map(rules.e5.map(row => [row.reason,row.id]));
  for (const [id,kind] of Object.entries(contract.fields)) {
    let semantic, format;
    const actual = values[id];
    const expected = gold[id];
    if (kind === 'remarks' || (kind === 'note' && expected === undefined)) {
      semantic = 'not_applicable';
    } else if (!Object.hasOwn(values,id)) {
      semantic = 'missing';
    } else if (duplicateIds.has(id)) {
      semantic = 'incorrect';
    } else if (kind === 'denial_reason') {
      if (!reasonRows.has(id)) {
        semantic = (noDate(actual) || base(actual) === 'not applicable') ? 'not_applicable' : 'unjudged';
      } else if (!base(actual)) {
        semantic = 'missing';
      } else {
        const judgement = judgeRecords.find(entry => entry.item_id === reasonRows.get(id));
        semantic = judgement?.graded ? (judgement.yes ? 'correct' : 'incorrect') : 'unjudged';
      }
    } else {
      const correct = id === 'F06' ? lastSealantDate(actual,gold,services) :
        equivalent(id,actual,expected,notes[id]);
      semantic = correct ? 'correct' : base(actual) ? 'incorrect' : 'missing';
    }
    if (semantic === 'correct') {
      const ok = formatFor(kind,actual,expected,id);
      format = ok === null ? 'not_applicable' : ok ? 'compliant' : 'noncompliant';
    } else {
      format = semantic === 'not_applicable' ? 'not_applicable' : 'not_evaluated';
    }
    fields[id] = {kind, semantic, format};
  }
  const summary = () => ({
    total:0, semantic:{correct:0,incorrect:0,missing:0,not_applicable:0,unjudged:0},
    format:{compliant:0,noncompliant:0,not_applicable:0,not_evaluated:0},
    eligible:0,compliant:0,rate:null,
  });
  const total = summary(), byKind = {};
  for (const row of Object.values(fields)) {
    const group = byKind[row.kind] ||= summary();
    for (const counts of [total,group]) {
      counts.total++;
      counts.semantic[row.semantic]++;
      counts.format[row.format]++;
    }
  }
  for (const counts of [total,...Object.values(byKind)]) {
    counts.compliant = counts.format.compliant;
    counts.eligible = counts.compliant + counts.format.noncompliant;
    counts.rate = counts.eligible ? counts.compliant / counts.eligible : null;
  }
  return {version:contract.version,fields,by_kind:byKind,summary:total};
}
module.exports = {base, date, range, money, percent, undisclosed, sameLimit, fieldDiagnostics, contract};
