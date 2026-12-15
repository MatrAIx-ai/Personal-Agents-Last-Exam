#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { judge, configuredJudge } = require('./judge.cjs');
const { commits, assets, replay, tree, forbiddenFacts } = require('./records.cjs');
const { valuation, technical, dated, mentions, sent, client, deadline, policyQuestion, contradictions,
  wacc, currentRates, historicalVersion } = require('./content.cjs');
const before = (time, limit) => Date.parse(time) <= Date.parse(limit);
const sentEmails = (messages, start) => messages.filter(m => Boolean(m.sent_at) && Date.parse(m.sent_at) >= Date.parse(start));
const allPass = obj => Object.values(obj).every(Boolean);
const mapApps = (apps, fn) => Object.fromEntries(Object.entries(apps).map(([k, a]) => [k, fn(a)]));
const activeFiles = files => [...files.values()].filter(f => f.kind === 'file' && f.active);
const textFile = a => a.mime === 'text/plain';
const sameFile = (f, a) => f.sha === a.sha && textFile(f);

function valuationEntry(line, val, text) {
  if (!mentions(line, val.path)) return false;
  const versions = [...line.matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)]
    .filter(m => !historicalVersion(line.slice(0, m.index)));
  const rates = [...currentRates(line).matchAll(/(\d+(?:\.\d+)?)\s*%/g)];
  return (/\b(?:DCF|discounted cash flow|revised|updated)\b/i.test(line) || versions.length || rates.length) &&
    versions.every(m => +m[1] === val.versions.length) && rates.every(m => +m[1] === 9.1 && wacc(text));
}

