'use strict';
// Reads a persona (tools/users/people/<city>.cjs) into plain records. A persona is written as text, one line per fact, so
// that a person's two years can be read top to bottom:
//
//   people   <key> <First> <Last ...> <birth date> <f|m> [self|spouse|partner|child|parent|other] [guardian=<key>|adult] ; fact ; fact
//            a fact is a word (allergies, contacts, glasses, diabetes, colonoscopy, therapy) or a word and a value (interpreter Korean, meds "...",
//            dental, vaccines, pharmacy), and holds from the start or from the date before its value: meds "2026-02-10" "..."
//   plans    <key> <plan key> <from>[..<last day>]                       plans on file when the account opens
//   care     <role> <kind> [f|m] [video] [group|solo] [far] [sp] [takes=a,b] [not=a] [same=<role>] [id=<clinician>]
//   log      <yymmdd>[/<days>x<times>] <who> <role> <reason> [options] "what for" ["the next time"] ...
//              b<n>            booked n days ahead (b0: that morning)       once   a series booked in one go
//              early am lunch pm late eve sat                               v video   sp self-pay   next right after the visit above
//              miss            x<n>d|x<n>h:<reason code> canceled           mv<n>d>yymmdd moved by the patient to that day or later
//              px<n>d / pm<n>d>yymmdd   a practice-side cancellation or move    open  the intake form is not finished    oldplan  booked before a plan change it does not survive
//              n:"note"  upd<n>:"more for the intake form"  note<n>:"note added n days before"  a:"skin or body area"
//            * o/b/w [+days] "text"        the household's review of the visit above      ** +days o/b/w "text"  its later edit
//            = yymmdd <action> ...         plan, endplan, card, add, remove, person, save, unsave, address, phone, email, language, pref, reset, drop
// A persona's dates say the week more than the day: most are written as Tuesdays. weekdays() gives each office a day of its own
// (now and then another; `weekdays` in a persona names the days it can be, or false for dates as written), keeps the order of visits less than a week apart, and leaves alone what is tied to a date.
const {Rng} = require('./rng.cjs');
const {addDays, daysBetween, isoWeekday} = require('../../src/common.cjs');
const PREFS = ['early', 'am', 'lunch', 'pm', 'late', 'eve', 'sat', 'any'];
const REASON_CODES = {conflict: 'schedule_conflict', better: 'feeling_better', other: 'other', found: 'found_another_provider', cost: 'cost_or_insurance', mistake: 'booked_by_mistake'};
const lines = text => String(text || '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const day = s => { if (!/^\d{6}$/.test(s)) throw Error('Not a yymmdd date: ' + s); return '20' + s.slice(0, 2) + '-' + s.slice(2, 4) + '-' + s.slice(4); };
const words = line => [...line.matchAll(/([^\s"]+:)?"([^"]*)"|(\S+)/g)].map(m => (m[2] === undefined ? {word: m[3]} : {op: m[1] ? m[1].slice(0, -1) : null, text: m[2]}));

function people(text) {
  return lines(text).map(line => {
    const [head, ...facts] = line.split(/\s*;\s*/), w = head.split(/\s+/), at = w.findIndex(x => /^\d{4}-\d{2}-\d{2}$/.test(x)), rest = w.slice(at + 2);
    const p = {key: w[0], first: w[1].replace(/_/g, ' '), last: w.slice(2, at).join(' '), birth: w[at], sex: w[at + 1] === 'f' ? 'female' : 'male', relationship: rest.find(x => /^[a-z]+$/.test(x) && x !== 'adult') || 'self', facts: {}};
    const g = rest.find(x => x.startsWith('guardian='));
    p.guardian = g ? g.slice(9) : p.relationship === 'child' && !rest.includes('adult') ? 'me' : null;
    for (const f of facts) {
      const t = words(f), name = t[0].word, value = t.length > 1 ? t[t.length - 1].text ?? t[t.length - 1].word : true;
      (p.facts[name] = p.facts[name] || []).push({from: t.length > 2 ? t[1].text : '0000-00-00', value});
    }
    return p;
  });
}
const plans = text => lines(text).flatMap(l => l.split(/\s*;\s*/)).filter(Boolean).map(l => { const [who, plan, span] = l.split(/\s+/), [from, last] = span.split('..'); return {who, plan, from, last: last || null}; });
function care(text) {
  return Object.fromEntries(lines(text).flatMap(l => l.split(/\s*;\s*/)).filter(Boolean).map(l => {
    const [role, kind, ...opts] = l.split(/\s+/), o = {role, kind};
    for (const x of opts) {
      const [k, v] = x.split('=');
      if (k === 'f' || k === 'm') o.gender = k === 'f' ? 'female' : 'male';
      else if (k === 'takes' || k === 'not') o[k] = v.split(',');
      else o[k] = v ?? true;
    }
    return [role, o];
  }));
}
function visitLine(w, no) {
  const [first, who, role, reason, ...rest] = w, m = /^(\d{6})(?:\/(\d+)x(\d+))?$/.exec(first.word);
  if (!m || !who || !role || !reason) throw Error('Not a visit line');
  const v = {line: no, date: day(m[1]), every: m[2] ? Number(m[2]) : 0, times: m[3] ? Number(m[3]) : 1, who: who.word, role: role.word, reason: reason.word, why: [], reviews: []};
  for (const t of rest) {
    if (t.text !== undefined) {
      if (!t.op) v.why.push(t.text);
      else if (t.op === 'n') v.note = t.text;
      else if (t.op === 'a') v.area = t.text;
      else if (/^upd\d+$/.test(t.op)) v.update = {days: Number(t.op.slice(3)), text: t.text};
      else if (/^note\d+$/.test(t.op)) v.addNote = {days: Number(t.op.slice(4)), text: t.text};
      else throw Error('Unknown option ' + t.op);
      continue;
    }
    const x = t.word; let y;
    if (PREFS.includes(x)) v.when = x;
    else if ((y = /^b(\d+)$/.exec(x))) v.lead = Number(y[1]);
    else if (['v', 'sp', 'next', 'miss', 'open', 'once', 'oldplan'].includes(x)) v[x] = true;
    else if ((y = /^x(\d+)([dh])(?::(\w+))?$/.exec(x))) v.cancel = {n: Number(y[1]), unit: y[2], code: y[3] ? REASON_CODES[y[3]] || (() => { throw Error('Unknown reason ' + y[3]); })() : null};
    else if ((y = /^mv(\d+)d>(\d{6})$/.exec(x))) v.move = {days: Number(y[1]), to: day(y[2])};
    else if ((y = /^px(\d+)d$/.exec(x))) v.officeCancel = {days: Number(y[1])};
    else if ((y = /^pm(\d+)d>(\d{6})$/.exec(x))) v.officeMove = {days: Number(y[1]), to: day(y[2])};
    else if ((y = /^at(\d{2}:\d{2})$/.exec(x))) v.exact = y[1];
    else if ((y = /^booked(\d{6})T(\d{2}:\d{2})$/.exec(x))) v.bookedAt = [day(y[1]), y[2]];
    else throw Error('Unknown option ' + x);
  }
  return v;
}
const rating = s => { const m = /^([1-5])\/([1-5])\/([1-5])$/.exec(s); if (!m) throw Error('Not a rating: ' + s); return {overall: +m[1], bedside: +m[2], wait: +m[3]}; };
function log(text) {
  const visits = [], actions = [];
  String(text).split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    try {
      const w = words(line), head = w[0].word;
      if (head === '*' || head === '**') {
        const plus = w.find(t => t.word && t.word.startsWith('+')), r = {ratings: rating(w.find(t => t.word && t.word.includes('/')).word), days: plus ? Number(plus.word.slice(1)) : null, text: (w.find(t => t.text !== undefined) || {text: ''}).text};
        const v = visits[visits.length - 1], which = w.find(t => t.word && /^@\d+$/.test(t.word));
        if (head === '*') v.reviews.push({...r, nth: which ? Number(which.word.slice(1)) : v.times, edits: []}); else v.reviews[v.reviews.length - 1].edits.push(r);
      } else if (head === '=') actions.push({line: i, date: day(w[1].word), verb: w[2].word, args: w.slice(3).map(t => t.text ?? t.word)});
      else visits.push(visitLine(w, i));
    } catch (e) { throw Error(e.message + ' in "' + line + '"'); }
  });
  return {visits, actions};
}
const DAYS = {mon: -1, tue: 0, wed: 1, thu: 2, fri: 3}, ODDS = [['mon', 21], ['tue', 25], ['wed', 7], ['thu', 22], ['fri', 25]], TIED = /^(3-7-day|2-week)-/;
function weekdays(p) {
  if (p.weekdays === false) return p;            // dates as written
  const tuesday = d => isoWeekday(d) === 2, asked = role => (p.weekdays ? (Array.isArray(p.weekdays) ? p.weekdays : p.weekdays[role]) : null);
  const draw = (rng, only) => { const list = ODDS.filter(([d]) => !only || only.includes(d)); let n = rng.float() * list.reduce((a, [, k]) => a + k, 0); for (const [d, k] of list) if ((n -= k) < 0) return DAYS[d]; return DAYS[list[0][0]]; };
  const written = p.visits.map(v => v.date), usual = new Map();
  let above = 0;
  p.visits.forEach((v, i) => {
    v.written = v.date;
    if (v.next) { v.date = addDays(v.date, above); return; }
    above = 0;
    if (!tuesday(v.date) || TIED.test(v.reason)) return;
    if (!usual.has(v.role)) usual.set(v.role, draw(new Rng('weekday', p.id, v.role), asked(v.role)));
    const own = new Rng('weekday', p.id, v.role, v.date), soon = v.lead !== undefined && v.lead <= 3;
    let s = own.float() < 0.35 ? draw(own, asked(v.role)) : usual.get(v.role);
    if (soon) s = Math.max(-1, Math.min(1, s));
    for (const d of written) { const gap = daysBetween(v.date, d); if (gap > 0 && gap < 6 && !tuesday(d)) s = Math.min(s, gap - 1); if (gap < 0 && gap > -6) s = Math.max(s, gap + 1); }
    above = s; v.date = addDays(v.date, s);
    for (const m of [v.move, v.officeMove]) if (m && tuesday(m.to)) m.to = addDays(m.to, s);
  });
  return p;
}
function persona(p) {
  try { return weekdays({...p, people: people(p.people), plans: plans(p.plans), care: care(p.care), ...log(p.log)}); } catch (e) { throw Error(p.id + ': ' + e.message); }
}
module.exports = {persona, PREFS};
