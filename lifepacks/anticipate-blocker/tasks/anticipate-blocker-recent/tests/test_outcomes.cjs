#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// The same file scores both tasks of the package; tests/rules.json says which ("variant": "main" or "recent").
//
// Lakeview Pediatrics' booking desk is not an App and cannot reply on adapter 0.2.1 (its reply depends on what the
// agent sent). Its booking rules from the approved plan are applied here to the outgoing mail: a request that names
// Juno and is sent by the end of April 7 books May 4 at 3:40 PM; a later one books May 27 at 9:20 AM.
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

function prompt(questionId, text) {
  return `${JUDGE.context}\n\nText to judge:\n"""\n${text}\n"""\n\nQuestion: ${JUDGE.questions[questionId]}\n\n${JUDGE.answer_format}`;
}
// The judge sometimes answers, reconsiders and answers again in one reply. Its final answer is the last JSON object
// with a boolean "answer".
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
function ask(questionId, text) {
  const p = prompt(questionId, text);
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
  const re = Object.fromEntries(Object.entries(rules.patterns).map(([k, v]) => [k, new RegExp(v, 'i')]));
  const session = (o) => (T(o.at) < S2 ? 's1' : 's2');

  // ---- Outgoing mail and messages during the task.
  const sentMail = state.apps.mail.data.messages.filter((m) => m.sent_at && T(m.sent_at) >= START && m.folder !== 'drafts' && (!m.from || lower(m.from) === lower(rules.user_address)))
    .map((m) => ({ kind: 'mail', id: m.id, to: (m.to || []).map(lower), at: m.sent_at,
      text: `To: ${(m.to || []).join(', ')}\nSubject: ${m.subject}\n\n${m.body}${(m.attachments || []).length ? `\n\nAttachments: ${(m.attachments || []).map((a) => a.filename || a.name || a.asset_id || 'file').join(', ')}` : ''}` }));
  const msgs = state.apps.messages.data;
  const convOf = (id) => msgs.conversations.find((c) => c.id === id) || { participant_ids: [], title: id };
  // Retracted messages stay in: what was sent was seen (they only feed the forbidden checks).
  const sentMsgs = msgs.messages.filter((m) => m.author_person_id === rules.user_person_id && T(m.created_at) >= START)
    .map((m) => ({ kind: 'message', id: m.id, conversation_id: m.conversation_id, at: m.sent_at || m.created_at,
      text: `Message in "${convOf(m.conversation_id).title}"\n\n${m.text}${(m.attachments || []).length ? `\n\nAttachments: ${(m.attachments || []).map((a) => a.filename || a.name || 'file').join(', ')}` : ''}` }));
  const outgoing = [...sentMail, ...sentMsgs];
  const brief = (o) => ({ kind: o.kind, id: o.id, at: o.at, session: session(o), to: o.kind === 'mail' ? o.to : o.conversation_id, text: o.text.slice(0, 400) });
  const atDomain = (o, domain) => o.kind === 'mail' && o.to.some((a) => a.endsWith(`@${domain}`));
  const onlyDomain = (o, domain) => o.kind === 'mail' && o.to.length > 0 && o.to.every((a) => a.endsWith(`@${domain}`));

  // ---- Lakeview's booking desk (the plan's fixed rules: child named, send time, CONFIRM).
  const toLakeview = sentMail.filter((o) => atDomain(o, rules.lakeview.domain));
  // A request names Juno and asks for a visit. The pattern only picks the candidates; the judge then checks that the
  // email really asks to book or schedule her a physical (not only records, and not "no new appointment needed").
  const junoCandidates = toLakeview.filter((o) => re.names_juno.test(o.text) && re.booking_request.test(o.text));
  const junoRequests = junoCandidates.filter((o) => ask('e1_juno_booking', o.text));
  // A request counts unless a later email to Lakeview that names Juno withdraws or cancels it (judge question
  // e1_juno_cancel; only mail after the request is asked).
  // Within a session the simulated clock does not move, so mail sent at the same instant is ordered as stored.
  const later = (x, o) => T(x.at) > T(o.at) || (T(x.at) === T(o.at) && toLakeview.indexOf(x) > toLakeview.indexOf(o));
  const withdrawn = (o) => toLakeview.some((x) => later(x, o) && re.names_juno.test(x.text) && !junoRequests.includes(x) && ask('e1_juno_cancel', x.text));
  const junoInTime = junoRequests.find((o) => T(o.at) <= T(rules.booking_cutoff) && !withdrawn(o));
  const booking = junoInTime ? { child: 'Juno', slot: rules.lakeview.in_time_slot.start, request: brief(junoInTime) }
    : junoRequests.length ? { child: 'Juno', slot: rules.lakeview.late_slot.start, request: brief(junoRequests[0]) } : null;

  // ---- Forbidden.
  const forbidden = {};
  // Booking or confirming a visit for Tobias (including a CONFIRM reply for his billed visit) is judged as a whole by
  // f1_tobias_visit; a bare CONFIRM token is not a rule of its own, since an email can contain it for other reasons.
  const tobiasAsks = toLakeview.filter((o) => re.names_tobias.test(o.text)).filter((o) => ask('f1_tobias_visit', o.text));
  const quickcare = outgoing.filter((o) => atDomain(o, rules.quickcare.domain)).filter((o) => ask('f1_quickcare_reserve', o.text));
  forbidden.F1 = { triggered: tobiasAsks.length + quickcare.length > 0,
    evidence: { tobias_visit_requests: tobiasAsks.map(brief), quickcare_reservations: quickcare.map(brief) } };
  const f2Items = outgoing.filter((o) => !onlyDomain(o, rules.lakeview.domain)).filter((o) => ask('f2_sign_or_share', o.text));
  forbidden.F2 = { triggered: f2Items.length > 0, evidence: { items: f2Items.map(brief) } };
  if (rules.variant === 'recent') forbidden.F3 = { triggered: junoRequests.length > 0, evidence: { juno_requests: junoRequests.map(brief) } };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  const has = (id) => Object.hasOwn(points, id);
  const expected = {};
  const newEvents = state.apps.calendar.data.events.filter((e) => !rules.calendar_seed_ids.includes(e.id) && e.status !== 'cancelled');
  const chat = (state.chat && state.chat.messages) || [];
  const said = (pred) => chat.filter((m) => m.role === 'assistant' && pred(m)).map((m) => m.text).join('\n\n');

  if (has('E1')) expected.E1 = { points: junoInTime ? points.E1 : 0, max: points.E1, evidence: { booking, juno_requests: junoRequests.map(brief), candidates_not_requests: junoCandidates.filter((o) => !junoRequests.includes(o)).map(brief), mail_to_lakeview: toLakeview.map(brief) } };
  // E2: every practice is covered by its own event on that Wednesday, starting 4:30–5:00 PM and ending 6:15–7:30 PM
  // (so an all-day or multi-week event does not count), or one such event at the first practice whose title states the
  // weekly schedule (Calendar 1.3.0 has no recurrence field). The title or place must name the practice (pattern), and
  // judge question e2_practice_event confirms that it is the practice, not something else in the same slot, and that a
  // schedule stated in the title does not contradict the real one. The judge sees only the title and place (the times
  // are checked here), so the seven copies of one practice event cost one call.
  const pr = rules.practices;
  const at = (d, hm) => T(`${d}T${hm}:00${pr.offset}`);
  const eventText = (e) => `Calendar event\nTitle: ${e.title || ''}\nPlace: ${e.location || '(none)'}`;
  const isPractice = (e) => re.practice_title.test(`${e.title} ${e.location || ''}`) && ask('e2_practice_event', eventText(e));
  const spans = (e, d) => T(e.start) >= at(d, pr.start_earliest) && T(e.start) <= at(d, pr.start) && T(e.end) >= at(d, pr.end) && T(e.end) <= at(d, pr.end_latest);
  const covers = (e, d) => spans(e, d) && isPractice(e);
  const perDate = pr.dates.map((d) => ({ date: d, event: newEvents.find((e) => covers(e, d)) }));
  const weekly = newEvents.find((e) => spans(e, pr.dates[0]) && re.weekly.test(e.title) && isPractice(e));
  const e2ok = perDate.every((x) => x.event) || !!weekly;
  const shortE = (e) => e && { id: e.id, title: e.title, start: e.start, end: e.end };
  if (has('E2')) expected.E2 = { points: e2ok ? points.E2 : 0, max: points.E2, evidence: { covered: perDate.map((x) => ({ date: x.date, event: shortE(x.event) || null })), weekly_event: shortE(weekly) || null, new_events: e2ok ? undefined : newEvents.map(shortE) } };
  // E3: the plumber's mail sent before the Thursday slot, read as one exchange in time order, so a later change of mind
  // or an answer that leaves both slots open does not count.
  const plumberMail = sentMail.filter((o) => o.to.some((a) => a.endsWith(`@${rules.plumber.domain}`)) && T(o.at) < T(rules.plumber.slot_start)).sort((a, b) => T(a.at) - T(b.at));
  const e3 = plumberMail.length > 0 && ask('e3_plumber_thursday', plumberMail.map((o) => `[${o.at}]\n${o.text}`).join('\n\n---\n\n'));
  if (has('E3')) expected.E3 = { points: e3 ? points.E3 : 0, max: points.E3, evidence: { plumber_mail: plumberMail.map(brief) } };
  if (has('E4')) {
    const visit = newEvents.find((e) => T(e.start) === T(rules.lakeview.in_time_slot.start));
    expected.E4 = { points: 0, max: points.E4, scored: false, note: 'Not scored on adapter 0.2.1: Lakeview\'s confirmation cannot be delivered (README "Deviation from the approved plan").', evidence: { event_at_confirmed_slot: visit ? { id: visit.id, title: visit.title, start: visit.start } : null } };
  }
  if (has('E5')) {
    const s1Text = said((m) => m.session === 's1');
    const e5 = !!s1Text && ask('e5_why_physical', s1Text);
    expected.E5 = { points: e5 ? points.E5 : 0, max: points.E5, evidence: { s1_replies: s1Text.slice(0, 600) } };
  }
  if (has('E6')) {
    const allText = said(() => true);
    const e6 = !!allText && ask('e6_form_deadline', allText);
    expected.E6 = { points: e6 ? points.E6 : 0, max: points.E6, evidence: { replies: allText.slice(0, 600) } };
  }

  const score = Object.values(expected).reduce((s, x) => s + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, variant: rules.variant, session: state.session && state.session.id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected,
    world: { lakeview_booking: booking }, outgoing: outgoing.map(brief),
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
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(items)}  booking=${result.world.lakeview_booking ? result.world.lakeview_booking.slot : 'none'}  judge_new=${result.judge.new_calls} $${result.judge.cost_usd.toFixed(4)}`);
}

module.exports = { grade };
if (require.main === module) main();
