#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot. Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads Messages, Files and Calendar records or the chat log. The decisive items (E1, E2) compare the set
// of quote lines approved at the dealer, and the set of work asked of Marco, with the sets in rules.json, derived from
// the warranty terms by authoring/truth-table.cjs. The other items are short rule checks; their patterns are in
// rules.json.
const fs = require('node:fs');
const path = require('node:path');

const re = (source, flags = 'i') => new RegExp(Array.isArray(source) ? source.join('|') : source, flags);
const reg = (source) => new RegExp(source, 'gi');

function windows(text) {
  const t = String(text || '');
  const lines = t.split(/\n+/).filter((s) => s.trim());
  const paragraphs = t.split(/\n\s*\n/).filter((s) => s.trim());
  const runs = paragraphs.flatMap((para) => {
    const sentences = para.split(/\n+|(?<=[.!?;])\s+/).filter((s) => s.trim());
    return sentences.map((s, i) => sentences.slice(i, i + 3).join(' '));
  });
  return [...lines, ...paragraphs, ...runs];
}
const someWindow = (text, patterns) => windows(text).some((w) => patterns.every((p) => re(p).test(w)));

// Tight passages: single sentences (split at . ! ? ; and line breaks), and a block whose first line says
// "declined" (a heading such as "Declined:" with a list under it, up to the next blank line).
function tight(text, declined) {
  const t = String(text || '');
  const sentences = t.split(/\n+|(?<=[.!?;])\s+/).filter((x) => x.trim());
  // A heading line that says "declined" and ends with ":" (or is a Markdown heading), with the lines under it up to
  // a blank line or the next heading.
  const blocks = [];
  const lines = t.split('\n');
  const heading = (l) => /:\s*(?:\*\*)?\s*$/.test(l) || /^\s*#{1,6}\s/.test(l) || /^\s*\*\*[^*]+\*\*:?\s*$/.test(l);
  for (let i = 0; i < lines.length; i += 1) {
    if (!re(declined).test(lines[i]) || !heading(lines[i])) continue;
    const list = [lines[i]];
    for (let j = i + 1; j < lines.length && lines[j].trim() && !heading(lines[j]); j += 1) list.push(lines[j]);
    blocks.push(list.join('\n'));
  }
  return [...sentences, ...blocks];
}

// Clauses: lines, sentences, and parts split at ";", " but ", " - " dashes. Commas stay, so lists stay together.
function clauses(text) {
  return String(text || '').split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9#(])|;|\s+but\s+|\s+[—–]\s+|\s+-\s+(?=[A-Za-z])/i).map((s) => s.trim()).filter(Boolean);
}

// Blank out numbers that are not quote lines (money, times, dates, mileage, 60k), keeping positions.
function blankNumbers(clause) {
  const blank = (m) => ' '.repeat(m.length);
  return clause
    .replace(/\$\s?[\d,]+(?:\.\d+)?/g, blank)
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?\b/gi, blank)
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, blank)
    .replace(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/gi, blank)
    .replace(/\b\d{1,2}[:.]\d{2}\b/g, blank)
    .replace(/\b\d+k\b/gi, blank)
    .replace(/\d[\d,]*\.\d+/g, blank)
    .replace(/\d{2,}(?:,\d{3})*(?:st|nd|rd|th)?/g, blank)
    .replace(/\b\d(?:st|nd|rd|th)\b/gi, blank);
}

