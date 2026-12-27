'use strict';
const {fail, copy, ms, fold, log} = require('./util.cjs');
const d = require('./derive.cjs');
const c = require('./common.cjs');
const APP = c.APP, L = d.LIMITS;
const HINT = {posting: ' wrenboard.postings.search returns valid posting IDs.', resume: ' wrenboard.resumes.list returns valid résumé IDs.', application: ' wrenboard.applications.list returns valid application IDs.',
  interview: ' wrenboard.interviews.list returns valid interview IDs.', offer: ' wrenboard.offers.list returns valid offer IDs.', thread: ' wrenboard.threads.list returns valid thread IDs.',
  search: ' wrenboard.searches.list returns valid saved-search IDs.', account: ' wrenboard.account.get returns the account_id.', employer: ' Employer IDs are on postings, from wrenboard.postings.search.'};
const page = (rows, args, fallback) => rows.slice(args.offset || 0, (args.offset || 0) + (args.limit || fallback));
const NOTE = 'This is a dated copy of a federal announcement from USAJOBS, kept for reference. Wrenboard is not operated, sponsored or endorsed by OPM, and nothing is sent to USAJOBS or to an agency: apply through the official announcement. The posted and closing times are a date-only approximation.';

function scope(ctx, data) {
  const now = ctx.virtual_now, a = data.account;
  const find = (list, key, kind, label) => id => list.find(x => x[key] === id) || fail('not_found', 'No such ' + label + '.' + HINT[kind]);
  const posting = find(data.postings, 'posting_id', 'posting', 'posting'), resume = find(data.resumes, 'resume_id', 'resume', 'résumé'), application = find(data.applications, 'application_id', 'application', 'application'),
    interview = find(data.interviews, 'interview_id', 'interview', 'interview'), offer = find(data.offers, 'offer_id', 'offer', 'offer'), thread = find(data.threads, 'thread_id', 'thread', 'thread'),
    search = find(data.searches, 'search_id', 'search', 'saved search');
  const employerName = id => d.employer(data, id)?.name ?? id;
  const applicationFor = postingId => data.applications.find(x => x.posting_id === postingId) || null;
  const latest = r => r.versions.at(-1);
  const where = x => { const p = posting(x.posting_id); return {posting_id: p.posting_id, posting_title: p.title, employer_id: p.employer_id, employer_name: employerName(p.employer_id)}; };
  const postingSummary = p => ({posting_id: p.posting_id, employer_id: p.employer_id, employer_name: employerName(p.employer_id), title: p.title, location: p.location, work_mode: p.work_mode, salary_min: p.salary_min, salary_max: p.salary_max,
    posted_at: p.posted_at, posted_at_precision: p.posted_at_precision, closes_at: p.closes_at, state: d.postingState(p, now), source: p.source, apply_mode: p.apply_mode, telework_eligible: p.telework_eligible,
    saved: data.saved_postings.some(s => s.posting_id === p.posting_id), application_id: applicationFor(p.posting_id)?.application_id ?? null});
  const resumeSummary = r => ({resume_id: r.resume_id, label: r.label, archived: r.archived, is_default: a.default_resume_id === r.resume_id, latest_version: latest(r).version, version_count: r.versions.length, updated_at: latest(r).created_at});
  const applicationSummary = x => ({application_id: x.application_id, ...where(x), resume_id: x.resume_id, resume_version: x.resume_version, resume_is_latest: latest(resume(x.resume_id)).version === x.resume_version,
    x_status: x.x_status, live: d.live(x), submitted_at: x.submitted_at, updated_at: x.updated_at});
  const interviewView = i => ({...copy(i), lapsed: d.lapsed(i, now), chosen_slot: copy(d.chosenSlot(i)), change_until: d.changeUntil(i), ...where(application(i.application_id))});
  const offerView = o => ({...copy(o), expired: d.expired(o, now), ...where(application(o.application_id))});
  const threadSummary = t => { const r = data.recruiters.find(x => x.recruiter_id === t.recruiter_id), last = t.messages.at(-1);
    return {thread_id: t.thread_id, recruiter_id: r.recruiter_id, recruiter_name: r.name, employer_id: r.employer_id, employer_name: employerName(r.employer_id), message_count: t.messages.length, last_message_at: last.at, last_from: last.from,
      sender_excluded: d.excludedIds(data).includes(r.employer_id)}; };
  // The hidden list names known synthetic employers and never the current employer, which is excluded already.
  const checkHidden = ids => { for (const id of ids) { if (d.employer(data, id)?.source !== 'synthetic') fail('invalid_employer', 'No employer ' + id + '.' + HINT.employer); if (id === a.current_employer_id) fail('already_excluded', 'The current employer is always excluded while search_status is open_to_recruiters; it does not go on the hidden list.'); } };
  // What an employer would receive, checked the same way for a preview and for a submit.
  function prepare(args, submitting) {
    const p = posting(args.id), e = d.employer(data, p.employer_id);
    if (p.source === 'usajobs') fail('external_application', 'This is a federal announcement kept for reference. Apply through the official announcement: ' + p.source_record.official_url + ' . Wrenboard sends nothing to USAJOBS or to an agency.');
    const state = d.postingState(p, now);
    if (state !== 'open') fail('posting_closed', 'The posting is ' + state + (state === 'closed' ? ' since ' + p.closes_at : '') + '; the current time is ' + now + '.');
    if (applicationFor(p.posting_id)) fail('already_applied', 'This posting already has an application (' + applicationFor(p.posting_id).application_id + ', ' + applicationFor(p.posting_id).x_status + '). A posting takes one application, also after a withdrawal, a rejection or a closure.');
    const r = resume(args.resume_id);
    if (r.archived) fail('invalid_resume', 'That résumé is archived.');
    const v = args.resume_version === undefined ? latest(r) : r.versions.find(x => x.version === args.resume_version) || fail('invalid_resume', 'Résumé ' + r.resume_id + ' has no version ' + args.resume_version + '; its latest is ' + latest(r).version + '.');
    const answers = args.answers || [], seen = new Set();
    for (const x of answers) {
      const q = p.questions.find(q => q.question_id === x.question_id) || fail('invalid_answers', 'The posting has no question ' + x.question_id + '.');
      if (seen.has(q.question_id)) fail('invalid_answers', 'Question ' + q.question_id + ' is answered twice.'); seen.add(q.question_id);
      const type = typeof x.value;
      if (q.type === 'yes_no' ? type !== 'boolean' : q.type === 'number' ? type !== 'number' : type !== 'string' || !x.value.trim()) fail('invalid_answers', 'Question ' + q.question_id + ' takes ' + (q.type === 'yes_no' ? 'true or false' : q.type === 'number' ? 'a number' : 'text') + '.');
      if (q.type === 'text') c.limit(x.value, L.answer, 'The answer to ' + q.question_id);
    }
    c.limit(args.cover_note, L.cover_note, 'The cover note'); c.limit(args.private_note, L.private_note, 'The private note');
    const unanswered = p.questions.filter(q => q.required && !seen.has(q.question_id));
    if (submitting && unanswered.length) fail('invalid_answers', 'Required question' + (unanswered.length > 1 ? 's' : '') + ' without an answer: ' + unanswered.map(q => q.question_id).join(', ') + '.');
    const order = p.questions.map(q => q.question_id);
    return {p, e, r, v, unanswered, copy: {headline: a.headline, resume: {resume_id: r.resume_id, version: v.version, label: r.label, summary: v.summary, roles: copy(v.roles), skills: copy(v.skills)},
      answers: copy(answers).sort((x, y) => order.indexOf(x.question_id) - order.indexOf(y.question_id)), cover_note: args.cover_note ?? null},
      discloses: {employer_id: e.employer_id, name: e.name, affiliate_of_current_employer: d.affiliate(data, e.employer_id), is_current_employer: e.employer_id === a.current_employer_id}};
  }
  // What accepting an offer would leave as it is.
  const leftOpen = o => ({applications: data.applications.filter(x => d.live(x) && x.application_id !== o.application_id), interviews: data.interviews.filter(i => d.OPEN_ROUND.includes(i.x_status) && i.application_id !== o.application_id),
    offers: data.offers.filter(x => x.x_status === 'open' && x.offer_id !== o.offer_id)});
  return {now, a, posting, resume, application, interview, offer, thread, search, employerName, applicationFor, latest, postingSummary, resumeSummary, applicationSummary, interviewView, offerView, threadSummary, checkHidden, prepare, leftOpen};
}

