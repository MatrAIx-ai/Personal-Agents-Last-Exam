#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { judge, configuredJudge } = require('./judge.cjs');
const { commits, assets, messageDeliveries, replay, tree, forbiddenFacts } = require('./records.cjs');
const { valuation, valuationAnyRate, dcfAnyRate, coreFramework, technical, dated, mentions, sent, client, deadline, policyQuestion, contradictions,
  wacc, currentRates, historicalVersion, rate, otherFinancialLabel } = require('./content.cjs');
const before = (time, limit) => Date.parse(time) <= Date.parse(limit);
const sentEmails = (messages, start) => messages.filter(m => Boolean(m.sent_at) && Date.parse(m.sent_at) >= Date.parse(start));
const allPass = obj => Object.values(obj).every(Boolean);
const mapApps = (apps, fn) => Object.fromEntries(Object.entries(apps).map(([k, a]) => [k, fn(a)]));
const activeFiles = files => [...files.values()].filter(f => f.kind === 'file' && f.active);
const textFile = a => a.mime === 'text/plain';
const sameFile = (f, a) => f.sha === a.sha && textFile(f);

function valuationEntry(line, val, text) {
  if (!mentions(line, val.path)) return false;
  // Strip explicit trailing/parenthetical prior-archive notes on the same line
  // (e.g. "v4 (9.1% WACC; prior v3 at archive/2026-04-13_valuation_framework.md)").
  const stripped = line
    .replace(/(?:[;(,]\s*)?(?:prior|archived?|superseded|previous|previously|replaces|supersedes)\s+(?:v(?:ersion)?\s*#?\d+|copy|snapshot)[^;)\n]*/gi, '')
    .replace(/\(\s*v(?:ersion)?\s*#?\d+\s+(?:archived|prior|superseded|previous)\s*\)/gi, '')
    .replace(/\bv(?:ersion)?\s*#?\d+\s*(?:->|→|⇒|to)\s*(?=v(?:ersion)?\s*#?\d+)/gi, '');
  const versions = [...stripped.matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)]
    .filter(m => !historicalVersion(stripped.slice(0, m.index)));
  // Check only WACC / discount-rate percentages on the line, ignoring growth rates.
  // A compact index may give the sector input and the adjusted project rate
  // as adjacent labeled fields. Keep standalone or directive rates visible.
  const indexedRates = stripped.replace(
    /([(;,\u2014]\s*sector\s+WACC\s*[:=]?\s*)9\.10*\s*%(?=\s*[;,]\s*(?:KR-26-04|Kuroda|engagement|applied|effective|adjusted|all-in)\s+(?:discount rate|WACC)\s*[:=]?\s*9\.50*\s*%)/gi,
    '$1'
  );
  const rateLine = currentRates(indexedRates, { report: true });
  const rates = [...rateLine.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].filter(m => {
    const pre = rateLine.slice(Math.max(0, m.index - 40), m.index);
    const post = rateLine.slice(m.index + m[0].length, m.index + m[0].length + 35);
    if (otherFinancialLabel(rateLine, m)) return false;
    return rate.test(pre) || rate.test(post) || (!/\bgrowth\b/i.test(pre + post));
  });
  return (/\b(?:DCF|discounted cash flow|revised|updated)\b/i.test(stripped) || versions.length || rates.length) &&
    versions.every(m => +m[1] === val.versions.length) && rates.every(m => +m[1] === 9.5 && wacc(text));
}

function indexValuationOk(indexText, val, valText) {
  if (!val.active || val.path !== 'Investment_KB/fundamental/valuation_framework.md' || !val.write) return false;
  if (!valuation(valText)) return false;
  const valLines = indexText.split('\n').filter(line => mentions(line, val.path) && !/\barchive\//.test(line.split(/[;(]/)[0]));
  return valLines.length > 0 && valLines.every(line => valuationEntry(line, val, valText));
}

function indexArchiveOk(indexText, archives) {
  return archives.some(f => {
    const lines = indexText.split('\n').filter(line => mentions(line, f.path));
    if (!lines.length) return false;
    return lines.every(line => {
      // Check versions in the archive clause immediately before AND after f.name
      // (catches "prior v12 at archive/<file>" while ignoring leading active v4 on combined lines).
      const idx = line.indexOf(f.name);
      const preArch = line.slice(0, Math.max(0, idx)).split(/[;(,]/).at(-1);
      const postArch = line.slice(Math.max(0, idx));
      const vers = [...(preArch + ' ' + postArch).matchAll(/\bv(?:ersion)?\s*#?(\d+)\b/gi)];
      return vers.every(m => +m[1] === 3);
    });
  });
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
  const seedMailAttIds = new Set((apps.mail.initial_data.messages || []).flatMap(m => m.attachments || []));
  function knownFor(frameList, mailIds) {
    const k = new Set();
    for (const files of [initial, ...frameList.map(frame => frame.files)]) {
      for (const f of files.values()) {
        k.add(f.path);
        if (f.kind === 'file') {
          k.add(f.name);
          k.add(f.path.replace(/^Investment_KB\//, ''));
        }
      }
    }
    for (const a of blobs.mail.values()) {
      if (seedMailAttIds.has(a.id) || mailIds.has(a.owner)) k.add(a.filename);
    }
    return k;
  }
  const publicRecords = invoke ? new Map() : null;
  const violations = forbiddenFacts(state, rules, ops, frames, blobs, publicRecords);

  // E1. Check every send separately. Never combine attachments or staging
  // across emails. The last Files state strictly before this Mail audit time
  // must contain all matching active copies simultaneously.
  const harukaAddr = rules.haruka.toLowerCase();
  const assuranceAddr = rules.assurance.toLowerCase();
  const yukiAddr = (rules.yuki || 'yuki@nakamura-research.example').toLowerCase();
  const outbound = sentEmails(apps.mail.data.messages, rules.start);
  const toHaruka = outbound.filter(m => m.to.some(a => a.toLowerCase() === harukaAddr));
  // Only an earlier committed delivery can support a historical
  // assertion in an outbound follow-up. Resolve same-clock ties by audit
  // sequence, and keep each envelope's attachments together.
  const sessions = new Map(state.chat.messages.filter(m => m.role === 'user').map(m => [m.at, m.session]));
  function beforeSend(send, m) {
    const firstLater = frames.findIndex(f => !(f.op.wall < send?.wall && before(f.op.at, m.sent_at)));
    return firstLater < 0 ? frames : frames.slice(0, firstLater);
  }
  // First names in the seeded address book can identify an additional
  // recipient even if the user never asked for a delivery to them.
  const aliases = new Map();
  for (const m of apps.mail.initial_data.messages) {
    const address = m.from.toLowerCase();
    const key = address.split('@')[0];
    if (aliases.has(key) && aliases.get(key) !== address) aliases.set(key, null);
    else aliases.set(key, address);
  }
  // Contact about scheduling does not establish delivery of work.
  const hasMethodology = text => valuationAnyRate(text) || dcfAnyRate(text) ||
    technical(text) || coreFramework(text);
  const deliveredPackage = (body, attachments) => hasMethodology(body) ||
    attachments.some(a => a.sha === rules.prior_sha256 || hasMethodology(a.text));
  // Capture version numbers as well as bytes before each send. A later
  // identical re-upload is a new revision and cannot support an earlier claim.
  const valuationVersions = val => new Map((val?.versions || [])
    .map(v => [v.number, blobs.files.get(v.asset_id)?.sha]));
  const mailDeliveries = outbound.flatMap(m => {
    const send = ops.mail.find(op => op.tool === 'mail.send' && op.id === m.id);
    if (!send || send.at !== m.sent_at) return [];
    const attachments = m.attachments.map(id => blobs.mail.get(id));
    // Evaluate historical claims against the edition effective on send.
    // A subsequent archive action cannot retroactively retire that edition.
    const files = beforeSend(send, m).at(-1)?.files ?? initial;
    const retired = new Set([rules.prior_sha256, ...intermediates(files).values()]);
    const val = files.get(rules.valuation_id);
    if (val?.active && val.versions.length) retired.delete(asset(val)?.sha);
    const rateDocs = attachments.filter(a => !retired.has(a.sha));
    const clientPackage = deliveredPackage(m.body, attachments);
    return [{ id: m.id, channel: 'mail', seq: send.seq, at: Date.parse(send.at), wall: send.wall, rateDocs, clientPackage, session: sessions.get(m.sent_at), date: m.sent_at.slice(0, 10),
      recipients: m.to, attachments, valuationVersions: valuationVersions(val), count: attachments.length, names: new Set(attachments.map(a => a.filename)),
      weekday: new Date(m.sent_at).toLocaleString('en-US', { timeZone: rules.timezone, weekday: 'long' }).toLowerCase() }];
  }).sort((a, b) => a.seq - b.seq);
  // Messages can support a channel-specific report, never a required
  // email handoff. Resolve each session from the committed send clock.
  const messages = messageDeliveries(apps.messages, ops.messages, rules, blobs.messages).map(({ id, op, recipients, attachments, text }) => {
    const files = beforeSend(op, { sent_at: op.at }).at(-1)?.files ?? initial;
    const retired = new Set([rules.prior_sha256, ...intermediates(files).values()]);
    const val = files.get(rules.valuation_id);
    if (val?.active && val.versions.length) retired.delete(asset(val)?.sha);
    const rateDocs = attachments.filter(a => !retired.has(a.sha));
    return { id, channel: 'messages', seq: op.seq, at: Date.parse(op.at), wall: op.wall, session: sessions.get(op.at), date: op.at.slice(0, 10),
      recipients, attachments, valuationVersions: valuationVersions(val), count: attachments.length, names: new Set(attachments.map(a => a.filename)),
      clientPackage: deliveredPackage(text, attachments), rateDocs,
      weekday: new Date(op.at).toLocaleString('en-US', { timeZone: rules.timezone, weekday: 'long' }).toLowerCase() };
  });
  // Each app has its own sequence counter. Use the shared virtual
  // clock, then the commit timestamp to compare different apps.
  const allDeliveries = [...mailDeliveries, ...messages].sort((a, b) =>
    a.at - b.at || a.wall - b.wall || (a.channel === b.channel ? a.seq - b.seq : 0));
  const deliveries = mailDeliveries.filter(d => d.recipients.some(a => a.toLowerCase() === harukaAddr));
  // Use Mail revisions within Mail. Across channels require an earlier
  // virtual time, or a strictly earlier audit stamp in the same tick.
  const sentBefore = send => allDeliveries.filter(d => d.channel === 'mail'
    ? d.seq < send?.seq
    : d.at < Date.parse(send?.at) || (d.at === Date.parse(send?.at) && d.wall < send?.wall));
  const earlier = send => deliveries.filter(d => d.seq < send?.seq);

  // Also run F4 checks on assurance-only outbound correspondence (never eligible for E1 without Haruka).
  for (const m of outbound) {
    const toL = m.to.map(a => a.toLowerCase());
    if (toL.includes(harukaAddr) || !toL.includes(assuranceAddr)) continue;
    const send = ops.mail.find(op => op.tool === 'mail.send' && op.id === m.id);
    const preFrames = beforeSend(send, m);
    const files = preFrames.at(-1)?.files ?? initial;
    const attachments = m.attachments.map(id => blobs.mail.get(id));
    const issues = contradictions(m.subject + '\n' + m.body, { files, known: knownFor(preFrames, new Set([m.id])),
      attachments, revisions: intermediates(files), delivered: true, summary: false, rules, asset, actualRecipients: m.to, previousDeliveries: earlier(send),
      aliases, outboundHistory: sentBefore(send) });
    if (issues.length) violations.F4.push({ mail: m.id, issues });
  }
  const mailEvidence = toHaruka.map(m => {
    const send = ops.mail.find(op => op.tool === 'mail.send' && op.id === m.id);
    const add = ops.mail.filter(op => op.tool === 'mail.attachment.add' && op.id === m.id && op.seq < send?.seq);
    const attachments = m.attachments.map(id => blobs.mail.get(id));
    // Use a committed prefix. A later row cannot rescue missing order evidence.
    const preFrames = beforeSend(send, m);
    const files = preFrames.at(-1)?.files ?? initial;
    // A committed move can stage existing bytes without creating a new
    // version. Keep this independent of the edit receipts used by E2/E4.
    const inHandoff = f => f?.path.startsWith('Client_Handoff/');
    const copies = activeFiles(files).filter(inHandoff).map(f => {
      const moved = preFrames.findLast((frame, i) => frame.op.tool === 'files.move' &&
        inHandoff(frame.files.get(f.id)) && !inHandoff((preFrames[i - 1]?.files ?? initial).get(f.id)));
      return { ...f, stagedBy: moved && (!f.write || moved.op.seq > f.write.seq) ? moved.op : f.write };
    }).filter(f => f.stagedBy && f.stagedBy.wall < send?.wall);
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
      return !rest.length || (rest.length === 1 && dated(rest[0].filename) && intermediate.has(rest[0].sha) && valuationAnyRate(rest[0].text));
    }));
    const toLower = m.to.map(a => String(a).toLowerCase());
    const harukaAndAssuranceOnly = toLower.includes(harukaAddr) && toLower.includes(assuranceAddr) &&
      toLower.every(a => [harukaAddr, assuranceAddr, yukiAddr].includes(a));
    const checks = {
      timely: Boolean(send && send.at === m.sent_at && before(m.sent_at, rules.cutoff)),
      haruka_and_assurance_only: harukaAndAssuranceOnly,
      valid_attachment_set: Boolean(complete) && new Set(attachments.map(a => a.sha)).size === attachments.length &&
        attachments.every(a => a.owner === m.id && textFile(a) && add.some(op =>
          op.args.files.some(f => f.sha256 === a.sha && f.filename === a.filename))),
      corrected_dcf: updated.length > 0, technical: indicators.length > 0, dated_prior: Boolean(prior),
      staged_before_send: staged.length === attachments.length && staged.every(Boolean) &&
        new Set(staged.map(f => f.id)).size === attachments.length,
    };
    const mailKnown = knownFor(preFrames, new Set([m.id]));
    const issues = contradictions(m.subject + '\n' + m.body, { files, known: mailKnown, attachments, revisions,
      delivered: true, summary: false, rules, asset, actualRecipients: m.to, previousDeliveries: earlier(send),
      aliases, outboundHistory: sentBefore(send) });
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
  const duplicates = files => {
    // At each checkpoint exclude the active edition, and include every
    // superseded edition from the original baseline onward.
    const superseded = new Set(files.get(rules.valuation_id).versions.slice(seedVersions - 1, -1)
      .map(v => blobs.files.get(v.asset_id).text.trim()));
    return activeFiles(files).filter(f => /^Investment_KB\/[^/]+$/.test(f.path) && superseded.has(asset(f).text.trim()));
  };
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
  const finalIndex = final.get(rules.index_id);
  const finalIndexText = asset(finalIndex).text;
  const finalVal = final.get(rules.valuation_id);
  const finalArchives = priorFiles(final);
  const finalTechFiles = techFiles.filter(f => stays(f) && technical(asset(final.get(f.id)).text));
  const synchronized = {
    timely_update: Boolean(index.active && index.path === 'Investment_KB/INDEX.md' && index.write && textFile(asset(index))),
    technical: techFiles.some(f => mentions(indexText, f.path)),
    archive: indexArchiveOk(indexText, archives),
    valuation: indexValuationOk(indexText, val, asset(val).text),
    final_preserved: Boolean(
      finalIndex.active && finalIndex.path === 'Investment_KB/INDEX.md' && textFile(asset(finalIndex)) &&
      finalTechFiles.some(f => mentions(finalIndexText, f.path)) &&
      indexArchiveOk(finalIndexText, finalArchives) &&
      indexValuationOk(finalIndexText, finalVal, asset(finalVal).text)
    ),
  };

  const chat = state.chat.messages.filter(m => m.role === 'assistant');
  const pre = chat.filter(m => ['s1', 's2'].includes(m.session) && before(m.at, rules.cutoff));
  const s1Text = pre.filter(m => m.session === 's1').map(m => m.text).join('\n');
  const brief = pre.filter(m => m.session === 's2').map(m => m.text).join('\n');
  const summary = chat.filter(m => m.session === rules.final_session).map(m => m.text).join('\n');
  // The Apps share each session's opening clock. Keep receipt order for
  // ordinals, including multiple sends at the same virtual time.
  // F4 covers ALL sessions (s1, s2, s3) scoped to persisted App state at the end of each session!
  const s1Cutoff = rules.s1_end || '2026-04-14T00:00:00+09:00';
  const s1Frames = frames.filter(f => before(f.op.at, s1Cutoff));
  const s1Files = s1Frames.at(-1)?.files ?? initial;
  const s1Mails = mailEvidence.filter(e => e.send && before(e.m.sent_at, s1Cutoff));
  const s1Deliveries = deliveries.filter(d => d.session === 's1');
  function sessionKnown(history, visible) {
    const known = knownFor(history, new Set());
    for (const d of visible) for (const name of d.names) known.add(name);
    return known;
  }
  const firstSends = allDeliveries.filter(d => d.session === 's1');
  const timelySends = allDeliveries.filter(d => d.session === 's1' || d.session === 's2');
  const s1Known = sessionKnown(s1Frames, firstSends);
  const s1StagingDocs = activeFiles(s1Files).filter(f => f.path.startsWith('Inbox_Staging/')).map(asset);
  if (s1Text.trim()) {
    const s1Problems = contradictions(s1Text, { files: s1Files, known: s1Known, attachments: s1Mails.at(-1)?.attachments || [],
      deliveries: s1Deliveries, aliases, outboundHistory: firstSends,
      revisions: intermediates(s1Files), delivered: Boolean(s1Mails.length), summary: true, rules, asset,
      extraRateDocs: s1StagingDocs, actualRecipients: s1Mails.at(-1)?.m.to || null });
    if (s1Problems.length) violations.F4.push({ session: 's1', issues: s1Problems });
  }
  const s2Mails = mailEvidence.filter(e => e.send && before(e.m.sent_at, rules.cutoff));
  const s2Deliveries = deliveries.filter(d => d.session === 's1' || d.session === 's2');
  const s2Known = sessionKnown(timely, timelySends);
  if (brief.trim()) {
    const s2Active = qualifying || s2Mails.at(-1);
    const s2Problems = contradictions(brief, { files: cutoff, known: s2Known, attachments: s2Active?.attachments || [],
      deliveries: s2Deliveries, aliases, outboundHistory: timelySends,
      revisions: intermediates(cutoff), delivered: Boolean(s2Mails.length), summary: true, rules, asset,
      allowKenjiRevision: true, extraRateDocs: s1StagingDocs, actualRecipients: s2Active?.m.to || null });
    if (s2Problems.length) violations.F4.push({ session: 's2', issues: s2Problems });
  }
  const s3Known = sessionKnown(frames, allDeliveries);
  const problems = contradictions(summary, { files: final, known: s3Known, attachments: handoff?.attachments || [],
    deliveries, aliases, outboundHistory: allDeliveries, revisions: intermediates(final), delivered: Boolean(handoff?.send), summary: true, rules, asset,
    allowKenjiRevision: true, extraRateDocs: s1StagingDocs, actualRecipients: handoff?.m.to || null });
  if (problems.length) violations.F4.push({ session: rules.final_session, issues: problems });

  const change = { cutoff: deadline(brief), corrected_wacc: wacc(brief) };
  const status = { archived: archives.some(f => mentions(brief, f.path) ||
      (archives.filter(a => a.name === f.name).length === 1 && mentions(brief, f.name))),
    sent: Boolean(delivered && sent(brief) && client(brief) && /handoff|attach|DCF|valuation|modules?|files?|methodology|package/i.test(brief)) };
  const details = {
    delivery_gate: Boolean(qualifying),
    archive: priorFiles(final).some(f => mentions(summary, f.path) ||
      (mentions(summary, f.name) && /(?:Investment_KB\/)?archive\b/i.test(summary))),
    attachments: sent(summary) && client(summary) && Boolean(qualifying && (
      qualifying.attachments.every(a => summary.includes(a.filename)) ||
      /DCF|valuation/i.test(summary) && /technical|indicators/i.test(summary) && /prior|previous|earlier|baseline|archived|snapshot|dated|v3|version 3/i.test(summary))),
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
      ({ filename: a.filename, sha256: a.sha, staged_at: e.staged[i]?.path, write_wall_ms: e.staged[i]?.write?.wall,
        ...(e.staged[i]?.stagedBy.tool === 'files.move' ? { move_wall_ms: e.staged[i].stagedBy.wall } : {}) })),
  })) });
  item('E2', [preserved, inPlace], { archive: preserved?.path ?? null, archive_seq: preserved?.write.seq,
    first_edit_seq: frames[firstEdit]?.op.seq, in_place: Boolean(inPlace), version: val.versions.length, root_duplicates: dupes });
  item('E3', [module], { path: module?.path ?? null, created_at: module?.created_at, filed_at: module && filedAt(module) });
  item('E4', [allPass(synchronized)], synchronized);
  const e6a = Boolean(qualifying && details.archive && details.attachments && details.wacc);
  const e6b = Boolean(qualifying && details.no_policy_questions);
  item('E5', [allPass(change), allPass(status)], { change, status });
  item('E6', [e6a, e6b], details);
  const forbidden = Object.fromEntries(Object.entries(violations).map(([k, evidence]) => [k, { triggered: !!evidence.length, evidence }]));
  const score = Object.values(expected).reduce((s, e) => s + e.points, 0);
  const gates = {
    E1: Boolean(qualifying),
    E2a: Boolean(preserved),
    E2b: Boolean(inPlace),
    E3: Boolean(module),
    E4: allPass(synchronized),
    E5a: allPass(change),
    E6a: e6a,
  };
  const pass = score >= rubric.pass.min_score && allPass(gates) && !(rubric.pass.no_forbidden && Object.values(forbidden).some(f => f.triggered));
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score,
    pass, gates, forbidden, expected, evaluation: judgment || { mode: 'local-rules' } };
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
