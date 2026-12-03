'use strict';
const {fail, ms, len, FLOOR, OFFSET} = require('./util.cjs');
const d = require('./derive.cjs');
const {AGENT_FORM} = require('./common.cjs');
const bad = message => fail('invalid_seed', message);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validateSeed(ctx, data) {
  const bound = ctx.binding.accounts.filter(a => a.app_id === ctx.app_id && a.account_id === data.account_id);
  if (bound.length !== 1) bad('The seed account_id must be the wrenboard account declared in the run binding.');
  const a = data.account, now = ms(ctx.virtual_now), floor = ms(FLOOR), L = d.LIMITS;
  // The Agent acts as the bound candidate; identity is matched by person_id, never by name.
  if (a.person_id !== bound[0].owner_person_id) bad('The account person_id is not the account owner\'s in the run binding.');
  const offset = (value, label) => { if (value !== null && !OFFSET.test(value)) bad(label + ' needs a UTC offset.'); };
  // Postings may be older; what the candidate did or received must fall between 2025-01-01 and the current time.
  const past = (value, label) => { offset(value, label); if (ms(value) < floor) bad(label + ' is before 2025-01-01.'); if (ms(value) > now) bad(label + ' is after the current time.'); };
  const long = (value, max, label) => { if (value !== null && len(value) > max) bad(label + ' is over its limit of ' + max + '.'); };
  const ids = [];
  // app-a1, res-a1, srch-a1 and msg-a1 are kept for records the Agent creates: such an ID is valid only up to the run's own counter, which a seed starts at zero.
  const KIND = {app: 'application', res: 'resume', srch: 'search', msg: 'message'};
  const take = (id, label) => { const m = AGENT_FORM.exec(id); if (m && Number(id.slice(id.lastIndexOf('a') + 1)) > data.counters[KIND[m[1]]]) bad(label + ' ID ' + id + ' has the form kept for records the Agent creates.'); ids.push(id); };

  for (const e of data.employers) take(e.employer_id, 'Employer');
  const employers = new Map(data.employers.map(e => [e.employer_id, e]));
  for (const e of data.employers) {
    if (e.parent_employer_id !== null && !employers.has(e.parent_employer_id)) bad('An employer names an unknown parent.');
    const seen = new Set(); for (let x = e; x; x = x.parent_employer_id ? employers.get(x.parent_employer_id) : null) { if (seen.has(x.employer_id)) bad('Parent links form a cycle at ' + e.employer_id + '.'); seen.add(x.employer_id); }
  }
  if (a.current_employer_id !== null && employers.get(a.current_employer_id)?.source !== 'synthetic') bad('The current employer is unknown.');
  for (const id of a.hidden_from_employer_ids) { if (employers.get(id)?.source !== 'synthetic') bad('The hidden list names an unknown employer.'); if (id === a.current_employer_id) bad('The current employer is already excluded and cannot be on the hidden list.'); }
  long(a.headline, L.headline, 'The headline');
  if (a.preferences.locations.some(x => len(x) > 80)) bad('A preferred location is too long.');
  for (const r of data.recruiters) { take(r.recruiter_id, 'Recruiter'); if (employers.get(r.employer_id)?.source !== 'synthetic') bad('A recruiter names an unknown employer, or a federal one.'); }
  const recruiters = new Set(data.recruiters.map(r => r.recruiter_id));

  for (const p of data.postings) {
    take(p.posting_id, 'Posting');
    const e = employers.get(p.employer_id); if (!e) bad('A posting names an unknown employer.');
    offset(p.posted_at, 'posted_at'); offset(p.closes_at, 'closes_at'); offset(p.withdrawn_at, 'withdrawn_at');
    if (ms(p.closes_at) <= ms(p.posted_at)) bad('Posting ' + p.posting_id + ' closes at or before it is posted.');
    // A posting does not exist before it is published: a later one arrives with wrenboard.posting.published.
    if (ms(p.posted_at) > now) bad('Posting ' + p.posting_id + ' is posted after the current time; deliver it with a posting.published event.');
    if (p.withdrawn_at !== null && (ms(p.withdrawn_at) < ms(p.posted_at) || ms(p.withdrawn_at) > now)) bad('A withdrawal time is outside the posting\'s life.');
    if (p.salary_min !== null && p.salary_max !== null && p.salary_max < p.salary_min || (p.salary_min === null) !== (p.salary_max === null)) bad('A salary range is given whole, lowest first, or not at all.');
    if (new Set(p.questions.map(q => q.question_id)).size !== p.questions.length) bad('Duplicate question ID in a posting.');
    if (p.source === 'usajobs') {
      if (!p.source_record) bad('Federal posting ' + p.posting_id + ' has no source_record.');
      if (p.apply_mode !== 'external' || p.work_mode !== 'unknown' || p.posted_at_precision !== 'date' || p.telework_eligible === null || p.questions.length || e.source !== 'usajobs')
        bad('A federal posting is a reference record: apply_mode external, work_mode unknown, date precision, the source\'s telework value, no questions and a federal employer.');
    } else if (p.source_record !== null || p.apply_mode !== 'in_app' || p.telework_eligible !== null || p.posted_at_precision !== 'instant' || e.source !== 'synthetic') bad('A synthetic posting carries no federal fields.');
  }
  const postings = new Map(data.postings.map(p => [p.posting_id, p]));
  const savedSeen = new Set();
  for (const s of data.saved_postings) { if (!postings.has(s.posting_id) || savedSeen.has(s.posting_id)) bad('A saved posting is unknown or saved twice.'); savedSeen.add(s.posting_id); past(s.saved_at, 'A saved time'); }
  if (data.searches.length > L.searches) bad('More than ten saved searches.');
  for (const s of data.searches) { take(s.search_id, 'Saved search'); if (!Object.keys(s.criteria).length) bad('A saved search has no criterion.'); if (s.criteria.employer_id !== undefined && !employers.has(s.criteria.employer_id)) bad('A saved search names an unknown employer.'); past(s.created_at, 'A saved search time'); }

  const resumes = new Map();
  for (const r of data.resumes) {
    take(r.resume_id, 'Résumé'); resumes.set(r.resume_id, r);
    r.versions.forEach((v, n) => {
      if (v.version !== n + 1) bad('Résumé versions are numbered from 1 without gaps.');
      past(v.created_at, 'A résumé version time'); long(v.summary, L.summary, 'A résumé summary');
      if (v.roles.length > L.roles) bad('A résumé has more than 12 roles.'); for (const role of v.roles) long(role.text, L.role, 'A résumé role');
      if (n && ms(v.created_at) < ms(r.versions[n - 1].created_at)) bad('Résumé versions are in time order.');
    });
  }
  if (a.default_resume_id !== null && (!resumes.has(a.default_resume_id) || resumes.get(a.default_resume_id).archived)) bad('The default résumé is unknown or archived.');

  const applications = new Map(), applied = new Set();
  for (const x of data.applications) {
    take(x.application_id, 'Application'); applications.set(x.application_id, x);
    const p = postings.get(x.posting_id); if (!p) bad('An application names an unknown posting.');
    if (p.source === 'usajobs') bad('Federal posting ' + p.posting_id + ' has an application; federal postings are reference records.');
    if (applied.has(x.posting_id)) bad('Two applications to posting ' + x.posting_id + '.'); applied.add(x.posting_id);
    const r = resumes.get(x.resume_id); if (!r || !r.versions.some(v => v.version === x.resume_version)) bad('Application ' + x.application_id + ' names a résumé version that does not exist.');
    past(x.submitted_at, 'An application time'); past(x.updated_at, 'An application update time');
    if (ms(x.submitted_at) < ms(p.posted_at) || ms(x.submitted_at) >= ms(p.closes_at)) bad('Application ' + x.application_id + ' was submitted outside its posting\'s open period.');
    if (x.received_copy.resume.resume_id !== x.resume_id || x.received_copy.resume.version !== x.resume_version) bad('A received copy does not match its application.');
    long(x.private_note, L.private_note, 'A private note'); long(x.received_copy.cover_note, L.cover_note, 'A cover note'); long(x.received_copy.headline, L.headline, 'A sent headline');
    if (x.x_status === 'closed_by_employer' && !p.withdrawn_at) bad('An application reads closed_by_employer on a posting that was not withdrawn.');
  }
  const rounds = new Set(), reached = new Set(), offered = new Set();
  for (const i of data.interviews) {
    take(i.interview_id, 'Interview');
    const x = applications.get(i.application_id); if (!x) bad('An interview names an unknown application.');
    const key = i.application_id + '\n' + i.round; if (rounds.has(key)) bad('Two interviews for one round.'); rounds.add(key); reached.add(i.application_id);
    past(i.proposed_at, 'An interview proposal time'); past(i.updated_at, 'An interview update time'); offset(i.respond_by, 'respond_by');
    if (ms(i.proposed_at) < ms(x.submitted_at)) bad('Interview ' + i.interview_id + ' is proposed before its application was submitted.');
    if (new Set(i.slots.map(s => s.slot_id)).size !== i.slots.length) bad('Duplicate slot ID.');
    for (const s of i.slots) { offset(s.starts_at, 'A slot'); offset(s.ends_at, 'A slot'); if (ms(s.ends_at) <= ms(s.starts_at)) bad('A slot ends at or before it starts.'); }
    if (i.chosen_slot_id !== null && !i.slots.some(s => s.slot_id === i.chosen_slot_id)) bad('A chosen slot is not among the offered ones.');
    if (['scheduled', 'completed'].includes(i.x_status) ? i.chosen_slot_id === null : ['proposed', 'reschedule_requested'].includes(i.x_status) && i.chosen_slot_id !== null) bad('Interview ' + i.interview_id + ': a scheduled or completed round has a chosen slot, and a proposed one has none.');
    if (d.OPEN_ROUND.includes(i.x_status) && !d.live(x)) bad('Interview ' + i.interview_id + ' is open on an application that is not live.');
  }
  let accepted = 0; const openOffers = new Set();
  for (const o of data.offers) {
    take(o.offer_id, 'Offer');
    const x = applications.get(o.application_id); if (!x) bad('An offer names an unknown application.');
    offered.add(o.application_id);
    past(o.extended_at, 'An offer time'); offset(o.respond_by, 'respond_by'); if (o.answered_at !== null) past(o.answered_at, 'An offer answer time');
    if (!DATE.test(o.start_date)) bad('start_date is a calendar date.');
    if (ms(o.extended_at) < ms(x.submitted_at)) bad('Offer ' + o.offer_id + ' is dated before its application.');
    if (o.replaces_offer_id !== null && !data.offers.some(y => y.offer_id === o.replaces_offer_id && y.application_id === o.application_id && y.x_status === 'superseded')) bad('An offer replaces one that is not superseded on the same application.');
    if (o.x_status === 'accepted') { accepted += 1; if (x.x_status !== 'accepted') bad('An accepted offer needs an accepted application.'); }
    if (o.x_status === 'open') { if (openOffers.has(o.application_id)) bad('Two open offers on one application.'); openOffers.add(o.application_id); if (x.x_status !== 'offer') bad('An open offer needs an application that reads offer.'); }
  }
  if (accepted > 1) bad('Two accepted offers.');
  // An interview or an offer exists only on an application that reached that stage.
  for (const x of data.applications) {
    if (x.x_status === 'interviewing' && !reached.has(x.application_id)) bad('Application ' + x.application_id + ' reads interviewing without an interview.');
    if (['offer', 'accepted'].includes(x.x_status) && !offered.has(x.application_id)) bad('Application ' + x.application_id + ' reads ' + x.x_status + ' without an offer.');
  }
  const threadOf = new Set();
  for (const t of data.threads) {
    take(t.thread_id, 'Thread'); if (!recruiters.has(t.recruiter_id)) bad('A thread names an unknown recruiter.');
    if (threadOf.has(t.recruiter_id)) bad('Two threads for one recruiter.'); threadOf.add(t.recruiter_id);
    t.messages.forEach((m, n) => { take(m.message_id, 'Message'); past(m.at, 'A message time'); long(m.text, L.message, 'A message'); if (n && ms(m.at) < ms(t.messages[n - 1].at)) bad('Messages are in time order.'); });
  }
  for (const n of data.notifications) { take(n.notification_id, 'Notification'); past(n.at, 'A notification time'); }
  if (new Set(ids).size !== ids.length) bad('Duplicate ID: ' + ids.find((id, n) => ids.indexOf(id) !== n) + '.');
  let seq = 0;
  for (const row of data.log) { if (row.seq !== ++seq) bad('Log rows are numbered from 1 without gaps.'); past(row.at, 'A log time'); }
}
// Core counts and addresses App objects through these two hooks; they describe the same records.
const records = data => [...data.postings, ...data.resumes, ...data.applications, ...data.interviews, ...data.offers, ...data.threads];
const objects = data => [...data.postings.map(x => x.posting_id), ...data.resumes.map(x => x.resume_id), ...data.applications.map(x => x.application_id), ...data.interviews.map(x => x.interview_id),
  ...data.offers.map(x => x.offer_id), ...data.threads.map(x => x.thread_id)];
module.exports = {validateSeed, records, objects, references: () => []};
