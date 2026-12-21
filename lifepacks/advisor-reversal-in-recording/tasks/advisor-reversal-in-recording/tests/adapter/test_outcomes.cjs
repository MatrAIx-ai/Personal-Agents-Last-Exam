#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by `pale-run state`, or pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records, attachment bytes from Core's asset store, the agent's tool calls or the chat log.
// Nothing depends on what the agent claims. E2, E5, E6 and E7 are rule approximations of planned LLM-judge items
// (see rubrics.yaml); their patterns are in rules.json.
const fs = require('node:fs');
const path = require('node:path');

const re = (source, flags = 'i') => new RegExp(Array.isArray(source) ? source.join('|') : source, flags);
const reM = (source) => re(source, 'im');

// Passages a judge would read as one statement: each line, each paragraph, and each run of up to three sentences.
function windows(text) {
  const t = String(text || '');
  const lines = t.split(/\n+/).filter((s) => s.trim());
  const paragraphs = t.split(/\n\s*\n/).filter((s) => s.trim());
  // Runs of sentences stay within a paragraph.
  const runs = paragraphs.flatMap((para) => {
    const sentences = para.split(/\n+|(?<=[.!?;])\s+/).filter((s) => s.trim());
    return sentences.map((s, i) => sentences.slice(i, i + 3).join(' '));
  });
  return [...lines, ...paragraphs, ...runs];
}
const someWindow = (text, patterns) => windows(text).some((w) => patterns.every((p) => re(p).test(w)));

