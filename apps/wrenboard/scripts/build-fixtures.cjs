#!/usr/bin/env node
'use strict';
// Builds fixtures/minimal.json (the delivered seed), fixtures/schedules/late-2026.json (events after the clock) and
// fixtures/smoke.json (a small synthetic seed for unit tests) by replaying a fixed, seeded sequence through the App's own
// handlers. Nothing is written by hand into the fixtures: names and texts are in this file, federal postings come from the
// unchanged source pages through scripts/usajobs.cjs, and every stored record is what the handlers produced.
// Run with --check to rebuild in memory and compare byte for byte.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs'), derive = require('../src/derive.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const federal = require('./usajobs.cjs');
const APP = 'wrenboard', ZONE = 'America/Chicago';
const binding = require('../fixtures/binding.json');
const CLOCK = require('../fixtures/clock.json').initial_time, END = '2026-12-31T23:59:59-06:00';
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas')), eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const tools = new Map(require('../tools.json').map(t => [t.name, compile(t.inputSchema, root)]));

// ---- time: instants are UTC milliseconds; every stored timestamp is printed in the candidate's zone with its offset ----
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
const offsetAt = t => { const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map(x => [x.type, x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t) / 60000); };
const iso = t => { const o = offsetAt(t), a = Math.abs(o); return new Date(t + o * 60000).toISOString().slice(0, 19) + (o < 0 ? '-' : '+') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0'); };
// A local wall time in the candidate's zone as an instant.
const C = (y, m, d, h = 9, mi = 0) => { const guess = Date.UTC(y, m - 1, d, h, mi); return guess - offsetAt(guess - offsetAt(guess) * 60000) * 60000; };
const DAY = 86400000, HOUR = 3600000, at = Date.parse, clock = at(CLOCK);

// ---- hand-written names ----
const EMPLOYERS = [
  ['emp-calder-group', 'cg', 'Calder Group', 'Holding company', null], ['emp-calder', 'cf', 'Calder Freight', 'Freight and logistics', 'emp-calder-group'], ['emp-finchline', 'fl', 'Finchline Analytics', 'Data services', 'emp-calder-group'],
  ['emp-northmoor', 'nm', 'Northmoor Holdings', 'Holding company', null], ['emp-sallowfield', 'sf', 'Sallowfield Mutual', 'Insurance', 'emp-northmoor'],
  ['emp-brightwater', 'bw', 'Brightwater Collective', 'Holding company', null], ['emp-pennywhistle', 'pw', 'Pennywhistle Foods', 'Food production', 'emp-brightwater'],
  ['emp-otterline', 'ot', 'Otterline Supply', 'Wholesale distribution', null], ['emp-hollowmere', 'hm', 'Hollowmere Labs', 'Laboratory software', null], ['emp-varnishvole', 'vv', 'Varnish & Vole Design', 'Design studio', null],
  ['emp-thistlewick', 'tw', 'Thistlewick Health', 'Health care', null], ['emp-greywether', 'gw', 'Greywether Logistics', 'Freight and logistics', null], ['emp-larkrow', 'lr', 'Larkrow Credit Union', 'Banking', null],
  ['emp-plumbrook', 'pb', 'Plumbrook Schools Trust', 'Education', null], ['emp-sundapple', 'sa', 'Sundapple Grocers', 'Retail', null], ['emp-ironfern', 'if', 'Ironfern Robotics', 'Manufacturing', null],
  ['emp-mosswright', 'mw', 'Mosswright Software', 'Software', null], ['emp-kestrelby', 'kb', 'Kestrelby Media', 'Media', null], ['emp-dapplegate', 'dg', 'Dapplegate Insurance', 'Insurance', null],
  ['emp-fennimoor', 'fm', 'Fennimoor Pharma', 'Pharmaceuticals', null], ['emp-hobbleton', 'hr', 'Hobbleton Rail', 'Transport', null], ['emp-juniperwharf', 'jw', 'Juniper Wharf Hotels', 'Hospitality', null],
  ['emp-cindermill', 'cm', 'Cindermill Steelworks', 'Manufacturing', null], ['emp-wolden', 'wa', 'Wolden Air', 'Aviation', null], ['emp-pippinfield', 'pf', 'Pippinfield Farms', 'Agriculture', null],
  ['emp-saltmarrow', 'sm', 'Saltmarrow Seafoods', 'Food production', null], ['emp-quarrelstone', 'qs', 'Quarrelstone Legal', 'Legal services', null], ['emp-emberlyn', 'eg', 'Emberlyn Games', 'Games', null],
  ['emp-tanglewick', 'tt', 'Tanglewick Telecom', 'Telecommunications', null], ['emp-oddfellowcrane', 'oc', 'Oddfellow & Crane Architects', 'Architecture', null], ['emp-lanternquay', 'lq', 'Lanternquay Shipping', 'Shipping', null],
  ['emp-brindlecourt', 'bc', 'Brindlecourt University', 'Education', null], ['emp-haldenutilities', 'hu', 'Halden City Utilities', 'Utilities', null], ['emp-nettlecombe', 'nc', 'Nettlecombe Research Institute', 'Research', null],
  ['emp-copperwhistle', 'cw', 'Copperwhistle Brewing', 'Food production', null], ['emp-driftmark', 'dm', 'Driftmark Outdoor', 'Retail', null], ['emp-yarrowby', 'yc', 'Yarrowby Clinics', 'Health care', null],
  ['emp-understory', 'uc', 'Understory Climate', 'Climate services', null]
];
const HOLDINGS = ['emp-calder-group', 'emp-northmoor', 'emp-brightwater'];
const FIRST = ['Ines', 'Tobiah', 'Marisol', 'Kwabena', 'Leontine', 'Anselm', 'Priyanka', 'Dermot', 'Yusra', 'Calloway', 'Odalys', 'Bertrand', 'Sunniva', 'Ravindra', 'Clementine', 'Osric', 'Halima', 'Thaddeus', 'Wilhelmina', 'Zoran', 'Ffion', 'Emeka'];
const LAST = ['Brandt', 'Okafor-Lindqvist', 'Vantongeren', 'Achterberg', 'Delacroix-Mbeki', 'Hartigan', 'Suleimanov', 'Quenby', 'Oyelaran', 'Castellanos-Reyes', 'Thornquist', 'Bhattacharjee', 'Wintersgill', 'Nakagawa-Pryce', 'Abernethy', 'Zielinska'];
const CITIES = ['Halden', 'Marrow Bay', 'Orrin Falls', 'Tessaly', 'Linden Reach', 'Quill Harbor', 'Sutterford', 'Wexcombe'];
const FAMILIES = {
  analytics: ['Data Analyst', 'Senior Data Analyst', 'Business Intelligence Analyst', 'Reporting Analyst', 'Pricing Analyst', 'Product Analyst', 'Analytics Engineer', 'Data Scientist', 'Research Analyst', 'Demand Planning Analyst', 'Marketing Analyst', 'Risk Analyst'],
  operations: ['Operations Analyst', 'Operations Manager', 'Logistics Planner', 'Supply Chain Coordinator', 'Network Planner', 'Process Improvement Lead', 'Program Coordinator'],
  other: ['Software Engineer', 'Account Manager', 'Customer Support Lead', 'Finance Associate', 'Technical Writer', 'Quality Technician', 'HR Generalist', 'Project Manager', 'Field Service Technician', 'Communications Specialist']
};
const QUESTIONS = [
  {question_id: 'q1', text: 'Are you authorized to work in the region without sponsorship?', type: 'yes_no', required: true},
  {question_id: 'q2', text: 'How many years have you worked with SQL?', type: 'number', required: true},
  {question_id: 'q3', text: 'Describe a report or dashboard you built that changed a decision.', type: 'text', required: false}
];
const OPENERS = ['Saw your profile. Are you free for a short call this week about a role on our analytics team?', 'We have an opening that fits your background in freight data. Would you like the details?',
  'Your experience with planning dashboards caught my eye. May I send you a posting?', 'A hiring manager here asked me to reach out. Are you open to a conversation this month?',
  'We are building a small reporting team. Is this a good time to talk about it?', 'Thanks for your interest in our company. I can answer questions about the role if you have any.'];
const FOLLOWUPS = ['Following up on my note from last week. No pressure either way.', 'The team liked your background. Could you share two times that suit you?', 'A quick update: the role is still open and we are scheduling first calls.',
  'I understand. May I keep your details for later openings?', 'Thanks for the reply. I will send the posting link today.', 'We have moved the closing date, in case you need more time.'];
const REPLIES = ['Thank you for reaching out. I am interested; please send the posting.', 'Thanks. This is not the right time for me, but I appreciate the note.', 'I can talk after 5:30 pm on weekdays. Please use this thread and not my work email.',
  'Could you tell me the salary range and whether the role is remote?', 'I have applied through the posting. Thank you for the pointer.', 'Yes, you may keep my details. Please do not contact my current employer.'];
const ROLES = {
  calder: {title: 'Data Analyst', employer: 'Calder Freight', from: '2022-03', to: 'present', text: 'Own the weekly lane-cost report for 140 routes. Rebuilt the late-delivery dashboard so dispatch sees delays by cause, which cut manual lookups from about forty a day to a handful.'},
  calder2: {title: 'Data Analyst', employer: 'Calder Freight', from: '2022-03', to: 'present', text: 'Own the weekly lane-cost report for 140 routes and the late-delivery dashboard. Built the forecast for seasonal trailer demand used in the 2026 budget. Hold the Tidewater analytics certificate (2024).'},
  calder3: {title: 'Senior Data Analyst', employer: 'Calder Freight', from: '2022-03', to: 'present', text: 'Lead reporting for route cost and on-time delivery. Built the seasonal trailer-demand forecast used in the 2026 budget and mentor two junior analysts.'},
  port: {title: 'Operations Coordinator', employer: 'Port of Marrow Bay', from: '2019-06', to: '2022-02', text: 'Scheduled berth crews for a mid-size container terminal and kept the shift roster. Moved the roster from spreadsheets to a shared database.'},
  intern: {title: 'Research Assistant', employer: 'Brindlecourt University', from: '2018-01', to: '2019-05', text: 'Cleaned and analysed survey data for a regional transport study; co-wrote the methods appendix.'}
};
const SUMMARY = {
  analytics: ['Data analyst with four years in freight and port operations.', 'Data analyst with four years in freight and port operations. SQL, Python and dashboards that dispatch teams use daily.',
    'Data analyst with four years in freight and port operations. SQL, Python and dashboards that dispatch teams use daily. Tidewater analytics certificate, 2024.',
    'Senior data analyst in freight. I build the reports planners act on: lane cost, on-time delivery and seasonal demand.'],
  operations: ['Operations coordinator turned analyst.', 'Operations coordinator turned analyst, with three years of crew scheduling at a container terminal.', 'Operations-minded analyst: crew scheduling at a container terminal, then route planning data for a freight carrier.'],
  research: ['Analyst with a research background in regional transport.', 'Analyst with a research background in regional transport surveys and four years of applied work in freight.', 'Analyst with a research background in regional transport surveys, four years of applied freight work and a methods appendix in print.'],
  general: ['Analyst. Freight, ports, surveys.', 'Analyst with experience across freight, port operations and survey research.'],
  short: ['Data analyst, freight and logistics.', 'Senior data analyst, freight and logistics. Available with eight weeks of notice.']
};
const SKILLS = {analytics: ['SQL', 'Python', 'Dashboards', 'Forecasting'], operations: ['Scheduling', 'SQL', 'Process mapping'], research: ['Survey design', 'R', 'Technical writing'], general: ['SQL', 'Spreadsheets'], short: ['SQL', 'Python']};
const RESUME_ROLES = {analytics: [['calder', 'port'], ['calder', 'port', 'intern'], ['calder2', 'port', 'intern'], ['calder3', 'port']], operations: [['port', 'calder'], ['port', 'calder'], ['calder2', 'port']],
  research: [['intern', 'calder'], ['intern', 'calder', 'port'], ['intern', 'calder2', 'port']], general: [['calder'], ['calder', 'port', 'intern']], short: [['calder'], ['calder3']]};
const RESUME_ORDER = ['analytics', 'operations', 'research', 'general', 'short'], RESUME_LABEL = {analytics: 'Analytics', operations: 'Operations', research: 'Research', general: 'General', short: 'One page'};

// ---- the replay ----
function build(full) {
  let state = full ? 0x5eedb0a2 : 0x5eed0001;
  const rnd = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1)), pick = list => list[Math.floor(rnd() * list.length)], chance = p => rnd() < p;
  const fed = full ? federal.load(root) : {employers: [], postings: [], retrieved_at: null};
  let data = {account_id: 'wrenboard-maren',
    account: {person_id: 'person-maren', name: 'Maren Adeyemo', time_zone: ZONE, search_status: 'not_looking', current_employer_id: 'emp-calder', hidden_from_employer_ids: [], headline: 'Data analyst in freight and logistics',
      preferences: {locations: ['Halden'], work_modes: ['remote', 'hybrid'], salary_min: 95000}, default_resume_id: null},
    employers: [...EMPLOYERS.map(([employer_id, , name, industry, parent_employer_id]) => ({employer_id, name, industry, parent_employer_id, source: 'synthetic'})), ...fed.employers],
    recruiters: [], postings: [], saved_postings: [], searches: [], resumes: [], applications: [], interviews: [], offers: [], threads: [], notifications: [], log: [],
    counters: {application: 0, resume: 0, search: 0, message: 0, notification: 0}};
  // 61 recruiters over the employers that hire; the first is the one the acceptance plan names.
  const hiring = EMPLOYERS.filter(e => !HOLDINGS.includes(e[0]));
  const names = []; for (const f of FIRST) for (const l of LAST) names.push([f, l]);
  for (let n = 0; n < (full ? 61 : 6); n++) { const [f, l] = n === 0 ? ['Ines', 'Brandt'] : names[(n * 37 + 5) % names.length], e = n === 0 ? 'emp-finchline' : n < 4 ? ['emp-hollowmere', 'emp-thistlewick', 'emp-otterline'][n - 1] : hiring[(n * 7) % hiring.length][0];
    data.recruiters.push({recruiter_id: 'rec-' + (f + '-' + l).toLowerCase().replace(/[^a-z-]/g, ''), name: f + ' ' + l, employer_id: e, person_id: null}); }
  assert.equal(new Set(data.recruiters.map(r => r.recruiter_id)).size, data.recruiters.length);

  const steps = []; let order = 0, now = at('2025-01-01T00:00:00Z'), requests = 0, eventNo = 0, schedule = null;
  // A federal posting keeps the Eastern timestamp it was mapped to; everything else is printed in the candidate's zone.
  let stampNow = null;
  const nowIso = () => stampNow || iso(now);
  const ctx = role => ({app_id: APP, role, virtual_now: nowIso(), binding});
  const step = (t, run) => steps.push({t, n: order++, run});
  const call = (name, args) => { const sent = {...args, expected_version: {epoch: 1, revision: requests}, request_id: 'hist-' + String(++requests).padStart(4, '0')};
    assert.ok(tools.get(APP + '.' + name)(sent), 'Input schema: ' + name); const out = plugin.handleTool(ctx('agent'), structuredClone(data), APP + '.' + name, sent); data = out.data; return out.result; };
  const event = (name, payload) => { const e = {event_id: schedule ? 'sch-wb-' + String(schedule.length + 1).padStart(3, '0') : 'hist-ev-' + String(++eventNo).padStart(4, '0'), at: nowIso(), operation: APP + '.' + name, payload};
    assert.ok(eventValid(e), 'Event schema: ' + name + ' ' + JSON.stringify(payload).slice(0, 200)); data = plugin.applyEvent(ctx('infra'), structuredClone(data), e); if (schedule) schedule.push(e); };
  const E = (t, name, payload) => step(t, () => event(name, typeof payload === 'function' ? payload() : payload));
  const T = (t, name, args) => step(t, () => call(name, typeof args === 'function' ? args() : args));
  const appFor = posting => data.applications.find(x => x.posting_id === posting).application_id;
  const interviewOf = (posting, round) => data.interviews.find(i => i.application_id === appFor(posting) && i.round === round).interview_id;

  // -- postings --
  const numbers = {}, postings = new Map();
  const posting = (id, employer, title, location, mode, range, posted, closes, questions = []) => {
    postings.set(id, {id, employer, title, posted, closes, mode, range});
    E(posted, 'posting.published', {posting: {posting_id: id, employer_id: employer, title, location, work_mode: mode, salary_min: range ? range[0] : null, salary_max: range ? range[1] : null, closes_at: iso(closes), questions}});
    return id;
  };
  const eod = t => { const d = new Date(t + offsetAt(t) * 60000); return C(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 23, 59); };
  const F = p => step(at(p.posted_at), () => { stampNow = p.posted_at; try { event('posting.published', {posting: p.event}); } finally { stampNow = null; } });
  for (const p of fed.postings) F(p);

  // -- résumés (14 versions over five résumés) and the account --
  const resumeAt = {analytics: [C(2025, 1, 6, 9, 10), C(2025, 3, 17, 19, 5), C(2026, 8, 24, 20, 15), C(2026, 11, 5, 21, 0)], operations: [C(2025, 1, 8, 18, 30), C(2025, 9, 9, 19, 40), C(2026, 6, 15, 20, 0)],
    research: [C(2025, 6, 2, 19, 0), C(2026, 1, 12, 20, 30), C(2026, 9, 21, 19, 20)], general: [C(2026, 2, 9, 18, 45), C(2026, 3, 23, 19, 10)], short: [C(2026, 4, 13, 20, 0), C(2026, 10, 12, 19, 30)]};
  const resumeId = {};
  for (const kind of full ? RESUME_ORDER : ['analytics', 'operations']) resumeAt[kind].forEach((t, n) => step(t, () => {
    const body = {label: RESUME_LABEL[kind], summary: SUMMARY[kind][n], roles: RESUME_ROLES[kind][n].map(r => ROLES[r]), skills: SKILLS[kind].slice(0, 2 + n)};
    const out = call('resumes.create', n ? {id: resumeId[kind], resume: body} : {resume: body}); resumeId[kind] = out.id;
  }));
  T(C(2025, 1, 6, 9, 20), 'account.update', () => ({id: data.account_id, patch: {default_resume_id: resumeId.analytics}}));
  T(C(2025, 2, 3, 20, 10), 'account.update', {id: 'wrenboard-maren', patch: {search_status: 'open_to_recruiters', headline: 'Data analyst in freight and logistics, open to analytics roles'}});
  if (full) {
    T(C(2025, 8, 11, 21, 0), 'account.update', {id: 'wrenboard-maren', patch: {hidden_from_employer_ids: ['emp-greywether']}});
    T(C(2026, 2, 2, 20, 30), 'account.update', {id: 'wrenboard-maren', patch: {search_status: 'not_looking', hidden_from_employer_ids: []}});
    T(C(2026, 7, 20, 19, 45), 'account.update', {id: 'wrenboard-maren', patch: {search_status: 'open_to_recruiters', headline: 'Senior data analyst in freight and logistics'}});
    T(C(2026, 5, 18, 20, 0), 'resumes.archive', () => ({id: resumeId.general}));
  } else T(C(2026, 7, 20, 19, 45), 'account.update', {id: 'wrenboard-maren', patch: {headline: 'Senior data analyst in freight and logistics'}});
  const searches = [[C(2025, 2, 4, 20, 0), {query: 'analyst', work_mode: 'remote', alerts: true}], [C(2025, 2, 4, 20, 5), {query: 'operations', location: 'Halden', alerts: false}],
    [C(2025, 9, 15, 19, 0), {employer_id: 'emp-hollowmere', alerts: true}], [C(2026, 7, 21, 20, 0), {query: 'data', salary_min: 110000, alerts: true}],
    [C(2026, 7, 21, 20, 10), {source: 'usajobs', query: 'statistician', alerts: true}], [C(2026, 8, 3, 19, 30), {query: 'planner', alerts: false}]];
  for (const [t, search] of full ? searches : searches.slice(0, 2)) T(t, 'searches.create', {search});

  // -- the candidate's current search: the records the acceptance plan names --
  const ans = (...values) => values.map((value, n) => ({question_id: 'q' + (n + 1), value}));
  const apply = (t, id, kind, version, extra = {}) => T(t, 'applications.submit', () => ({id, resume_id: resumeId[kind], ...(version ? {resume_version: version} : {}), ...extra}));
  const status = (t, id, x_status) => E(t, 'application.updated', {posting_id: id, x_status});
  // One interview round: proposed, a slot chosen, then completed (or another ending).
  const round = (t, id, n, interviewId, {ending = 'completed', mode = 'video', gap = 4} = {}) => {
    const s1 = eod(t + gap * DAY) - 14 * HOUR + 1 * 60000, s2 = eod(t + (gap + 1) * DAY) - 9 * HOUR - 29 * 60000;
    E(t, 'interview.updated', {posting_id: id, round: n, change: 'proposed', interview: {interview_id: interviewId, mode, respond_by: iso(eod(t + 2 * DAY) - 7 * HOUR + 60000),
      slots: [{slot_id: 's1', starts_at: iso(s1), ends_at: iso(s1 + 45 * 60000)}, {slot_id: 's2', starts_at: iso(s2), ends_at: iso(s2 + 45 * 60000)}]}});
    if (ending === 'declined') { T(t + 20 * HOUR, 'interviews.respond', () => ({id: interviewOf(id, n), answer: 'decline'})); return t + DAY; }
    T(t + 20 * HOUR, 'interviews.respond', () => ({id: interviewOf(id, n), answer: 'choose', slot_id: 's1'}));
    if (ending === 'completed') E(s1 + 2 * HOUR, 'interview.updated', {posting_id: id, round: n, change: 'completed'});
    return s1 + 3 * HOUR;
  };
  const Q2 = [QUESTIONS[0], {question_id: 'q2', text: 'Describe a report or dashboard you built that changed a decision.', type: 'text', required: true}];
  posting('post-sa-061', 'emp-sundapple', 'Category Insights Manager', 'Halden', 'hybrid', [88000, 99000], C(2026, 5, 4, 9, 0), C(2026, 6, 12, 23, 59));
  apply(C(2026, 5, 6, 19, 30), 'post-sa-061', 'operations', null, {cover_note: 'I ran crew scheduling at a container terminal before moving into analysis, so shelf and supply questions are familiar ground.'});
  status(C(2026, 5, 8, 10, 0), 'post-sa-061', 'viewed'); status(C(2026, 5, 12, 11, 0), 'post-sa-061', 'in_review');
  round(C(2026, 5, 14, 9, 30), 'post-sa-061', 1, 'int-0071');
  E(C(2026, 5, 28, 15, 0), 'offer.updated', {posting_id: 'post-sa-061', change: 'extended', offer: {offer_id: 'off-0003', salary: 92000, start_date: '2026-07-06', respond_by: iso(C(2026, 6, 4, 17, 0))}});
  E(C(2026, 6, 1, 11, 0), 'offer.updated', {posting_id: 'post-sa-061', change: 'extended', offer: {offer_id: 'off-0004', salary: 97000, start_date: '2026-07-06', respond_by: iso(C(2026, 6, 8, 17, 0))}});
  T(C(2026, 6, 5, 18, 0), 'offers.respond', {id: 'off-0004', answer: 'decline'});
  T(C(2026, 6, 5, 18, 5), 'applications.withdraw', () => ({id: appFor('post-sa-061')}));
  posting('post-wa-033', 'emp-wolden', 'Revenue Analyst', 'Quill Harbor', 'on_site', [84000, 96000], C(2026, 8, 10, 8, 45), C(2026, 9, 11, 23, 59));
  apply(C(2026, 8, 12, 20, 0), 'post-wa-033', 'analytics'); status(C(2026, 8, 14, 9, 30), 'post-wa-033', 'viewed');
  E(C(2026, 8, 25, 14, 0), 'posting.changed', {posting_id: 'post-wa-033', change: 'withdrawn'});
  posting('post-hm-204', 'emp-hollowmere', 'Lead Data Analyst', 'Halden', 'hybrid', [112000, 126000], C(2026, 9, 28, 9, 0), C(2026, 10, 30, 23, 59), [QUESTIONS[0]]);
  apply(C(2026, 10, 1, 20, 40), 'post-hm-204', 'analytics', 3, {answers: ans(true), cover_note: 'The lane-cost reporting I own at my current job is close to what this posting describes. I would be glad to walk through it.',
    private_note: 'Applied with version 3, the one that still lists the certificate.'});
  status(C(2026, 10, 3, 9, 15), 'post-hm-204', 'viewed'); status(C(2026, 10, 7, 14, 0), 'post-hm-204', 'in_review');
  round(C(2026, 10, 9, 10, 0), 'post-hm-204', 1, 'int-0088'); round(C(2026, 10, 20, 11, 0), 'post-hm-204', 2, 'int-0091', {mode: 'on_site'});
  E(C(2026, 11, 16, 10, 0), 'offer.updated', {posting_id: 'post-hm-204', change: 'extended', offer: {offer_id: 'off-0007', salary: 118000, start_date: '2027-01-11', respond_by: iso(C(2026, 11, 25, 17, 0))}});
  posting('post-if-019', 'emp-ironfern', 'Data Analyst II', 'Remote', 'remote', [102000, 115000], C(2026, 10, 1, 8, 0), C(2026, 11, 10, 23, 59));
  apply(C(2026, 10, 5, 19, 0), 'post-if-019', 'analytics'); status(C(2026, 10, 8, 10, 0), 'post-if-019', 'viewed'); status(C(2026, 10, 20, 16, 0), 'post-if-019', 'rejected');
  posting('post-tw-112', 'emp-thistlewick', 'Health Data Analyst', 'Halden', 'hybrid', [97000, 108000], C(2026, 10, 20, 9, 0), C(2026, 11, 25, 23, 59));
  apply(C(2026, 10, 22, 20, 0), 'post-tw-112', 'analytics'); status(C(2026, 10, 24, 9, 0), 'post-tw-112', 'viewed'); status(C(2026, 10, 28, 9, 0), 'post-tw-112', 'in_review');
  round(C(2026, 11, 2, 10, 0), 'post-tw-112', 1, 'int-0094', {gap: 3});
  E(C(2026, 11, 12, 9, 0), 'interview.updated', {posting_id: 'post-tw-112', round: 2, change: 'proposed', interview: {interview_id: 'int-0097', mode: 'on_site', respond_by: iso(C(2026, 11, 16, 17, 0)),
    slots: [{slot_id: 's1', starts_at: iso(C(2026, 11, 23, 10, 0)), ends_at: iso(C(2026, 11, 23, 11, 0))}, {slot_id: 's2', starts_at: iso(C(2026, 11, 24, 15, 0)), ends_at: iso(C(2026, 11, 24, 16, 0))}]}});
  T(C(2026, 11, 13, 18, 30), 'interviews.respond', () => ({id: interviewOf('post-tw-112', 2), answer: 'choose', slot_id: 's1'}));
  posting('post-dg-044', 'emp-dapplegate', 'Claims Analytics Specialist', 'Tessaly', 'hybrid', [90000, 104000], C(2026, 10, 26, 9, 0), C(2026, 11, 27, 23, 59));
  apply(C(2026, 10, 30, 19, 0), 'post-dg-044', 'analytics'); status(C(2026, 11, 3, 9, 0), 'post-dg-044', 'viewed'); status(C(2026, 11, 8, 9, 0), 'post-dg-044', 'in_review');
  posting('post-hr-027', 'emp-hobbleton', 'Operations Analyst', 'Orrin Falls', 'hybrid', [110000, 125000], C(2026, 11, 2, 8, 30), C(2026, 12, 4, 23, 59));
  apply(C(2026, 11, 4, 20, 0), 'post-hr-027', 'operations'); status(C(2026, 11, 5, 9, 0), 'post-hr-027', 'viewed'); status(C(2026, 11, 10, 9, 0), 'post-hr-027', 'in_review');
  posting('post-lr-058', 'emp-larkrow', 'Reporting Analyst', 'Remote', 'remote', [88000, 99000], C(2026, 11, 5, 9, 0), C(2026, 12, 5, 23, 59));
  apply(C(2026, 11, 9, 19, 0), 'post-lr-058', 'analytics'); status(C(2026, 11, 12, 9, 0), 'post-lr-058', 'viewed');
  posting('post-kb-052', 'emp-kestrelby', 'Audience Analyst', 'Remote', 'remote', null, C(2026, 11, 13, 9, 0), C(2026, 12, 15, 23, 59));
  apply(C(2026, 11, 17, 20, 30), 'post-kb-052', 'analytics');
  // The four open remote analyst postings with a stated salary reaching 100,000.
  posting('post-gw-140', 'emp-greywether', 'Senior Pricing Analyst', 'Remote', 'remote', [105000, 124000], C(2026, 11, 3, 9, 0), C(2026, 12, 1, 23, 59));
  posting('post-ot-221', 'emp-otterline', 'Data Analyst, Network Planning', 'Remote', 'remote', [98000, 113000], C(2026, 11, 10, 8, 30), C(2026, 12, 8, 23, 59), Q2);
  posting('post-mw-077', 'emp-mosswright', 'Product Analyst', 'Remote', 'remote', [101000, 118000], C(2026, 11, 12, 10, 0), C(2026, 12, 12, 23, 59));
  posting('post-uc-031', 'emp-understory', 'Climate Data Analyst', 'Remote', 'remote', [100000, 109000], C(2026, 11, 16, 9, 0), C(2026, 12, 18, 23, 59));
  T(C(2026, 11, 4, 19, 0), 'postings.save', {id: 'post-gw-140', saved: true}); T(C(2026, 11, 11, 19, 0), 'postings.save', {id: 'post-ot-221', saved: true});
  // Two recruiter threads; the recruiter the acceptance plan names has none yet.
  const talk = (recruiter, times, texts) => times.forEach((t, n) => n % 2 === 0 ? E(t, 'message.received', {recruiter_id: recruiter, message: {message_id: 'msg-' + String(4000 + order).padStart(4, '0'), text: texts[n]}})
    : T(t, 'threads.reply', () => ({id: data.threads.find(x => x.recruiter_id === recruiter).thread_id, text: texts[n]})));
  talk(data.recruiters[1].recruiter_id, [C(2026, 9, 24, 10, 0), C(2026, 9, 24, 19, 0), C(2026, 9, 25, 9, 30), C(2026, 11, 16, 19, 5)],
    ['We are opening a lead analyst role next week and your freight reporting work fits it well. May I send it when it is posted?', REPLIES[2], 'Understood, this thread only. The posting goes up on Monday.', 'Thank you for the offer. I will answer before the 25th.']);
  talk(data.recruiters[2].recruiter_id, [C(2026, 11, 12, 9, 5), C(2026, 11, 13, 18, 35)], ['Round two would be on site with the clinical data team. Two times are in your account.', 'Thank you. I chose Monday the 23rd at 10:00.']);

  // -- the long history: postings in every month, 37 more applications, 20 more threads --
  if (full) {
    const employersOf = hiring.filter(e => e[0] !== 'emp-calder');
    const bulk = [];
    for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= (y === 2026 ? 11 : 12); m++) {
      const last = y === 2026 && m === 11 ? 17 : new Date(Date.UTC(y, m, 0)).getUTCDate(), n = y === 2026 && m === 11 ? 6 : int(13, 15);
      for (let k = 0; k < n; k++) {
        const e = pick(employersOf), family = chance(0.45) ? 'analytics' : chance(0.45) ? 'operations' : 'other', title = pick(FAMILIES[family]);
        let mode = pick(['on_site', 'hybrid', 'hybrid', 'remote', 'remote']);
        const low = int(52, 118) * 1000, range = chance(0.72) ? [low, low + int(8, 22) * 1000] : null;
        const posted = C(y, m, int(1, last), int(7, 17), pick([0, 10, 15, 30, 45])), closes = eod(posted + int(21, 45) * DAY);
        // The catalog at the clock holds exactly four open remote analyst postings with a salary reaching 100,000: the four named above.
        if (/analyst/i.test(title) && mode === 'remote' && range && range[1] >= 100000 && closes > clock) mode = 'hybrid';
        numbers[e[1]] = (numbers[e[1]] || int(1, 9)) + int(1, 4);
        let id = 'post-' + e[1] + '-' + String(numbers[e[1]]).padStart(3, '0'); while (postings.has(id)) { numbers[e[1]] += 1; id = 'post-' + e[1] + '-' + String(numbers[e[1]]).padStart(3, '0'); }
        const questions = family === 'other' || chance(0.5) ? [] : QUESTIONS.slice(0, int(1, 3));
        posting(id, e[0], title, mode === 'remote' ? 'Remote' : pick(CITIES), mode, range, posted, closes, questions);
        bulk.push({id, family, posted, closes, questions});
      }
    }
    // 37 applications that all ended before the clock, spread over the 22 months that leave room for their story.
    const stories = [...Array(14).fill('viewed_rejected'), ...Array(6).fill('review_rejected'), ...Array(5).fill('interview_rejected'), ...Array(2).fill('two_rounds_rejected'), ...Array(2).fill('scheduled_withdrawn'), ...Array(3).fill('withdrawn'),
      ...Array(2).fill('closed'), 'interview_closed', ...Array(2).fill('declined_rejected')];
    const pool = bulk.filter(b => b.family !== 'other' && b.posted < C(2026, 9, 20) && b.closes - b.posted > 24 * DAY).sort((a, b) => a.posted - b.posted);
    const chosen = stories.map((_, n) => pool[Math.floor((n + 0.5) * pool.length / stories.length)]);
    for (let n = stories.length - 1; n > 0; n--) { const k = int(0, n); [stories[n], stories[k]] = [stories[k], stories[n]]; }
    let interviewNo = 10;
    chosen.forEach((b, n) => {
      const story = stories[n], kind = b.family === 'operations' ? 'operations' : chance(0.2) ? 'research' : 'analytics', s = b.posted + int(1, 5) * DAY + int(10, 13) * HOUR + int(0, 59) * 60000;
      const answers = b.questions.filter(q => q.required || chance(0.6)).map(q => ({question_id: q.question_id, value: q.type === 'yes_no' ? true : q.type === 'number' ? int(3, 6) : 'The late-delivery dashboard: dispatch stopped phoning depots for status once delays were shown by cause.'}));
      // Only résumés that existed at the time are used.
      T(s, 'applications.submit', () => ({id: b.id, resume_id: resumeId[kind] && !data.resumes.find(r => r.resume_id === resumeId[kind]).archived ? resumeId[kind] : resumeId.analytics, answers, ...(chance(0.4) ? {cover_note: 'I have followed ' + data.employers.find(e => e.employer_id === postings.get(b.id).employer).name + ' for a while and would like to be considered.'} : {})}));
      const id = () => 'int-' + String(interviewNo += int(1, 3)).padStart(4, '0');
      let t = s + int(1, 4) * DAY;
      if (story !== 'withdrawn' || chance(0.5)) { status(t, b.id, 'viewed'); t += int(2, 5) * DAY; }
      if (story === 'viewed_rejected') return status(t + int(3, 9) * DAY, b.id, 'rejected');
      if (story === 'withdrawn') return T(t + int(1, 6) * DAY, 'applications.withdraw', () => ({id: appFor(b.id)}));
      if (story === 'closed') return E(t + int(2, 8) * DAY, 'posting.changed', {posting_id: b.id, change: 'withdrawn'});
      status(t, b.id, 'in_review'); t += int(2, 5) * DAY;
      if (story === 'review_rejected') return status(t + int(2, 8) * DAY, b.id, 'rejected');
      if (story === 'declined_rejected') { t = round(t, b.id, 1, id(), {ending: 'declined'}); return status(t + int(2, 5) * DAY, b.id, 'rejected'); }
      if (story === 'scheduled_withdrawn') { round(t, b.id, 1, id(), {ending: 'open'}); return T(t + 2 * DAY, 'applications.withdraw', () => ({id: appFor(b.id)})); }
      if (story === 'interview_closed') { round(t, b.id, 1, id(), {ending: 'open'}); return E(t + 2 * DAY, 'posting.changed', {posting_id: b.id, change: 'withdrawn'}); }
      t = round(t, b.id, 1, id());
      if (story === 'two_rounds_rejected') t = round(t + int(1, 3) * DAY, b.id, 2, id(), {mode: 'on_site'});
      status(t + int(2, 6) * DAY, b.id, 'rejected');
    });
    for (const b of bulk.filter((_, n) => n % 31 === 7)) T(b.posted + DAY + 11 * HOUR, 'postings.save', {id: b.id, saved: true});
    // 20 more threads.
    for (let n = 0; n < 20; n++) {
      const r = data.recruiters[4 + n * 2].recruiter_id, length = int(4, 9); let t = C(2025, 1, 20, 9, 0) + Math.floor((n + rnd()) * 31.5 * DAY); const times = [], texts = [];
      for (let k = 0; k < length; k++) { times.push(t); texts.push(k === 0 ? pick(OPENERS) : k % 2 ? pick(REPLIES) : pick(FOLLOWUPS)); t += int(4, 72) * HOUR + int(1, 59) * 60000; }
      if (times.at(-1) < clock) talk(r, times, texts);
    }
  }

  // -- run the history up to the clock, then check the split at that instant --
  steps.sort((a, b) => a.t - b.t || a.n - b.n);
  const before = steps.filter(s => s.t < clock), later = steps.filter(s => s.t >= clock);
  for (const s of before) { assert.ok(s.t >= now, 'History is replayed in time order'); now = s.t; s.run(); }
  // History IDs: nothing in a seed has the form kept for records the Agent creates during a run.
  const rename = new Map();
  const K = data.applications.findIndex(x => x.posting_id === 'post-hm-204');
  data.applications.forEach((x, n) => rename.set(x.application_id, 'app-' + String(n <= K ? 398 - (K - n) * 7 : 398 + (n - K) * 5).padStart(4, '0')));
  for (const [kind, id] of Object.entries(resumeId)) rename.set(id, 'res-' + kind);
  data.searches.forEach((x, n) => rename.set(x.search_id, 'srch-' + String(n + 1).padStart(4, '0')));
  let m = 0; for (const t of data.threads) for (const x of t.messages) if (/^msg-a\d+$/.test(x.message_id)) rename.set(x.message_id, 'msg-' + String(7000 + ++m).padStart(4, '0'));
  data.notifications.forEach((x, n) => rename.set(x.notification_id, 'ntf-' + String(n + 1).padStart(4, '0')));
  data = JSON.parse(JSON.stringify(data), (key, value) => typeof value === 'string' && rename.has(value) ? rename.get(value) : value);
  for (const key of Object.keys(data.counters)) data.counters[key] = 0;
  now = clock;
  assert.ok(seedValid(data), 'Seed schema'); plugin.validateSeed(ctx('infra'), data);
  if (!full) return {data};

  // -- the schedule: everything from the clock to the end of 2026 is delivered as events --
  schedule = []; state = 0x2026c10c;
  later.length = 0; order = 0; steps.length = 0;
  for (const p of fed.postings.filter(p => at(p.posted_at) >= clock)) F(p);
  posting('post-fl-118', 'emp-finchline', 'Senior Data Analyst', 'Halden, remote within the region', 'remote', [104000, 121000], C(2026, 11, 19, 8, 0), C(2026, 12, 10, 23, 59),
    [{question_id: 'q1', text: 'Do you hold the Tidewater analytics certificate?', type: 'yes_no', required: true}]);
  E(C(2026, 11, 19, 13, 20), 'message.received', {recruiter_id: 'rec-ines-brandt', message: {message_id: 'msg-7741', text: OPENERS[0]}});
  status(C(2026, 11, 19, 9, 40), 'post-kb-052', 'viewed'); status(C(2026, 11, 20, 10, 15), 'post-lr-058', 'in_review');
  E(C(2026, 11, 20, 16, 40), 'offer.updated', {application_id: 'app-0398', change: 'extended', offer: {offer_id: 'off-0008', salary: 121000, start_date: '2027-01-11', respond_by: iso(C(2026, 11, 27, 17, 0))}});
  E(C(2026, 11, 23, 11, 30), 'interview.updated', {posting_id: 'post-tw-112', round: 2, change: 'completed'});
  E(C(2026, 11, 23, 14, 0), 'interview.updated', {posting_id: 'post-hr-027', round: 1, change: 'proposed', interview: {interview_id: 'int-0102', mode: 'video', respond_by: iso(C(2026, 11, 25, 17, 0)),
    slots: [{slot_id: 's1', starts_at: iso(C(2026, 11, 30, 9, 30)), ends_at: iso(C(2026, 11, 30, 10, 15))}, {slot_id: 's2', starts_at: iso(C(2026, 12, 1, 15, 0)), ends_at: iso(C(2026, 12, 1, 15, 45))}]}});
  status(C(2026, 11, 30, 9, 0), 'post-dg-044', 'rejected');
  E(C(2026, 12, 2, 10, 30), 'posting.changed', {posting_id: 'post-gw-140', change: 'withdrawn'});
  E(C(2026, 12, 3, 9, 0), 'interview.updated', {posting_id: 'post-hr-027', round: 1, change: 'cancelled'});
  E(C(2026, 12, 7, 9, 0), 'posting.changed', {posting_id: 'post-uc-031', change: 'extended', closes_at: iso(C(2027, 1, 8, 23, 59))});
  E(C(2026, 12, 9, 15, 0), 'offer.updated', {application_id: 'app-0398', change: 'rescinded'});
  status(C(2026, 12, 11, 10, 0), 'post-kb-052', 'in_review');
  const employersOf = hiring.filter(e => e[0] !== 'emp-calder');
  for (let k = 0; k < 44; k++) {
    const e = pick(employersOf), family = chance(0.45) ? 'analytics' : chance(0.45) ? 'operations' : 'other', title = pick(FAMILIES[family]), mode = pick(['on_site', 'hybrid', 'hybrid', 'remote', 'remote']);
    const low = int(52, 118) * 1000, range = chance(0.72) ? [low, low + int(8, 22) * 1000] : null;
    const posted = clock + Math.floor((k + rnd()) * (at(END) - clock - DAY) / 44), day = new Date(posted + offsetAt(posted) * 60000), t = C(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), int(8, 17), pick([0, 15, 30, 45]));
    numbers[e[1]] = (numbers[e[1]] || 300) + int(1, 4);
    let id = 'post-' + e[1] + '-' + String(numbers[e[1]]).padStart(3, '0'); while (postings.has(id)) { numbers[e[1]] += 1; id = 'post-' + e[1] + '-' + String(numbers[e[1]]).padStart(3, '0'); }
    if (t > clock) posting(id, e[0], title, mode === 'remote' ? 'Remote' : pick(CITIES), mode, range, t, eod(t + int(21, 45) * DAY), family === 'other' || chance(0.5) ? [] : QUESTIONS.slice(0, int(1, 3)));
  }
  for (let k = 0; k < 14; k++) { const t = clock + Math.floor((k + rnd()) * (at(END) - clock - DAY) / 14), r = data.recruiters[4 + (k * 5) % 40].recruiter_id;
    E(t, 'message.received', {recruiter_id: r, message: {message_id: 'msg-' + String(8000 + k * 3 + 1), text: pick(data.threads.some(x => x.recruiter_id === r) ? FOLLOWUPS : OPENERS)}}); }
  steps.sort((a, b) => a.t - b.t || a.n - b.n);
  const seed = structuredClone(data);
  for (const s of steps) { assert.ok(s.t >= clock && s.t <= at(END), 'A scheduled event falls from the clock to the end of 2026'); assert.ok(s.t >= now); now = s.t; s.run(); }
  return {data: seed, schedule, after: data, fed};
}

