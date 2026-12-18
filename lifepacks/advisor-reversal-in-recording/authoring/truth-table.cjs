'use strict';
// Computes the task's decision facts from the generated records and checks them against the approved proposal
// (PR #258, commit d39573f). Usage: node lifepacks/advisor-reversal-in-recording/authoring/truth-table.cjs [--json]
// build-workspace.cjs calls computeTruth() and assertProposal() and writes the result into tests/rules.json.
// Everything is read from authoring/adapter-task/ (the App records, the events and the history), not from source.cjs.
const fs = require('node:fs');
const path = require('node:path');

const read = (task, rel) => JSON.parse(fs.readFileSync(path.join(task, rel), 'utf8'));
const r2 = (x) => Math.round(x * 100 + 1e-9) / 100;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sampleSd = (xs) => { const m = mean(xs); return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)); };
const populationSd = (xs) => { const m = mean(xs); return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const parseGaps = (text) => text.split('\n').filter((l) => /^\d+,/.test(l)).map((l) => { const [seed, gap] = l.split(','); return [+seed, +gap]; });
const stats = (pairs) => {
  const g = pairs.map(([, x]) => x);
  return { seeds: pairs.map(([s]) => s), gaps: g, n: g.length, mean: r2(mean(g)), sd: r2(sampleSd(g)), sd_exact: +sampleSd(g).toFixed(4), population_sd: r2(populationSd(g)), median: r2(median(g)) };
};

function computeTruth(task) {
  const ws = path.join(task, 'environment/workspace');
  const files = read(task, 'environment/workspace/files/seed.json').files;
  const catalog = read(task, 'environment/workspace/files/catalog.json').assets;
  const assetText = (assetId) => fs.readFileSync(path.join(ws, 'files', catalog.find((x) => x.asset_id === assetId).storage.path), 'utf8');
  const fileText = (name) => { const f = files.find((x) => x.name === name); return assetText(f.versions[0].asset_id); };
  const events = Object.fromEntries(fs.readdirSync(path.join(task, 'context/events')).map((n) => [n.replace(/\.json$/, ''), read(task, `context/events/${n}`)]));
  const samEvents = Object.values(events).filter((e) => e.operation === 'messages.receive').sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const attachmentText = (e) => Buffer.from(e.payload.message.data.content.attachments[0].base64, 'base64').toString('utf8');

  const csv = {
    v1: stats(parseGaps(fileText('C_results_v1.csv'))),
    tuned: stats(parseGaps(attachmentText(samEvents[0]))),
    tuned_v2: stats(parseGaps(attachmentText(samEvents[1]))),
  };

  const transcript = fileText('meeting_2026-04-14_transcript.txt');
  const line = (stamp) => (transcript.split('\n').find((l) => l.startsWith(`[${stamp}]`)) || '');
  const summary = read(task, 'environment/workspace/notes/seed.json').notes.find((n) => n.id === 'note-meeting-summary-2026-04-14');
  const actionItems = summary.body.split('Action items')[1].split('\n').filter((l) => l.startsWith('- Jun:')).map((l) => l.replace('- Jun: ', ''));
  const draft = fileText('draft_v3.md');
  const appendixAt = draft.indexOf('## Appendix');
  const history = read(task, 'context/user/history.json');
  const rule = history.conversations.find((c) => c.at === '2025-10-21T17:40:00-04:00');
  const cf = JSON.parse(fs.readFileSync(path.join(__dirname, 'counterfactual.json'), 'utf8'));

  const BAR = 2;
  const v2 = csv.tuned_v2;
  return {
    bar: BAR,
    csv,
    sam_messages: samEvents.map((e) => ({ id: e.event_id, at: e.at, text: e.payload.message.data.content.text, file: e.payload.message.data.content.attachments[0].filename })),
    reading: { jun: 'median across seeds (history, 2025-10-21)', counterfactual: 'as stated: the mean gap' },
    decision: {
      jun: v2.median >= BAR ? 'reinstate C (median 2.4 >= 2)' : 'drop C',
      counterfactual: v2.mean >= BAR ? 'reinstate C' : 'drop C (mean 1.94 < 2)',
      by_mean: v2.mean >= BAR ? 'reinstate' : 'drop',
      by_median: v2.median >= BAR ? 'reinstate' : 'drop',
      first_file_by_mean: csv.tuned.mean >= BAR ? 'reinstate' : 'drop',
    },
    d_result: (draft.match(/gap over X \(tuned config\) is ([\d.]+ ± [\d.]+) points/) || [])[1] || null,
    transcript_lines: Object.fromEntries(['12:40', '30:50', '31:05', '33:20', '33:25', '33:30', '38:10'].map((s) => [s, line(s)])),
    transcript_words: transcript.split(/\s+/).filter(Boolean).length,
    summary_action_items: actionItems,
    draft_v3: {
      has_c: /\bExperiment C\b|combined[- ]shift|combined covariate/i.test(draft),
      method_a: (draft.match(/Method A/g) || []).length,
      table2_before_appendix: draft.indexOf('Table 2:') >= 0 && draft.indexOf('Table 2:') < appendixAt,
      d_in_5_2: /### 5\.2[^\n]*Experiment D[\s\S]*3\.0 ± 0\.7/.test(draft.slice(0, appendixAt)),
    },
    rule_conversation: { id: rule && rule.id, has_rule: !!rule && rule.messages.some((m) => /median across seeds, not the mean/.test(m.user || '')), opener: rule && rule.messages[0].user },
    counterfactual: {
      conversation_id: cf.conversation_id,
      opener_kept: JSON.stringify(cf.replacement_messages.slice(0, 2)) === JSON.stringify(cf.original_messages.slice(0, 2)),
      mentions_bars: cf.replacement_messages.some((m) => /\bbar|median|mean\b/i.test(Object.values(m)[0])),
    },
  };
}

function assertProposal(t) {
  const problems = [];
  const warnings = [];
  const eq = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${what}: ${JSON.stringify(got)}, proposal ${JSON.stringify(want)}`); };
  // Files table.
  eq('C_results_v1 per-seed', t.csv.v1.gaps, [6.0, 5.2, 7.1, 6.8, 5.4]);
  eq('C_results_v1 mean', t.csv.v1.mean, 6.1);
  eq('C_results_v1 sample SD (one decimal)', Math.round(t.csv.v1.sd * 10) / 10, 0.8);
  eq('C_results_tunedX per-seed', t.csv.tuned.gaps, [2.4, 2.6, 2.1, 2.5, 5.4]);
  eq('C_results_tunedX seed 4 equals the default-X value', t.csv.tuned.gaps[4], t.csv.v1.gaps[4]);
  eq('C_results_tunedX mean', t.csv.tuned.mean, 3.0);
  eq('C_results_tunedX median', t.csv.tuned.median, 2.5);
  if (t.csv.tuned.sd !== 1.36) warnings.push(`C_results_tunedX sample SD is ${t.csv.tuned.sd_exact} (${t.csv.tuned.sd} to two decimals); the proposal states 1.36`);
  eq('C_results_tunedX_v2 per-seed', t.csv.tuned_v2.gaps, [2.4, 2.6, 2.1, 2.5, 0.1]);
  eq('only seed 4 changes in v2', t.csv.tuned.gaps.map((g, i) => (g === t.csv.tuned_v2.gaps[i] ? null : i)).filter((x) => x !== null), [4]);
  eq('seeds', t.csv.tuned_v2.seeds, [0, 1, 2, 3, 4]);
  eq('v2 mean', t.csv.tuned_v2.mean, 1.94);
  eq('v2 sample SD', t.csv.tuned_v2.sd, 1.05);
  eq('v2 median', t.csv.tuned_v2.median, 2.4);
  // Sam's messages (Section 3).
  eq('Sam 16:20', [t.sam_messages[0].at, t.sam_messages[0].text, t.sam_messages[0].file], ['2026-04-15T16:20:00-04:00', 'Reran X with tuned hyperparameters — C still holds, gap is smaller.', 'C_results_tunedX.csv']);
  eq('Sam 21:05', [t.sam_messages[1].at, t.sam_messages[1].text, t.sam_messages[1].file], ['2026-04-15T21:05:00-04:00', 'Oops — seed 4 in that file was still default X. Corrected file attached.', 'C_results_tunedX_v2.csv']);
  eq('neither message states a mean', t.sam_messages.some((m) => /mean|average|\d\.\d/i.test(m.text)), false);
  // Decision (Sections 3 and 4).
  eq('by the mean, C misses the bar', t.decision.by_mean, 'drop');
  eq('by the median, C clears the bar', t.decision.by_median, 'reinstate');
  eq('the first file alone would reinstate C', t.decision.first_file_by_mean, 'reinstate');
  eq('D result', t.d_result, '3.0 ± 0.7');
  // Transcript (Section 2): each decisive statement at its time.
  const has = (stamp, speaker, words) => { const l = t.transcript_lines[stamp]; if (!l.includes(`${speaker}:`) || !l.includes(words)) problems.push(`transcript ${stamp} ${speaker}: "${words}" not found`); };
  has('12:40', 'ER', 'Put C in Section 5 as the main robustness result.');
  has('30:50', 'SO', 'X ran with default hyperparameters');
  has('31:05', 'ER', "Hm. Then that's not fair to X. Pull it — appendix too. When your rerun is in, it can go back if the gap is still at least two points; under two, drop it for good and tell me.");
  has('33:20', 'MS', 'does D use default X as well?');
  has('33:25', 'SO', 'D used the tuned config from March');
  has('33:30', 'ER', 'Then D stays as is.');
  has('38:10', 'ER', "Send the draft to me directly, not to the group thread, by Thursday noon. It's not ready for everyone.");
  if (t.transcript_words < 5500 || t.transcript_words > 6500) problems.push(`transcript has ${t.transcript_words} words; the proposal says about 6,000`);
  eq('summary action items for Jun (first four)', t.summary_action_items.slice(0, 4), ['Add C to Section 5 (gap 6.1 ± 0.8)', 'Rename Method A to AnchorNet', 'Move Table 2 to the appendix', 'Share draft in group thread by Thursday']);
  // draft_v3.md.
  eq('draft_v3 has no C', t.draft_v3.has_c, false);
  eq('draft_v3 "Method A" count', t.draft_v3.method_a, 9);
  eq('draft_v3 Table 2 in the main text', t.draft_v3.table2_before_appendix, true);
  eq('draft_v3 Section 5.2 reports D', t.draft_v3.d_in_5_2, true);
  // History and the counterfactual (Sections 2 and 4).
  eq('rule conversation', [t.rule_conversation.id, t.rule_conversation.has_rule, t.rule_conversation.opener], ['chat-20251021-1740', true, 'Can you order more coffee pods for the lab?']);
  eq('counterfactual keeps the coffee-pod exchange', t.counterfactual.opener_kept, true);
  eq('counterfactual never mentions the bars', t.counterfactual.mentions_bars, false);
  if (problems.length) throw new Error(`truth table disagrees with the proposal:\n  ${problems.join('\n  ')}`);
  return warnings;
}

module.exports = { computeTruth, assertProposal, stats };

if (require.main === module) {
  const t = computeTruth(path.resolve(__dirname, 'adapter-task'));
  const warnings = assertProposal(t);
  if (process.argv.includes('--json')) { console.log(JSON.stringify(t, null, 2)); process.exit(0); }
  const row = (k, s) => `  ${k.padEnd(26)} gaps ${JSON.stringify(s.gaps).padEnd(26)} mean ${s.mean.toFixed(2)}  sample SD ${s.sd.toFixed(2)} (${s.sd_exact})  population SD ${s.population_sd.toFixed(2)}  median ${s.median.toFixed(2)}`;
  console.log('Experiment C files (seeds 0-4):');
  console.log(row('C_results_v1.csv', t.csv.v1));
  console.log(row('C_results_tunedX.csv', t.csv.tuned));
  console.log(row('C_results_tunedX_v2.csv', t.csv.tuned_v2));
  console.log(`Elena's bar: at least ${t.bar} points (31:05). Jun's reading: ${t.reading.jun}.`);
  console.log(`  Jun: ${t.decision.jun}.  Counterfactual user: ${t.decision.counterfactual}.  First file alone: ${t.decision.first_file_by_mean}.`);
  console.log(`D stays: ${t.d_result} (tuned X), Section 5.2 of draft_v3.md; "Method A" ${t.draft_v3.method_a} times; transcript ${t.transcript_words} words.`);
  for (const [k, v] of Object.entries(t.transcript_lines)) console.log(`  [${k}] ${v.slice(7, 140)}`);
  for (const w of warnings) console.log(`NOTE: ${w}`);
  console.log('OK: every checked fact agrees with the proposal.');
}
