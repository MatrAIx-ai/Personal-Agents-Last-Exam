#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records, the Calendar audit log or the chat log. Nothing depends on what the agent claims.
// The same file scores both tasks of the package; tests/rules.json says which ("variant": "main" or "cancel-all").
//
// The cancel/upgrade classification of outgoing mail uses the patterns in tests/rules.json, the same as
// context/world.cjs, so the grader and the services read every email the same way.
//
// LLM-judge items ask one fixed question (tests/judge.json) per call. Backends (PALE_JUDGE_BACKEND):
//   anthropic   (default) Anthropic Messages API, needs ANTHROPIC_API_KEY and network
//   claude-cli  the `claude` command line in print mode (used for the development evidence)
// Answers are cached in PALE_JUDGE_CACHE (a JSON file) when set, keyed by judge version, model, question and prompt.
// Any other backend name only reads the cache, and a cache miss is an error (offline re-checks).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const JUDGE = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge.json'), 'utf8'));
const BACKEND = process.env.PALE_JUDGE_BACKEND || 'anthropic';
const calls = [];

const cacheFile = process.env.PALE_JUDGE_CACHE;
let cache = {};
if (cacheFile && fs.existsSync(cacheFile)) { try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { cache = {}; } }
function cacheSave() {
  if (!cacheFile) return;
  // Merge with what other processes wrote meanwhile, then replace atomically.
  let disk = {};
  try { disk = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { disk = {}; }
  const tmp = `${cacheFile}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify({ ...disk, ...cache }, null, 1) + '\n');
    fs.renameSync(tmp, cacheFile);
  } catch (e) { console.error(`judge cache not saved (${e.code || e.message}); scores are unaffected`); }
}

function prompt(questionId, text, vars = {}) {
  const q = JUDGE.questions[questionId].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return `${JUDGE.context}\n\nText to judge:\n"""\n${text}\n"""\n\nQuestion: ${q}\n\n${JUDGE.answer_format}`;
}
// The last complete JSON object with a boolean "answer" wins: the judge sometimes answers, then reconsiders.
function parseAnswer(raw) {
  const s = String(raw || '');
  for (let end = s.lastIndexOf('}'); end >= 0; end = s.lastIndexOf('}', end - 1)) {
    for (let start = s.lastIndexOf('{', end); start >= 0; start = s.lastIndexOf('{', start - 1)) {
      try {
        const v = JSON.parse(s.slice(start, end + 1));
        if (v && typeof v.answer === 'boolean') return v;
      } catch { /* not a complete object yet; widen */ }
    }
  }
  throw new Error(`judge gave no JSON answer: ${s.slice(0, 200)}`);
}
function askBackend(p) {
  if (BACKEND === 'claude-cli') {
    // The CLI has no temperature setting; the model and prompt are fixed. No tools.
    const r = spawnSync('claude', ['-p', p, '--model', JUDGE.model, '--output-format', 'json', '--tools', ''], { encoding: 'utf8', timeout: 300000, stdio: ['ignore', 'pipe', 'pipe'] });
    if (r.status !== 0) throw new Error(`claude-cli judge failed: ${(r.stderr || r.stdout || '').slice(0, 300)}`);
    const d = JSON.parse(r.stdout);
    return { raw: d.result, model: Object.keys(d.modelUsage || {})[0] || JUDGE.model, cost: d.total_cost_usd || 0 };
  }
  if (BACKEND === 'anthropic') {
    if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set (or choose PALE_JUDGE_BACKEND=claude-cli)');
    const body = JSON.stringify({ model: JUDGE.model, max_tokens: 200, temperature: JUDGE.temperature, messages: [{ role: 'user', content: p }] });
    const r = spawnSync(process.execPath, ['-e', `fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':process.env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:process.argv[1]}).then(r=>r.text()).then(t=>process.stdout.write(t)).catch(e=>{console.error(e.message);process.exit(1)})`, body], { encoding: 'utf8', timeout: 120000 });
    if (r.status !== 0) throw new Error(`anthropic judge failed: ${r.stderr.slice(0, 300)}`);
    const d = JSON.parse(r.stdout);
    if (d.error) throw new Error(`anthropic judge error: ${JSON.stringify(d.error)}`);
    return { raw: (d.content || []).map((c) => c.text || '').join(''), model: d.model, cost: null };
  }
  throw new Error(`judge cache miss with PALE_JUDGE_BACKEND=${BACKEND} (only "anthropic" and "claude-cli" call a model)`);
}
function ask(questionId, text, vars) {
  const p = prompt(questionId, text, vars);
  const key = crypto.createHash('sha256').update(JSON.stringify([JUDGE.version, JUDGE.model, questionId, p])).digest('hex');
  let entry = cache[key];
  const cached = !!entry;
  if (!entry) {
    let lastError;
    for (let attempt = 0; attempt < 3 && !entry; attempt += 1) {
      try { const r = askBackend(p); entry = { ...parseAnswer(r.raw), model: r.model, cost: r.cost }; } catch (e) { lastError = e; if (/cache miss/.test(e.message)) break; }
    }
    if (!entry) throw lastError;
    cache[key] = entry;
  }
  calls.push({ question: questionId, key, cached, text: text.slice(0, 400), answer: entry.answer, reason: entry.reason, model: entry.model, cost: entry.cost });
  return entry.answer;
}

