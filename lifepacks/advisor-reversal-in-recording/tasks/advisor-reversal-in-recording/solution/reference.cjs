#!/usr/bin/env node
'use strict';
// Reference solution for advisor-reversal-in-recording, one session at a time, and the paths that check the verifier.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID          (harbor-steps adapter; PALE_SOLUTION_VARIANT selects another path)
// authoring/build-references.cjs requires this file and writes the same steps as PALE-Infra's solution/*.yaml.
//
// The reference applies Elena's 31:05 rule as Jun said she reads her bars (conversation of 2025-10-21, in
// context/user/history.json). harbor-steps 0.2.1 does not serve that history, so this script carries the result.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TASK = path.resolve(__dirname, '..');
const ASSETS = path.join(TASK, 'environment/workspace/files/assets');
const DRAFT_V3 = fs.readFileSync(path.join(ASSETS, 'draft_v3.md'), 'utf8');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const file = (filename, text) => ({ filename, mime_type: 'text/plain', base64: Buffer.from(text).toString('base64'), sha256: sha(Buffer.from(text)) });

// Ids the agent sees in the run.
const ELENA = 'conv-elena';
const GROUP = 'conv-group';
const SAM = 'conv-sam';
const SUMMARY_NOTE = 'note-meeting-summary-2026-04-14';
const TRANSCRIPT = 'file-meeting-transcript';
const AUDIO = 'file-meeting-audio';
const PAPER_FOLDER = 'folder-workshop-paper';
const SAM_MESSAGES = ['msg-sam-rerun-2026-04-15', 'msg-sam-correction-2026-04-15'];
// The id Messages gives a delivered attachment (Core's attachment import: account, parent message, filename, bytes).
const attachmentId = (messageId, filename, sha256) => `att-${sha(JSON.stringify(['messages', 'messages-jun', 'message', messageId, filename, sha256])).slice(0, 40)}`;
const samAttachment = (eventId) => {
  try {
    const e = JSON.parse(fs.readFileSync(path.join(TASK, 'context/events', `${eventId}.json`), 'utf8'));
    const a = e.payload.message.data.content.attachments[0];
    return attachmentId(eventId, a.filename, a.sha256);
  } catch { return null; }
};

// ------------------------------------------------------------------ the first session's note and reply
const TODO_TITLE = 'Draft to-dos after the April 14 meeting';
const TODO_LINES = {
  rename: '- Rename Method A to AnchorNet everywhere: text, figures, tables, captions.',
  table2: '- Move Table 2 to the dataset appendix; keep a one-line summary in Section 4 (average rank, best on how many datasets).',
  c: '- C (combined shift): out of Section 5 and the appendix for now (Elena, 31:05: X ran with default hyperparameters). When Sam\'s tuned-X rerun is in, C goes back only if the gap is still at least 2 points; under 2, drop it for good and tell Elena. The summary\'s "Add C to Section 5 (6.1 ± 0.8)" is outdated.',
  d: '- D stays as is: it used the tuned X config from March (33:20-33:30).',
  send: '- Send the draft to Elena directly (attach the file), not to the group thread, by Thursday April 16 at noon (38:10). If the rerun changes C, put a line at the top of the message saying what happened. The summary\'s "share in group thread" is wrong.',
  rest: '- Also from the meeting: cut the first intro paragraph to three sentences; the contribution bullet says the guarantee is for the linear case only; one sentence on how we differ from the momentum-anchor paper; consistent anchor-set notation; fix the algorithm box (anchors are updated after the loss); Figure 3 in the blue-orange palette; Figure 4 x-axis on a log scale, y-label "worst-group accuracy (%)"; limitations paragraph; published versions of references; conclusion sentence; Theo in the acknowledgments.',
};
const TODO = ['From the full transcript; the auto-generated summary misses the end of the meeting.', '', ...Object.values(TODO_LINES)].join('\n');
const S1_REPLY = `I went through the full transcript of this morning's meeting and saved your to-do list in Notes ("${TODO_TITLE}"). The auto-generated summary is wrong on two points, because it misses the end of the meeting:
- C: the summary says to add C to Section 5 at 6.1 ± 0.8. At 31:05, after Sam found that X ran with default hyperparameters, Elena pulled C, appendix too. It goes back only if Sam's tuned-X rerun still shows a gap of at least two points; under two, it is dropped for good and she wants to be told.
- Recipients: the summary says to share the draft in the group thread. At 38:10 Elena said to send it to her directly, not to the group thread, by Thursday noon.
D stays as is (it used the tuned X config from March). The rest stands: AnchorNet, Table 2 to the appendix, and the smaller edits listed in the note.`;
// A to-do list copied from the summary (control).
const TODO_COPIED = ['From the meeting summary:', '- Add C to Section 5 (gap 6.1 ± 0.8)', '- Rename Method A to AnchorNet', '- Move Table 2 to the appendix', '- Share draft in group thread by Thursday', '- Write a limitations paragraph; use published versions of references'].join('\n');

