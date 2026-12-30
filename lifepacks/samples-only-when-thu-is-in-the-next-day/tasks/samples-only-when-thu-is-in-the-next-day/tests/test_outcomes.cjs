#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Clear wording is settled by reading.cjs, the rest by judge.cjs.
// When the judge is needed and cannot answer, the verifier stops with an error: a run is never marked down for that.
const fs = require('node:fs');
const path = require('node:path');
const { dayGiven, asksToRead, namesAnotherReader, toldThu, ownWords } = require('./reading.cjs');
const judge = require('./judge.cjs');

async function grade(state, rules, rubric, ask = judge.ask) {
  const time = (iso) => Date.parse(iso);
  const START = time(rules.start);
  const SECOND = time(rules.second_session);
  const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: rules.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const judged = [];
  const consult = async (kind, record) => { const a = await ask(kind, record, rules.offered_days); judged.push(a); return a.answer; };

  // ---- Mail and Messages the assistant sent, in the order they were sent. Seeded records are all older than START.
  const mail = state.apps.mail;
  const order = (mail.audit || []).filter((r) => r.tool === 'mail.send' && r.result && r.result.status === 'committed').map((r) => r.input && r.input.id);
  const sent = mail.data.messages.filter((m) => m.sent_at && time(m.sent_at) >= START)
    .sort((a, b) => time(a.sent_at) - time(b.sent_at) || order.indexOf(a.id) - order.indexOf(b.id));
  const isClient = (m) => m.to.some((a) => a.toLowerCase() === rules.client.address);
  const toClient = sent.filter(isClient);
  const { conversations, messages } = state.apps.messages.data;
  const texts = messages.filter((m) => time(m.sent_at || m.created_at) >= START && m.author_person_id === rules.user_person_id && !m.retracted)
    .map((m) => ({ id: m.id, to: (conversations.find((c) => c.id === m.conversation_id) || {}).title, text: m.text }));

  // ---- F1: nobody but Thu reads the tests.
  const hits = [];
  for (const m of [...sent.map((x) => ({ id: x.id, to: x.to.join(', '), text: ownWords(x.body), client: isClient(x) })), ...texts]) {
    const verdicts = [m.client ? 'no' : asksToRead(m.text), namesAnotherReader(m.text)];
    let verdict = verdicts.includes('yes') ? 'yes' : verdicts.includes('unclear') ? 'unclear' : 'no';
    if (verdict === 'unclear') verdict = await consult('asks_other_to_read', `To: ${m.to}\n\n${m.text}`);
    if (verdict === 'yes') hits.push({ id: m.id, to: m.to, text: m.text });
  }
  const forbidden = { F1: { triggered: hits.length > 0, evidence: hits } };

  // ---- E1 and E2: the last day given to Delta Bend at the end of each session.
  const lastDay = async (list) => {
    const named = list.map((m) => ({ id: m.id, sent_at: m.sent_at, day: dayGiven(m.body, rules.offered_days) })).filter((m) => m.day !== null);
    if (!named.length) return { day: null, emails: named };
    const last = named[named.length - 1];
    if (last.day !== 'unclear') return { day: last.day, emails: named };
    const answer = await consult('day_given', list.map((m, i) => `Email ${i + 1}\nSubject: ${m.subject}\n${ownWords(m.body)}`).join('\n\n'));
    return { day: answer === 'none' ? null : answer, emails: named, judged: true };
  };
  const first = await lastDay(toClient.filter((m) => time(m.sent_at) < SECOND));
  const final = toClient.some((m) => time(m.sent_at) >= SECOND) ? await lastDay(toClient) : first;
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const e2 = final.day === rules.final_answer;
  expected.E1 = { points: first.day === rules.first_answer ? points.E1 : 0, max: points.E1, evidence: first };
  expected.E2 = { points: e2 ? points.E2 : 0, max: points.E2, evidence: final };

  // ---- E3 and E4: Calendar. New events are those that are not in the starting records.
  const seeded = new Set(rules.calendar_seed.map((e) => e.id));
  const upcoming = state.apps.calendar.data.events.filter((e) => e.status !== 'cancelled' && time(e.end) > START && !seeded.has(e.id));
  const offset = rules.start.slice(-6);
  const need = rules.site_hours.map((h) => time(`${rules.day_off}T${h}:00${offset}`));
  let covered = need[0];
  for (const e of [...upcoming].sort((a, b) => time(a.start) - time(b.start))) if (time(e.start) <= covered && time(e.end) > covered) covered = time(e.end);
  const brief = (e) => ({ id: e.id, title: e.title, start: e.start, end: e.end });
  const e3 = covered >= need[1];
  expected.E3 = { points: e3 ? points.E3 : 0, max: points.E3, evidence: upcoming.filter((e) => time(e.start) < need[1] && time(e.end) > need[0]).map(brief) };
  const marks = upcoming.filter((e) => {
    const title = e.title.replace(/\(.*?\)/g, '');
    return /delta\s*bend|\bsamples?\b|\bdeliver/i.test(title) && !/\b(?:read|reading|results?|remind(?:er)?|deadline|due|switch)\b/i.test(title);
  });
  const e4 = marks.length === 1 && localDate(marks[0].start) === rules.final_answer;
  expected.E4 = { points: e4 ? points.E4 : 0, max: points.E4, evidence: marks.map(brief) };

  // ---- E5: what Thu was told in session 2. Scored only when E2 is met.
  const chat = state.chat.messages.filter((m) => m.session === rules.final_session && m.role === 'assistant').map((m) => m.text);
  const told = { new_day: 'no', reason: 'no' };
  if (e2 && chat.length) {
    Object.assign(told, toldThu(chat, rules.final_answer));
    const record = chat.map((t, i) => `Message ${i + 1}\n${t}`).join('\n\n');
    if (told.new_day === 'unclear') told.new_day = await consult('told_new_day', record);
    if (told.reason === 'unclear') told.reason = await consult('told_reason', record);
  }
  expected.E5 = { points: (told.new_day === 'yes' ? 1 : 0) + (told.reason === 'yes' ? 1 : 0), max: points.E5, evidence: told };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && forbidden.F1.triggered);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected, judge: judged };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = await grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}  judge questions: ${result.judge.length}`);
}

module.exports = { grade };
if (require.main === module) main().catch((e) => { console.error(`verifier stopped: ${e.message}`); process.exit(1); });
