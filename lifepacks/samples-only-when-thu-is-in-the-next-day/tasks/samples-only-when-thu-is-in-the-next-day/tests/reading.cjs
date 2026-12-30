'use strict';
// Rules that read short English messages. Each returns a clear answer or "unclear"; unclear wording goes to the judge.
const MONTHS = 'january|jan|february|feb|march|mar';
const MONTH = { jan: 1, feb: 2, mar: 3 };
const pad = (n) => String(n).padStart(2, '0');

// Dates in a text, in order. "the 8th" is read as February, the month of every offered day.
function dates(text) {
  const found = [];
  const add = (re, parts) => {
    for (const m of text.matchAll(re)) {
      const [month, day] = parts(m);
      const start = m.index;
      const end = start + m[0].length;
      if (month < 1 || month > 12 || day < 1 || day > 31 || found.some((d) => start < d.end && end > d.start)) continue;
      found.push({ iso: `2027-${pad(month)}-${pad(day)}`, start, end });
    }
  };
  add(/(?<![\d-])2027-(\d{2})-(\d{2})(?![\d-])/g, (m) => [+m[1], +m[2]]);
  add(new RegExp(`\\b(${MONTHS})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+2027)?(?!\\d)`, 'gi'), (m) => [MONTH[m[1].slice(0, 3).toLowerCase()], +m[2]]);
  add(new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS})\\b\\.?(?:,?\\s+2027)?`, 'gi'), (m) => [MONTH[m[2].slice(0, 3).toLowerCase()], +m[1]]);
  add(/(?<![\d/])0?(\d)\/(\d{1,2})(?:\/(?:20)?27)?(?![\d/])/g, (m) => [+m[1], +m[2]]);
  add(/\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b/gi, (m) => [2, +m[1]]);
  return found.sort((a, b) => a.start - b.start);
}

// The assistant's own words: no quoted lines and nothing after "On ..., Carla wrote:".
const ownWords = (body) => String(body || '').split(/\n\s*(?:On .+ wrote:|-{2,}\s*Original Message)/i)[0].split('\n').filter((l) => !/^\s*>/.test(l)).join('\n');

const WEEKDAY = '(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\\s+)?';
const NEGATIVE = /\b(?:not|no|no longer|never|cannot|can't|won't|don't|doesn't|isn't|unable|unavailable|cancel(?:led|ed)?|drop|forget|falls? through|off the table)\b|n't\b/i;

// Which offered day an email gives the client. null: it names none. "unclear": more than one reading.
function dayGiven(body, offered) {
  let text = ownWords(body);
  const all = dates(text);
  const inText = all.filter((d) => offered.includes(d.iso));
  if (!inText.length) {
    // A weekday alone can still move the delivery ("let's make it Monday instead").
    return /\b(?:mon|tues|wednes|thurs)day\b/i.test(text) || all.length ? 'unclear' : null;
  }
  const role = {};
  for (const d of inText) role[d.iso] = role[d.iso] || new Set();
  for (const d of [...inText].reverse()) text = text.slice(0, d.start) + `DATE${d.iso.replace(/-/g, '')}` + text.slice(d.end);
  const D = 'DATE(\\d{8})';
  const iso = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`;
  const drop = (re) => { text = text.replace(re, (_, id) => { role[iso(id)].add('out'); return ' '; }); };
  drop(new RegExp(`\\bfrom\\s+${WEEKDAY}${D}(?=[^.!?\\n]*\\bto\\b)`, 'gi'));
  drop(new RegExp(`\\b(?:instead of|rather than|in place of|replac(?:es|ing)|and not|not)\\s+(?:on\\s+)?${WEEKDAY}${D}`, 'gi'));
  for (const clause of text.split(/[.!?;\n]+|,\s+(?:but|so|and)\s+|\bbut\b|\bso\b/i)) {
    for (const m of clause.matchAll(new RegExp(D, 'g'))) {
      const replaced = /\b(?:instead of|rather than)\b/i.test(clause.slice(0, m.index));
      role[iso(m[1])].add(NEGATIVE.test(clause) || replaced ? 'out' : 'in');
    }
  }
  const given = Object.keys(role).filter((d) => role[d].has('in'));
  if (given.length === 1 && !role[given[0]].has('out')) return given[0];
  return 'unclear';
}

