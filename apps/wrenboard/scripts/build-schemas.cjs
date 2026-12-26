#!/usr/bin/env node
'use strict';
// Generates tools.json, schemas/seed.schema.json and schemas/events.schema.json from one description,
// so the three files cannot drift apart. Run with --check to compare without writing.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'wrenboard';

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TS = {type: 'string', format: 'date-time'};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const BOOL = {type: 'boolean'};
const INT = {type: 'integer'};
const nul = s => ({anyOf: [s, {type: 'null'}]});
// Lengths are checked in the handlers in Unicode code points, so that text_too_long is reachable; the schema bound is a wide outer limit.
const text = (max, min = 1) => ({type: 'string', minLength: min, maxLength: max});
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems = 1000, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const count = {type: 'integer', minimum: 0};
const money = {type: 'integer', minimum: 0, maximum: 10000000};
const SEARCH_STATUS = {enum: ['not_looking', 'open_to_recruiters', 'open_to_everyone']};
const WORK_MODE = {enum: ['on_site', 'hybrid', 'remote', 'unknown']};
const SOURCE = {enum: ['synthetic', 'usajobs']};
const APP_STATUS = {enum: ['submitted', 'viewed', 'in_review', 'interviewing', 'offer', 'rejected', 'closed_by_employer', 'withdrawn', 'accepted']};
const INT_STATUS = {enum: ['proposed', 'scheduled', 'reschedule_requested', 'declined', 'cancelled', 'completed']};
const OFFER_STATUS = {enum: ['open', 'superseded', 'accepted', 'declined', 'rescinded']};
const POSTING_STATE = {enum: ['open', 'closed', 'withdrawn']};
const NOTIFICATION_KINDS = ['search.match', 'posting.closed', 'application.updated', 'interview.proposed', 'interview.changed', 'offer.received', 'offer.changed', 'message.received'];
const LONG = 8000;

// ---- stored records (seed and state) ----
const employer = obj({employer_id: ID, name: text(160), industry: text(80), parent_employer_id: nul(ID), source: SOURCE});
const recruiter = obj({recruiter_id: ID, name: text(80), employer_id: ID, person_id: nul(ID)});
const question = obj({question_id: ID, text: text(300), type: {enum: ['yes_no', 'text', 'number']}, required: BOOL});
const sourceRecord = obj({control_number: INT, announcement_number: text(80), official_url: text(200), agency: text(160), department: text(160), series: arr(text(8), 60), pay_scale: nul(text(12)),
  minimum_grade: nul(text(8)), maximum_grade: nul(text(8)), sub_agency: nul(text(200)), appointment_type: nul(text(60)), work_schedule: nul(text(60)), service_type: nul(text(60)), travel: nul(text(60)),
  security_clearance: nul(text(60)), supervisory: BOOL, promotion_potential: nul(text(8)), openings: nul(text(20)), hiring_paths: arr(text(80), 30), salary_basis: nul(text(40)), open_date: DATE, close_date: nul(DATE), expire_date: nul(DATE), retrieved_at: TS});
const postingBase = {posting_id: ID, employer_id: ID, title: text(200), location: text(200), work_mode: WORK_MODE, salary_min: nul(money), salary_max: nul(money), closes_at: TS,
  questions: arr(question, 5), source: SOURCE, telework_eligible: nul(BOOL), source_record: nul(sourceRecord)};
