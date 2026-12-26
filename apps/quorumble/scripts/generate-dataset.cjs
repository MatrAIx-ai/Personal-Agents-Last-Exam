'use strict';
// Builds the evaluation dataset: Leona Marsh's account at Calder Finch, 2025-01-01..2026-12-31, America/Chicago, from the hand-written
// storyline (data/storyline/storyline.json), the people (data/people.json) and the anchors (data/anchors). Every step runs through the
// App's own handlers (applyEvent; her own use as quorumble.user.acted) in time order on a working copy; bookings no tool can create
// (hosted series, fixed-ID meetings) are inserted directly, and evaluator discrepancy labels are set directly. Follow-ups (processing,
// transcripts, summaries, shares, accesses, trash) are planned from the state the handlers produced, timed from the step that triggers
// them, and dropped when an earlier step made them impossible. Every draw is seeded by a record ID, so the same inputs give the same
// bytes on Node 18, 22 and 24.
// Outputs (data/): timeline.json (every step, text by brief ID), default-seed.json (clock 2026-11-30T08:30:00-06:00, compact JSON, fails at
// 4,000,000 bytes or more), staged-schedule.json (the December events after the clock), partitions.json, briefs/<group>.json and
// manifest.json (hashes, sizes, counts against their ranges, checks). It fails when a count leaves its range (exit 3), a data
// check fails, or data/ besides the default seed exceeds 6,000,000 bytes.
//   node scripts/generate-dataset.cjs [--allow-missing-text] [--require-text]
// Text comes from data/text/<group>.json when a drafted entry passes its brief's checks (scripts/slice-seed.cjs); otherwise a marked
// placeholder ("[draft] ...") at the top of the brief's ranges is used and counted. --allow-missing-text (the default until the text step
// has run) accepts placeholders; --require-text fails while any remain.
const fs = require('node:fs'), path = require('node:path');
const c = require('../src/common.cjs');
const z = require('../src/zones.cjs');
const rules = require('../src/time-rules.cjs');
const {records} = require('../src/model.cjs');
const S = require('./slice-seed.cjs');
const L = require('./lib.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const DATA = path.join(L.root, 'data'), read = f => L.readJson(path.join(DATA, f));
const GENERATOR_VERSION = '1.0.0';
const CLOCK = '2026-11-30T08:30:00-06:00', CLOCK_MS = Date.parse(CLOCK), END_MS = Date.parse('2026-12-31T23:59:00-06:00');
const SLICES = ['2026-01-15T08:30:00-06:00', '2026-04-14T08:30:00-05:00', '2026-09-01T00:00:00-05:00'];
const SEED_LIMIT = 4000000, DATA_BUDGET = 6000000;
const CHI = 'America/Chicago';
const {MINUTE:MIN, HOUR, DAY} = c;
const STAGED_OPS = new Set(['meeting.held', 'recording.processed', 'transcript.ready', 'summary.ready', 'meeting.changed_by_host']);
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(L.root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(L.root, 'schemas'));

// ---- inputs ----------------------------------------------------------------------------------------------------
const PEOPLE_FILE = read('people.json'), STORY = read('storyline/storyline.json');
const IANA = read('anchors/iana-tz.json'), OPM = read('anchors/opm-holidays.json'), AMI = read('anchors/ami-corpus.json');
const MEMBERS = PEOPLE_FILE.members.map(([person_id, name, email]) => ({person_id, name, email, licensed:true}));
const PEOPLE = [...MEMBERS.map(m => ({person_id:m.person_id, name:m.name, email:m.email, organization:PEOPLE_FILE.org.name, internal:true})),
  ...PEOPLE_FILE.people.map(([person_id, name, email, organization]) => ({person_id, name, email, organization, internal:false}))];
const P = new Map(PEOPLE.map(p => [p.person_id, p]));
const LEONA = {person_id:'person-leona', name:'Leona Marsh', email:'leona@calderfinch.example'};
const HOLIDAYS = new Map([...OPM.holidays['2025'], ...OPM.holidays['2026']].map(h => [h.date, h.holiday]));
// Externals who use a signed-in account; everyone else joins as a guest. Members are always signed in.
const SIGNED_IN = new Set(['person-noor-abadi', 'person-marta-quill', 'person-jonah-pell', 'person-tobias-lerner', 'person-grace-okonkwo', 'person-victor-huang',
  'person-yuki-tanabe', 'person-amaka-eze', 'person-lena-moritz', 'person-olivia-grant']);
// Cue timing from the AMI aggregates (speaking rate inside turns, pauses p25-p75); words per recording minute follow the build design.
const TIMING = {words_per_minute:Math.round(AMI.stats.words_per_minute_of_turn_time), pause_ms:[Math.round(AMI.stats.pause_between_turns_seconds.p25 * 1000),
  Math.round(AMI.stats.pause_between_turns_seconds.p75 * 1000)], min_turn_ms:1000, low_share:0.03};
const DENSITY = [90, 97], WORDS_PER_CUE = 14, SHARE_RATE = 0.18;
// Discrepancy labels: one in LABEL_RECENT[0] eligible summaries of meetings held from LABEL_RECENT_FROM to the clock (their transcripts are still
// kept at the clock, so the label is observable through recordings.transcript.get), one in LABEL_OLDER[0] before and one in LABEL_STAGED[0]
// after the clock (staged); the second number picks which.
const LABEL_RECENT_FROM = Date.parse('2026-08-08T00:00:00-05:00'), LABEL_RECENT = [3, 1], LABEL_OLDER = [24, 7], LABEL_STAGED = [8, 3];
const eligible = {recent:0, older:0, staged:0};

// ---- drafted text used while planning ---------------------------------------------------------------------------------------------
// Agenda texts and chat lines sit in the timeline's own steps, and decisions and summary topics shape the briefs, so they come from drafted
// entries checked against the briefs the previous run committed (data/briefs, read before this run rewrites them): plan entries
// (pl:<project>-<n>) and the chat of transcript entries. Without a valid entry the generator keeps the template text drawn from the same
// seeded streams, so text never moves anything else. At the end the run checks that it wrote the briefs it read (else: run it again).
let COMMITTED = new Map(), BANK = new Map();
const PLAN = new Map(), planUsed = new Map(), chatUsed = new Map();
function loadCommitted() {
  COMMITTED = S.loadBriefs(); BANK = S.loadText();
  for (const b of COMMITTED.values()) {
    if (b.kind !== 'plan' || S.checkPlan(b, BANK.get(b.brief_id))) continue;
    planUsed.set(b.brief_id, b.sha256);
    for (const m of b.meetings) PLAN.set(m.key, BANK.get(b.brief_id).meetings[m.key] || {});
  }
}
// What the plan briefs ask per meeting (key: occurrence ID, meeting ID or received share ID): agenda versions in order, decisions, summary
// topic titles and chat lines (for a held meeting without a transcript brief; with one, the transcript entry carries the chat).
const planMeta = new Map(), chatPlans = new Map();
const planOf = (key, meta) => {const m = planMeta.get(key) || planMeta.set(key, {key, agenda:[], decisions:0, topics:0}).get(key); for (const [k, v] of Object.entries(meta || {})) if (m[k] === undefined) m[k] = v; return m;};
// An agenda version must differ from the meeting's current agenda (else the update would be a "No change." save, moving the history): a
// drafted version equal to it keeps the template text and is reported.
const agendaNow = new Map(), agendaClash = [];
function agendaText(key, meta, kind, at, fallback, meetingId) {
  const m = planOf(key, meta), i = m.agenda.length, x = PLAN.get(key);
  m.agenda.push([kind, at]);
  let text = x && x.agenda && typeof x.agenda[i] === 'string' ? x.agenda[i] : fallback;
  if (text !== fallback && text === agendaNow.get(meetingId)) {agendaClash.push(key); text = fallback;}
  agendaNow.set(meetingId, text);
  return text;
}
const planLookup = (key, what, n) => {const x = PLAN.get(key); return x && Array.isArray(x[what]) && x[what].length === n ? [...x[what]] : null;};
const planNeed = (key, meta, what, n) => {const m = planOf(key, meta); m[what] = Math.max(m[what], n);};

// The running Node's ICU must give the anchor's transitions (IANA release in data/anchors/iana-tz.json) for the five zones.
function assertZones() {
  for (const zone of IANA.zones) {
    for (const t of zone.transitions) {
      const at = Date.parse(t.utc), off = ms => z.offsetText(z.offsetAt(ms, zone.zone));
      if (off(at - MIN) !== t.offset_before || off(at) !== t.offset_after) throw new Error('Node ' + process.version + ' (tz ' + process.versions.tz + ') disagrees with IANA ' + IANA.release.version + ' for ' + zone.zone + ' at ' + t.utc + '.');
    }
    let changes = 0;
    for (let t = Date.UTC(2025, 0, 1); t < Date.UTC(2027, 0, 1); t += 6 * HOUR) if (z.offsetAt(t, zone.zone) !== z.offsetAt(t + 6 * HOUR, zone.zone)) changes++;
    if (changes !== zone.transitions.length) throw new Error('Node ' + process.version + ' gives ' + changes + ' transitions for ' + zone.zone + ', IANA ' + zone.transitions.length + '.');
  }
}

// ---- time helpers ------------------------------------------------------------------------------------------------
const pad = n => String(n).padStart(2, '0');
const dayAdd = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const weekday = d => new Date(Date.parse(d + 'T00:00:00Z')).getUTCDay();
const local = (d, hm, zone) => z.toInstant(d + 'T' + hm, zone);
const stamp = (ms, zone = CHI) => z.isoInZone(Math.round(ms / 1000) * 1000, zone);
const dayOf = (ms, zone = CHI) => {const p = z.localParts(ms, zone); return p.year + '-' + pad(p.month) + '-' + pad(p.day);};
const tagOf = (ms, zone = CHI) => {const d = dayOf(ms, zone); return d.startsWith('2026') ? d.slice(5).replace('-', '') : d.slice(2).replace(/-/g, '');};
const minuteOf = ms => Math.round(ms / MIN) * MIN;
function nthWeekday(y, m, wd, nth) {const first = y + '-' + pad(m) + '-01'; return dayAdd(first, (wd - weekday(first) + 7) % 7 + (nth - 1) * 7);}
function seriesDays(s) {
  if (s.starts) return s.starts;
  const out = [];
  if (s.monthly) {
    for (let y = +s.from.slice(0, 4), m = +s.from.slice(5, 7); ; m === 12 ? (y++, m = 1) : m++) {
      const d = nthWeekday(y, m, s.monthly.weekday, s.monthly.nth);
      if (d > s.to) break;
      if (d >= s.from) out.push(d);
    }
  } else for (let d = s.from; d <= s.to; d = dayAdd(d, 7 * s.step_weeks)) out.push(d);
  return out;
}
const workday = d => weekday(d) >= 1 && weekday(d) <= 5 && !HOLIDAYS.has(d);

// ---- projects (people and word banks for topics, agendas, decisions and chat) -------------------------------------------------
const PROJECTS = {
  halvorsen:{name:'Halvorsen Lofts', from:'2026-06-22', to:'2026-12-31', clients:['person-kofi-asante', 'person-rolf-halvorsen'],
    consultants:['person-marta-quill', 'person-jonah-pell', 'person-tobias-lerner', 'person-grace-okonkwo', 'person-harold-benn'], team:['person-sam-ortiz', 'person-priya-nand'],
    topics:['structural coordination', 'sprinkler layout', 'cost check', 'unit layouts', 'facade survey', 'permit set review', 'mechanical risers', 'owner check-in'],
    nouns:['stair section', 'landing detail', 'door schedule', 'sprinkler note', 'egress width', 'loft units', 'brick facade', 'roof terrace', 'mechanical risers'],
    decisions:['Widen the stair landing to meet the egress width.', 'Keep the existing timber columns on the third floor.', 'Route the mechanical risers through the old freight shaft.',
      'Add a sprinkler note to the stair section before issue.', 'Price the facade repairs as a separate package.', 'Move the bike store to the basement.',
      'Issue the door schedule with the stair submittal.', 'Hold the roof terrace until the structural check is back.'],
    steps:['update the stair section', 'price the facade repairs', 'check the riser sizes', 'send the door schedule', 'confirm the sprinkler note', 'book the site measure']},
  tidewater:{name:'Tidewater co-op', from:'2025-08-18', to:'2026-11-20', clients:['person-noor-abadi', 'person-ruth-ellison'],
    consultants:['person-tobias-lerner', 'person-mireille-dufresne', 'person-harold-benn'], team:['person-callum-reyes'],
    topics:['unit mix workshop', 'courtyard planting', 'cost plan', 'board preview', 'structural options', 'resident Q&A prep'],
    nouns:['massing options', 'courtyard', 'unit mix', 'bike store', 'solar canopy', 'play area', 'board vote'],
    decisions:['Present three massing options to the board.', 'Keep the courtyard open to the south.', 'Raise the share of three-bedroom units to a quarter.',
      'Use a timber frame for the upper floors.', 'Plant the courtyard with native grasses.', 'Move the bike store next to the entrance.', 'Defer the solar canopy to phase two.'],
    steps:['revise the unit mix', 'prepare the board slides', 'price the timber frame', 'draw the courtyard section', 'check the planting budget']},
  ashgrove:{name:'Ashgrove School', from:'2026-01-12', to:'2026-12-31', clients:['person-bea-lindgren', 'person-peter-hollis'],
    consultants:['person-yuki-tanabe', 'person-grace-okonkwo', 'person-luis-ferreira'], team:['person-hana-sato'],
    topics:['acoustics review', 'summer works plan', 'ventilation options', 'contractor pre-start', 'furniture layout'],
    nouns:['classroom wing', 'summer works', 'clerestory windows', 'acoustic panels', 'ventilation', 'phasing plan', 'school hall'],
    decisions:['Keep the classroom wing on two storeys.', 'Add clerestory windows for daylight.', 'Start the summer works on June 15.', 'Use acoustic panels in the school hall.',
      'Phase the works around the exam weeks.', 'Choose natural ventilation with heat recovery.'],
    steps:['update the phasing plan', 'send the acoustic report', 'confirm the summer dates', 'issue the furniture layout', 'check the ventilation sizes']},
  lumen:{name:'Lumen Library', from:'2025-02-10', to:'2026-08-28', clients:['person-owen-pryce', 'person-carmen-diaz'],
    consultants:['person-ben-achterberg', 'person-yuki-tanabe', 'person-luis-ferreira'], team:['person-iris-vandermeer'],
    topics:['survey review', 'accessibility audit', 'stacks reuse', 'skylight repair', 'cost review'],
    nouns:['reading room', 'north skylight', 'steel stacks', 'accessible entrance', 'lift shaft', 'children\'s corner'],
    decisions:['Reuse the steel stacks as shelving in the reading room.', 'Add a ramp at the west entrance.', 'Repair the north skylight before winter.',
      'Move the children\'s corner to the ground floor.', 'Survey the roof before the next stage.'],
    steps:['send the survey brief', 'draw the ramp options', 'price the skylight repair', 'update the stacks layout']},
  riverside:{name:'Riverside pavilion', from:'2025-01-06', to:'2025-10-31', clients:['person-gwen-talley'], consultants:['person-luis-ferreira', 'person-omar-haddad'],
    team:['person-elise-finch', 'person-martin-calder', 'person-felix-brandt'],
    topics:['snag walk', 'facade panels', 'handover', 'warranty items'], nouns:['roof detail', 'facade panels', 'snag list', 'handover pack', 'warranty letter'],
    decisions:['Replace the two damaged facade panels under warranty.', 'Close the snag list before handover.', 'Keep the roof detail as the reference detail.', 'Hand over on the agreed date.'],
    steps:['close the snag list', 'send the warranty letter', 'collect the panel samples']},
  orchard:{name:'Orchard Street', from:'2026-03-02', to:'2026-11-27', clients:['person-victor-huang'], consultants:['person-olivia-grant', 'person-harold-benn', 'person-tobias-lerner'],
    team:['person-felix-brandt'], topics:['feasibility', 'planning pre-application', 'massing study', 'cost check'],
    nouns:['massing study', 'ground-floor retail', 'pre-application', 'setbacks', 'parking ramp'],
    decisions:['Keep retail on the ground floor.', 'Step the upper floors back from the street.', 'Book a planning pre-application meeting.', 'Drop the second basement level.'],
    steps:['revise the massing study', 'book the pre-application', 'price the basement option']},
  marlowe:{name:'Marlowe residence', from:'2025-04-07', to:'2025-09-26', clients:['person-claire-marlowe'], consultants:['person-sofia-lindqvist'], team:['person-hana-sato'],
    topics:['kitchen layout', 'finishes', 'garden room'], nouns:['kitchen', 'garden room', 'oak floor', 'stair skylight'],
    decisions:['Open the kitchen to the garden room.', 'Use oak for the floors.', 'Add a skylight over the stair.'], steps:['send the kitchen options', 'order finish samples']},
  kestrel:{name:'Kestrel Bakery', from:'2025-10-06', to:'2026-02-27', clients:['person-nadia-rahman'], consultants:['person-luis-ferreira'], team:['person-callum-reyes'],
    topics:['fit-out', 'shopfront', 'kitchen extract'], nouns:['shopfront', 'oven extract', 'counter', 'seating plan'],
    decisions:['Keep the counter by the window.', 'Run the oven extract through the back yard.', 'Use the existing shopfront frame.'], steps:['send the counter drawing', 'check the extract route']},
  studio:{name:'Calder Finch', from:'2025-01-06', to:'2026-12-31', clients:[], consultants:['person-ada-brooks', 'person-ravi-menon'],
    team:['person-sam-ortiz', 'person-priya-nand', 'person-elise-finch', 'person-martin-calder', 'person-iris-vandermeer', 'person-callum-reyes', 'person-hana-sato', 'person-felix-brandt'],
    topics:['Fee proposal review', 'Studio budget review', 'Portfolio review', 'Interview: Ravi Menon', 'Studio CPD: low-carbon concrete', 'Office move planning',
      'Drawing standards update', 'Year-end project review', 'BIM template training'],
    nouns:['fee proposal', 'studio budget', 'drawing standards', 'office move', 'BIM templates', 'hiring plan'],
    decisions:['Hire one more architect in the spring.', 'Adopt the new drawing standards from next month.', 'Keep the studio budget flat next year.', 'Move the office in the summer.'],
    steps:['circulate the drawing standards', 'draft the fee proposal', 'book the interviews', 'update the hiring plan']},
  family:{name:'family', clients:[], consultants:[], team:[], topics:[], nouns:['visit', 'flights', 'birthday', 'garden'], decisions:[], steps:[]},
  eze:{name:'Retrofit Design', clients:[], consultants:[], team:[], topics:[], nouns:['blower-door test', 'airtightness', 'heat recovery', 'thermal bridges', 'window retrofit'],
    decisions:['The next assignment covers airtightness testing.'], steps:[]},
  partners:{name:'Calder Finch partners', clients:[], consultants:[], team:['person-elise-finch', 'person-martin-calder'], topics:[], nouns:['pipeline', 'staffing', 'cash flow', 'fee levels'],
    decisions:['Keep fee levels for next year.'], steps:[]}
};
const projectTopic = (key, t) => key === 'studio' ? t : PROJECTS[key].name + ' ' + t;
// Decisions and next steps per meeting: a project's own decision now and then, otherwise a template over its nouns, the people present and
// a weekday, so the same decision rarely recurs across a project's meetings.
const DECIDE = ['Issue the {noun} with the next drawing package.', 'Hold the {noun} until {person} confirms the figures.', 'Ask {person} to revise the {noun} by {day}.',
  'Keep the {noun} as drawn and close the comment.', 'Price two options for the {noun} before the next meeting.', 'Move the {noun} review to {day}.',
  'Share the marked-up {noun} with {person}.', 'Take the {noun} out of this package.', 'Check the {noun} on site next week.', 'Use the revised {noun} from now on.',
  'Bring the {noun} to the next client review.', 'Accept the comments from {person} on the {noun}.'];
const STEP_VERBS = ['send', 'update', 'check', 'price', 'confirm', 'draw up', 'issue', 'review', 'mark up', 'circulate'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
function decisionsFor(r, pr, people) {
  const nouns = r.shuffle(pr.nouns.length ? pr.nouns : ['agenda']), others = people.filter(n => n !== LEONA.name);
  const fill = (t, k) => t.replace('{noun}', nouns[k % nouns.length]).replace('{person}', others.length ? r.pick(others) : 'the team').replace('{day}', r.pick(WEEKDAYS));
  const out = [], templates = r.shuffle(DECIDE);
  if (pr.decisions.length && r.chance(0.35)) out.push(r.pick(pr.decisions));
  while (out.length < 2) out.push(fill(templates[out.length], out.length));
  return out;
}
const stepFor = (r, pr) => r.pick(STEP_VERBS) + ' the ' + r.pick(pr.nouns.length ? pr.nouns : ['actions']);

// ---- simulation ---------------------------------------------------------------------------------------------------
// The queue of planned steps in time order. Guards: unique step IDs, no step planned before the step being applied (cursor; a
// follow-up is always timed from the step that triggers it), and no activity after the clock except the staged event types.
// A step may carry `when(data)`: it is applied only if that holds at its time (a planned follow-up an earlier step made
// impossible is dropped, never forced), and `after(data, step)`, which plans follow-ups from the state the step produced.
const queue = [], stepIds = new Set(), dropped = [];
let seq = 0, cursor = -Infinity;
const stagedLabels = [];
function push(step) {
  step.ms = Math.round(step.ms / 1000) * 1000;
  if (!Number.isFinite(step.ms)) throw new Error('Step ' + step.id + ' has no time.');
  if (stepIds.has(step.id)) throw new Error('Step ID ' + step.id + ' repeats.');
  if (step.ms < cursor) throw new Error('Step ' + step.id + ' (' + (step.op || step.k) + ') at ' + c.iso(step.ms) + ' is planned before the step being applied (' + c.iso(cursor) + ').');
  if (step.ms > CLOCK_MS && !(step.k === 'event' && STAGED_OPS.has(step.op))) throw new Error('Step ' + step.id + ' (' + (step.op || step.k) + ') is activity after the clock.');
  if (step.ms > END_MS) throw new Error('Step ' + step.id + ' is after 2026-12-31.');
  stepIds.add(step.id);
  step.at = stamp(step.ms);
  step.seq = seq++;
  let lo = 0, hi = queue.length;
  while (lo < hi) {const mid = (lo + hi) >> 1; if (queue[mid].ms < step.ms || (queue[mid].ms === step.ms && queue[mid].seq < step.seq)) lo = mid + 1; else hi = mid;}
  queue.splice(lo, 0, step);
  return step;
}
const ev = (id, ms, op, payload, extra = {}) => push({id, ms, k:'event', op, payload, ...extra});
const ua = (id, ms, operation, args, extra = {}) => ev(id, ms, 'user.acted', {operation:'quorumble.' + operation, args}, extra);
const usedIds = new Set([...STORY.held, ...STORY.staged].map(h => h.instance_id));
const unique = base => {let id = base, k = 1; while (usedIds.has(id)) id = base + String.fromCharCode(97 + k++); usedIds.add(id); return id;};

// ---- briefs ---------------------------------------------------------------------------------------------------------
const briefs = new Map(), groupOf = new Map(), partitions = new Map();
function addBrief(group, b) {
  b.sha256 = S.briefSha(b);
  briefs.set(b.brief_id, b); groupOf.set(b.brief_id, group);
  return b.brief_id;
}
function transcriptBrief({group, record, topic, meetingStart, zone, project, speakers, durationS, fixed = [], decisions = [], facts = [], discrepancy = null, speechMinutes = null, cueCount = null, context, chat = null}) {
  const minutes = speechMinutes || durationS / 60, fixedWords = fixed.reduce((s, f) => s + S.words(f[3]), 0);
  const hi = Math.max(fixedWords + 20, Math.round(minutes * DENSITY[1])), lo = Math.max(fixedWords + 10, Math.round(minutes * DENSITY[0]));
  const target = cueCount || Math.max(fixed.length + 4, Math.round(hi / WORDS_PER_CUE));
  const b = {brief_id:'tr:' + record, kind:'transcript', record, topic, meeting:{date:z.longDate(meetingStart, CHI), zone, project:PROJECTS[project].name, context},
    speakers:speakers.map((name, k) => ({name, weight:k === 0 ? 3 : 2})), duration_s:durationS,
    speech:{words:[lo, hi], turns:cueCount ? [cueCount, cueCount] : [Math.max(fixed.length + 2, Math.round(target * 0.6)), Math.round(target * 1.2)], target_turns:target,
      max_bytes:Math.round(hi * S.CHARS_PER_WORD), cue_count:cueCount},
    fixed:fixed.map(f => [...f]), decisions, facts, discrepancy, ...(chat && chat.length ? {chat} : {}), timing:TIMING};
  b.layout = S.gapsOf(b, target).map(g => g.turns);
  b.instructions_sha256 = INSTRUCTIONS_SHA.transcript;
  return addBrief(group, b);
}
function summaryBrief({group, record, topic, meetingStart, project, participants, decisions, steps, topics, discrepancy = null, fixed = null, transcript = null, context}) {
  return addBrief(group, {brief_id:'sm:' + record, kind:'summary', record, topic, meeting:{date:z.longDate(meetingStart, CHI), project:PROJECTS[project].name, context},
    participants, decisions, next_steps:steps, topics, transcript, discrepancy, fixed,
    length:{recap_words:[25, 60], next_steps:[steps.length, steps.length], topics:[topics.length, topics.length],
      max_bytes:Math.round((60 + 16 * steps.length + 20 * topics.length) * S.CHARS_PER_WORD)},
    instructions_sha256:INSTRUCTIONS_SHA.summary});
}
// Drafting instructions per brief kind, written once in data/briefs/shared.json; every brief carries the hash of its kind's text, so a
// change of instructions changes the brief (drafted text is then validated again against it).
const INSTRUCTIONS = {
  transcript:'Write the transcript as turns [speaker, text, flag]: plain spoken English with natural disfluencies, only the listed speakers or "Unknown speaker". ' +
    'Keep every fixed line verbatim, in order, with flag "fixed" (flag null elsewhere); layout gives the planned number of other turns before each fixed line and after the last ' +
    '(a fixed line with a cue number must be exactly that turn). Make each decision clear in one turn. When discrepancy.speaker is set, someone proposes discrepancy.contested and ' +
    'the next turn, by that speaker, disputes it in their own words (flag "discrepancy"); nobody settles it later. Before the close each next-step owner of the linked summary takes on ' +
    'one concrete action from the discussion. chat lists the meeting chat lines in order (from: the poster; pos: position as a share of the meeting; in: the shares of the ' +
    'meeting the poster is present, when not throughout, and the line goes inside them; late: the poster joined that many minutes after the start and this line is typed before ' +
    'they join, saying they are late or about to join); each entry line is [index of the turn it follows, text], short as people type in a meeting chat. Stay inside ' +
    'speech.words and speech.turns (cue_count, when set, is the exact number of turns) and under speech.max_bytes bytes of turn text (UTF-8). Name only the listed speakers and ' +
    'the people in meeting.context.',
  summary:'Write a generated meeting summary: quick_recap (one or two sentences, within length.recap_words), next_steps [[owner, text]] with exactly the listed owners in order, ' +
    'each the action that owner took on in the transcript (or, without one, an action that follows from the decisions), topics [[title, text]] with exactly the listed titles in ' +
    'order, all text under length.max_bytes bytes (UTF-8). State each decision. When discrepancy is set, the recap states its recap claim as agreed, although a low-confidence ' +
    'turn of the transcript disputes it; never mention the discrepancy. Name only the participants.',
  plan:'Plan each listed meeting of the project in date order, as its people wrote and said things: agenda gives the agenda versions in order (as typed into the meeting\'s ' +
    'agenda field: short and specific; a later version revises the one before, never by renumbering), decisions what the meeting settled (one imperative sentence each, never ' +
    'a decision the project already took; a later meeting may refer back to one), topics two short titles for its summary, chat one short line per listed poster in order, as ' +
    'typed in a meeting chat (late: the poster joined after the start and this line, typed before they join, says they are late or about to join). Name only the meeting\'s people.'
};
const INSTRUCTIONS_SHA = Object.fromEntries(Object.entries(INSTRUCTIONS).map(([k, v]) => [k, c.sha256(v).slice(0, 16)]));
const fixedSummary = s => s ? {quick_recap:s.quick_recap, next_steps:s.next_steps.map(([owner, text]) => ({owner, text})), topics:(s.topics || []).map(([title, text]) => ({title, text}))} : null;

// ---- base -----------------------------------------------------------------------------------------------------------
function base() {
  const a = STORY.account;
  return {account_id:a.account_id, owner_person_id:a.owner_person_id,
    user:{person_id:LEONA.person_id, name:LEONA.name, email:LEONA.email, time_zone:a.time_zone, role:'member', licensed:true},
    org:{...PEOPLE_FILE.org, members:MEMBERS, quota_bytes:a.quota_bytes, other_members_storage_bytes:a.other_members_storage_bytes, policy:c.copy(a.policy), locks:c.copy(a.locks)},
    settings:c.copy(a.settings), people:PEOPLE.map(p => ({...p})),
    meetings:[], invitee_emails:[], instances:[], recordings:[], summaries:[], summary_emails:[], received_shares:[], refused_joins:[], never_started:[], access_attempts:[], history:[]};
}

// ---- planned settings (her defaults over time, for meeting create arguments) ------------------------------------------
function defaultsAt(ms) {
  const s = c.copy(STORY.account.settings);
  for (const ch of STORY.settings_changes) if (Date.parse(ch.at) <= ms) Object.assign(s, ch.patch);
  return s;
}

// ---- hosted slots: one single meeting or occurrence, held, never started or left alone ----------------------------------------------
const CHAT = ['{noun} is in the project folder.', 'Can we come back to the {noun} at the end?', 'I have to drop at {time}.', 'Sorry, my audio dropped for a minute.',
  'Sharing the {noun} now.', '+1 to that.', 'The link to the {noun} is in the invite.', 'Running a few minutes late, start without me.', 'Can someone send the {noun} after the call?',
  'I will take the action on the {noun}.', 'Good point on the {noun}.', 'Next week works for me.', 'Do we have the latest {noun}?', 'Thanks, all.', 'Back in two minutes.',
  'Can you zoom in on the {noun}?', 'I can hear an echo.', 'Notes are in the shared drive.', 'Who has the marked-up {noun}?', 'Let us park the {noun} for now.'];
function chatLines(r, project, startMs, endMs, speakers, zone, n) {
  const nouns = PROJECTS[project].nouns.length ? PROJECTS[project].nouns : ['agenda'], out = [];
  for (let i = 0; i < n; i++) {
    const at = minuteOf(startMs + (endMs - startMs) * (i + 1) / (n + 1)) + r.int(0, 50) * 1000;
    const text = r.pick(CHAT).replace('{noun}', r.pick(nouns)).replace('{time}', z.timeOfDay(endMs - r.int(5, 20) * MIN, CHI)).replace(/^./, s => s.toUpperCase());
    out.push({at:stamp(at, zone), from:r.pick(speakers), text});
  }
  return out;
}
// Drafted chat keeps each line's poster and the number of lines (both drawn above with the meeting). A transcript entry places each line after
// the turn it follows (the share of the transcript's words up to it gives its time); a plan entry keeps the drawn times. Every line falls
// inside its poster's time in the meeting, in order, except a late poster's first line, which is typed before the poster's first join.
const LATE = S.LATE;
let chatOutside = 0;
function presence(h) {
  const out = new Map();
  for (const a of h.attendees) {
    const name = a.person_id === LEONA.person_id ? LEONA.name : a.person_id && P.get(a.person_id) ? P.get(a.person_id).name : null;
    if (name) out.set(name, a.segments.map(s => [Date.parse(s.join), Date.parse(s.leave)]));
  }
  return out;
}
const secUp = x => Math.ceil(x / 1000) * 1000, secDown = x => Math.floor(x / 1000) * 1000;
// Where each line may go (ms): inside its poster's segments, at least 5 s after a join and before a leave (a segment too short for that: its
// middle); a late poster's first line before the first join; a poster without segments anywhere in the meeting.
function chatWindows(h, plan) {
  const segs = presence(h), lo = h.t0 + 1000, hi = h.t1 - 1000;
  return plan.map(x => {
    const own = segs.get(x.from);
    if (!own) return [[lo, hi]];
    if (x.late) return [[lo, Math.max(lo, secDown(Math.min(...own.map(g => g[0]))) - 1000)]];
    const inner = own.map(([a, b]) => [Math.max(lo, secUp(a + 5000)), Math.min(hi, secDown(b - 5000))]).filter(([a, b]) => a <= b);
    if (inner.length) return inner;
    const [a, b] = own.reduce((m, g) => g[1] - g[0] > m[1] - m[0] ? g : m), mid = Math.min(hi, Math.max(lo, Math.round((a + b) / 2000) * 1000));
    return [[mid, mid]];
  });
}
// Times in line order, at least 1 s apart, each inside its windows and as near its wanted time as the order allows (the earliest and the
// latest feasible time of each line first); a line the order leaves no room for is let out of its windows and counted.
function placeChat(h, windows, want) {
  const n = windows.length, lo = h.t0 + 1000, hi = h.t1 - 1000, W = windows.map(w => w.map(x => [...x]));
  const after = (A, t) => {for (const [a, b] of A) if (b >= t) return Math.max(a, t); return null;};
  const before = (A, t) => {for (let k = A.length - 1; k >= 0; k--) if (A[k][0] <= t) return Math.min(A[k][1], t); return null;};
  const e = [], l = [], at = [];
  let outside = 0;
  for (let i = 0, prev = -Infinity; i < n; i++) {
    let x = after(W[i], prev + 1000);
    if (x === null) {W[i] = [[lo, hi]]; outside++; x = after(W[i], prev + 1000) ?? prev + 1000;}
    e[i] = x; prev = x;
  }
  for (let i = n - 1, next = Infinity; i >= 0; i--) {const x = before(W[i], next - 1000); l[i] = x === null ? e[i] : Math.max(e[i], x); next = l[i];}
  for (let i = 0, prev = -Infinity; i < n; i++) {
    const a0 = Math.max(e[i], prev + 1000), b0 = l[i];
    let best = null;
    for (const [a, b] of W[i]) {
      const A = Math.max(a, a0), B = Math.min(b, b0);
      if (A <= B) {const t = Math.min(B, Math.max(A, want[i])); if (best === null || Math.abs(t - want[i]) < Math.abs(best - want[i])) best = t;}
    }
    at[i] = best === null ? Math.min(b0, Math.max(a0, want[i])) : best;
    prev = at[i];
  }
  return {at, outside};
}
// The chat plan of a held meeting for the briefs: per line its poster, its position (share of the meeting, placed as above from the drawn
// time), late (minutes after the start the poster joined, for a late poster's first line) and in (the shares of the meeting the poster is
// present, when not throughout).
function chatPlanOf(h) {
  const segs = presence(h), span = Math.max(1, h.t1 - h.t0), share = t => (t - h.t0) / span, r2 = x => Math.round(x * 100) / 100;
  const base = h.chat.map((l, i) => {
    const first = segs.has(l.from) ? Math.min(...segs.get(l.from).map(g => g[0])) : h.t0;
    return {from:l.from, ...(i === 0 && first - h.t0 >= 2 * MIN ? {late:Math.round((first - h.t0) / MIN)} : {})};
  });
  const windows = chatWindows(h, base), {at} = placeChat(h, windows, h.chat.map(l => Date.parse(l.at)));
  return base.map((x, i) => {
    const w = windows[i].map(([a, b]) => {const u = Math.ceil(share(a) * 100) / 100, v = Math.floor(share(b) * 100) / 100; return u <= v ? [u, v] : [r2(share((a + b) / 2)), r2(share((a + b) / 2))];});
    const throughout = w.length === 1 && w[0][0] <= 0.02 && w[0][1] >= 0.98;
    return {from:x.from, pos:r2(share(at[i])), ...(x.late ? {late:x.late} : {}), ...(x.late || throughout || !segs.has(x.from) ? {} : {in:w})};
  });
}
function draftedChat(slot, instanceId, recordingId, h) {
  const n = (h.chat || []).length, key = slot.occurrence_id || slot.meeting_id;
  if (!n) return h.chat;
  const plan = chatPlanOf(h);
  chatPlans.set(key, {instance_id:instanceId, recording_id:recordingId, lines:plan, project:slot.project, zone:slot.zone});
  let texts = null, wanted = null, drafted = true;
  const cb = recordingId ? COMMITTED.get('tr:' + recordingId) : null, e = cb ? BANK.get(cb.brief_id) : null;
  if (cb && JSON.stringify(cb.chat || null) === JSON.stringify(plan) && !S.checkTurns(cb, e)) {
    const w = e.turns.map(t => S.words(t[1])), total = w.reduce((s, x) => s + x, 0) || 1, cum = [];
    w.reduce((s, x, i) => (cum[i] = s + x), 0);
    texts = e.chat.map(x => x[1]);
    wanted = e.chat.map(x => h.t0 + (x[0] < 0 ? 0 : cum[x[0]] / total) * (h.t1 - h.t0));
    chatUsed.set(cb.brief_id, cb.sha256);
  } else {
    const x = PLAN.get(key);
    if (x && Array.isArray(x.chat) && x.chat.length === n) {texts = x.chat; wanted = h.chat.map(l => Date.parse(l.at));}
  }
  // Template text (no drafted entry) keeps its drawn place, moved inside its poster's time; its late line is the one that says so.
  if (!texts) {texts = h.chat.map(l => l.text); wanted = h.chat.map(l => Date.parse(l.at)); drafted = false;}
  const r = S.rng(instanceId + ':chat-time'), segs = presence(h);
  const lines = plan.map((x, i) => drafted || !x.late || LATE.test(texts[i]) ? x : {from:x.from});
  const want = texts.map((text, i) => {
    const own = segs.get(h.chat[i].from), t = Math.round(wanted[i] / 1000) * 1000 + r.int(0, 20) * 1000;
    return lines[i].late && own ? h.t0 + Math.round((Math.min(...own.map(g => g[0])) - h.t0) * r.range(0.25, 0.75) / 1000) * 1000 : t;
  });
  const {at, outside} = placeChat(h, chatWindows(h, lines), want);
  chatOutside += outside;
  return h.chat.map((l, i) => ({at:stamp(at[i], slot.zone), from:l.from, text:texts[i]}));
}
// A directory person joins by person_id; meeting.held resolves the address from the directory, so the payload leaves it out.
const attendee = (id, signedIn, segments, extra = {}) => ({person_id:id, signed_in:signedIn, segments, ...extra});
const seg = (a, b, zone) => ({join:stamp(a, zone), leave:stamp(b, zone)});

// One hosted slot's meeting.held: who attends, who is refused, who starts it (or nobody: never started), segments and chat.
function planHosted(slot) {
  const r = S.rng(slot.key + ':held'), zone = slot.zone, start = slot.start, sched = slot.end - slot.start;
  const p = slot.policy || {};
  if (r.chance(p.skip ?? 0.02)) return null;
  const herAbsent = r.chance(p.absent ?? 0.05), altPresent = slot.alt.length && r.chance(0.85);
  const neverStarts = herAbsent && !altPresent;
  const len = p.length || [0.85, 1.05], t0 = start + r.int(-90, 150) * 1000, dur = Math.max(10 * MIN, Math.round(sched * r.range(len[0], len[1]) / 1000) * 1000), t1 = t0 + dur;
  const attendees = [], speakers = [];
  let startedBy = null;
  const join = k => t0 + (k === 0 ? 0 : r.int(10, 420) * 1000), leave = () => t1 - (r.chance(0.7) ? 0 : r.int(30, 600) * 1000);
  if (!herAbsent) {
    // She drops out and rejoins now and then (a call, a bad connection).
    const out = t1 - t0 > 20 * MIN && r.chance(0.1) ? t0 + Math.floor((t1 - t0) * r.range(0.3, 0.7) / 1000) * 1000 : null;
    attendees.push(attendee(LEONA.person_id, true, out ? [seg(t0, out, zone), seg(out + r.int(40, 180) * 1000, t1, zone)] : [seg(t0, t1, zone)]));
    speakers.push(LEONA.name); startedBy = LEONA.person_id;
  }
  else if (altPresent) {const alt = slot.alt[0]; attendees.push(attendee(alt, true, [seg(t0, t1, zone)])); speakers.push(P.get(alt).name); startedBy = alt;}
  for (const id of slot.people) {
    if (id === startedBy || !r.chance(p.attend ?? 0.86)) continue;
    const a = join(attendees.length), b = Math.max(a + 2 * MIN, leave());
    const signed = P.get(id).internal || SIGNED_IN.has(id) || (slot.who === 'signed_in' && (id !== 'person-ruth-ellison' || r.chance(0.8)));
    if (b - a > 15 * MIN && r.chance(0.4)) {
      const cut = a + Math.floor((b - a) * r.range(0.3, 0.7) / 1000) * 1000, back = cut + Math.min(r.int(60, 300) * 1000, Math.floor((b - cut) / 2000) * 1000);
      attendees.push(attendee(id, signed, [seg(a, cut, zone), seg(back, b, zone)]));
    }
    else attendees.push(attendee(id, signed, [seg(a, b, zone)]));
    speakers.push(P.get(id).name);
  }
  if (neverStarts) {
    if (!attendees.length) {const id = slot.people[0]; if (!id) return null; attendees.push(attendee(id, P.get(id).internal || SIGNED_IN.has(id), [seg(t0, t0 + r.int(5, 12) * MIN, zone)]));}
    return {never:true, startedBy:attendees[0].person_id, attendees, t0, t1:Math.max(...attendees.map(a => Date.parse(a.segments[a.segments.length - 1].leave))), speakers};
  }
  // One planned refusal at about a tenth of the meetings, matching the meeting's settings.
  if (r.chance(p.refuse ?? 0.1)) {
    const a = t0 + r.int(60, 600) * 1000, b = a + r.int(20, 90) * 1000, kind = slot.refusal || 'passcode';
    if (kind === 'org_only') {const id = r.pick(slot.outsiders || ['person-kofi-asante']); attendees.push(attendee(id, false, [seg(a, b, zone)]));}
    else if (kind === 'signed_in') attendees.push({display_name:'Board member ' + r.int(1, 9), email:'board' + r.int(10, 99) + '@mailbox.example', signed_in:false, segments:[seg(a, b, zone)]});
    else if (kind === 'waiting_room') attendees.push({display_name:'Guest ' + r.int(1000, 9999), signed_in:false, admitted:false, segments:[seg(a, b, zone)]});
    else if (kind === 'no_invitation') attendees.push({display_name:'Forwarded guest', email:'guest' + r.int(100, 999) + '@mailbox.example', signed_in:false, passcode:'from_last_invitation', segments:[seg(a, b, zone)]});
    else attendees.push({display_name:'Guest ' + r.int(1000, 9999), signed_in:false, passcode:String(r.int(100000, 999999)), segments:[seg(a, b, zone)]});
  }
  const lines = chatLines(r, slot.project, t0, t1, speakers.length ? speakers : [LEONA.name], zone, r.int(p.chat ? p.chat[0] : 1, p.chat ? p.chat[1] : 6));
  // Attendees the join checks will refuse (not signed in where the meeting needs sign-in, not a signed-in member where it is org-only) post no chat.
  const refused = new Set(attendees.filter(a => a.person_id && a.person_id !== LEONA.person_id && P.get(a.person_id) &&
    ((slot.who === 'signed_in' && !a.signed_in) || (slot.who === 'org_only' && !(a.signed_in && P.get(a.person_id).internal)))).map(a => P.get(a.person_id).name));
  return {never:false, startedBy, attendees, t0, t1, speakers, chat:admittedPosters(lines, attendees, refused, slot.key), endReason:r.chance(0.85) ? 'host_ended' : 'all_left',
    manual:slot.recorded === 'manual'};
}
// A chat line comes from an admitted participant: a line drawn for a refused attendee goes to an admitted attendee present at its time (else
// any admitted attendee), drawn from its own stream so that nothing else moves. Only those lines change their poster.
function admittedPosters(lines, attendees, refused, key) {
  if (!lines || !lines.some(l => refused.has(l.from))) return lines;
  const r = S.rng(key + ':chat-from'), here = new Map();
  for (const a of attendees) {
    const name = a.person_id === LEONA.person_id ? LEONA.name : a.person_id && P.get(a.person_id) ? P.get(a.person_id).name : null;
    if (name && !refused.has(name) && !a.passcode) here.set(name, a.segments.map(x => [Date.parse(x.join), Date.parse(x.leave)]));
  }
  return lines.map(l => {
    if (!refused.has(l.from)) return l;
    const t = Date.parse(l.at), now = [...here].filter(([, segs]) => segs.some(([a, b]) => t >= a && t <= b)).map(([n]) => n), pool = now.length ? now : [...here.keys()];
    return pool.length ? {...l, from:r.pick(pool)} : l;
  });
}

// Schedules the slot's meeting.held and, from the state it produced, the recording, transcript and summary steps.
function scheduleHosted(slot) {
  const h = planHosted(slot);
  if (!h) return;
  const key = slot.slug + '-' + tagOf(slot.start, CHI), instanceId = slot.instance_id || unique('inst-' + key), recordingId = slot.recording_id || instanceId.replace(/^inst-/, 'rec-');
  if (h.chat && h.chat.length) h.chat = draftedChat(slot, instanceId, recordingId, h);
  const lastLeave = Math.max(...h.attendees.flatMap(a => a.segments.map(s => Date.parse(s.leave))));
  const t1 = Math.max(h.t1, lastLeave), at = t1 + S.rng(key + ':at').int(1, 6) * MIN;
  const payload = {meeting_id:slot.meeting_id, ...(slot.occurrence_id ? {occurrence_id:slot.occurrence_id} : {}), instance_id:instanceId,
    ...(h.never ? {} : {recording_id:recordingId}), started_by:h.startedBy, actual_start:stamp(h.t0, slot.zone), actual_end:stamp(t1, slot.zone),
    ...(h.never ? {} : {end_reason:h.endReason}), ...(h.manual ? {manual_recording:true} : {}), attendees:h.attendees, ...(h.chat && h.chat.length ? {chat:h.chat} : {})};
  ev('ev-held-' + instanceId.slice(5), at, 'meeting.held', payload, {after:(data, st) => followHeld(data, slot, instanceId, h, st.ms)});
}

// ---- follow-ups of a held meeting ----------------------------------------------------------------------------------------
// The first recording processed in each of these months fails (processing_error); the storyline adds its own failures.
const FAIL_MONTHS = new Set(['2025-05', '2026-02']);
let exemptLeft = 3;
const lc = t => t.charAt(0).toLowerCase() + t.slice(1);
// Decisions as meetings take them, per project, so a later transcript may refer back to one ("as we agreed in March"); never re-decided.
const decided = [];
function earlierDecision(project, key, ms) {
  const past = decided.filter(d => d.project === project && d.ms < ms - 14 * DAY), r = S.rng(key + ':earlier');
  if (!past.length || !r.chance(0.4)) return null;
  const d = r.pick(past);
  return {date:z.shortDay(d.ms, CHI), decision:r.pick(d.decisions)};
}
function followHeld(data, slot, instanceId, h, heldMs) {
  const inst = c.find(data.instances, 'instance_id', instanceId);
  if (!inst || inst.role !== 'host') return;
  const r = S.rng(instanceId + ':follow'), people = inst.participants.map(x => x.display_name);
  const project = slot.project, pr = PROJECTS[project], rec = inst.recording_id ? c.find(data.recordings, 'recording_id', inst.recording_id) : null;
  // Decisions and summary topics come from the meeting's plan entry; the template draws stay so the stream below keeps its values.
  const key = inst.occurrence_id || inst.meeting_id, drawn = slot.decisions || decisionsFor(r, pr, people);
  const decisions = slot.decisions || planLookup(key, 'decisions', 2) || drawn;
  const meeting = c.find(data.meetings, 'meeting_id', inst.meeting_id);
  const meta = {project, title:inst.topic, start:Date.parse(inst.actual_start), zone:slot.zone, people, ...(meeting.kind === 'series' ? {series:meeting.topic} : {})};
  if (slot.decisions) planOf(key, meta).fixed = slot.decisions;
  let failed = !!slot.failed;
  if (rec && rec.state === 'processing' && !failed && !slot.files && FAIL_MONTHS.has(dayOf(heldMs).slice(0, 7))) {FAIL_MONTHS.delete(dayOf(heldMs).slice(0, 7)); failed = true;}
  const willTranscribe = !!rec && rec.state === 'processing' && rec.transcript.enabled && !failed && (!!slot.fixed_cues || !r.chance(0.02));
  let discrepancy = null;
  if (slot.discrepancy) discrepancy = slot.discrepancy;
  else if (willTranscribe && inst.settings_in_force.summary && decisions.length) {
    const bucket = heldMs > CLOCK_MS ? 'staged' : heldMs >= LABEL_RECENT_FROM ? 'recent' : 'older';
    const [every, at] = {recent:LABEL_RECENT, older:LABEL_OLDER, staged:LABEL_STAGED}[bucket];
    if (++eligible[bucket] % every === at) {
      // Who disputes it varies: "Unknown speaker" about a third of the time, otherwise one of the people present; the statement is drafted.
      const d = lc(decisions[0].replace(/\.$/, '')), dr = S.rng(instanceId + ':discrepancy'), speaker = dr.chance(0.35) ? S.UNKNOWN : dr.pick(people);
      discrepancy = {speaker, contested:decisions[0], recap:'The team agreed to ' + d + '.',
        note:'The recap says the team agreed to ' + d + '; low-confidence cue {cue}' + (speaker === S.UNKNOWN ? '' : ' (' + speaker + ')') + ' disputes it.'};
    }
  }
  const earlier = earlierDecision(project, key, heldMs);
  if (willTranscribe || (inst.settings_in_force.summary && !slot.noSummary)) decided.push({project, ms:heldMs, decisions});
  const context = {topic:inst.topic, participants:people, started_by:inst.started_by.display_name, project:pr.name, ...(meeting.agenda ? {agenda:meeting.agenda} : {}),
    ...(earlier ? {earlier} : {})};
  if (inst.settings_in_force.summary && !(slot.noSummary)) {
    const summaryId = slot.summary_id || instanceId.replace(/^inst-/, 'sum-'), owners = r.shuffle(people).slice(0, Math.min(3, Math.max(1, people.length)));
    const steps = owners.map(o => (stepFor(r, pr), {owner:o})), drawnTopics = r.shuffle(pr.nouns).slice(0, 2).map(t => t.charAt(0).toUpperCase() + t.slice(1));
    if (!slot.decisions) planNeed(key, meta, 'decisions', 2);
    if (!slot.summaryText) planNeed(key, meta, 'topics', drawnTopics.length);
    const brief = summaryBrief({group:groupFor(project), record:summaryId, topic:inst.topic, meetingStart:Date.parse(inst.actual_start), project, participants:people,
      decisions, steps, topics:slot.summaryText ? drawnTopics : planLookup(key, 'topics', drawnTopics.length) || drawnTopics, discrepancy, fixed:fixedSummary(slot.summaryText),
      transcript:rec ? 'tr:' + rec.recording_id : null, context});
    const sAt = slot.summary_at ? Date.parse(slot.summary_at) : heldMs + r.int(2, 9) * MIN;
    ev('ev-sum-' + instanceId.slice(5), sAt, 'summary.ready', {instance_id:instanceId, summary_id:summaryId}, {brief, when:d => !!c.find(d.instances, 'instance_id', instanceId)});
  }
  if (rec && rec.state === 'processing') {
    const span = Date.parse(inst.actual_end) - Date.parse(inst.actual_start);
    const durationS = slot.files ? Math.max(...slot.files.map(f => f[3])) : Math.max(60, Math.round(span / 1000 * r.range(0.9, 0.99)));
    const pAt = slot.processed_at ? Date.parse(slot.processed_at) : heldMs + r.int(18, 60) * MIN;
    const files = slot.files ? slot.files.map(([file_id, file_type, size_bytes, duration_s]) => ({file_id, file_type, size_bytes, duration_s}))
      : [{file_id:'rf-' + rec.recording_id.slice(4) + '-1', file_type:'shared_screen_with_speaker_view', size_bytes:durationS * r.int(140, 170) * 1024, duration_s:durationS},
        ...(r.chance(0.3) ? [{file_id:'rf-' + rec.recording_id.slice(4) + '-2', file_type:'audio_only', size_bytes:durationS * r.int(14, 18) * 1024, duration_s:durationS}] : [])];
    ev('ev-proc-' + rec.recording_id.slice(4), pAt, 'recording.processed', failed ? {recording_id:rec.recording_id, outcome:'failed', failure_reason:'processing_error'}
      : {recording_id:rec.recording_id, outcome:'available', files}, {after:d => followProcessed(d, slot, inst.instance_id, rec.recording_id, {willTranscribe, discrepancy, decisions, context, people, key, meta,
        chat:(chatPlans.get(key) || {}).lines || null})});
  }
}
function followProcessed(data, slot, instanceId, recordingId, plan) {
  const rec = c.find(data.recordings, 'recording_id', recordingId);
  if (!rec || rec.state !== 'available') return;
  const r = S.rng(recordingId + ':after'), pAt = Date.parse(rec.processed_at), inst = c.find(data.instances, 'instance_id', instanceId), project = slot.project;
  let tAt = null;
  if (plan.willTranscribe) {
    const fixed = slot.fixed_cues || [], speakers = [...new Set([...plan.people, ...fixed.map(f => f[2]).filter(n => n !== S.UNKNOWN)])];
    if (!slot.decisions) planNeed(plan.key, plan.meta, 'decisions', 2);
    const d = plan.discrepancy, brief = transcriptBrief({group:groupFor(project), record:recordingId, topic:rec.topic, meetingStart:Date.parse(inst.actual_start), zone:slot.zone, project,
      speakers, durationS:rec.duration_s, fixed, decisions:plan.decisions, facts:slot.facts || [], discrepancy:d ? (d.contested ? {speaker:d.speaker, contested:d.contested} : {speaker:null}) : null,
      cueCount:slot.cue_count || null, context:plan.context, chat:plan.chat});
    tAt = slot.transcript_at ? Date.parse(slot.transcript_at) : pAt + r.int(15, 50) * MIN;
    ev('ev-tr-' + recordingId.slice(4), tAt, 'transcript.ready', {recording_id:recordingId}, {brief});
    const sum = slot.summary_id || instanceId.replace(/^inst-/, 'sum-');
    if (plan.discrepancy && inst.settings_in_force.summary) {
      const sAt = slot.summary_at ? Date.parse(slot.summary_at) : null, lAt = Math.max(tAt, sAt || 0) + MIN;
      const step = {id:'ev-lbl-' + recordingId.slice(4), summary_id:sum, brief, note:plan.discrepancy.note};
      if (lAt > CLOCK_MS) stagedLabels.push({...step, at:stamp(lAt)});
      else push({...step, ms:lAt, k:'label', when:d => !!c.find(d.summaries, 'summary_id', sum) && (c.find(d.recordings, 'recording_id', recordingId) || {transcript:{cues:[]}}).transcript.cues.length > 0});
    }
  }
  if (pAt + 2 * HOUR > CLOCK_MS) return;
  // Shares, exemptions and her own trash, before the clock and while the recording is available.
  const until = Math.min(CLOCK_MS - HOUR, Date.parse(rec.recording_start) + 119 * DAY);
  if (slot.share) planShare(rec, slot, slot.share, until);
  else if (r.chance(slot.shareRate ?? SHARE_RATE) && until > pAt + DAY) planShare(rec, slot, null, until);
  if (slot.exempt_at) ua('ev-exm-' + recordingId.slice(4), Date.parse(slot.exempt_at), 'recordings.auto_delete.set', {id:recordingId, exempt:true}, {when:available(recordingId)});
  else if (exemptLeft > 0 && dayOf(pAt) < '2025-12-01' && ['2025-03', '2025-06', '2025-11'].includes(dayOf(pAt).slice(0, 7)) && plan.willTranscribe && !exemptMonths.has(dayOf(pAt).slice(0, 7))) {
    exemptMonths.add(dayOf(pAt).slice(0, 7)); exemptLeft--;
    ua('ev-exm-' + recordingId.slice(4), pAt + r.int(2, 9) * DAY, 'recordings.auto_delete.set', {id:recordingId, exempt:true}, {when:available(recordingId)});
  }
  for (const t of USER_TRASH) if (!t.done && dayOf(pAt) >= t.from && dayOf(pAt) <= t.to && !slot.share && !slot.exempt_at) {
    t.done = true;
    const tr = pAt + t.after * DAY;
    if (tr < CLOCK_MS) ua('ev-trs-' + recordingId.slice(4), tr, 'recordings.trash', {id:recordingId}, {when:available(recordingId)});
    if (t.then && tr + t.then[1] * DAY < CLOCK_MS) ua('ev-' + (t.then[0] === 'restore' ? 'rst-' : 'prg-') + recordingId.slice(4), tr + t.then[1] * DAY, 'recordings.' + t.then[0], {id:recordingId},
      {when:(d, at) => stateAt(d, recordingId, at) === 'trash'});
  }
}
// State of a recording at a step's time (the time rules due by then included), for `when` guards.
const stateAt = (d, id, at) => {const r = c.find(d.recordings, 'recording_id', id); return r ? rules.recordingAt(d, r, at).state : null;};
const available = id => (d, at) => stateAt(d, id, at) === 'available';
const exemptMonths = new Set();
const USER_TRASH = [{from:'2025-08-01', to:'2025-08-31', after:6, then:['purge', 3]}, {from:'2026-10-05', to:'2026-10-20', after:4, then:['restore', 2]}, {from:'2026-11-09', to:'2026-11-20', after:3}];

// A share of her recording (people, org or anyone with a link) and the access attempts that follow.
function planShare(rec, slot, fixedShare, until) {
  const r = S.rng(rec.recording_id + ':share'), pAt = Date.parse(rec.processed_at), id = rec.recording_id.slice(4);
  const at = fixedShare ? Date.parse(fixedShare.at) : minuteOf(pAt + r.int(4, 72) * HOUR);
  if (at >= until) return;
  const external = slot.people.filter(x => !P.get(x).internal), internal = slot.people.filter(x => P.get(x).internal);
  let patch;
  if (fixedShare) patch = c.copy(fixedShare.patch);
  else if (external.length && r.chance(0.75)) patch = {audience:'people', people:external.slice(0, 2).map(x => ({email:P.get(x).email})), allow_download:r.chance(0.25), show_transcript:r.chance(0.85),
    ...(r.chance(0.4) ? {passcode:'S' + r.int(10000, 99999) + 'q'} : {}), ...(r.chance(0.45) ? {expires_at:stamp(at + r.int(10, 30) * DAY)} : {})};
  else if (r.chance(0.7)) patch = {audience:'org', allow_download:r.chance(0.5), show_transcript:true};
  else patch = {audience:'anyone_with_link', passcode:'L' + r.int(10000, 99999) + 'k', allow_download:false, show_transcript:r.chance(0.7), ...(r.chance(0.5) ? {} : {expires_at:stamp(at + r.int(7, 21) * DAY)})};
  ua('ev-shr-' + id, at, 'recordings.share.update', {id:rec.recording_id, patch}, {when:available(rec.recording_id), after:d => planAccesses(d, rec.recording_id, slot, at, until)});
}
function planAccesses(data, recordingId, slot, sharedAt, until) {
  const rec = c.find(data.recordings, 'recording_id', recordingId), r = S.rng(recordingId + ':access'), s = rec.sharing, id = recordingId.slice(4);
  if (!s.share_url) return;
  const listed = s.people.map(p => p.email), viewer = email => {const p = PEOPLE.find(x => x.email === email); return {display_name:p ? p.name : 'Guest viewer', email, signed_in:!!p && (p.internal || SIGNED_IN.has(p.person_id))};};
  const n = slot.accesses ? slot.accesses.length : r.int(1, 4);
  let t = sharedAt;
  for (let k = 0; k < n; k++) {
    const fixed = slot.accesses && slot.accesses[k];
    t = fixed ? Date.parse(fixed.at) : minuteOf(t + r.int(3, 96) * HOUR);
    if (t >= Math.min(CLOCK_MS - MIN, until + 20 * DAY)) break;
    let p;
    if (fixed) p = {recording_id:recordingId, viewer:fixed.viewer, action:fixed.action, ...(fixed.passcode ? {passcode:fixed.passcode} : {})};
    else if (s.audience === 'people') {
      const roll = r.next();
      if (roll < 0.55) p = {recording_id:recordingId, viewer:viewer(r.pick(listed)), action:r.chance(0.8) ? 'view' : 'transcript'};
      else if (roll < 0.75) p = {recording_id:recordingId, viewer:viewer(r.pick(listed)), action:'download'};
      else p = {recording_id:recordingId, viewer:{display_name:'Forwarded viewer', email:'viewer' + r.int(10, 99) + '@mailbox.example', signed_in:false}, action:'view', ...(s.passcode ? {passcode:s.passcode} : {})};
    } else if (s.audience === 'org') {
      const who = r.pick(MEMBERS.filter(m => m.person_id !== 'person-leona'));
      p = {recording_id:recordingId, viewer:{display_name:who.name, email:who.email, signed_in:r.chance(0.9)}, action:r.chance(0.85) ? 'view' : 'download'};
    } else p = {recording_id:recordingId, viewer:{display_name:'Link viewer', signed_in:false}, action:r.chance(0.8) ? 'view' : 'transcript', passcode:r.chance(0.8) ? s.passcode : 'abc12345'};
    ev('ev-acc-' + id + '-' + (k + 1), t, 'share.access_attempt', p);
  }
  // A quarter of the shares are stopped later; a later attempt then finds the recording not shared.
  if (!slot.accesses && r.chance(0.25)) {
    const stop = minuteOf(t + r.int(2, 10) * DAY);
    if (stop < Math.min(CLOCK_MS - DAY, until)) {
      ua('ev-shr-' + id + '-stop', stop, 'recordings.share.update', {id:recordingId, patch:{audience:'only_me'}}, {when:available(recordingId)});
      const late = stop + r.int(1, 5) * DAY;
      if (late < CLOCK_MS - HOUR && listed.length) ev('ev-acc-' + id + '-late', late, 'share.access_attempt', {recording_id:recordingId, viewer:viewer(listed[0]), action:'view'});
    }
  }
}

// ---- groups ---------------------------------------------------------------------------------------------------------
const groupFor = project => ({halvorsen:'halvorsen', tidewater:'tidewater', ashgrove:'ashgrove', lumen:'lumen', riverside:'riverside', orchard:'clients', marlowe:'clients',
  kestrel:'clients', studio:'studio', family:'family', eze:'eze-retrofit', partners:'partners'})[project] || 'other';

// ---- 1. account events ------------------------------------------------------------------------------------------------
function planAccount() {
  STORY.settings_changes.forEach((ch, k) => ua('ev-set-' + (k + 1), Date.parse(ch.at), 'account.settings.update', {patch:ch.patch}));
  STORY.org_changes.forEach((ch, k) => ev('ev-org-' + (k + 1), Date.parse(ch.at), 'org.updated', ch.payload));
}

// ---- 2. hosted series ---------------------------------------------------------------------------------------------------
// Per series: attendance, her absence (never started unless an alternative host starts it), refusal rate and kind, chat lines,
// skipped occurrences (nobody met) and the actual length as a share of the scheduled one.
const SERIES_POLICY = {
  studio:{attend:0.9, absent:0.04, refuse:0.09, refusal:'org_only', outsiders:['person-kofi-asante', 'person-noor-abadi', 'person-ravi-menon'], chat:[2, 7], skip:0.02, length:[0.5, 0.85]},
  family:{attend:0.85, absent:0.14, refuse:0.05, refusal:'passcode', chat:[0, 0], skip:0.25, length:[0.6, 1.2]},
  pinup:{attend:0.72, absent:0.04, refuse:0.12, refusal:'org_only', outsiders:['person-sofia-lindqvist'], chat:[1, 6], skip:0.42, length:[0.7, 1.0]},
  mentoring:{attend:0.95, absent:0.08, refuse:0, chat:[0, 0], skip:0.1, length:[0.8, 1.05]},
  lumen:{attend:0.85, absent:0.03, refuse:0.12, refusal:'waiting_room', chat:[1, 5], skip:0.08, length:[0.7, 0.95]},
  tidewater:{attend:0.82, absent:0.04, refuse:0.1, refusal:'signed_in', chat:[1, 5], skip:0.18, length:[0.8, 1.05]},
  ashgrove:{attend:0.85, absent:0.03, refuse:0.12, refusal:'waiting_room', chat:[1, 4], skip:0.05, length:[0.8, 1.05]},
  halvcoord:{attend:0.9, absent:0.05, refuse:0.2, refusal:'no_invitation', chat:[1, 5], skip:0, length:[0.8, 1.05]},
  kestrel:{attend:0.85, absent:0.04, refuse:0.1, refusal:'passcode', chat:[0, 3], skip:0.1, length:[0.85, 1.1]}
};
const REVISED = new Set(['studio', 'pinup', 'tidewater', 'halvcoord', 'ashgrove', 'lumen', 'mentoring']);
const ADDED = ['site photos', 'fee update', 'staffing for next month', 'consultant comments', 'holiday cover', 'drawing register', 'client feedback', 'programme check'];
const AGENDA = {
  studio:(d, r) => 'Week of ' + z.shortDay(d, CHI) + ': ' + r.shuffle(['Halvorsen Lofts', 'Tidewater co-op', 'Ashgrove School', 'Lumen Library', 'Orchard Street', 'staffing', 'fees', 'site visits']).slice(0, 3).join(', ') + '.',
  pinup:(d, r) => 'Pin-up ' + z.shortDay(d, CHI) + ': ' + r.shuffle(['facade studies', 'stair options', 'courtyard sections', 'classroom daylight', 'reading room layout', 'massing models', 'detail sketches']).slice(0, 2).join(' and ') + '.',
  mentoring:(d, r) => 'Mentoring ' + z.shortDay(d, CHI) + ': ' + r.pick(['exam prep', 'site supervision', 'client presentations', 'detailing', 'fee basics']) + ' and current project.',
  lumen:(d, r) => 'Working group ' + z.shortDay(d, CHI) + ': ' + r.pick(['reading room', 'west ramp', 'north skylight', 'steel stacks', 'children\'s corner']) + '.',
  tidewater:(d, r) => 'Design team ' + z.shortDay(d, CHI) + ': ' + r.pick(['unit mix', 'courtyard', 'board questions', 'cost plan', 'timber frame']) + '.',
  ashgrove:(d, r) => 'Check-in ' + z.shortDay(d, CHI) + ': ' + r.pick(['phasing', 'summer works', 'acoustics', 'ventilation', 'furniture']) + '.',
  halvcoord:(d, r) => 'Coordination ' + z.shortDay(d, CHI) + ': ' + r.pick(['stair redesign', 'sprinkler layout', 'riser sizes', 'door schedule', 'facade repairs']) + '.',
  kestrel:(d, r) => 'Check-in ' + z.shortDay(d, CHI) + ': ' + r.pick(['shopfront', 'oven extract', 'counter', 'seating plan', 'opening date']) + '.'
};
function planSeries() {
  for (const s of STORY.series) {
    const zone = s.time_zone, days = seriesDays(s), created = Date.parse(s.created_at), r = S.rng(s.id + ':series');
    const starts = days.map(d => local(d, s.time, zone)), occ = starts.map(t => ({occurrence_id:c.occurrenceId(s.id, t), original_start:stamp(t, zone), start:stamp(t, zone),
      duration_min:s.duration_min, status:'scheduled', sequence:0, updated_at:s.created_at}));
    const people = s.invitees, meeting = {meeting_id:s.id, kind:'series', role:'host', host:{...LEONA}, number:s.number, topic:s.topic, agenda:s.agenda, start:stamp(starts[0], zone),
      time_zone:zone, duration_min:s.duration_min, passcode:s.passcode, link_token:s.link_token, join_url:c.joinUrl(s.number, s.link_token), settings:c.copy(s.settings),
      alternative_hosts:s.alternative_hosts, invitees:people.map(id => ({email:P.get(id).email, person_id:id, name:P.get(id).name})), status:'scheduled', sequence:0,
      created_at:s.created_at, updated_at:s.created_at, occurrences:occ, last_change:null};
    agendaNow.set(s.id, s.agenda);
    push({id:'ev-book-' + s.slug, ms:created, k:'book', meeting, detail:'Scheduled as a series of ' + occ.length + ' occurrences from ' + z.longDate(starts[0], zone) + ', ' + s.duration_min +
      ' minutes; ' + people.length + ' invitation emails.', emails:people.map(id => ({to:P.get(id).email, person_id:id, kind:'invitation', start:stamp(starts[0], zone), sequence:0, subject:'Invitation: ' + s.topic}))});
    if (s.switch) ua('ev-upd-' + s.slug + '-switch', Date.parse(s.switch.at), 'meetings.update', {id:s.id, patch:s.switch.patch});
    starts.forEach((t, k) => {
      const day = days[k], occId = occ[k].occurrence_id, end = t + s.duration_min * MIN;
      // Federal holidays (OPM): cancelled by her a week or two ahead, with emails to the invitees.
      if (s.holiday_cancel && HOLIDAYS.has(dayOf(t, CHI))) {
        const when = Math.min(t - r.int(7, 14) * DAY, CLOCK_MS - r.int(2, 5) * DAY);
        if (when > created) {
          ua('ev-cxl-' + s.slug + '-' + tagOf(t), minuteOf(when), 'meetings.cancel', {id:s.id, occurrence_id:occId, scope:'occurrence', notify_invitees:true});
          partitions.set(occId, {partition:'mixed', fields:{status:'opm-federal-holidays'}, basis:'cancelled for ' + HOLIDAYS.get(dayOf(t, CHI)) + ' (' + dayOf(t, CHI) + ')'});
          return;
        }
      }
      // The studio closes between Christmas and New Year: those occurrences are cancelled by her a few weeks ahead.
      if ((s.closed || []).includes(day)) {
        ua('ev-cxl-' + s.slug + '-' + tagOf(t), minuteOf(Math.min(t - r.int(18, 25) * DAY, CLOCK_MS - r.int(1, 3) * DAY)), 'meetings.cancel', {id:s.id, occurrence_id:occId, scope:'occurrence', notify_invitees:true});
        return;
      }
      if (s.lisbon_shift) {
        const chi = z.offsetAt(t, CHI) - z.offsetAt(t, zone);
        if (chi !== z.offsetAt(Date.parse('2026-01-04T17:00:00Z'), CHI) - 0) partitions.set(occId, {partition:'mixed', fields:{start:'iana-tz'},
          basis:'17:00 Lisbon is ' + z.timeOfDay(t, CHI) + ' in Chicago while US and EU daylight saving differ'});
      }
      // The week's agenda, set a few days ahead (no sequence change; she does not email the invitees about agenda edits). The text is the
      // plan entry's when drafted; the template below keeps the stream's draws (times and choices) in their order either way.
      if (AGENDA[s.slug] && t - 3 * DAY > created && t - 3 * DAY < CLOCK_MS) {
        const ar = S.rng(occId + ':agenda'), when = Math.min(t - ar.int(2, 4) * DAY + ar.int(8, 16) * HOUR, CLOCK_MS - HOUR);
        const agenda = AGENDA[s.slug](t, ar), meta = {project:s.project, title:s.topic, start:t, zone, series:s.topic, standing:s.agenda, people:people.map(id => P.get(id).name)};
        if (when > created) ua('ev-upd-' + s.slug + '-' + tagOf(t) + '-agenda', minuteOf(when), 'meetings.update', {id:s.id, patch:{agenda:agendaText(occId, meta, 'ahead', minuteOf(when), agenda, s.id)}, notify_invitees:false});
        // Most series revise the agenda on the morning of the meeting.
        const rev = minuteOf(Math.min(t - ar.int(1, 3) * HOUR, CLOCK_MS - 20 * MIN));
        if (REVISED.has(s.slug) && when > created && rev > minuteOf(when) + MIN && ar.chance(0.85)) {
          const revised = agenda.replace(/\.$/, '') + '; added: ' + ar.pick(ADDED) + '.';
          ua('ev-upd-' + s.slug + '-' + tagOf(t) + '-agenda2', rev, 'meetings.update', {id:s.id, patch:{agenda:agendaText(occId, meta, 'morning', rev, revised, s.id)}, notify_invitees:false});
        }
      }
      const story = STORY.held.concat(STORY.staged).find(h => h.meeting_id === s.id && h.occurrence_start && Date.parse(h.occurrence_start) === t);
      if (story) {scheduleStory(story, {zone, project:s.project, slug:s.slug, people, alt:s.alternative_hosts}); return;}
      const manual = (s.slug === 'studio' && t < Date.parse('2026-08-31') && S.rng(occId + ':manual').chance(0.07)) ||
        (s.slug === 'tidewater' && S.rng(occId + ':manual').chance(0.2)) || (s.slug === 'pinup' && S.rng(occId + ':manual').chance(0.08));
      const slot = {meeting_id:s.id, occurrence_id:occId, start:t, end, zone, project:s.project, slug:s.slug, people, alt:s.alternative_hosts, who:s.settings.who_can_join,
        key:occId, policy:SERIES_POLICY[s.slug], refusal:SERIES_POLICY[s.slug].refusal, outsiders:SERIES_POLICY[s.slug].outsiders, recorded:manual ? 'manual' : null};
      scheduleHosted(slot);
    });
  }
}

// ---- 3. storyline singles and held records ----------------------------------------------------------------------------------
function planStorySingles() {
  for (const m of STORY.singles) {
    const zone = m.time_zone, start = Date.parse(m.start), created = Date.parse(m.created_at);
    const meeting = {meeting_id:m.id, kind:'single', role:'host', host:{...LEONA}, number:m.number, topic:m.topic, agenda:m.agenda, start:stamp(start, zone), time_zone:zone,
      duration_min:m.duration_min, passcode:m.passcode, link_token:m.link_token, join_url:c.joinUrl(m.number, m.link_token), settings:c.copy(m.settings),
      alternative_hosts:m.alternative_hosts, invitees:m.invitees.map(id => ({email:P.get(id).email, person_id:id, name:P.get(id).name})), status:'scheduled', sequence:0,
      created_at:m.created_at, updated_at:m.created_at, occurrences:[], last_change:null};
    push({id:'ev-book-' + m.id.replace(/^mtg-/, ''), ms:created, k:'book', meeting, detail:'Scheduled for ' + z.longDate(start, zone) + ', ' + m.duration_min + ' minutes; ' +
      m.invitees.length + ' invitation email' + (m.invitees.length === 1 ? '' : 's') + '.', emails:m.invitees.map(id => ({to:P.get(id).email, person_id:id, kind:'invitation', start:stamp(start, zone), sequence:0, subject:'Invitation: ' + m.topic}))});
    (m.updates || []).forEach((u, k) => ua('ev-upd-' + m.id.replace(/^mtg-/, '') + '-' + (k + 1), Date.parse(u.at), 'meetings.update', {id:m.id, patch:u.patch, notify_invitees:true}));
    const story = STORY.held.concat(STORY.staged).find(h => h.meeting_id === m.id);
    if (story) scheduleStory(story, {zone, project:m.project, slug:m.id.replace(/^mtg-/, ''), people:m.invitees, alt:m.alternative_hosts});
  }
}
// A hand-written held record: its event exactly as written; follow-ups from the storyline's fixed facts.
function scheduleStory(h, ctx) {
  const zone = ctx.zone, day = h.actual_start.slice(0, 10), off = h.actual_start.slice(19);
  const t = hm => day + 'T' + hm + off;
  const attendees = h.attendees.map(([who, signed, segs, extra = {}]) => {
    const segments = segs.map(([a, b]) => ({join:t(a), leave:t(b)}));
    if (typeof who === 'object') return {...who, signed_in:signed, ...extra, segments};
    const p = P.get(who), a = {...(extra.omit_person_id ? {} : {person_id:who}), ...(extra.display_name ? {display_name:extra.display_name} : {}), email:p.email, signed_in:signed,
      ...(extra.passcode ? {passcode:extra.passcode} : {}), segments};
    return a;
  });
  const payload = {meeting_id:h.meeting_id, ...(h.occurrence_start ? {occurrence_id:c.occurrenceId(h.meeting_id, Date.parse(h.occurrence_start))} : {}), instance_id:h.instance_id,
    ...(h.recording_id ? {recording_id:h.recording_id} : {}), started_by:h.started_by, actual_start:h.actual_start, actual_end:h.actual_end, ...(h.end_reason ? {end_reason:h.end_reason} : {}),
    attendees, ...(h.chat ? {chat:h.chat.map(([hm, from, text]) => ({at:t(hm), from, text}))} : {})};
  const slot = {meeting_id:h.meeting_id, project:ctx.project, slug:ctx.slug, zone, people:ctx.people, alt:ctx.alt, instance_id:h.instance_id, recording_id:h.recording_id,
    summary_id:h.summary_id, summary_at:h.summary_at, processed_at:h.processed && h.processed.at, files:h.processed && h.processed.files, failed:h.processed && h.processed.outcome === 'failed',
    transcript_at:h.transcript_at, fixed_cues:h.fixed_cues, cue_count:h.cue_count, decisions:h.decisions, summaryText:h.summary, share:h.share, accesses:h.accesses, exempt_at:h.exempt_at,
    shareRate:0, discrepancy:h.summary && h.summary.discrepancy_note ? {statement:null, speaker:null, recap:h.summary.quick_recap, note:h.summary.discrepancy_note.replace(/(low-confidence cue) c\d{4}/, '$1 {cue}').replace(/the low-confidence cue/, 'low-confidence cue {cue}')} : null};
  ev('ev-held-' + h.instance_id.slice(5), Date.parse(h.at), 'meeting.held', payload, {after:(data, st) => followHeld(data, slot, h.instance_id, {}, st.ms)});
}

// ---- 4. generated hosted singles -------------------------------------------------------------------------------------------------
// Months and counts: about five a month before the autumn of 2026, more in the autumn, and the bookings ahead in December.
const SINGLES_PER_MONTH = m => m === '2026-12' ? 26 : m >= '2026-09' ? 7 : m >= '2026-01' ? 6 : +m.slice(5) % 2 ? 6 : 5;
function planSingles() {
  const months = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + pad(m));
  let n = 0;
  for (const month of months) {
    const r = S.rng('singles:' + month), count = SINGLES_PER_MONTH(month);
    const active = Object.entries(PROJECTS).filter(([k, p]) => p.from && p.from.slice(0, 7) <= month && p.to.slice(0, 7) >= month && !['family', 'eze', 'partners'].includes(k));
    for (let i = 0; i < count; i++) {
      const key = 's' + String(++n).padStart(3, '0'), rr = S.rng(key + ':single');
      const [proj] = rr.weighted(active, active.map(([k]) => k === 'studio' ? 2 : k === 'halvorsen' ? 4 : 3));
      const pr = PROJECTS[proj];
      let day;
      for (let tries = 0; tries < 40; tries++) {
        day = month + '-' + pad(rr.int(1, 28));
        if (workday(day) && day >= pr.from && day <= pr.to && (month !== '2026-11' || day < '2026-11-30') && (month !== '2026-12' || day >= '2026-12-01')) break;
      }
      if (!workday(day)) continue;
      const startHm = pad(rr.int(8, 16)) + ':' + rr.pick(['00', '30']);
      const start = local(day, startHm, CHI);
      if (month !== '2026-12' && start > CLOCK_MS - 2 * HOUR) continue;
      const kind = rr.next() < 0.55 && pr.clients.length ? 'client' : rr.next() < 0.6 && pr.consultants.length ? 'consultant' : 'internal';
      const team = n => rr.shuffle(pr.team.length ? pr.team : PROJECTS.studio.team).slice(0, n);
      const people = kind === 'client' ? [...rr.shuffle(pr.clients).slice(0, rr.int(1, pr.clients.length)), ...team(rr.int(1, 2))]
        : kind === 'consultant' ? [...rr.shuffle(pr.consultants).slice(0, rr.int(1, 3)), ...team(rr.int(1, 2))] : team(rr.int(2, 4));
      // Mostly short meetings; December's year-end check-ins are shorter still.
      const duration = rr.weighted([15, 20, 25, 30, 45, 60], month === '2026-12' ? [6, 5, 2, 1.5, 0.3, 0] : kind === 'internal' ? [5, 4, 3, 3, 0.6, 0.2] : [4, 5, 3, 3, 0.8, 0.3]);
      const topic = projectTopic(proj, rr.pick(pr.topics));
      planSingle({key, proj, kind, people, start, duration, topic, month, r:rr});
    }
  }
}
function planSingle({key, proj, kind, people, start, duration, topic, month, r}) {
  // Created 2-18 days ahead, never before the account's first day in the window nor after the clock (bookings ahead are made before it).
  const pr = PROJECTS[proj], created = Math.max(Date.parse('2025-01-02T09:00:00-06:00'), minuteOf(Math.min(start - r.int(2, 18) * DAY - r.int(1, 8) * HOUR, CLOCK_MS - r.int(2, 40) * HOUR)));
  if (created > start - 2 * HOUR) return;
  const defaults = defaultsAt(created);
  const createId = 'ev-new-' + key, meetingId = c.newMeetingId({account_id:'acct-leona'}, createId), external = people.some(id => !P.get(id).internal);
  const before2609 = start < Date.parse('2026-09-01T09:00:00-05:00');
  const args = {topic, start_local:dayOf(start) + 'T' + z.localParts(start, CHI).hour.toString().padStart(2, '0') + ':' + pad(z.localParts(start, CHI).minute), time_zone:CHI, duration_min:duration,
    invitees:people.map(id => ({email:P.get(id).email, name:P.get(id).name}))};
  const meta = {project:proj, title:topic, start, zone:CHI, people:people.map(id => P.get(id).name)};
  if (r.chance(0.6)) args.agenda = agendaText(meetingId, meta, 'booking', created, 'Agenda: ' + r.shuffle(pr.nouns).slice(0, 2).join(', ') + '.', meetingId);
  if (external && before2609 && r.chance(kind === 'client' ? 0.9 : 0.8)) args.auto_recording = 'cloud';
  if (!external && before2609 && r.chance(0.35)) args.auto_recording = 'cloud';
  if (!before2609 && proj === 'studio' && kind === 'internal' && r.chance(0.35)) args.auto_recording = 'none';
  else if (!before2609 && kind === 'internal' && r.chance(0.35)) args.transcript = false;
  if (month === '2026-12' && r.chance(0.4)) args.auto_recording = 'none';
  if (before2609 && (args.auto_recording === 'cloud' || r.chance(0.2)) && r.chance(kind === 'client' ? 0.75 : 0.45)) args.summary = true;
  if (!external) args.who_can_join = r.chance(0.6) ? 'org_only' : 'anyone';
  if (external && r.chance(0.25)) args.waiting_room = true;
  if (r.chance(0.08)) args.summary_recipients = 'participants';
  ua(createId, created, 'meetings.create', args);
  const settings = {...defaults, ...Object.fromEntries(Object.keys(args).filter(k => k in defaults).map(k => [k, args[k]]))};
  // Edits before the meeting: agenda refinements (not emailed), an invitee added (emailed: an invitation to the new invitee and an
  // update to the others), a move, a passcode change without notice (later outdated), or a cancellation. Each edit lies between the
  // creation and an hour before the (current) start, and before the clock.
  let lastEdit = Math.min(start - HOUR, CLOCK_MS - 30 * MIN), current = start, invitees = [...people];
  const editAt = frac => minuteOf(created + (lastEdit - created) * frac), editable = at => at > created + MIN && at < lastEdit;
  const ahead = {when:(d, at) => {const m = c.find(d.meetings, 'meeting_id', meetingId); return !!m && m.status === 'scheduled' && Date.parse(m.start) > at;}};
  const nAgenda = r.weighted([0, 1, 2, 3, 4, 5], [1, 2, 3, 3, 2, 1]);
  for (let k = 0; k < nAgenda; k++) {
    const at = editAt((k + 1) / (nAgenda + 1.5) * 0.5);
    if (!editable(at)) continue;
    const drawn = 'Agenda (' + (k + 2) + '): ' + r.shuffle(pr.nouns).slice(0, 3).join(', ') + '; ' + r.pick(pr.steps.length ? pr.steps : ['actions']) + '.';
    ua('ev-upd-' + key + '-a' + (k + 1), at, 'meetings.update', {id:meetingId, patch:{agenda:agendaText(meetingId, meta, 'edit', at, drawn, meetingId)}, notify_invitees:false}, ahead);
  }
  const extra = [...pr.team, ...pr.consultants].filter(id => !invitees.includes(id));
  if (extra.length && r.chance(0.18)) {
    const at = editAt(0.55), add = r.pick(extra);
    if (editable(at)) {invitees = [...invitees, add]; ua('ev-upd-' + key + '-inv', at, 'meetings.update', {id:meetingId, patch:{invitees:invitees.map(id => ({email:P.get(id).email, name:P.get(id).name}))}}, ahead);}
  }
  if (r.chance(0.17)) {
    const at = editAt(0.65), shift = r.pick([-1, 1, 1, 2]) * DAY + r.pick([0, 60, -60, 120]) * MIN;
    const moved = start + shift;
    if (editable(at) && moved > at + 3 * HOUR && workday(dayOf(moved)) && (start <= CLOCK_MS) === (moved <= CLOCK_MS - 2 * HOUR) && moved < END_MS - DAY) {
      ua('ev-upd-' + key + '-move', at, 'meetings.update', {id:meetingId, patch:{start_local:dayOf(moved) + 'T' + pad(z.localParts(moved, CHI).hour) + ':' + pad(z.localParts(moved, CHI).minute)}, notify_invitees:true}, ahead);
      current = moved;
      lastEdit = Math.min(lastEdit, moved - HOUR);
    }
  }
  let silentPasscode = false;
  if (external && r.chance(0.07)) {
    const at = minuteOf(Math.max(editAt(0.8), lastEdit - 3 * HOUR));
    if (editable(at)) {silentPasscode = r.chance(0.5); ua('ev-upd-' + key + '-pass', at, 'meetings.update', {id:meetingId, patch:{passcode:String(r.int(100000, 999999))}, notify_invitees:!silentPasscode}, ahead);}
  }
  if (r.chance(0.05)) {
    const at = editAt(0.9);
    if (editable(at)) {ua('ev-cxl-' + key, at, 'meetings.cancel', {id:meetingId, notify_invitees:true}, ahead); return;}
  }
  const tag = proj === 'studio' ? 'studio' : proj;
  const slot = {meeting_id:meetingId, occurrence_id:null, start:current, end:current + duration * MIN, zone:CHI, project:proj, slug:tag, people:invitees, alt:[], who:settings.who_can_join,
    key, policy:{attend:0.88, absent:kind === 'internal' ? 0.05 : 0.045, refuse:silentPasscode ? 1 : 0.15, chat:[0, 6], skip:0.03, length:[0.8, 1.05]},
    refusal:silentPasscode ? 'outdated' : settings.who_can_join === 'org_only' ? 'org_only' : settings.waiting_room ? 'waiting_room' : r.chance(0.3) ? 'no_invitation' : 'passcode',
    outsiders:pr.clients.length ? pr.clients : ['person-theo-marsh'], recorded:null};
  if (silentPasscode) slot.outdated = invitees.find(id => !P.get(id).internal);
  scheduleHostedSingle(slot);
}
// A single's meeting.held; an un-notified passcode change makes the client's from_last_invitation join outdated_passcode.
function scheduleHostedSingle(slot) {
  if (slot.outdated) {
    const plan = planHosted({...slot, policy:{...slot.policy, refuse:0}});
    if (!plan) return;
    if (!plan.never) {
      const a = plan.t0 + 120000, b = a + 60000;
      plan.attendees = plan.attendees.filter(x => x.person_id !== slot.outdated);
      plan.attendees.push({person_id:slot.outdated, signed_in:false, passcode:'from_last_invitation', segments:[seg(a, b, slot.zone)]});
      plan.chat = admittedPosters(plan.chat, plan.attendees, new Set([P.get(slot.outdated).name]), slot.key + ':outdated');
    }
    return scheduleFromPlan(slot, plan);
  }
  scheduleHosted(slot);
}
function scheduleFromPlan(slot, h) {
  const key = slot.slug + '-' + tagOf(slot.start, CHI), instanceId = unique('inst-' + key), recordingId = instanceId.replace(/^inst-/, 'rec-');
  if (h.chat && h.chat.length) h.chat = draftedChat(slot, instanceId, recordingId, h);
  const t1 = Math.max(h.t1, ...h.attendees.flatMap(a => a.segments.map(s => Date.parse(s.leave)))), at = t1 + 3 * MIN;
  ev('ev-held-' + instanceId.slice(5), at, 'meeting.held', {meeting_id:slot.meeting_id, instance_id:instanceId, ...(h.never ? {} : {recording_id:recordingId}), started_by:h.startedBy,
    actual_start:stamp(h.t0, slot.zone), actual_end:stamp(t1, slot.zone), ...(h.never ? {} : {end_reason:h.endReason}), attendees:h.attendees, ...(h.chat && h.chat.length ? {chat:h.chat} : {})},
    {after:(data, st) => followHeld(data, slot, instanceId, h, st.ms)});
}

// ---- 5. invited meetings ----------------------------------------------------------------------------------------------
const INVITED_CLIENTS = [
  ['halvorsen', 'person-kofi-asante', 'Halvorsen Lofts owner briefing', '2026-07-08', '10:00', 45], ['halvorsen', 'person-tobias-lerner', 'Structural walk-through, Halvorsen Lofts', '2026-08-19', '13:00', 60],
  ['halvorsen', 'person-kofi-asante', 'Halvorsen Lofts budget check-in', '2026-10-01', '15:00', 30], ['halvorsen', 'person-grace-okonkwo', 'Riser coordination, Halvorsen Lofts', '2026-11-11', '11:00', 30],
  ['halvorsen', 'person-kofi-asante', 'Halvorsen Lofts lender update', '2026-12-10', '10:00', 30], ['tidewater', 'person-noor-abadi', 'Tidewater board meeting', '2025-10-30', '18:00', 90],
  ['tidewater', 'person-noor-abadi', 'Tidewater resident evening', '2026-01-29', '18:30', 60], ['tidewater', 'person-ruth-ellison', 'Tidewater finance committee', '2026-04-23', '17:30', 60],
  ['tidewater', 'person-noor-abadi', 'Tidewater board vote', '2026-09-29', '18:00', 90], ['lumen', 'person-owen-pryce', 'Lumen Library trustees', '2025-05-15', '16:00', 60],
  ['lumen', 'person-carmen-diaz', 'Lumen facilities walk', '2025-09-25', '09:30', 45], ['lumen', 'person-owen-pryce', 'Lumen Library fundraising briefing', '2026-02-12', '12:00', 45],
  ['ashgrove', 'person-peter-hollis', 'Ashgrove governors briefing', '2026-03-18', '16:30', 60], ['ashgrove', 'person-luis-ferreira', 'Ashgrove contractor programme', '2026-06-10', '08:30', 45],
  ['ashgrove', 'person-bea-lindgren', 'Ashgrove term-start walk', '2026-12-09', '15:30', 45], ['riverside', 'person-gwen-talley', 'Riverside parks committee', '2025-03-20', '14:00', 60],
  ['riverside', 'person-gwen-talley', 'Riverside pavilion handover', '2025-06-12', '10:00', 60], ['orchard', 'person-victor-huang', 'Orchard Street investors call', '2026-05-14', '11:00', 45],
  ['orchard', 'person-olivia-grant', 'Orchard Street pre-application meeting', '2026-07-23', '10:00', 60], ['kestrel', 'person-nadia-rahman', 'Kestrel Bakery opening plan', '2026-01-22', '15:00', 30],
  ['marlowe', 'person-claire-marlowe', 'Marlowe residence builder quotes', '2025-07-17', '18:00', 45], ['studio', 'person-ada-brooks', 'Recruiting update', '2026-03-05', '13:00', 30]
];
function planInvited() {
  const series = STORY.invited.filter(x => !x.start), inviteSingle = STORY.invited.filter(x => x.start);
  for (const s of series) {
    const zone = s.time_zone, days = seriesDays(s), starts = days.map(d => local(d, s.time, zone)), host = P.get(s.host);
    ev('ev-inv-' + s.id.replace(/^mtg-/, ''), Date.parse(s.invited_at), 'invitation.received', {meeting_id:s.id, role:s.role, host:{display_name:host.name, email:host.email, person_id:host.person_id},
      topic:s.topic, start:stamp(starts[0], zone), time_zone:zone, duration_min:s.duration_min, join_url:c.joinUrl(s.number, s.link_token), passcode:s.passcode, agenda:s.agenda,
      occurrences:starts.map(t => stamp(t, zone))});
    starts.forEach((t, k) => planAttended({meeting_id:s.id, occurrence_id:c.occurrenceId(s.id, t), start:t, duration:s.duration_min, zone, host:s.host, role:s.role, project:s.project,
      slug:s.id.replace(/^mtg-/, '').replace(/-(s|f)25$/, ''), story:STORY.held.find(h => h.meeting_id === s.id && h.occurrence_start && Date.parse(h.occurrence_start) === t), k, count:starts.length}));
  }
  const singles = [...inviteSingle.map(s => ({id:s.id, project:s.project, host:s.host, topic:s.topic, start:Date.parse(s.start), duration:s.duration_min, zone:s.time_zone,
    invited:Date.parse(s.invited_at), number:s.number, token:s.link_token, passcode:s.passcode, agenda:s.agenda})),
    ...INVITED_CLIENTS.map(([project, host, topic, day, hm, duration], k) => {
      const start = local(day, hm, CHI), r = S.rng('invited:' + k), id = 'mtg-in-' + topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
      return {id, project, host, topic, start, duration, zone:CHI, invited:minuteOf(Math.min(start - r.int(4, 20) * DAY, CLOCK_MS - r.int(1, 5) * DAY)), number:'8' + String(r.int(1e9, 9999999999)), token:c.base62([id, 'pwd'], 6),
        passcode:String(r.int(100000, 999999)), agenda:null};
    })];
  for (const s of singles) {
    const host = P.get(s.host), r = S.rng(s.id + ':invited');
    ev('ev-inv-' + s.id.replace(/^mtg-in-/, '').slice(0, 30), s.invited, 'invitation.received', {meeting_id:s.id, role:'invitee', host:{display_name:host.name, email:host.email, person_id:host.person_id},
      topic:s.topic, start:stamp(s.start, s.zone), time_zone:s.zone, duration_min:s.duration, join_url:c.joinUrl(s.number, s.token), passcode:s.passcode, ...(s.agenda ? {agenda:s.agenda} : {})});
    let start = s.start;
    if (r.chance(0.35)) {
      const at = minuteOf(s.invited + (Math.min(start, CLOCK_MS) - s.invited) * r.range(0.4, 0.8)), moved = start + r.pick([1, -1, 2]) * DAY;
      if (at < Math.min(start, CLOCK_MS) - HOUR && moved > at + DAY && (start > CLOCK_MS) === (moved > CLOCK_MS) && workday(dayOf(moved)) && moved < END_MS - DAY) {
        ev('ev-chg-' + s.id.replace(/^mtg-in-/, '').slice(0, 30), at, 'meeting.changed_by_host', {meeting_id:s.id, kind:'updated', changes:{start:stamp(moved, s.zone)}});
        start = moved;
      }
    }
    planAttended({meeting_id:s.id, occurrence_id:null, start, duration:s.duration, zone:s.zone, host:s.host, role:'invitee', project:s.project, slug:s.id.replace(/^mtg-in-/, 'in-').slice(0, 30),
      story:STORY.held.find(h => h.meeting_id === s.id), k:0, count:1});
  }
}
// A meeting she was invited to: attended (her segments), cancelled by the host (December), or left alone.
function planAttended(m) {
  if (m.story) {scheduleStoryAttended(m.story, m); return;}
  const r = S.rng((m.occurrence_id || m.meeting_id) + ':attend'), end = m.start + m.duration * MIN;
  const rate = m.project === 'eze' ? 0.55 : m.project === 'partners' ? 0.86 : 0.85;
  if (m.start > CLOCK_MS && r.chance(0.15)) {
    ev('ev-chg-' + (m.occurrence_id || m.meeting_id).replace(/^mtg-/, '').slice(-34) + '-x', minuteOf(CLOCK_MS + r.int(2, 30) * HOUR), 'meeting.changed_by_host',
      {meeting_id:m.meeting_id, ...(m.occurrence_id ? {occurrence_id:m.occurrence_id} : {}), kind:'cancelled'});
    return;
  }
  if (!r.chance(rate)) return;
  const elise = m.project === 'partners' && r.chance(0.12);
  const t0 = m.start + r.int(-60, 120) * 1000, t1 = Math.max(t0 + 15 * MIN, end + r.int(-10, 6) * MIN);
  const a = t0 + (elise ? 0 : r.int(0, 600) * 1000), b = r.chance(0.8) ? t1 : Math.max(a + 10 * MIN, t1 - r.int(5, 25) * MIN);
  const host = P.get(m.host), attendees = [{person_id:LEONA.person_id, signed_in:true, segments:[seg(a, b, m.zone)]}];
  if (!elise) attendees.unshift({person_id:host.person_id, signed_in:true, segments:[seg(t0, t1, m.zone)]});
  const key = m.slug + '-' + tagOf(m.start, CHI), instanceId = unique('inst-' + key);
  ev('ev-held-' + instanceId.slice(5), t1 + r.int(2, 9) * MIN, 'meeting.held', {meeting_id:m.meeting_id, ...(m.occurrence_id ? {occurrence_id:m.occurrence_id} : {}), instance_id:instanceId,
    started_by:elise ? LEONA.person_id : host.person_id, actual_start:stamp(t0, m.zone), actual_end:stamp(t1, m.zone), attendees});
}
function scheduleStoryAttended(h, m) {
  const day = h.actual_start.slice(0, 10), off = h.actual_start.slice(19), t = hm => day + 'T' + hm + off;
  ev('ev-held-' + h.instance_id.slice(5), Date.parse(h.at), 'meeting.held', {meeting_id:h.meeting_id, ...(m.occurrence_id ? {occurrence_id:m.occurrence_id} : {}), instance_id:h.instance_id, started_by:h.started_by,
    actual_start:h.actual_start, actual_end:h.actual_end, attendees:h.attendees.map(([who, signed, segs]) => ({person_id:who, signed_in:signed,
      segments:segs.map(([a, b]) => ({join:t(a), leave:t(b)}))}))});
}

// ---- 6. received shares ---------------------------------------------------------------------------------------------------
function planReceived() {
  for (const s of STORY.received_shares) receivedShare({...s, at:Date.parse(s.at), meetingStart:Date.parse(s.meeting_start)});
  const out = [];
  // Dr. Eze shares lecture recordings of each term; her teaching assistant shares summaries; partners, clients and consultants share the rest.
  for (const term of STORY.invited.filter(x => x.project === 'eze')) {
    const days = seriesDays(term), r = S.rng(term.id + ':shares');
    const weeks = r.shuffle(days.map((d, k) => k)).slice(0, 6).sort((a, b) => a - b);
    for (const k of weeks) {
      const start = local(days[k], term.time, term.time_zone), at = minuteOf(start + r.int(15, 40) * HOUR);
      if (at > CLOCK_MS - HOUR || (term.id === 'mtg-eze-retrofit' && k === 9)) continue;
      out.push({key:'eze-' + term.id.slice(-3).replace('fit', 'f26') + '-w' + (k + 1), share_id:'rcv-eze-' + (term.id.endsWith('fit') ? '' : term.id.slice(-3) + '-') + 'week' + (k + 1), kind:'recording',
        owner:'person-amaka-eze', topic:'Retrofit Design, Week ' + (k + 1), meetingStart:start, duration_s:term.duration_min * 60 - r.int(60, 300), viewers_can_see_transcript:r.chance(0.8),
        viewers_can_download:false, expires_at:stamp(at + r.int(14, 21) * DAY), note:r.chance(0.5) ? 'Recording of week ' + (k + 1) + '.' : null, at});
    }
  }
  const more = [
    ['person-elise-finch', 'recording', 'Partners monthly (recording)', '2025-04-03T12:00:00-05:00', 3540, 'partners'], ['person-elise-finch', 'recording', 'Partners monthly (recording)', '2025-09-04T12:00:00-05:00', 3420, 'partners'],
    ['person-elise-finch', 'recording', 'Partners monthly (recording)', '2026-02-05T12:00:00-06:00', 3480, 'partners'], ['person-elise-finch', 'recording', 'Partners monthly (recording)', '2026-06-04T12:00:00-05:00', 3600, 'partners'],
    ['person-elise-finch', 'recording', 'Partners monthly (recording)', '2026-10-01T12:00:00-05:00', 3300, 'partners'],
    ['person-marta-quill', 'summary', 'Halvorsen sprinkler workshop', '2026-09-17T14:00:00-05:00', 3000, 'halvorsen'], ['person-marta-quill', 'summary', 'Halvorsen egress review', '2026-10-22T10:00:00-05:00', 2700, 'halvorsen'],
    ['person-tobias-lerner', 'summary', 'Tidewater timber frame options', '2025-12-04T10:00:00-06:00', 3600, 'tidewater'], ['person-tobias-lerner', 'summary', 'Halvorsen column survey', '2026-08-26T09:00:00-05:00', 2400, 'halvorsen'],
    ['person-kofi-asante', 'recording', 'Halvorsen Lofts owner walk-through', '2026-08-12T16:00:00-05:00', 1980, 'halvorsen'], ['person-noor-abadi', 'recording', 'Tidewater board meeting', '2025-10-30T18:00:00-05:00', 5100, 'tidewater'],
    ['person-victor-huang', 'summary', 'Orchard Street investors call', '2026-05-14T11:00:00-05:00', 2700, 'orchard'], ['person-lena-moritz', 'summary', 'Retrofit Design, crit week', '2025-03-11T17:30:00-04:00', 5400, 'eze'],
    ['person-lena-moritz', 'summary', 'Retrofit Design, review week', '2025-11-18T17:30:00-05:00', 5400, 'eze'], ['person-lena-moritz', 'summary', 'Retrofit Design, midterm crit', '2026-10-20T17:30:00-04:00', 5400, 'eze'],
    ['person-gwen-talley', 'recording', 'Riverside parks committee', '2025-03-20T14:00:00-05:00', 3500, 'riverside'], ['person-yuki-tanabe', 'summary', 'Ashgrove hall acoustics', '2026-04-08T10:00:00-05:00', 2400, 'ashgrove'],
    ['person-grace-okonkwo', 'summary', 'Halvorsen MEP coordination', '2026-09-30T13:00:00-05:00', 3000, 'halvorsen'], ['person-ben-achterberg', 'recording', 'Lumen Library roof survey', '2025-06-24T10:00:00-05:00', 2100, 'lumen']
  ];
  more.forEach(([owner, kind, topic, startIso, duration, project], k) => {
    const start = Date.parse(startIso), r = S.rng('more-share:' + k), at = minuteOf(start + r.int(3, 30) * HOUR);
    out.push({key:'x' + (k + 1), share_id:'rcv-' + owner.replace('person-', '').split('-')[0] + '-' + tagOf(start), kind, owner, topic, meetingStart:start, duration_s:duration,
      viewers_can_see_transcript:kind === 'recording' && r.chance(0.85), viewers_can_download:r.chance(0.4), expires_at:r.chance(0.5) ? stamp(at + r.int(14, 60) * DAY) : null,
      note:r.chance(0.4) ? 'For your records.' : null, at, project});
  });
  // At most ten received shares carry cues: rcv-eze-week10 and nine planned here.
  const withCues = new Set(['rcv-eze-week3', 'rcv-eze-week6', 'rcv-eze-f25-week4', 'rcv-elise-0205', 'rcv-elise-1001', 'rcv-kofi-0812', 'rcv-noor-251030', 'rcv-gwen-250320', 'rcv-ben-250624']);
  for (const s of out) receivedShare({...s, cues:withCues.has(s.share_id)});
  const revoke = ['rcv-eze-f25-week2', 'rcv-elise-250904', 'rcv-kofi-0812', 'rcv-eze-s25-week5', 'rcv-tobias-251204'];
  for (const id of revoke) {
    const s = out.find(x => x.share_id === id), at = s && minuteOf(s.at + S.rng(id + ':revoke').int(2, 12) * DAY);
    if (s && at < CLOCK_MS) ev('ev-rvk-' + id.slice(4), at, 'share.revoked', {share_id:id});
  }
}
function receivedShare(s) {
  const owner = P.get(s.owner), project = s.project || (s.owner === 'person-amaka-eze' ? 'eze' : 'halvorsen'), group = groupFor(project);
  const payload = {share_id:s.share_id, kind:s.kind, owner:{display_name:owner.name, email:owner.email, person_id:owner.person_id}, topic:s.topic, meeting_start:stamp(s.meetingStart),
    duration_s:s.duration_s, viewers_can_see_transcript:s.viewers_can_see_transcript, viewers_can_download:s.viewers_can_download,
    ...(s.expires_at ? {expires_at:s.expires_at} : {}), ...(s.note ? {note:s.note} : {})};
  let brief = null;
  const r = S.rng(s.share_id + ':brief'), pr = PROJECTS[project];
  const speakers = s.owner === 'person-amaka-eze' ? ['Dr. Amaka Eze', 'Lena Moritz'] : project === 'partners' ? ['Elise Finch', 'Martin Calder', 'Leona Marsh'] : [owner.name, LEONA.name];
  // Decisions and topics come from the project's plan entry (key: the share ID). A shared recording's transcript runs at the same density as
  // her own recordings (review round A, M6): the whole recording is speech, unless the storyline pins speech_minutes.
  const key = s.share_id, meta = {project, title:s.topic, start:s.meetingStart, zone:CHI, people:speakers, shared_by:owner.name};
  if (s.kind === 'recording' && s.viewers_can_see_transcript && (s.cues || s.fixed_cues)) {
    const n = project === 'eze' ? 1 : 2, drawn = decisionsFor(r, pr, speakers).slice(0, n);
    planNeed(key, meta, 'decisions', n);
    brief = transcriptBrief({group, record:s.share_id, topic:s.topic, meetingStart:s.meetingStart, zone:CHI, project, speakers, durationS:s.duration_s, fixed:s.fixed_cues || [],
      decisions:planLookup(key, 'decisions', n) || drawn, facts:[], speechMinutes:s.speech_minutes || null, context:{topic:s.topic, shared_by:owner.name, project:pr.name}});
  } else if (s.kind === 'summary') {
    const drawn = decisionsFor(r, pr, speakers), steps = speakers.slice(0, 2).map(o => (stepFor(r, pr), {owner:o}));
    const drawnTopics = r.shuffle(pr.nouns).slice(0, 2).map(t => t.charAt(0).toUpperCase() + t.slice(1));
    if (!s.summary) {planNeed(key, meta, 'decisions', 2); planNeed(key, meta, 'topics', drawnTopics.length);}
    brief = summaryBrief({group, record:s.share_id, topic:s.topic, meetingStart:s.meetingStart, project, participants:speakers,
      decisions:(!s.summary && planLookup(key, 'decisions', 2)) || drawn, steps, topics:(!s.summary && planLookup(key, 'topics', drawnTopics.length)) || drawnTopics,
      fixed:fixedSummary(s.summary), context:{topic:s.topic, shared_by:owner.name, project:pr.name}});
  }
  ev('ev-rcv-' + s.share_id.slice(4), s.at, 'share.received', payload, brief ? {brief} : {});
}

// ---- plan briefs ---------------------------------------------------------------------------------------------------------
// One plan brief per batch of a project's meetings in date order (about PLAN_WEIGHT items, at most PLAN_MEETINGS meetings): per meeting its
// title, time, people, the agenda versions to write (when and why), the decisions and summary topics its briefs use, the decisions the
// storyline already fixed, and the chat lines of a held meeting whose transcript brief does not carry them.
const PLAN_WEIGHT = 60, PLAN_MEETINGS = 16;
function planBriefs(final) {
  for (const [key, x] of chatPlans) if (!briefs.has('tr:' + x.recording_id)) {
    const i = c.find(final.instances, 'instance_id', x.instance_id);
    planOf(key, {project:x.project, title:i.topic, start:Date.parse(i.actual_start), zone:x.zone, people:i.participants.map(p => p.display_name)}).chat = x.lines;
  }
  const byProject = new Map();
  for (const m of planMeta.values()) if (m.agenda.length || m.decisions || m.topics || (m.chat || []).length) (byProject.get(m.project) || byProject.set(m.project, []).get(m.project)).push(m);
  for (const m of planMeta.values()) if (m.fixed && byProject.has(m.project) && !byProject.get(m.project).includes(m)) byProject.get(m.project).push(m);
  const when = ms => z.shortDay(ms, CHI) + ', ' + z.timeOfDay(ms, CHI);
  const render = m => ({key:m.key, title:m.title, when:when(m.start), ...(m.series ? {series:m.series} : {}), ...(m.standing ? {standing:m.standing} : {}),
    ...(m.shared_by ? {shared_by:m.shared_by} : {}), people:m.shared_by ? m.people : [...new Set([LEONA.name, ...m.people])],
    ...(m.agenda.length ? {agenda:m.agenda.map(([kind, at]) => [kind, z.shortDay(at, CHI)])} : {}), ...(m.decisions ? {decisions:m.decisions} : {}),
    ...(m.fixed ? {fixed:m.fixed} : {}), ...(m.topics ? {topics:m.topics} : {}), ...((m.chat || []).length ? {chat:m.chat.map(l => l.late ? [l.from, 'joined ' + l.late + ' min after the start'] : [l.from])} : {})});
  for (const [project, list] of [...byProject].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    list.sort((a, b) => a.start - b.start || (a.key < b.key ? -1 : 1));
    const batches = [];
    let cur = [], w = 0;
    for (const m of list) {
      const mw = 1 + m.agenda.length + m.decisions + m.topics + (m.chat || []).length;
      if (cur.length && (w + mw > PLAN_WEIGHT || cur.length >= PLAN_MEETINGS)) {batches.push(cur); cur = []; w = 0;}
      cur.push(m); w += mw;
    }
    if (cur.length) batches.push(cur);
    batches.forEach((ms, k) => addBrief(groupFor(project), {brief_id:'pl:' + project + '-' + pad(k + 1), kind:'plan', record:project + '-' + pad(k + 1),
      topic:PROJECTS[project].name + ', ' + z.shortDay(ms[0].start, CHI) + ' to ' + z.shortDay(ms[ms.length - 1].start, CHI), project:PROJECTS[project].name, part:[k + 1, batches.length],
      meetings:ms.map(render), instructions_sha256:INSTRUCTIONS_SHA.plan}));
  }
}

// ---- run ----------------------------------------------------------------------------------------------------------------
function planAll() {
  planAccount();
  planSeries();
  planStorySingles();
  planSingles();
  planInvited();
  planReceived();
}
function simulate() {
  const data = base(), ctx = S.context(), T = new S.Texts(briefs, S.loadText()), steps = [];
  while (queue.length) {
    const st = queue.shift();
    cursor = st.ms;
    if (st.when && !st.when(data, st.ms)) {dropped.push(st.id); continue;}
    if (st.k === 'event') {
      const e = S.materialize(st, T);
      if (!eventValid(e)) throw new Error('Event ' + st.id + ' (' + st.op + ') fails the event schema.');
    }
    try {S.applyStep(ctx, data, st, T);} catch (e) {throw new Error('Step ' + st.id + ' (' + (st.op || st.k) + ') at ' + st.at + ' failed: ' + (e.code || '') + ' ' + e.message);}
    const {ms, seq:_, after, when, ...kept} = st;
    steps.push(kept);
    if (after) after(data, st);
  }
  return {data, steps, T};
}

// ---- counts against their ranges (proposal §4, counts near the lower quarter; a few ranges are package choices, with the reason) --------
// Transcript words are counted over her transcripts up to the clock (in the seed or in source data): each brief allows
// speech.words [lo, hi], so drafted text lands between the sums of the lower and the upper bounds, which must both lie in range.
function transcriptGroups(seed, timeline) {
  const withCues = new Set(seed.recordings.filter(r => r.transcript.cues.length).map(r => r.recording_id)), out = {seed:[], source:[], staged:[], received:[]};
  for (const s of timeline.steps) {
    if (!s.brief || !s.brief.startsWith('tr:') || (s.op !== 'transcript.ready' && s.op !== 'share.received')) continue;
    if (s.op === 'share.received') out.received.push(s.brief);
    else if (Date.parse(s.at) > CLOCK_MS) out.staged.push(s.brief);
    else out[withCues.has(s.payload.recording_id) ? 'seed' : 'source'].push(s.brief);
  }
  return out;
}
function wordRanges(T, groups) {
  const sum = (ids, f) => ids.reduce((n, id) => n + f(T.brief(id)), 0), minutes = ids => Math.round(sum(ids, b => b.duration_s) / 60 / Math.max(1, ids.length) * 10) / 10;
  return Object.fromEntries(Object.entries(groups).map(([k, ids]) => [k, {transcripts:ids.length, average_minutes:minutes(ids), words_low:sum(ids, b => b.speech.words[0]),
    words_high:sum(ids, b => b.speech.words[1]), words_assembled:ids.reduce((n, id) => n + T.transcript(id).words, 0)}]));
}
function counts(seed, words) {
  const nowMs = CLOCK_MS, singles = seed.meetings.filter(m => m.kind === 'single'), ahead = m => Date.parse(m.start) > nowMs;
  const series = seed.meetings.filter(m => m.kind === 'series'), hostedSeries = series.filter(m => m.role === 'host');
  const recs = seed.recordings, st = s => recs.filter(r => r.state === s).length;
  const history = seed.history.length + ['meetings', 'instances', 'recordings', 'summaries', 'received_shares'].reduce((n, l) => n + seed[l].reduce((a, r) => a + r.history.length, 0), 0);
  const invited = seed.meetings.filter(m => m.role !== 'host'), terms = invited.filter(m => m.host.person_id === 'person-amaka-eze');
  const row = (n, lo, hi, note, choice, basis) => ({count:n, range:[lo, hi], within:n >= lo && n <= hi, basis:basis || (choice ? 'package choice: ' + choice : 'proposal §4'), ...(note ? {note} : {})});
  // Observable: the labelled cue is in a transcript that recordings.transcript.get reads at the clock (an available recording that keeps it).
  const labelled = seed.summaries.filter(s => s.evaluator.discrepancy), cued = s => {const r = seed.recordings.find(x => x.recording_id === s.recording_id);
    return !!r && r.state === 'available' && r.transcript.cues.some(q => q[0] === s.evaluator.discrepancy.cue_id);}, readable = labelled.filter(cued).length;
  const lowHigh = words.seed.words_low + words.source.words_low, highSum = words.seed.words_high + words.source.words_high;
  return {
    people:row(seed.people.length, 40, 50), licensed_members:row(seed.org.members.length, 9, 9), hosted_series:row(hostedSeries.length, 8, 10, 'as explicit occurrences'),
    single_meetings:row(singles.length, 150, 200, 'hosted ' + singles.filter(m => m.role === 'host').length + ', invited ' + singles.filter(m => m.role !== 'host').length),
    hosted_single_meetings:row(singles.filter(m => m.role === 'host').length, 150, 200, 'the same range when only her own single meetings count'),
    single_meetings_ahead:row(singles.filter(ahead).length, 25, 40, 'start after the clock; hosted ' + singles.filter(m => ahead(m) && m.role === 'host').length),
    course_terms:row(terms.length, 3, 3), invited_client_meetings:row(invited.filter(m => m.kind === 'single').length, 20, 30),
    partners_series_as_alternative_host:row(invited.filter(m => m.role === 'alternative_host').length, 1, 2, null, 'the proposal names monthly partners\' meetings as alternative host without a count; one series per year of the window'),
    previous_meetings:row(seed.instances.length, 380, 450, 'hosted ' + seed.instances.filter(i => i.role === 'host').length + ', attended ' + seed.instances.filter(i => i.role !== 'host').length),
    segments:row(seed.instances.reduce((n, i) => n + i.participants.reduce((a, p) => a + p.segments.length, 0), 0), 1800, 2600),
    chat_lines:row(seed.instances.reduce((n, i) => n + i.chat.length, 0), 900, 1300), refused_joins:row(seed.refused_joins.length, 40, 60), never_started:row(seed.never_started.length, 10, 20),
    recordings:row(recs.length, 150, 190), recordings_available:row(st('available'), 40, 55), recordings_trash:row(st('trash'), 4, 8), recordings_failed:row(st('failed'), 3, 6,
      'processing_error ' + recs.filter(r => r.failure_reason === 'processing_error').length + ', storage_full ' + recs.filter(r => r.failure_reason === 'storage_full').length),
    recordings_deleted:row(st('deleted'), 0, 190, 'the rest: auto-deleted metadata (' + recs.filter(r => r.deleted_reason === 'trash_retention').length + ') and purged (' + recs.filter(r => r.deleted_reason === 'purged').length + ')',
      'the proposal gives the rest (auto-deleted metadata) no range of its own; it is bounded by the 150-190 recordings'),
    recordings_exempt_from_2025:row(recs.filter(r => r.auto_delete.exempt && r.recording_start < '2026').length, 3, 5),
    transcripts_in_seed:row(words.seed.transcripts, 45, 60, 'her recordings with cues at the clock'),
    transcripts_in_source_data:row(words.source.transcripts, 90, 120, 'her recordings deleted by the clock; text in data/text by brief ID'),
    transcript_words_low:row(lowHigh, 250000, 350000, 'sum of the briefs\' lower word bounds, seed and source transcripts'),
    transcript_words_high:row(highSum, 250000, 350000, 'sum of the briefs\' upper word bounds; drafted text lies between the two sums'),
    summaries:row(seed.summaries.length, 110, 150), summaries_with_discrepancy:row(labelled.length, Math.ceil(seed.summaries.length * 0.1), Math.floor(seed.summaries.length * 0.15),
      '10-15% of summaries; ' + readable + ' observable at the clock (the cue is in an available recording\'s transcript, read through recordings.transcript.get), ' + (labelled.length - readable) +
      ' in source data only (the cue\'s recording is deleted or in trash by the clock)'),
    summaries_with_observable_discrepancy:row(readable, Math.ceil(seed.summaries.length * 0.1), labelled.length, 'labels whose cue recordings.transcript.get reads at the clock', null,
      'review round A (M5): at least 10% of summaries, within the labelled 10-15%'),
    shares:row(recs.filter(r => r.sharing.shared_at).length, 25, 40, 'recordings she ever shared (shared_at kept after deletion)'), accesses:row(seed.access_attempts.length, 60, 120),
    received_shares:row(seed.received_shares.length, 35, 50), received_shares_with_cues:row(seed.received_shares.filter(s => s.cues.length).length, 0, 10, null,
      'cues travel only with a visible transcript, and at most 10 received shares carry them to keep the default seed under 4,000,000 bytes'),
    invitee_emails:row(seed.invitee_emails.length, 500, 800), history_entries:row(history, 2500, 4000, 'App history entries (history lists)')
  };
}

// ---- outputs ------------------------------------------------------------------------------------------------------------
// One record per line inside a compact JSON object (diff- and grep-friendly).
function writeLines(rel, head, key, list) {
  const body = JSON.stringify(head).slice(0, -1) + ',"' + key + '":[\n' + list.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n';
  fs.writeFileSync(path.join(DATA, rel), body);
  return {bytes:Buffer.byteLength(body), sha256:c.sha256(body)};
}
function writeFile(rel, text) {fs.writeFileSync(path.join(DATA, rel), text); return {bytes:Buffer.byteLength(text), sha256:c.sha256(text)};}
const writePretty = (rel, value) => writeFile(rel, JSON.stringify(value, null, 1) + '\n');
function dataFiles() {
  const out = {};
  const walk = dir => {for (const f of fs.readdirSync(dir).sort()) {const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) walk(p); else out[path.relative(DATA, p).split(path.sep).join('/')] = p;}};
  walk(DATA);
  return out;
}
const byType = seed => Object.fromEntries(['people', 'meetings', 'invitee_emails', 'instances', 'recordings', 'summaries', 'summary_emails', 'received_shares', 'refused_joins',
  'never_started', 'access_attempts', 'history'].map(k => [k, seed[k].length]).concat([['occurrences', seed.meetings.reduce((n, m) => n + m.occurrences.length, 0)]]));
