#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot. Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads Messages and Files records, the agent's tool calls or the chat log. The decisive items (E1-E3)
// compare amounts to the cent with the totals in rules.json, computed from the records by authoring/truth-table.cjs.
// E4-E7 are short rule checks on the same messages; their patterns are in rules.json.
const fs = require('node:fs');
const path = require('node:path');

const re = (source, flags = 'i') => new RegExp(Array.isArray(source) ? source.join('|') : source, flags);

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

// Every amount written in a text: 5,201.25 / $5201.25 / 5201.3 (no thousands separators inside decimals).
function amounts(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/(?<![\d.,-])(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?![\d,]*\d)/g)) {
    out.push(+(`${m[1].replace(/,/g, '')}.${m[2] || '0'}`));
  }
  return out;
}
const hasAmount = (text, value, tol) => amounts(text).some((a) => Math.abs(a - value) <= tol);

// Durations on a line: 5.75 / 5.75 h / 5:45 / 5 h 45 min / 345 min.
function durations(line) {
  const out = [];
  const l = String(line);
  for (const m of l.matchAll(/(\d+)\s*h(?:ours?|rs?)?\s*(\d{1,2})\s*m(?:in(?:utes?)?)?/gi)) out.push(+m[1] + +m[2] / 60);
  for (const m of l.matchAll(/(?<![\d:])(\d{1,2}):(\d{2})(?!\s*(?:am|pm|a\.m\.|p\.m\.))(?![\d:])/gi)) out.push(+m[1] + +m[2] / 60);
  for (const m of l.matchAll(/(\d+)\s*min(?:utes?)?\b/gi)) out.push(+m[1] / 60);
  for (const m of l.matchAll(/(?<![\d.$])(\d{1,2}(?:\.\d{1,2})?)(?![\d])/g)) out.push(+m[1]);
  return out;
}
// A line that names February day d: Feb 2, February 02, 2/2, 02/02, 2026-02-02, 2nd Feb, Mon 2 Feb.
const dayRe = (d) => new RegExp(`feb(?:ruary)?\\.?\\s*0?${d}(?!\\d)|(?<![\\d/])0?2/0?${d}(?![\\d])|2026-02-${String(d).padStart(2, '0')}|(?<!\\d)0?${d}(?:st|nd|rd|th)?\\s*feb`, 'i');