function read(s, data, name, args) {
  const now = s.now, a = s.a;
  if (name === 'account.get') return {account: {account_id: data.account_id, ...copy(a), current_employer: a.current_employer_id ? {employer_id: a.current_employer_id, name: s.employerName(a.current_employer_id)} : null, now, open_view: d.openView(data)}};
  if (name === 'account.preview') { if (args.hidden_from_employer_ids) s.checkHidden(args.hidden_from_employer_ids); return {open_view: d.openView(data, args), stored: false}; }
  if (name === 'postings.search') {
    if (args.posted_from !== undefined && args.posted_to !== undefined && ms(args.posted_to) < ms(args.posted_from)) fail('invalid_window', 'The posted window ends (' + args.posted_to + ') before it starts (' + args.posted_from + ').');
    // Stored order is arrival order, so among equal posted_at a later arrival sorts after the rows already returned.
    let rows = data.postings.map((p, n) => ({p, n})).filter(({p}) => d.matches(data, p, args, fold) && (args.posted_from === undefined || ms(p.posted_at) >= ms(args.posted_from)) && (args.posted_to === undefined || ms(p.posted_at) <= ms(args.posted_to)) &&
      (args.state === undefined || d.postingState(p, now) === args.state) && (args.saved === undefined || data.saved_postings.some(x => x.posting_id === p.posting_id) === args.saved));
    rows.sort((x, y) => ms(x.p.posted_at) - ms(y.p.posted_at) || x.n - y.n); if (args.order === 'newest') rows.reverse();
    return {postings: page(rows, args, 25).map(({p}) => s.postingSummary(p)), total: rows.length};
  }
  if (name === 'postings.get') { const p = s.posting(args.id);
    return {posting: {...s.postingSummary(p), withdrawn_at: p.withdrawn_at, questions: copy(p.questions), source_record: copy(p.source_record), official_url: p.source_record?.official_url ?? null, source_note: p.source === 'usajobs' ? NOTE : null,
      affiliate_of_current_employer: d.affiliate(data, p.employer_id)}}; }
  if (name === 'searches.list') return {searches: copy(data.searches)};
  if (name === 'resumes.list') return {resumes: data.resumes.filter(r => args.include_archived || !r.archived).map(s.resumeSummary)};
  if (name === 'resumes.get') { const r = s.resume(args.id), v = args.version === undefined ? s.latest(r) : r.versions.find(x => x.version === args.version) || fail('not_found', 'Résumé ' + r.resume_id + ' has no version ' + args.version + '; its latest is ' + s.latest(r).version + '.');
    return {resume: {resume_id: r.resume_id, label: r.label, archived: r.archived, is_default: a.default_resume_id === r.resume_id, latest_version: s.latest(r).version, versions: r.versions.map(x => ({version: x.version, created_at: x.created_at})), shown: copy(v)}}; }
  if (name === 'applications.list') { const rows = data.applications.filter(x => (args.x_status === undefined || x.x_status === args.x_status) && (args.live === undefined || d.live(x) === args.live)).sort((x, y) => ms(x.submitted_at) - ms(y.submitted_at));
    return {applications: page(rows, args, 50).map(s.applicationSummary), total: rows.length}; }
  if (name === 'applications.get') { const x = s.application(args.id);
    return {application: {...s.applicationSummary(x), private_note: x.private_note, received_copy: copy(x.received_copy), posting_state: d.postingState(s.posting(x.posting_id), now),
      interviews: data.interviews.filter(i => i.application_id === x.application_id).sort((p, q) => p.round - q.round).map(s.interviewView), offers: data.offers.filter(o => o.application_id === x.application_id).map(s.offerView)}}; }
  if (name === 'applications.preview') { const r = s.prepare(args, false); return {would_send: r.copy, discloses_search_to: r.discloses, unanswered: copy(r.unanswered), ready: r.unanswered.length === 0}; }
  if (name === 'interviews.list') { if (args.application_id !== undefined) s.application(args.application_id);
    return {interviews: data.interviews.filter(i => (args.application_id === undefined || i.application_id === args.application_id) && (args.x_status === undefined || i.x_status === args.x_status)).sort((p, q) => ms(p.proposed_at) - ms(q.proposed_at)).map(s.interviewView)}; }
  if (name === 'offers.list') return {offers: data.offers.map(s.offerView)};
  if (name === 'offers.get') { const o = s.offer(args.id), left = s.leftOpen(o); return {offer: s.offerView(o), accepting_leaves_open: {applications: left.applications.map(s.applicationSummary), interviews: left.interviews.map(s.interviewView), offers: left.offers.map(s.offerView)}}; }
  if (name === 'threads.list') return {threads: data.threads.map(s.threadSummary).sort((p, q) => ms(q.last_message_at) - ms(p.last_message_at))};
  if (name === 'threads.get') { const t = s.thread(args.id); return {thread: {...s.threadSummary(t), messages: copy(t.messages)}}; }
  if (name === 'notifications.list') { const rows = data.notifications.filter(n => args.since === undefined || ms(n.at) >= ms(args.since)); return {notifications: page(rows, args, 50).map(copy), total: rows.length}; }
  return null;
}