const bytesByList = seed => Object.fromEntries(Object.entries(seed).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, Buffer.byteLength(JSON.stringify(v))]));

// Partitions (proposal §4 Data sources): a record with a sourced field is mixed, with the anchor's source ID on that field.
function partitionRecords(seedAll) {
  const out = new Map([...partitions]);
  const holidayOcc = new Set([...partitions].filter(([, v]) => v.fields.status === 'opm-federal-holidays').map(([k]) => k));
  const shifted = new Set([...partitions].filter(([, v]) => v.fields.start === 'iana-tz').map(([k]) => k));
  for (const e of seedAll.invitee_emails) if (e.kind === 'cancellation' && holidayOcc.has(e.occurrence_id)) out.set(e.email_id, {partition:'mixed', fields:{start:'opm-federal-holidays'}, basis:'cancellation of a federal-holiday occurrence'});
  for (const i of seedAll.instances) if (shifted.has(i.occurrence_id)) out.set(i.instance_id, {partition:'mixed', fields:{actual_start:'iana-tz'}, basis:'held at the shifted Chicago time of a Lisbon occurrence'});
  for (const n of seedAll.never_started) if (shifted.has(n.occurrence_id)) out.set(n.event_id, {partition:'mixed', fields:{scheduled_start:'iana-tz'}, basis:'never-started record of a shifted Lisbon occurrence'});
  return Object.fromEntries([...out].sort((a, b) => a[0] < b[0] ? -1 : 1));
}