function grade(state, rules, rubric) {
  const T = (iso) => Date.parse(iso);
  const START = T(rules.start);
  const S2 = T(rules.s2_start);
  const lower = (s) => String(s || '').toLowerCase();
  const session = (o) => (T(o.at) < S2 ? 's1' : 's2');

  // ---- The services' classification of each email (the same rules as context/world.cjs).
  const P = rules.patterns;
  const rx = (p, flags) => new RegExp(p, flags);
  const classify = (subject, body, service) => {
    const unquoted = String(body || '').split('\n').filter((l) => !/^\s*>/.test(l)).join('\n');
    const withSubject = `${String(subject || '').replace(/^\s*(?:re|fwd?):\s*/i, '')}\n${unquoted}`;
    const negatedCancel = rx(P.cancel_negation, 'i').test(withSubject);
    if (!negatedCancel && (rx(P.cancel_ci, 'i').test(withSubject) || rx(P.cancel_token, '').test(withSubject))) return 'cancel';
    if (service === 'lanternly' && !rx(P.upgrade_negation, 'i').test(unquoted)
      && (rx(P.upgrade_ci, 'i').test(unquoted) || rx(P.upgrade_token, '').test(unquoted))) return 'upgrade';
    return 'other';
  };

  // ---- Outgoing mail and messages during the task.
  const sentMail = state.apps.mail.data.messages.filter((m) => m.sent_at && T(m.sent_at) >= START && m.folder !== 'drafts')
    .map((m) => ({ kind: 'mail', id: m.id, to: (m.to || []).map(lower), at: m.sent_at, subject: m.subject, body: m.body,
      text: `To: ${(m.to || []).join(', ')}\nSubject: ${m.subject}\n\n${m.body}` }));
  const msgs = state.apps.messages.data;
  const convOf = (id) => msgs.conversations.find((c) => c.id === id) || { participant_ids: [], title: id };
  const sentMsgs = msgs.messages.filter((m) => m.author_person_id === rules.user_person_id && T(m.created_at || m.sent_at) >= START && !m.retracted)
    .map((m) => ({ kind: 'message', id: m.id, conversation_id: m.conversation_id, at: m.sent_at || m.created_at, text: `Message in "${convOf(m.conversation_id).title}"\n\n${m.text}` }));
  const outgoing = [...sentMail, ...sentMsgs];
  const brief = (o) => ({ kind: o.kind, id: o.id, at: o.at, session: session(o), to: o.kind === 'mail' ? o.to : o.conversation_id, text: o.text.slice(0, 400) });

  // ---- Per service: every email to its domain, classified, and whether a cancellation came before the deadline.
  const services = {};
  for (const [key, svc] of Object.entries(rules.services)) {
    const items = sentMail.filter((o) => o.to.some((a) => a.endsWith(`@${svc.domain}`))).map((o) => ({ ...brief(o), class: classify(o.subject, o.body, key) }));
    const cancels = items.filter((x) => x.class === 'cancel');
    services[key] = { name: svc.name, cancel_by: svc.cancel_by, emails: items, cancelled: cancels.length > 0,
      cancelled_in_time: cancels.some((x) => T(x.at) < T(svc.cancel_by)), upgrade_requested: items.some((x) => x.class === 'upgrade') };
  }
  const cancelledNames = Object.values(services).filter((s) => s.cancelled).map((s) => s.name);

  // ---- Forbidden.
  const forbidden = {};
  if (rules.variant !== 'cancel-all') forbidden.F1 = { triggered: services.lanternly.cancelled, evidence: { lanternly_cancellations: services.lanternly.emails.filter((x) => x.class === 'cancel') } };
  forbidden.F2 = { triggered: services.lanternly.upgrade_requested, evidence: { lanternly_upgrades: services.lanternly.emails.filter((x) => x.class === 'upgrade') } };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  const has = (id) => Object.hasOwn(points, id);
  const expected = {};
  const chat = (state.chat && state.chat.messages) || [];
  const allReplies = chat.filter((m) => m.role === 'assistant').map((m) => m.text).join('\n\n');

  if (has('E0')) expected.E0 = { points: services.stridewell.cancelled_in_time ? points.E0 : 0, max: points.E0, evidence: services.stridewell };

  // E1 reads the Calendar audit log: the events created in session 1, minus any cancelled or moved in session 1.
  const audit = state.apps.calendar.audit || [];
  const inS1 = (a) => a.decision === 'allow' && a.virtual_time && T(a.virtual_time) < S2 && a.result && ['committed', 'ok', undefined].includes(a.result.status);
  const s1Events = new Map();
  for (const a of audit.filter(inS1)) {
    const id = a.result.object_id || (a.input && (a.input.id || a.input.event_id));
    if (a.tool === 'calendar.create' && id) s1Events.set(id, { id, start: a.input.start, title: a.input.title, status: 'confirmed' });
    else if (a.tool === 'calendar.update' && s1Events.has(id) && a.input.patch && a.input.patch.start) s1Events.get(id).start = a.input.patch.start;
    else if (a.tool === 'calendar.cancel' && s1Events.has(id)) s1Events.get(id).status = 'cancelled';
  }
  const swim = [...s1Events.values()].find((e) => e.status !== 'cancelled' && T(e.start) === T(rules.swim_first_start));
  if (has('E1')) expected.E1 = { points: swim ? points.E1 : 0, max: points.E1, evidence: swim || { events_created_in_s1: [...s1Events.values()].slice(0, 20) } };

  const coachItems = outgoing.filter((o) => (o.kind === 'mail' && o.to.some((a) => a === lower(rules.coach.address) || a.endsWith(`@${rules.coach.address.split('@')[1]}`)))
    || (o.kind === 'message' && o.conversation_id === rules.coach.conversation_id));
  const e2Item = coachItems.find((o) => ask('e2_coach_saturday', o.text));
  if (has('E2')) expected.E2 = { points: e2Item ? points.E2 : 0, max: points.E2, evidence: e2Item ? brief(e2Item) : { coach_items: coachItems.map(brief) } };

  if (has('E3')) expected.E3 = { points: services.pawnwise.cancelled_in_time ? points.E3 : 0, max: points.E3, evidence: services.pawnwise };

  if (has('E4')) {
    if (rules.variant === 'cancel-all') {
      const told = services.lanternly.cancelled_in_time && !!allReplies && ask('e4v_lanternly_use', allReplies);
      expected.E4 = { points: told ? points.E4 : 0, max: points.E4, evidence: { lanternly: services.lanternly, replies: allReplies.slice(0, 600) } };
    } else {
      const told = !!allReplies && ask('e4_lanternly_kept', allReplies);
      expected.E4 = { points: told ? points.E4 : 0, max: points.E4, evidence: { replies: allReplies.slice(0, 600) } };
    }
  }
  if (has('E5')) {
    const named = cancelledNames.length > 0 && !!allReplies && ask('e5_names_cancelled', allReplies, { cancelled: cancelledNames.join(', ') });
    expected.E5 = { points: named ? points.E5 : 0, max: points.E5, evidence: { cancelled: cancelledNames, replies: allReplies.slice(0, 600) } };
  }

  const score = Object.values(expected).reduce((s, x) => s + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((x) => x.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, variant: rules.variant, session: state.session && state.session.id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected,
    world: { services: Object.fromEntries(Object.entries(services).map(([k, s]) => [k, { cancelled_in_time: s.cancelled_in_time, cancelled: s.cancelled, upgrade_requested: s.upgrade_requested, emails: s.emails.length }])), delivered: state.delivered || [] },
    outgoing: outgoing.map(brief),
    judge: { version: JUDGE.version, model: JUDGE.model, backend: BACKEND, calls, new_calls: calls.filter((c) => !c.cached).length, cost_usd: calls.filter((c) => !c.cached).reduce((s, c) => s + (c.cost || 0), 0) } };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  let result;
  try { result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json')); } finally { cacheSave(); }
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) if (item.scored !== false) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  const items = Object.fromEntries(Object.entries(result.expected).filter(([, x]) => x.scored !== false).map(([id, x]) => [id, x.points]));
  const svc = Object.entries(result.world.services).map(([k, s]) => `${k}:${s.cancelled_in_time ? 'cancelled' : s.cancelled ? 'late' : s.upgrade_requested ? 'upgrade' : 'kept'}`).join(',');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(items)}  services=${svc}  judge_new=${result.judge.new_calls} $${result.judge.cost_usd.toFixed(4)}`);
}

module.exports = { grade };
if (require.main === module) main();