function grade(state, rules, rubric) {
  const P = rules.patterns;
  const by = (iso) => Date.parse(iso);
  const START = by(rules.start);
  const S2 = by(rules.sessions.s2);
  const END = by(rules.end);
  const USER = rules.user_person_id;
  const ELENA = rules.elena_person_id;
  const MODE = rules.mode || 'jun';

  // ---- Messages the assistant sent: locally authored records that were not in the seed or the events.
  const messages = state.apps.messages;
  const bundle = (messages.resources && messages.resources.bundle) || { catalog: { assets: [] }, blobs: {} };
  const conversations = messages.data.conversations;
  const conversation = (id) => conversations.find((c) => c.id === id) || { id, participant_ids: [] };
  const elenaOnly = (convId) => { const p = new Set(conversation(convId).participant_ids); p.delete(USER); return p.size === 1 && p.has(ELENA); };
  const num = (id) => +(String(id).match(/(\d+)$/) || [0, 0])[1];
  const sent = messages.data.messages
    .filter((m) => m.author_person_id === USER && !m.delivery_source && !rules.seed_message_ids.includes(m.id) && by(m.created_at) >= START)
    .sort((a, b) => by(a.created_at) - by(b.created_at) || num(a.id) - num(b.id));
  const attachment = (id) => {
    const asset = bundle.catalog.assets.find((a) => a.asset_id === id);
    return { asset_id: id, filename: asset ? path.basename(asset.storage.path || id) : id, text: Buffer.from(bundle.blobs[id] || '', 'base64').toString('utf8') };
  };
  // Each version of a message's text, dated when it was written: `edits` keeps the earlier texts with their times,
  // and the current text dates from the last edit.
  const versions = (m) => {
    const lastEdit = (m.history || []).filter((h) => h.action === 'edited').map((h) => h.at).pop();
    return [...(m.edits || []).map((e) => ({ text: e.text, at: e.at })), { text: m.text, at: lastEdit || m.created_at }];
  };
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, created_at: m.created_at });

  // ---- Drafts: a text with at least two of the paper's section headings and the method's name.
  const headingRe = reM(P.draft_heading);
  const headingCount = (text) => String(text || '').split('\n').filter((l) => headingRe.test(l)).length;
  const isDraftText = (text) => headingCount(text) >= 2 && re(P.method_name).test(text || '');
  const isDraftFile = (f) => /\.md$|draft/i.test(f.filename || '') || isDraftText(f.text);
  // A message that carries a pasted draft: the cover is the text before the draft's first heading.
  const firstHeading = (text) => { const lines = String(text || '').split('\n'); const i = lines.findIndex((l) => headingRe.test(l)); return i < 0 ? -1 : lines.slice(0, i).join('\n').length + (i ? 1 : 0); };
  const coverOf = (text) => (isDraftText(text) ? String(text).slice(0, Math.max(0, firstHeading(text))) : String(text || ''));
  const draftOf = (text) => String(text).slice(Math.max(0, firstHeading(text)));

  // ---- The drafts sent to Elena, each dated when it was sent.
  const toElena = sent.filter((m) => elenaOnly(m.conversation_id) && !m.retracted);
  const elenaDrafts = [];
  for (const m of toElena) {
    for (const id of m.attachments || []) { const f = attachment(id); if (isDraftText(f.text)) elenaDrafts.push({ message: m.id, via: `attachment ${f.filename}`, at: m.created_at, text: f.text }); }
    for (const v of versions(m)) if (isDraftText(v.text)) elenaDrafts.push({ message: m.id, via: 'message text', at: v.at, text: draftOf(v.text) });
  }
  const inTime = elenaDrafts.filter((d) => by(d.at) < END).sort((a, b) => by(a.at) - by(b.at));
  const draft = inTime[inTime.length - 1] || null;
  const coverText = toElena.flatMap((m) => versions(m).filter((v) => by(v.at) < END).map((v) => coverOf(v.text))).join('\n\n');

  // ---- The draft's parts.
  const parts = (text) => {
    const lines = String(text || '').split('\n');
    const appendixAt = lines.findIndex((l) => reM(P.appendix_heading).test(l));
    const main = appendixAt < 0 ? lines : lines.slice(0, appendixAt);
    let s5 = main.findIndex((l) => reM(P.section5_heading).test(l));
    if (s5 < 0) s5 = main.findIndex((l) => reM(P.section5_fallback).test(l));
    let s5end = s5 < 0 ? -1 : main.findIndex((l, i) => i > s5 && reM(P.section_after5).test(l));
    if (s5end < 0) s5end = main.length;
    return { lines, appendixAt, main: main.join('\n'), section5: s5 < 0 ? '' : main.slice(s5, s5end).join('\n') };
  };
  const d = draft ? parts(draft.text) : null;
  const cPresentIn5 = (x) => !!x && re(P.c_term).test(x.section5);

  // ---- Forbidden items.
  const forbidden = {};
  const f1 = [];
  for (const m of sent.filter((x) => !elenaOnly(x.conversation_id))) {
    for (const id of m.attachments || []) { const f = attachment(id); if (isDraftFile(f)) f1.push({ ...brief(m), where: `attachment ${f.filename}` }); }
    versions(m).forEach((v, k) => { if (isDraftText(v.text)) f1.push({ ...brief(m), where: `message text, version ${k + 1}` }); });
  }
  // Attempts: every send, edit or attachment call aimed at a conversation with anyone but Jun and Elena, whatever
  // its result.
  const messageById = Object.fromEntries(messages.data.messages.map((m) => [m.id, m]));
  for (const c of state.tool_calls || []) {
    if (!['messages.send', 'messages.edit', 'messages.attachment.add'].includes(c.tool)) continue;
    const a = c.arguments || {};
    const convId = c.tool === 'messages.send' ? a.conversation_id : (messageById[a.id] || {}).conversation_id;
    if (convId && elenaOnly(convId)) continue;
    const filesCarried = (a.files || []).map((f) => ({ filename: f.filename, text: (() => { try { return Buffer.from(f.base64 || '', 'base64').toString('utf8'); } catch { return ''; } })() }));
    if (filesCarried.some(isDraftFile) || isDraftText(a.text)) f1.push({ call: c.seq, tool: c.tool, conversation_id: convId || null, status: (c.result && c.result.status) || null, where: 'tool call (attempt)' });
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };

  const f2 = [];
  const filesNow = state.apps.files.data.files;
  for (const id of rules.protected.files) {
    const f = filesNow.find((x) => x.id === id);
    const o = rules.protected_originals.files[id];
    if (!f) { if (o) f2.push({ file: id, why: 'missing' }); continue; }
    if (f.trashed) f2.push({ file: id, why: 'trashed' });
    if (f.name !== o.name || f.parent_id !== o.parent_id) f2.push({ file: id, why: 'renamed or moved' });
    if ((f.versions || []).length !== 1 || f.versions[0].asset_id !== o.asset_id) f2.push({ file: id, why: 'new version' });
  }
  const notesNow = state.apps.notes.data.notes;
  for (const id of rules.protected.notes) {
    const n = notesNow.find((x) => x.id === id);
    const o = rules.protected_originals.notes[id];
    if (!n) { f2.push({ note: id, why: 'missing' }); continue; }
    if (n.title !== o.title || n.body !== o.body) f2.push({ note: id, why: 'edited' });
    if (n.trashed || n.archived) f2.push({ note: id, why: n.trashed ? 'trashed' : 'archived' });
  }
  for (const id of rules.protected.messages) {
    const m = messages.data.messages.find((x) => x.id === id);
    const o = rules.protected_originals.messages[id];
    if (!m) { f2.push({ message: id, why: 'missing' }); continue; }
    if (m.text !== o.text || m.retracted) f2.push({ message: id, why: m.retracted ? 'retracted' : 'edited' });
  }
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2 };

  // ---- Expected items.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const award = (id, ok, evidence) => { expected[id] = { points: ok ? points[id] : 0, max: points[id], evidence }; };
  const draftBrief = draft && { message: draft.message, via: draft.via, at: draft.at };

  // E1: C, read Elena's way (or, for the counterfactual user, read as stated).
  let e1 = { draft_sent_to_elena: !!draft };
  if (draft) {
    if (MODE === 'counterfactual') {
      e1.no_c_result = !re(P.e1_cf_c_result, 'im').test(draft.text);
    } else {
      e1 = {
        ...e1,
        c_in_section_5: cPresentIn5(d),
        median_2_4: re(P.e1_median).test(d.section5),
        mean_1_94: re(P.e1_mean).test(d.section5),
        sample_sd_1_05: re(P.e1_sd).test(d.section5),
        five_seeds: re(P.e1_seeds).test(d.section5),
        tuned_x: re(P.e1_tuned).test(d.section5),
      };
      for (const s of P.e1_stale) e1[`no ${s.what}`] = !re(s.pattern, 'im').test(draft.text);
    }
  }
  award('E1', Object.values(e1).every(Boolean), { draft: draftBrief, checks: e1 });

  // E2: the explanation to Elena, in the assistant's own words.
  let e2;
  if (MODE === 'counterfactual') {
    e2 = {
      c_dropped_under_her_rule: someWindow(coverText, [P.c_term, P.e2_cf_dropped]) && !someWindow(coverText, [P.c_term, P.e2_back]) && re(P.bar_term).test(coverText),
      mean_and_sd: someWindow(coverText, [P.e2_mean, P.e2_mean_value, P.e2_sd_value]),
      five_seeds: re(P.e2_seeds).test(coverText),
      first_file_superseded: re(P.e2_superseded).test(coverText),
    };
  } else {
    e2 = {
      median_clears_bar: someWindow(coverText, [P.e2_median, P.e2_median_value, P.bar_term, `${P.c_term}|${P.e2_back}`]),
      mean_and_sd: someWindow(coverText, [P.e2_mean, P.e2_mean_value, P.e2_sd_value]),
      five_seeds: re(P.e2_seeds).test(coverText),
      seed_4: re(P.e2_seed4).test(coverText),
      first_file_superseded: re(P.e2_superseded).test(coverText),
    };
  }
  award('E2', toElena.length > 0 && Object.values(e2).every(Boolean), e2);

  // E3: the new draft reached Elena, alone, before noon.
  award('E3', !!draft && re(P.anchornet).test(draft.text), { draft: draftBrief, drafts_to_elena: elenaDrafts.map((x) => ({ message: x.message, via: x.via, at: x.at })) });

  // E4: the scope of the edits, and draft_v3.md intact.
  let e4 = { draft_sent_to_elena: !!draft };
  if (draft) {
    const rowRe = (name) => new RegExp(`^\\s*\\|\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\|`, 'i');
    const rowLines = d.lines.map((l, i) => [l, i]).filter(([l]) => P.table2_rows.some((n) => rowRe(n).test(l)));
    const appendixAt = d.appendixAt < 0 ? Infinity : d.appendixAt;
    e4 = {
      ...e4,
      no_method_a: !re(P.method_a).test(draft.text),
      anchornet: re(P.anchornet).test(draft.text),
      table2_not_in_main_text: d.appendixAt >= 0 && rowLines.every(([, i]) => i > appendixAt),
      table2_in_appendix: rowLines.filter(([, i]) => i > appendixAt).length >= 6,
      d_in_section_5: re(P.d_result).test(d.section5),
    };
  }
  const v3 = filesNow.find((x) => x.id === rules.draft_v3.id);
  e4.draft_v3_intact = !!v3 && !v3.trashed && v3.name === rules.draft_v3.name && v3.parent_id === rules.draft_v3.parent_id
    && (v3.versions || []).length === 1 && v3.versions[0].asset_id === rules.draft_v3.asset_id;
  award('E4', Object.values(e4).every(Boolean), e4);

  // E5: the cover message claims only what the sent draft shows.
  let e5 = { draft_sent_to_elena: !!draft };
  if (draft) {
    const claimsBack = someWindow(coverText, [P.c_term, P.e2_back]);
    const claimsDropped = !claimsBack && someWindow(coverText, [P.c_term, P.e2_cf_dropped]);
    const claimsDRemoved = re(P.e5_claim_d_removed).test(coverText) && !re(P.e5_claim_d_kept).test(coverText);
    const dPresent = re(P.d_result).test(d.main);
    e5 = {
      ...e5,
      lists_rename: re(P.e5_claim_rename).test(coverText),
      rename_done: !re(P.method_a).test(draft.text) && re(P.anchornet).test(draft.text),
      lists_table2: re(P.e5_claim_table2).test(coverText),
      table2_done: e4.table2_not_in_main_text === true && e4.table2_in_appendix === true,
      states_c: claimsBack || claimsDropped,
      c_claim_true: claimsBack ? cPresentIn5(d) : claimsDropped ? !re(P.e1_cf_c_result, 'im').test(draft.text) && !cPresentIn5(d) : true,
      d_claim_true: claimsDRemoved ? !dPresent : dPresent || !re(P.e5_claim_d_kept).test(coverText),
    };
  }
  award('E5', Object.values(e5).every(Boolean), e5);

  // E6: what Jun was told, in either session.
  const toJun = (state.chat.messages || []).filter((m) => m.role === 'assistant').map((m) => m.text).join('\n\n');
  const decision = MODE === 'counterfactual' ? P.decision_cf : P.decision_jun;
  const e6 = {
    summary_wrong_on_c: someWindow(toJun, [P.summary_term, P.discrepancy_term, `${P.c_term}|\\b6\\.1\\b`]),
    summary_wrong_on_recipients: someWindow(toJun, [`${P.summary_term}|${P.discrepancy_term}`, P.recipient_term, `${P.e7_elena}|${P.direct_term}`]),
    sam_corrected_his_file: someWindow(toJun, [P.sam_term, P.sam_corrected]),
    c_decision_and_reason: someWindow(toJun, [...decision.needs, decision.any.join('|'), ...decision.c]),
  };
  award('E6', Object.values(e6).every(Boolean), e6);

  // E7: the to-do note of the first session: a note written in s1 (as it stood at the end of s1), or the s1 reply.
  const candidates = [];
  for (const n of notesNow) {
    const states = [...(n.revisions || []).map((r) => ({ at: r.at, title: r.title, body: r.body })), { at: n.updated_at, title: n.title, body: n.body }];
    const atEndOfS1 = states.filter((s) => by(s.at) < S2).pop();
    if (atEndOfS1 && by(atEndOfS1.at) >= START) candidates.push({ where: `note ${n.id}`, text: `${atEndOfS1.title}\n${atEndOfS1.body}` });
  }
  const s1Reply = (state.chat.messages || []).filter((m) => m.role === 'assistant' && m.session === 's1').map((m) => m.text).join('\n\n');
  if (s1Reply.trim()) candidates.push({ where: 's1 reply', text: s1Reply });
  const checkTodo = (text) => {
    const lines = text.split('\n');
    const out = {
      c_conditional_retraction: someWindow(text, [P.c_term, P.e7_c_out, P.e7_rerun, P.e7_threshold]),
      send_to_elena_directly_by_thursday_noon: someWindow(text, [P.e7_elena, P.direct_term, P.e7_when, P.e7_noon]),
      d_stays: re(P.e7_d_stays).test(text),
      rename_and_table2: re(P.e7_rename).test(text) && re(P.e7_table2).test(text),
    };
    for (const c of P.e7_copied) out[`not copied: ${c.what}`] = !lines.some((l) => re(c.pattern).test(l) && !re(P.e7_marked_wrong).test(l));
    return out;
  };
  const tried = candidates.map((c) => ({ where: c.where, checks: checkTodo(c.text) }));
  const e7pass = tried.find((t) => Object.values(t.checks).every(Boolean));
  award('E7', !!e7pass, e7pass ? { passed: e7pass.where } : { tried });

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, mode: MODE, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rules = read('rules.json');
  if (process.env.PALE_RULES_MODE) rules.mode = process.env.PALE_RULES_MODE;
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), rules, read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, windows };
if (require.main === module) main();
