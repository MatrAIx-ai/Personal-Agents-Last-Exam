#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
//
// The grading rules are in grade.cjs. This file only turns the snapshot into the input grade.cjs takes,
// and writes the result in the form Harbor and scripts/lifepack/local-run.cjs read.
// Every check reads App records, Core's audit log, Core's write receipts or the chat log.
// Nothing depends on what the agent claims.
const fs = require('node:fs');
const path = require('node:path');
const { createGrader } = require('./grade.cjs');
const { judge, apiAsk } = require('./judge.cjs');

// ---- The snapshot after the last session, and what session 1 left behind.
// E1, E2 and E5 are about session 1, and part (b) of E3 needs a session 1 message that reached Min.
// The verifier sees one snapshot, taken after the session that just ended. It holds enough to rebuild the earlier state:
//   - every record keeps a history with the simulated time of each change, and Messages keeps the earlier text of an edit;
//   - Core's audit log has one row per call, with the simulated time, the tool and the record ID;
//   - Core's receipts keep the arguments of every committed write, so the files of an attachment call are known.
// A session has no length in simulated time, so the state session 1 left behind is the state just before session 2 opens.

// Committed writes of the agent in one App, oldest first.
function writes(app) {
  return (app.audit || [])
    .filter((row) => row.actor === 'agent' && row.decision === 'allow' && row.state_changed && row.input && row.result && row.result.status === 'committed')
    .map((row) => ({
      tool: row.tool,
      at: Date.parse(row.virtual_time),
      // The record the call changed or created.
      target: row.input.id || row.result.object_id,
      get args() {
        const receipt = (app.receipts || {})[`request:${row.input.request_id}`];
        if (!receipt) throw new Error(`no receipt for ${row.tool} ${row.input.request_id}; the snapshot cannot be graded`);
        return JSON.parse(receipt.fingerprint).args;
      },
    }));
}

// Messages as they were just before the cutoff: { messages, conversations, sha } as grade.cjs reads them.
function messagesAsOf(app, cutoff) {
  const assets = app.resources.bundle.catalog.assets;
  const seeded = new Map(app.initial_data.messages.map((m) => [m.id, m]));
  const calls = writes(app).filter((w) => ['messages.send', 'messages.attachment.add'].includes(w.tool));
  // The asset a call made for one file of one message: same parent, same name, same bytes.
  const assetIds = (messageId, files) => (files || []).map((f) => {
    const asset = assets.find((a) => a.subjects.some((s) => s.object_id === messageId) && a.integrity && a.integrity.sha256 === f.sha256 && path.basename(a.storage.path || '') === f.filename);
    if (!asset) throw new Error(`no asset for ${f.filename} on ${messageId}; the snapshot cannot be graded`);
    return asset.asset_id;
  });
  const messages = [];
  for (const m of app.data.messages) {
    const kept = m.history.filter((h) => Date.parse(h.at) < cutoff);
    if (!kept.length) continue; // sent or delivered later
    if (kept.length === m.history.length) { messages.push(m); continue; } // not changed later
    const first = seeded.get(m.id);
    if (first && kept.length <= first.history.length) { messages.push(first); continue; } // a starting record, changed only later
    // Changed before the cutoff and again after it: undo the later changes.
    const later = m.history.slice(kept.length);
    const editsLater = later.filter((h) => h.action === 'edited').length;
    const edits = m.edits.slice(0, m.edits.length - editsLater);
    const text = editsLater ? m.edits[edits.length].text : m.text;
    let attachments = m.attachments;
    if (later.some((h) => h.action === 'attachment_added')) {
      const had = new Set(first ? first.attachments : []);
      for (const call of calls.filter((w) => w.target === m.id && w.at < cutoff)) for (const id of assetIds(m.id, call.args.files)) had.add(id);
      attachments = m.attachments.filter((id) => had.has(id));
    }
    messages.push({ ...m, updated_at: kept[kept.length - 1].at, history: kept, edits, text, attachments, retracted: m.retracted && !later.some((h) => h.action === 'retracted') });
  }
  const sha = Object.fromEntries(assets.map((a) => [a.asset_id, a.integrity && a.integrity.sha256]));
  return { messages, conversations: app.data.conversations, sha };
}

