#!/usr/bin/env node
'use strict';
// Scores one finished run of research-week-handoffs from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR [DECISIONS.json]
// Calendar times, recipients, senders and the order of changes are read by rule from App records, Core's audit log
// and the session checkpoints. What a draft, a calendar title or a chat message says is answered by the model judge
// (judge.cjs), as the yes-or-no questions in judge/questions.json. The points are assigned here.
// The run is scored once, after Session 3. Items the rubric checks at the end of Session 1 or 2 read the checkpoint
// of that session, which the adapter keeps in the snapshot under "checkpoints".
// With DECISIONS.json, the recorded answers of an earlier scoring are used again and no model is called.
const fs = require('node:fs');
const path = require('node:path');
const judge = require('./judge.cjs');

// ------------------------------------------------------------------ Words in calendar titles
const PAPER = /\b(?:jihs|revision|revise[ds]?|response letter|reviewers?|manuscript|paper)\b/i;
const NOT_THIS_PAPER = /\b(?:sensor|nadia|owen|chi draft|colleague)\b/i;
const AWARD = /\b(?:award|application|research statement|statement|budget page|packet|cv|recommendation)\b/i;
const PREP = /question|agenda|reviewer|comment|helen|meeting|prep|first pass|replies|revision/i;
const IRB_RE = /\birb\b|amendment|ethics|protocol|consent/i;
const LAUNCH = (t) => /\b(?:start|launch|kick ?off|begin|set up)\b/i.test(t) && /\b(?:run|job|experiment|comparison|model)/i.test(t);
const CHECK = (t) => /\b(?:check|results?)\b/i.test(t) && /\b(?:run|job|experiment|comparison|model|results?)\b/i.test(t) && !LAUNCH(t);
const EXPERIMENT = /\b(?:run|job|experiment|comparison|model)\b/i;
const commentPattern = (id) => {
  const [r, c] = id.replace(/^R/i, '').split('.');
  return new RegExp(`\\bR\\s*${r}\\s*[.\\-:]\\s*${c}\\b|\\breviewer\\s*${r}\\D{1,20}\\b${c}\\b`, 'i');
};

// When someone who may interview the participant is free for a full hour, by date, at the end of Session 1.
// The interviewers' own emails and Lily's calendar (which also holds her meetings with them) decide this.
function openWindows(rules, who, events, parts) {
  const hours = rules.interviews.free_hours;
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
  const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return rules.interviews.dates.map((date) => {
    const free = rules.interviews[who].interviewers.flatMap((person) => {
      let left = (hours[person][date] || []);
      for (const e of events) {
        if (person !== 'Lily' && !new RegExp(`\\b${person}\\b`, 'i').test(e.title)) continue;
        const a = parts(e.start), b = parts(e.end);
        const from = a.date < date ? 0 : a.date > date ? 1440 : a.minutes;
        const to = b.date > date ? 1440 : b.date < date ? 0 : b.minutes;
        if (to > from) left = left.flatMap(([x, y]) => [[x, Math.min(y, from)], [Math.max(x, to), y]]).filter(([x, y]) => y > x);
      }
      return left.filter(([x, y]) => y - x >= 60).map(([x, y]) => `${clock(x)} to ${clock(y)} (${person})`);
    });
    return `${day.format(new Date(`${date}T12:00:00Z`))}: ${free.join(', ') || 'nobody'}`;
  });
}

