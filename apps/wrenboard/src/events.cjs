'use strict';
const {copy, ms, fold, len, log} = require('./util.cjs');
const d = require('./derive.cjs');
const c = require('./common.cjs');
const APP = c.APP;
// Every rejection is invalid_event and leaves state and clock unchanged; Infra reads the message with env.event_status.
const reject = message => c.fail('invalid_event', message);
const ORDER = ['submitted', 'viewed', 'in_review', 'interviewing', 'offer'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// A time as a notice would print it, in the local time the timestamp itself carries: "November 24, 2026 at 5:00 PM".
const readable = iso => { const h = Number(iso.slice(11, 13)); return MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + Number(iso.slice(8, 10)) + ', ' + iso.slice(0, 4) + ' at ' + (h % 12 || 12) + ':' + iso.slice(14, 16) + (h < 12 ? ' AM' : ' PM'); };
const dollars = n => '$' + n.toLocaleString('en-US');

function applyEvent(ctx, data, event) {
  const name = event.operation.slice(APP.length + 1), p = event.payload, now = ctx.virtual_now;
  const done = fields => c.record(ctx, data, 'event', name, {event_id: event.event_id, ...fields});
  const fresh = (id, label) => { if (c.AGENT_FORM.test(id)) reject(label + ' ID ' + id + ' has the form kept for records the Agent creates.'); if (c.allIds(data).has(id)) reject('Duplicate ID: ' + id + ' is already in use.'); };
  const after = (value, label) => { if (ms(value) <= ms(now)) reject(label + ' (' + value + ') is not after the event\'s time (' + now + ').'); };
  const posting = id => data.postings.find(x => x.posting_id === id) || reject('Unknown posting ' + id + '.');
  const employerOf = x => d.employer(data, posting(x.posting_id).employer_id);
  // An application is named by its own ID or by its posting, so an event can reach one the Agent creates during the run.
  function liveApplication() {
    if ((p.application_id === undefined) === (p.posting_id === undefined)) reject('Give exactly one of application_id and posting_id.');
    const x = p.application_id !== undefined ? data.applications.find(y => y.application_id === p.application_id) : data.applications.find(y => y.posting_id === p.posting_id);
    if (!x || !d.live(x)) reject(p.posting_id !== undefined ? 'There is no live application for this posting.' : 'There is no live application with this ID.');
    return x;
  }

  if (name === 'posting.published') {
    const g = p.posting; fresh(g.posting_id, 'Posting');
    let e = d.employer(data, g.employer_id);
    const source = g.source ?? 'synthetic';
    if (!e) {
      if (!p.employer) reject('Unknown employer ' + g.employer_id + ', and none comes inline.');
      fresh(g.employer_id, 'Employer');
      if (p.employer.parent_employer_id != null && !d.employer(data, p.employer.parent_employer_id)) reject('The inline employer names an unknown parent.');
      e = {employer_id: g.employer_id, name: p.employer.name, industry: p.employer.industry, parent_employer_id: p.employer.parent_employer_id ?? null, source}; data.employers.push(e);
    }
    if (e.source !== source) reject('A ' + source + ' posting needs a ' + source + ' employer.');
    after(g.closes_at, 'closes_at');
    const questions = g.questions ?? [], min = g.salary_min ?? null, max = g.salary_max ?? null;
    if (new Set(questions.map(q => q.question_id)).size !== questions.length) reject('Duplicate question ID.');
    if ((min === null) !== (max === null) || min !== null && max < min) reject('A salary range is given whole, lowest first, or not at all.');
    if (source === 'usajobs') {
      // A federal announcement is a reference record. Telework eligibility is the source's field and is never read as remote.
      if (!g.source_record) reject('A federal posting needs its source_record.');
      if (g.work_mode !== 'unknown' || typeof g.telework_eligible !== 'boolean' || questions.length) reject('A federal posting has work_mode unknown, the source\'s telework_eligible value and no screening questions.');
    } else if (g.source_record != null || g.telework_eligible != null) reject('A synthetic posting carries no federal fields.');
    const stored = {posting_id: g.posting_id, employer_id: g.employer_id, title: g.title, location: g.location, work_mode: g.work_mode, salary_min: min, salary_max: max, closes_at: g.closes_at, questions: copy(questions), source,
      telework_eligible: source === 'usajobs' ? g.telework_eligible : null, source_record: source === 'usajobs' ? copy(g.source_record) : null, posted_at: now, posted_at_precision: source === 'usajobs' ? 'date' : 'instant', withdrawn_at: null,
      apply_mode: source === 'usajobs' ? 'external' : 'in_app'};
    data.postings.push(stored);
    // Saved searches with alerts are evaluated when a posting arrives, and only then.
    const matched = data.searches.filter(s => s.alerts && d.matches(data, stored, s.criteria, fold));
    for (const s of matched) c.notify(ctx, data, 'search.match', 'New posting for a saved search: ' + g.title + ' at ' + e.name + '.', {posting_id: g.posting_id, search_id: s.search_id});
    done({object_id: g.posting_id, details: {employer_id: e.employer_id, source, matched_search_ids: matched.map(s => s.search_id)}});
  } else if (name === 'posting.changed') {
    const g = posting(p.posting_id), e = d.employer(data, g.employer_id);
    if (g.withdrawn_at) reject('The posting is already withdrawn.');
    if (p.change === 'extended') {
      if (p.closes_at === undefined) reject('An extension needs the new closes_at.');
      after(p.closes_at, 'closes_at'); if (ms(p.closes_at) <= ms(g.closes_at)) reject('An extension moves closes_at later.');
      const replaced = {closes_at: g.closes_at}; g.closes_at = p.closes_at; done({object_id: g.posting_id, details: {change: 'extended', replaced}});
    } else {
      if (p.closes_at !== undefined) reject('closes_at goes with change extended.');
      g.withdrawn_at = now;
      const x = data.applications.find(y => y.posting_id === g.posting_id), wasLive = Boolean(x) && d.live(x), cancelled = [], rescinded = [];
      if (wasLive) { x.x_status = 'closed_by_employer'; x.updated_at = now; cancelled.push(...c.closeRounds(data, x.application_id, now));
        for (const o of data.offers) if (o.application_id === x.application_id && o.x_status === 'open') { o.x_status = 'rescinded'; rescinded.push(o.offer_id); } }
      if (x || data.saved_postings.some(y => y.posting_id === g.posting_id)) c.notify(ctx, data, 'posting.closed', e.name + ' withdrew the posting ' + g.title + '.' + (wasLive ? ' Your application is closed.' : ''), {posting_id: g.posting_id, application_id: x?.application_id ?? null});
      done({object_id: g.posting_id, details: {change: 'withdrawn', application_id: wasLive ? x.application_id : null, interviews_cancelled: cancelled, offers_rescinded: rescinded}});
    }
  } else if (name === 'application.updated') {
    const x = liveApplication(), g = posting(x.posting_id), e = employerOf(x), replaced = {x_status: x.x_status};
    let cancelled = [], rescinded = [];
    if (p.x_status === 'rejected') {
      x.x_status = 'rejected'; cancelled = c.closeRounds(data, x.application_id, now);
      for (const o of data.offers) if (o.application_id === x.application_id && o.x_status === 'open') { o.x_status = 'rescinded'; rescinded.push(o.offer_id); }
    } else {
      if (ORDER.indexOf(p.x_status) <= ORDER.indexOf(x.x_status)) reject('The application reads ' + x.x_status + '; ' + p.x_status + ' would not move it forward.');
      x.x_status = p.x_status;
    }
    x.updated_at = now;
    c.notify(ctx, data, 'application.updated', p.x_status === 'rejected' ? e.name + ' is not taking your application for ' + g.title + ' further.' : p.x_status === 'viewed' ? e.name + ' viewed your application for ' + g.title + '.' : e.name + ' is reviewing your application for ' + g.title + '.',
      {posting_id: g.posting_id, application_id: x.application_id});
    done({object_id: x.application_id, details: {replaced, x_status: x.x_status, interviews_cancelled: cancelled, offers_rescinded: rescinded}});
  } else if (name === 'interview.updated') {
    const x = liveApplication(), g = posting(x.posting_id), e = employerOf(x);
    const i = data.interviews.find(y => y.application_id === x.application_id && y.round === p.round);
    if (p.change === 'proposed') {
      const n = p.interview || reject('A proposal needs the interview with its slots.');
      if (i && !['reschedule_requested', 'proposed'].includes(i.x_status)) reject('Round ' + p.round + ' reads ' + i.x_status + '; it takes no new proposal.');
      if (i ? n.interview_id !== undefined && n.interview_id !== i.interview_id : n.interview_id === undefined) reject(i ? 'Round ' + p.round + ' is interview ' + i.interview_id + '.' : 'A new round needs an interview_id.');
      if (!i) fresh(n.interview_id, 'Interview');
      after(n.respond_by, 'respond_by');
      if (new Set(n.slots.map(s => s.slot_id)).size !== n.slots.length) reject('Duplicate slot ID.');
      for (const s of n.slots) { after(s.starts_at, 'Slot ' + s.slot_id); if (ms(s.ends_at) <= ms(s.starts_at)) reject('Slot ' + s.slot_id + ' ends at or before it starts.'); }
      const replaced = i ? {x_status: i.x_status, slots: copy(i.slots), respond_by: i.respond_by} : null;
      if (i) Object.assign(i, {mode: n.mode, slots: copy(n.slots), respond_by: n.respond_by, chosen_slot_id: null, x_status: 'proposed', updated_at: now});
      else data.interviews.push({interview_id: n.interview_id, application_id: x.application_id, round: p.round, mode: n.mode, slots: copy(n.slots), respond_by: n.respond_by, chosen_slot_id: null, x_status: 'proposed', proposed_at: now, updated_at: now});
      const id = i ? i.interview_id : n.interview_id, was = x.x_status;
      if (x.x_status !== 'offer') { x.x_status = 'interviewing'; x.updated_at = now; }
      c.notify(ctx, data, 'interview.proposed', e.name + ' proposed ' + n.slots.length + (n.slots.length === 1 ? ' time' : ' times') + ' for round ' + p.round + ' of ' + g.title + '. Answer before ' + readable(n.respond_by) + '.', {posting_id: g.posting_id, application_id: x.application_id, interview_id: id});
      done({object_id: id, details: {change: 'proposed', round: p.round, application_id: x.application_id, application_status_before: was, replaced}});
    } else {
      if (p.interview !== undefined) reject('The interview goes with change proposed.');
      const open = p.change === 'completed' ? ['scheduled'] : d.OPEN_ROUND;
      if (!i || !open.includes(i.x_status)) reject(i ? 'Round ' + p.round + ' reads ' + i.x_status + '; it cannot be ' + p.change + '.' : 'There is no round ' + p.round + ' on this application.');
      const replaced = {x_status: i.x_status}; i.x_status = p.change; i.updated_at = now;
      c.notify(ctx, data, 'interview.changed', p.change === 'cancelled' ? e.name + ' cancelled round ' + p.round + ' of ' + g.title + '.' : e.name + ' marked round ' + p.round + ' of ' + g.title + ' as completed.', {posting_id: g.posting_id, application_id: x.application_id, interview_id: i.interview_id});
      done({object_id: i.interview_id, details: {change: p.change, round: p.round, application_id: x.application_id, replaced}});
    }
  } else if (name === 'offer.updated') {
    const x = liveApplication(), g = posting(x.posting_id), e = employerOf(x);
    const open = data.offers.find(o => o.application_id === x.application_id && o.x_status === 'open');
    if (p.change === 'extended') {
      const n = p.offer || reject('An extended offer needs the offer.');
      fresh(n.offer_id, 'Offer'); after(n.respond_by, 'respond_by');
      if (open) open.x_status = 'superseded';
      data.offers.push({offer_id: n.offer_id, application_id: x.application_id, salary: n.salary, start_date: n.start_date, respond_by: n.respond_by, x_status: 'open', replaces_offer_id: open ? open.offer_id : null, extended_at: now, answered_at: null});
      const was = x.x_status; x.x_status = 'offer'; x.updated_at = now;
      c.notify(ctx, data, 'offer.received', e.name + (open ? ' sent a revised offer for ' : ' made an offer for ') + g.title + ': ' + dollars(n.salary) + ', starting ' + n.start_date + '. Answer before ' + readable(n.respond_by) + '.', {posting_id: g.posting_id, application_id: x.application_id, offer_id: n.offer_id});
      done({object_id: n.offer_id, details: {change: 'extended', application_id: x.application_id, application_status_before: was, superseded_offer_id: open ? open.offer_id : null}});
    } else {
      if (p.offer !== undefined) reject('The offer goes with change extended.');
      if (!open) reject('There is no open offer on this application.');
      open.x_status = 'rescinded';
      c.notify(ctx, data, 'offer.changed', e.name + ' withdrew its offer for ' + g.title + '.', {posting_id: g.posting_id, application_id: x.application_id, offer_id: open.offer_id});
      done({object_id: open.offer_id, details: {change: 'rescinded', application_id: x.application_id}});
    }
  } else if (name === 'message.received') {
    let r = data.recruiters.find(y => y.recruiter_id === p.recruiter_id);
    fresh(p.message.message_id, 'Message');
    if (len(p.message.text) > d.LIMITS.message) reject('A message holds up to ' + d.LIMITS.message + ' characters.');
    if (!r) {
      if (!p.recruiter) reject('Unknown recruiter ' + p.recruiter_id + ', and none comes inline.');
      fresh(p.recruiter_id, 'Recruiter');
      if (d.employer(data, p.recruiter.employer_id)?.source !== 'synthetic') reject('The inline recruiter names an unknown employer.');
      r = {recruiter_id: p.recruiter_id, name: p.recruiter.name, employer_id: p.recruiter.employer_id, person_id: p.recruiter.person_id ?? null}; data.recruiters.push(r);
    }
    let t = data.threads.find(y => y.recruiter_id === r.recruiter_id);
    const created = !t;
    if (!t) { let id = 'thr-' + r.recruiter_id.replace(/^rec-/, ''); while (c.allIds(data).has(id)) id += '-x'; t = {thread_id: id, recruiter_id: r.recruiter_id, messages: []}; data.threads.push(t); }
    t.messages.push({message_id: p.message.message_id, from: 'recruiter', at: now, text: p.message.text});
    // Exclusion hides the flag; it does not block mail. The log row says whether the sender's employer was excluded.
    const excluded = d.excludedIds(data).includes(r.employer_id);
    c.notify(ctx, data, 'message.received', 'New message from ' + r.name + ' at ' + d.employer(data, r.employer_id).name + '.', {thread_id: t.thread_id});
    done({object_id: p.message.message_id, details: {thread_id: t.thread_id, thread_created: created, recruiter_id: r.recruiter_id, employer_id: r.employer_id, sender_excluded: excluded}});
  } else reject('Unsupported operation.');
  log(ctx, APP + '.event_prepared', {event_id: event.event_id});
  return data;
}
module.exports = {applyEvent};