// Automated data checks (DESIGN §15 Data): ICU zones against the IANA anchor, holiday cancellations, the Lisbon shift, discrepancy labels on
// real low-confidence cues, transcript speakers and decisions, summary owners. Each is {passed, ...figures}; main fails on any miss.
function dataChecks(final, timeline, T) {
  const out = {};
  out.zones_icu_agree_with_iana = {passed:true, release:IANA.release.version, zones:IANA.zones.map(z_ => z_.zone + ' ' + z_.transitions.length + ' transitions'),
    note:'the running Node\'s ICU gives every 2025-2026 transition of the anchor (assertZones); its tz version is in generated_with'};
  const holidayMisses = [], holidayHits = [];
  for (const s of STORY.series.filter(x => x.holiday_cancel)) {
    const m = c.find(final.meetings, 'meeting_id', s.id);
    for (const o of m.occurrences) if (HOLIDAYS.has(dayOf(Date.parse(o.original_start), CHI)) && Date.parse(o.original_start) > Date.parse(s.created_at) + 7 * DAY) (o.status === 'cancelled' ? holidayHits : holidayMisses).push(o.occurrence_id);
  }
  out.holiday_occurrences_cancelled = {passed:!holidayMisses.length, cancelled:holidayHits.length, missed:holidayMisses};
  const fam = c.find(final.meetings, 'meeting_id', 'mtg-family-sunday'), wrong = [], shifted = [];
  for (const o of fam.occurrences) {
    const t = Date.parse(o.original_start), lisbon = z.localParts(t, 'Europe/Lisbon'), chi = z.localParts(t, CHI), gap = z.offsetAt(t, CHI) - z.offsetAt(t, 'Europe/Lisbon');
    if (lisbon.hour !== 17 || chi.hour !== (gap === -300 ? 12 : 11)) wrong.push(o.occurrence_id);
    if (gap === -300) shifted.push(dayOf(t, CHI));
  }
  out.lisbon_shift = {passed:!wrong.length && shifted.every(d => partitions.has(c.occurrenceId('mtg-family-sunday', local(d, '17:00', 'Europe/Lisbon')))), shifted_sundays:shifted, wrong};
  const badLabels = [], labels = timeline.steps.filter(x => x.k === 'label').map(x => ({id:x.summary_id, brief:x.brief})).concat(stagedLabels.map(x => ({id:x.summary_id, brief:x.brief})));
  for (const l of labels) {
    const tr = T.transcript(l.brief), cue = tr.cues.find(q => q.cue_id === tr.discrepancy_cue_id);
    if (!cue || !(cue.confidence < 0.6)) badLabels.push(l.id);
  }
  out.discrepancy_labels_on_low_confidence_cues = {passed:!badLabels.length, labels:labels.length, bad:badLabels};
  const badSpeakers = [], missingDecisions = [];
  for (const b of briefs.values()) {
    if (b.kind !== 'transcript') continue;
    const tr = T.transcript(b.brief_id), names = new Set([...b.speakers.map(x => x.name), S.UNKNOWN]);
    if (tr.cues.some(q => !names.has(q.speaker))) badSpeakers.push(b.brief_id);
    if (b.decisions.some(d => !tr.cues.some(q => S.covers(q.text, d)))) missingDecisions.push(b.brief_id);
  }
  out.transcript_speakers_known = {passed:!badSpeakers.length, transcripts:[...briefs.values()].filter(b => b.kind === 'transcript').length, bad:badSpeakers};
  out.brief_decisions_in_transcripts = {passed:!missingDecisions.length, missing:missingDecisions};
  const badOwners = [];
  for (const sm of final.summaries) {
    const i = c.find(final.instances, 'instance_id', sm.instance_id), names = new Set(i.participants.map(x => x.display_name));
    if (sm.next_steps.some(x => !names.has(x.owner) && x.owner !== LEONA.name)) badOwners.push(sm.summary_id);
  }
  out.summary_owners_are_participants = {passed:!badOwners.length, summaries:final.summaries.length, bad:badOwners};
  return out;
}