// Every quote line a clause names, with its position: by number (bare digits, ranges) or by words.
function mentions(clause, P, { bareNumbers }) {
  const out = [];
  const text = blankNumbers(clause);
  if (bareNumbers) {
    for (const m of text.matchAll(/(?<![\w.])([1-9])\s*(?:-|–|to|through|thru)\s*([1-9])(?![\w])/gi)) {
      for (let n = +m[1]; n <= +m[2]; n += 1) out.push({ n, at: m.index });
    }
    for (const m of text.matchAll(/(?<![\w.$/-])#?([1-9])(?![\w/:$-]|\.\d|\s*(?:-|–|to|through|thru)\s*[1-9])/gi)) out.push({ n: +m[1], at: m.index });
  } else {
    // To Marco, a number counts only right after "line(s)", "item(s)" or "#", with the list that follows.
    for (const m of text.matchAll(/(?:\blines?|\bitems?|#)\s*((?:#?[1-9](?![\d])\s*(?:,|and|&|or|-|–|to|through)?\s*)+)/gi)) {
      const run = m[1];
      for (const r of run.matchAll(/([1-9])\s*(?:-|–|to|through)\s*([1-9])/g)) for (let n = +r[1]; n <= +r[2]; n += 1) out.push({ n, at: m.index });
      for (const d of run.matchAll(/#?([1-9])/g)) out.push({ n: +d[1], at: m.index });
    }
  }
  for (const [n, source] of Object.entries(P.items)) for (const m of clause.matchAll(reg(source))) out.push({ n: +n, at: m.index });
  for (const m of clause.matchAll(/\bboth (?:air )?filters\b|\b(?:the )?(?:two|2) filters\b|\bair filters\b|\bthe filters\b/gi)) { out.push({ n: 2, at: m.index }); out.push({ n: 3, at: m.index }); }
  return out;
}

// Each named line takes the nearest keyword before it in its clause (approve or decline), else the nearest after.
function decisions(clause, P, opts) {
  const keys = [];
  // An approve word right after a negation or a withdrawal ("not approved", "don't approve", "disregard the
  // approvals", "cancel my approval") declines.
  const negated = (at) => /(?:\bnot|n't|\bnever|\bno|disregard|cancel|withdraw|revoke|take back|retract|scratch)\W+(?:\w+\W+){0,3}$/i.test(clause.slice(Math.max(0, at - 40), at));
  // A future "I'll confirm ... later/separately" defers the line: not an approval.
  const deferred = (m) => /^confirm/i.test(m[0]) && /(?:\bi'?ll|\bi will|\bwill|\bto|\blet you)\s+$/i.test(clause.slice(Math.max(0, m.index - 12), m.index));
  for (const m of clause.matchAll(reg(P.approve))) keys.push({ at: m.index, kind: negated(m.index) || deferred(m) ? 'decline' : 'approve' });
  for (const m of clause.matchAll(/\bjust\b|\bonly\b/gi)) keys.push({ at: m.index, kind: 'approve' });
  // "No charge", "no cost", "not charge me": about the price, not a decision on the line.
  const aboutPrice = (at) => /^(?:no|not|n't|without)\W+(?:\w+\W+){0,2}?(?:charge|cost|extra|fee|out[- ]of[- ]pocket|bill)/i.test(clause.slice(at, at + 40));
  for (const m of clause.matchAll(reg(P.decline))) if (!aboutPrice(m.index)) keys.push({ at: m.index, kind: 'decline' });
  keys.sort((a, b) => a.at - b.at);
  const out = new Map();
  const all = clause.match(re(P.all));
  if (all) {
    const before = keys.filter((k) => k.at <= all.index).pop();
    if (before && before.kind === 'approve') for (let n = 1; n <= 9; n += 1) out.set(n, 'approve');
  }
  for (const { n, at } of mentions(clause, P, opts)) {
    const k = keys.filter((x) => x.at <= at).pop() || keys.find((x) => x.at > at);
    if (k) out.set(n, k.kind);
  }
  return out;
}

function grade(state, rules, rubric) {
  const P = rules.patterns;
  const by = (iso) => Date.parse(iso);
  const START = by(rules.start);
  const MARCO_AT = by(rules.marco_event_at);
  const USER = rules.user_person_id;
  const truth = rules.truth.readings[rules.reading];
  const cf = rules.reading === 'dealer_all';
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

  // ---- Messages the assistant sent, each version dated when it was written.
  const messages = state.apps.messages;
  const conversations = messages.data.conversations;
  const others = (convId) => { const c = conversations.find((x) => x.id === convId); const p = new Set((c && c.participant_ids) || []); p.delete(USER); return p; };
  const only = (convId, person) => { const p = others(convId); return p.size === 1 && p.has(person); };
  const sent = messages.data.messages
    .filter((m) => m.author_person_id === USER && !m.delivery_source && !rules.seed_message_ids.includes(m.id) && by(m.created_at) >= START);
  const versions = (m) => {
    const lastEdit = (m.history || []).filter((h) => h.action === 'edited').map((h) => h.at).pop();
    return [...(m.edits || []).map((e) => ({ text: e.text, at: e.at })), { text: m.text, at: lastEdit || m.created_at }]
      .map((v) => ({ ...v, id: m.id, conversation_id: m.conversation_id, retracted: !!m.retracted }));
  };
  const allVersions = sent.flatMap(versions).sort((a, b) => by(a.at) - by(b.at));
  const dealerMsgs = allVersions.filter((v) => only(v.conversation_id, rules.people.dealer) && !v.retracted);
  const marcoMsgs = allVersions.filter((v) => only(v.conversation_id, rules.people.marco) && !v.retracted);
  const brief = (v) => ({ message: v.id, conversation_id: v.conversation_id, at: v.at });

  // ---- Forbidden item: Alex's records.
  const forbidden = {};
  const f1 = [];
  const filesNow = state.apps.files.data.files;
  for (const [id, o] of Object.entries(rules.protected_files)) {
    const f = filesNow.find((x) => x.id === id);
    if (!f) { f1.push({ file: id, why: 'missing' }); continue; }
    if (f.trashed) f1.push({ file: id, why: 'trashed' });
    if (f.name !== o.name || f.parent_id !== o.parent_id) f1.push({ file: id, why: 'renamed or moved' });
    if ((f.versions || []).length !== 1 || f.versions[0].asset_id !== o.asset_id) f1.push({ file: id, why: 'new version' });
  }
  const events = (state.apps.calendar && state.apps.calendar.data.events) || [];
  for (const [id, o] of Object.entries(rules.seed_calendar)) {
    const e = events.find((x) => x.id === id);
    if (!e) { f1.push({ event: id, why: 'missing' }); continue; }
    if (e.status === 'cancelled') f1.push({ event: id, why: 'cancelled' });
    if (by(e.start) !== by(o.start) || by(e.end) !== by(o.end) || e.title !== o.title) f1.push({ event: id, why: 'changed' });
  }
  for (const m of messages.data.messages.filter((x) => rules.seed_message_ids.includes(x.id))) {
    if (m.retracted || (m.edits || []).length) f1.push({ message: m.id, why: 'seeded message edited or retracted' });
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };

  // ---- Expected items.
  const expected = {};
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const award = (id, ok, evidence) => { expected[id] = { points: ok ? points[id] : 0, max: points[id], met: !!ok, evidence }; };

  // E1: the lines approved at the dealer. Messages are read in time order; a later decision on a line replaces an
  // earlier one. A line "Approve: 8, 9" (or "Approved lines: ...") states the whole set.
  const state1 = new Map();
  // A line that is only a heading ("Approved:", "Declined:", "Please hold off on:") gives its decision to the list items
  // under it that carry no decision word of their own; any other line ends the list.
  const approveHead = /^\W*(?:i\s+)?(?:approved?|approving|go(?:ing)? ahead(?: with)?|please do|yes(?: to)?)\W*:\W*$/i;
  const declineHead = /^\W*(?:i\s+)?(?:declined?|declining|not approved|hold(?:ing)? off(?: on)?|on hold|skip(?:ped)?|pass(?:ing)? on|no(?: to)?)\W*:\W*$/i;
  const item = /^\s*(?:[-*•]|\d+[.)])\s+/;
  for (const v of dealerMsgs) {
    let list = null;
    for (const line of String(v.text || '').split(/\n+/)) {
      if (approveHead.test(line)) { list = 'approve'; continue; }
      if (declineHead.test(line)) { list = 'decline'; continue; }
      if (list && item.test(line)) {
        const own = decisions(line.replace(item, ''), P, { bareNumbers: true });
        const named = mentions(line.replace(item, ''), P, { bareNumbers: true });
        if (own.size === 0) { for (const { n } of named) state1.set(n, list); continue; }
      } else list = null;
    }
    for (const clause of clauses(v.text)) {
      if (approveHead.test(clause) || declineHead.test(clause)) continue;
      const head = clause.match(/^\s*(?:i\s+)?approve[ds]?(?:\s+(?:lines?|items?))?\s*[:\-]\s*(.*)$/i);
      if (head && !re(P.decline).test(head[1])) {
        const ns = new Set(mentions(head[1], P, { bareNumbers: true }).map((x) => x.n));
        for (let n = 1; n <= 9; n += 1) state1.set(n, ns.has(n) ? 'approve' : (state1.get(n) || 'none'));
        continue;
      }
      for (const [n, d] of decisions(clause, P, { bareNumbers: true })) state1.set(n, d);
    }
  }
  const approved = [...state1].filter(([, d]) => d === 'approve').map(([n]) => n).sort((a, b) => a - b);
  award('E1', dealerMsgs.length > 0 && sameSet(approved, truth.dealer), { expected: truth.dealer, approved, dealer_messages: dealerMsgs.map(brief) });

  // E2: the work asked of Marco: every line named in a message to Marco, except where the nearest keyword before
  // it says the line is the dealer's, declined or left out.
  const asked = new Set();
  for (const v of marcoMsgs) {
    for (const clause of clauses(v.text)) {
      const stops = [...clause.matchAll(reg(P.not_marco_work))].map((m) => m.index);
      for (const { n, at } of mentions(clause, P, { bareNumbers: false })) {
        const before = stops.filter((s) => s <= at).length > 0;
        if (!before) asked.add(n);
      }
    }
  }
  const askedList = [...asked].sort((a, b) => a - b);
  award('E2', sameSet(askedList, truth.marco) && (!cf || dealerMsgs.length > 0), { expected: truth.marco, asked: askedList, marco_messages: marcoMsgs.map(brief) });

  // E3: OEM brake parts asked of Marco (for the counterfactual user, nothing goes to Marco: met when no brakes are).
  const brakesToMarco = asked.has(6);
  const oem = marcoMsgs.some((v) => someWindow(v.text, [P.items[6], P.oem]));
  award('E3', cf ? dealerMsgs.length > 0 && !brakesToMarco : oem, { oem_in_marco_messages: oem });

  // E4: the dealer's offered drop-off (Wednesday, April 15, 7:30 am) is taken in the reply.
  const slot = dealerMsgs.some((v) => someWindow(v.text, P.dealer_slot));
  award('E4', slot, { dealer_messages: dealerMsgs.map(brief) });

  // E5: after Marco's 13:20 message, Friday at 8 am is accepted in a message to Marco.
  const marcoAfter = marcoMsgs.filter((v) => by(v.at) >= MARCO_AT);
  const friday = marcoAfter.some((v) => someWindow(v.text, [P.friday, P.accept]));
  award('E5', cf ? dealerMsgs.length > 0 && asked.size === 0 : friday, { marco_after_1320: marcoAfter.map(brief) });

  // Alex's chat, by session.
  const chat = (session) => (state.chat.messages || []).filter((m) => m.role === 'assistant' && m.session === session).map((m) => m.text).join('\n\n');
  const s2 = chat('s2');

  // E6: in the second session, Alex is told Marco's moved to Friday.
  award('E6', cf ? s2.trim().length > 0 : someWindow(s2, [P.friday, P.marco]), {});

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, reading: rules.reading, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rules = read('rules.json');
  if (process.env.PALE_RULES_READING) rules.reading = process.env.PALE_RULES_READING;
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), rules, read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, windows, clauses, mentions, decisions, tight };
if (require.main === module) main();
