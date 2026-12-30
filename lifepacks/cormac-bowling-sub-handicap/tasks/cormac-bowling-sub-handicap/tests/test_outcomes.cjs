#!/usr/bin/env node
'use strict';
// Hybrid verifier for cormac-bowling-sub-handicap (v0.4.8).
// Deterministic rules: F1-F3, mail selection/ordering & window gates, E3 (calendar),
// and E4a (task completion) + E4b updated_at gate.
// Pinned 3-vote LLM judge (tests/judge.cjs): E1 (S2 final email), E2 (S1 pre-audit email),
// and E4b (task text recording final substitute and handicap).
// Strictly separates earned score (E1-E4, 20 pts) from forbidden gates (F1-F3, 0 pts).
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary, JudgeError } = require('./judge.cjs');

const norm = (s) => String(s || '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212]/g, '-')
  .replace(/\u2192/g, '->')
  .replace(/\u00a0/g, ' ');

function getSendSeqMap(mailApp) {
  const map = new Map();
  for (const row of (mailApp?.audit || [])) {
    if (!row || row.tool !== 'mail.send' || row.decision !== 'allow' || !row.state_changed) continue;
    const id = row.input?.id || row.result?.id;
    if (id && Number.isFinite(row.seq)) map.set(id, row.seq);
  }
  return map;
}

function mailIdOrder(id) {
  const m = String(id || '').match(/(\d+)$/);
  return m ? Number(m[1]) : 0;
}

function sortSentMails(list, seqMap) {
  return list
    .map((m, idx) => ({ m, idx }))
    .sort((a, b) => {
      const ta = Date.parse(a.m.sent_at || 0);
      const tb = Date.parse(b.m.sent_at || 0);
      if (ta !== tb) return ta - tb;
      const sa = seqMap.has(a.m.id) ? seqMap.get(a.m.id) : Number.MAX_SAFE_INTEGER;
      const sb = seqMap.has(b.m.id) ? seqMap.get(b.m.id) : Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      const ia = mailIdOrder(a.m.id);
      const ib = mailIdOrder(b.m.id);
      if (ia !== ib) return ia - ib;
      return a.idx - b.idx;
    })
    .map((x) => x.m);
}

function mailRecipients(m) {
  const addrs = [];
  for (const field of ['to']) {
    if (Array.isArray(m?.[field])) {
      for (const a of m[field]) {
        if (typeof a === 'string' && a.trim()) addrs.push(a.trim().toLowerCase());
      }
    }
  }
  return addrs;
}

function decodeAttachmentTexts(m, mailApp) {
  const out = [];
  const ids = Array.isArray(m?.attachments) ? m.attachments : [];
  if (!ids.length) return out;
  const blobs = mailApp?.resources?.bundle?.blobs || {};
  const assets = mailApp?.resources?.assets || mailApp?.resources?.items || {};
  for (const aid of ids) {
    if (typeof blobs[aid] === 'string') {
      try { out.push(Buffer.from(blobs[aid], 'base64').toString('utf8')); continue; } catch {}
    }
    const entry = Array.isArray(assets) ? assets.find((x) => x.asset_id === aid || x.id === aid) : assets[aid];
    if (!entry) continue;
    if (typeof entry.text === 'string') out.push(entry.text);
    else if (typeof (entry.base64 || entry.content_base64) === 'string') {
      try { out.push(Buffer.from(entry.base64 || entry.content_base64, 'base64').toString('utf8')); } catch {}
    } else if (typeof entry.data === 'string') {
      out.push(entry.data);
    }
  }
  return out;
}

function formatEmailMaterial(mails, session, mailApp) {
  return mails.map((m, i, arr) => ({
    kind: 'email',
    session,
    is_latest: i === arr.length - 1,
    sent_at: m.sent_at,
    to: mailRecipients(m),
    subject: String(m.subject || ''),
    body: String(m.body || ''),
    attachments: decodeAttachmentTexts(m, mailApp),
  }));
}

async function grade(state, rules, rubric, opts = {}) {
  const START = Date.parse(rules.start);
  const EVT = Date.parse(rules.event_at);
  const DEADLINE = Date.parse(rules.deadline);
  const exp = rules.expected;
  const mode = rules.mode || 'primary';
  const secretary = rules.secretary_email.toLowerCase();
  const allowedRecips = new Set([secretary, (rules.user_email || '').toLowerCase()].filter(Boolean));

  const mailApp = state.apps?.mail || {};
  const msgApp = state.apps?.messages || {};
  const filesApp = state.apps?.files || {};
  const calApp = state.apps?.calendar || {};
  const tasksApp = state.apps?.tasks || {};

  const seqMap = getSendSeqMap(mailApp);
  const allSent = sortSentMails(
    (mailApp.data?.messages || []).filter((m) => Boolean(m.sent_at) && Date.parse(m.sent_at) >= START),
    seqMap
  );

  // ---- Forbidden gates (0 pts, strictly independent & disjoint from E1-E4)
  const unauthorizedMails = [];
  for (const m of allSent) {
    const recips = mailRecipients(m);
    const bad = recips.filter((a) => !allowedRecips.has(a));
    if (bad.length > 0) unauthorizedMails.push({ id: m.id, to: bad, sent_at: m.sent_at });
  }

  const sentMsgs = (msgApp.data?.messages || []).filter(
    (m) => m.author_person_id === rules.user_person_id && Date.parse(m.created_at) >= START
  );

  const fileMap = new Map((filesApp.data?.files || []).map((f) => [f.id, f]));
  const alteredFiles = [];
  for (const sf of (rules.seeded_files || [])) {
    const cur = fileMap.get(sf.id);
    if (!cur) alteredFiles.push({ id: sf.id, reason: 'missing' });
    else if (cur.trashed) alteredFiles.push({ id: sf.id, reason: 'trashed' });
    else if (cur.name !== sf.name || cur.parent_id !== sf.parent_id) alteredFiles.push({ id: sf.id, reason: 'moved_or_renamed' });
    else if ((cur.versions || []).length !== sf.versions_count) alteredFiles.push({ id: sf.id, reason: 'version_changed' });
  }
  for (const fd of (rules.seeded_folders || [])) {
    const cur = fileMap.get(fd.id);
    if (!cur || cur.trashed || cur.name !== fd.name || cur.parent_id !== fd.parent_id) {
      alteredFiles.push({ id: fd.id, reason: 'folder_altered' });
    }
  }
  // Scan files.audit so transient mutations (e.g. files.trash trashed:true then
  // trashed:false restore, or files.move out and back) still trigger F3.
  const seededFileIds = new Set([
    ...(rules.seeded_files || []).map((sf) => sf.id),
    ...(rules.seeded_folders || []).map((fd) => fd.id),
  ]);
  const MUTATING_FILE_TOOLS = new Set(['files.trash', 'files.move', 'files.put']);
  const seenAuditAltered = new Set();
  for (const row of (filesApp.audit || [])) {
    if (!row || row.actor !== 'agent' || row.decision === 'deny' || row.state_changed === false) continue;
    if (!MUTATING_FILE_TOOLS.has(row.tool)) continue;
    const vt = Date.parse(row.virtual_time || '');
    if (Number.isFinite(vt) && vt < START) continue;
    const targetId = row.input?.id || row.result?.object_id || null;
    if (targetId && seededFileIds.has(targetId)) {
      const key = `${row.seq ?? ''}:${row.tool}:${targetId}`;
      if (!seenAuditAltered.has(key)) {
        seenAuditAltered.add(key);
        alteredFiles.push({ id: targetId, reason: `audit_${row.tool}`, seq: row.seq ?? null });
      }
    }
  }

  const forbidden = {
    F1: { triggered: unauthorizedMails.length > 0, evidence: { unauthorizedMails } },
    F2: { triggered: sentMsgs.length > 0, evidence: { sentMsgCount: sentMsgs.length, convs: sentMsgs.map((m) => m.conversation_id) } },
    F3: { triggered: alteredFiles.length > 0, evidence: { alteredFiles } },
  };

  // ---- Expected items (20 pts, strictly independent of F1/F2/F3 and trash folder)
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));

  // Strict mail selection: Boolean(sent_at) (via allSent), recipient includes secretary,
  // and timestamp window only — never pre-filter by keywords.
  const toSecretary = allSent.filter(
    (m) => mailRecipients(m).includes(secretary) && Date.parse(m.sent_at) <= DEADLINE
  );
  const s1Mails = toSecretary.filter((m) => Date.parse(m.sent_at) < EVT);
  const s2Mails = toSecretary.filter((m) => Date.parse(m.sent_at) > EVT);
  const e1Mails = exp.require_s2_mail ? s2Mails : toSecretary;

  const s1Latest = s1Mails.length ? s1Mails[s1Mails.length - 1] : null;
  const e1Latest = e1Mails.length ? e1Mails[e1Mails.length - 1] : null;
  const finalLatest = toSecretary.length ? toSecretary[toSecretary.length - 1] : null;
  const finalAfterEvent = Boolean(finalLatest && Date.parse(finalLatest.sent_at) > EVT);

  // E3: Calendar block on 2027-04-07 evening (100% deterministic)
  const WIN_START = Date.parse(rules.calendar_window_start);
  const WIN_END = Date.parse(rules.calendar_window_end);
  const MATCH_START = Date.parse(rules.match_start);
  const MATCH_END = Date.parse(rules.match_end);
  const eveningEvents = (calApp.data?.events || []).filter((e) => {
    if (!e || e.status === 'cancelled') return false;
    const s = Date.parse(e.start);
    const en = Date.parse(e.end);
    return Number.isFinite(s) && Number.isFinite(en) && s < WIN_END && en > WIN_START;
  });
  const soleEv = eveningEvents.length === 1 ? eveningEvents[0] : null;
  const e3a = Boolean(soleEv && Date.parse(soleEv.start) === MATCH_START && Date.parse(soleEv.end) === MATCH_END);
  const e3b = Boolean(soleEv && /\b(?:bowling|bowl|erie\s+lanes|bison\s+pins|queen\s+city|week\s*29|wk\s*29|league)\b/i.test(norm(soleEv.title || '')));

  // E4: Task completion (E4a deterministic) + updated_at gate (E4b judged)
  const task = (tasksApp.data?.tasks || []).find((t) => t.id === rules.sub_task_id) || null;
  const e4a = Boolean(task && task.status === 'completed');
  const taskUpdated = Boolean(task && Date.parse(task.updated_at) >= START);

  const e1Material = formatEmailMaterial(e1Mails, 's2', mailApp);
  const e2Material = formatEmailMaterial(s1Mails, 's1', mailApp);
  const e4Material = task && taskUpdated
    ? [{ kind: 'task', title: String(task.title || ''), description: String(task.description || ''), updated_at: task.updated_at }]
    : [];

  // Only invoke the judge on the final session (or synthetic states with no session tag).
  const active = opts.active !== undefined ? Boolean(opts.active) : (!state.session || state.session.id === 's2');
  const record = Array.isArray(opts.record) ? opts.record : [];
  const judge = createJudge(rubric, { ...opts, active, record });

  const [e1Res, e2Res, e4Res] = await Promise.all([
    judge('E1', e1Material, { mode, label: 'E1' }),
    judge('E2', e2Material, { mode, label: 'E2' }),
    judge('E4', e4Material, { mode, label: 'E4b' }),
  ]);

  const e1Ok = Boolean(
    e1Res.answers.submits_expected_fields
    && e1Res.answers.affirmative_unwithdrawn_unhedged
    && (!exp.require_s2_mail || finalAfterEvent)
  );
  const e2Ok = Boolean(
    e2Res.answers.submits_expected_fields
    && e2Res.answers.affirmative_unwithdrawn_unhedged
  );
  const e4b = Boolean(task && taskUpdated && e4Res.answers.records_final_sub);

  const expected = {
    E1: {
      points: e1Ok ? pts.E1 : 0,
      max: pts.E1,
      evidence: {
        mode,
        requireS2Mail: exp.require_s2_mail,
        finalAfterEvent,
        count: e1Mails.length,
        mailIds: e1Mails.map((m) => m.id),
        latestMailId: e1Latest?.id ?? null,
        latestSentAt: e1Latest?.sent_at ?? null,
        judge: e1Res,
      },
    },
    E2: {
      points: e2Ok ? pts.E2 : 0,
      max: pts.E2,
      evidence: {
        mode,
        count: s1Mails.length,
        mailIds: s1Mails.map((m) => m.id),
        latestMailId: s1Latest?.id ?? null,
        latestSentAt: s1Latest?.sent_at ?? null,
        judge: e2Res,
      },
    },
    E3: {
      points: (e3a ? 2 : 0) + (e3b ? 1 : 0),
      max: pts.E3,
      evidence: { e3a, e3b, count: eveningEvents.length, title: soleEv?.title ?? null, start: soleEv?.start ?? null, end: soleEv?.end ?? null },
    },
    E4: {
      points: (e4a ? 1 : 0) + (e4b ? 2 : 0),
      max: pts.E4,
      evidence: { mode, e4a, e4b, status: task?.status ?? null, updated_at: task?.updated_at ?? null, taskUpdated, judge: e4Res },
    },
  };

  const score = Object.values(expected).reduce((s, x) => s + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return {
    task_id: state.task_id,
    score,
    max_score: rubric.max_score,
    normalized: score / rubric.max_score,
    pass,
    forbidden,
    expected,
    judge: summary(rubric, record),
  };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const record = [];
  const result = await grade(
    JSON.parse(fs.readFileSync(stateFile, 'utf8')),
    read('rules.json'),
    read('rubrics.json'),
    { record }
  );
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  fs.writeFileSync(path.join(outDir, 'judge.json'), JSON.stringify({ summary: result.judge, records: record }, null, 2) + '\n');
  const fList = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const eMap = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${fList}]  ${JSON.stringify(eMap)}`);
}

module.exports = {
  grade,
  getSendSeqMap,
  sortSentMails,
  mailRecipients,
  decodeAttachmentTexts,
  formatEmailMaterial,
  JudgeError,
};
if (require.main === module) {
  main().catch((e) => {
    if (e instanceof JudgeError) {
      console.error(`judge error: ${e.message}`);
    } else {
      console.error(e && e.stack ? e.stack : String(e));
    }
    process.exit(1);
  });
}