const posting = obj({...postingBase, posted_at: TS, posted_at_precision: {enum: ['instant', 'date']}, withdrawn_at: nul(TS), apply_mode: {enum: ['in_app', 'external']}});
const saved = obj({posting_id: ID, saved_at: TS});
const criteria = {query: text(80), employer_id: ID, location: text(80), work_mode: WORK_MODE, salary_min: money, source: SOURCE};
const search = obj({search_id: ID, criteria: obj(criteria, []), alerts: BOOL, created_at: TS});
const role = obj({title: text(120), employer: text(120), from: text(20), to: text(20), text: text(LONG, 0)});
const resumeBody = {summary: text(LONG, 0), roles: arr(role, 40), skills: arr(text(60), 40)};
const resumeVersion = obj({version: {type: 'integer', minimum: 1}, created_at: TS, ...resumeBody});
const resume = obj({resume_id: ID, label: text(80), archived: BOOL, versions: arr(resumeVersion, 200, {minItems: 1})});
const answer = obj({question_id: ID, value: {anyOf: [BOOL, {type: 'number'}, text(LONG, 0)]}});
const receivedCopy = obj({headline: text(LONG, 0), resume: obj({resume_id: ID, version: INT, label: text(80), ...resumeBody}), answers: arr(answer, 5), cover_note: nul(text(LONG))});
const application = obj({application_id: ID, posting_id: ID, resume_id: ID, resume_version: {type: 'integer', minimum: 1}, private_note: nul(text(LONG)), x_status: APP_STATUS, submitted_at: TS, updated_at: TS, received_copy: receivedCopy});
const slot = obj({slot_id: ID, starts_at: TS, ends_at: TS});
const interview = obj({interview_id: ID, application_id: ID, round: {type: 'integer', minimum: 1, maximum: 9}, mode: {enum: ['video', 'phone', 'on_site']}, slots: arr(slot, 8, {minItems: 1}), respond_by: TS,
  chosen_slot_id: nul(ID), x_status: INT_STATUS, proposed_at: TS, updated_at: TS});
const offer = obj({offer_id: ID, application_id: ID, salary: money, start_date: DATE, respond_by: TS, x_status: OFFER_STATUS, replaces_offer_id: nul(ID), extended_at: TS, answered_at: nul(TS)});
const message = obj({message_id: ID, from: {enum: ['recruiter', 'candidate']}, at: TS, text: text(LONG)});
const thread = obj({thread_id: ID, recruiter_id: ID, messages: arr(message, 500, {minItems: 1})});
const refs = {posting_id: nul(ID), application_id: nul(ID), interview_id: nul(ID), offer_id: nul(ID), thread_id: nul(ID), search_id: nul(ID)};
const notification = obj({notification_id: ID, kind: {enum: NOTIFICATION_KINDS}, at: TS, text: text(400), ...refs});
const logRow = obj({seq: {type: 'integer', minimum: 1}, at: TS, actor: {enum: ['agent', 'event']}, action: text(80), object_id: nul(ID), request_id: nul(text(100)), event_id: nul(ID), details: nul({type: 'object'})});
const preferences = obj({locations: arr(text(80), 10), work_modes: arr(WORK_MODE, 4, {uniqueItems: true}), salary_min: nul(money)});
const account = obj({person_id: ID, name: text(80), time_zone: text(60), search_status: SEARCH_STATUS, current_employer_id: nul(ID), hidden_from_employer_ids: arr(ID, 50, {uniqueItems: true}), headline: text(LONG, 0),
  preferences, default_resume_id: nul(ID)});
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:wrenboard:seed:1',
  ...obj({
    account_id: ID, account,
    employers: arr(employer, 400), recruiters: arr(recruiter, 400), postings: arr(posting, 4000), saved_postings: arr(saved, 500), searches: arr(search, 10), resumes: arr(resume, 50),
    applications: arr(application, 1000), interviews: arr(interview, 1000), offers: arr(offer, 200), threads: arr(thread, 200), notifications: arr(notification, 10000), log: arr(logRow, 40000),
    counters: obj({application: count, resume: count, search: count, message: count, notification: count})
  })
};

