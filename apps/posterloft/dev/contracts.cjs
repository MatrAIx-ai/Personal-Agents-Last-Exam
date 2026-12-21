'use strict';
// Single source of the Posterloft contract: record shapes, Agent tools and Infra events.
// dev/generate-contracts.cjs writes tools.json and schemas/{seed,events}.schema.json from this
// file. Every schema is inlined (no file $ref) so an MCP client can read tools/list on its own.
// Only keywords of the runtime's JSON Schema subset are used.

const C = require('../src/constants.cjs');
const {APP} = C;

// ---------------------------------------------------------------- schema helpers
const str = (min = 1, max = 200) => ({type: 'string', minLength: min, maxLength: max});
const int = (minimum, maximum) => (maximum === undefined ? {type: 'integer', minimum} : {type: 'integer', minimum, maximum});
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems = 2000, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const oneOfValues = (...values) => ({enum: values});
const optional = properties => obj(properties, []);

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const DATETIME = {type: 'string', format: 'date-time'};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const OFFSET = {type: 'string', pattern: '^[+-]\\d{2}:\\d{2}$'};
const SHA256 = {type: 'string', pattern: '^[a-f0-9]{64}$'};
const BOOL = {type: 'boolean'};
const REVISION = int(1, 100000);
const BOARD = str(1, 20);
const TOPIC = {type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$'};

const PAPER_TYPE = oneOfValues(...C.PAPER_TYPES);
const POLICY_TYPE = oneOfValues(...C.PAPER_TYPES, 'all');
const FORMAT = oneOfValues(...C.FORMATS);
const SESSION_KIND = oneOfValues(...C.SESSION_KINDS);
const FILE_KIND = oneOfValues(...C.FILE_KINDS);
const REQUIREMENT = oneOfValues(...C.REQUIREMENTS);
const DEADLINE = oneOfValues(...C.DEADLINES);
const MODE = oneOfValues(...C.REGISTRATION_MODES);
const GROUPING = oneOfValues(...C.GROUPINGS);
const MIME = oneOfValues(...new Set(Object.values(C.FILE_TYPES).flat()));
const REF_TYPES = ['edition', 'paper', 'presentation', 'session', 'request', 'deliverable'];

// ---------------------------------------------------------------- conference records
const edition = obj({
  id: ID, series: str(1, 80), name: str(1, 120), city: str(1, 80), venue: str(0, 120),
  // Times are stored in UTC. The edition's local time comes from this table, not from the host.
  timezone: str(1, 60), utc_offsets: arr(obj({from: DATETIME, offset: OFFSET}), 40, {minItems: 1}),
  starts_on: DATE, ends_on: DATE,
  deadlines: obj(Object.fromEntries(C.DEADLINES.map(name => [name, DATETIME]))),
  max_file_bytes: int(1, C.MAX_FILE_BYTES),
});
const room = obj({id: ID, edition_id: ID, name: str(1, 80)});
// The boards a poster session has: prefix + number, zero-padded to `width` ("DC-" 1..24 width 2 gives DC-01 to DC-24).
const boardRange = obj({prefix: str(0, 10), first: int(1, 9999), last: int(1, 9999), width: int(1, 4)});
const session = obj({id: ID, edition_id: ID, kind: SESSION_KIND, title: str(1, 160), room_id: ID, start: DATETIME, end: DATETIME, boards: arr(boardRange, 8)});
const person = obj({id: ID, name: str(1, 120), affiliation: str(0, 160)});
const registration = obj({edition_id: ID, person_id: ID, mode: MODE});
const presenterChange = obj({at: DATETIME, from_person_id: ID, to_person_id: ID, by_person_id: ID, note: str(0, 1000), revision: REVISION});
const paper = obj({
  id: ID, edition_id: ID, number: str(1, 20), title: str(1, 300), abstract: str(0, 2000), track: str(0, 80), type: PAPER_TYPE,
  author_ids: arr(ID, 30, {minItems: 1, uniqueItems: true}), presenter_id: ID,
  status: oneOfValues('accepted', 'withdrawn'), withdrawn_in_revision: nullable(REVISION),
  presenter_history: arr(presenterChange, 100),
});
// A talk has its own time inside its session; a poster stands for the whole session and has a board.
const slotFields = {session_id: ID, board: nullable(BOARD), start: nullable(DATETIME), end: nullable(DATETIME)};
const presentation = obj({
  id: ID, paper_id: ID, format: FORMAT,
  session_id: nullable(ID), board: nullable(BOARD), start: nullable(DATETIME), end: nullable(DATETIME),
  previous_slots: arr(obj({...slotFields, replaced_in_revision: REVISION}), C.MAX_PREVIOUS_SLOTS),
});
const fileRule = obj(Object.fromEntries(C.FILE_KINDS.map(kind => [kind, REQUIREMENT])));
// A rule's content depends on its topic. The App itself reads `files` (the checklist) and nothing else.
const rule = optional({
  text: str(1, 2000), width_cm: int(1, 1000), height_cm: int(1, 1000), orientation: oneOfValues('portrait', 'landscape'),
  files: fileRule, virtual_files: fileRule,
});
const policy = obj({
  id: ID, edition_id: ID, topic: TOPIC, presentation_type: POLICY_TYPE, version: int(1, 999), title: str(1, 120),
  effective_at: DATETIME, published_at: DATETIME, rule,
});
const moveRecord = obj({presentation_id: ID, from: nullable(obj(slotFields)), to: obj(slotFields)});
const revision = obj({edition_id: ID, number: REVISION, published_at: DATETIME, note: str(0, 400), moves: arr(moveRecord, 2000), withdrawals: arr(ID, 2000)});
const announcement = obj({id: ID, edition_id: ID, kind: oneOfValues('general', 'deadline', 'policy'), title: str(1, 200), body: str(1, 4000), published_at: DATETIME});

// ---------------------------------------------------------------- account records
const star = obj({target_type: oneOfValues('paper', 'session'), target_id: ID, starred_at: DATETIME, revision: REVISION});
const acknowledged = obj({edition_id: ID, revision: REVISION, at: DATETIME});
const fileVersion = obj({
  n: int(1, C.MAX_VERSIONS), filename: str(1, 160), mime_type: MIME, size_bytes: int(1, C.MAX_FILE_BYTES), sha256: SHA256,
  uploaded_at: DATETIME, withdrawn_at: nullable(DATETIME),
});
const deliverable = obj({id: ID, paper_id: ID, kind: FILE_KIND, versions: arr(fileVersion, C.MAX_VERSIONS)});
const travel = obj({direction: oneOfValues('arrival', 'departure'), time: DATETIME});
const request = obj({
  id: ID, edition_id: ID, presentation_id: ID, target_session_id: ID, reason: oneOfValues(...C.REQUEST_REASONS), travel: nullable(travel),
  status: oneOfValues('pending', 'approved', 'declined', 'withdrawn', 'superseded'), decline_reason: nullable(oneOfValues(...C.DECLINE_REASONS)),
  filed_at: DATETIME, decided_at: nullable(DATETIME), decided_in_revision: nullable(REVISION),
});
// What agenda.export_ics hands out. Kept so a UID's SEQUENCE only ever rises; reads format it.
const calendarEntry = obj({
  grouping: GROUPING, key: str(1, 140), uid: str(1, 150), edition_id: ID, status: oneOfValues('confirmed', 'cancelled'), sequence: int(0, 999999999),
  start: DATETIME, end: DATETIME, summary: str(1, C.MAX_SUMMARY), location: str(0, 200),
  // When the entry last changed, and the program revision that was current then.
  updated_at: DATETIME, revision: REVISION, left_at: nullable(DATETIME),
});
const notice = obj({id: ID, at: DATETIME, kind: str(1, 60), ref_type: oneOfValues(...REF_TYPES), ref_id: ID, text: str(1, 600)});
const activity = obj({
  id: ID, at: DATETIME, actor: oneOfValues('attendee', 'conference'), action: str(1, 80),
  ref_type: oneOfValues(...REF_TYPES), ref_id: ID, summary: str(1, 300),
});

const COLLECTIONS = {
  editions: [edition, 12], rooms: [room, 400], sessions: [session, 1000], people: [person, 20000], registrations: [registration, 40000],
  papers: [paper, 6000], presentations: [presentation, 12000], policies: [policy, C.MAX_POLICIES], revisions: [revision, C.MAX_REVISIONS], announcements: [announcement, C.MAX_ANNOUNCEMENTS],
  stars: [star, C.MAX_STARS], acknowledged: [acknowledged, 12], deliverables: [deliverable, 2000], requests: [request, C.MAX_REQUESTS],
  calendar_entries: [calendarEntry, C.MAX_CALENDAR_ENTRIES], notices: [notice, C.MAX_LOG_ROWS], activity: [activity, C.MAX_LOG_ROWS],
};
const records = {edition, room, boardRange, session, person, registration, presenterChange, paper, presentation, fileRule, rule, policy, moveRecord, revision,
  announcement, star, acknowledged, fileVersion, deliverable, travel, request, calendarEntry, notice, activity};

function seedSchema() {
  const properties = {account_id: ID, owner_person_id: ID};
  for (const [name, [schema, maxItems]] of Object.entries(COLLECTIONS)) properties[name] = arr(schema, maxItems);
  return {$schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:posterloft:seed:1', ...obj(properties)};
}

// ---------------------------------------------------------------- views returned by tools
const slotView = obj({
  session_id: ID, session_title: str(1, 160), room: str(1, 80), board: nullable(BOARD),
  start: DATETIME, end: DATETIME, start_local: DATETIME, end_local: DATETIME,
});
const personView = obj({person_id: ID, name: str(1, 120), affiliation: str(0, 160), registration: nullable(MODE)});
const deadlineView = obj({time: DATETIME, local: DATETIME, passed: BOOL});
const conference = obj({
  id: ID, series: str(1, 80), name: str(1, 120), city: str(1, 80), venue: str(0, 120), timezone: str(1, 60), utc_offset_now: OFFSET, starts_on: DATE, ends_on: DATE,
  revision: REVISION, revision_published_at: DATETIME, deadlines: obj(Object.fromEntries(C.DEADLINES.map(name => [name, deadlineView]))),
  max_file_bytes: int(1, C.MAX_FILE_BYTES), registration: nullable(MODE),
});
const sessionSummary = obj({
  id: ID, edition_id: ID, kind: SESSION_KIND, title: str(1, 160), room: str(1, 80), start: DATETIME, end: DATETIME, start_local: DATETIME, end_local: DATETIME,
  status: oneOfValues('upcoming', 'live', 'past'), presentations: int(0, 12000), starred: BOOL,
});
const programRow = obj({
  presentation_id: ID, paper_id: ID, number: str(1, 20), title: str(1, 300), track: str(0, 80), type: PAPER_TYPE, format: FORMAT,
  status: paper.properties.status, starred: BOOL, slot: nullable(slotView),
});
const sessionRow = obj({
  presentation_id: ID, paper_id: ID, number: str(1, 20), title: str(1, 300), format: FORMAT, presenter: str(1, 120), board: nullable(BOARD),
  start: DATETIME, end: DATETIME, start_local: DATETIME, end_local: DATETIME, starred: BOOL,
});
const previousSlot = obj({...slotView.properties, replaced_in_revision: REVISION});
const presentationView = obj({id: ID, format: FORMAT, slot: nullable(slotView), changed_in_revision: nullable(REVISION), previous: arr(previousSlot, 50)});
const presenterChangeView = obj({at: DATETIME, from: str(1, 120), to: str(1, 120), by: str(1, 120), note: str(0, 1000), revision: REVISION});
const FLAGS = arr(oneOfValues('presenter_not_in_person'), 4, {uniqueItems: true});
const paperView = obj({
  id: ID, edition_id: ID, number: str(1, 20), title: str(1, 300), abstract: str(0, 2000), track: str(0, 80), type: PAPER_TYPE,
  status: paper.properties.status, withdrawn_in_revision: nullable(REVISION), authors: arr(personView, 30), presenter: personView, flags: FLAGS,
  starred: BOOL, is_author: BOOL, is_presenter: BOOL, presentations: arr(presentationView, 8), presenter_history: arr(presenterChangeView, 100),
});
const agendaItem = obj({
  paper_id: ID, presentation_id: ID, number: str(1, 20), title: str(1, 300), board: nullable(BOARD),
  status: oneOfValues('current', 'moved'), changed_in_revision: nullable(REVISION), previous: nullable(slotView),
});
const agendaEntry = obj({
  key: str(1, 140), kind: oneOfValues('own_presentation', 'session'), status: oneOfValues('current', 'moved', 'withdrawn'), title: str(1, 300),
  slot: nullable(slotView), changed_in_revision: nullable(REVISION), previous: nullable(slotView), items: arr(agendaItem, C.MAX_STARS),
});
const agendaChange = obj({
  kind: oneOfValues('moved', 'withdrawn'), own: BOOL, paper_id: ID, presentation_id: nullable(ID), number: str(1, 20), title: str(1, 300),
  changed_in_revision: REVISION, from: nullable(slotView), to: nullable(slotView),
});
const calendarView = obj({
  key: str(1, 140), uid: str(1, 150), sequence: int(0, 999999999), status: oneOfValues('confirmed', 'cancelled'), changed: BOOL,
  start: DATETIME, end: DATETIME, summary: str(1, C.MAX_SUMMARY), location: str(0, 200), text: str(1, 4000),
  items: arr(obj({paper_id: ID, number: str(1, 20), title: str(1, 300), board: nullable(BOARD)}), C.MAX_STARS),
});
const authoredPaper = obj({
  id: ID, edition_id: ID, number: str(1, 20), title: str(1, 300), type: PAPER_TYPE, status: paper.properties.status,
  role: oneOfValues('author', 'presenter', 'author_and_presenter'), author_position: nullable(int(1, 30)), presenter: personView, flags: FLAGS,
  presentations: arr(obj({id: ID, format: FORMAT, slot: nullable(slotView)}), 8),
  files: obj({required: int(0, 4), required_missing: int(0, 4), next_deadline: nullable(DATETIME)}),
});
const fileView = obj({version: int(1, C.MAX_VERSIONS), filename: str(1, 160), mime_type: MIME, size_bytes: int(1, C.MAX_FILE_BYTES), sha256: SHA256, uploaded_at: DATETIME});
const slotChecklist = obj({
  kind: FILE_KIND, requirement: REQUIREMENT, allowed_mime_types: arr(MIME, 4), deadline: DATETIME, deadline_local: DATETIME, locked: BOOL,
  status: oneOfValues('missing', 'on_file'), file: nullable(fileView), history: arr(fileVersion, C.MAX_VERSIONS),
});
const requestView = obj({
  ...request.properties, number: str(1, 20), title: str(1, 300), current: nullable(slotView),
  target: obj({session_id: ID, session_title: str(1, 160), start: DATETIME, end: DATETIME, start_local: DATETIME, end_local: DATETIME}),
});
const policyView = obj({...policy.properties, replaces_version: nullable(int(1, 999)), in_force: BOOL});
const revisionSummary = obj({number: REVISION, published_at: DATETIME, note: str(0, 400)});
const changeRow = obj({presentation_id: ID, paper_id: ID, number: str(1, 20), title: str(1, 300), revision: REVISION, from: nullable(slotView), to: slotView});
const withdrawalRow = obj({paper_id: ID, number: str(1, 20), title: str(1, 300), revision: REVISION});

// The file object the platform Apps exchange. `media` is accepted in the shape Files uses, so a
// file can be passed on exactly as another App returned it. Posterloft keeps none of it.
const TEXT = {type: 'string', minLength: 1};
const ASSET_REF = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$'};
const media = optional({
  image: optional({width: int(0), height: int(0), animated: BOOL}),
  audio: optional({duration_ms: int(0), codec: TEXT, sample_rate_hz: int(0), channels: int(0)}),
  video: optional({duration_ms: int(0), codec: TEXT, width: int(0), height: int(0), fps: {type: 'number', minimum: 0}, has_audio: BOOL}),
  document: optional({page_count: int(0), text_asset_id: ASSET_REF}),
  sensor: optional({device_ref: ASSET_REF, unit: TEXT, sample_count: int(0), coordinate_frame: TEXT, missing_value_rule: TEXT}),
  captured_at: DATETIME, device_ref: TEXT,
});
const uploadFile = obj({
  filename: {type: 'string', minLength: 1, maxLength: 160, pattern: '^[^\\\\/\\u0000-\\u001f\\u007f]+$'},
  // Any type the platform's file object may carry is accepted here; the slot decides which it takes.
  mime_type: oneOfValues('application/pdf', 'text/calendar', 'text/plain', 'image/png', 'image/jpeg', 'audio/mpeg', 'audio/wav', 'video/mp4', 'application/json'),
  base64: {type: 'string', minLength: 4, maxLength: Math.ceil(C.MAX_FILE_BYTES / 3) * 4},
  sha256: SHA256,
  media,
}, ['filename', 'mime_type', 'base64', 'sha256']);

// ---------------------------------------------------------------- tools
const VERSION = obj({epoch: int(1), revision: int(0)});
const REQUEST_ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TARGET = 'current attendee account';
const readOut = fields => obj({status: {const: 'ok'}, app_id: {const: APP}, version: VERSION, ...fields});
const writeOut = fields => obj({status: {const: 'committed'}, app_id: {const: APP}, version: VERSION, id: ID, receipt_id: ID, ...fields});
const readIn = (fields = {}, required = []) => obj(fields, required);
const writeIn = (fields, required) => obj({...fields, expected_version: VERSION, request_id: REQUEST_ID}, [...required, 'expected_version', 'request_id']);
const read = (name, description, input, output) =>
  ({name: `${APP}.${name}`, description, read_only: true, scope: `${APP}.${name}`, resource_target: TARGET, inputSchema: input, outputSchema: readOut(output)});
const write = (name, description, input, required, output = {}) =>
  ({name: `${APP}.${name}`, description, read_only: false, scope: `${APP}.${name}`, resource_target: TARGET, inputSchema: writeIn(input, required), outputSchema: writeOut(output)});

function tools() {
  return [
    read('account.get', 'Read the attendee this account belongs to (person ID, name, affiliation) and, for each conference edition in the account, the registration mode and how many papers, stars, unacknowledged agenda changes and pending slot-change requests the account has there.',
      readIn(), {attendee: obj({person_id: ID, name: str(1, 120), affiliation: str(0, 160)}),
        editions: arr(obj({edition_id: ID, name: str(1, 120), starts_on: DATE, ends_on: DATE, registration: nullable(MODE), authored_papers: int(0, 6000),
          stars: int(0, C.MAX_STARS), unacknowledged_changes: int(0, 12000), pending_requests: int(0, C.MAX_REQUESTS)}), 12)}),
    read('conferences.list', 'List the conference editions in this account: dates, city, time zone, the current program revision and when it was published, and the edition\'s cutoffs and upload deadlines (presenter_change, slot_change and one per file kind), each in UTC and in the conference\'s local time, with whether it has passed on the hub\'s clock.',
      readIn(), {conferences: arr(conference, 12)}),
    read('program.search', 'Search one edition\'s program. Filter by local day (YYYY-MM-DD), session kind, room, track, or text matched against paper numbers, titles, author names and session titles. Returns the matching sessions and a page of matching presentations, each with its slot in UTC and in conference time, stamped with the program revision. Pass revision to read an earlier published revision.',
      readIn({edition_id: ID, day: DATE, kind: SESSION_KIND, room_id: ID, track: str(1, 80), text: str(1, 200), revision: REVISION, limit: int(1, 100), offset: int(0, 12000)}, ['edition_id']),
      {edition_id: ID, revision: REVISION, total: int(0, 12000), offset: int(0, 12000), sessions: arr(sessionSummary, 1000), presentations: arr(programRow, 100)}),
    read('program.changes', 'List what a program revision changed: each presentation that moved, with its slot before and after, and each paper that was withdrawn. Covers the revisions after from_revision up to to_revision (the current revision when omitted).',
      readIn({edition_id: ID, from_revision: REVISION, to_revision: REVISION}, ['edition_id', 'from_revision']),
      {edition_id: ID, from_revision: REVISION, to_revision: REVISION, revisions: arr(revisionSummary, 400), moves: arr(changeRow, 12000), withdrawals: arr(withdrawalRow, 6000)}),
    read('sessions.get', 'Read one session: kind, room, start and end in UTC and conference time, whether it is upcoming, live or past, and the presentations in it with their boards or talk times. Pass revision to read it as an earlier revision had it.',
      readIn({id: ID, revision: REVISION}, ['id']), {revision: REVISION, session: obj({...sessionSummary.properties, presentations: arr(sessionRow, 2000)})}),
    read('papers.get', 'Read one paper: title, abstract, authors in order, the presenter on record with their registration mode, each presentation with its current slot and earlier slots, and whether it is starred. Authors of the paper also get the history of presenter changes with the note left on each.',
      readIn({id: ID}, ['id']), {revision: REVISION, paper: paperView}),
    read('agenda.get', 'Read this account\'s agenda for one edition: one entry for each presentation where this account is the presenter on record, and one entry for each session that is starred or holds a starred paper. An entry or item that a revision moved is "moved", with its earlier slot, until the change is acknowledged. changes lists every unacknowledged move and withdrawal; withdrawn_stars lists starred papers that were withdrawn.',
      readIn({edition_id: ID}, ['edition_id']),
      {edition_id: ID, revision: REVISION, acknowledged_revision: int(0, 100000), entries: arr(agendaEntry, 2000), changes: arr(agendaChange, 2000),
        withdrawn_stars: arr(obj({paper_id: ID, number: str(1, 20), title: str(1, 300), withdrawn_in_revision: REVISION}), C.MAX_STARS)}),
    read('agenda.export_ics', 'Export the agenda of one edition as iCalendar texts, one VCALENDAR with one VEVENT per entry, in UTC. grouping "session" gives one event per agenda entry (each own presentation, each session with stars); grouping "paper" gives one event per own presentation, one per presentation of each starred paper, and one per starred session. Within a grouping an entry keeps its UID, and its SEQUENCE rises whenever its time, title or place changes or it leaves the agenda, so importing a later export updates the same calendar event. With since_revision, entries that left the agenda while the program was at that revision or a later one are included as CANCELLED, and changed says whether an entry changed at that revision or later. The two groupings use different UIDs.',
      readIn({edition_id: ID, grouping: GROUPING, since_revision: REVISION}, ['edition_id', 'grouping']),
      {edition_id: ID, revision: REVISION, grouping: GROUPING, calendars: arr(calendarView, C.MAX_CALENDAR_ENTRIES)}),
    read('author.papers', 'List the papers on which this account is an author or the presenter on record, optionally for one edition: the presenter on record, each presentation\'s slot, and how many required files are on file or still missing.',
      readIn({edition_id: ID}), {papers: arr(authoredPaper, 6000)}),
    read('deliverables.list', 'Read the file checklist of one paper this account is an author or presenter of. The edition\'s rule for the paper\'s type says which of e-poster, thumbnail, slides and recorded talk are required, optional or not accepted. Each slot shows its upload deadline, whether it is locked, the file on file (name, type, size, SHA-256) and earlier versions.',
      readIn({paper_id: ID}, ['paper_id']),
      {paper_id: ID, number: str(1, 20), type: PAPER_TYPE, max_file_bytes: int(1, C.MAX_FILE_BYTES), rule_version: int(1, 999), rule_effective_at: DATETIME, slots: arr(slotChecklist, 4)}),
    read('requests.list', 'List this account\'s slot-change requests with their status (pending, approved, declined, withdrawn or superseded), the reason given, the current slot and the session asked for.',
      readIn({edition_id: ID}), {requests: arr(requestView, C.MAX_REQUESTS)}),
    read('policy.get', 'Read the rule an edition has for one topic and one presentation type (oral, main_poster, workshop_poster or consortium), for example "poster_boards", "files" or "presenters". Returns the version in force on the hub\'s clock, or at as_of, or the numbered version asked for, with its effective time and the version it replaced. A topic the edition has no rule for returns no_policy.',
      readIn({edition_id: ID, topic: TOPIC, presentation_type: PAPER_TYPE, as_of: DATETIME, version: int(1, 999)}, ['edition_id', 'topic', 'presentation_type']), {policy: policyView}),
    read('announcements.list', 'Read an edition\'s announcements, newest first. Rule changes and moved deadlines are announced here.',
      readIn({edition_id: ID}, ['edition_id']), {announcements: arr(announcement, 2000)}),
    read('notices.list', 'Read the hub\'s notices to this account, oldest first: program revisions that touched its agenda or its papers, decisions on its requests, moved deadlines, and registration changes that concern its papers.',
      readIn(), {notices: arr(notice, C.MAX_LOG_ROWS)}),
    read('activity.list', 'Read the receipt log, oldest first: one entry for each change this account committed and for each conference action that changed one of its records.',
      readIn(), {activity: arr(activity, C.MAX_LOG_ROWS)}),

    write('agenda.star', 'Star a paper or a session so it appears in the agenda.',
      {target_type: star.properties.target_type, target_id: ID}, ['target_type', 'target_id']),
    write('agenda.unstar', 'Remove a star. A paper leaves its session\'s agenda entry, and the entry goes when the session is not starred itself and holds no other starred paper. A presentation of the account\'s own stays on the agenda.',
      {target_type: star.properties.target_type, target_id: ID}, ['target_type', 'target_id']),
    write('agenda.acknowledge', 'Acknowledge every agenda change of one edition up to its current revision. Moved entries become current again. This cannot be undone.',
      {edition_id: ID}, ['edition_id'], {acknowledged_revision: REVISION, acknowledged: int(1, 12000)}),
    write('deliverables.upload', 'Upload a file into one slot of a paper\'s checklist, or replace the file on file. Any author of the paper or its presenter may upload until the slot\'s deadline. Send the file as another App returned it: filename, mime_type, base64 and sha256 (media is accepted and ignored). The hub checks the bytes against sha256 and the declared type and keeps name, type, size and digest, not the bytes.',
      {paper_id: ID, kind: FILE_KIND, file: uploadFile}, ['paper_id', 'kind', 'file'], {kind: FILE_KIND, file_version: int(1, C.MAX_VERSIONS), sha256: SHA256, size_bytes: int(1, C.MAX_FILE_BYTES), replaced: BOOL}),
    write('deliverables.withdraw', 'Withdraw the file on file in one slot before its deadline. The slot becomes missing; the withdrawal stays in its history.',
      {paper_id: ID, kind: FILE_KIND}, ['paper_id', 'kind'], {kind: FILE_KIND}),
    write('presenter.set', 'Name the person who presents a paper in person. Any author of the paper may do this until the edition\'s presenter_change cutoff; there is no late path. The person must be registered in person for that edition. An optional note goes to the program office and is kept with the change. When the account hands a paper to someone else, its own pending slot-change requests for that paper are withdrawn.',
      {paper_id: ID, person_id: ID, note: str(0, 1000)}, ['paper_id', 'person_id'], {presenter_id: ID, previous_presenter_id: ID}),
    write('requests.create', 'Ask the chairs to move a poster presentation to another session. Only the presenter on record may ask, before the slot_change cutoff. reason is "presenter_clash" (the presenter has another presentation at the same time) or "travel" with an arrival or departure time. The chairs decide at their next review.',
      {presentation_id: ID, target_session_id: ID, reason: request.properties.reason, travel}, ['presentation_id', 'target_session_id', 'reason'], {request_status: {const: 'pending'}}),
    write('requests.withdraw', 'Withdraw a pending slot-change request.',
      {id: ID}, ['id']),
  ];
}

// ---------------------------------------------------------------- events
const EVENT_NAMES = ['program.revise', 'deadline.move', 'policy.publish', 'announcement.publish', 'registration.update', 'chairs.review'];
const EVENT_TYPES = EVENT_NAMES.map(n => `${APP}.${n}`);
const event = (operation, payload) => obj({event_id: str(1, 100), at: DATETIME, operation: {const: `${APP}.${operation}`}, payload});

function eventsSchema() {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'urn:pale:posterloft:events:1',
    title: 'Posterloft: Infra events',
    description: 'What a conference does on its own schedule. A Task chooses when each happens; the App decides its effect on the records that exist at that time.',
    type: 'object',
    anyOf: [
      event('program.revise', obj({edition_id: ID, expected_revision: REVISION,
        moves: arr(obj({presentation_id: ID, session_id: ID, board: BOARD, start: DATETIME, end: DATETIME}, ['presentation_id', 'session_id']), 2000),
        withdrawals: arr(ID, 2000, {uniqueItems: true}), note: str(0, 400)}, ['edition_id', 'expected_revision'])),
      event('deadline.move', obj({edition_id: ID, deadline: DEADLINE, new_time: DATETIME, reason: str(1, 400)})),
      event('policy.publish', obj({edition_id: ID, topic: TOPIC, presentation_type: POLICY_TYPE, version: int(1, 999), title: str(1, 120), effective_at: DATETIME, rule},
        ['edition_id', 'topic', 'presentation_type', 'version', 'effective_at', 'rule'])),
      event('announcement.publish', obj({id: ID, edition_id: ID, title: str(1, 200), body: str(1, 4000)})),
      event('registration.update', obj({edition_id: ID, person_id: ID, mode: MODE})),
      event('chairs.review', obj({edition_id: ID})),
    ],
  };
}

const plain = fn => () => JSON.parse(JSON.stringify(fn()));
module.exports = {APP, EVENT_TYPES, REF_TYPES, COLLECTIONS, records, seedSchema: plain(seedSchema), eventsSchema: plain(eventsSchema), tools: plain(tools)};