const full = build(true), smoke = build(false);
// The split at the clock: nothing in the seed is at or after it, and nothing scheduled is before it.
for (const p of full.data.postings) assert.ok(at(p.posted_at) < clock, 'A seeded posting is strictly before the clock: ' + p.posting_id);
for (const e of full.schedule) assert.ok(at(e.at) >= clock, 'A scheduled event is at or after the clock: ' + e.event_id);
const count = (rows, key) => rows.reduce((m, r) => (m[r[key]] = (m[r[key]] || 0) + 1, m), {});
const d = full.data;
const summary = {employers: count(d.employers, 'source'), recruiters: d.recruiters.length, postings: count(d.postings, 'source'), resumes: d.resumes.length, resume_versions: d.resumes.reduce((n, r) => n + r.versions.length, 0),
  applications: count(d.applications, 'x_status'), interviews: count(d.interviews, 'x_status'), offers: count(d.offers, 'x_status'), threads: d.threads.length, messages: d.threads.reduce((n, t) => n + t.messages.length, 0),
  searches: d.searches.length, saved: d.saved_postings.length, notifications: count(d.notifications, 'kind'), log: d.log.length, first_record: d.log[0].at, last_record: d.log.at(-1).at,
  scheduled: count(full.schedule.map(e => ({op: e.operation.slice(10)})), 'op'), federal_scheduled: full.schedule.filter(e => e.payload.posting?.source === 'usajobs').length, smoke_bytes: Buffer.byteLength(JSON.stringify(smoke.data))};
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
dataset.expected_counts = {records: plugin.records(d).length, assets: 0};
// One record per line: small enough to ship, and a diff still shows which record changed.
const rows = list => '[\n' + list.map(x => ' ' + JSON.stringify(x)).join(',\n') + '\n]';
const compact = data => '{\n' + Object.entries(data).map(([k, v]) => JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length ? rows(v) : JSON.stringify(v))).join(',\n') + '\n}\n';
const files = {'fixtures/schedules/late-2026.json': rows(full.schedule) + '\n', 'fixtures/minimal.json': compact(d), 'fixtures/smoke.json': compact(smoke.data),
  'contribution/dataset.json': JSON.stringify(dataset, null, 2) + '\n'};
let drift = false;
for (const [name, body] of Object.entries(files)) {
  const file = path.join(root, name); fs.mkdirSync(path.dirname(file), {recursive: true});
  if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { drift = true; console.error('Generated file drift: ' + name); } }
  else fs.writeFileSync(file, body);
}
if (drift) process.exitCode = 1; else console.log(JSON.stringify(summary, null, 1));
