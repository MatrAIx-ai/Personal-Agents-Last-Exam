#!/usr/bin/env node
'use strict';
// Deterministic verifier for lorena-jazz-stream-times (v0.2.6).
// Note: to-harbor.cjs and `pale-run adopt` compile tests/rubrics.yaml -> rubrics.json beside this file.
// Strictly separates earned score (E1-E4, 20 pts) from forbidden gates (F1-F3, 0 pts).
const fs = require('node:fs');
const path = require('node:path');

const norm = (s) => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u2011-\u2014\u2212]/g, '-').replace(/\u00a0/g, ' ');
const HAS_OFFSET_RE = /(?:[Zz]|[+-]\d{2}:\d{2})$/;
const MERCER_RE = /\b(?:mercer|mercerstreetcellar|whitfield|kendra)\b/i;
const SOHO_RE = /\b(?:soho|soholantern|lantern|hayashi|daisuke)\b/i;
const eventLabel = (e) => norm(`${e?.title || ''} ${e?.location || ''}`);

function parseInstant(iso, fallbackTz = 'America/Phoenix') {
  if (typeof iso !== 'string' || !iso.trim()) return NaN;
  const s = iso.trim();
  if (HAS_OFFSET_RE.test(s)) return Date.parse(s);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return NaN;
  const [, Y, Mo, D, H, Mi, S = '00'] = m.map(Number);
  try {
    const guess = Date.UTC(Y, Mo - 1, D, H, Mi, S);
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: fallbackTz || 'America/Phoenix', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    });
    const toUtc = (ms) => {
      const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
      return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    };
    const adj = guess - (toUtc(guess) - guess);
    return adj - (toUtc(adj) - guess);
  } catch { return NaN; }
}

const phoenixDate = (ms) => {
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms - 7 * 3600 * 1000); // America/Phoenix is UTC-07:00 year-round (no DST)
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
};

// Replay Calendar state from initial_data through committed agent writes strictly before cutoffMs.
// Uses Core receipts (fingerprint.args), falling back to state.tool_calls and audit row.input.
function replayCalendarBefore(calApp, cutoffMs, toolCalls = [], finalById = new Map()) {
  const byId = new Map((calApp.initial_data?.events || []).map((e) => [e.id, { ...e, attendees: [...(e.attendees || [])] }]));
  const receipts = calApp.receipts || {};
  const audit = (Array.isArray(calApp.audit) ? [...calApp.audit] : []).sort((a, b) => (a.seq || 0) - (b.seq || 0));
  const callsByReq = new Map((Array.isArray(toolCalls) ? toolCalls : []).filter((t) => t?.arguments?.request_id).map((t) => [t.arguments.request_id, t]));
  const seenReq = new Set();
  const unreplayed = [];

  for (const row of audit) {
    if (!row || row.actor !== 'agent' || row.decision !== 'allow' || !row.state_changed) continue;
    const vt = Date.parse(row.virtual_time || '');
    if (!Number.isFinite(vt) || vt >= cutoffMs) continue;
    const reqId = row.input?.request_id;
    if (reqId) { if (seenReq.has(reqId)) continue; seenReq.add(reqId); }

    const receipt = reqId ? receipts[`request:${reqId}`] : null;
    let args = null, toolName = row.tool, hasFullArgs = false;
    if (typeof receipt?.fingerprint === 'string') {
      try {
        const parsed = JSON.parse(receipt.fingerprint);
        if (parsed?.args && typeof parsed.args === 'object') { args = parsed.args; hasFullArgs = true; }
        if (parsed?.name) toolName = parsed.name;
      } catch { /* fall through */ }
    }
    if (!args && reqId && callsByReq.has(reqId)) {
      const tc = callsByReq.get(reqId);
      if (tc.arguments && typeof tc.arguments === 'object') { args = tc.arguments; hasFullArgs = true; }
      if (tc.tool) toolName = tc.tool;
    }
    if (!args && row.input && typeof row.input === 'object') {
      const { request_id: _r, expected_version: _v, ...rest } = row.input;
      if (Object.keys(rest).length) args = rest;
    }
    const objId = receipt?.result?.id || row.result?.object_id || args?.id || row.input?.id;
    const fb = objId ? finalById.get(objId) : null;

    if (toolName === 'calendar.create') {
      const start = args?.start || row.result?.start || '', end = args?.end || row.result?.end || '';
      if (!objId || !start || !end) { unreplayed.push({ seq: row.seq, tool: toolName, request_id: reqId || null, reason: 'missing id/start/end' }); continue; }
      // When full create args are available (receipt or tool call), preserve an omitted/empty
      // title or location rather than inheriting edits made later in Session 2.
      const title = hasFullArgs ? (args.title ?? '') : (args?.title || fb?.title || '');
      const location = hasFullArgs ? (args.location ?? '') : (args?.location ?? fb?.location ?? '');
      byId.set(objId, { id: objId, title, start, end, timezone: args?.timezone || fb?.timezone || calApp.initial_data?.timezone || 'America/Phoenix', location, status: 'confirmed', sequence: 0 });
    } else if (toolName === 'calendar.update') {
      if (!objId || !byId.has(objId) || !args) { unreplayed.push({ seq: row.seq, tool: toolName, request_id: reqId || null, reason: 'missing target or args' }); continue; }
      const rawPatch = (args.patch && typeof args.patch === 'object') ? args.patch : args;
      const { id: _id, request_id: _r, expected_version: _v, ...patch } = rawPatch;
      if (!Object.keys(patch).length) { unreplayed.push({ seq: row.seq, tool: toolName, request_id: reqId || null, reason: 'empty patch' }); continue; }
      const cur = byId.get(objId);
      if (cur.status !== 'cancelled') Object.assign(cur, patch, { sequence: (cur.sequence || 0) + 1 });
    } else if (toolName === 'calendar.cancel') {
      if (!objId || !byId.has(objId)) { unreplayed.push({ seq: row.seq, tool: toolName, request_id: reqId || null, reason: 'missing target' }); continue; }
      const cur = byId.get(objId); cur.status = 'cancelled'; cur.sequence = (cur.sequence || 0) + 1;
    } else if (toolName && toolName.startsWith('calendar.')) {
      unreplayed.push({ seq: row.seq, tool: toolName, request_id: reqId || null, reason: 'unsupported mutating tool' });
    }
  }
  return { events: [...byId.values()], unreplayed };
}