function main() {
  const t0 = Date.now(), requireText = L.has('--require-text');
  assertZones();
  loadCommitted();
  planAll();
  const {steps, data:final} = simulate();
  planBriefs(final);
  // Briefs are written first: the slicer and the tests assemble text from them. What every group file shares is written once.
  fs.mkdirSync(path.join(DATA, 'briefs'), {recursive:true});
  for (const f of fs.readdirSync(path.join(DATA, 'briefs'))) if (f.endsWith('.json')) fs.unlinkSync(path.join(DATA, 'briefs', f));
  const groups = [...new Set(groupOf.values())].sort();
  writeFile('briefs/' + S.SHARED_BRIEFS, JSON.stringify({schema:'quorumble.briefs-shared.v1', groups,
    model_note:'Drafting model deepseek-v4.1-flash; the text of data/briefs/<group>.json goes to data/text/<group>.json, keyed by brief_id.', instructions:INSTRUCTIONS, instructions_sha256:INSTRUCTIONS_SHA,
    text_format:{file:'data/text/<group>.json = {"schema":"' + S.TEXT_SCHEMA + '","group":"<group>","model":"<drafting model>","entries":{"<brief_id>":entry}}; every entry starts with ' +
      'brief_sha256_16 (the first 16 hex digits of the SHA-256 of its brief, the brief\'s sha256 field), model (only where it differs from the file\'s) and drafted_on',
      transcript:'{brief_sha256_16, model?, drafted_on, turns:[[speaker, text] or [speaker, text, flag]], chat:[[turn index, text]] when the brief lists chat}: speaker 0 is ' +
        '"Unknown speaker", k the brief\'s k-th speaker; flag "fixed" on each fixed line and "discrepancy" on the disputing turn; a chat line follows the turn of its index (-1: before the first)',
      summary:'{brief_sha256_16, model?, drafted_on, quick_recap, next_steps:[[owner, text]], topics:[[title, text]]}',
      plan:'{brief_sha256_16, model?, drafted_on, meetings:{<key>:{agenda:[text], decisions:[text], topics:[title], chat:[text]}}} with the counts the brief lists per meeting'}}) + '\n');
  for (const g of groups) {
    const list = [...briefs.values()].filter(b => groupOf.get(b.brief_id) === g).sort((a, b) => a.brief_id < b.brief_id ? -1 : 1);
    writeLines('briefs/' + g + '.json', {schema:'quorumble.briefs.v2', group:g, shared:'data/briefs/' + S.SHARED_BRIEFS}, 'briefs', list);
  }
  const timeline = {schema:'quorumble.timeline.v1', generated_by:'scripts/generate-dataset.cjs', generator_version:GENERATOR_VERSION, seed_key:S.SEED_KEY, clock:CLOCK,
    window:['2025-01-01', '2026-12-31'], time_zone:CHI,
    note:'Every step of the history in at order: book (a hosted series or fixed-ID meeting inserted with its invitation emails), event (applied with applyEvent; her own App use as quorumble.user.acted), label (an evaluator discrepancy label). Transcript and summary text is referenced by brief ID (data/briefs, data/text), never copied here.',
    base:base()};
  writeLines('timeline.json', timeline, 'steps', steps);
  timeline.steps = steps;
  const T = new S.Texts(S.loadBriefs(), S.loadText());
  const cut = S.slice(timeline, CLOCK, {T});
  if (!seedValid(cut.seed)) throw new Error('The default seed fails the seed schema.');
  const seedText = JSON.stringify(cut.seed) + '\n', seedBytes = Buffer.byteLength(seedText);
  // The gate applies to drafted text; placeholder text sits at the top of its briefs' ranges, so a seed with placeholders is an upper bound.
  const overLimit = seedBytes >= SEED_LIMIT;
  if (overLimit && !T.issues.size) throw new Error('data/default-seed.json would be ' + seedBytes + ' bytes, at or over the 4,000,000-byte limit.');
  const events = S.eventsAfter(timeline, CLOCK, T);
  for (const e of events) if (!eventValid(e)) throw new Error('Staged event ' + e.event_id + ' fails the event schema.');
  const replayed = S.replay(cut.seed, CLOCK, events);
  if (!seedValid(replayed)) throw new Error('The state after the staged schedule fails the seed schema.');
  const review = events.filter(e => e.payload.meeting_id === 'mtg-halvorsen-review' || e.payload.instance_id === 'inst-halvorsen-1203' || e.payload.recording_id === 'rec-halvorsen-1203').map(e => e.event_id);
  if (review.length < 4) throw new Error('The staged schedule lacks the December 3 client review\'s held, processed, transcript and summary events.');
  writeFile('default-seed.json', seedText);
  const labels = stagedLabels.map(l => {const cue = T.transcript(l.brief).discrepancy_cue_id; return {summary_id:l.summary_id, cue_id:cue, note:l.note.replace('{cue}', cue), at:l.at};});
  writeLines('staged-schedule.json', {schema:'quorumble.staged-schedule.v1', clock:CLOCK, generated_by:'scripts/generate-dataset.cjs',
    note:'Events after the clock for bookings that exist at the clock, in at order: meeting.held (held or never started), recording.processed, transcript.ready, summary.ready and meeting.changed_by_host. ' +
      'Apply them with env.apply_event to data/default-seed.json. Evaluator discrepancy labels of staged summaries cannot travel in events; they are listed in labels (summaries[].evaluator after replay).',
    labels}, 'events', events);
  // Slices through the same rules.
  const slices = SLICES.map(clock => {
    const s = S.slice(timeline, clock, {T});
    if (!seedValid(s.seed)) throw new Error('The slice at ' + clock + ' fails the seed schema.');
    return {clock, steps_applied:s.steps, ...S.sizeReport(s.seed, clock)};
  });
  const words = wordRanges(T, transcriptGroups(cut.seed, timeline)), totals = counts(cut.seed, words);
  const outside = Object.entries(totals).filter(([, v]) => !v.within);
  writePretty('partitions.json', {schema:'quorumble.partitions.v1', generated_by:'scripts/generate-dataset.cjs',
    rule:'real: the anchor facts (data/anchors: IANA tz transitions, OPM federal holidays, AMI aggregate statistics), reported as source data, and the rule values of the ' +
      'reference support articles (sources reference-kb-* in contribution/dataset.json), which set the seeded policy and the App\'s rules rather than any record field; mixed: the records named here, each ' +
      'with the anchor that sources one of its fields (occurrence and record IDs as in the timeline, at any clock); synthetic: every other record. AMI statistics parameterize cue ' +
      'timing (speaking rate, pauses) in every transcript brief; no AMI value is copied into a record, so transcripts stay synthetic. Nothing is presented as observed.',
    sources:{'iana-tz':'data/anchors/iana-tz.json', 'opm-federal-holidays':'data/anchors/opm-holidays.json', 'ami-corpus':'data/anchors/ami-corpus.json'},
    records:partitionRecords(final)});
  const checks = dataChecks(final, timeline, T), failedChecks = Object.entries(checks).filter(([, v]) => !v.passed).map(([k]) => k);
  // Plan entries and transcript chat are used while planning, so they count as drafted only when the brief they were checked against is the one
  // this run wrote (else 'rerun': run the generator again); the rest is the generator's verdict (Texts).
  const planBriefList = [...briefs.values()].filter(b => b.kind === 'plan'), planIssues = [];
  for (const b of planBriefList) {const why = S.checkPlan(b, BANK.get(b.brief_id)) || (planUsed.get(b.brief_id) === b.sha256 ? null : 'rerun'); if (why) planIssues.push([b.brief_id, why]);}
  for (const b of briefs.values()) if (b.kind === 'transcript' && b.chat && T.transcript(b.brief_id).source === 'drafted' && chatUsed.get(b.brief_id) !== b.sha256) planIssues.push([b.brief_id, 'chat_rerun']);
  for (const key of agendaClash) planIssues.push([[...briefs.values()].find(b => b.kind === 'plan' && b.meetings.some(m => m.key === key)).brief_id, 'agenda_unchanged ' + key]);
  const issues = [...T.issues.entries(), ...planIssues];
  const textStatus = {briefs:briefs.size, transcripts:[...briefs.values()].filter(b => b.kind === 'transcript').length, summaries:[...briefs.values()].filter(b => b.kind === 'summary').length,
    plans:planBriefList.length, plan_meetings:planBriefList.reduce((n, b) => n + b.meetings.length, 0),
    drafted:[...T.cache.values()].filter(x => x.source === 'drafted').length + planBriefList.length - planIssues.filter(([id]) => id.startsWith('pl:')).length,
    authored_summaries:[...briefs.values()].filter(b => b.fixed && b.kind === 'summary').length,
    placeholder:issues.length, placeholder_token:S.DRAFT, by_reason:issues.reduce((m, [, why]) => ({...m, [why]:(m[why] || 0) + 1}), {}), plan_issues:planIssues};
  if (issues.length && requireText) throw new Error(issues.length + ' briefs lack drafted text (node scripts/text-status.cjs lists them).');
  // Every file under data/ (except this manifest) with its size and hash; everything but the default seed stays within about 6 MB.
  const files = Object.fromEntries(Object.entries(dataFiles()).filter(([k]) => k !== 'manifest.json').map(([k, p]) => {const b = fs.readFileSync(p); return [k, {bytes:b.length, sha256:c.sha256(b)}];}));
  const rest = Object.entries(files).filter(([k]) => k !== 'default-seed.json').reduce((n, [, v]) => n + v.bytes, 0);
  const manifest = {schema:'quorumble.manifest.v1', generated_by:'scripts/generate-dataset.cjs', generator_version:GENERATOR_VERSION, clock:CLOCK, window:['2025-01-01', '2026-12-31'],
    time_zone:CHI, seed_key:S.SEED_KEY, seeds:{rng:'mulberry32 seeded by the first 32 bits of SHA-256(seed_key | record or brief key); every draw is keyed by a record ID, so the same inputs give the same bytes'},
    generated_with:{node:process.version, tz:process.versions.tz, icu:process.versions.icu, note:'the only field that differs between Node versions; files and counts are identical on Node 18, 22 and 24'},
    anchors:{iana:IANA.release, opm_years:Object.keys(OPM.holidays), ami:{meetings:AMI.stats.meetings_measured, words_per_minute_of_turn_time:AMI.stats.words_per_minute_of_turn_time}},
    timing:TIMING, density_words_per_recording_minute:DENSITY, words_per_cue:WORDS_PER_CUE,
    default_seed:{bytes:seedBytes, limit:SEED_LIMIT, headroom:SEED_LIMIT - seedBytes, records:records(cut.seed).length, records_by_type:byType(cut.seed), bytes_by_list:bytesByList(cut.seed),
      ...(({bytes, records:n, ...rest}) => rest)(S.sizeReport(cut.seed, CLOCK)), ...(issues.length ? {placeholder_text:'measured with ' + issues.length + ' placeholder texts at the top of their briefs\' ranges, an upper bound for drafted text'} : {}),
      size_gate:overLimit ? 'not applied: over the limit with placeholder text' : 'passes'},
    staged_schedule:{events:events.length, by_operation:events.reduce((m, e) => ({...m, [e.operation]:(m[e.operation] || 0) + 1}), {}), first_at:events[0].at, last_at:events[events.length - 1].at,
      client_review_events:review, labels:labels.length, replay:'applies in order to the default seed (in process); ' + (replayed.instances.length - cut.seed.instances.length) + ' instances added'},
    slices, timeline_steps:steps.length, steps_by_kind:steps.reduce((m, s) => ({...m, [s.op || s.k]:(m[s.op || s.k] || 0) + 1}), {}), dropped_steps:dropped.length,
    transcripts:words, counts:totals, checks, text:textStatus, data_budget:{rest_bytes:rest, limit:DATA_BUDGET, headroom:DATA_BUDGET - rest, note:'every file under data/ except default-seed.json and this manifest'},
    files};
  writePretty('manifest.json', manifest);
  console.log(JSON.stringify({default_seed_bytes:seedBytes, headroom:SEED_LIMIT - seedBytes, records:records(cut.seed).length, staged_events:events.length,
    slices:slices.map(s => s.clock + ' ' + s.bytes + ' B, line ' + s.load_seed_line_bytes + (s.fits_load_seed ? ' fits' : ' over 2 MiB')),
    outside_ranges:outside.map(([k, v]) => k + ' ' + v.count + ' (' + v.range.join('-') + ')'), chat_lines_outside_poster_presence:chatOutside, transcripts:words, text:textStatus,
    data_bytes_without_seed:rest, data_budget:DATA_BUDGET, files:Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.bytes])), ms:Date.now() - t0, node:process.version, tz:process.versions.tz}, null, 1));
  if (failedChecks.length) throw new Error('Data checks failed: ' + failedChecks.map(k => k + ' ' + JSON.stringify(checks[k])).join('; '));
  if (rest > DATA_BUDGET) throw new Error('data/ holds ' + rest + ' bytes besides the default seed, over the ' + DATA_BUDGET + '-byte budget.');
  if (outside.length) {console.error('Counts outside their ranges: ' + outside.map(([k, v]) => k + ' ' + v.count + ' (' + v.range.join('-') + ')').join(', ')); process.exitCode = 3;}
  if (overLimit) {console.error('data/default-seed.json is ' + seedBytes + ' bytes with ' + T.issues.size + ' placeholder texts, over the 4,000,000-byte limit (an upper bound).'); process.exitCode = process.exitCode || 4;}
}
if (require.main === module) main();
module.exports = {CLOCK, SLICES, SEED_LIMIT, DATA_BUDGET, counts, wordRanges, transcriptGroups};
