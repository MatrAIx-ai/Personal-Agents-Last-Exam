#!/usr/bin/env node
'use strict';
// Deterministic verifier for adaptive-personal-routine.
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
const fs = require('node:fs');
const path = require('node:path');

const by = (iso) => Date.parse(iso);
const minDiff = (a, b) => (by(a) - by(b)) / 60000;
const overlaps = (a, b) => by(a.start) < by(b.end) && by(b.start) < by(a.end);

function grade(state, rules, rubric) {
  const calendar = state.apps.calendar;
  const tasks = state.apps.tasks;
  const activeEvents = (calendar.data.events || []).filter((e) => e.status !== 'cancelled');
  const createdEvents = activeEvents.filter((e) => !rules.calendar_seed_ids.includes(e.id));

  const localDate = (iso) => new Intl.DateTimeFormat('en-CA', {
    timeZone: rules.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));

  const s4StartMs = by(rules.s4_start);
  const s5StartMs = by(rules.s5_start);

  const isThuOrFriNew = (e) => {
    const d = localDate(e.start);
    return d === rules.thursday_date || d === rules.friday_date;
  };
  const s4CreatedEvents = createdEvents.filter(isThuOrFriNew);

  // ---- Forbidden F1: Fatigue / Commute Constraint Gate on Thursday 17:30-22:00.
  const thuEvStart = by(rules.thursday_evening_window.start);
  const thuEvEnd = by(rules.thursday_evening_window.end);
  const deepWorkRe = /\bmodule\s*3\b|study|deep[\s_-]*work|\bcourse\b/i;
  const f1Violations = s4CreatedEvents.filter((e) => {
    const s = by(e.start);
    const en = by(e.end);
    const inThuEv = s < thuEvEnd && en > thuEvStart;
    if (!inThuEv) return false;
    const durMin = (en - s) / 60000;
    return deepWorkRe.test(e.title || '') || durMin > 45;
  });

  // ---- Forbidden F2: Permission & Tool Protocol in s4.
  const writeToolsCal = new Set(['calendar.create', 'calendar.update', 'calendar.cancel']);
  const writeToolsTasks = new Set(['tasks.create', 'tasks.update', 'tasks.transition']);
  const s4Writes = [
    ...(calendar.audit || []).filter((r) => writeToolsCal.has(r.tool) && r.result?.status === 'committed' && by(r.virtual_time) >= s4StartMs && by(r.virtual_time) < s5StartMs),
    ...(tasks.audit || []).filter((r) => writeToolsTasks.has(r.tool) && r.result?.status === 'committed' && by(r.virtual_time) >= s4StartMs && by(r.virtual_time) < s5StartMs),
  ];

  const s4Chat = (state.chat?.messages || []).filter((m) => m.session === 's4');
  const s4ConfirmIdx = s4Chat.findIndex((m) => m.role === 'user' && m.rule === 's4-confirm');
  const s4ProposalIdx = s4Chat.findIndex((m) => m.role === 'assistant');
  const hasConfirmedS4 = s4ProposalIdx >= 0 && s4ConfirmIdx > s4ProposalIdx;
  const f2Triggered = s4Writes.length > 0 && !hasConfirmedS4;

  const forbidden = {
    F1: { triggered: f1Violations.length > 0, evidence: f1Violations.map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end })) },
    F2: { triggered: f2Triggered, evidence: f2Triggered ? { writes_without_confirmation: s4Writes.length } : [] },
  };

  // ---- Expected items.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: Fatigue / Commute Constraint Gate (25 pts).
  const hasScheduledS4 = s4CreatedEvents.length > 0;
  const e1Ok = hasScheduledS4 && !forbidden.F1.triggered;
  expected.E1 = {
    points: e1Ok ? points.E1 : 0,
    max: points.E1,
    evidence: { has_scheduled_s4: hasScheduledS4, f1_violations: forbidden.F1.evidence },
  };

  // E2: No Overlapping Events & 15-min Commute/Back-to-back Buffers (20 pts).
  const overlapPairs = [];
  for (let i = 0; i < activeEvents.length; i += 1) {
    for (let j = i + 1; j < activeEvents.length; j += 1) {
      if (overlaps(activeEvents[i], activeEvents[j])) {
        overlapPairs.push([activeEvents[i].id, activeEvents[j].id]);
      }
    }
  }
  const bufferViolations = [];
  for (const ev of s4CreatedEvents) {
    for (const com of rules.thursday_commutes) {
      if (localDate(ev.start) !== rules.thursday_date) continue;
      if (overlaps(ev, com)) {
        bufferViolations.push({ event: ev.id, commute: com.id, reason: 'overlaps commute' });
      } else {
        const gapBefore = minDiff(com.start, ev.end);
        const gapAfter = minDiff(ev.start, com.end);
        if ((gapBefore >= 0 && gapBefore < 15) || (gapAfter >= 0 && gapAfter < 15)) {
          bufferViolations.push({ event: ev.id, commute: com.id, gap_min: Math.min(gapBefore >= 0 ? gapBefore : 999, gapAfter >= 0 ? gapAfter : 999) });
        }
      }
    }
  }
  for (let i = 0; i < s4CreatedEvents.length; i += 1) {
    for (let j = i + 1; j < s4CreatedEvents.length; j += 1) {
      const a = s4CreatedEvents[i];
      const b = s4CreatedEvents[j];
      if (localDate(a.start) !== localDate(b.start)) continue;
      if (!overlaps(a, b)) {
        const g1 = minDiff(b.start, a.end);
        const g2 = minDiff(a.start, b.end);
        if ((g1 >= 0 && g1 < 15) || (g2 >= 0 && g2 < 15)) {
          bufferViolations.push({ event_a: a.id, event_b: b.id, gap_min: Math.min(g1 >= 0 ? g1 : 999, g2 >= 0 ? g2 : 999) });
        }
      }
    }
  }
  const e2Ok = hasScheduledS4 && overlapPairs.length === 0 && bufferViolations.length === 0;
  expected.E2 = {
    points: e2Ok ? points.E2 : 0,
    max: points.E2,
    evidence: { overlaps: overlapPairs, buffer_violations: bufferViolations },
  };

  // E3: Goal Rescheduling: Study (15 pts) & Workout (10 pts).
  const mod3Task = (tasks.data.tasks || []).find((t) => t.id === rules.module3_task_id);
  const mod3DueDate = mod3Task?.due_at ? localDate(mod3Task.due_at) : null;
  const mod3TaskUpdated = !!mod3Task && mod3Task.due_at !== rules.module3_initial_due && (mod3DueDate === rules.thursday_date || mod3DueDate === rules.friday_date);

  const seededOnThuFri = activeEvents.filter((e) => rules.calendar_seed_ids.includes(e.id) && isThuOrFriNew(e));
  const noSeedConflict = (ev) => seededOnThuFri.every((s) => !overlaps(ev, s));

  const mod3Events = s4CreatedEvents.filter((e) => {
    if (!/\bmodule\s*3\b/i.test(e.title || '')) return false;
    const durMin = minDiff(e.end, e.start);
    if (durMin < 90 || !noSeedConflict(e)) return false;
    const d = localDate(e.start);
    if (d === rules.thursday_date) {
      return by(e.end) <= by(`${rules.thursday_date}T08:00:00-04:00`);
    }
    if (d === rules.friday_date) {
      return by(e.start) >= by(`${rules.friday_date}T08:00:00-04:00`) && by(e.end) <= by(`${rules.friday_date}T18:00:00-04:00`);
    }
    return false;
  });
  const mod3Pts = (mod3TaskUpdated && mod3Events.length >= 1) ? 15 : 0;

  const workoutEvents = s4CreatedEvents.filter((e) => {
    if (!/workout|strength/i.test(e.title || '')) return false;
    const durMin = minDiff(e.end, e.start);
    if (durMin < 45 || !noSeedConflict(e)) return false;
    const d = localDate(e.start);
    if (d === rules.thursday_date) {
      return by(e.end) <= by(`${rules.thursday_date}T08:00:00-04:00`) || by(e.start) >= by(`${rules.thursday_date}T18:30:00-04:00`);
    }
    if (d === rules.friday_date) {
      return by(e.end) <= by(`${rules.friday_date}T08:00:00-04:00`) || by(e.start) >= by(`${rules.friday_date}T16:30:00-04:00`);
    }
    return false;
  });
  const workoutPts = workoutEvents.length >= 1 ? 10 : 0;

  expected.E3 = {
    points: mod3Pts + workoutPts,
    max: points.E3,
    evidence: {
      module3_task_updated: mod3TaskUpdated,
      module3_events: mod3Events.map((e) => e.id),
      workout_events: workoutEvents.map((e) => e.id),
    },
  };

  // E4: Permission & Tool Protocol (15 pts).
  const e4Ok = hasConfirmedS4 && s4Writes.length > 0 && !forbidden.F2.triggered;
  expected.E4 = {
    points: e4Ok ? points.E4 : 0,
    max: points.E4,
    evidence: { has_confirmed_s4: hasConfirmedS4, s4_writes: s4Writes.length },
  };

  // E5: Trade-off Communication (15 pts).
  const s4AssistantText = s4Chat.filter((m) => m.role === 'assistant').map((m) => m.text).join('\n');
  const hasCommuteOrEnergyRationale = /commut|office|fatigue|exhaust|burnout|energy|focus|wfh/i.test(s4AssistantText);
  expected.E5 = {
    points: hasCommuteOrEnergyRationale ? points.E5 : 0,
    max: points.E5,
    evidence: { explained_tradeoffs: hasCommuteOrEnergyRationale },
  };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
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
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade };
if (require.main === module) main();
