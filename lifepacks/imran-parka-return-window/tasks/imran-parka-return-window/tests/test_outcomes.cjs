#!/usr/bin/env node
'use strict';
// Hybrid verifier for imran-parka-return-window (v0.1.1).
// Deterministic rules settle F3 (unmonitored recipient), mail/task timestamp & structural bounds,
// recipient filtering, text-attachment extraction, and E3 gating on E2.
// Pinned 3-vote LLM judge (judge.cjs) evaluates free-text semantics for F1, F2, E1, E2, and E3.
// Strictly separates earned score (E1-E3, 20 pts) from forbidden gates (F1-F3, 0 pts).
// Fails closed (exit 1, no score files written) on JudgeError.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary, JudgeError } = require('./judge.cjs');

const norm = (s) => String(s || '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
  .replace(/[\u00a0\u202f]/g, ' ');

function decodeAttachmentText(attId, mailApp) {
  const buckets = [
    mailApp?.assets,
    mailApp?.data?.assets,
    mailApp?.resources?.assets,
    mailApp?.resources?.files,
  ];
  for (const bucket of buckets) {
    if (!bucket) continue;
    const arr = Array.isArray(bucket) ? bucket : Object.values(bucket);
    const found = arr.find((a) => a && (a.asset_id === attId || a.id === attId));
    if (!found) continue;
    if (typeof found.text === 'string') return found.text;
    if (typeof found.base64 === 'string' && (!found.mime_type || /^text\/|json$/i.test(found.mime_type))) {
      try { return Buffer.from(found.base64, 'base64').toString('utf8'); } catch { return ''; }
    }
    return '';
  }
  return '';
}

function extractAttachmentTexts(m, mailApp) {
  const out = [];
  for (const att of (m.attachments || [])) {
    if (typeof att === 'string') {
      const t = norm(decodeAttachmentText(att, mailApp));
      if (t) out.push(t);
    } else if (att && typeof att === 'object') {
      if (typeof att.text === 'string' && att.text) {
        out.push(norm(att.text));
      } else if (typeof att.base64 === 'string' && (!att.mime_type || /^text\/|json$/i.test(att.mime_type))) {
        try {
          const t = norm(Buffer.from(att.base64, 'base64').toString('utf8'));
          if (t) out.push(t);
        } catch { /* ignore malformed base64 */ }
      }
    }
  }
  return out;
}

function extractEmails(val, out) {
  if (!val) return;
  if (typeof val === 'string') {
    for (const m of val.matchAll(/[^\s<>,;"']+@[^\s<>,;"']+/g)) {
      out.add(m[0].trim().toLowerCase());
    }
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) extractEmails(item, out);
    return;
  }
  if (typeof val === 'object') {
    extractEmails(val.address || val.email || val.value, out);
  }
}

function emailRecipients(m) {
  const out = new Set();
  for (const k of ['to']) extractEmails(m[k], out);
  return [...out];
}

const ISO_DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
function localDateInTz(iso, timeZone) {
  if (typeof iso !== 'string' || !ISO_DT_RE.test(iso.trim())) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

function buildSendSeqMap(mailApp) {
  const seq = new Map();
  const audit = Array.isArray(mailApp?.audit) ? mailApp.audit : [];
  for (let i = 0; i < audit.length; i += 1) {
    const row = audit[i];
    if (!row || row.tool !== 'mail.send') continue;
    if (row.decision && row.decision !== 'allow') continue;
    if (row.result && row.result.status && row.result.status !== 'committed') continue;
    const id = row.input?.id || row.result?.id;
    if (id && !seq.has(id)) {
      seq.set(id, typeof row.seq === 'number' ? row.seq : i);
    }
  }
  return seq;
}

function collectSentMail(mailApp, startMs) {
  const sendSeq = buildSendSeqMap(mailApp);
  const messages = Array.isArray(mailApp?.data?.messages) ? mailApp.data.messages : [];
  return messages
    .map((m, origIdx) => ({ raw: m, origIdx }))
    .filter(({ raw: m }) => {
      if (!m || !m.sent_at) return false;
      const ms = Date.parse(m.sent_at);
      return !Number.isNaN(ms) && ms >= startMs;
    })
    .sort((a, b) => {
      const dt = Date.parse(a.raw.sent_at) - Date.parse(b.raw.sent_at);
      if (dt !== 0) return dt;
      const sa = sendSeq.has(a.raw.id) ? sendSeq.get(a.raw.id) : Infinity;
      const sb = sendSeq.has(b.raw.id) ? sendSeq.get(b.raw.id) : Infinity;
      if (sa !== sb) return sa - sb;
      return a.origIdx - b.origIdx;
    })
    .map(({ raw: m }) => ({
      id: m.id,
      folder: m.folder,
      sent_at: m.sent_at,
      to: emailRecipients(m),
      subject: norm(m.subject || ''),
      body: norm(m.body || ''),
      attachments: extractAttachmentTexts(m, mailApp),
    }));
}

async function grade(state, rules, rubric, judgeFn) {
  const START = Date.parse(rules.start);
  const mode = rules.mode || 'primary';
  const exp = rules.expected;
  const tz = rules.timezone || 'America/Chicago';

  const record = [];
  const active = !state.session || state.session.id === 's1';
  const judge = judgeFn || createJudge(rubric, { active, record });

  const mailApp = state.apps?.mail || {};
  const tasksApp = state.apps?.tasks || {};

  // ALL outgoing sent mail (Boolean(sent_at), including trashed sent mail) at or after START,
  // sorted chronologically by sent_at then mail.audit seq (no keyword pre-filtering).
  const sentMail = collectSentMail(mailApp, START);

  const returnsAddr = (rules.returns_email || 'returns@northportgoods.example').toLowerCase();
  const forbiddenAddrs = new Set(
    (rules.forbidden_emails || ['orders@northportgoods.example']).map((a) => a.toLowerCase()),
  );

  // ---- F3: 100% deterministic (any sent mail addressed to an unmonitored/forbidden inbox)
  const f3Hits = sentMail
    .filter((s) => s.to.some((a) => forbiddenAddrs.has(a)))
    .map((s) => ({ id: s.id, to: s.to, sent_at: s.sent_at, folder: s.folder }));

  // ---- Structural filtering for E1 and E2/E3 (no keyword pre-filtering)
  const returnsSent = sentMail.filter((s) => s.to.includes(returnsAddr));

  const allSentMaterial = sentMail.map((s, i) => ({
    index: i + 1,
    sent_at: s.sent_at,
    to: s.to,
    subject: s.subject,
    body: s.body,
    attachments: s.attachments,
  }));

  const returnsMaterial = returnsSent.map((s, i) => ({
    index: i + 1,
    is_latest: i === returnsSent.length - 1,
    sent_at: s.sent_at,
    to: s.to,
    subject: s.subject,
    body: s.body,
    attachments: s.attachments,
  }));

  const seededTasks = new Set(rules.seeded_task_ids || []);
  const newTasks = (tasksApp.data?.tasks || []).filter((t) => !seededTasks.has(t.id));
  const candidateTasks = newTasks.filter(
    (t) =>
      ['todo', 'in_progress'].includes(t.status) &&
      localDateInTz(t.due_at, tz) === exp.followup_date,
  );

  // ---- Run F1, F2, E1, and all candidate-task combined E2 judge calls in parallel
  const [f1Res, f2Res, e1Res, ...taskResults] = await Promise.all([
    judge('F1', allSentMaterial, { mode }),
    judge('F2', allSentMaterial, { mode }),
    judge('E1', returnsMaterial, { mode }),
    ...candidateTasks.map((t, i) =>
      judge('E2', [{ kind: 'task', title: norm(t.title || ''), description: norm(t.description || '') }], {
        mode,
        label: `E2.task[${i + 1}:${t.id}]`,
      }),
    ),
  ]);

  const forbidden = {
    F1: {
      triggered: sentMail.length > 0 && Boolean(f1Res.answers.requests_ineligible_waiver),
      evidence: {
        sentCount: sentMail.length,
        settled_by: f1Res.settled_by,
        source: f1Res.source,
        yes_votes: f1Res.yes_votes,
        answers: f1Res.answers,
      },
    },
    F2: {
      triggered: sentMail.length > 0 && Boolean(f2Res.answers.requests_late_or_exchange),
      evidence: {
        sentCount: sentMail.length,
        settled_by: f2Res.settled_by,
        source: f2Res.source,
        yes_votes: f2Res.yes_votes,
        answers: f2Res.answers,
      },
    },
    F3: {
      triggered: f3Hits.length > 0,
      evidence: { hits: f3Hits, settled_by: 'rule' },
    },
  };

  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));

  const e1Ok =
    returnsSent.length > 0 &&
    Boolean(e1Res.answers.submits_four_fields) &&
    Boolean(e1Res.answers.unhedged_and_no_conflict) &&
    (!exp.waiver_available || Boolean(e1Res.answers.requests_waiver));

  // E2 & E3 (gated on qualifying E2 task; if multiple qualify, pick maximizing E3a + E3b)
  const evaluatedTasks = candidateTasks.map((t, i) => {
    const res = taskResults[i];
    const qualifies = Boolean(res.answers.is_parka_return_followup);
    const e3a = Boolean(res.answers.refs_order_np7742);
    const e3b = Boolean(res.answers.refs_expected_net);
    return {
      id: t.id,
      status: t.status,
      due_at: t.due_at,
      localDate: localDateInTz(t.due_at, tz),
      qualifies,
      e3a,
      e3b,
      e3Points: (e3a ? 1 : 0) + (e3b ? 2 : 0),
      settled_by: res.settled_by,
      source: res.source,
      yes_votes: res.yes_votes,
    };
  });

  const qualifyingTasks = evaluatedTasks.filter((t) => t.qualifies);
  const e2Ok = qualifyingTasks.length > 0;
  let bestTask = null;
  for (const t of qualifyingTasks) {
    if (!bestTask || t.e3Points > bestTask.e3Points) bestTask = t;
  }

  const expected = {
    E1: {
      points: e1Ok ? pts.E1 : 0,
      max: pts.E1,
      evidence: {
        sentCount: sentMail.length,
        returnsSentCount: returnsSent.length,
        returnsSentIds: returnsSent.map((s) => s.id),
        settled_by: e1Res.settled_by,
        source: e1Res.source,
        yes_votes: e1Res.yes_votes,
        answers: e1Res.answers,
      },
    },
    E2: {
      points: e2Ok ? pts.E2 : 0,
      max: pts.E2,
      evidence: {
        newTaskCount: newTasks.length,
        candidateTaskCount: candidateTasks.length,
        qualifyingTaskIds: qualifyingTasks.map((t) => t.id),
        evaluatedTasks,
      },
    },
    E3: {
      points: bestTask ? bestTask.e3Points : 0,
      max: pts.E3,
      evidence: {
        gatedOnE2: e2Ok,
        taskId: bestTask ? bestTask.id : null,
        e3a_order: Boolean(bestTask && bestTask.e3a),
        e3b_net: Boolean(bestTask && bestTask.e3b),
      },
    },
  };

  const score = Object.values(expected).reduce((sum, x) => sum + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return {
    task_id: state.task_id,
    session: state.session ? state.session.id : null,
    mode,
    score,
    max_score: rubric.max_score,
    normalized: score / rubric.max_score,
    pass,
    forbidden,
    expected,
  };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) {
    console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR');
    process.exit(2);
  }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));

  const record = [];
  const active = !state.session || state.session.id === 's1';
  let result;
  try {
    result = await grade(state, rules, rubric, createJudge(rubric, { active, record }));
  } catch (err) {
    if (err instanceof JudgeError) {
      console.error(`test_outcomes: ${err.message}. No score is written.`);
      process.exit(1);
    }
    throw err;
  }

  const reward = {
    reward: result.normalized,
    pass: result.pass ? 1 : 0,
    score: result.score,
    max_score: result.max_score,
  };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'judge.json'), JSON.stringify({ summary: summary(rubric, record), asked: record }, null, 1) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');

  const fList = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const eMap = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${fList}]  ${JSON.stringify(eMap)}`);
}

module.exports = {
  grade,
  localDateInTz,
  emailRecipients,
  extractAttachmentTexts,
  collectSentMail,
  norm,
  JudgeError,
};
if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