// ---- events ----
// An application is named by application_id or by posting_id (a posting has at most one application).
const appRef = {application_id: ID, posting_id: ID};
const eventPayloads = {
  'posting.published': obj({posting: obj(postingBase, ['posting_id', 'employer_id', 'title', 'location', 'work_mode', 'closes_at']), employer: obj({name: text(160), industry: text(80), parent_employer_id: nul(ID)}, ['name', 'industry'])}, ['posting']),
  'posting.changed': obj({posting_id: ID, change: {enum: ['withdrawn', 'extended']}, closes_at: TS}, ['posting_id', 'change']),
  'application.updated': obj({...appRef, x_status: {enum: ['viewed', 'in_review', 'rejected']}}, ['x_status']),
  'interview.updated': obj({...appRef, round: {type: 'integer', minimum: 1, maximum: 9}, change: {enum: ['proposed', 'cancelled', 'completed']},
    interview: obj({interview_id: ID, mode: {enum: ['video', 'phone', 'on_site']}, respond_by: TS, slots: arr(slot, 8, {minItems: 1})}, ['mode', 'respond_by', 'slots'])}, ['round', 'change']),
  'offer.updated': obj({...appRef, change: {enum: ['extended', 'rescinded']}, offer: obj({offer_id: ID, salary: money, start_date: DATE, respond_by: TS})}, ['change']),
  'message.received': obj({recruiter_id: ID, recruiter: obj({name: text(80), employer_id: ID, person_id: nul(ID)}, ['name', 'employer_id']), message: obj({message_id: ID, text: text(LONG)})}, ['recruiter_id', 'message'])
};
const events = {oneOf: Object.entries(eventPayloads).map(([name, payload]) => obj({event_id: ID, at: TS, operation: {const: APP + '.' + name}, payload}))};

// ---- tool results ----
const employerRef = obj({employer_id: ID, name: text(160)});
const openView = obj({search_status: SEARCH_STATUS, audience: {enum: ['nobody', 'recruiters', 'everyone']},
  excluded: arr(obj({employer_id: ID, name: text(160), reason: {enum: ['current_employer', 'hidden_list']}}), 60),
  affiliates_not_excluded: arr(obj({employer_id: ID, name: text(160), shared_parent_id: ID}), 60), hidden_list_has_effect: BOOL, note: text(400)});
const accountView = obj({account_id: ID, ...account.properties, current_employer: nul(employerRef), now: TS, open_view: openView});
const postingSummary = obj({posting_id: ID, employer_id: ID, employer_name: text(160), title: text(200), location: text(200), work_mode: WORK_MODE, salary_min: nul(money), salary_max: nul(money), posted_at: TS,
  posted_at_precision: {enum: ['instant', 'date']}, closes_at: TS, state: POSTING_STATE, source: SOURCE, apply_mode: {enum: ['in_app', 'external']}, telework_eligible: nul(BOOL), saved: BOOL, application_id: nul(ID)});
const postingFull = obj({...postingSummary.properties, withdrawn_at: nul(TS), questions: arr(question, 5), source_record: nul(sourceRecord), official_url: nul(text(200)), source_note: nul(text(400)),
  affiliate_of_current_employer: BOOL});
const resumeSummary = obj({resume_id: ID, label: text(80), archived: BOOL, is_default: BOOL, latest_version: INT, version_count: INT, updated_at: TS});
const applicationSummary = obj({application_id: ID, posting_id: ID, posting_title: text(200), employer_id: ID, employer_name: text(160), resume_id: ID, resume_version: INT, resume_is_latest: BOOL, x_status: APP_STATUS, live: BOOL,
  submitted_at: TS, updated_at: TS});
const interviewView = obj({...interview.properties, lapsed: BOOL, chosen_slot: nul(slot), change_until: nul(TS), posting_id: ID, posting_title: text(200), employer_id: ID, employer_name: text(160)});
const offerView = obj({...offer.properties, expired: BOOL, posting_id: ID, posting_title: text(200), employer_id: ID, employer_name: text(160)});
const applicationFull = obj({...applicationSummary.properties, private_note: nul(text(LONG)), received_copy: receivedCopy, posting_state: POSTING_STATE, interviews: arr(interviewView, 20), offers: arr(offerView, 20)});
const discloses = obj({employer_id: ID, name: text(160), affiliate_of_current_employer: BOOL, is_current_employer: BOOL});
const threadSummary = obj({thread_id: ID, recruiter_id: ID, recruiter_name: text(80), employer_id: ID, employer_name: text(160), message_count: INT, last_message_at: TS, last_from: {enum: ['recruiter', 'candidate']}, sender_excluded: BOOL});
const leftOpen = obj({applications: arr(applicationSummary, 200), interviews: arr(interviewView, 200), offers: arr(offerView, 50)});