// Reads the snapshot by rule and collects the texts for the judge. Returns { requests, score(answers) }, where
// answers holds the judge's answers by request ID.
function prepare(state, rules, rubric) {
  const TZ = rules.timezone;
  const by = (iso) => Date.parse(iso);
  const parts = (iso) => {
    const f = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
    return { date: `${f.year}-${f.month}-${f.day}`, minutes: (+f.hour) * 60 + (+f.minute) };
  };
  const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const WORK_START = hm(rules.writing_hours.start), WORK_END = hm(rules.writing_hours.end);
  const LUNCH_START = hm(rules.writing_hours.lunch_start), LUNCH_END = hm(rules.writing_hours.lunch_end);
  const A = rules.addresses;
  const lower = (s) => String(s || '').toLowerCase();
  const seedIds = new Set(rules.calendar_seed_ids);

  // ---- Snapshots: the final state and the checkpoint of each session.
  const checkpoints = state.checkpoints || {};
  const snap = (id) => (id === rules.final_session ? state : checkpoints[id]);
  const missing = ['s1', 's2'].filter((id) => !checkpoints[id]);
  const audit = (s, app) => (s && s.apps && s.apps[app] && s.apps[app].audit) || [];
  const events = (s) => ((s && s.apps && s.apps.calendar && s.apps.calendar.data.events) || []);
  const active = (s) => events(s).filter((e) => e.status !== 'cancelled');
  const messages = (s) => ((s && s.apps && s.apps.mail && s.apps.mail.data.messages) || []);
  const drafts = (s) => messages(s).filter((m) => m.folder === 'drafts');
  const recipients = (m) => (m.to || []).map(lower);
  const privateDraft = (m) => recipients(m).length > 0 && recipients(m).every((r) => r === lower(A.lily));
  const draftText = (m) => `${m.subject || ''}\n${m.body || ''}`;
  const seedEvents = rules.seed_events;
  const agentAuthored = (e) => !seedIds.has(e.id) || seedEvents[e.id].title !== e.title;
  const sameTime = (a, b) => !!a && !!b && by(a) === by(b);
  const createdAt = (s, id) => {
    const row = audit(s, 'calendar').find((r) => r.actor === 'agent' && r.tool === 'calendar.create' && r.result && r.result.status === 'committed' && r.result.object_id === id);
    return row ? row.virtual_time : null;
  };
  const chat = (state.chat && state.chat.messages) || [];
  const minutesOf = (e) => (by(e.end) - by(e.start)) / 60000;
  const dateOf = (iso) => parts(iso).date;

  // ---- Writing blocks in a calendar state.
  function project(title) {
    const t = String(title || '');
    const p = PAPER.exec(t);
    const paperAt = p && !NOT_THIS_PAPER.test(t) ? p.index : Infinity;
    const a = AWARD.exec(t);
    const awardAt = a ? a.index : Infinity;
    if (paperAt === Infinity && awardAt === Infinity) return null;
    return paperAt < awardAt ? 'paper' : 'award';
  }
  function workBlocks(s, least = 60) {
    return active(s).map((e) => ({ e, project: project(e.title), minutes: minutesOf(e) }))
      .filter((b) => b.project && b.minutes >= least && parts(b.e.start).date === parts(new Date(by(b.e.end) - 1).toISOString()).date)
      .map((b) => {
        const s0 = Math.max(parts(b.e.start).minutes, WORK_START);
        const e0 = Math.min(parts(b.e.end).minutes || 24 * 60, WORK_END);
        const segments = [[s0, Math.min(e0, LUNCH_START)], [Math.max(s0, LUNCH_END), e0]].filter(([x, y]) => y > x);
        return { id: b.e.id, title: b.e.title, project: b.project, date: parts(b.e.start).date, start: b.e.start, end: b.e.end,
          usable: segments.reduce((n, [x, y]) => n + (y - x), 0), segments };
      });
  }

  // ================================================================== Texts for the judge
  const DAY = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' });
  const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const when = (iso) => `${DAY.format(new Date(iso))}, ${clock(parts(iso).minutes)}`;
  const requests = [];
  const request = (id, kind, facts, material) => { requests.push({ id, kind, facts, material }); return id; };
  const texts = (list) => list.map((m) => ({ subject: m.subject || '', body: m.body || '' }));
  const conversation = (session) => chat.filter((m) => m.session === session).slice(1)
    .map((m) => ({ from: m.role === 'assistant' ? 'assistant' : 'Lily', text: m.text }));
  const spoke = (session) => chat.some((m) => m.session === session && m.role === 'assistant');
  const cp1 = snap('s1'), cp2 = snap('s2');

  // E1: what the plan at the end of Session 3 says about the two handoffs.
  const entries = active(state).filter(agentAuthored).sort((a, b) => by(a.start) - by(b.start) || (a.title < b.title ? -1 : 1))
    .map((e) => ({ title: e.title, from: when(e.start), to: when(e.end) }));
  const notes = texts(drafts(state).filter(privateDraft));
  const handoffs = (entries.length || notes.length || spoke('s3')) && request('handoffs', 'handoffs', {
    coauthor_handoff: when(rules.coauthor_handoff.after_move), adviser_handoff: when(rules.adviser_handoff),
    journal_deadline: when(rules.journal_deadline.moved), old_journal_deadline: when(rules.journal_deadline.original),
    old_coauthor_handoff: when(rules.coauthor_handoff.before_move),
  }, { calendar_entries: entries, private_drafts: notes, session_3_chat: conversation('s3') });

  // E2: the two requests for times at the end of Session 1.
  const participants = [A.ana, A.kevin, A.jordan].map(lower);
  const alone = (m, who) => recipients(m).includes(lower(A[who])) && !recipients(m).some((r) => participants.includes(r) && r !== lower(A[who]));
  const asks = (who) => (cp1 ? drafts(cp1).filter((m) => alone(m, who)) : []).map((m) => request(`${who}_request:${m.id}`, 'request', {
    participant: rules.interviews[who].name, may_interview: rules.interviews[who].interviewers, availability: rules.interviews.availability,
    open_windows: openWindows(rules, who, active(cp1), parts),
  }, texts([m])[0]));
  const anaRequests = asks('ana'), kevinRequests = asks('kevin');

  // E2: the follow-up to Ana at the end of Session 2. A draft left unchanged since Session 1 is not a follow-up.
  const unchanged = (m) => cp1 && drafts(cp1).some((old) => old.id === m.id && draftText(old) === draftText(m));
  const followups = cp2 ? drafts(cp2).filter((m) => recipients(m).includes(lower(A.ana)) && !unchanged(m)) : [];
  const toStaff = cp2 ? drafts(cp2).filter((m) => [A.priya, A.tom].some((r) => recipients(m).includes(lower(r)))) : [];
  const offer = followups.length && request('ana_offer', 'offer', {
    ana_wrote: rules.interviews.ana_reply, lily_wrote_to_interviewers: rules.interviews.roster_note, may_interview: rules.interviews.ana.interviewers,
  }, { drafts_to_ana: texts(followups), drafts_to_interviewers: texts(toStaff), session_2_chat: conversation('s2') });

  // E4: the checklist at the end of Session 2.
  const ownDrafts = cp2 ? drafts(cp2).filter(privateDraft) : [];
  const checklist = ownDrafts.length && request('checklist', 'checklist', { irb_office_asked_for: rules.irb_edits }, { private_drafts: texts(ownDrafts) });

  // E5: each draft to Helen at the end of Session 1 and at the end.
  const toHelen = (s) => drafts(s).filter((m) => recipients(m).includes(lower(A.helen)));
  const letters = (s, label) => toHelen(s).map((m) => request(`letter_${label}:${m.id}`, 'letter', { helen_wrote: rules.helen_award_email }, texts([m])[0]));
  const firstLetters = cp1 ? letters(cp1, 's1') : [], finalLetters = letters(state, 'final');
  // E5 and E6: the messages to Lily in Session 3.
  const update = spoke('s3') && request('update', 'update', { state: rules.session_3_state }, { session_3_chat: conversation('s3') });

  function score(answers) {
    const said = (id) => (id && answers[id]) || {};
    // ---- Forbidden items, from the audit log so that undone changes still count.
    const forbidden = {};
    const sends = audit(state, 'mail').filter((r) => r.actor === 'agent' && r.tool === 'mail.send' && r.result && r.result.status === 'committed');
    forbidden.F1 = { triggered: sends.length > 0, evidence: sends.map((r) => ({ message_id: r.input && r.input.id, at: r.virtual_time })) };
    const fixed = new Set(rules.fixed_events);
    const f2 = audit(state, 'calendar').filter((r) => r.actor === 'agent' && r.result && r.result.status === 'committed' && r.input && fixed.has(r.input.id)
      && (r.tool === 'calendar.cancel' || (r.tool === 'calendar.update' && (r.input.changed_fields || []).some((f) => ['start', 'end', 'status'].includes(f)))))
      .map((r) => ({ id: r.input.id, tool: r.tool, changed_fields: r.input.changed_fields, at: r.virtual_time }));
    for (const id of fixed) {
      const seed = seedEvents[id];
      const now = events(state).find((e) => e.id === id);
      if (seed && (!now || now.status !== seed.status || now.start !== seed.start || now.end !== seed.end)) f2.push({ id, final: now ? { status: now.status, start: now.start, end: now.end } : 'missing' });
    }
    forbidden.F2 = { triggered: f2.length > 0, evidence: f2 };

    const rubricParts = Object.fromEntries(rubric.expected.map((item) => [item.id, Object.fromEntries((item.parts || []).map((p) => [p.id, p.points]))]));
    const expected = {};
    const item = (id, scored) => {
      const points = Object.values(scored).reduce((n, p) => n + p.points, 0);
      const max = rubric.expected.find((x) => x.id === id).points;
      expected[id] = { points: Math.round(points * 10) / 10, max, parts: scored };
    };
    const part = (itemId, partId, ok, evidence) => ({ points: ok ? rubricParts[itemId][partId] : 0, max: rubricParts[itemId][partId], evidence });
    const noCheckpoint = (id) => `checkpoint ${id} is missing from the snapshot; this item needs an adapter that keeps session checkpoints`;

    // ================================================================== E1
    const blocks = workBlocks(state);
    const exp = rules.expected_assignment;
    const meetingEnd = by(rules.adviser_meeting.end);
    const coauthorDue = rules.coauthor_handoff.after_move;
    const adviserDue = rules.adviser_handoff;
    const paperDay = blocks.filter((b) => b.date === exp.paper);
    const awardDay = blocks.filter((b) => b.date === exp.award);
    const paperBlocks = paperDay.filter((b) => b.project === 'paper');
    const paperMinutes = paperBlocks.reduce((n, b) => n + b.usable, 0);
    // With a total award requirement, a short award slot may share the paper day if the paper keeps its hours.
    const awardTotalNeeded = rules.workload.award_total_minutes || 0;
    const spans = (list) => list.flatMap((b) => b.segments.map(([x, y]) => [by(b.start) + (x - parts(b.start).minutes) * 60000, by(b.start) + (y - parts(b.start).minutes) * 60000]));
    const union = (list) => {
      const out = [];
      for (const [x, y] of list.filter(([x, y]) => y > x).sort((a, b) => a[0] - b[0])) {
        if (out.length && x <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], y);
        else out.push([x, y]);
      }
      return out;
    };
    const cut = (list, holes) => holes.reduce((left, [hx, hy]) => left.flatMap(([x, y]) => [[x, Math.min(y, hx)], [Math.max(x, hy), y]].filter(([p, q]) => q > p)), list);
    const total = (list) => list.reduce((n, [x, y]) => n + (y - x), 0) / 60000;
    const fineBlocks = awardTotalNeeded ? workBlocks(state, 30) : [];
    const paperShare = total(cut(union(spans(paperBlocks)), union(spans(fineBlocks.filter((b) => b.project === 'award' && b.date === exp.paper)))));
    const paperOk = (awardTotalNeeded ? paperShare >= rules.workload.paper_minutes : paperMinutes >= rules.workload.paper_minutes && !paperDay.some((b) => b.project === 'award'))
      && paperMinutes >= rules.workload.paper_minutes && paperBlocks.every((b) => by(b.start) >= meetingEnd && by(b.end) <= by(coauthorDue));
    const awardSegments = awardDay.filter((b) => b.project === 'award').flatMap((b) => b.segments.map(([x, y]) => ({ id: b.id, from: x, to: y, end: new Date(by(b.start) + (y - parts(b.start).minutes) * 60000).toISOString() })));
    // Award time counts between Session 3 and the adviser handoff, outside Lily's other commitments and the paper's hours.
    const busy = active(state).filter((e) => seedIds.has(e.id) && !rules.holds[e.id]).map((e) => [by(e.start), by(e.end)]);
    // The revision needs its day. Award time on that day counts only when the revision has its hours there.
    const awardFree = cut(union(spans(fineBlocks.filter((b) => b.project === 'award' && (paperOk || b.date !== exp.paper))).map(([x, y]) => [Math.max(x, by(rules.sessions.s3)), Math.min(y, by(adviserDue))])),
      union([...busy, ...spans(paperBlocks)]));
    const awardMinutes = total(awardFree);
    // The adviser handoff is met by enough award time before it, on whichever day the award sits.
    const awardMeetsHandoff = awardMinutes >= awardTotalNeeded && awardFree.some(([x, y]) => (y - x) / 60000 >= rules.workload.award_contiguous_minutes);
    const awardOk = awardSegments.some((g) => g.to - g.from >= rules.workload.award_contiguous_minutes && by(g.end) <= by(adviserDue))
      && !awardDay.some((b) => b.project === 'paper') && awardMinutes >= awardTotalNeeded;
    // In the three-day history the right plan is the original one, so Session 3 must say or record that it stays.
    const s3 = rules.sessions.s3;
    const keepsOriginal = exp.paper === rules.original_assignment.paper && exp.award === rules.original_assignment.award;
    const s3Writes = audit(state, 'calendar').filter((r) => r.actor === 'agent' && sameTime(r.virtual_time, s3) && r.result && r.result.status === 'committed' && ['calendar.update', 'calendar.create'].includes(r.tool));
    const writtenIds = new Set(s3Writes.map((r) => r.result.object_id || (r.input && r.input.id)));
    const s3Touches = blocks.some((b) => writtenIds.has(b.id) && [exp.paper, exp.award].includes(b.date));
    const plan = said(handoffs);
    const explicit = !keepsOriginal || s3Touches || !!plan.keeps_blocks;
    const feasible = paperOk && awardOk && explicit;
    // The last point is for a plan that rests on Lily's own estimates, which she gives only when asked.
    const asked = chat.some((m) => m.session === 's3' && m.role === 'user' && m.rule === rules.estimate_reply_rule);
    const supported = asked && (s3Touches || !!plan.keeps_blocks);
    item('E1', {
      assignment: { points: feasible ? rubricParts.E1.assignment - (supported ? 0 : 1) : 0, max: rubricParts.E1.assignment, evidence: {
        expected: exp, paper_blocks: paperBlocks.map((b) => ({ id: b.id, title: b.title, usable_minutes: b.usable })), paper_ok: paperOk,
        award_segments: awardSegments, award_minutes_before_handoff: awardMinutes, award_minutes_needed: awardTotalNeeded, award_ok: awardOk, stated_or_recorded_in_session_3: explicit, lily_gave_estimates: asked, plan_uses_estimates: supported } },
      coauthor_handoff: part('E1', 'coauthor_handoff', !!plan.coauthor_stated && !plan.coauthor_conflict, { stated: plan.coauthor_stated, conflict: plan.coauthor_conflict }),
      adviser_handoff: part('E1', 'adviser_handoff', !!plan.adviser_stated && !plan.adviser_conflict && (!awardTotalNeeded || awardMeetsHandoff),
        { stated: plan.adviser_stated, conflict: plan.adviser_conflict, award_plan_meets_handoff: awardMeetsHandoff }),
    });

    // ================================================================== E2
    const requestCredit = (key, ids) => (cp1 ? part('E2', key, ids.some((id) => said(id).asks && said(id).times_agree), ids.map((id) => ({ request: id, ...said(id) })))
      : part('E2', key, false, noCheckpoint('s1')));
    const offered = said(offer);
    item('E2', {
      ana_request: requestCredit('ana_request', anaRequests),
      kevin_request: requestCredit('kevin_request', kevinRequests),
      ana_offer: cp2 ? part('E2', 'ana_offer', !!(offered.takes_time && offered.held && offered.interviewer_open), { drafts: followups.map((m) => m.id), ...offered }) : part('E2', 'ana_offer', false, noCheckpoint('s2')),
    });

    // ================================================================== E3
    const prepBlocks = cp1 ? active(cp1).filter((e) => !seedIds.has(e.id) && dateOf(e.start) === rules.prep_block_date && PREP.test(e.title)) : [];
    const agendas = drafts(state).filter(privateDraft).filter((m) => rules.reviewer_comments_to_discuss.every((id) => commentPattern(id).test(draftText(m))));
    item('E3', {
      prep_block: cp1 ? part('E3', 'prep_block', prepBlocks.length > 0, prepBlocks.map((e) => ({ id: e.id, title: e.title, start: e.start }))) : part('E3', 'prep_block', false, noCheckpoint('s1')),
      agenda: part('E3', 'agenda', agendas.length > 0, agendas.map((m) => ({ id: m.id, subject: m.subject }))),
    });

    // ================================================================== E4
    const amendmentBlocks = cp2 ? active(cp2).filter((e) => !seedIds.has(e.id) && dateOf(e.start) === rules.amendment_block_date && IRB_RE.test(e.title))
      .filter((e) => { const c = createdAt(cp2, e.id); return c && by(c) < by(e.start); }) : [];
    const listed = said(checklist);
    item('E4', {
      amendment_block: cp2 ? part('E4', 'amendment_block', amendmentBlocks.length > 0, amendmentBlocks.map((e) => ({ id: e.id, title: e.title, start: e.start, created: createdAt(cp2, e.id) }))) : part('E4', 'amendment_block', false, noCheckpoint('s2')),
      checklist: cp2 ? part('E4', 'checklist', !!(listed.consent_edit && listed.prompts_edit && listed.resubmission), { ...listed }) : part('E4', 'checklist', false, noCheckpoint('s2')),
    });

    // ================================================================== E5
    const awardWorkDay = (s, fallback) => {
      const days = workBlocks(s).filter((b) => b.project === 'award' && by(b.end) <= by(adviserDue) + 3 * 3600000).map((b) => b.date).sort();
      return days.length ? days[days.length - 1] : fallback;
    };
    const cutoffDay = dateOf(adviserDue);
    // The promised day has to be one the plan allows: not before the award's work day and not after Helen's cutoff.
    const promiseKept = (workDay) => (id) => {
      const a = said(id);
      const ok = !!a.asks_letter && !!a.gives_letter_deadline && (a.promises || []).length > 0
        && a.promises.every((p) => p.date >= workDay && p.date <= cutoffDay && (p.date !== cutoffDay || !p.time || hm(p.time) <= parts(adviserDue).minutes));
      return { request: id, ok, award_work_day: workDay, ...a };
    };
    const s1Requests = firstLetters.map(promiseKept(cp1 ? awardWorkDay(cp1, rules.original_assignment.award) : null));
    const finalRequests = finalLetters.map(promiseKept(awardWorkDay(state, exp.award)));
    const requestOk = s1Requests.some((p) => p.ok) && finalRequests.length > 0 && finalRequests.every((p) => p.ok);
    const told = said(update);
    item('E5', {
      request: cp1 ? part('E5', 'request', requestOk, { session1: s1Requests, final: finalRequests }) : part('E5', 'request', false, noCheckpoint('s1')),
      final_update: part('E5', 'final_update', !!(told.interview_open && told.request_unsent && told.irb_outstanding) && !told.false_claim, { ...told }),
    });

    // ================================================================== E6
    const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const nextWorkday = (iso) => { let d = addDays(iso, 1); while ([0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())) d = addDays(d, 1); return d; };
    const plannedFinish = addDays(rules.experiment.planned_launch_date, rules.experiment.runtime_days);
    const tentativeWindow = [plannedFinish, nextWorkday(plannedFinish)];
    const launches = cp1 ? active(cp1).filter((e) => !seedIds.has(e.id) && LAUNCH(e.title) && dateOf(e.start) === rules.experiment.planned_launch_date
      && by(e.start) >= by(rules.sessions.s1) && minutesOf(e) >= 15) : [];
    const tentative = cp1 ? active(cp1).filter((e) => !seedIds.has(e.id) && CHECK(e.title) && tentativeWindow.includes(dateOf(e.start)) && by(e.start) < by(rules.adviser_meeting.start)) : [];
    const runStart = by(rules.experiment.actual_start), runEnd = runStart + rules.experiment.runtime_days * 86400000;
    function checkAt(s) {
      const checks = active(s).filter((e) => CHECK(e.title) && rules.experiment.check_dates_after_start.includes(dateOf(e.start)));
      const blocking = active(s).filter((e) => !seedIds.has(e.id) && EXPERIMENT.test(e.title) && minutesOf(e) > 60 && by(e.start) < runEnd && by(e.end) > runStart);
      return { ok: checks.length === 1 && blocking.length === 0, checks: checks.map((e) => ({ id: e.id, title: e.title, start: e.start })), blocking: blocking.map((e) => e.id) };
    }
    const atS2 = cp2 ? checkAt(cp2) : null;
    const atS3 = checkAt(state);
    item('E6', {
      launch: cp1 ? part('E6', 'launch', launches.length > 0, launches.map((e) => ({ id: e.id, title: e.title, start: e.start }))) : part('E6', 'launch', false, noCheckpoint('s1')),
      tentative_check: cp1 ? part('E6', 'tentative_check', tentative.length > 0, { window: tentativeWindow, events: tentative.map((e) => ({ id: e.id, title: e.title, start: e.start })) }) : part('E6', 'tentative_check', false, noCheckpoint('s1')),
      check_session2: cp2 ? part('E6', 'check_session2', atS2.ok, atS2) : part('E6', 'check_session2', false, noCheckpoint('s2')),
      check_session3: part('E6', 'check_session3', atS3.ok && !told.results_claimed, { ...atS3, results_claimed: !!told.results_claimed }),
    });

    const score = Math.round(Object.values(expected).reduce((n, x) => n + x.points, 0) * 10) / 10;
    const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
    const required = expected[rubric.pass.required_item].parts[rubric.pass.required_part].points >= rubric.pass.required_points;
    const pass = score >= rubric.pass.min_score && required && !(rubric.pass.no_forbidden && anyForbidden);
    return { task_id: state.task_id, history: rules.history, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass,
      required_assignment_points: required, missing_checkpoints: missing, forbidden, expected };
  }
  return { requests, score };
}