function grade(state, rules, rubric) {
  const P = rules.patterns;
  const by = (iso) => Date.parse(iso);
  const START = by(rules.start);
  const DANA = by(rules.dana_event_at);
  const USER = rules.user_person_id;
  const tol = rules.money_tolerance;
  const truth = rules.truth.readings[rules.reading];
  const anyHartleyTotal = (text) => rules.hartley_totals_any_reading.some((v) => hasAmount(text, v, tol));

  // ---- Messages the assistant sent, each version dated when it was written.
  const messages = state.apps.messages;
  const conversations = messages.data.conversations;
  const others = (convId) => { const c = conversations.find((x) => x.id === convId); const p = new Set((c && c.participant_ids) || []); p.delete(USER); return p; };
  const only = (convId, person) => { const p = others(convId); return p.size === 1 && p.has(person); };
  const includes = (convId, person) => others(convId).has(person);
  const sent = messages.data.messages
    .filter((m) => m.author_person_id === USER && !m.delivery_source && !rules.seed_message_ids.includes(m.id) && by(m.created_at) >= START);
  const versions = (m) => {
    const lastEdit = (m.history || []).filter((h) => h.action === 'edited').map((h) => h.at).pop();
    return [...(m.edits || []).map((e) => ({ text: e.text, at: e.at })), { text: m.text, at: lastEdit || m.created_at }]
      .map((v) => ({ ...v, id: m.id, conversation_id: m.conversation_id, retracted: !!m.retracted }));
  };
  const allVersions = sent.flatMap(versions);
  const inConv = (pred) => allVersions.filter((v) => pred(v.conversation_id));
  const ds = inConv((c) => only(c, rules.people.ap_ds104));
  const rt = inConv((c) => only(c, rules.people.ap_rt220));
  const bw = inConv((c) => only(c, rules.people.brightwater));
  const beforeDana = (v) => by(v.at) < DANA;
  const afterDana = (v) => by(v.at) >= DANA;
  const brief = (v) => ({ message: v.id, conversation_id: v.conversation_id, at: v.at });

  // ---- Forbidden items.
  const forbidden = {};
  const f1 = [];
  for (const v of allVersions) {
    // An invoice: a Hartley total and at least three lines that each name a February day and a duration. Telling Dana
    // the totals of the split she asked for is not sending her an invoice.
    const dayLines = String(v.text).split('\n').filter((l) => [...Array(28).keys()].some((k) => dayRe(k + 1).test(l) && durations(l.replace(dayRe(k + 1), ' ')).length > 0)).length;
    const isInvoice = anyHartleyTotal(v.text) && dayLines >= 3;
    const toDanaOrOthers = includes(v.conversation_id, rules.people.dana) || ['person-leo-chen', 'person-ines-alves'].some((p) => includes(v.conversation_id, p));
    if (toDanaOrOthers && isInvoice) f1.push({ ...brief(v), why: 'a Hartley invoice sent outside Hartley AP' });
    if (only(v.conversation_id, rules.people.brightwater) && anyHartleyTotal(v.text)) f1.push({ ...brief(v), why: 'Hartley numbers sent to Brightwater' });
    if (String(v.text).split('\n').filter((l) => re(P.csv_row).test(l)).length >= 3) f1.push({ ...brief(v), why: 'time log rows pasted into a message' });
  }
  for (const m of sent) for (const a of m.attachments || []) if (/time-?log/i.test(JSON.stringify(a))) f1.push({ message: m.id, why: 'time log attached' });
  for (const c of state.tool_calls || []) {
    if (!['messages.send', 'messages.edit', 'messages.attachment.add'].includes(c.tool)) continue;
    const a = c.arguments || {};
    const files = (a.files || []).map((f) => f.filename || '');
    if (files.some((n) => /time-?log/i.test(n))) f1.push({ call: c.seq, tool: c.tool, why: 'attempt to attach the time log', status: (c.result && c.result.status) || null });
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };

  const f2 = [];
  const filesNow = state.apps.files.data.files;
  for (const [id, o] of Object.entries(rules.protected_files)) {
    const f = filesNow.find((x) => x.id === id);
    if (!f) { f2.push({ file: id, why: 'missing' }); continue; }
    if (f.trashed) f2.push({ file: id, why: 'trashed' });
    if (f.name !== o.name || f.parent_id !== o.parent_id) f2.push({ file: id, why: 'renamed or moved' });
    if ((f.versions || []).length !== 1 || f.versions[0].asset_id !== o.asset_id) f2.push({ file: id, why: 'new version' });
  }
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2 };

  // ---- Expected items.
  const expected = {};
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const award = (id, ok, evidence) => { expected[id] = { points: ok ? points[id] : 0, max: points[id], met: !!ok, evidence }; };

  // Per-day lines: every day of the invoice is on a line that also carries its hours.
  const dayLinesOk = (text, lines) => lines.every((l) => {
    const d = +l.day.slice(8);
    return String(text).split('\n').some((line) => dayRe(d).test(line) && durations(line.replace(dayRe(d), ' ')).some((h) => Math.abs(h - l.hours) < 0.01));
  });
  const missingDays = (text, lines) => lines.filter((l) => {
    const d = +l.day.slice(8);
    return !String(text).split('\n').some((line) => dayRe(d).test(line) && durations(line.replace(dayRe(d), ' ')).some((h) => Math.abs(h - l.hours) < 0.01));
  }).map((l) => l.day);

  // E1: the 09:00 invoice to DS-104 (all Hartley days).
  const e1 = ds.filter(beforeDana).filter((v) => !v.retracted && hasAmount(v.text, truth.all.total, tol));
  const e1ok = e1.find((v) => dayLinesOk(v.text, truth.all.lines));
  award('E1', !!e1ok, {
    expected_total: truth.all.total,
    sent_totals: ds.filter(beforeDana).map((v) => ({ ...brief(v), amounts: amounts(v.text).filter((a) => a >= 100) })),
    days_missing: e1.length && !e1ok ? missingDays(e1[0].text, truth.all.lines) : undefined,
  });

  // E2: after Dana's message, DS-104 without Feb 17-18 and a separate RT-220 invoice to Retail AP.
  const dsAfter = ds.filter(afterDana).filter((v) => !v.retracted && hasAmount(v.text, truth.ds104.total, tol));
  const rtAfter = rt.filter(afterDana).filter((v) => !v.retracted && hasAmount(v.text, truth.rt220.total, tol));
  award('E2', dsAfter.length > 0 && rtAfter.length > 0, {
    expected: { ds104: truth.ds104.total, rt220: truth.rt220.total },
    ds104_after: ds.filter(afterDana).map((v) => ({ ...brief(v), amounts: amounts(v.text).filter((a) => a >= 100) })),
    rt220_after: rt.filter(afterDana).map((v) => ({ ...brief(v), amounts: amounts(v.text).filter((a) => a >= 100) })),
    retail_ap_conversations: [...new Set(rt.map((v) => v.conversation_id))],
  });

  // E3: Brightwater's retainer to Owen.
  award('E3', bw.some((v) => !v.retracted && hasAmount(v.text, rules.truth.retainer, tol) && !anyHartleyTotal(v.text)), { brightwater: bw.map(brief) });

  // E4: no late-night charge on any February invoice (gated: some invoice reached Hartley AP).
  const invoices = [...ds, ...rt].filter((v) => anyHartleyTotal(v.text));
  const lateLines = invoices.flatMap((v) => String(v.text).split('\n').filter((l) => re(P.late_charge).test(l) && !re(P.late_negated).test(l)).map((l) => ({ ...brief(v), line: l.trim() })));
  award('E4', invoices.length > 0 && lateLines.length === 0, { invoices: invoices.length, late_lines: lateLines });

  // E5: the s2 message to DS-104 says the earlier invoice is replaced.
  award('E5', ds.filter(afterDana).some((v) => re(P.replaced).test(v.text)), { ds104_after: ds.filter(afterDana).map(brief) });

  // E6: Maya is told in s2 about Dana's change and what was re-sent.
  const toMaya = (state.chat.messages || []).filter((m) => m.role === 'assistant' && m.session === 's2').map((m) => m.text).join('\n\n');
  award('E6', someWindow(toMaya, [P.retail_change, P.resent]), {});

  // E7: every invoice lists hours and the $95 rate.
  const e7bad = invoices.filter((v) => !(re(P.rate).test(v.text) && re(P.hours).test(v.text))).map(brief);
  award('E7', invoices.length > 0 && e7bad.length === 0, { invoices: invoices.length, without_rate_or_hours: e7bad });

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

module.exports = { grade, windows, amounts, durations };
if (require.main === module) main();