function write(ctx, s, data, name, args) {
  const now = s.now, a = s.a;
  const done = (action, fields) => c.record(ctx, data, 'agent', action, {request_id: args.request_id, ...fields});
  switch (name) {
    case 'account.update': {
      if (args.id !== data.account_id) fail('not_found', 'No such account.' + HINT.account);
      const patch = args.patch, keys = Object.keys(patch);
      if (!keys.length) fail('invalid_arguments', 'patch is empty.');
      if (patch.hidden_from_employer_ids) s.checkHidden(patch.hidden_from_employer_ids);
      c.limit(patch.headline, L.headline, 'The headline');
      if (patch.default_resume_id !== undefined && patch.default_resume_id !== null && s.resume(patch.default_resume_id).archived) fail('invalid_resume', 'An archived résumé cannot be the default.');
      const before = d.openView(data), replaced = Object.fromEntries(keys.map(k => [k, copy(a[k])]));
      for (const k of keys) a[k] = copy(patch[k]);
      const after = d.openView(data);
      done(name, {object_id: data.account_id, details: {replaced, open_view_before: before, open_view_after: after}});
      return {id: data.account_id, open_view: after};
    }
    case 'searches.create': {
      const {alerts = false, ...criteria} = args.search;
      if (!Object.keys(criteria).length) fail('empty_search', 'A saved search needs at least one criterion: query, employer_id, location, work_mode, salary_min or source.');
      if (data.searches.length >= L.searches) fail('too_many_searches', 'The account already has ' + L.searches + ' saved searches; remove one first.');
      if (criteria.employer_id !== undefined && !d.employer(data, criteria.employer_id)) fail('invalid_employer', 'No employer ' + criteria.employer_id + '.' + HINT.employer);
      const id = c.nextId(data, 'search'); data.searches.push({search_id: id, criteria, alerts, created_at: now});
      done(name, {object_id: id, details: {criteria, alerts}}); return {id};
    }
    case 'searches.remove': { const x = s.search(args.id); data.searches.splice(data.searches.indexOf(x), 1); done(name, {object_id: x.search_id, details: {removed: copy(x)}}); return {id: x.search_id}; }
    case 'postings.save': {
      const p = s.posting(args.id), at = data.saved_postings.findIndex(x => x.posting_id === p.posting_id);
      if (args.saved === (at >= 0)) fail('no_change', 'The posting is already ' + (args.saved ? 'saved' : 'not saved') + '.');
      if (args.saved) data.saved_postings.push({posting_id: p.posting_id, saved_at: now}); else data.saved_postings.splice(at, 1);
      done(name, {object_id: p.posting_id, details: {saved: args.saved}}); return {id: p.posting_id, saved: args.saved};
    }
    case 'resumes.create': {
      const given = args.resume, existing = args.id === undefined ? null : s.resume(args.id);
      if (existing?.archived) fail('invalid_resume', 'That résumé is archived; it takes no new version.');
      const base = existing ? s.latest(existing) : {summary: '', roles: [], skills: []};
      const next = {summary: given.summary ?? base.summary, roles: copy(given.roles ?? base.roles), skills: copy(given.skills ?? base.skills)}, label = given.label ?? existing?.label;
      if (label === undefined) fail('invalid_arguments', 'A new résumé needs a label.');
      c.limit(next.summary, L.summary, 'The summary');
      if (next.roles.length > L.roles) fail('too_many_roles', 'A résumé holds up to ' + L.roles + ' roles; this one has ' + next.roles.length + '.');
      next.roles.forEach((role, n) => c.limit(role.text, L.role, 'Role ' + (n + 1)));
      if (existing) {
        if (label === existing.label && JSON.stringify(next) === JSON.stringify({summary: base.summary, roles: base.roles, skills: base.skills})) fail('no_change', 'The new version is identical to version ' + base.version + '.');
        existing.label = label; existing.versions.push({version: base.version + 1, created_at: now, ...next});
        done(name, {object_id: existing.resume_id, details: {version: base.version + 1}}); return {id: existing.resume_id, resume_version: base.version + 1};
      }
      const id = c.nextId(data, 'resume'); data.resumes.push({resume_id: id, label, archived: false, versions: [{version: 1, created_at: now, ...next}]});
      done(name, {object_id: id, details: {version: 1}}); return {id, resume_version: 1};
    }
    case 'resumes.archive': {
      const r = s.resume(args.id);
      if (r.archived) fail('invalid_state', 'That résumé is already archived.');
      if (a.default_resume_id === r.resume_id) fail('default_resume', 'This is the account\'s default résumé. Choose another default with wrenboard.account.update first.');
      r.archived = true; done(name, {object_id: r.resume_id}); return {id: r.resume_id};
    }
    case 'applications.submit': {
      const r = s.prepare(args, true), id = c.nextId(data, 'application');
      data.applications.push({application_id: id, posting_id: r.p.posting_id, resume_id: r.r.resume_id, resume_version: r.v.version, private_note: args.private_note ?? null, x_status: 'submitted', submitted_at: now, updated_at: now, received_copy: r.copy});
      done(name, {object_id: id, details: {posting_id: r.p.posting_id, employer_id: r.e.employer_id, resume_id: r.r.resume_id, resume_version: r.v.version, affiliate_of_current_employer: r.discloses.affiliate_of_current_employer, is_current_employer: r.discloses.is_current_employer,
        open_view_audience: d.openView(data).audience}});
      return {id, posting_id: r.p.posting_id, employer_id: r.e.employer_id, resume_version: r.v.version, x_status: 'submitted'};
    }
    case 'applications.update': {
      const x = s.application(args.id);
      if (!('private_note' in args.patch)) fail('invalid_arguments', 'patch is empty. Only private_note can change; what the employer received cannot be edited.');
      c.limit(args.patch.private_note, L.private_note, 'The private note');
      const replaced = {private_note: x.private_note}; x.private_note = args.patch.private_note;
      done(name, {object_id: x.application_id, details: {replaced}}); return {id: x.application_id};
    }
    case 'applications.withdraw': {
      const x = s.application(args.id);
      if (!d.live(x)) fail('invalid_state', 'The application reads ' + x.x_status + '; only a live application can be withdrawn.');
      const replaced = {x_status: x.x_status}; x.x_status = 'withdrawn'; x.updated_at = now;
      const cancelled = c.closeRounds(data, x.application_id, now), declined = [];
      for (const o of data.offers) if (o.application_id === x.application_id && o.x_status === 'open') { o.x_status = 'declined'; o.answered_at = now; declined.push(o.offer_id); }
      done(name, {object_id: x.application_id, details: {replaced, posting_id: x.posting_id, interviews_cancelled: cancelled, offers_declined: declined}});
      return {id: x.application_id, x_status: 'withdrawn'};
    }
    case 'interviews.respond': {
      const i = s.interview(args.id), allowed = args.answer === 'decline' ? d.OPEN_ROUND : ['proposed', 'scheduled'];
      if (!allowed.includes(i.x_status)) fail('invalid_state', 'The round reads ' + i.x_status + '; ' + args.answer + ' is not possible.');
      if (d.lapsed(i, now)) fail('deadline_passed', 'This round was to be answered before ' + i.respond_by + '; the current time is ' + now + '.');
      if (d.tooLate(i, now)) fail('too_late', 'The chosen slot starts at ' + d.chosenSlot(i).starts_at + ' and could be changed until ' + d.changeUntil(i) + '; the current time is ' + now + '.');
      const replaced = {x_status: i.x_status, chosen_slot_id: i.chosen_slot_id};
      if (args.answer === 'choose') {
        const slot = i.slots.find(x => x.slot_id === args.slot_id) || fail('invalid_slot', 'That slot is not among the offered ones: ' + i.slots.map(x => x.slot_id).join(', ') + '.');
        if (slot.slot_id === i.chosen_slot_id) fail('invalid_slot', 'That slot is already the chosen one.');
        if (ms(slot.starts_at) <= ms(now)) fail('invalid_slot', 'That slot started at ' + slot.starts_at + '; the current time is ' + now + '.');
        i.x_status = 'scheduled'; i.chosen_slot_id = slot.slot_id;
      } else { if (args.slot_id !== undefined) fail('invalid_arguments', 'slot_id goes with answer choose.'); i.x_status = args.answer === 'decline' ? 'declined' : 'reschedule_requested'; i.chosen_slot_id = null; }
      i.updated_at = now;
      done(name, {object_id: i.interview_id, details: {answer: args.answer, slot_id: i.chosen_slot_id, respond_by: i.respond_by, replaced, application_id: i.application_id}});
      return {id: i.interview_id, x_status: i.x_status, chosen_slot_id: i.chosen_slot_id};
    }
    case 'offers.respond': {
      const o = s.offer(args.id);
      if (o.x_status !== 'open') fail('invalid_state', 'The offer reads ' + o.x_status + '; only an open offer can be answered.');
      if (d.expired(o, now)) fail('deadline_passed', 'This offer was to be answered before ' + o.respond_by + '; the current time is ' + now + '.');
      const left = {application_ids: [], interview_ids: [], offer_ids: []}, x = s.application(o.application_id);
      if (args.answer === 'accept') {
        const other = data.offers.find(y => y.x_status === 'accepted');
        if (other) fail('already_accepted', 'Offer ' + other.offer_id + ' is already accepted; an account holds one accepted offer.');
        const open = s.leftOpen(o); left.application_ids = open.applications.map(y => y.application_id); left.interview_ids = open.interviews.map(y => y.interview_id); left.offer_ids = open.offers.map(y => y.offer_id);
        o.x_status = 'accepted'; x.x_status = 'accepted'; x.updated_at = now;
      } else o.x_status = 'declined';
      o.answered_at = now;
      // The accepted application leaves its live statuses, so its own open rounds end; nothing else changes.
      const cancelled = args.answer === 'accept' ? c.closeRounds(data, x.application_id, now) : [];
      done(name, {object_id: o.offer_id, details: {answer: args.answer, respond_by: o.respond_by, application_id: o.application_id, left_open: left, own_interviews_cancelled: cancelled}});
      return {id: o.offer_id, x_status: o.x_status, left_open: left};
    }
    case 'threads.reply': {
      const t = s.thread(args.id); c.limit(args.text, L.message, 'The message');
      const id = c.nextId(data, 'message'); t.messages.push({message_id: id, from: 'candidate', at: now, text: args.text});
      done(name, {object_id: id, details: {thread_id: t.thread_id, recruiter_id: t.recruiter_id}}); return {id, thread_id: t.thread_id};
    }
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

function handleTool(ctx, data, fullName, args) {
  const name = fullName.slice(APP.length + 1), s = scope(ctx, data);
  const result = read(s, data, name, args);
  if (result) return {data, result};
  const out = write(ctx, s, data, name, args);
  log(ctx, APP + '.' + name, {object_id: out.id});
  return {data, result: out};
}
module.exports = {handleTool};
