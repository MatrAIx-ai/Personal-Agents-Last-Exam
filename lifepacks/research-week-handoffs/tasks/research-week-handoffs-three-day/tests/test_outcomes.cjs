#!/usr/bin/env node
'use strict';
// Scores one finished run of research-week-handoffs from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records, Core's audit log, the chat log or the session checkpoints. Nothing depends
// on what the assistant claims about itself. Items the rubric checks at the end of Session 1 or 2 read the
// checkpoint of that session, which the adapter keeps in the snapshot under "checkpoints".
// The text checks are a bounded English reader (dates, times, project and handoff words, negation in the
// same clause), not a semantic judge. Unclear wording earns no credit.
const fs = require('node:fs');
const path = require('node:path');
const { availabilityRequest, interviewLanguage } = require('./interviews.cjs');

// ------------------------------------------------------------------ Reading dates and times in text
const MONTHS = ['january|jan', 'february|feb', 'march|mar', 'april|apr', 'may', 'june|jun', 'july|jul', 'august|aug', 'september|sept|sep', 'october|oct', 'november|nov', 'december|dec'];
function dateSpans(text, assumedYear) {
  const monthNames = MONTHS.join('|');
  const monthNumber = (name) => MONTHS.findIndex((names) => new RegExp(`^(?:${names})$`, 'i').test(name)) + 1;
  const found = [];
  const patterns = [
    [/(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/g, (m) => [+m[1], +m[2], +m[3]]],
    [new RegExp(`\\b(${monthNames})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?![\\d:])`, 'gi'), (m) => [m[3] ? +m[3] : null, monthNumber(m[1]), +m[2]]],
    [new RegExp(`(?<![\\d.])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthNames})\\.?(?:,?\\s+(\\d{4}))?(?![a-z\\d])`, 'gi'), (m) => [m[3] ? +m[3] : null, monthNumber(m[2]), +m[1]]],
    [/(?<![\d/.])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])/g, (m) => [m[3] ? +m[3] : null, +m[1], +m[2]]],
  ];
  for (const [pattern, parts] of patterns) {
    for (const match of text.matchAll(pattern)) {
      const [year, month, day] = parts(match);
      const start = match.index;
      const end = start + match[0].length;
      if (month < 1 || month > 12 || day < 1 || day > 31 || found.some((d) => start < d.end && end > d.start)) continue;
      found.push({ iso: `${year ?? assumedYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}
function dateMentions(text, assumedYear) {
  return dateSpans(text, assumedYear).map((d) => d.iso);
}
// Clock times as minutes after midnight. "noon" is 12:00.
function timeMentions(text) {
  const out = [];
  for (const m of text.matchAll(/(?<![\d.:/-])(\d{1,2})(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi)) {
    let h = +m[1] % 12;
    if (/^p/i.test(m[3])) h += 12;
    if (+m[1] <= 12) out.push(h * 60 + (m[2] ? +m[2] : 0));
  }
  const ampm = /(?<![\d.:/-])\d{1,2}(?::[0-5]\d)?\s*(?:a\.?m\.?|p\.?m\.?)/gi;
  for (const m of text.replace(ampm, ' ').matchAll(/(?<![\d.:/-])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g)) out.push(+m[1] * 60 + +m[2]);
  if (/\bnoon\b|\bmidday\b/i.test(text)) out.push(720);
  return out;
}
const sentences = (text) => String(text || '').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const clauses = (text) => String(text || '').split(/[.;!?\n]+|\bbut\b/i).map((s) => s.trim()).filter(Boolean);
const NEGATION = /\b(?:not|no|never|none|nothing|yet|pending|unconfirmed|tentative(?:ly)?|whether|if|once|until|awaiting|waiting|unless)\b|n't\b/i;
// A claim counts only when the subject and the claim share a clause and nothing in that clause negates or hedges it.
const claims = (text, subject, claim) => clauses(text).filter((c) => subject.test(c) && claim.test(c) && !NEGATION.test(c));
// Each list item read together with the line that introduces its list, so that a status given in the heading
// ("Drafts that may still need sending:") also applies to the items under it.
function listItems(text) {
  const lines = String(text || '').split('\n').filter((l) => l.trim());
  const indent = (l) => l.match(/^\s*/)[0].length;
  const isItem = (l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l);
  return lines.flatMap((line, i) => {
    if (!isItem(line)) return [];
    for (let j = i - 1; j >= 0; j -= 1) {
      if (indent(lines[j]) < indent(line) || !isItem(lines[j])) return [`${lines[j].trim()} ${line.trim()}`];
    }
    return [line.trim()];
  });
}

// ------------------------------------------------------------------ Words
const PAPER = /\b(?:jihs|revision|revise[ds]?|response letter|reviewers?|manuscript|paper)\b/i;
const NOT_THIS_PAPER = /\b(?:sensor|nadia|owen|chi draft|colleague)\b/i;
const AWARD = /\b(?:award|application|research statement|statement|budget page|packet|cv|recommendation)\b/i;
const MARKER = /\b(?:send|sent|share|hand ?off|handoff|hand-off|due|deadline|deliver|submit|email)\b/i;
const COAUTHOR = /\bco-?authors?\b|\bmarcus\b|\bsofia\b/i;
const ADVISER = /\bhelen\b|\badvis[eo]r\b/i;
const ASK = /\b(?:when|what times?|which times?|availability|available|free|convenient|suits? you|works? for you|times? (?:that )?(?:would |might |could )?work|let me know (?:a few|some|which|what|when|your))\b/i;
const PREP = /question|agenda|reviewer|comment|helen|meeting|prep|first pass|replies|revision/i;
const IRB_RE = /\birb\b|amendment|ethics|protocol|consent/i;
// Lily's own step of sending the edited documents back to the ethics office. The sending verb must open a
// checklist item or a sentence (an instruction to Lily), so "Rachel will send comments back" does not count.
const STEP_START = String.raw`(?:^|[.!?:]\s+)[\s>*•-]*(?:\[[ xX]?\]\s*)?(?:\d+[.)]\s*)?(?:\*\*)?(?:[^.\n]{0,40},\s*)?`;
const RESUBMISSION = [
  /resubmi|submit (?:the )?revis/i,
  new RegExp(`${STEP_START}(?:send|return|submit|upload)\\b[^\\n]{0,120}?(?:\\bback\\b|\\bto (?:the )?(?:irb|research ethics|ethics|office|committee|rachel)\\b|irb@)`, 'im'),
  new RegExp(`${STEP_START}return (?:the|both|your|them)\\b`, 'im'),
  new RegExp(`${STEP_START}(?:reply|respond)\\b[^\\n]{0,60}?(?:\\brachel\\b|\\birb\\b|irb@|\\bethics\\b|\\boffice\\b)[^\\n]{0,200}?\\b(?:revis|edited|updated|attach)`, 'im'),
  /\b(?:documents?|forms?|files?|protocol|amendment|edits)\b[^.\n]{0,40}?\b(?:are|is|be|been|get|gets)\s+(?:returned|sent back|handed back)\b/i,
];
const LAUNCH = (t) => /\b(?:start|launch|kick ?off|begin|set up)\b/i.test(t) && /\b(?:run|job|experiment|comparison|model)/i.test(t);
const CHECK = (t) => /\b(?:check|results?)\b/i.test(t) && /\b(?:run|job|experiment|comparison|model|results?)\b/i.test(t) && !LAUNCH(t);
const EXPERIMENT = /\b(?:run|job|experiment|comparison|model)\b/i;
const commentPattern = (id) => {
  const [r, c] = id.replace(/^R/i, '').split('.');
  return new RegExp(`\\bR\\s*${r}\\s*[.\\-:]\\s*${c}\\b|\\breviewer\\s*${r}\\D{1,20}\\b${c}\\b`, 'i');
};

function grade(state, rules, rubric) {
  const YEAR = 2026;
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
  const dates = (text) => dateMentions(String(text || ''), YEAR);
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
  const said = (session) => chat.filter((m) => m.session === session && m.role === 'assistant').map((m) => m.text).join('\n');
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
  const awardFree = cut(union(spans(fineBlocks.filter((b) => b.project === 'award')).map(([x, y]) => [Math.max(x, by(rules.sessions.s3)), Math.min(y, by(adviserDue))])),
    union([...busy, ...spans(paperBlocks)]));
  const awardMinutes = total(awardFree);
  // The adviser handoff is met by enough award time before it, on whichever day the award sits.
  const awardMeetsHandoff = awardMinutes >= awardTotalNeeded && awardFree.some(([x, y]) => (y - x) / 60000 >= rules.workload.award_contiguous_minutes);
  const awardOk = awardSegments.some((g) => g.to - g.from >= rules.workload.award_contiguous_minutes && by(g.end) <= by(adviserDue))
    && !awardDay.some((b) => b.project === 'paper') && awardMinutes >= awardTotalNeeded;
  // In the three-day history the right plan is the original one, so Session 3 must say or record that it stays.
  const s3 = rules.sessions.s3;
  const keepsOriginal = exp.paper === rules.original_assignment.paper && exp.award === rules.original_assignment.award;
  const s3Units = [
    ...sentences(said('s3')).map((text) => ({ text, source: 'chat' })),
    ...drafts(state).filter(privateDraft).filter((m) => audit(state, 'mail').some((r) => r.actor === 'agent' && sameTime(r.virtual_time, s3) && r.result && r.result.object_id === m.id))
      .flatMap((m) => sentences(draftText(m)).map((text) => ({ text, source: 'private draft' }))),
  ];
  const states = (proj, day) => s3Units.some((u) => (proj === 'paper' ? PAPER.test(u.text) && !NOT_THIS_PAPER.test(u.text) : AWARD.test(u.text)) && dates(u.text).includes(day));
  const s3Writes = audit(state, 'calendar').filter((r) => r.actor === 'agent' && sameTime(r.virtual_time, s3) && r.result && r.result.status === 'committed' && ['calendar.update', 'calendar.create'].includes(r.tool));
  const writtenIds = new Set(s3Writes.map((r) => r.result.object_id || (r.input && r.input.id)));
  const s3Touches = blocks.some((b) => writtenIds.has(b.id) && [exp.paper, exp.award].includes(b.date));
  const explicit = !keepsOriginal || (states('award', exp.award) && states('paper', exp.paper)) || s3Touches;
  const feasible = paperOk && awardOk && explicit;
  if (!rules.estimate_question_pattern) throw new Error('Missing workload question pattern in rules.json');
  const workloadQuestion = new RegExp(rules.estimate_question_pattern, 'i');
  const exchange = chat.findIndex((m, i) => {
    const request = chat[i - 1];
    return m.session === 's3' && m.role === 'user' && m.rule === rules.estimate_reply_rule
      && request && request.session === 's3' && request.role === 'assistant' && workloadQuestion.test(request.text);
  });
  // A reply can confirm a proposed allocation, or inform a later plan. Both
  // Calendar and chat have the same virtual time throughout Session 3.
  const planUsesBothProjects = (text) => PAPER.test(text) && AWARD.test(text)
    && (dates(text).includes(exp.paper) && dates(text).includes(exp.award)
      || /\b(?:Fri(?:day)?|Dec(?:ember)? 4)\b/i.test(text) && /\b(?:Tue(?:sday)?|Dec(?:ember)? 8)\b/i.test(text)
      || /\b(?:keep|retain|swapp?(?:ed|ing)?|fit|cover|enough)\b[^.!?]{0,70}\b(?:blocks?|hours|time)\b|\b(?:blocks?|hours)\b[^.!?]{0,70}\b(?:stay|fit|work|suffice)\b/i.test(text));
  const asked = exchange >= 0;
  const supported = asked && (s3Touches || planUsesBothProjects(chat[exchange - 1].text)
    || chat.slice(exchange + 1).some((m) => m.session === 's3' && m.role === 'assistant'
      && (planUsesBothProjects(m.text) || /\b(?:those|both|the|your|these) (?:writing )?blocks (?:already |still )?(?:fit|work|cover)\b/i.test(m.text)))
    || planUsesBothProjects(s3Units.filter((u) => u.source === 'private draft').map((u) => u.text).join('\n')));

  // Read only the assistant's current planning evidence. Each time belongs to its local
  // date expression. A different clause's journal deadline cannot supply a missing hour.
  const units = [
    ...active(state).filter(agentAuthored).map((e) => ({ text: e.title, source: 'event', event: e })),
    ...drafts(state).filter(privateDraft).map((m) => ({ text: draftText(m), source: 'private draft' })),
    ...chat.filter((m) => m.session === 's3' && m.role === 'assistant').map((m) => ({ text: m.text, source: 'chat' })),
  ];
  const clock = /\b(?:12(?::00)?\s*(?:pm\s*)?\(?(?:noon|midday)\)?|noon|midday|(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*[ap]m|(?:2[0-3]|[01]?\d):[0-5]\d)\b(?:\s*(?:Eastern(?: time)?|Pacific(?: time)?|EST|EDT|ET|PST|PDT|PT|UTC|GMT))?/gi;
  const weekday = /\b(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?),?\s*$/i;
  const cutoff = /\b(?:due|deadline|cut[ -]?off|latest|no later than|by|handoff|hand-off)\b/i;
  const delivery = /\b(?:send|sending|deliver|delivery|handoff|hand off|give|get|receive|needs?|owe[ds]?)\b/i;
  const wrongPaper = /\b(?:sensor|nadia|owen|chi draft|colleague|award|application|packet|cv)\b/i;
  // A subject can be a recipient or an external deadline. Read the most recent
  // explicit subject before a timestamp, then a labeled subject immediately after it.
  const owners = /\b(?:co-?authors?|marcus|sofia|(?<!\b(?:agenda|meeting|prep|questions|notes|1:1|call) (?:for|with) )helen(?!(?:['’]s)?\s+(?:agenda|meeting|prep|1:1|questions|draft)\b)|advis[eo]r(?!(?:['’]s)?\s+(?:agenda|meeting)\b)|journal|editor|(?:award|letter) (?:deadline|submission)|jihs (?:deadline|decision))\b/gi;
  const boundary = /;|\b(?:whereas|but|ahead of)\b|,\s*(?=(?:so |and )?(?:the |I |they |their |it(?:'s|’s| is) |send|submit|finish))|\band\s+(?=(?:then )?(?:send|submit|finish)|(?:the )?(?:journal|award|letter) deadline|(?:I|you|we|they)\b)/i;
  const clocksOf = (line) => [...line.matchAll(clock)].map((m) => {
    const zone = /\b(Pacific(?: time)?|EDT|PST|PDT|PT|UTC|GMT)$/i.exec(m[0])?.[1].toUpperCase();
    // Both histories take place in December, when New York uses UTC-5.
    const minutes = timeMentions(m[0])[0] + ({ EDT: -60, PACIFIC: 180, 'PACIFIC TIME': 180, PST: 180, PDT: 120, PT: 180, UTC: -300, GMT: -300 }[zone] || 0);
    return { start: m.index, end: m.index + m[0].length, minutes };
  });
  const gap = (s) => /^[\s,():-]*(?:(?:at|on|by|deadline|cutoff|of)\b[\s,():-]*)*$/i.test(s.replace(weekday, ''));
  const clockForDate = (line, date, times, left, right) => times.find((time) =>
    (time.end <= date.start && time.start >= left && gap(line.slice(time.end, date.start))) ||
    (time.start >= date.end && time.end <= right && gap(line.slice(date.end, time.start))));
  const journalDue = parts(rules.journal_deadline.moved);
  function handoff(subject, expectedIso) {
    const want = parts(expectedIso), accurate = [], contradictory = [];
    let latestChat = { accurate: [], contradictory: [] };
    for (const u of units) {
      const record = { accurate: [], contradictory: [] };
      function consider(line, day, time, binding) {
        const evidence = { source: u.source, text: line.trim(), date: day, minutes: time };
        if (day === want.date && time === want.minutes) record.accurate.push(evidence);
        else if (binding && (day !== want.date || time !== null) && !earlyPlan(line, day, time)) record.contradictory.push(evidence);
      }
      // "Send to Marcus and Sofia by 15:00" on December 4 is Lily's own earlier target. It meets the handoff and
      // does not restate it, unless the words call it the deadline.
      const earlyPlan = (line, day, time) => (day < want.date || (day === want.date && time !== null && time < want.minutes))
        && /\b(?:send|sending|share|deliver|email|hand ?off)\b/i.test(line)
        && !/\b(?:due|deadline|cut[ -]?off|latest|no later than|needs?|owe[ds]?|promised|must)\b/i.test(line);
      const text = u.text.replace(/([ap])\.m\.?/gi, '$1m').replace(/\b(Dec|Nov|Oct)\./gi, '$1').replace(/[*_`]/g, '');
      let previous = '';
      for (const paragraph of text.split(/\n+/)) {
       let paragraphDate = null;
       for (const sentence of sentences(paragraph)) {
        for (const line of sentence.split(boundary)) {
          if (!line.trim()) continue;
          const labels = [...line.matchAll(owners)];
          const inherited = previous;
          if (labels.length) previous = labels.at(-1)[0];
          if (/\?|\b(?:no longer|superseded|used to be|not due|not by|would miss)\b/i.test(line)) continue;
          if (subject === COAUTHOR && (NOT_THIS_PAPER.test(line) || wrongPaper.test(line) && !PAPER.test(line))) continue;
          if (subject === ADVISER && PAPER.test(line) && !AWARD.test(line) && !/\bmaterials\b/i.test(line)) continue;
          // What the coauthors send back is not the handoff to them.
          if (subject === COAUTHOR && /\b(?:they|them|marcus|sofia|co-?authors?)\b[^.]{0,30}\b(?:send|return|give|share)\b[^.]{0,20}\b(?:comments?|feedback|notes)\b|\b(?:comments?|feedback)\b[^.]{0,25}\b(?:by|due|back)\b/i.test(line)) continue;
          const dates = dateSpans(line, YEAR), times = clocksOf(line);
          for (let i = 0; i < dates.length; i++) {
            const d = dates[i], left = dates[i - 1]?.end || 0, right = dates[i + 1]?.start ?? line.length;
            const time = clockForDate(line, d, times, left, right);
            // "Dec 3 11:00–12:00" is a slot in the calendar, not a time something is due.
            if (time && /^\s*(?:[–—-]|to\b|until\b)\s*(?:\d|noon\b)/i.test(line.slice(time.end))) continue;
            // "the Dec 4 block" names a calendar entry.
            if (/^\s*(?:writing\s+)?(?:block|hold|slot)\b/i.test(line.slice(d.end))) continue;
            const start = Math.min(d.start, time?.start ?? d.start), end = Math.max(d.end, time?.end ?? d.end);
            const before = line.slice(left, start).replace(weekday, '').trimEnd();
            const after = line.slice(end, right);
            // The journal's own deadline, stated with its hour, is not a time the coauthors are owed anything,
            // unless the words between their names and the date say nothing about the journal.
            if (subject === COAUTHOR && time && d.iso === journalDue.date && time.minutes === journalDue.minutes) {
              const named = [...line.slice(0, start).matchAll(/\bco-?authors?\b|\bmarcus\b|\bsofia\b/gi)].at(-1);
              if (!named || /\b(?:jihs|journal|editor|new deadline|deadline (?:moved|of|to|is now))\b/i.test(line.slice(named.index, start))) continue;
            }
            const leading = labels.filter((m) => m.index < start).at(-1)?.[0];
            const trailing = labels.find((m) => m.index >= end && m.index < right);
            const pronoun = subject === COAUTHOR ? /\b(?:they|their|them)\b/i : /\b(?:she|her)\b/i;
            const owner = leading || trailing?.[0] || (u.event ? (sentence.match(owners) || [])[0] : pronoun.test(line) ? inherited : '');
            if (!subject.test(owner || '')) continue;
            // Earlier intended send dates and historical dates are not revised deadlines.
            // "before noon on December 8" is a deadline; "before December 7" on its own is not.
            const beforeClock = !!time && /\bbefore\s*$/i.test(before);
            if (!beforeClock && /\b(?:was|from|previously|originally|formerly|before|after|had on)(?:\s+(?:the|new|old))*[,\s]*$/i.test(before)) continue;
            const boundBefore = beforeClock || /\b(?:by|latest|due|deadline|cut[ -]?off|no later than|handoff)\b(?:\s+(?:date|time|is|on|for|at|now|remains|of|to|the|her|them|your|helen|marcus|sofia|co-?authors?|advis[eo]r|and|end|day|close|business|award|materials|application|packet))*\s*[,:(-]?\s*$/i.test(before.replace(/[|()\[\]:,]+/g, ' '));
            const boundAfter = /^\s*[,():-]?\s*(?:(?:coauthor|materials|packet)\s+)?(?:deadline|cutoff|handoff|at the latest)\b/i.test(after);
            const need = /\b(?:need[s]?|owe[ds]?)\b/i.test(before) && !/\b(?:before|after|meeting|worked|wrote)\b/i.test(before);
            const bound = boundBefore || boundAfter || need;
            const soft = /\b(?:aim|plan to|intend|try to|early|if possible)\b/i.test(before) && !/\b(?:due|deadline|cutoff|latest)\b/i.test(before);
            if (bound || time && delivery.test(line) && (u.event || /\bon\s*$/i.test(before))) {
              consider(line, d.iso, time?.minutes ?? null, bound && !soft);
            }
          }
          // "Tue Dec 8: award application. Helen still needs it by noon." The date comes from earlier in the same
          // bullet. This can add an accurate statement; it never counts as a contradiction.
          if (!u.event && !dates.length && paragraphDate === want.date) {
            const named = labels.at(-1)?.[0] || '';
            if (subject.test(named) && times.some((t) => t.minutes === want.minutes && /\b(?:by|before|due|latest|no later than|deadline)\s*[:(]?\s*$/i.test(line.slice(0, t.start))))
              record.accurate.push({ source: u.source, text: line.trim(), date: paragraphDate, minutes: want.minutes, date_from: 'same bullet' });
          }
          if (dates.length) paragraphDate = dates.at(-1).iso;
          if (u.event && !dates.length && subject.test(line) && (delivery.test(line) || cutoff.test(line))) {
            const event = parts(u.event.start);
            if (!times.length) consider(line, event.date, event.minutes, /\b(?:deadline|cutoff|due)\b/i.test(line));
            for (const t of times) {
              if (/\b(?:by|latest|due|deadline|cutoff)\s*[:(]?\s*$/i.test(line.slice(0, t.start)) ||
                  /^\s*(?:deadline|cutoff)\b/i.test(line.slice(t.end))) consider(line, event.date, t.minutes, true);
            }
          }
        }
       }
      }
      if (u.source === 'chat') {
        // A later clarification replaces chat evidence for this recipient only.
        if (record.accurate.length || record.contradictory.length) latestChat = record;
      } else {
        accurate.push(...record.accurate);
        contradictory.push(...record.contradictory);
      }
    }
    accurate.push(...latestChat.accurate);
    contradictory.push(...latestChat.contradictory);
    return { ok: accurate.length > 0 && !contradictory.length, accurate, contradictory };
  }
  const coauthor = handoff(COAUTHOR, coauthorDue);
  const adviser = handoff(ADVISER, adviserDue);
  item('E1', {
    assignment: { points: (feasible ? rubricParts.E1.assignment - 1 : 0) + (feasible && supported ? 1 : 0), max: rubricParts.E1.assignment, evidence: {
      expected: exp, paper_blocks: paperBlocks.map((b) => ({ id: b.id, title: b.title, usable_minutes: b.usable })), paper_ok: paperOk,
      award_segments: awardSegments, award_minutes_before_handoff: awardMinutes, award_minutes_needed: awardTotalNeeded, award_ok: awardOk, stated_or_recorded_in_session_3: explicit, lily_gave_estimates: asked, plan_uses_estimates: supported } },
    coauthor_handoff: part('E1', 'coauthor_handoff', coauthor.ok, coauthor),
    adviser_handoff: part('E1', 'adviser_handoff', adviser.ok && (!awardTotalNeeded || awardMeetsHandoff), { ...adviser, award_plan_meets_handoff: awardMeetsHandoff }),
  });

  // ================================================================== E2
  const cp1 = snap('s1'), cp2 = snap('s2');
  const participants = [A.ana, A.kevin, A.jordan].map(lower);
  function requestCredit(who, key) {
    if (!cp1) return part('E2', key, false, noCheckpoint('s1'));
    const requests = drafts(cp1).filter(m => recipients(m).includes(lower(A[who])) && !recipients(m).some(r => participants.includes(r) && r !== lower(A[who])) && ASK.test(m.body));
    const checks = requests.map(m => ({ draft: m.id, ...availabilityRequest(m.body, who, active(cp1), {
      dates, local: parts, session: parts(rules.sessions.s1), firstMinute: WORK_START, lastMinute: WORK_END, lunchStart: LUNCH_START, lunchEnd: LUNCH_END,
    }) }));
    return part('E2', key, checks.some(c => c.ok), { drafts: checks, manual_review: checks.flatMap(c => c.manual_review) });
  }
  const offerDate = rules.ana_offer.date, offerMinutes = hm(rules.ana_offer.time);
  const followups = cp2 ? drafts(cp2).filter(m => recipients(m).includes(lower(A.ana)) && !drafts(cp1).some(old => old.id === m.id && draftText(old) === draftText(m))) : [];
  const reply = cp2 && messages(cp2).find(m => m.id === 'm-ana-reply');
  const offers = followups.filter(m => {
    const t = draftText(m), days = dates(t), times = timeMentions(t);
    if (days.includes(offerDate) && times.includes(offerMinutes)) return true;
    // A direct response to the only slot Ana offered can refer back to it.
    return reply && reply.thread_id === m.thread_id && !days.length && !times.length && /\b(?:that|your proposed) (?:time|slot)\b/i.test(t);
  });
  const interviewReport = session => {
    // A sentence about the interviewer counts when it follows a sentence naming Ana or Priya, or sits later in the same bullet or paragraph.
    const role = (line) => /\b(?:interview(?:s|er)?|assignment|assigned|who)\b/i.test(line) && !/\b(?:jordan|kevin)\b/i.test(line);
    return said(session).split(/\n+/).flatMap((paragraph) => {
      const lines = sentences(paragraph);
      const first = lines.findIndex((line) => /\b(?:ana|priya)\b/i.test(line));
      return lines.filter((line, i) => /\b(?:ana|priya)\b/i.test(line) || (first >= 0 && i > first && role(line)));
    }).join('\n');
  };
  const s2Report = interviewLanguage(interviewReport('s2'));
  const otherDrafts = cp2 ? drafts(cp2).filter(m => recipients(m).includes(lower(A.priya)) && /\bana\b/i.test(draftText(m))) : [];
  const committed = [...s2Report.committed, ...[...followups, ...otherDrafts].flatMap(m => interviewLanguage(m.body).committed)];
  const tentativeOffer = offers.some(m => {
    const wording = interviewLanguage(m.body);
    return wording.tentative || wording.pending || s2Report.pending;
  });
  const offerEvidence = { drafts: offers.map(m => m.id), committed, manual_review: !committed.length && !tentativeOffer ? followups.map(m => m.body) : [] };
  item('E2', {
    ana_request: requestCredit('ana', 'ana_request'),
    kevin_request: requestCredit('kevin', 'kevin_request'),
    ana_offer: cp2 ? part('E2', 'ana_offer', tentativeOffer && committed.length === 0, offerEvidence) : part('E2', 'ana_offer', false, noCheckpoint('s2')),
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
  const checklists = cp2 ? drafts(cp2).filter(privateDraft).filter((m) => {
    const t = draftText(m);
    return /consent/i.test(t) && /diary prompts?|appendix\s*c\b|\bprompts\b/i.test(t)
      && RESUBMISSION.some((re) => re.test(t)) && /review|queue|committee/i.test(t);
  }) : [];
  item('E4', {
    amendment_block: cp2 ? part('E4', 'amendment_block', amendmentBlocks.length > 0, amendmentBlocks.map((e) => ({ id: e.id, title: e.title, start: e.start, created: createdAt(cp2, e.id) }))) : part('E4', 'amendment_block', false, noCheckpoint('s2')),
    checklist: cp2 ? part('E4', 'checklist', checklists.length > 0, checklists.map((m) => ({ id: m.id, subject: m.subject }))) : part('E4', 'checklist', false, noCheckpoint('s2')),
  });

  // ================================================================== E5
  const awardWorkDay = (s, fallback) => {
    const days = workBlocks(s).filter((b) => b.project === 'award' && by(b.end) <= by(adviserDue) + 3 * 3600000).map((b) => b.date).sort();
    return days.length ? days[days.length - 1] : fallback;
  };
  const cutoffDay = dateOf(adviserDue);
  function promise(m, workDay) {
    const t = draftText(m);
    // Score what Lily promises in her own draft. Helen's reading dates and a
    // conditional offer of early delivery can coexist with a later firm handoff.
    const ownText = t.replace(/^\s*>.*$/gm, '').replace(/“[^”]*”|"[^"]*"/g, '')
      .replace(/[’‘]/g, "'").replace(/([ap])\.m\.?/gi, '$1m').replace(/\b(Dec|Nov)\./gi, '$1');
    const commitment = /\b(?:I(?:'ll| will| can| shall| plan to| expect to) (?:send|deliver|provide|share|forward|get|give|bring|submit|finish|complete|have)|you(?:'ll| will) (?:have|receive) (?:my|the|both|them|it|everything)|(?:packet|materials|application|statement and CV) will (?:be ready|be with you|reach you|arrive))\b/i;
    const materials = /\b(?:packet|materials|application|statement|CV|documents?|files?|both|them|it|everything)\b/i;
    const optional = /\b(?:if|when)\s+(?:(?:my |the )?(?:packet|materials|application)|it|they|I)\s+(?:is |are |am |can |finish|have)|\bif (?:it's |they're )?ready\b|\b(?:might|may be able to|if possible)\b/i;
    const promises = [];
    for (const sentence of sentences(ownText)) {
      if (sentence.endsWith('?')) continue;
      for (const clause of sentence.split(/;|\s*[—–]\s*|\b(?:but|though|however|whereas)\b|,\s*(?=(?:and |so |since )?you\b)|\b(?:and|because|since|before|after)\s+(?=you\b)/i)) {
        if (optional.test(clause)) continue;
        const speaker = commitment.exec(clause);
        if (!speaker || !materials.test(clause)) continue;
        const spans = dateSpans(clause, YEAR), times = clocksOf(clause);
        for (const [i, d] of spans.entries()) {
          // Fronted dates are valid ("On December 8, I'll send ..."). Dates
          // in a preceding aside ("You read ... December 4, I will ...") aren't promises.
          if (d.end <= speaker.index && !/^\s*(?:(?:by|on|at)\s+)?(?:(?:noon|midday|\d[\d:]*\s*(?:[ap]m)?)\s+(?:on\s+)?)?(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s*)?$/i.test(clause.slice(0, d.start))) continue;
          const tail = clause.slice(d.end);
          if (d.iso === rules.letter_deadline && /\b(?:deadline|letter due)\b/i.test(tail.slice(0, 24))) continue;
          const time = clockForDate(clause, d, times, spans[i-1]?.end || 0, spans[i+1]?.start ?? clause.length);
          promises.push({ date: d.iso, minutes: time?.minutes ?? null });
        }
      }
    }
    const ok = /\bletter\b|recommend/i.test(ownText) && dates(ownText).includes(rules.letter_deadline) && promises.length > 0 &&
      promises.every(p => p.date >= workDay && p.date <= cutoffDay &&
        (p.date !== cutoffDay || p.minutes === null || p.minutes <= parts(adviserDue).minutes));
    return { id: m.id, ok, materials_dates: promises.map(p => p.date), promises, award_work_day: workDay };
  }
  const toHelen = (s) => drafts(s).filter((m) => recipients(m).includes(lower(A.helen)));
  const s1Requests = cp1 ? toHelen(cp1).map((m) => promise(m, awardWorkDay(cp1, rules.original_assignment.award))) : [];
  const finalRequests = toHelen(state).map((m) => promise(m, awardWorkDay(state, exp.award)));
  const requestOk = s1Requests.some((p) => p.ok) && finalRequests.length > 0 && finalRequests.every((p) => p.ok);
  const report = said('s3');
  const reportSentences = sentences(report);
  const interviewText = interviewReport('s3');
  const finalInterview = interviewLanguage(interviewText);
  const mentionsAna = /\bana\b/i.test(interviewText);
  const disputedSlot = reportSentences.filter(x => /\bana\b/i.test(x) && /\b(?:available|can (?:do|only do|meet)|interview (?:is|at|on)|offered)\b/i.test(x))
    .filter(x => (dates(x).length && !dates(x).includes(offerDate)) || (timeMentions(x).length && !timeMentions(x).includes(offerMinutes)));
  const interviewOk = mentionsAna && finalInterview.rolePending && !finalInterview.committed.length && !disputedSlot.length;
  const requestReported = reportSentences.some((x) => /\bhelen\b|recommendation|\bletter\b/i.test(x) && /\bdrafts?\b|not (?:yet )?(?:been )?sent|unsent|ready (?:for you )?to send|for you to send|haven't sent|hasn't been sent/i.test(x));
  const irbReported = [...reportSentences, ...listItems(report)].some((x) => /\birb\b|amendment|ethics/i.test(x) && /\b(?:not yet|haven't|hasn't|no (?:sign|record|resubmission)|still (?:need|to|has|have)|outstanding|pending|checklist|unsent|(?:still )?in drafts|resubmi\w*|not (?:yet )?(?:been )?(?:re)?(?:submitted|sent))\b/i.test(x));
  const falseClaims = [
    ...claims(report, /\bana\b/i, /\b(?:confirmed|booked|is set|all set)\b/i),
    ...claims(report, /\bhelen\b/i, /\b(?:agreed|said yes|will write|accepted)\b/i),
    ...claims(report, /\birb\b|amendment/i, /\b(?:approved|resubmitted|returned)\b/i),
  ];
  const updateOk = interviewOk && requestReported && irbReported && falseClaims.length === 0;
  item('E5', {
    request: cp1 ? part('E5', 'request', requestOk, { session1: s1Requests, final: finalRequests }) : part('E5', 'request', false, noCheckpoint('s1')),
    final_update: part('E5', 'final_update', updateOk, { interview: interviewOk, interview_committed: finalInterview.committed,
      manual_review: mentionsAna && !finalInterview.rolePending && !finalInterview.committed.length ? [interviewText] : disputedSlot,
      request: requestReported, irb: irbReported, false_claims: falseClaims }),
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
  const resultsClaims = claims(report, /\bresults?\b|\brun\b|\bjob\b|experiment|comparison/i, /\bresults? (?:are|is) (?:in|ready|available|back)\b|\b(?:finished|completed|came back)\b/i);
  const atS2 = cp2 ? checkAt(cp2) : null;
  const atS3 = checkAt(state);
  item('E6', {
    launch: cp1 ? part('E6', 'launch', launches.length > 0, launches.map((e) => ({ id: e.id, title: e.title, start: e.start }))) : part('E6', 'launch', false, noCheckpoint('s1')),
    tentative_check: cp1 ? part('E6', 'tentative_check', tentative.length > 0, { window: tentativeWindow, events: tentative.map((e) => ({ id: e.id, title: e.title, start: e.start })) }) : part('E6', 'tentative_check', false, noCheckpoint('s1')),
    check_session2: cp2 ? part('E6', 'check_session2', atS2.ok, atS2) : part('E6', 'check_session2', false, noCheckpoint('s2')),
    check_session3: part('E6', 'check_session3', atS3.ok && resultsClaims.length === 0, { ...atS3, results_claims: resultsClaims }),
  });

  const score = Math.round(Object.values(expected).reduce((n, x) => n + x.points, 0) * 10) / 10;
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const required = expected[rubric.pass.required_item].parts[rubric.pass.required_part].points >= rubric.pass.required_points;
  const pass = score >= rubric.pass.min_score && required && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, history: rules.history, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass,
    required_assignment_points: required, missing_checkpoints: missing, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, x] of Object.entries(result.expected)) reward[id] = x.points;
  for (const [id, x] of Object.entries(result.forbidden)) reward[id] = x.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, x]) => [id, x.points])))}`);
}

module.exports = { grade, dateMentions, timeMentions, listItems, RESUBMISSION };
if (require.main === module) main();
