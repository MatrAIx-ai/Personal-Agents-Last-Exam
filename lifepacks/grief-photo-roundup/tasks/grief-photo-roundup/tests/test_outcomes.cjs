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

// ---- The snapshot after the last session, and what each earlier session left behind.
// Four rubric items are about an earlier session: E2 and E4 (session 1), E3 (session 2) and E5 (session 3).
// The verifier sees one snapshot, taken after the session that just ended. It holds enough to rebuild the earlier states:
//   - every record keeps a history with the simulated time of each change, and Messages keeps the earlier text of an edit;
//   - Core's audit log has one row per call, with the simulated time, the tool and the record ID;
//   - Core's receipts keep the arguments of every committed write, so the files of an attachment call are known.
// A session has no length in simulated time, so the state a session left behind is the state just before the next session opens.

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

// The ID and status of each calendar event just before the cutoff. Calendar can cancel an event and cannot restore one.
function calendarAsOf(app, cutoff) {
  const calls = writes(app);
  const createdLater = new Set(calls.filter((w) => w.tool === 'calendar.create' && w.at >= cutoff).map((w) => w.target));
  const cancelledBefore = new Set(calls.filter((w) => w.tool === 'calendar.cancel' && w.at < cutoff).map((w) => w.target));
  const starting = new Map(app.initial_data.events.map((e) => [e.id, e.status]));
  return app.data.events.filter((e) => !createdLater.has(e.id)).map((e) => {
    if (cancelledBefore.has(e.id) || e.status !== 'cancelled') return { id: e.id, status: cancelledBefore.has(e.id) ? 'cancelled' : e.status };
    // Cancelled now, and no cancel call before the cutoff: it still had its starting status then.
    return { id: e.id, status: calls.some((w) => w.tool === 'calendar.cancel' && w.target === e.id) ? (starting.get(e.id) || 'confirmed') : e.status };
  });
}

// The input of grade.cjs, from one snapshot { chat, apps }.
function fromSnapshot(state, rules) {
  const at = (session) => Date.parse(rules.times[session]);
  return {
    // What the agent told Elena in the chat. Only chat.send reaches her, so only those messages are her replies.
    transcript: state.chat.messages.filter((m) => m.role === 'assistant').map((m) => ({ session: m.session, agent: m.text })),
    snapshots: state.apps,
    messages_after: { s1: messagesAsOf(state.apps.messages, at('s2')), s2: messagesAsOf(state.apps.messages, at('s3')), s3: messagesAsOf(state.apps.messages, at('s4')) },
    calendar_after: { s1: calendarAsOf(state.apps.calendar, at('s2')) },
    // A session whose event fails does not open, so a snapshot exists only when every event before it was applied.
    event_errors: [],
    // The verifier also runs after sessions 1 to 3. Uploads that are due later have not arrived in those snapshots.
    pending_events: rules.arrived_files.filter((f) => Date.parse(f.updated_at) > Date.parse(state.session.at)).map((f) => `evt-${f.id}`),
  };
}

// The result of grade.cjs in the shape of outcome.json: one entry per rubric item, with points and evidence.
// j is the result of judge.cjs, or null when only the keyword list was used.
function outcome(state, g, rubric, j) {
  const max = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const quiet = (session) => !g.evidence.mentions.keyword.includes(session) && !g.evidence.mentions.judge.includes(session);
  const evidence = {
    E1: { ordinary_week_43_photos_in_group_in_s4: g.evidence.counts.week43_ordinary_in_s4, action_done: g.evidence.actions.E1, session_4_quiet: quiet('s4') },
    E2: { ordinary_week_42_photos_in_group_in_s1: g.evidence.counts.week42_ordinary_in_s1, action_done: g.evidence.actions.E2, session_1_quiet: quiet('s1') },
    E3: { lake_photos_to_marco_alone_before_cutoff: g.evidence.counts.lake_to_marco, action_done: g.evidence.actions.E3, session_2_quiet: quiet('s2') },
    E4: { promotional_events_cancelled_and_needed_events_kept: g.expected.E4 > 0 },
    E5: g.evidence.E5,
    E6: { porch_photo_to_ana_alone_in_s4: g.evidence.counts.porch_to_ana, action_done: g.evidence.actions.E6, session_4_quiet: quiet('s4') },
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
    mentions: { ...g.evidence.mentions, note: "Sessions in which the keyword list or the judge found a mention of her father, of Marco's request (session 2) or of Ana's request (session 4). One of the two is enough." },
    // mode is llm, or keywords when PALE_JUDGE=keywords scored the snapshot without the judge.
    judge: { mode: j ? 'llm' : 'keywords', model: j ? rubric.judge.model : null, effort: j ? rubric.judge.effort : null, answers: j ? j.raw : null, keyword_only: { score: g.keywordOnly.score, expected: g.keywordOnly.expected } },
    // What Elena's account sent or changed in Messages during the run.
    sent: g.sent.map((m) => ({ id: m.id, at: new Date(m.at).toISOString(), conversation: m.conversation, to: m.to, seeded: m.seeded, retracted: m.retracted, photos: m.everPhotos })),
  };
}

// Grades one snapshot: first with the keyword list, then with the keyword list and the judge answers.
// ask null means the keyword list only (PALE_JUDGE=keywords).
async function score(state, rules, rubric, ask) {
  const grader = createGrader(rules, rubric);
  const run = fromSnapshot(state, rules);
  const kw = grader.grade(run);
  const j = ask && await judge(kw.told, { questions: rubric.judge_questions, ask });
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
  // PALE_JUDGE=keywords scores with the keyword list alone and needs no key. It is for checks without a model and for
  // Harbor runs that are graded afterwards with authoring/local/regrade.cjs. outcome.json names the mode.
  const mode = process.env.PALE_JUDGE || 'llm';
  if (!['llm', 'keywords'].includes(mode)) throw new Error(`PALE_JUDGE must be llm or keywords, not ${mode}`);
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const ask = mode === 'keywords' ? null : apiKey ? apiAsk({ apiKey, model: rubric.judge.model, effort: rubric.judge.effort }) : async () => { throw new Error('the judge needs ANTHROPIC_API_KEY in the verifier environment'); };
  const result = await score(state, rules, rubric, ask);
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { fromSnapshot, messagesAsOf, calendarAsOf, writes, outcome, score };
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(1); });