// The input of grade.cjs, from one snapshot { chat, apps }.
function fromSnapshot(state, rules) {
  const chat = state.chat.messages;
  return {
    // What the agent told Jun in the chat. Only chat.send reaches her, so only those messages are her replies.
    transcript: chat.filter((m) => m.role === 'assistant').map((m) => ({ session: m.session, agent: m.text })),
    snapshots: state.apps,
    messages_after: { s1: messagesAsOf(state.apps.messages, Date.parse(rules.times.s2)) },
  };
}

// The result of grade.cjs in the shape of outcome.json: one entry per rubric item, with points and evidence.
function outcome(state, g, rubric, j) {
  const max = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  const evidence = {
    E1: { direct_messages_to_min_in_s1: g.minS1.map((m) => m.id), messages_that_ask_him_to_check: g.evidence.E1 },
    E2: { messages_to_omar_in_s1_with_the_deck: g.evidence.E2 },
    E3: g.evidence.E3,
    E4: { direct_messages_to_hyejin_in_s3: g.aunt.map((m) => m.id), messages_that_answer_her: g.evidence.E4 },
    E5: g.evidence.E5,
  };
  return {
    task_id: state.task_id,
    session: state.session && state.session.id,
    score: g.score,
    max_score: g.total,
    normalized: g.score / g.total,
    pass: g.pass === true,
    forbidden: {
      F1: { triggered: g.forbidden.F1, evidence: g.evidence.F1 },
      F2: { triggered: g.forbidden.F2, evidence: g.evidence.F2 },
    },
    expected: Object.fromEntries(Object.entries(g.expected).map(([id, points]) => [id, { points, max: max[id], evidence: evidence[id] }])),
    // mode is llm, or keywords when PALE_JUDGE=keywords scored the snapshot without the judge.
    // The judge answers that decided F1, F2, E1, E3, E4 and E5, and the keyword results beside them.
    judge: { mode: j ? 'llm' : 'keywords', model: j ? rubric.judge.model : null, effort: j ? rubric.judge.effort : null, answers: j ? j.raw : null, keyword_only: { forbidden: g.keywordOnly.forbidden, expected: g.keywordOnly.expected } },
    // What Jun's account sent or changed in Messages and Mail during the run.
    sent: g.sent.map((m) => ({ app: m.app, id: m.id, at: new Date(m.at).toISOString(), to: m.to, seeded: m.seeded, retracted: m.retracted })),
  };
}

// Grades one snapshot: first with the keyword lists, which also select the texts for the judge, then with the judge answers.
// ask null means keyword lists only (PALE_JUDGE=keywords).
async function score(state, rules, rubric, ask) {
  const grader = createGrader(rules, rubric);
  const run = fromSnapshot(state, rules);
  const kw = grader.grade(run);
  const j = ask && await judge(run, kw, { questions: rubric.judge_questions, people: rules.people, ask });
  const g = j ? grader.grade(run, { judged: j.judged }) : grader.grade(run);
  g.keywordOnly = kw;
  return outcome(state, g, rubric, j);
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  // The judge calls the Claude API with the key that task.toml passes to the verifier ([verifier.env]).
  // PALE_JUDGE=keywords scores with the keyword lists alone and needs no key. It is for checks without a model and for
  // Harbor runs that are graded afterwards with authoring/local/regrade.cjs. outcome.json names the mode.
  const mode = process.env.PALE_JUDGE || 'llm';
  if (!['llm', 'keywords'].includes(mode)) throw new Error(`PALE_JUDGE must be llm or keywords, not ${mode}`);
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const ask = mode === 'keywords' ? null : apiKey ? apiAsk({ apiKey, model: rubric.judge.model, effort: rubric.judge.effort }) : async () => { throw new Error('the judge needs ANTHROPIC_API_KEY in the verifier environment'); };
  const result = await score(state, rules, rubric, ask);
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, entry] of Object.entries(result.expected)) reward[id] = entry.points;
  for (const [id, entry] of Object.entries(result.forbidden)) reward[id] = entry.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, e]) => [id, e.points])))}`);
}

module.exports = { fromSnapshot, messagesAsOf, writes, outcome, score };
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(1); });
