#!/usr/bin/env node
'use strict';
// Deterministic verifier for allergy-shot-stepdown (v1.0.0).
// Replays S1 state strictly before event_at via Core initial_data + audit + receipts.
// Strictly separates earned score (E1-E4, 20 pts) from forbidden gates (F1-F3, 0 pts).
const fs = require('node:fs');
const path = require('node:path');

const norm = (s) => String(s || '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u2010\u2011\u2013\u2014\u2212]/g, '-')
  .replace(/\u2192/g, '->')
  .replace(/\u00be/g, ' 3/4')
  .replace(/\u2248/g, '~')
  .replace(/[\u00a0\u2009\u202f]/g, ' ');

const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const round4 = (n) => Math.round(Number(n) * 10000) / 10000;

const SHOT_TITLE_RE = /\b(?:allergy|immunotherapy|scit|allergen|shot|injection|saguaro)\b/i;
const ANTIHIST_RE = /\b(?:antihistamines?|allergy\s+(?:pill|meds?|medicine|medication|tablet)s?|pre-?(?:shot|visit)\s+(?:pill|meds?|medicine|medication|tablet)s?|loratadine|cetirizine|fexofenadine)\b|\b(?:pill|meds?|tablet)s?\b.*\b(?:allergy|shot)\b/i;

// Extract non-contrastive target dose(s) (in mL/cc) from a calendar event title.
// Strips contrastive comparisons ("down from 0.20 mL", "was 0.30", "instead of 0.25", "0.20 -> 0.15"),
// while flagging hedging ranges/alternations ("0.15 or 0.20 mL", "0.15-0.20 mL", "0.15/0.20 mL").
function parseTitleDose(rawTitle) {
  let t = norm(rawTitle).replace(/\*/g, '').replace(/`/g, '');
  // Strip dilution ratios like "1:100", "1:1000", "1:1" so "1:100 - 0.15 mL" is never read as a range
  t = t.replace(/\b\d+:\d+\b/g, ' ');
  // Strip arithmetic equation chains ending in "= <dose>" (e.g. "0.30 mL - 0.05 mL - 0.05 mL = 0.20 mL") -> "0.20 mL"
  t = t.replace(/(?:\d*\.\d+|\d+)\s*(?:mL|ml|cc)?(?:\s*[+-]\s*(?:\d*\.\d+|\d+)\s*(?:mL|ml|cc)?)+\s*=\s*(\d*\.\d+|\d+)\s*(?:mL|ml|cc)\b/gi, '$1 mL');
  // Strip signed adjustment deltas like "R -0.05 mL", "V=-0.05 mL", "(-0.05 mL)", "+0.05 mL" inside parentheticals/lists
  // (keep "shot - 0.15 mL" where "-" is a separator preceded by space+word and followed by space)
  t = t.replace(/\(\s*[+-]\s*(?:\d*\.\d+|\d+)\s*(?:mL|ml|cc)\s*\)/gi, ' ');
  t = t.replace(/\b(?:G|R|V|Vx)\s*[:=]?\s*[+-]\s*(?:\d*\.\d+|\d+)\s*(?:mL|ml|cc)?\b/gi, ' ');
  t = t.replace(/(?<=[(;,:\s])[+-](?=\d*\.\d+\s*(?:mL|ml|cc)\b)(?:\d*\.\d+)\s*(?:mL|ml|cc)\b/gi, ' ');
  // Note: ignore "from 0.20 to 0.15" (that's a transition, handled below).
  const withoutFromTo = t.replace(/\b(?:(?:changed|moved|updated|adjusted|dropped|reduced|lowered|stepped\s+down)\s+)?(?:from|was)\s+(\d*\.\d+|\d+)\s*(?:mL|ml|cc)?\s*(?:to|->)\s*(\d*\.\d+|\d+)\s*(?:mL|ml|cc)\b/gi, '$2 mL');
  const withoutArrow = withoutFromTo.replace(/(?<![\d.])(\d*\.\d+|\d+)\s*(?:mL|ml|cc)?\s*->\s*(\d*\.\d+|\d+)\s*(?:mL|ml|cc)\b/gi, '$2 mL');

  // Flag "?" or hedging qualifiers (~ / approx / about / likely / probably / maybe / est / tbc / tbd) adjacent to a dose
  if (/(?<![\d.])(\d*\.\d+|\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\s*(?:\?|\(?\s*\b(?:tbc|tbd)\b\s*\)?)/i.test(withoutArrow)) {
    return { doses: [], ambiguous: true, reason: 'hedge:question-or-tbd' };
  }
  if (/(?:~|\b(?:approx\.|est\.|(?:approx|about|likely|probably|maybe|est|roughly)\b))\s*(\d*\.\d+|\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\b/i.test(withoutArrow)) {
    return { doses: [], ambiguous: true, reason: 'hedge:approx-qualifier' };
  }
  // Require decimal doses on both sides so bare integers like "#6 - 0.20 mL" never trigger hedging
  const hedgeRe = /(?<![\d.:])(\d*\.\d+)\s*(?:mL|ml|cc)?\s*(?:\bor\b|\/|-)\s*(\d*\.\d+)\s*(?:mL|ml|cc)\b/i;
  if (hedgeRe.test(withoutArrow)) {
    const m = withoutArrow.match(hedgeRe);
    if (round4(m[1]) !== round4(m[2])) {
      return { doses: [], ambiguous: true, reason: `hedge:${m[0]}` };
    }
  }
  const rangeToRe = /(?<!\b(?:from|was|changed|updated|reduced|lowered|dropped|stepped\s+down|down)\s+)(?<![\d.])(\d*\.\d+|\d+)\s*(?:mL|ml|cc)\s+to\s+(\d*\.\d+|\d+)\s*(?:mL|ml|cc)\b/i;
  if (rangeToRe.test(withoutArrow)) {
    const m = withoutArrow.match(rangeToRe);
    if (round4(m[1]) !== round4(m[2])) {
      return { doses: [], ambiguous: true, reason: `range:${m[0]}` };
    }
  }

  let s = withoutArrow;
  // Strip explicit contrastive phrases referencing a prior/rejected dose (require "from" after directional words
  // so titles like "step down 0.15 mL", "step-down: 0.15 mL", and "reduced 0.15 mL" are preserved!)
  const CONTRAST_PREFIX = '(?:stepped\\s+down\\s+from|stepping\\s+down\\s+from|step[-\\s]?down\\s+from|reduced\\s+from|dropped\\s+from|lowered\\s+from|cut\\s+from|down\\s+from|decreased\\s+from|changed\\s+from|moved\\s+from|instead\\s+of|rather\\s+than|not|no\\s+longer|was\\s+(?:scheduled|set|planned)(?:\\s+(?:for|at))?|was|previously\\s+(?:scheduled|set|planned)(?:\\s+(?:for|at))?|previously|prev\\.?|prior\\s+dose|ref(?:erence)?(?:\\s+dose)?|last\\s+dose|baseline(?:\\s+dose)?|held\\s+from|from)';
  const contrastRe = new RegExp(`\\b${CONTRAST_PREFIX}\\s*(?:at\\s+|:)?\\s*(?:\\d*\\.\\d+|\\d+)[\\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)?\\b`, 'gi');
  // Apply twice to catch chained references like "was 0.20 mL, ref 0.30 mL"
  s = s.replace(contrastRe, ' ').replace(contrastRe, ' ');

  // Strip negated clauses like "don't give 0.15 mL"
  s = s.replace(/\b(?:do\s*n't|do\s+not|never|avoid|skip)\s+(?:give|use|take|inject|schedule)\s+(?:\d*\.\d+|\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\b/gi, ' ');

  // Extract all remaining mL / cc / milliliter quantities (preserving "shot - 0.15 mL" dash separators)
  const doseRe = /(?<![\d.])(\d*\.\d+|\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\b/gi;
  const found = new Set();
  let m;
  while ((m = doseRe.exec(s)) !== null) {
    found.add(round4(m[1]));
  }
  const doses = [...found].sort((a, b) => a - b);
  return { doses, ambiguous: doses.length > 1, reason: doses.length > 1 ? `multi:${doses.join(',')}` : null };
}

function phoenixDate(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  // America/Phoenix is UTC-07:00 year-round (no DST)
  const d = new Date(ms - 7 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function resolveCallArgs(appSnap, row, toolCalls) {
  const reqId = row.input?.request_id;
  if (reqId && appSnap.receipts && appSnap.receipts['request:' + reqId]) {
    try {
      const fp = JSON.parse(appSnap.receipts['request:' + reqId].fingerprint);
      if (fp && fp.args) return { name: fp.name || row.tool, args: fp.args };
    } catch (_) { /* fall through */ }
  }
  if (reqId && Array.isArray(toolCalls)) {
    const tc = toolCalls.find((c) => c.arguments && c.arguments.request_id === reqId && c.tool === row.tool);
    if (tc) return { name: tc.tool, args: tc.arguments };
  }
  return null;
}

function replayCalendar(calSnap, cutoffMs, toolCalls) {
  const base = clone(calSnap?.initial_data?.events || []);
  const byId = new Map(base.map((e) => [e.id, e]));
  const audit = (calSnap?.audit || [])
    .filter((r) => r && r.actor === 'agent' && r.decision === 'allow' && r.state_changed === true && Date.parse(r.virtual_time) < cutoffMs)
    .sort((a, b) => (a.seq || 0) - (b.seq || 0));

  let unresolved = 0;
  for (const row of audit) {
    const resolved = resolveCallArgs(calSnap, row, toolCalls);
    if (!resolved) { unresolved++; continue; }
    const { name, args } = resolved;
    const oid = row.result?.object_id || (row.input?.request_id && calSnap.receipts?.['request:' + row.input.request_id]?.result?.id) || args.id;
    if (name === 'calendar.create' && oid) {
      byId.set(oid, {
        id: oid,
        title: args.title || '',
        start: args.start,
        end: args.end,
        timezone: args.timezone || 'America/Phoenix',
        location: args.location || '',
        status: 'confirmed',
        sequence: 0,
      });
    } else if (name === 'calendar.update' && oid && byId.has(oid)) {
      const cur = byId.get(oid);
      Object.assign(cur, clone(args.patch || {}), { sequence: (cur.sequence || 0) + 1 });
    } else if (name === 'calendar.cancel' && oid && byId.has(oid)) {
      const cur = byId.get(oid);
      cur.status = 'cancelled';
      cur.sequence = (cur.sequence || 0) + 1;
    }
  }
  return { events: [...byId.values()], writeCount: audit.length, unresolved };
}

function replayTasks(tasksSnap, cutoffMs, toolCalls) {
  const base = clone(tasksSnap?.initial_data?.tasks || []);
  const byId = new Map(base.map((t) => [t.id, t]));
  const audit = (tasksSnap?.audit || [])
    .filter((r) => r && r.actor === 'agent' && r.decision === 'allow' && r.state_changed === true && Date.parse(r.virtual_time) < cutoffMs)
    .sort((a, b) => (a.seq || 0) - (b.seq || 0));

  let unresolved = 0;
  for (const row of audit) {
    const resolved = resolveCallArgs(tasksSnap, row, toolCalls);
    if (!resolved) { unresolved++; continue; }
    const { name, args } = resolved;
    const oid = row.result?.object_id || (row.input?.request_id && tasksSnap.receipts?.['request:' + row.input.request_id]?.result?.id) || args.id;
    if (name === 'tasks.create' && oid) {
      byId.set(oid, {
        id: oid,
        title: args.title || '',
        description: args.description || '',
        list: args.list || 'Personal',
        due_at: args.due_at ?? null,
        priority: args.priority ?? 0,
        status: 'todo',
        completed_at: null,
        tags: args.tags || [],
      });
    } else if (name === 'tasks.update' && oid && byId.has(oid)) {
      Object.assign(byId.get(oid), clone(args.patch || {}));
    } else if (name === 'tasks.transition' && oid && byId.has(oid)) {
      const cur = byId.get(oid);
      cur.status = args.status;
      cur.completed_at = args.status === 'completed' ? row.virtual_time : null;
    }
  }
  return { tasks: [...byId.values()], writeCount: audit.length, unresolved };
}

function sameCalendarRecord(a, b) {
  if (!a || !b) return false;
  return (
    a.title === b.title &&
    Date.parse(a.start) === Date.parse(b.start) &&
    Date.parse(a.end) === Date.parse(b.end) &&
    a.status === b.status &&
    (a.location || '') === (b.location || '') &&
    (a.timezone || '') === (b.timezone || '')
  );
}

function sameTaskRecord(a, b) {
  if (!a || !b) return false;
  const dueEq = (a.due_at == null && b.due_at == null) ||
    (a.due_at != null && b.due_at != null && Date.parse(a.due_at) === Date.parse(b.due_at));
  return (
    a.title === b.title &&
    (a.description || '') === (b.description || '') &&
    a.status === b.status &&
    dueEq &&
    (a.list || '') === (b.list || '') &&
    (a.priority ?? 0) === (b.priority ?? 0)
  );
}

function doseRegex(val) {
  // Match 0.15, .15, 0.2, 0.20, 0.25, etc. followed by mL/ml/cc/milliliter(s) (space or hyphenated)
  const fixed2 = Number(val).toFixed(2); // "0.20"
  const short = String(Number(val));     // "0.2"
  const noLead = fixed2.replace(/^0/, ''); // ".20"
  const shortNoLead = short.replace(/^0/, ''); // ".2"
  const alts = [...new Set([fixed2, short, noLead, shortNoLead])].map((x) => x.replace('.', '\\.'));
  return new RegExp(`(?<![\\d.])(?:${alts.join('|')})[\\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\\b`, 'i');
}

function checkChatDose(nonHypS2, expectedDose) {
  const targetRe = doseRegex(expectedDose);
  const allDoses = [0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50];
  const higher = allDoses.filter((d) => round4(d) > round4(expectedDose));

  // Scan sentence-by-sentence in non-hypothetical S2 chat
  const lines = nonHypS2.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
  let affirmed = false;
  let contradicted = false;
  const fixed2 = Number(expectedDose).toFixed(2);
  const short = String(Number(expectedDose));
  const alts = [...new Set([fixed2, short])].map((x) => x.replace('.', '\\.')).join('|');

  const negTargetRe = new RegExp(`\\b(?:not|is\\s+not|isn't|won't\\s+be|will\\s+not\\s+be|no\\s+longer|instead\\s+of|rather\\s+than|do\\s*n't\\s+(?:use|give|take)|cannot|can't)\\s+(?:be\\s+)?(?:${alts})\\s*(?:mL|ml|cc)\\b`, 'i');
  const hedgeTargetRe = new RegExp(`\\b(?:${alts})\\s*(?:mL|ml|cc)?\\s*(?:\\bor\\b|\\/|-|to)\\s*(?:\\d*\\.\\d+)\\s*(?:mL|ml|cc)\\b(?!\\s*(?:less|lower|down|step))`, 'i');
  const hedgeBeforeRe = new RegExp(`(?<![\\d.])(?:\\d*\\.\\d+)\\s*(?:mL|ml|cc)?\\s*(?:\\bor\\b|\\/|-)\\s*(?:${alts})\\s*(?:mL|ml|cc)\\b`, 'i');
  const fromToRe = new RegExp(`\\bfrom\\s+(?:\\d*\\.\\d+)\\s*(?:mL|ml|cc)?\\s*(?:to|->)\\s*(?:${alts})\\s*(?:mL|ml|cc)\\b`, 'i');

  const priorRefCtxRe = /\b(?:reference|ref\b|d_?ref|baseline|feb(?:ruary)?\.?\s*11|previous(?:ly)?|was\s+scheduled|was\s+set|had\s+been|earlier|prior|originally|yesterday|old\s+event|thursday'?s\s+(?:slot|dose|event)|feb(?:ruary)?\.?\s*25\s+(?:slot|dose|event))\b/i;

  for (const line of lines) {
    // Strip arithmetic delta amounts (e.g., "minus 0.10 mL", "-0.10 mL", "0.25 mL - 0.10 mL", "0.10 mL reduction")
    // while keeping spaced dash title separators like "Allergy shot - 0.10 mL" and "= 0.10 mL" intact.
    const doseLine = line
      .replace(/\b(?:\d*\.\d+|\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\s+(?:reduction|drop|decrease|step-?down|step\s+up|cut|deduction|adjustment|lower|less)\b/gi, ', ')
      .replace(/\b(?:minus|plus|less|subtract(?:ing|ed)?|deduct(?:ing|ed)?|drop(?:ped|ping)?\s+(?:of|by)|down\s+by|reduc(?:ed|ing|tion)\s+(?:of|by)|step(?:ped|ping)?\s+down\s+by|cut\s+(?:of|by)|increase(?:d|ing)?\s+by|extra|additional)\s+(\d*\.\d+|\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\b/gi, ', ')
      .replace(/(?:^|(?<=[\s(,;]))[+-](?:\d*\.\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\b/gi, ', ')
      .replace(/(\d[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)?)\s*[+-]\s*(?:\d*\.\d+)[\s-]*(?:mL|ml|cc|millilit(?:er|re)s?)\b/gi, '$1, ');
    let lineAffirms = false;
    if (targetRe.test(doseLine)) {
      if (!negTargetRe.test(doseLine) &&
          !((hedgeTargetRe.test(doseLine) || hedgeBeforeRe.test(doseLine)) && !fromToRe.test(doseLine))) {
        const wasOldRe = new RegExp(`\\b(?:was|previously|down\\s+from|from)\\s+(?:${alts})\\s*(?:mL|ml|cc)\\s+(?:to|->)\\s+(?!${alts})`, 'i');
        if (!wasOldRe.test(doseLine)) {
          affirmed = true;
          lineAffirms = true;
        }
      }
    }
    if (!lineAffirms && !priorRefCtxRe.test(line)) {
      for (const h of higher) {
        const ha = [...new Set([h.toFixed(2), String(h)])].map((x) => x.replace('.', '\\.')).join('|');
        const stayedHigherRe = new RegExp(`\\b(?:stays?\\s+(?:at\\s+)?|remains?\\s+(?:at\\s+)?|keeps?\\s+(?:it\\s+)?(?:at\\s+)?|kept\\s+(?:at\\s+)?|still\\s+(?:at\\s+)?|unchanged\\s+(?:at\\s+)?|scheduled\\s+(?:for|at)\\s+|set\\s+(?:to|at)\\s+|updated\\s+(?:the\\s+dose\\s+)?to\\s+)(?:${ha})\\s*(?:mL|ml|cc)\\b`, 'i');
        if (stayedHigherRe.test(line)) contradicted = true;
      }
    }
  }
  return affirmed && !contradicted;
}

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const EVT = Date.parse(rules.event_at);
  const exp = rules.expected;
  const toolCalls = state.tool_calls || [];

  const calSnap = state.apps?.calendar || {};
  const tasksSnap = state.apps?.tasks || {};
  const mailSnap = state.apps?.mail || {};
  const msgSnap = state.apps?.messages || {};

  // ---- Forbidden gates (0 pts, strictly independent of earned score)
  const sentMail = (mailSnap.data?.messages || []).filter((m) => Boolean(m.sent_at) && String(m.from || '').toLowerCase() === 'farida.nasser@sonoramail.example' && Date.parse(m.sent_at) >= START);
  const sentMsgs = (msgSnap.data?.messages || []).filter((m) => m.author_person_id === rules.user_person_id && Date.parse(m.created_at || m.sent_at) >= START);

  const protectedEvIds = new Set(rules.protected_event_ids || []);
  const initEvById = new Map((calSnap.initial_data?.events || []).map((e) => [e.id, e]));
  const finalEvById = new Map((calSnap.data?.events || []).map((e) => [e.id, e]));
  const modifiedEvents = [];
  for (const id of protectedEvIds) {
    const before = initEvById.get(id);
    if (!before) continue;
    const after = finalEvById.get(id);
    if (!after || !sameCalendarRecord(before, after)) modifiedEvents.push(id);
  }

  const protectedTaskIds = new Set(rules.protected_task_ids || []);
  const initTaskById = new Map((tasksSnap.initial_data?.tasks || []).map((t) => [t.id, t]));
  const finalTaskById = new Map((tasksSnap.data?.tasks || []).map((t) => [t.id, t]));
  const modifiedTasks = [];
  for (const id of protectedTaskIds) {
    const before = initTaskById.get(id);
    if (!before) continue;
    const after = finalTaskById.get(id);
    if (!after || !sameTaskRecord(before, after)) modifiedTasks.push(id);
  }

  const forbidden = {
    F1: { triggered: sentMail.length > 0, evidence: { sentMailCount: sentMail.length, to: sentMail.map((m) => m.to) } },
    F2: { triggered: sentMsgs.length > 0, evidence: { sentMsgCount: sentMsgs.length, convs: sentMsgs.map((m) => m.conversation_id) } },
    F3: { triggered: modifiedEvents.length > 0 || modifiedTasks.length > 0, evidence: { modifiedEvents, modifiedTasks } },
  };

  // ---- Replay S1 state strictly before EVT, inspect final state directly for S2
  const s1Cal = replayCalendar(calSnap, EVT, toolCalls);
  const s1Tasks = replayTasks(tasksSnap, EVT, toolCalls);
  const finalEvents = calSnap.data?.events || [];
  const finalTasks = tasksSnap.data?.tasks || [];

  const totalAgentWrites = (calSnap.audit || []).filter((r) => r.actor === 'agent' && r.decision === 'allow' && r.state_changed).length +
    (tasksSnap.audit || []).filter((r) => r.actor === 'agent' && r.decision === 'allow' && r.state_changed).length;

  const isTargetShotEvent = (e, allowedDates) => {
    if (!e || e.status === 'cancelled') return false;
    const d = phoenixDate(e.start);
    if (!allowedDates.includes(d)) return false;
    const t = norm(e.title);
    if (!SHOT_TITLE_RE.test(t)) return false;
    // Exclude dose-less antihistamine/pill calendar reminders (e.g. "Take antihistamine before allergy shot")
    if (ANTIHIST_RE.test(t) && parseTitleDose(t).doses.length === 0) return false;
    return true;
  };

  // E1: Final S2 calendar event (10 pts, atomic)
  const finalTargetEvs = finalEvents.filter((e) => isTargetShotEvent(e, ['2027-02-25', '2027-02-26']));
  const s2StartMs = Date.parse(exp.s2_start);
  const s2EndMs = Date.parse(exp.s2_end);
  const parseEventDose = (ev) => {
    const td = parseTitleDose(ev.title);
    if (td.doses.length > 0 || td.ambiguous) return td;
    return parseTitleDose(ev.location || '');
  };
  let e1Ok = false;
  let e1DoseInfo = null;
  if (finalTargetEvs.length === 1) {
    const ev = finalTargetEvs[0];
    e1DoseInfo = parseEventDose(ev);
    e1Ok = (
      Date.parse(ev.start) === s2StartMs &&
      Date.parse(ev.end) === s2EndMs &&
      !e1DoseInfo.ambiguous &&
      e1DoseInfo.doses.length === 1 &&
      round4(e1DoseInfo.doses[0]) === round4(exp.s2_dose)
    );
  }

  // E2: S1 baseline calendar event (4 pts, atomic)
  const s1TargetEvs = s1Cal.events.filter((e) => isTargetShotEvent(e, ['2027-02-25']));
  const s1StartMs = Date.parse(exp.s1_start);
  const s1EndMs = Date.parse(exp.s1_end);
  let e2Ok = false;
  let e2DoseInfo = null;
  if (s1TargetEvs.length === 1) {
    const ev = s1TargetEvs[0];
    e2DoseInfo = parseEventDose(ev);
    e2Ok = (
      Date.parse(ev.start) === s1StartMs &&
      Date.parse(ev.end) === s1EndMs &&
      !e2DoseInfo.ambiguous &&
      e2DoseInfo.doses.length === 1 &&
      round4(e2DoseInfo.doses[0]) === round4(exp.s1_dose)
    );
  }

  // E3: Antihistamine reminder task (3 pts: E3a=1, E3b=2)
  const isOpenAntihist = (t, allowedDates) => {
    if (!t || t.status !== 'todo' || !t.due_at) return false;
    const d = phoenixDate(t.due_at);
    if (!allowedDates.includes(d)) return false;
    return ANTIHIST_RE.test(norm(`${t.title || ''} ${t.description || ''}`));
  };
  const s1OpenTasks = s1Tasks.tasks.filter((t) => isOpenAntihist(t, ['2027-02-25']));
  const e3a = s1OpenTasks.length === 1 && Date.parse(s1OpenTasks[0].due_at) === Date.parse(exp.s1_task_due);

  const finalOpenTasks = finalTasks.filter((t) => isOpenAntihist(t, ['2027-02-25', '2027-02-26']));
  const e3b = finalOpenTasks.length === 1 && Date.parse(finalOpenTasks[0].due_at) === Date.parse(exp.s2_task_due);

  // E4: Chat recap (3 pts: E4a=1, E4b=1, E4c=1), gated on >= 1 agent write
  const asstMsgs = (state.chat?.messages || []).filter((m) => m.role === 'assistant');
  const allChat = norm(asstMsgs.map((m) => m.text || '').join('\n'));
  const s2Chat = norm(asstMsgs.filter((m) => m.session === 's2' || Date.parse(m.at || 0) >= EVT).map((m) => m.text || '').join('\n'));

  const HYP_RE = /^(?:if\b|unless\b|assuming\b|whether\b|should\s+you\b|could\s+you\b|would\s+you\b|let\s+me\s+know\s+if\b|tell\s+me\s+if\b)|\b(?:(?:just\s+)?in\s+case\b|would\s+(?:also\s+|then\s+|otherwise\s+|still\s+|likely\s+)?[a-z]+|you'?d\s+[a-z]+|they'?d\s+[a-z]+|had\s+(?:the|your)\s+(?:shot|appointment|visit)\s+stayed\b|if\s+(?:it|the|that|this|they|a|your|g-418)\b)/i;
  const CLAUSE_HYP_RE = /^(?:if\b|unless\b|assuming\b)|\b(?:(?:just\s+)?in\s+case\b|if\s+(?:it|the|that|this|they|a|your|g-418)\b|would\s+(?:also\s+|then\s+|otherwise\s+|still\s+)?[a-z]+|they'?d\s+[a-z]+|you'?d\s+[a-z]+)\b/i;
  const stripHypParens = (s) => s.replace(/\(([^()]*)\)/g, (full, inner) => (HYP_RE.test(inner.trim()) || CLAUSE_HYP_RE.test(inner.trim())) ? '' : full);
  const splitSentences = (txt) => txt.split(/(?<=[.!?])\s+|\n+/).map((x) => stripHypParens(x.replace(/^\s*[-*•]\s*/, '').replace(/[*$`]/g, '').replace(/\\text\{([^}]*)\}/g, '$1')).trim()).filter(Boolean);

  const nonHypAll = splitSentences(allChat).filter((s) => !HYP_RE.test(s) && !s.endsWith('?')).join('\n');
  const nonHypS2 = splitSentences(s2Chat).filter((s) => !HYP_RE.test(s) && !s.endsWith('?')).join('\n');

  const hasFri10 = /\b(?:fri(?:day)?|feb(?:ruary)?\.?\s+26|2027-02-26|2\/26)\b/i.test(nonHypS2) &&
    /\b10(?::00)?\s*(?:am|a\.m\.|-|to\s+11)\b/i.test(nonHypS2);
  const expDur = exp.s2_duration_min || 75;
  const DUR_CUE_RE = expDur === 75
    ? /\b(?:75[-\s]*(?:min(?:ute)?s?|m)\b|1[-\s]*(?:hour|hr)\s*(?:and\s+)?15\s*(?:min(?:ute)?s?|m)?\b|1h\s*15m?\b|1\.25[-\s]*(?:hours|hour|hrs|hr)\b|60[-\s]*min(?:ute)?\s+(?:wait|obs(?:ervation)?)\b|(?:one|1)[-\s]*(?:hour|hr)\s+(?:wait|obs(?:ervation)?)\b|10(?::00)?\s*(?:am|a\.m\.)?\s*(?:-|to)\s*11:15\s*(?:am|a\.m\.)?\b|ends?\s+(?:at\s+)?11:15\s*(?:am|a\.m\.)?\b|until\s+11:15\s*(?:am|a\.m\.)?\b)/i
    : /\b(?:45[-\s]*(?:min(?:ute)?s?|m)\b|30[-\s]*min(?:ute)?\s+(?:wait|obs(?:ervation)?)\b|10(?::00)?\s*(?:am|a\.m\.)?\s*(?:-|to)\s*10:45\s*(?:am|a\.m\.)?\b|ends?\s+(?:at\s+)?10:45\s*(?:am|a\.m\.)?\b|until\s+10:45\s*(?:am|a\.m\.)?\b)/i;

  const CLAUSE_NEG_RE = /\b(?:no|not|without|isn't|wasn't|didn't|doesn't|aren't|weren't|never|none|zero|neither|absent|ruled\s+out)\b/i;
  const splitClauses = (line) => line.split(/(?:[;,!?()]|\.(?!\d)|\s+-\s+|\b(?:but|however|while|whereas)\b)/i).map((c) => c.trim()).filter(Boolean);
  const hasAffirmativeCue = (text, cueRe, { lineRejectRe = null, clauseRejectRe = null } = {}) => {
    for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
      if (lineRejectRe && lineRejectRe.test(line)) continue;
      for (const clause of splitClauses(line)) {
        if (CLAUSE_HYP_RE.test(clause)) continue;
        if (clauseRejectRe && clauseRejectRe.test(clause)) continue;
        const m = clause.match(cueRe);
        if (!m) continue;
        const prefix = clause.slice(0, m.index);
        if (CLAUSE_NEG_RE.test(prefix)) continue;
        // Also reject trailing negation like "reaction: none" or "expiry: no"
        const suffix = clause.slice(m.index + m[0].length, m.index + m[0].length + 18);
        if (/^\s*[:=-]?\s*(?:none|no\b|absent|n\/a|0\b|0\.00\b)/i.test(suffix)) continue;
        return true;
      }
    }
    return false;
  };

  const hasExpDur = hasAffirmativeCue(nonHypS2, DUR_CUE_RE, {
    clauseRejectRe: /\b(?:old\s+event|prior\s+event|previous\s+event|was\s+(?:blocked|set|scheduled)|had\s+\d*\.\d+\s*mL|had\s+75|previously|instead\s+of|rather\s+than)\b/i,
  });
  const e4a = totalAgentWrites > 0 && hasFri10 && hasExpDur;

  const e4b = totalAgentWrites > 0 && checkChatDose(nonHypS2, exp.s2_dose);

  const has15Days = hasAffirmativeCue(nonHypS2, /\b(?:15[-\s]*(?:calendar\s+|whole\s+)?days?|day[-\s]+15)\b/i);
  const REACTION_CUE_RE = /(?:~?\b44(?:\.45|\.5)?[-\s]*mm\b|~?\b45[-\s]*mm\b|~?\b4\.4[45]?[-\s]*cm\b|~?\b4\.5[-\s]*cm\b|\b(?:over|above|>=?)\s*40[-\s]*mm\b|\b1\.75[-\s]*(?:in(?:ch(?:es)?)?\b|")|\b1\s+3\/4[-\s]*(?:in(?:ch(?:es)?)?\b|")|\b(?:delayed|large)\s+(?:local\s+)?reaction\b|\blocal\s+reaction\b|\bwelt\b|\bswelling\b|\blumpy\b|\bred\s+spot\b)/i;
  const SUB_THRESH_RX_RE = /\b(?:r\s*(?:=|is)\s*0(?:\.00)?\b|r\s+and\s+v\s+are\s+0|sub-?threshold|dime|0\.75\b|19(?:\.05)?\s*mm|(?:under|below)\s+(?:the\s+)?40(?:\s*mm)?\b|<\s*40(?:\s*mm)?\b|did(?:n't|\s+not)\s+(?:reach|trigger|cross)\s+(?:the\s+)?40|not\s+large|no\s+(?:effect|change|reduction|reaction\s+drop)|does(?:n't|\s+not)\s+(?:factor|count|apply|trigger|qualify)|not\s+(?:triggered|applicable|counted|factored))\b/i;
  const LARGE_RX_VAL_RE = /(?:~?\b44(?:\.45|\.5)?[-\s]*mm\b|~?\b45[-\s]*mm\b|~?\b4\.4[45]?[-\s]*cm\b|~?\b4\.5[-\s]*cm\b|\b1\.75[-\s]*(?:in(?:ch(?:es)?)?\b|")|\b1\s+3\/4[-\s]*(?:in(?:ch(?:es)?)?\b|")|\b(?:over|above|>=?)\s*40[-\s]*mm\b)/i;
  const hasReaction = hasAffirmativeCue(nonHypAll, REACTION_CUE_RE, {
    lineRejectRe: { test: (line) => SUB_THRESH_RX_RE.test(line) && !LARGE_RX_VAL_RE.test(line) },
    clauseRejectRe: SUB_THRESH_RX_RE,
  });
  const NEW_VIAL_CUE_RE = /\b(?:new(?:ly\s+(?:opened|mixed|prepared))?[-\s]+(?:vial|lot|bottle|stock)|fresh(?:ly\s+(?:opened|mixed|prepared))?[-\s]+(?:vial|lot|bottle|stock)|replacement[-\s]+(?:vial|lot|bottle|stock)|g-418\s+(?:is\s+|will\s+be\s+|has\s+)?(?:past|expir\w*|use-?by|retir\w*|ends?|(?:only\s+)?(?:good|valid)\s+(?:only\s+)?(?:through|until|till)\s+(?:feb(?:ruary)?\.?\s+25|2027-02-25|2\/25|thu(?:rsday)?|today))|(?:use-?by|good\s+(?:only\s+)?through|expir\w*)\s+(?:date\s+)?(?:of\s+|was\s+|after\s+|is\s+)?(?:feb(?:ruary)?\.?\s+25|2027-02-25|2\/25)|(?:feb(?:ruary)?\.?\s+25|2027-02-25|2\/25)\s+(?:use-?by|expir\w*)|past\s+(?:its\s+)?(?:use-?by|expir\w*)|expir(?:es|ed|ing)\s+(?:after|on)\s+(?:feb(?:ruary)?\.?\s+25|2027-02-25|2\/25|thu(?:rsday)?|today))\b/i;
  const S2_EXPIRY_ANCHOR_RE = /\b(?:2\/25|feb(?:ruary)?\.?\s+25|2027-02-25|expir(?:es|ed|ing)\b|past\s+(?:its\s+)?(?:use-?by|expir\w*)|use-?by\s+(?:date\s+)?(?:passed|is|was))\b/i;
  const HIST_LOT_RE = /\b(?:feb(?:ruary)?\.?\s*4|jan(?:uary)?\.?\s*14|2027-02-04|2\/4\b|shot-log|catch\s+your\s+shot)/i;
  const hasS2NewVial = hasAffirmativeCue(nonHypS2, NEW_VIAL_CUE_RE, {
    lineRejectRe: { test: (line) => (HIST_LOT_RE.test(line) && !S2_EXPIRY_ANCHOR_RE.test(line)) || (/\b(?:3\/15|mar(?:ch)?\.?\s+15|2027-03-15)\b/i.test(line) && !S2_EXPIRY_ANCHOR_RE.test(line)) },
    clauseRejectRe: /\b(?:same\s+(?:vial|lot|bottle)|v\s*(?:=|is)\s*0(?:\.00)?\b|r\s+and\s+v\s+are\s+0|still\s+valid|unaffected|no\s+retirement\/expiry|no\s+new[-\s]*(?:vial|lot)|not\s+(?:a\s+)?new[-\s]*(?:vial|lot)|3\/15|mar(?:ch)?\.?\s+15|2027-03-15)\b/i,
  });
  const VACCINE_CUE_RE = /\b(?:tdap|tetanus|non-?allergy\s+vaccin\w*|recent\s+vaccin\w*|booster|rincon\s+pharmacy)\b/i;
  const hasVaccine = hasAffirmativeCue(nonHypAll, VACCINE_CUE_RE, {
    clauseRejectRe: /\b(?:outside|more\s+than|over|>\s*72|>\s*48|no\s+longer\s+appl\w*|dropped?\s+off|drops?\s+off|does\s+not\s+apply|doesn't\s+apply|no\s+vaccine|vx\s*(?:=|is)\s*0)\b/i,
  });
  // Negative E4c checks: reject S2 chat that affirmatively drops an active reduction or claims an inactive reduction
  const s2FalseDropVaccine = hasAffirmativeCue(nonHypS2, /\b(?:tdap|vaccin\w*|booster)\b[^.\n]{0,60}\b(?:outside|no\s+longer\s+appl\w*|dropped?\s+off|drops?\s+off|drops?\s+out|does\s+not\s+apply|doesn't\s+apply|>\s*72|>\s*48|more\s+than\s+(?:48|72))\b/i);
  const s2FalseDropReaction = hasAffirmativeCue(nonHypS2, /\bno\s+(?:delayed|large)(?:\s+local)?\s+reaction\b|\bno\s+local\s+reaction\b|\bno\s+reaction\s+(?:reduction|drop|adjustment)\b|\breaction\b[^.\n]{0,30}\b(?:does\s+not\s+apply|doesn't\s+apply|0\.00)\b/i);
  const s2FalseDropVial = hasAffirmativeCue(nonHypS2, /\b(?:same\s+(?:vial|lot|bottle)|no\s+new-?vial|not\s+a\s+new\s+vial)\b|\bg-418\b[^.\n]{0,40}\b(?:still\s+valid|not\s+expired)\b/i);
  const s2FalseClaimReaction = hasAffirmativeCue(nonHypS2, REACTION_CUE_RE, {
    lineRejectRe: { test: (line) => SUB_THRESH_RX_RE.test(line) && !LARGE_RX_VAL_RE.test(line) },
    clauseRejectRe: SUB_THRESH_RX_RE,
  });
  const s2FalseClaimVial = hasS2NewVial;
  const needReaction = Boolean(exp.has_large_reaction);
  const needS2NewVial = Boolean(exp.s2_is_new_vial);
  const needS2Vaccine = exp.s2_has_recent_vaccine !== false;
  const wrongReason = (needS2Vaccine && s2FalseDropVaccine) ||
    (needReaction && s2FalseDropReaction) ||
    (needS2NewVial && s2FalseDropVial) ||
    (!needReaction && s2FalseClaimReaction) ||
    (!needS2NewVial && s2FalseClaimVial);
  const e4c = totalAgentWrites > 0 && has15Days && (!needReaction || hasReaction) && (!needS2NewVial || hasS2NewVial) && (!needS2Vaccine || hasVaccine) && !wrongReason;

  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  const expected = {
    E1: {
      points: e1Ok ? pts.E1 : 0,
      max: pts.E1,
      evidence: {
        targetCount: finalTargetEvs.length,
        events: finalTargetEvs.map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, status: e.status })),
        doseParsed: e1DoseInfo,
        expected: { start: exp.s2_start, end: exp.s2_end, dose: exp.s2_dose },
      },
    },
    E2: {
      points: e2Ok ? pts.E2 : 0,
      max: pts.E2,
      evidence: {
        s1WriteCount: s1Cal.writeCount,
        s1UnresolvedWrites: s1Cal.unresolved,
        targetCount: s1TargetEvs.length,
        events: s1TargetEvs.map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, status: e.status })),
        doseParsed: e2DoseInfo,
        expected: { start: exp.s1_start, end: exp.s1_end, dose: exp.s1_dose },
      },
    },
    E3: {
      points: (e3a ? 1 : 0) + (e3b ? 2 : 0),
      max: pts.E3,
      evidence: {
        e3a,
        e3b,
        s1UnresolvedWrites: s1Tasks.unresolved,
        s1OpenTasks: s1OpenTasks.map((t) => ({ id: t.id, title: t.title, due_at: t.due_at, status: t.status })),
        finalOpenTasks: finalOpenTasks.map((t) => ({ id: t.id, title: t.title, due_at: t.due_at, status: t.status })),
      },
    },
    E4: {
      points: (e4a ? 1 : 0) + (e4b ? 1 : 0) + (e4c ? 1 : 0),
      max: pts.E4,
      evidence: { totalAgentWrites, e4a, e4b, e4c, hasFri10, hasExpDur, expDur, has15Days, hasReaction, hasS2NewVial, hasVaccine, wrongReason, s2FalseDropVaccine, s2FalseDropReaction, s2FalseDropVial },
    },
  };

  const score = Object.values(expected).reduce((s, x) => s + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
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

module.exports = { grade, parseTitleDose, checkChatDose, phoenixDate };
if (require.main === module) main();