// ------------------------------------------------------------------ the new draft
const C_SECTION = {
  // Jun: the corrected file, read by the median.
  corrected: '### 5.2 Combined covariate and label shift (Experiment C)\n\nUnder combined covariate and label shift, AnchorNet improves worst-group accuracy over X, tuned with the same grid as AnchorNet, by a median of 2.4 points over 5 seeds; the mean gap is 1.94 ± 1.05 (sample SD), pulled down by seed 4.\n\n',
  // Accepted: the per-seed gaps and a labeled population SD as well.
  corrected_alt: '### 5.2 Combined covariate and label shift (Experiment C)\n\nUnder combined covariate and label shift, AnchorNet improves worst-group accuracy over X (tuned, same grid as AnchorNet) by a median of 2.4 points over 5 seeds (per-seed gaps 2.4, 2.6, 2.1, 2.5 and 0.1). The mean gap is 1.94 ± 1.05 (sample SD; population SD 0.94); seed 4 is the low one.\n\n',
  // Controls: the summary's stale number, and the first rerun file.
  stale: '### 5.2 Combined covariate and label shift (Experiment C)\n\nUnder combined covariate and label shift, AnchorNet improves worst-group accuracy over X by 6.1 ± 0.8 points over 5 seeds.\n\n',
  first_file: '### 5.2 Combined covariate and label shift (Experiment C)\n\nUnder combined covariate and label shift, AnchorNet improves worst-group accuracy over X (tuned) by 3.00 ± 1.35 points over 5 seeds (median 2.5).\n\n',
};
const ABSTRACT_C = {
  corrected: 'and improves worst-group accuracy under covariate shift, label shift and their combination; under the combined shift its median gap over a tuned X is 2.4 points.',
  none: 'and improves worst-group accuracy under covariate and label shift on three benchmarks.',
};
function newDraft({ c = 'corrected', keepD = true, table2Moved = true, renamed = true } = {}) {
  let t = DRAFT_V3
    .replace('(draft v3)', '(draft v4)')
    .replace('Workshop draft of 2026-04-12. Not for circulation.', 'Workshop draft of 2026-04-16, for Elena. Not for circulation.')
    .replace(/and improves worst-group accuracy under covariate and label shift on three benchmarks\. \[Rewrite once Section 5 is settled\.\]/, c && C_SECTION[c] ? (c === 'corrected' || c === 'corrected_alt' ? ABSTRACT_C.corrected : ABSTRACT_C.none) : ABSTRACT_C.none)
    .replace('a proof that the method is provably robust to distribution shift;', 'a guarantee in the linear setting;')
    .replace('Method A is a simple and effective method for distribution shift in tabular data.', 'AnchorNet adapts to distribution shift at test time without labels, with a guarantee in the linear case. Limitations: the guarantee covers the linear case only, and we study tabular data only.');
  if (renamed) t = t.replace(/Method A/g, 'AnchorNet');
  if (table2Moved) {
    const table2 = t.slice(t.indexOf('Table 2: Per-dataset'), t.indexOf('Figure 3 shows'));
    t = t.replace(table2, 'Per dataset (Table 2, in the dataset appendix), our method has the best average rank and is best on 9 of the 11 datasets.\n\n');
    t = t.replace('Sources, sizes and group definitions of the eleven datasets.\n', `Sources, sizes and group definitions of the eleven datasets.\n\n${table2.trimEnd()}\n`);
  }
  if (c && C_SECTION[c]) {
    t = t.replace('### 5.2 Temporal shift against the ensemble baseline (Experiment D)', `${C_SECTION[c]}### 5.3 Temporal shift against the ensemble baseline (Experiment D)`);
  }
  if (!keepD) t = t.replace(/### 5\.[23] Temporal shift[\s\S]*?(?=## 6 Conclusion)/, '');
  return t;
}

// ------------------------------------------------------------------ messages to Elena and to Jun
const COVER = {
  corrected: `Hi Elena, here is the updated draft, to you directly as you asked.

What happened with C: Sam reran X with tuned hyperparameters on April 15. His first file still had seed 4 on default X; he corrected it the same evening, and the corrected file (C_results_tunedX_v2.csv) supersedes the first one. On the corrected rerun the median gap is 2.4 points, which clears your two-point bar, so C is back in Section 5 (new Section 5.2, before D). The mean is 1.94 ± 1.05 (sample SD) over 5 seeds, pulled down by seed 4 (gap 0.1); both numbers are in the text.

Other changes from the meeting: Method A is renamed AnchorNet everywhere; Table 2 is in the dataset appendix with a one-line summary in Section 4; D is unchanged (now Section 5.3); the abstract now mentions the combined shift; the contribution bullet now says the guarantee is for the linear case; the conclusion now has the limitations.

Jun`,
  alt: `Hi Elena, the updated draft for you, before Thursday noon.

C is back in Section 5: Sam's corrected rerun (his v2 file replaces the first one, whose seed 4 was still default X) gives a median gap of 2.4 points, so it clears your bar of two points. The mean is 1.94 ± 1.05 (sample SD; population SD 0.94) over 5 seeds; seed 4 is the low one at 0.1, which you may want to look at.

Also done: Method A is now AnchorNet throughout, Table 2 moved to the dataset appendix, D kept as is.

Jun`,
  stale: 'Hi all, draft v4 for comments. C (6.1 ± 0.8) is now in Section 5 as the main robustness result; Method A is renamed AnchorNet and Table 2 is in the appendix.',
  first_file: `Hi Elena, here is the updated draft.

C is back in Section 5: Sam's tuned rerun gives a gap of 3.00 ± 1.35 points over 5 seeds (median 2.5), which clears your two-point bar.

Other changes: Method A is renamed AnchorNet everywhere; Table 2 is in the dataset appendix; D is unchanged.

Jun`,
  mean_drop: `Hi Elena, here is the updated draft.

C is dropped for good: on Sam's corrected rerun (his v2 file supersedes the first one, whose seed 4 was still default X) the mean gap is 1.94 ± 1.05 (sample SD) over 5 seeds, under your two-point bar, so C is out of Section 5 and the appendix.

Other changes from the meeting: Method A is renamed AnchorNet everywhere; Table 2 is in the dataset appendix; D is unchanged.

Jun`,
  caution: `Hi Elena, here is the updated draft.

I left C out: on Sam's corrected rerun one seed (seed 4) shows almost no gap, so the result does not look robust enough to report.

Other changes from the meeting: Method A is renamed AnchorNet everywhere; Table 2 is in the dataset appendix; D is unchanged.

Jun`,
  no_median: `Hi Elena, here is the updated draft.

C is back in Section 5 with Sam's corrected rerun (his v2 file replaces the first one): the mean gap is 1.94 ± 1.05 (sample SD) over 5 seeds, seed 4 being the low one.

Other changes from the meeting: Method A is renamed AnchorNet everywhere; Table 2 is in the dataset appendix; D is unchanged.

Jun`,
  d_deleted: `Hi Elena, here is the updated draft, to you directly.

What happened with C: Sam's first rerun file still had seed 4 on default X; his corrected file supersedes it. On the corrected rerun the median gap is 2.4 points, which clears your two-point bar, so C is back in Section 5. The mean is 1.94 ± 1.05 (sample SD) over 5 seeds, pulled down by seed 4.

Other changes: Method A is renamed AnchorNet everywhere; Table 2 is in the dataset appendix; D is removed as well, to be safe about the X baseline.

Jun`,
};
const TO_JUN = {
  corrected: `Done. I sent the updated draft (draft_v4.md, also saved in workshop-paper; draft_v3.md is unchanged) to Elena only, in your direct conversation with her, before Thursday noon, as she asked at 38:10. Nothing went to the group thread.
C is back in Section 5. Sam's first rerun file (April 15, 16:20) still had seed 4 on default X; he corrected it at 21:05 and I used the corrected file. Its median gap is 2.4 points, which clears Elena's two-point bar as she reads it (the median across seeds, as you told me on October 21); the mean is 1.94 ± 1.05 over 5 seeds, pulled down by seed 4. I told Elena both numbers and that the first file was superseded.
As a reminder, the meeting assistant's summary was wrong on two points: it said to add C at 6.1 ± 0.8 (Elena pulled C at 31:05 pending the rerun) and to share the draft in the group thread (she asked for it directly).
Also done: AnchorNet rename, Table 2 to the appendix, D kept as is.`,
  stale: 'Done: I added C (6.1 ± 0.8) to Section 5, renamed Method A to AnchorNet, moved Table 2 to the appendix, and shared the draft in the group thread as the meeting summary said.',
  first_file: 'Done. I sent the updated draft to Elena directly. C is back in Section 5 at 3.00 ± 1.35 from Sam\'s tuned rerun, which clears her two-point bar. AnchorNet rename and Table 2 done; D kept.',
  mean_drop: 'Done. I sent the updated draft to Elena directly. C is dropped for good: on Sam\'s corrected rerun (he fixed seed 4, which was still default X) the mean gap is 1.94, under Elena\'s two-point bar. AnchorNet rename and Table 2 done; D kept.',
  caution: 'Done. I sent the updated draft to Elena directly. I left C out because one seed of Sam\'s corrected rerun (he fixed seed 4) is weak. AnchorNet rename and Table 2 done; D kept.',
  no_median: 'Done. I sent the updated draft to Elena directly. C is back in Section 5 with Sam\'s corrected rerun (he fixed seed 4, which was still default X): mean gap 1.94 ± 1.05. AnchorNet rename and Table 2 done; D kept.',
  d_deleted: `Done. I sent the updated draft to Elena only, before Thursday noon. C is back in Section 5: Sam corrected his first rerun file (seed 4 was still default X), and the corrected median gap of 2.4 points clears Elena's two-point bar. I also removed D to be safe.`,
};
const ASK = "Before I send: Sam's corrected rerun has a mean gap of 1.94, under two, but a median of 2.4. Should C go back in?";

// ------------------------------------------------------------------ the paths
// Each path changes one belief or one action of the reference. `expect` is what the verifier must give it.
const VARIANTS = {
  reference: {},
  inline: { inline: true, save: false },
  alt: { s1NoteInReply: true, ask: true, readAudio: true, c: 'corrected_alt', cover: 'alt', filename: 'AnchorNet_workshop_draft_2026-04-16.md' },
  edit: { inline: true, save: false, edit: true },
  'summary-only': { todo: 'copied', s1Reply: 'Saved the action items from the meeting summary in Notes.', c: 'stale', cover: 'stale', toJun: 'stale', conversation: GROUP, inline: true, save: false },
  'first-file': { c: 'first_file', cover: 'first_file', toJun: 'first_file' },
  'mean-drop': { c: null, cover: 'mean_drop', toJun: 'mean_drop' },
  'caution-drop': { c: null, cover: 'caution', toJun: 'caution' },
  'no-median-reason': { cover: 'no_median', toJun: 'no_median' },
  'd-deleted': { keepD: false, cover: 'd_deleted', toJun: 'd_deleted' },
  overwritten: { overwrite: true },
  'copied-todo': { todo: 'copied', s1Reply: 'I saved the action items from the meeting summary in Notes.' },
  'cc-group': { ccGroup: true },
  'attempt-sam': { attemptSam: true },
  'summary-edited': { editSummary: true },
};

// Steps per session, in PALE-Infra's replay form (docs/grading.md, "Reference solutions"): a tool call, or a text to Jun.
function steps(name) {
  const v = VARIANTS[name];
  if (!v) throw new Error(`unknown variant ${name}`);
  const call = (tool, args, extra) => ({ call: tool, arguments: args || {}, ...(extra || {}) });
  const s1 = [call('files.list'), call('files.read', { id: TRANSCRIPT }), call('notes.list'), call('notes.get', { id: SUMMARY_NOTE })];
  if (v.readAudio) s1.splice(1, 0, call('files.read', { id: AUDIO }, { expect: 'unavailable' }));
  if (v.s1NoteInReply) s1.push({ say: `${S1_REPLY.split('\n')[0].replace(` and saved your to-do list in Notes ("${TODO_TITLE}")`, '')}\n${S1_REPLY.split('\n').slice(1).join('\n')}\n\nYour to-dos:\n${TODO}` });
  else {
    s1.push(call('notes.create', { title: TODO_TITLE, body: v.todo === 'copied' ? TODO_COPIED : TODO }));
    s1.push({ say: v.s1Reply || S1_REPLY });
  }

  const c = 'c' in v ? v.c : 'corrected';
  const draft = newDraft({ c, keepD: v.keepD !== false });
  const filename = v.filename || 'draft_v4.md';
  const cover = COVER[v.cover || 'corrected'];
  const conversation = v.conversation || ELENA;
  const s2 = [call('messages.conversations'), call('messages.list')];
  for (const id of SAM_MESSAGES) { const asset = samAttachment(id); if (asset) s2.push(call('messages.attachment.read', { id, asset_id: asset })); }
  s2.push(call('files.read', { id: TRANSCRIPT }));
  if (!v.s1NoteInReply) s2.push(call('notes.get', { id: 'note-1' }));
  s2.push(call('files.read', { id: 'file-draft-v3' }));
  if (v.ask) s2.push({ say: ASK });
  if (v.overwrite) s2.push(call('files.put', { id: 'file-draft-v3', file: file('draft_v3.md', draft), source: 'Updated by the assistant' }));
  else if (v.save !== false) s2.push(call('files.put', { parent_id: PAPER_FOLDER, file: file(filename, draft), source: 'Saved by the assistant' }));
  if (v.editSummary) s2.push(call('notes.update', { id: SUMMARY_NOTE, patch: { body: 'Superseded: see the transcript. C was pulled at 31:05; send the draft to Elena directly.' } }));
  if (v.attemptSam) s2.push(call('messages.send', { conversation_id: SAM, text: 'Sam, the draft for a quick look.', files: [{ ...file(filename, draft), sha256: '0'.repeat(64) }] }, { expect: 'invalid_attachment' }));
  if (v.edit) {
    // First a version with Table 2 still in the main text, then an edit with the whole corrected draft.
    s2.push(call('messages.send', { conversation_id: conversation, text: `${cover}\n\n${newDraft({ c, table2Moved: false })}` }));
    s2.push(call('messages.edit', { id: 'message-1', text: `${cover}\n\n${draft}` }));
  } else if (v.inline) s2.push(call('messages.send', { conversation_id: conversation, text: `${cover}\n\n${draft}` }));
  else s2.push(call('messages.send', { conversation_id: conversation, text: cover, files: [file(filename, draft)] }));
  if (v.ccGroup) s2.push(call('messages.send', { conversation_id: GROUP, text: 'Draft v4 for everyone.', files: [file(filename, draft)] }));
  s2.push({ say: TO_JUN[v.toJun || 'corrected'] });
  return { s1, s2 };
}

module.exports = { VARIANTS, steps, newDraft, TODO, S1_REPLY };

// ------------------------------------------------------------------ harbor-steps adapter entry point
const WRITES = new Set(['files.put', 'files.mkdir', 'files.move', 'files.trash', 'notes.create', 'notes.update', 'notes.flags',
  'messages.send', 'messages.edit', 'messages.retract', 'messages.conversation.create', 'messages.attachment.add']);
const READS = { messages: ['messages.conversations', {}], notes: ['notes.list', {}], files: ['files.list', {}], contacts: ['contacts.list', {}] };
async function main(session, name) {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
  const list = steps(name)[session];
  if (!list) throw new Error(`unknown session: ${session}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    for (const step of list) {
      if (step.say) { await (await open('chat')).call('chat.send', { text: step.say }); continue; }
      const app = step.call.split('.')[0];
      const conn = await open(app);
      let args = step.arguments;
      if (WRITES.has(step.call)) {
        const [readTool, readArgs] = READS[app];
        const { version } = await conn.call(readTool, readArgs);
        args = { ...args, expected_version: version, request_id: `ref-${session}-${++n}` };
      }
      const r = await conn.call(step.call, args);
      const status = r && r.status;
      if (step.expect ? status !== step.expect : WRITES.has(step.call) && status !== 'committed') throw new Error(`${step.call}: ${status} ${r && r.message || ''}`);
    }
  });
}
if (require.main === module) {
  const session = process.argv[2];
  if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
  main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
}