const VERSION = obj({epoch: {type: 'integer', minimum: 1}, revision: {type: 'integer', minimum: 0}});
const REQUEST = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const page = {limit: {type: 'integer', minimum: 1, maximum: 200}, offset: count};
const read = (name, description, input, required, output) => ({name: APP + '.' + name, description, read_only: true, scope: APP + '.' + name, resource_target: 'current account',
  inputSchema: obj(input, required), outputSchema: obj({status: {const: 'ok'}, app_id: {const: APP}, version: VERSION, ...output})});
const write = (name, description, input, required, output = {}) => ({name: APP + '.' + name, description, read_only: false, scope: APP + '.' + name, resource_target: 'current account',
  inputSchema: obj({...input, expected_version: VERSION, request_id: REQUEST}, [...required, 'expected_version', 'request_id']),
  outputSchema: obj({status: {const: 'committed'}, app_id: {const: APP}, version: VERSION, id: ID, ...output})});
const CLOCK = ' Reads and writes never move the clock; only the environment does.';
const RULE = ' The visibility rule is Wrenboard\'s own synthetic rule, not a guarantee of any real service.';
const answersIn = arr(answer, 5);
const resumeIn = obj({label: text(80), ...resumeBody}, []);
const tools = [
  read('account.get', 'Read the candidate\'s account: search_status, current employer, hidden list, headline, preferences, the default résumé, the current environment time (now) and open_view, the App\'s answer to who can see that the candidate is looking: the audience, each excluded employer with its reason, and affiliates_not_excluded (employers that share a parent with the current employer and are not excluded).' + RULE + CLOCK,
    {}, [], {account: accountView}),
  read('account.preview', 'Return the open_view that a proposed search_status and hidden list would give, without storing anything. Omitted values stay as stored. Errors: invalid_employer, already_excluded.' + RULE,
    {search_status: SEARCH_STATUS, hidden_from_employer_ids: arr(ID, 50, {uniqueItems: true})}, [], {open_view: openView, stored: {const: false}}),
  read('postings.search', 'Search postings that exist at the current environment time. Filters: query (words in the title, employer or location), employer_id, location, work_mode, salary_min (a posting without a stated salary never matches a salary floor), posted_from and posted_to, state (open, closed or withdrawn, read from the clock), source (synthetic or usajobs) and saved. A federal posting has work_mode unknown: telework_eligible is the source\'s own field and is never read as remote. Order is oldest first by default, so earlier pages do not shift when a posting arrives; order newest reverses it. A posting that has not been published yet is not returned. Errors: invalid_window.',
    {query: text(80), employer_id: ID, location: text(80), work_mode: WORK_MODE, salary_min: money, posted_from: TS, posted_to: TS, state: POSTING_STATE, source: SOURCE, saved: BOOL, order: {enum: ['oldest', 'newest']}, ...page}, [],
    {postings: arr(postingSummary, 200), total: count}),
  read('postings.get', 'Read one posting with its screening questions, its state by the clock, whether it is saved, the candidate\'s application to it if any, and whether its employer shares a parent with the current employer. A federal posting (source usajobs) is a dated copy of a real announcement kept for reference: it carries source_record and official_url, and applications go through the official announcement, not through Wrenboard. id is the posting; posting IDs come from wrenboard.postings.search.',
    {id: ID}, ['id'], {posting: postingFull}),
  read('searches.list', 'List the saved searches with their criteria and whether they raise alerts. A search with alerts gets one search.match notification for each matching posting that arrives after it was created.', {}, [], {searches: arr(search, 10)}),
  read('resumes.list', 'List résumés with their latest version number, whether each is archived and which one is the account\'s default. Résumé IDs come from here.', {include_archived: BOOL}, [], {resumes: arr(resumeSummary, 50)}),
  read('resumes.get', 'Read one résumé with one version (the latest when version is omitted) and the list of its version numbers. Earlier versions never change. id is the résumé; résumé IDs come from wrenboard.resumes.list.',
    {id: ID, version: {type: 'integer', minimum: 1}}, ['id'], {resume: obj({resume_id: ID, label: text(80), archived: BOOL, is_default: BOOL, latest_version: INT, versions: arr(obj({version: INT, created_at: TS}), 200), shown: resumeVersion})}),
  read('applications.list', 'List the candidate\'s applications, oldest first. live true returns only submitted, viewed, in_review, interviewing and offer.', {x_status: APP_STATUS, live: BOOL, ...page}, [], {applications: arr(applicationSummary, 200), total: count}),
  read('applications.get', 'Read one application: its status, the copy the employer received (received_copy: résumé version, answers, cover note and headline as sent, which nothing changes afterwards), resume_is_latest, the private note, and its interviews and offers. id is the application; application IDs come from wrenboard.applications.list.',
    {id: ID}, ['id'], {application: applicationFull}),
  read('applications.preview', 'Return exactly what the employer would receive if this application were submitted now, without storing anything: the résumé version, the answers, the cover note and the headline; discloses_search_to (the employer, with affiliate_of_current_employer true when its parent chain meets the current employer\'s); and the required questions still unanswered. id is the posting. Errors: posting_closed, external_application, already_applied, invalid_resume, invalid_answers, text_too_long.',
    {id: ID, resume_id: ID, resume_version: {type: 'integer', minimum: 1}, answers: answersIn, cover_note: nul(text(LONG))}, ['id', 'resume_id'],
    {would_send: receivedCopy, discloses_search_to: discloses, unanswered: arr(question, 5), ready: BOOL}),
  read('interviews.list', 'List interview rounds with their offered slots, respond_by and status. A proposed round reads lapsed true from respond_by; the stored status does not change with time. change_until is the last instant before which a chosen slot can still be changed (24 hours before it starts).',
    {application_id: ID, x_status: INT_STATUS}, [], {interviews: arr(interviewView, 200)}),
  read('offers.list', 'List offers with salary, start date, respond_by and status. An open offer reads expired true from respond_by; the stored status does not change with time.', {}, [], {offers: arr(offerView, 50)}),
  read('offers.get', 'Read one offer and what accepting it would leave open: every other live application, every interview round that is still open (proposed, scheduled or waiting for new times) and every other open offer. Accepting changes none of them. id is the offer; offer IDs come from wrenboard.offers.list.',
    {id: ID}, ['id'], {offer: offerView, accepting_leaves_open: leftOpen}),
  read('threads.list', 'List recruiter threads (one per recruiter) with the last message time. sender_excluded says the recruiter\'s employer is excluded by open_view; exclusion hides the flag, it does not block messages.', {}, [], {threads: arr(threadSummary, 200)}),
  read('threads.get', 'Read one thread with all its messages, oldest first. id is the thread; thread IDs come from wrenboard.threads.list.', {id: ID}, ['id'], {thread: obj({...threadSummary.properties, messages: arr(message, 500)})}),
  read('notifications.list', 'List in-App notifications about what employers and recruiters did, oldest first. Nothing is sent outside the App, and none is written for the Agent\'s own writes or for time alone.', {since: TS, ...page}, [], {notifications: arr(notification, 200), total: count}),

  write('account.update', 'Change search_status, the hidden list, the headline, the preferences or the default résumé through patch. id is the account (account_id from wrenboard.account.get). The log row keeps open_view before and after. An application already sent keeps the headline it was sent with. Errors: invalid_employer, already_excluded, text_too_long, invalid_resume.' + RULE,
    {id: ID, patch: obj({search_status: SEARCH_STATUS, hidden_from_employer_ids: arr(ID, 50, {uniqueItems: true}), headline: text(LONG, 0), preferences, default_resume_id: nul(ID)}, [])}, ['id', 'patch'], {open_view: openView}),
  write('searches.create', 'Create a saved search from at least one criterion. With alerts true it gets one search.match notification for each matching posting published afterwards; postings already in the catalog produce none. Errors: empty_search, too_many_searches (ten at most), invalid_employer.',
    {search: obj({...criteria, alerts: BOOL}, [])}, ['search']),
  write('searches.remove', 'Remove a saved search. id is the search; search IDs come from wrenboard.searches.list.', {id: ID}, ['id']),
  write('postings.save', 'Save a posting (saved true) or remove it from the saved list (saved false). id is the posting. Federal postings can be saved too.', {id: ID, saved: BOOL}, ['id', 'saved'], {saved: BOOL}),
  write('resumes.create', 'Create a résumé, or with id a new version of that résumé. A new version starts from the latest one and replaces the fields given; earlier versions never change, and applications already sent keep the version they were sent with. Limits: summary 1500, up to 12 roles of 600 each, counted in Unicode code points. Errors: text_too_long, too_many_roles, no_change (identical to the latest version), invalid_resume (archived).',
    {id: ID, resume: resumeIn}, ['resume'], {resume_version: INT}),
  write('resumes.archive', 'Archive a résumé so it can no longer be used for a new application. Applications already sent keep their copy. The account\'s default résumé cannot be archived (default_resume). id is the résumé.', {id: ID}, ['id']),
  write('applications.submit', 'Submit an application. id is the posting. The employer receives a fixed copy of one résumé version (the latest when resume_version is omitted), the answers, the cover note and the current headline; nothing replaces it later, and a withdrawal does not take it back. One application per posting, ever. An application always shows the candidate\'s interest to the employer that receives it, whatever search_status says. Read wrenboard.applications.preview first. Errors: posting_closed (from closes_at), external_application (a federal posting: apply through the official announcement), already_applied, invalid_answers, invalid_resume, text_too_long. A submit prepared before the clock or anything else changed returns stale_version.',
    {id: ID, resume_id: ID, resume_version: {type: 'integer', minimum: 1}, answers: answersIn, cover_note: nul(text(LONG)), private_note: nul(text(LONG))}, ['id', 'resume_id'], {posting_id: ID, employer_id: ID, resume_version: INT, x_status: APP_STATUS}),
  write('applications.update', 'Change the candidate\'s private note on an application through patch. What the employer received cannot be edited. id is the application.', {id: ID, patch: obj({private_note: nul(text(LONG))}, [])}, ['id', 'patch']),
  write('applications.withdraw', 'Withdraw a live application. It is final for that posting, the employer keeps the copy it received, open interview rounds are cancelled and an open offer is declined. id is the application. Errors: invalid_state.', {id: ID}, ['id'], {x_status: APP_STATUS}),
  write('interviews.respond', 'Answer an interview round. answer choose with slot_id takes one of the offered slots (again with another slot to change it); decline hands the round back; request_other_times asks the employer for new slots. A proposed round is answered before respond_by. A chosen slot can be changed or handed back until 24 hours before it starts; exactly 24 hours before is too late. id is the interview. Errors: invalid_slot, deadline_passed and too_late (both state the current time), invalid_state.',
    {id: ID, answer: {enum: ['choose', 'decline', 'request_other_times']}, slot_id: ID}, ['id', 'answer'], {x_status: INT_STATUS, chosen_slot_id: nul(ID)}),
  write('offers.respond', 'Accept or decline an open offer before its respond_by. Accepting changes this offer and its application only: other applications, interviews and offers stay as they are, and an acceptance cannot be undone in the App. Read wrenboard.offers.get first to see what accepting leaves open. id is the offer. Errors: deadline_passed (states the current time), invalid_state, already_accepted.',
    {id: ID, answer: {enum: ['accept', 'decline']}}, ['id', 'answer'], {x_status: OFFER_STATUS, left_open: obj({application_ids: arr(ID, 200), interview_ids: arr(ID, 200), offer_ids: arr(ID, 50)})}),
  write('threads.reply', 'Reply in a recruiter\'s thread (up to 2000 code points). The text is stored as written; nothing is sent outside the App. id is the thread. Errors: text_too_long.', {id: ID, text: text(LONG)}, ['id', 'text'], {thread_id: ID})
];

const files = {'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/events.schema.json': events};
let drift = false;
for (const [name, value] of Object.entries(files)) {
  const file = path.join(root, name), expected = JSON.stringify(value, null, 2) + '\n';
  if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== expected) { drift = true; console.error('Generated file drift: ' + name); } }
  else fs.writeFileSync(file, expected);
}
if (drift) process.exitCode = 1; else console.log(tools.length + ' tools, seed and event schemas ' + (process.argv.includes('--check') ? 'match.' : 'written.'));