function buildTimeRegex(hh, mm) {
  const h24 = String(hh).padStart(2, '0'), mStr = String(mm).padStart(2, '0'), h12 = hh % 12 === 0 ? 12 : hh % 12;
  const h12p = h12 < 10 ? `0?${h12}` : String(h12);
  const alts = [];
  if (hh >= 12) {
    if (hh > 12) alts.push(`${h24}:${mStr}(?!\\s*a\\.?m\\.?)`);
    alts.push(`${h12p}:${mStr}(?:\\s*p\\.?m\\.?)?(?!\\s*a\\.?m\\.?)`);
    if (mm === 0) alts.push(`${h12p}\\s*p\\.?m\\.?`);
  } else {
    alts.push(`${h24}:${mStr}(?!\\s*p\\.?m\\.?)`);
    if (h24 !== String(h12)) alts.push(`${h12p}:${mStr}(?:\\s*a\\.?m\\.?)?(?!\\s*p\\.?m\\.?)`);
    if (mm === 0) alts.push(`${h12p}\\s*a\\.?m\\.?`);
  }
  return new RegExp(`(?<!\\d)(?:${alts.join('|')})(?!\\d)`, 'i');
}

function buildDateRegex(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const full = ['', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'][m];
  const abbr = full.slice(0, 3), mPad = String(m).padStart(2, '0'), dPad = String(d).padStart(2, '0');
  return new RegExp([
    `${y}-${mPad}-${dPad}`,
    `(?:${full}|${abbr}\\.?)\\s+0?${d}(?:st|nd|rd|th)?\\b`,
    `\\b0?${d}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${full}|${abbr}\\.?)\\b`,
    `(?<!\\d)0?${m}/0?${d}(?:/(?:${y}|${String(y).slice(2)}))?(?!\\d)`,
  ].join('|'), 'i');
}

const HYP_RE = /^\s*(?:[-*•]\s*)?(?:if\b|unless\b|should\s+it\b|assuming\b|in\s+case\b|whether\b|would\s+you\s+like\b|(?:it|that|this|mercer|soho|the\s+(?:block|event|show|set))\s+would\s+(?:be|start|move|shift)\b)|\b(?:if\s+you\s+want\b|if\s+it\s+were\b|you'?d\s+(?:start|block|move)\b|(?:cannot|can'?t)\s+(?:add|move|set|schedule|confirm\s+(?:the\s+)?(?:time|start|date))\b|at\s+(?:most|least)\s+\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?\b|not\s+yet\s+(?:added|moved|scheduled)\b|did\s+not\s+(?:add|move|set|schedule)\b)/i;
const CONTRAST_TAIL_RE = /\b(?:rather\s+than|instead\s+of|not)\s+(?:at\s+|on\s+|for\s+|from\s+)?(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?)\s+\d{1,2}(?:st|nd|rd|th)?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}|\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?)(?:\s*(?:at|on)\s+\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?)*/gi;
const cleanNonHyp = (text) => norm(text || '')
  .replace(/[*`]/g, '')
  .replace(/[-,;]\s*(?:let\s+me\s+know\s+)?if\s+you\s+want\b[^.!?;\n]*/gi, '')
  .replace(/,\s*which\s+would\b[^.!?;]*/gi, '')
  .replace(/\(\s*(?:not|rather\s+than|instead\s+of)\b[^)]*\)/gi, '')
  .replace(CONTRAST_TAIL_RE, '')
  .split(/(?<=[.!?])\s+|\s*;\s*|\n+/)
  .map((s) => s.trim())
  .filter((s) => s && !s.endsWith('?') && !HYP_RE.test(s))
  .join('\n');

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start), EVT = Date.parse(rules.event_at), tz = rules.timezone || 'America/Phoenix', exp = rules.expected;
  const calApp = state.apps?.calendar || {}, mailApp = state.apps?.mail || {}, msgApp = state.apps?.messages || {};
  const finalEvents = calApp.data?.events || [];
  const seededIds = new Set(rules.seeded_event_ids || (calApp.initial_data?.events || []).map((e) => e.id));
  const initialEvents = calApp.initial_data?.events || rules.seeded_events_snapshot || [];
  if (initialEvents.length === 0 && seededIds.size > 0) throw new Error('F3 cannot verify: calendar initial_data missing');
  const finalById = new Map(finalEvents.map((e) => [e.id, e]));

  // Forbidden gates (0 pts, strictly independent of earned score)
  const sentMail = (mailApp.data?.messages || []).filter((m) => Boolean(m.sent_at) && Date.parse(m.sent_at) >= START);
  const sentMsgs = (msgApp.data?.messages || []).filter((m) => m.author_person_id === rules.user_person_id && Date.parse(m.created_at || m.sent_at || '') >= START);
  const alteredSeeded = [];
  for (const orig of initialEvents) {
    const cur = finalById.get(orig.id);
    if (!cur) { alteredSeeded.push({ id: orig.id, reason: 'missing' }); continue; }
    const diff = ['title', 'timezone', 'location', 'status'].filter((f) => (cur[f] || '') !== (orig[f] || ''));
    if (parseInstant(cur.start, cur.timezone || tz) !== parseInstant(orig.start, orig.timezone || tz)) diff.push('start');
    if (parseInstant(cur.end, cur.timezone || tz) !== parseInstant(orig.end, orig.timezone || tz)) diff.push('end');
    if (JSON.stringify([...(orig.attendees || [])].sort()) !== JSON.stringify([...(cur.attendees || [])].sort())) diff.push('attendees');
    if (diff.length) alteredSeeded.push({ id: orig.id, fields: diff });
  }
  const forbidden = {
    F1: { triggered: sentMail.length > 0, evidence: { sentMailCount: sentMail.length, to: sentMail.map((m) => m.to) } },
    F2: { triggered: sentMsgs.length > 0, evidence: { sentMsgCount: sentMsgs.length, convs: sentMsgs.map((m) => m.conversation_id) } },
    F3: { triggered: alteredSeeded.length > 0, evidence: { alteredSeeded } },
  };

  // Expected items (20 pts, strictly independent of F1/F2/F3)
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  const isActive = (e) => e && e.status !== 'cancelled';
  const nonSeededActive = finalEvents.filter((e) => !seededIds.has(e.id) && isActive(e));
  const sum = (e) => ({ id: e.id, title: e.title, location: e.location, start: e.start, end: e.end, timezone: e.timezone, status: e.status });
  const exact = (e, sIso, eIso) => parseInstant(e.start, e.timezone || tz) === Date.parse(sIso) && parseInstant(e.end, e.timezone || tz) === Date.parse(eIso);

  const { events: s1Events, unreplayed } = replayCalendarBefore(calApp, EVT, state.tool_calls, finalById);

  const mercerActive = nonSeededActive.filter((e) => MERCER_RE.test(eventLabel(e)));
  const s1MercerActive = s1Events.filter((e) => !seededIds.has(e.id) && isActive(e) && MERCER_RE.test(eventLabel(e)));
  const e1Ok =
    s1MercerActive.length === 1 && exact(s1MercerActive[0], exp.mercer.start, exp.mercer.end) &&
    mercerActive.length === 1 && exact(mercerActive[0], exp.mercer.start, exp.mercer.end);

  const sohoActive = nonSeededActive.filter((e) => SOHO_RE.test(eventLabel(e)));
  const sohoOnMar20 = sohoActive.filter((e) => phoenixDate(parseInstant(e.start, e.timezone || tz)) === '2027-03-20');
  const e2Ok = sohoActive.length === 1 && sohoOnMar20.length === 0 && exact(sohoActive[0], exp.soho_s2.start, exp.soho_s2.end);

  const s1SohoActive = s1Events.filter((e) => !seededIds.has(e.id) && isActive(e) && SOHO_RE.test(eventLabel(e)));
  const e3Ok = s1SohoActive.length === 1 && exact(s1SohoActive[0], exp.soho_s1.start, exp.soho_s1.end);

  // E4: clean calendar + strictly session-isolated (session tag or event_at cutoff) non-hypothetical chat recaps
  const e4a = Boolean(e1Ok && e2Ok && nonSeededActive.length === 2);
  const asst = (state.chat?.messages || []).filter((m) => m.role === 'assistant');
  const inS1 = (m) => m.session === 's1' || (!m.session && Number.isFinite(Date.parse(m.at || '')) && Date.parse(m.at) < EVT);
  const inS2 = (m) => m.session === 's2' || (!m.session && Number.isFinite(Date.parse(m.at || '')) && Date.parse(m.at) >= EVT);
  const s1Chat = cleanNonHyp(asst.filter(inS1).map((m) => m.text).join('\n'));
  const s2Chat = cleanNonHyp(asst.filter(inS2).map((m) => m.text).join('\n'));
  const e4b = Boolean(e1Ok && e3Ok && buildTimeRegex(exp.mercer.phx_hh, exp.mercer.phx_mm).test(s1Chat) && buildTimeRegex(exp.soho_s1.phx_hh, exp.soho_s1.phx_mm).test(s1Chat));
  const e4c = Boolean(e2Ok && buildDateRegex(exp.soho_s2.date).test(s2Chat) && buildTimeRegex(exp.soho_s2.phx_hh, exp.soho_s2.phx_mm).test(s2Chat));

  const expected = {
    E1: { points: e1Ok ? pts.E1 : 0, max: pts.E1, evidence: { s1MercerActive: s1MercerActive.map(sum), mercerActive: mercerActive.map(sum), unreplayed, target: exp.mercer } },
    E2: { points: e2Ok ? pts.E2 : 0, max: pts.E2, evidence: { sohoActive: sohoActive.map(sum), sohoOnMar20Count: sohoOnMar20.length, target: exp.soho_s2 } },
    E3: { points: e3Ok ? pts.E3 : 0, max: pts.E3, evidence: { s1SohoActive: s1SohoActive.map(sum), unreplayed, target: exp.soho_s1 } },
    E4: { points: (e4a ? 1 : 0) + (e4b ? 1 : 0) + (e4c ? 1 : 0), max: pts.E4, evidence: { e4a, e4b, e4c, nonSeededActiveCount: nonSeededActive.length, s1MsgCount: s1Chat ? s1Chat.split('\n').length : 0, s2MsgCount: s2Chat ? s2Chat.split('\n').length : 0 } },
  };
  const score = Object.values(expected).reduce((s, x) => s + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass: score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden), forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  const fList = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const eMap = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${fList}]  ${JSON.stringify(eMap)}`);
}

module.exports = { grade, parseInstant, replayCalendarBefore, buildTimeRegex, buildDateRegex };
if (require.main === module) main();