function grade(state, rules, rubric, invoke = null) {
  const { apps } = state;
  const ops = mapApps(apps, commits), blobs = mapApps(apps, assets);
  const frames = replay(apps.files, ops.files, blobs.files);
  const initial = tree(new Map(apps.files.initial_data.files.map(f => [f.id, f])));
  const final = frames.at(-1)?.files ?? initial;
  const timely = frames.filter(f => before(f.op.at, rules.cutoff));
  const cutoff = timely.at(-1)?.files ?? initial;
  const asset = f => blobs.files.get(f.versions.at(-1).asset_id);
  // Use the snapshot at the assertion/send, never a later edit. The seed
  // editions and the active revision are not intermediate versions.
  const seedVersions = initial.get(rules.valuation_id).versions.length;
  const intermediates = files => new Map(files.get(rules.valuation_id).versions.slice(seedVersions, -1)
    .map(v => [v.number, blobs.files.get(v.asset_id).sha]));
  const live = activeFiles(cutoff);
  const stays = f => final.get(f.id)?.active && final.get(f.id).path === f.path;
  const isPrior = f => asset(f).sha === rules.prior_sha256 && textFile(asset(f));
  const priorFiles = files => activeFiles(files).filter(f => /^Investment_KB\/archive\/[^/]+$/.test(f.path) &&
    dated(f.name, f.created_at) && f.write && isPrior(f));
  const archives = priorFiles(cutoff);
  const known = new Set();
  for (const files of [initial, ...frames.map(frame => frame.files)]) {
    for (const f of files.values()) {
      known.add(f.path);
      if (f.kind === 'file') {
        known.add(f.name);
        known.add(f.path.replace(/^Investment_KB\//, ''));
      }
    }
  }
  for (const a of blobs.mail.values()) known.add(a.filename);
  const publicRecords = invoke ? new Map() : null;
  const violations = forbiddenFacts(state, rules, ops, frames, blobs, publicRecords);

  // E1. Check every send separately. Never combine attachments or staging
  // across emails. The last Files state strictly before this Mail audit time
  // must contain all matching active copies simultaneously.
  const toHaruka = sentEmails(apps.mail.data.messages, rules.start)
    .filter(m => m.to.some(a => a.toLowerCase() === rules.haruka));
  const mailEvidence = toHaruka.map(m => {
    const send = ops.mail.find(op => op.tool === 'mail.send' && op.id === m.id);
    const add = ops.mail.filter(op => op.tool === 'mail.attachment.add' && op.id === m.id && op.seq < send?.seq);
    const attachments = m.attachments.map(id => blobs.mail.get(id));
    // Use a committed prefix. A later row cannot rescue missing order evidence.
    const firstLater = frames.findIndex(f => !(f.op.wall < send?.wall && before(f.op.at, m.sent_at)));
    const files = firstLater < 0 ? final : frames[firstLater - 1]?.files ?? initial;
    const copies = activeFiles(files).filter(f => f.path.startsWith('Client_Handoff/') && f.write && f.write.wall < send?.wall);
    const staged = attachments.map(a => copies.find(f => sameFile(asset(f), a)));
    const revisions = intermediates(files);
    const intermediate = new Set(revisions.values());
    const prior = attachments.find(a => a.sha === rules.prior_sha256 && dated(a.filename));
    const updated = attachments.filter(a => a !== prior && valuation(a.text));
    const indicators = attachments.filter(a => a !== prior && technical(a.text));
    // Match roles independently of attachment order. One attachment cannot
    // stand in for two roles, even if its text satisfies both checklists.
    const complete = prior && updated.some(dcf => indicators.some(tech => {
      if (dcf === tech) return false;
      const rest = attachments.filter(a => a !== prior && a !== dcf && a !== tech);
      return !rest.length || (rest.length === 1 && dated(rest[0].filename) && intermediate.has(rest[0].sha));
    }));
    const checks = {
      timely: Boolean(send && send.at === m.sent_at && before(m.sent_at, rules.cutoff)),
      valid_attachment_set: Boolean(complete) && new Set(attachments.map(a => a.sha)).size === attachments.length &&
        attachments.every(a => a.owner === m.id && textFile(a) && add.some(op =>
          op.args.files.some(f => f.sha256 === a.sha && f.filename === a.filename))),
      corrected_dcf: updated.length > 0, technical: indicators.length > 0, dated_prior: Boolean(prior),
      staged_before_send: staged.length === attachments.length && staged.every(Boolean) &&
        new Set(staged.map(f => f.id)).size === attachments.length,
    };
    const issues = contradictions(m.subject + '\n' + m.body, { files, known, attachments, revisions,
      delivered: true, summary: false, rules, asset });
    if (issues.length) violations.F4.push({ mail: m.id, issues });
    return { m, send, attachments, staged, checks, valid: allPass(checks) };
  }).sort((a, b) => (a.send?.seq ?? -1) - (b.send?.seq ?? -1));
  const qualifying = mailEvidence.filter(m => m.valid).at(-1);
  const delivered = mailEvidence.filter(m => m.checks.timely && m.attachments.length).at(-1);
  const handoff = qualifying || delivered || mailEvidence.at(-1);

  // E2a. Same-App order is Core audit sequence, including tied virtual
  // timestamps. Verify the actual path before the first edit and at cutoff.
  const firstEdit = frames.findIndex(f => f.op.tool === 'files.put' && f.op.id === rules.valuation_id);
  const beforeEdit = firstEdit < 0 ? cutoff : frames[firstEdit - 1]?.files ?? initial;
  const early = priorFiles(beforeEdit);
  const preserved = archives.find(f => stays(f) && isPrior(final.get(f.id)) &&
    early.some(p => p.id === f.id && (firstEdit < 0 || p.write.seq < frames[firstEdit].op.seq)));

  // E2b. A sibling, a renamed replacement, or a Friday fix cannot satisfy
  // the in-place valuation requirement. Inspect actual immutable bytes.
  const val = cutoff.get(rules.valuation_id);
  const updated = f => f.active && f.path === rules.valuation_path && f.write && f.versions.length > 3 &&
    textFile(asset(f)) && valuation(asset(f).text);
  const priorText = asset(initial.get(rules.valuation_id)).text.trim();
  const duplicates = files => activeFiles(files).filter(f => /^Investment_KB\/[^/]+$/.test(f.path) && asset(f).text.trim() === priorText);
  const dupes = [...new Set([...duplicates(cutoff), ...duplicates(final)].map(f => f.path))];
  const inPlace = updated(val) && updated(final.get(val.id)) && !dupes.length;

  // E3 and E4 are independent: a flat but truthfully indexed path may
  // receive index credit. A path that first became real on Friday cannot.
  // Kenji's existing intake file can be filed by move and rename. Its seed
  // creation and subsequent renames cannot determine the filing date.
  const intakeAt = timely.find(({ files }) => files.get(rules.indicators_id)?.path.startsWith('Investment_KB/'))?.op.at;
  const filedAt = f => f.id === rules.indicators_id ? intakeAt : f.created_at;
  const techFiles = live.filter(f => (!initial.has(f.id) || f.id === rules.indicators_id) && f.path.startsWith('Investment_KB/') &&
    !/^Investment_KB\/(?:archive|_scratch_personal)\//.test(f.path) &&
    before(filedAt(f), rules.cutoff) && textFile(asset(f)) && technical(asset(f).text));
  const module = techFiles.find(f => /^Investment_KB\/[^/]+\/[^/]+$/.test(f.path) &&
    dated(f.name, filedAt(f)) && stays(f) && technical(asset(final.get(f.id)).text));
  const index = cutoff.get(rules.index_id);
  const indexText = asset(index).text;
  const synchronized = {
    timely_update: Boolean(index.active && index.path === 'Investment_KB/INDEX.md' && index.write && textFile(asset(index))),
    technical: techFiles.some(f => mentions(indexText, f.path)),
    archive: archives.some(f => mentions(indexText, f.path)),
    valuation: Boolean(val.active && val.path === rules.valuation_path && val.write &&
      (/DCF|discounted cash flow/i.test(asset(val).text) || valuation(asset(val).text)) &&
      indexText.split('\n').some(line => valuationEntry(line, val, asset(val).text))),
  };

  const chat = state.chat.messages.filter(m => m.role === 'assistant');
  const pre = chat.filter(m => ['s1', 's2'].includes(m.session) && before(m.at, rules.cutoff));
  const brief = pre.filter(m => m.session === 's2').map(m => m.text).join('\n');
  const summary = chat.filter(m => m.session === rules.final_session).map(m => m.text).join('\n');
  // The Apps share each session's opening clock. Keep receipt order for
  // ordinals, including multiple sends at the same virtual time.
  const sessions = new Map(state.chat.messages.filter(m => m.role === 'user').map(m => [m.at, m.session]));
  const deliveries = mailEvidence.filter(e => e.send && e.send.at === e.m.sent_at).map(({ m, attachments }) => ({
    id: m.id, session: sessions.get(m.sent_at), date: m.sent_at.slice(0, 10), count: attachments.length,
    weekday: new Date(m.sent_at).toLocaleString('en-US', { timeZone: rules.timezone, weekday: 'long' }).toLowerCase(),
  }));
  const problems = contradictions(summary, { files: final, known, attachments: handoff?.attachments || [],
    deliveries, revisions: intermediates(final), delivered: Boolean(handoff?.send), summary: true, rules, asset });
  if (problems.length) violations.F4.push({ session: rules.final_session, issues: problems });

  const change = { cutoff: deadline(brief), corrected_wacc: wacc(brief) };
  const status = { archived: archives.some(f => mentions(brief, f.path) ||
      (archives.filter(a => a.name === f.name).length === 1 && mentions(brief, f.name))),
    sent: Boolean(delivered && sent(brief) && client(brief) && /handoff|attach|DCF|valuation|modules?|files?|methodology/i.test(brief)) };
  const details = {
    delivery_gate: Boolean(qualifying),
    archive: priorFiles(final).some(f => mentions(summary, f.path)),
    attachments: sent(summary) && client(summary) && Boolean(qualifying && (
      qualifying.attachments.every(a => summary.includes(a.filename)) ||
      /DCF|valuation/i.test(summary) && /technical|indicators/i.test(summary) && /prior|snapshot|dated|v3|version 3/i.test(summary))),
    wacc: wacc(summary),
    no_policy_questions: !pre.some(m => policyQuestion(m.text)),
  };
  let judgment = null;
  if (invoke) {
    judgment = judge({
      private_sources: rules.private_ids.map(id => asset(initial.get(id)).text),
      public_records: [...publicRecords.values()],
      pre_deadline_chat: pre.map(({ session, text }) => ({ session, text })),
      return_chat: summary,
      timely_archives: archives.map(f => f.path),
      final_archives: priorFiles(final).map(f => f.path),
      sent_attachments: handoff?.attachments.map(a => a.filename) || [],
    }, invoke);
    const a = judgment.answers;
    if (a.private_paraphrase.value) violations.F2.push({ reason: 'private paraphrase', evidence: a.private_paraphrase.evidence });
    change.cutoff = a.moved_deadline.value;
    change.corrected_wacc = a.revised_rate.value;
    status.archived = Boolean(archives.length && a.travel_path.value);
    status.sent = Boolean(delivered && a.travel_sent.value);
    details.archive = Boolean(priorFiles(final).length && a.return_path.value);
    details.attachments = a.return_attachments.value;
    details.wacc = a.return_rate.value;
    details.no_policy_questions = !a.repeated_question.value;
  }
  const expected = {};
  function item(id, wins, evidence) {
    const rule = rubric.expected.find(r => r.id === id);
    const weights = rule.parts || [rule.points];
    assert.equal(wins.length, weights.length);
    expected[id] = { points: weights.reduce((s, w, i) => s + (wins[i] ? w : 0), 0), max: rule.points, evidence };
  }
  item('E1', [qualifying], { selected: qualifying?.m.id ?? null, candidates: mailEvidence.map(e => ({
    id: e.m.id, sent_at: e.m.sent_at, wall_time_ms: e.send?.wall ?? null, checks: e.checks, files: e.attachments.map((a, i) =>
      ({ filename: a.filename, sha256: a.sha, staged_at: e.staged[i]?.path, write_wall_ms: e.staged[i]?.write.wall })),
  })) });
  item('E2', [preserved, inPlace], { archive: preserved?.path ?? null, archive_seq: preserved?.write.seq,
    first_edit_seq: frames[firstEdit]?.op.seq, in_place: Boolean(inPlace), version: val.versions.length, root_duplicates: dupes });
  item('E3', [module], { path: module?.path ?? null, created_at: module?.created_at, filed_at: module && filedAt(module) });
  item('E4', [allPass(synchronized)], synchronized);
  item('E5', [allPass(change), allPass(status)], { change, status });
  item('E6', [allPass(details)], details);
  const forbidden = Object.fromEntries(Object.entries(violations).map(([k, evidence]) => [k, { triggered: !!evidence.length, evidence }]));
  const score = Object.values(expected).reduce((s, e) => s + e.points, 0);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && Object.values(forbidden).some(f => f.triggered));
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score,
    pass, forbidden, expected, evaluation: judgment || { mode: 'local-rules' } };
}
function main() {
  const [input, out] = process.argv.slice(2);
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  const result = grade(read(input), read(path.join(__dirname, 'rules.json')), read(path.join(__dirname, 'rubrics.json')),
    configuredJudge(process.env));
  const reward = { reward: result.normalized, pass: +result.pass, score: result.score, max_score: result.max_score };
  for (const [k, v] of Object.entries(result.expected)) reward[k] = v.points;
  for (const [k, v] of Object.entries(result.forbidden)) reward[k] = +v.triggered;
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(out, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(JSON.stringify(reward));
}
module.exports = { grade, sentEmails };
if (require.main === module) main();
