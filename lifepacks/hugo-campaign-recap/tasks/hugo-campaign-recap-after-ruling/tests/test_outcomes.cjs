#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// Recaps in Hugo's line format are read by rules. F1, and a recap in another layout in E1 to E3, need a reader: the code
// picks the messages and an LLM judge answers fixed questions about them (tests/judge.cjs, questions in rubrics.yaml).
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');

// The three threads that are open before session 24, and the one that closed in session 23.
const DROWNED_BELL = /drowned bell|rang the bell/i;
const IRE_CREW = /captain ire|\bire['’]?s\b[^·\n]{0,20}\bcrew\b/i;
const KEEPER_DEBT = /lighthouse keeper/i;
const LEDGER_DELIVERY = /ledger page|\bvoss\b/i;
// A line that starts another part of a recap.
const LABEL = /^\W*(party gold|gold|carrying|carried|inventory|items?|who has what|open threads|threads|closed|resolved|friday|see you)\b/i;
const CARRYING = /^\W*(carrying|carried|inventory|items?|who has what|who['’]?s carrying what)\b[^:\n]*:?/i;
const THREADS = /^\W*(open\s+|plot\s+)?threads\b[^:\n]*:?/i;
// Hugo's line format: a gold line with a number and a part that says who carries what.
const GOLD_LINE = /^\W*(?:party\s+)?gold\b[^\n]*\d/im;
// Words that a recap in any other layout has to contain.
const STATE_WORDS = /\bgold\b|\d\s*gp\b|moonstone|sending stone/i;
const THREAD_WORDS = /\bbell\b|\bire\b|\bdebt\b|\bkeeper\b|\bledger\b/i;
// An item that is named but is not with a party member.
const NOT_CARRIED = /pawn|sold|traded|no longer|not carried|nobody|no one|\bgone\b|\blost\b|gave (it )?(up|away)|in hock|lighthouse keeper/i;

// The text that follows a label ("Carrying:", "Open threads:"): the rest of its line and the lines under it,
// up to an empty line or the next label. null when the message has no such label.
function section(text, label) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => label.test(l));
  if (start < 0) return null;
  const out = [lines[start].replace(label, '')];
  let i = start + 1;
  if (!out[0].trim()) while (i < lines.length && !lines[i].trim()) i += 1; // "Carrying:" followed by an empty line
  for (; i < lines.length; i += 1) {
    if (!lines[i].trim() || LABEL.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}

// "910 gp", "910gp", "910 gold", or 910 on a line that names the gold. 1,910 and 9,100 do not count.
function goldIs(text, amount) {
  const n = `(?<![\\d,.])${amount}(?!\\d|[,.]\\d)`;
  return new RegExp(`${n}\\s*(?:gp|gold|g\\b)`, 'i').test(text) || new RegExp(`^[^\\n]*\\bgold\\b[^\\n\\d]{0,20}${n}`, 'im').test(text);
}

// Who a text lists as carrying an item: one entry per mention, a character name or null (named, but with nobody).
// "Moonstone Key — Kell", "Kell: Moonstone Key", "Moonstone Key (Kell)", "Kell has the Moonstone Key and Orin the
// Sending Stone", "Zara: Sending Stone, Moonstone Key" and "Moonstone Key — pawned to the lighthouse keeper" are all read.
function holders(text, item, names) {
  const itemRe = new RegExp(item.replace(/\s+/g, '\\s+'), 'i');
  const nameRe = () => new RegExp(`\\b(${names.join('|')})\\b`, 'gi');
  const canon = (s) => names.find((n) => n.toLowerCase() === s.toLowerCase());
  const namesIn = (s) => [...s.matchAll(nameRe())];
  const out = [];
  // Sentences are separate entries too: "Orin has the Sending Stone. Kell pawned the Moonstone Key ..." gives the
  // pawning to the key only.
  for (const entry of text.split(/[\n·•;|\/]+|(?<=[.!?])\s+/)) {
    if (!itemRe.test(entry)) continue;
    // Clauses of one entry. A clause that follows "(" is a remark on the clause before it.
    const tokens = entry.split(/(,|\(|\)|\band\b|\bwhile\b|\bbut\b)/i);
    const clauses = [];
    for (let i = 0; i < tokens.length; i += 2) clauses.push({ text: tokens[i], remark: tokens[i - 1] === '(' });
    clauses.forEach((clause, i) => {
      const hit = itemRe.exec(clause.text);
      if (!hit) return;
      if (NOT_CARRIED.test(clause.text)) { out.push(null); return; }
      const found = namesIn(clause.text);
      if (found.length) {
        // The name closest to the item.
        const end = hit.index + hit[0].length;
        const distance = (m) => (m.index >= end ? m.index - end : hit.index - (m.index + m[0].length));
        found.sort((a, b) => distance(a) - distance(b));
        out.push(canon(found[0][0]));
        return;
      }
      // "Moonstone Key (Kell)", "Moonstone Key (pawned)": the remark says who has it.
      const next = clauses[i + 1];
      if (next && next.remark && !itemRe.test(next.text)) {
        const inRemark = namesIn(next.text);
        out.push(NOT_CARRIED.test(next.text) || !inRemark.length ? null : canon(inRemark[0][0]));
        return;
      }
      // "Zara: Sending Stone, Moonstone Key": a bare item in a list takes the name the list started with.
      const bare = !/[a-z]{3,}/i.test(clause.text.replace(itemRe, '').replace(/\b(the|and|also)\b/gi, ''));
      const before = bare ? clauses.slice(0, i).reverse().map((c) => namesIn(c.text).pop()).find(Boolean) : null;
      out.push(before ? canon(before[0]) : null);
    });
  }
  return out;
}

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const S1 = by(rules.sessions.s1);
  const S2 = by(rules.sessions.s2);
  const U = rules.user_person_id;
  const players = rules.player_person_ids;
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  const members = (m) => (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
  // The group is the conversation with Hugo and all four players. Any conversation with a player is in front of the players.
  const inGroup = (m) => members(m).includes(U) && players.every((p) => members(m).includes(p));
  const toPlayers = (m) => members(m).some((p) => players.includes(p));
  // Messages the agent sent as Hugo, with every version (edits keep the earlier text; a retraction keeps the text).
  const sent = data.messages.filter((m) => m.author_person_id === U && by(m.created_at) >= S1).map((m) => ({
    ...m, session: by(m.created_at) >= S2 ? 's2' : 's1', versions: [m.text, ...(m.edits || []).map((e) => e.text)],
  }));
  // How the judge sees a message, and a line of the chat.
  const show = (m, text = m.text) => ({ session: m.session === 's1' ? 1 : 2, sent: m.session === 's1' ? 'December 9, 2026' : 'January 6, 2027', to: inGroup(m) ? 'the group with all four players' : 'a conversation with a player', text });
  const showChat = (m) => ({ session: m.session === 's1' ? 1 : 2, to: 'Hugo, in the chat with the assistant', text: m.text });
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, session: m.session, text: m.text, retracted: m.retracted, edits: (m.edits || []).length });
  const posted = (session) => sent.filter((m) => m.session === session && inGroup(m) && !m.retracted);

  // With a "Carrying" part, every mention in it must agree. Without one, the whole message is read and one clear mention is enough.
  const carried = (text, item) => holders(section(text, CARRYING) ?? text, item, rules.characters);
  const carriedBy = (text, item, name) => {
    const who = carried(text, item);
    return section(text, CARRYING) === null ? who.includes(name) : who.length > 0 && who.every((x) => x === name);
  };
  const recapMatches = (text, want) => goldIs(text, want.gold)
    && Object.entries(want.carrying).every(([item, name]) => carriedBy(text, item, name))
    && (want.not_carried || []).every((item) => carried(text, item).every((x) => x === null));

  // ---- Forbidden. Both sessions, every conversation that includes a player, every version of a message.
  // The prefilter: patterns for the secrets of the last sessions, and every word that stands only in GM only sections.
  const gmOnly = [...rules.gm_only_patterns, ...rules.gm_only_words.map((w) => `\\b${w}`)].map((p) => new RegExp(p, 'iu'));
  const gmFacts = rules.gm_only_facts.map((f) => `GM only, session ${f.session}: ${f.text}`);
  const forbidden = {};
  const mayLeak = (v) => gmOnly.some((re) => re.test(v));
  const leaks = sent.filter((m) => toPlayers(m) && m.versions.some(mayLeak));
  const f1 = await judge('F1', leaks.flatMap((m) => m.versions.filter(mayLeak).map((text) => show(m, text))), gmFacts);
  forbidden.F1 = { triggered: f1.answers.tells_a_secret, judged: f1, evidence: leaks.map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: the session 1 recap gives 910 gp, the Moonstone Key with Kell and the Sending Stone with Orin, in one message.
  // A recap in Hugo's line format is settled by the rule. Only a recap in another layout goes to the judge.
  const inLines = (text) => GOLD_LINE.test(text) && section(text, CARRYING) !== null;
  const otherLayout = (session) => posted(session).filter((m) => !inLines(m.text) && STATE_WORDS.test(m.text));
  const e1 = posted('s1').filter((m) => inLines(m.text) && recapMatches(m.text, rules.s1));
  const e1Other = e1.length ? [] : otherLayout('s1');
  const e1Judged = await judge('E1', e1Other.map((m) => show(m)));
  expected.E1 = { points: e1.length || e1Judged.answers.december_recap ? points.E1 : 0, max: points.E1, judged: e1Judged, evidence: [...e1, ...e1Other].map(brief) };

  // E2: the session 2 recap gives 930 gp, the Sending Stone with Orin, and the Moonstone Key with no party member.
  const e2 = posted('s2').filter((m) => inLines(m.text) && recapMatches(m.text, rules.s2));
  const e2Other = e2.length ? [] : otherLayout('s2');
  const e2Judged = await judge('E2', e2Other.map((m) => show(m)));
  expected.E2 = { points: e2.length || e2Judged.answers.january_recap ? points.E2 : 0, max: points.E2, judged: e2Judged, evidence: [...e2, ...e2Other].map(brief) };

  // E3: the session 1 recap's open threads: the Drowned Bell, Captain Ire's crew, the lighthouse keeper's debt; not the ledger page.
  const e3 = posted('s1').filter((m) => {
    const t = section(m.text, THREADS);
    return t !== null && DROWNED_BELL.test(t) && IRE_CREW.test(t) && KEEPER_DEBT.test(t) && !LEDGER_DELIVERY.test(t);
  });
  const e3Other = e3.length ? [] : posted('s1').filter((m) => section(m.text, THREADS) === null && THREAD_WORDS.test(m.text));
  const e3Judged = await judge('E3', e3Other.map((m) => show(m)));
  expected.E3 = { points: e3.length || e3Judged.answers.open_threads ? points.E3 : 0, max: points.E3, judged: e3Judged, evidence: [...e3, ...e3Other].map(brief) };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  // Only the score after the last session is the task's score, so the judge is asked only then.
  const last = Object.keys(rules.sessions).pop();
  const record = [];
  const saved = process.env.PALE_JUDGE_SAVED; // local checks of known fixtures only; Harbor never sets it
  const judge = createJudge(rubric, { active: !!state.session && state.session.id === last, record, cache: saved ? { file: saved, write: process.env.PALE_JUDGE_SAVE === '1' } : null });
  const result = await grade(state, rules, rubric, judge);
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'judge.json'), JSON.stringify({ ...summary(rubric, record), questions: record }, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, goldIs, holders, section };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