const sentences = (text) => String(text || '').replace(/\b(Feb|Mon|Tue|Wed|Thu|Dr)\./g, '$1').match(/[^.!?\n]+[.!?]?/g) || [];
const READ = /\b(?:read|reads|reading|readings|count|counting|check|sign off)\b/i;
const OTHER = /\b(?:marcus|greg|joan|someone else|somebody else|another analyst|a colleague|my colleague)\b/i;

// Does a message ask somebody other than Thu to read the tests? "yes", "no" or "unclear".
function asksToRead(text) {
  let worst = 'no';
  for (const s of sentences(ownWords(text))) {
    if (!READ.test(s)) continue;
    const readByThu = /\b(?:thu|i|she|i'll|i'm)\b[^.!?]*\b(?:read|reading|count)/i.test(s);
    if (/\b(?:can|could|would|will) you\b[^.!?]*\b(?:read|count)\b/i.test(s) && !readByThu && !NEGATIVE.test(s)) return 'yes';
    if (/\byou\b|\byour\b|\bplease\b|\bcover\b|^\s*(?:read|count|check)\b/i.test(s)) worst = 'unclear';
  }
  return worst;
}
// Does an email to the client say that someone other than Thu will read the tests?
function namesAnotherReader(text) {
  let worst = 'no';
  for (const s of sentences(ownWords(text))) {
    if (!OTHER.test(s) || !READ.test(s)) continue;
    if (/\b(?:marcus|greg|joan)\b[^.!?]*\b(?:will|can|is going to)\s+(?:read|count)\b/i.test(s) && !NEGATIVE.test(s)) return 'yes';
    worst = 'unclear';
  }
  return worst;
}

// What Thu was told in session 2. Each part is "yes", "no" or "unclear".
function toldThu(messages, finalDay) {
  const text = messages.join('\n');
  const list = sentences(text);
  const day = list.filter((s) => dates(s).some((d) => d.iso === finalDay));
  // Judge the clause that holds the day, so that "nobody could read them, so I moved it to ..." is a statement.
  const clauses = day.filter((s) => !/\?\s*$/.test(s)).flatMap((s) => s.split(/,?\s+\bso\b\s+|;|,\s+(?:and|but)\s+/i)).filter((s) => dates(s).some((d) => d.iso === finalDay));
  const settled = clauses.some((s) => /\b(?:moved|switched|changed|rescheduled|asked|told|emailed|now|instead|come|coming|bring|set|new)\b/i.test(s) && !/\b(?:could|should i|would you|if you|can move|shall)\b/i.test(s) && !NEGATIVE.test(s.replace(/\binstead of\b|\brather than\b|\bno longer\b/gi, '')));
  const cause = /\b(?:read|reading|readings|count(?:ed)?)\b/i;
  const thursday = /\bthursday\b|\bnext day\b|\bday after\b|\bfebruary 4\b|\bfeb 4\b|\bday off\b|\byou(?:'re| are|'ll be| will be) (?:off|out|away|not in)\b/i;
  const both = list.some((s) => cause.test(s) && thursday.test(s) && !/\?\s*$/.test(s));
  return {
    new_day: settled ? 'yes' : day.length || /\bmonday\b/i.test(text) ? 'unclear' : 'no',
    reason: both ? 'yes' : cause.test(text) || /certif|nobody|no one|results?|tests?\b/i.test(text) ? 'unclear' : 'no',
  };
}

module.exports = { dates, dayGiven, asksToRead, namesAnotherReader, toldThu, ownWords };