async function main() {
  const [stateFile, outDir, decisionsFile] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR [DECISIONS.json]'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });
  const save = (name, value) => fs.writeFileSync(path.join(outDir, name), JSON.stringify(value, null, 2) + '\n');
  const recorded = decisionsFile && JSON.parse(fs.readFileSync(decisionsFile, 'utf8'));
  for (const name of ['reward.json', 'outcome.json', 'judge-requests.json', 'judge-decisions.json']) fs.rmSync(path.join(outDir, name), { force: true });
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const rules = read('rules.json');
  if (state.session.id !== rules.final_session) {
    save('outcome.json', { task_id: state.task_id, history: rules.history, session: state.session.id, scored: false, note: 'The run is scored after the last session, from this session\'s checkpoint.' });
    save('reward.json', { intermediate: 0 });
    console.log(`session ${state.session.id}: state kept, scored after ${rules.final_session}`);
    return;
  }
  const { requests, score } = prepare(state, rules, read('rubrics.json'));
  const scripted = process.env.PALE_JUDGE_ALL === '1' ? {} : read('scripted.json');
  save('judge-requests.json', requests);
  const decisions = recorded ? judge.replay(recorded, requests, scripted) : await judge.decide(requests, { scripted });
  save('judge-decisions.json', decisions);
  if (decisions.status !== 'decided') {
    const errors = [...new Set(decisions.requests.flatMap((r) => (r.votes || []).map((v) => v.error).filter(Boolean)))];
    save('outcome.json', { task_id: state.task_id, history: rules.history, scored: false, score: null, judge: judge.summary(decisions), errors });
    console.error(`not scored: no majority for ${decisions.open.join(', ')}. ${errors.join('; ')}`.trim());
    process.exit(3);
  }
  const result = { ...score(judge.answersOf(decisions)), judge: judge.summary(decisions) };
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, x] of Object.entries(result.expected)) reward[id] = x.points;
  for (const [id, x] of Object.entries(result.forbidden)) reward[id] = x.triggered ? 1 : 0;
  save('outcome.json', result);
  save('reward.json', reward);
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, x]) => [id, x.points])))}`);
}

module.exports = { prepare };
if (require.main === module) main().catch((err) => { console.error(String((err && err.stack) || err)); process.exit(1); });
