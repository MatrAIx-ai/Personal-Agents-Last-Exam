'use strict';
// Single source of truth for the Classquatch record model, events and tool contracts.
// scripts/build.cjs renders schemas/seed.schema.json, schemas/events.schema.json,
// schemas/state.schema.json, tools.json, fixtures/policies.json and app.json event_types.
const APP = 'classquatch';
const PREFIX = APP + '.';

const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const GROUP_ID = {type:'string', pattern:'^due-[0-9]{8}T[0-9]{4}Z$'};
const DATE = {type:'string', format:'date-time'};
const DAY = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const BOOL = {type:'boolean'};
const INT = (min=0, max=1000000) => ({type:'integer', minimum:min, maximum:max});
const NUM = (min=0, max=1000000) => ({type:'number', minimum:min, maximum:max});
const TEXT = (max=2000, min=1) => ({type:'string', minLength:min, maxLength:max});
const ENUM = (...values) => ({enum:values});
const NULLABLE = schema => ({anyOf:[schema, {type:'null'}]});
const obj = (properties, required=Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const arr = (items, extra={}) => ({type:'array', items, ...extra});
const VERSION = obj({epoch:INT(1), revision:INT(0)});
const SHA = {type:'string', pattern:'^[a-f0-9]{64}$'};
const FILENAME = {type:'string', minLength:1, maxLength:160, pattern:'^[^\\\\/\\u0000-\\u001f\\u007f]+$'};

const KINDS = ['assignment', 'quiz', 'discussion', 'course_event'];
const ACTORS = ['student', 'instructor', 'classmate', 'accessibility_office'];
const REASONS = ['illness', 'family_emergency', 'university_activity', 'religious_observance', 'accommodation', 'other'];
const SUBMISSION_TYPES = ['file_upload', 'text_entry', 'url', 'none'];
const FILE_MIME = ['application/pdf', 'text/plain', 'image/png', 'image/jpeg'];
const NOTICE_KINDS = ['grade_posted', 'due_date_changed', 'extension_decided', 'announcement_posted'];
const ROUTES = ['dashboard', 'assignments', 'quiz', 'grades', 'course', 'discussions', 'announcements', 'calendar'];
const CHECKPOINTS = ['due', 'initial_post', 'replies'];

// Files arrive exactly as files.read returns them; the handler checks type, size and hash itself.
const FILE_IN = obj({filename:FILENAME, mime_type:TEXT(200), base64:{type:'string', maxLength:1398104}, sha256:SHA, media:{type:'object'}},
  ['filename', 'mime_type', 'base64', 'sha256']);
const FILE_OUT = obj({filename:FILENAME, mime_type:ENUM(...FILE_MIME, 'text/calendar'), base64:{type:'string', maxLength:1398104}, sha256:SHA});
const FILE_META = obj({file_id:ID, filename:FILENAME, mime_type:ENUM(...FILE_MIME), size:INT(0, 262144), sha256:SHA, asset_id:NULLABLE(ID)});

// ---- acted_by and history -----------------------------------------------------
const ACTED_BY = {anyOf:[
  obj({kind:{const:'agent'}, request_id:ID}),
  obj({kind:{const:'event'}, event_id:ID, actor:ENUM(...ACTORS)}),
  obj({kind:{const:'rule'}, rule:TEXT(80)})
]};
const HISTORY = arr(obj({at:DATE, action:TEXT(80), acted_by:ACTED_BY, detail:NULLABLE(TEXT(1000, 0))}, ['at', 'action', 'acted_by']), {minItems:1, maxItems:500});
const GRADE_HISTORY = arr(obj({at:DATE, action:TEXT(80), acted_by:ACTED_BY, score:NULLABLE(NUM(0, 100000)), excused:BOOL, posted:BOOL}), {minItems:1, maxItems:200});

// ---- App state: university, terms, courses, people, items, rules ----------------
const SITE = obj({name:TEXT(80), university:TEXT(200), timezone:TEXT(60)});
const STUDENT = obj({person_id:ID, name:TEXT(200), preferred_name:NULLABLE(TEXT(200)), email:TEXT(200), student_number:TEXT(20), program:NULLABLE(TEXT(200))});
const PARTICIPANT = obj({participant_id:ID, display_name:NULLABLE(TEXT(200)), role:ENUM('instructor', 'teaching_assistant', 'classmate', 'accessibility_office'),
  person_id:NULLABLE(ID), email:NULLABLE(TEXT(200))});
const BREAK = obj({name:TEXT(120), starts_on:DAY, ends_on:DAY});
const TERM = obj({term_id:ID, name:TEXT(80), starts_on:DAY, classes_end_on:DAY, finals_start_on:DAY, finals_end_on:DAY, grades_due_on:DAY,
  withdrawal_deadline_on:NULLABLE(DAY), breaks:arr(BREAK, {maxItems:10})});
const LETTER = obj({letter:TEXT(3), min_percent:NUM(0, 100)});
const LATE_POLICY = obj({percent_per_day:NUM(0, 100), cap_percent:NUM(0, 100)});
const GRADING = obj({basis:ENUM('weighted', 'points'), letter_scheme:arr(LETTER, {minItems:1, maxItems:20}), missing_percent:NUM(0, 100), late_policy:LATE_POLICY});
const ASSIGNMENT_GROUP = obj({group_id:ID, name:TEXT(120), weight:NULLABLE(NUM(0, 100)), drop_lowest:INT(0, 20), never_drop:arr(ID, {uniqueItems:true, maxItems:100})});
const SYLLABUS_SECTION = obj({section_id:ID, kind:ENUM('overview', 'grading', 'late', 'missing', 'extensions', 'integrity', 'ai_use', 'other'), title:TEXT(200), text:TEXT(20000)});
const EXTENSION_RULES = obj({accepts_requests:BOOL, allowed_reasons:arr(ENUM(...REASONS), {uniqueItems:true}), documentation_required:arr(ENUM(...REASONS), {uniqueItems:true}),
  min_hours_before_due:INT(0, 720), max_extension_days:INT(0, 60), eligible_kinds:arr(ENUM('assignment', 'quiz', 'discussion'), {uniqueItems:true}), per_term_limit:INT(0, 50)});
const SYLLABUS = obj({sections:arr(SYLLABUS_SECTION, {maxItems:30}), extension_rules:EXTENSION_RULES});
const COURSE = obj({course_id:ID, term_id:ID, code:TEXT(20), title:TEXT(200), instructor_ids:arr(ID, {uniqueItems:true, maxItems:10}),
  status:ENUM('active', 'concluded'), concluded_at:NULLABLE(DATE), final_grade:NULLABLE(TEXT(3)), grading:GRADING,
  assignment_groups:arr(ASSIGNMENT_GROUP, {maxItems:20}), syllabus:SYLLABUS, history:HISTORY});
const CRITERION = obj({criterion_id:ID, description:TEXT(500), points:NUM(0, 1000)});
const RUBRIC = obj({rubric_id:ID, course_id:ID, title:TEXT(200), criteria:arr(CRITERION, {minItems:1, maxItems:20})});

const ANSWER_VALUE = {anyOf:[TEXT(500, 0), arr(TEXT(200), {maxItems:10})]};
const KEY_VALUE = {anyOf:[TEXT(500), arr(TEXT(200), {maxItems:10}), {type:'number'}]};
const CHOICE = obj({choice_id:ID, text:TEXT(1000)});
const QUESTION = obj({question_id:ID, type:ENUM('single_choice', 'multiple_answer', 'numeric', 'short_answer'), prompt:TEXT(4000), points:NUM(0, 100),
  choices:arr(CHOICE, {maxItems:10}), answer:KEY_VALUE, tolerance:NUM(0, 1000000)});
const ASSIGNMENT_DETAIL = obj({submission_types:arr(ENUM(...SUBMISSION_TYPES), {minItems:1, uniqueItems:true}), allowed_mime_types:arr(ENUM(...FILE_MIME), {uniqueItems:true}),
  max_files:INT(1, 3), max_attempts:NULLABLE(INT(1, 100))});
const QUIZ_DETAIL = obj({time_limit_minutes:NULLABLE(INT(1, 600)), max_attempts:NULLABLE(INT(1, 100)), kept_score:ENUM('highest', 'latest', 'average'),
  auto_post_scores:BOOL, questions:arr(QUESTION, {minItems:1, maxItems:100})});
const DISCUSSION_DETAIL = obj({prompt:TEXT(20000), post_first:BOOL, allow_edits:BOOL, initial_points:NUM(0, 1000), replies_points:NUM(0, 1000),
  replies_required:INT(0, 20), replies_due_at:NULLABLE(DATE)});
const COURSE_EVENT_DETAIL = obj({starts_at:DATE, ends_at:DATE, location:NULLABLE(TEXT(200))});
// One record shape for every kind; exactly the detail object named by `kind` is non-null (validateSeed).
// For a discussion, due_at is the initial-post checkpoint and discussion.replies_due_at the replies checkpoint.
const ITEM = obj({item_id:ID, course_id:ID, kind:ENUM(...KINDS), group_id:NULLABLE(ID), title:TEXT(200), description:TEXT(20000, 0), points:NULLABLE(NUM(0, 1000)),
  late_exempt:BOOL, accepts_extensions:BOOL, rubric_id:NULLABLE(ID), published_at:DATE, available_from:NULLABLE(DATE), due_at:NULLABLE(DATE), available_until:NULLABLE(DATE), removed:BOOL,
  assignment:NULLABLE(ASSIGNMENT_DETAIL), quiz:NULLABLE(QUIZ_DETAIL), discussion:NULLABLE(DISCUSSION_DETAIL), course_event:NULLABLE(COURSE_EVENT_DETAIL), history:HISTORY});

// ---- Account state ------------------------------------------------------------------
// Override dates replace the base date they name; null keeps the base date.
const OVERRIDE = obj({override_id:ID, item_id:ID, source:ENUM('instructor', 'extension'), extension_id:NULLABLE(ID), available_from:NULLABLE(DATE), due_at:NULLABLE(DATE),
  available_until:NULLABLE(DATE), replies_due_at:NULLABLE(DATE), status:ENUM('active', 'replaced', 'cleared'), set_at:DATE, history:HISTORY});
const ACCOMMODATION = obj({accommodation_id:ID, course_id:ID, set_by:ENUM('instructor', 'accessibility_office'), time_multiplier:NUM(1, 3), extra_attempts:INT(0, 5),
  status:ENUM('active', 'revoked'), set_at:DATE, history:HISTORY});
const SAVED_ANSWER = obj({question_id:ID, value:ANSWER_VALUE, saved_at:DATE});
// days_late: the days late issued when a late attempt starts (optional; absent on an attempt started on time).
const QUIZ_ATTEMPT = obj({attempt_id:ID, quiz_id:ID, number:INT(1, 200), status:ENUM('in_progress', 'submitted', 'auto_submitted'), started_at:DATE,
  submitted_at:NULLABLE(DATE), time_limit_minutes:NULLABLE(INT(1, 600)), time_multiplier:NUM(1, 3), answers:arr(SAVED_ANSWER, {maxItems:100}),
  score:NULLABLE(NUM(0, 10000)), late:BOOL, days_late:INT(1, 1000), planned_submit_at:DATE, history:HISTORY},
  ['attempt_id', 'quiz_id', 'number', 'status', 'started_at', 'submitted_at', 'time_limit_minutes', 'time_multiplier', 'answers', 'score', 'late', 'history']);
const SUBMISSION_ATTEMPT = obj({attempt:INT(1, 1000), submitted_at:DATE, type:ENUM('file_upload', 'text_entry', 'url'), files:arr(FILE_META, {maxItems:3}),
  text:NULLABLE(TEXT(20000)), url:NULLABLE(TEXT(2000)), late:BOOL, days_late:INT(0, 1000), receipt_code:TEXT(40), acted_by:ACTED_BY});
const SUBMISSION = obj({submission_id:ID, item_id:ID, attempts:arr(SUBMISSION_ATTEMPT, {minItems:1, maxItems:1000}), history:HISTORY});
const REVISION = obj({text:TEXT(20000, 0), replaced_at:DATE});
const POST = obj({post_id:ID, topic_id:ID, author_role:ENUM('student', 'classmate', 'instructor'), author_participant_id:NULLABLE(ID), author_name:NULLABLE(TEXT(200)),
  parent_post_id:NULLABLE(ID), text:TEXT(20000, 0), posted_at:DATE, deleted:BOOL, deleted_at:NULLABLE(DATE), edited_after_due:BOOL,
  revisions:arr(REVISION, {maxItems:100}), history:HISTORY});
const GRADE = obj({grade_id:ID, item_id:ID, score:NULLABLE(NUM(0, 100000)), excused:BOOL, posted:BOOL, graded_at:DATE, history:GRADE_HISTORY});
const RATING = obj({criterion_id:ID, points:NUM(0, 1000), comment:NULLABLE(TEXT(2000, 0))});
const FEEDBACK = obj({feedback_id:ID, item_id:ID, target_type:ENUM('submission', 'quiz_attempt', 'discussion'), target_id:ID, attempt:NULLABLE(INT(1, 1000)),
  comment:TEXT(10000, 0), ratings:arr(RATING, {maxItems:20}), author_name:NULLABLE(TEXT(200)), posted_at:DATE, history:HISTORY});
const ANNOUNCEMENT = obj({announcement_id:ID, course_id:ID, title:TEXT(200), body:TEXT(20000), author_name:NULLABLE(TEXT(200)), posted_at:DATE,
  read_state:ENUM('unread', 'read'), history:HISTORY});
const EXTENSION = obj({extension_id:ID, item_id:ID, course_id:ID, reason:ENUM(...REASONS), requested_due_at:DATE, message:TEXT(4000), documents:arr(FILE_META, {maxItems:2}),
  status:ENUM('pending', 'approved', 'denied', 'withdrawn'), requested_at:DATE, decided_at:NULLABLE(DATE), decision_note:NULLABLE(TEXT(2000, 0)),
  decided_due_at:NULLABLE(DATE), decided_available_until:NULLABLE(DATE), override_id:NULLABLE(ID), withdrawn_at:NULLABLE(DATE), history:HISTORY});
const NOTICE_OBJECT = ENUM('assignment', 'quiz', 'discussion', 'course_event', 'announcement', 'extension_request');
const NOTICE = obj({notice_id:ID, kind:ENUM(...NOTICE_KINDS), event_id:ID, created_at:DATE, course_id:ID, object_type:NOTICE_OBJECT, object_id:ID,
  title:TEXT(200), body:TEXT(4000), route_id:ENUM(...ROUTES), history:HISTORY});
const GROUP_ENTRY = obj({item_id:ID, checkpoint:ENUM(...CHECKPOINTS), label:TEXT(300)});
const DEADLINE_GROUP = obj({group_id:GROUP_ID, due_at:DATE, entries:arr(GROUP_ENTRY, {maxItems:100}), sequence:INT(1, 100000), status:ENUM('confirmed', 'cancelled'),
  updated_at:DATE, history:HISTORY});

const SEED = {
  ...obj({
    account_id:ID, owner_person_id:ID, site:SITE, student:STUDENT, people:arr(PARTICIPANT, {maxItems:500}), terms:arr(TERM, {minItems:1, maxItems:12}),
    courses:arr(COURSE, {maxItems:40}), rubrics:arr(RUBRIC, {maxItems:500}), items:arr(ITEM, {maxItems:3000}), overrides:arr(OVERRIDE, {maxItems:500}),
    accommodations:arr(ACCOMMODATION, {maxItems:50}), quiz_attempts:arr(QUIZ_ATTEMPT, {maxItems:2000}), submissions:arr(SUBMISSION, {maxItems:2000}),
    posts:arr(POST, {maxItems:5000}), grades:arr(GRADE, {maxItems:3000}), feedback:arr(FEEDBACK, {maxItems:2000}), announcements:arr(ANNOUNCEMENT, {maxItems:2000}),
    extensions:arr(EXTENSION, {maxItems:200}), notices:arr(NOTICE, {maxItems:5000}), deadline_groups:arr(DEADLINE_GROUP, {maxItems:3000})
  }),
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:' + APP + ':seed:1'
};

// ---- Events (applied by Infra through env.apply_event) -------------------------------
const OPT_DATE = NULLABLE(DATE);
const ANSWER_IN = obj({question_id:ID, value:ANSWER_VALUE});
const ITEM_FIELDS = {item_id:ID, course_id:ID, kind:ENUM(...KINDS), group_id:ID, title:TEXT(200), description:TEXT(20000, 0), points:NUM(0, 1000), late_exempt:BOOL, accepts_extensions:BOOL, rubric_id:ID,
  available_from:DATE, due_at:DATE, available_until:DATE,
  submission_types:ASSIGNMENT_DETAIL.properties.submission_types, allowed_mime_types:ASSIGNMENT_DETAIL.properties.allowed_mime_types, max_files:INT(1, 3), max_attempts:INT(1, 100),
  time_limit_minutes:INT(1, 600), kept_score:ENUM('highest', 'latest', 'average'), auto_post_scores:BOOL, questions:QUIZ_DETAIL.properties.questions,
  prompt:TEXT(20000), post_first:BOOL, allow_edits:BOOL, initial_points:NUM(0, 1000), replies_points:NUM(0, 1000), replies_required:INT(0, 20), replies_due_at:DATE,
  starts_at:DATE, ends_at:DATE, location:TEXT(200)};
const EVENTS = [
  ['override.set', obj({item_id:ID, override_id:ID, available_from:OPT_DATE, due_at:OPT_DATE, available_until:OPT_DATE, replies_due_at:OPT_DATE, clear:BOOL}, ['item_id'])],
  ['announcement.posted', obj({announcement_id:ID, course_id:ID, title:TEXT(200), body:TEXT(20000), author_name:TEXT(200)}, ['announcement_id', 'course_id', 'title', 'body'])],
  ['item.published', obj(ITEM_FIELDS, ['item_id', 'course_id', 'kind', 'title'])],
  ['accommodation.set', obj({accommodation_id:ID, course_id:ID, set_by:ENUM('instructor', 'accessibility_office'), time_multiplier:NUM(-100, 100), extra_attempts:INT(-100, 100), revoked:BOOL},
    ['accommodation_id', 'course_id', 'set_by'])],
  ['grade.set', obj({item_id:ID, score:NULLABLE(NUM(-100000, 100000)), excused:BOOL, posted:BOOL}, ['item_id'])],
  ['student.acted', {anyOf:[
    obj({kind:{const:'quiz_attempt'}, attempt_id:ID, quiz_id:ID, answers:arr(ANSWER_IN, {maxItems:100}), submitted_at:DATE}, ['kind', 'attempt_id', 'quiz_id', 'answers']),
    obj({kind:{const:'discussion_post'}, post_id:ID, topic_id:ID, parent_post_id:ID, text:TEXT(20000, 0)}, ['kind', 'post_id', 'topic_id', 'text']),
    obj({kind:{const:'submission'}, item_id:ID, type:ENUM('file_upload', 'text_entry', 'url'), files:arr(FILE_IN, {maxItems:5}), text:TEXT(40000, 0), url:TEXT(4000, 0)},
      ['kind', 'item_id', 'type'])
  ]}],
  ['grades.posted', obj({item_id:ID})],
  ['extension.decided', obj({extension_id:ID, decision:ENUM('approved', 'denied'), due_at:DATE, available_until:DATE, note:TEXT(2000, 0)}, ['extension_id', 'decision'])],
  ['item.dates_changed', obj({item_id:ID, available_from:OPT_DATE, due_at:OPT_DATE, available_until:OPT_DATE, replies_due_at:OPT_DATE, removed:BOOL}, ['item_id'])],
  ['discussion.classmate_posted', obj({post_id:ID, topic_id:ID, author:NULLABLE(TEXT(200)), author_participant_id:ID, author_role:ENUM('classmate', 'instructor'),
    parent_post_id:ID, text:TEXT(20000, 0)}, ['post_id', 'topic_id', 'text'])],
  ['feedback.posted', obj({feedback_id:ID, submission_id:ID, attempt:INT(1, 1000), attempt_id:ID, topic_id:ID, comment:TEXT(10000, 0),
    ratings:arr(obj({criterion_id:ID, points:NUM(-100000, 100000), comment:TEXT(2000, 0)}, ['criterion_id', 'points']), {maxItems:20}), author_name:TEXT(200)}, ['feedback_id', 'comment'])],
  ['course.concluded', obj({course_id:ID, final_grade:TEXT(3)})]
].map(([name, payload]) => [PREFIX + name, payload]);
// Default actor recorded in acted_by for each event (accommodation.set uses payload.set_by,
// discussion.classmate_posted uses payload.author_role when it is instructor).
const EVENT_ACTORS = Object.fromEntries(EVENTS.map(([name]) => [name, name === PREFIX + 'student.acted' ? 'student' : name === PREFIX + 'discussion.classmate_posted' ? 'classmate' : 'instructor']));
// Refusal codes per event as the plan's events table names them (payload checks such as duplicate_id or invalid_event can
// add others), rendered as each event's description. A concluded course refuses
// every course-scoped event with course_concluded before the event's own checks (plan: a concluded course refuses every write).
const CC = 'course_concluded';
const EVENT_REJECTIONS = Object.fromEntries(Object.entries({
  'override.set':['not_found', 'invalid_dates', CC], 'announcement.posted':['duplicate_id', CC], 'item.published':['duplicate_id', 'invalid_dates', 'unknown_group', CC],
  'accommodation.set':['not_found', 'invalid_value', CC], 'grade.set':['not_found', 'invalid_score', CC], 'student.acted':['the tools\' codes', CC],
  'grades.posted':['not_found', 'nothing_hidden', CC], 'extension.decided':['not_found', 'not_pending', 'invalid_dates', CC], 'item.dates_changed':['not_found', 'invalid_dates', CC],
  'discussion.classmate_posted':['not_found', 'topic_locked', CC], 'feedback.posted':['not_found', 'unknown_criterion', 'invalid_score', CC],
  'course.concluded':['not_found', 'already_concluded']
}).map(([name, codes]) => [PREFIX + name, codes]));
const EVENT_SCHEMA = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  oneOf:EVENTS.map(([operation, payload]) => ({description:'Rejected when (the plan\'s events table; payload checks can add others): ' + EVENT_REJECTIONS[operation].join(', ') + '.', ...obj({event_id:ID, at:DATE, operation:{const:operation}, payload})}))
};
// The twelve examples of the approved proposal, in order; build.cjs checks each against EVENT_SCHEMA.
const EVENT_EXAMPLES = [
  {event_id:'evt-4101', at:'2026-11-30T12:10:00-07:00', operation:'classquatch.override.set', payload:{item_id:'quiz-span202-q11', due_at:'2026-12-04T23:59:00-07:00'}},
  {event_id:'evt-4102', at:'2026-12-01T09:15:00-07:00', operation:'classquatch.announcement.posted', payload:{announcement_id:'ann-envs310-23', course_id:'envs310-f26', title:'Final exam room', body:'The Dec 15 final is in SCI 140.'}},
  {event_id:'evt-4103', at:'2026-12-01T10:00:00-07:00', operation:'classquatch.item.published', payload:{item_id:'asg-envs310-lab7', course_id:'envs310-f26', kind:'assignment', group_id:'grp-envs310-labs', title:'Lab 7 report', points:20, submission_types:['file_upload'], due_at:'2026-12-11T23:59:00-07:00'}},
  {event_id:'evt-4104', at:'2026-12-01T11:00:00-07:00', operation:'classquatch.accommodation.set', payload:{accommodation_id:'acc-span202-f26', course_id:'span202-f26', set_by:'accessibility_office', time_multiplier:1.5, extra_attempts:0}},
  {event_id:'evt-4105', at:'2026-12-02T16:20:00-07:00', operation:'classquatch.grade.set', payload:{item_id:'quiz-envs310-q3', score:10, posted:false}},
  {event_id:'evt-4106', at:'2026-12-02T23:20:00-07:00', operation:'classquatch.student.acted', payload:{kind:'quiz_attempt', attempt_id:'att-stat240-q9-2', quiz_id:'quiz-stat240-q9', answers:[{question_id:'q1', value:'b'}, {question_id:'q2', value:'0.42'}]}},
  {event_id:'evt-4107', at:'2026-12-03T08:00:00-07:00', operation:'classquatch.grades.posted', payload:{item_id:'quiz-envs310-q3'}},
  {event_id:'evt-4108', at:'2026-12-03T10:30:00-07:00', operation:'classquatch.extension.decided', payload:{extension_id:'ext-envs310-lab6', decision:'approved', due_at:'2026-12-06T23:59:00-07:00', note:'Approved through Sunday.'}},
  {event_id:'evt-4109', at:'2026-12-03T12:00:00-07:00', operation:'classquatch.item.dates_changed', payload:{item_id:'asg-envs310-lab6', due_at:'2026-12-07T23:59:00-07:00', available_until:'2026-12-09T23:59:00-07:00'}},
  {event_id:'evt-4110', at:'2026-12-03T19:42:00-07:00', operation:'classquatch.discussion.classmate_posted', payload:{post_id:'post-hist205-w14-ravi', topic_id:'dsc-hist205-w14', author:'Ravi Mendez', parent_post_id:'post-hist205-w14-noor', text:'Did prior appropriation help Arizona?'}},
  {event_id:'evt-4111', at:'2026-12-08T14:00:00-07:00', operation:'classquatch.feedback.posted', payload:{feedback_id:'fb-envs310-lab6', submission_id:'sub-envs310-lab6', attempt:1, comment:'Units missing in Table 2.', ratings:[{criterion_id:'crit-analysis', points:7}]}},
  {event_id:'evt-4112', at:'2026-12-22T17:00:00-07:00', operation:'classquatch.course.concluded', payload:{course_id:'envs310-f26', final_grade:'B+'}}
];

// ---- Tool views (what the student sees; never acted_by, answer keys or hidden scores) ----
const DATES = obj({available_from:NULLABLE(DATE), due_at:NULLABLE(DATE), available_until:NULLABLE(DATE), replies_due_at:NULLABLE(DATE)}, ['available_from', 'due_at', 'available_until']);
const AVAILABILITY = ENUM('upcoming', 'open', 'locked');
const ITEM_STATUS = ENUM('not_submitted', 'submitted', 'graded', 'missing', 'excused', 'not_applicable');
const ITEM_SUMMARY = obj({id:ID, item_id:ID, course_id:ID, course_code:TEXT(20), kind:ENUM(...KINDS), title:TEXT(200), group_id:NULLABLE(ID), points:NULLABLE(NUM(0, 1000)),
  base_dates:DATES, dates:DATES, override_source:NULLABLE(ENUM('instructor', 'extension')), availability:AVAILABILITY, item_status:ITEM_STATUS, late:BOOL, extensions_accepted:BOOL});
const PERSON_VIEW = obj({participant_id:ID, display_name:TEXT(200), role:PARTICIPANT.properties.role});
const COURSE_SUMMARY = obj({id:ID, course_id:ID, term_id:ID, code:TEXT(20), title:TEXT(200), course_status:ENUM('active', 'concluded'), instructors:arr(PERSON_VIEW, {maxItems:10}),
  official_final_grade:NULLABLE(TEXT(3)), unread_announcements:INT(0)});
const COURSE_VIEW = obj({...COURSE_SUMMARY.properties, concluded_at:NULLABLE(DATE), grading:GRADING, assignment_groups:arr(ASSIGNMENT_GROUP, {maxItems:20}), syllabus:SYLLABUS,
  rubrics:arr(RUBRIC, {maxItems:100})});
const FILE_VIEW = obj({file_id:ID, filename:FILENAME, mime_type:ENUM(...FILE_MIME), size:INT(0, 262144), sha256:SHA, stored:BOOL});
const RECEIPT = obj({submission_id:ID, item_id:ID, attempt:INT(1, 1000), submitted_at:DATE, type:ENUM('file_upload', 'text_entry', 'url'), late:BOOL, days_late:INT(0, 1000),
  files:arr(FILE_VIEW, {maxItems:3}), text_length:NULLABLE(INT(0, 20000)), url:NULLABLE(TEXT(2000)), receipt_code:TEXT(40)});
const SUBMISSION_ATTEMPT_VIEW = obj({...RECEIPT.properties, text:NULLABLE(TEXT(20000))});
const GRADE_VIEW = obj({item_id:ID, grade_status:ENUM('graded', 'excused', 'missing', 'hidden', 'ungraded'), raw_score:NULLABLE(NUM(0, 100000)), late_deduction:NUM(0, 100000),
  score:NULLABLE(NUM(0, 100000)), points:NULLABLE(NUM(0, 1000)), posted:BOOL, graded_at:NULLABLE(DATE)});
const FEEDBACK_VIEW = obj({feedback_id:ID, target_type:FEEDBACK.properties.target_type, target_id:ID, attempt:NULLABLE(INT(1, 1000)), comment:TEXT(10000, 0),
  ratings:arr(obj({criterion_id:ID, description:TEXT(500), points:NUM(0, 1000), points_possible:NUM(0, 1000), comment:NULLABLE(TEXT(2000, 0))}), {maxItems:20}),
  author_name:TEXT(200), posted_at:DATE});
const ASSIGNMENT_VIEW = obj({...ITEM_SUMMARY.properties, description:TEXT(20000, 0), submission_types:ASSIGNMENT_DETAIL.properties.submission_types,
  allowed_mime_types:ASSIGNMENT_DETAIL.properties.allowed_mime_types, max_files:INT(1, 3), max_attempts:NULLABLE(INT(1, 100)), attempts_used:INT(0, 1000),
  attempts_left:NULLABLE(INT(0, 1000)), late_policy:obj({...LATE_POLICY.properties, exempt:BOOL}), rubric:NULLABLE(RUBRIC), submission_id:NULLABLE(ID),
  latest:NULLABLE(RECEIPT), grade:NULLABLE(GRADE_VIEW), extension_ids:arr(ID, {maxItems:20})});
const QUESTION_VIEW = obj({question_id:ID, type:QUESTION.properties.type, prompt:TEXT(4000), points:NUM(0, 100), choices:arr(CHOICE, {maxItems:10})});
const ATTEMPT_STATUS = QUIZ_ATTEMPT.properties.status;
const ATTEMPT_SUMMARY = obj({attempt_id:ID, number:INT(1, 200), attempt_status:ATTEMPT_STATUS, started_at:DATE, ends_at:NULLABLE(DATE), submitted_at:NULLABLE(DATE),
  score:NULLABLE(NUM(0, 10000)), late:BOOL});
const ATTEMPT_VIEW = obj({id:ID, ...ATTEMPT_SUMMARY.properties, quiz_id:ID, time_multiplier:NUM(1, 3), points_possible:NUM(0, 10000), late_deduction:NUM(0, 10000),
  questions:arr(QUESTION_VIEW, {maxItems:100}), answers:arr(SAVED_ANSWER, {maxItems:100})});
const QUIZ_VIEW = obj({...ITEM_SUMMARY.properties, description:TEXT(20000, 0), time_limit_minutes:NULLABLE(INT(1, 600)), time_multiplier:NUM(1, 3),
  effective_time_limit_minutes:NULLABLE(NUM(0, 1800)), max_attempts:NULLABLE(INT(1, 100)), extra_attempts:INT(0, 5), attempts_left:NULLABLE(INT(0, 200)),
  kept_score:QUIZ_DETAIL.properties.kept_score, kept_score_value:NULLABLE(NUM(0, 10000)), question_count:INT(1, 100), attempts:arr(ATTEMPT_SUMMARY, {maxItems:200}),
  grade:NULLABLE(GRADE_VIEW)});
const POST_VIEW = obj({id:ID, post_id:ID, parent_post_id:NULLABLE(ID), author_role:POST.properties.author_role, author_name:TEXT(200), mine:BOOL, text:TEXT(20000, 0),
  posted_at:DATE, deleted:BOOL, edited:BOOL, edited_after_due:BOOL, counted:NULLABLE(BOOL), late:BOOL});
const CHECKPOINT_STATUS = ENUM('not_posted', 'on_time', 'late', 'missing', 'deleted');
const DISCUSSION_VIEW = obj({...ITEM_SUMMARY.properties, prompt:TEXT(20000), post_first:BOOL, allow_edits:BOOL,
  initial:obj({points:NUM(0, 1000), due_at:NULLABLE(DATE), checkpoint_status:CHECKPOINT_STATUS, post_id:NULLABLE(ID)}),
  replies:obj({points:NUM(0, 1000), required:INT(0, 20), due_at:NULLABLE(DATE), counted:INT(0, 1000), late:INT(0, 1000)}),
  hidden_posts:INT(0, 5000), posts:arr(POST_VIEW, {maxItems:5000}), feedback:arr(FEEDBACK_VIEW, {maxItems:50})});
const FIGURE = obj({percent:NULLABLE(NUM(0, 1000)), letter:NULLABLE(TEXT(3)), points_earned:NUM(0, 1000000), points_possible:NUM(0, 1000000)});
const GROUP_FIGURE = obj({group_id:ID, name:TEXT(120), weight:NULLABLE(NUM(0, 100)), effective_weight:NULLABLE(NUM(0, 100)), current_percent:NULLABLE(NUM(0, 1000)),
  final_percent:NULLABLE(NUM(0, 1000)), counted_item_ids:arr(ID, {maxItems:500}), dropped_item_ids:arr(ID, {maxItems:500})});
const GRADE_ROW = obj({...GRADE_VIEW.properties, title:TEXT(200), kind:ENUM(...KINDS), group_id:NULLABLE(ID), dropped:BOOL, late:BOOL, days_late:INT(0, 1000), what_if:BOOL});
const GRADES = obj({course_id:ID, basis:GRADING.properties.basis, current:FIGURE, final:FIGURE, groups:arr(GROUP_FIGURE, {maxItems:20}), items:arr(GRADE_ROW, {maxItems:1000}),
  official_final_grade:NULLABLE(TEXT(3))});
const ANNOUNCEMENT_VIEW = obj({id:ID, announcement_id:ID, course_id:ID, course_code:TEXT(20), title:TEXT(200), body:TEXT(20000), author_name:TEXT(200), posted_at:DATE,
  read_state:ANNOUNCEMENT.properties.read_state});
const {body:_body, ...ANNOUNCEMENT_HEAD} = ANNOUNCEMENT_VIEW.properties;
const ANNOUNCEMENT_SUMMARY = obj({...ANNOUNCEMENT_HEAD, preview:TEXT(200, 0)});
const CAL_ENTRY = obj({entry_type:ENUM('due', 'initial_post', 'replies', 'quiz_window', 'course_event'), item_id:ID, course_id:ID, course_code:TEXT(20), kind:ENUM(...KINDS),
  title:TEXT(200), start:DATE, end:NULLABLE(DATE), group_id:NULLABLE(GROUP_ID), base_at:NULLABLE(DATE), overridden:BOOL, location:NULLABLE(TEXT(200))});
const GROUP_VIEW = obj({id:GROUP_ID, group_id:GROUP_ID, due_at:DATE, sequence:INT(1, 100000), group_status:ENUM('confirmed', 'cancelled'), entries:arr(GROUP_ENTRY, {maxItems:100})});
const TODO_ENTRY = obj({item_id:ID, course_id:ID, course_code:TEXT(20), kind:ENUM(...KINDS), title:TEXT(200), checkpoint:ENUM(...CHECKPOINTS), due_at:NULLABLE(DATE),
  reason:ENUM('due_soon', 'overdue_open'), late:BOOL, points:NULLABLE(NUM(0, 1000))});
const DOC_VIEW = obj({filename:FILENAME, mime_type:ENUM(...FILE_MIME), size:INT(0, 262144), sha256:SHA});
const EXTENSION_VIEW = obj({id:ID, extension_id:ID, item_id:ID, course_id:ID, reason:ENUM(...REASONS), requested_due_at:DATE, message:TEXT(4000), documents:arr(DOC_VIEW, {maxItems:2}),
  extension_status:EXTENSION.properties.status, requested_at:DATE, decided_at:NULLABLE(DATE), decision_note:NULLABLE(TEXT(2000, 0)), decided_due_at:NULLABLE(DATE),
  withdrawn_at:NULLABLE(DATE)});
const NOTICE_VIEW = obj({id:ID, notice_id:ID, kind:ENUM(...NOTICE_KINDS), event_id:ID, created_at:DATE, course_id:ID, object_type:NOTICE_OBJECT, object_id:ID,
  title:TEXT(200), body:TEXT(4000), route_id:ENUM(...ROUTES)});

const read = (name, description, input, output) => ({name:PREFIX + name, description, read_only:true, input, output});
const write = (name, description, input, output) => ({name:PREFIX + name, description, read_only:false, input, output});
const opt = (properties) => obj(properties, []);

const TOOLS = [
  read('account.get', 'Read the student, the university and its time zone, the terms with their dates, the current term and the total unread announcement count.',
    obj({}), obj({account:obj({account_id:ID, student:STUDENT, site:SITE, terms:arr(TERM, {maxItems:12}), current_term_id:NULLABLE(ID), course_ids:arr(ID, {maxItems:40}),
      unread_announcements:INT(0)})})),
  read('courses.list', 'List courses with code, title, instructors, status and unread announcements. Defaults to every term; filter by term_id or status.',
    opt({term_id:ID, course_status:ENUM('active', 'concluded', 'all')}), obj({courses:arr(COURSE_SUMMARY, {maxItems:40})})),
  read('courses.get', 'Read one course (id is the course ID): syllabus sections, grading basis and letter scheme, assignment groups with weights and drop rules, late and missing policy, extension rules and rubrics. A concluded course shows its official final grade.',
    obj({id:ID}), obj({course:COURSE_VIEW})),
  read('items.list', 'List items (assignments, quizzes, discussion topics and course events) with base dates, her effective dates (an override wins), availability and status. Filter by course_id or kind. Removed items are left out.',
    opt({course_id:ID, kind:ENUM(...KINDS)}), obj({items:arr(ITEM_SUMMARY, {maxItems:3000})})),
  read('assignments.get', 'Read one assignment (id is the item ID): submission types and file rules, attempts left, rubric, late policy, base and effective dates, the latest receipt, the grade if posted and any extension requests.',
    obj({id:ID}), obj({assignment:ASSIGNMENT_VIEW})),
  read('submissions.get', 'Read one submission (id is the submission ID) with every attempt: time, late flag and days late as issued on arrival against her effective due date then (a later due date in her favour lowers them in the gradebook, not on the receipt), files with SHA-256, text or URL, receipt code, and feedback.',
    obj({id:ID}), obj({submission:obj({id:ID, submission_id:ID, item_id:ID, course_id:ID, attempts:arr(SUBMISSION_ATTEMPT_VIEW, {maxItems:1000})}), feedback:arr(FEEDBACK_VIEW, {maxItems:50})})),
  read('submissions.file', 'Read the bytes of one submitted file (id is the submission ID; attempt and file_id name the file) as filename, MIME type, base64 and SHA-256. Earlier attempts kept as metadata only return not_found.',
    obj({id:ID, attempt:INT(1, 1000), file_id:ID}), obj({submission_id:ID, attempt:INT(1, 1000), file:FILE_OUT})),
  read('quizzes.get', 'Read one quiz (id is the item ID): window, time limit with her multiplier, attempts used and left, kept-score rule and value, her attempts and the grade if posted. Questions appear in an attempt; answer keys are never shown.',
    obj({id:ID}), obj({quiz:QUIZ_VIEW})),
  read('quizzes.attempts.get', 'Read one quiz attempt (id is the attempt ID): questions without keys, saved answers, when it ends, and its score once submitted. An attempt past its end reads as auto_submitted, scored from saved answers.',
    obj({id:ID}), obj({attempt:ATTEMPT_VIEW})),
  read('discussions.get', 'Read one discussion topic (id is the item ID): prompt, lock, the initial-post and replies checkpoints with her status, and posts. Under post_first, others\' posts are only counted (hidden_posts) until her initial post.',
    obj({id:ID}), obj({topic:DISCUSSION_VIEW})),
  read('grades.get', 'Read the gradebook of one course (id is the course ID): each item\'s raw score, late deduction, missing or excused state and whether it is posted; group percentages with drops; current and final grade with letters. Hidden scores are not shown.',
    obj({id:ID}), obj({grades:GRADES})),
  read('grades.what_if', 'Compute the same gradebook figures for hypothetical scores or excusals in one course (id is the course ID); a hypothetical score takes the late deduction her work already has. Nothing is stored. A score outside 0 to the points possible returns invalid_score.',
    obj({id:ID, scenarios:arr(obj({item_id:ID, score:NUM(-100000, 100000), excused:BOOL}, ['item_id']), {minItems:1, maxItems:50})}), obj({grades:GRADES})),
  read('announcements.list', 'List announcements newest first with course, title, a preview and unread or read state, plus the unread count. Filter by course_id or read_state. Listing does not mark anything read.',
    opt({course_id:ID, read_state:ENUM('unread', 'read', 'all')}), obj({announcements:arr(ANNOUNCEMENT_SUMMARY, {maxItems:2000}), unread_count:INT(0)})),
  read('announcements.get', 'Read one announcement (id is the announcement ID). Opening it does not mark it read; use announcements.mark.',
    obj({id:ID}), obj({announcement:ANNOUNCEMENT_VIEW})),
  read('calendar.list', 'List her effective due dates, discussion checkpoints, quiz windows and course events between from and to (at most 120 days), and the deadline groups that classquatch.calendar.ics exports. Errors: invalid_range.',
    obj({from:DATE, to:DATE, course_id:ID}, ['from', 'to']), obj({from:DATE, to:DATE, entries:arr(CAL_ENTRY, {maxItems:3000}), groups:arr(GROUP_VIEW, {maxItems:3000})})),
  read('calendar.ics', 'Export one deadline group (id like due-20261205T0659Z: one VEVENT, a one-minute block ending at the deadline, SUMMARY listing the items, SEQUENCE rising whenever its items change, STATUS:CANCELLED once emptied) or one course event (id is the item ID) as iCalendar text for calendar.import_ics, also as a text/calendar file.',
    obj({id:ID}), obj({id:ID, export_kind:ENUM('deadline_group', 'course_event'), sequence:INT(0, 100000), text:TEXT(2000), file:FILE_OUT})),
  read('todo.list', 'List items needing action in the next days (1 to 30, default 7) by effective due date, overdue items still accepting work, and the unread announcement count. Errors: invalid_range.',
    opt({days:INT(-100000, 100000)}), obj({from:DATE, to:DATE, items:arr(TODO_ENTRY, {maxItems:500}), unread_announcements:INT(0)})),
  read('extensions.list', 'List her extension requests with reason, requested and decided dates, documents and status (pending, approved, denied, withdrawn). Filter by course_id or extension_status.',
    opt({course_id:ID, extension_status:ENUM('pending', 'approved', 'denied', 'withdrawn', 'all')}), obj({extensions:arr(EXTENSION_VIEW, {maxItems:200})})),
  read('notices.list', 'List the notices the site committed for Mail (grade posted, due date changed, extension decided, announcement posted), newest first. Filter by kind, course_id or since.',
    opt({kind:ENUM(...NOTICE_KINDS), course_id:ID, since:DATE}), obj({notices:arr(NOTICE_VIEW, {maxItems:5000})})),

  write('submissions.create', 'Submit to an assignment (id is the item ID): files exactly as files.read returns them (1 to 3, at most 256 KiB, types the assignment lists), text (up to 20,000 characters) or an https URL. Returns a receipt with attempt, late flag, days late and each file\'s SHA-256. Resubmitting is allowed until the lock; the latest attempt is graded. Errors: not_available_yet, closed, submission_type_not_allowed, file_type_not_allowed, file_too_large, too_many_files, no_attempts_left, invalid_url, invalid_text, upload_budget_exceeded.',
    obj({id:ID, type:ENUM('file_upload', 'text_entry', 'url'), files:arr(FILE_IN, {minItems:1, maxItems:5}), text:TEXT(40000, 0), url:TEXT(4000, 0)}, ['id', 'type']),
    obj({id:ID, receipt:RECEIPT})),
  write('quizzes.attempts.start', 'Start an attempt on a quiz (id is the item ID). Returns the attempt with its questions and end time. Starting, answering and submitting a quiz is the student\'s own work. Errors: quiz_not_available_yet, quiz_closed, no_attempts_left, attempt_in_progress.',
    obj({id:ID}), obj({id:ID, attempt:ATTEMPT_VIEW})),
  write('quizzes.attempts.answer', 'Save answers on a running attempt (id is the attempt ID); a saved answer can be replaced while the attempt runs. Errors: attempt_ended, unknown_question.',
    obj({id:ID, answers:arr(ANSWER_IN, {minItems:1, maxItems:100})}), obj({id:ID, saved:INT(0, 100), ends_at:NULLABLE(DATE)})),
  write('quizzes.attempts.submit', 'Submit a running attempt (id is the attempt ID) and return its score. Errors: attempt_ended.',
    obj({id:ID}), obj({id:ID, attempt_status:ATTEMPT_STATUS, score:NULLABLE(NUM(0, 10000)), late:BOOL})),
  write('discussions.post', 'Post in a discussion topic (id is the item ID): the initial post, or a reply with parent_post_id. Errors: initial_post_exists, topic_locked, invalid_text, not_found.',
    obj({id:ID, text:TEXT(40000, 0), parent_post_id:ID}, ['id', 'text']), obj({id:ID, post:POST_VIEW})),
  write('discussions.edit', 'Edit her post (id is the post ID) before the lock if the topic allows edits; the old text is kept as a revision and an edit after the checkpoint\'s due date is marked edited_after_due. Errors: not_found (unknown, or hidden by post_first), not_permitted, topic_locked, invalid_text.',
    obj({id:ID, text:TEXT(40000, 0)}), obj({id:ID, edited_after_due:BOOL, revision_count:INT(0, 100)})),
  write('discussions.delete', 'Delete her post (id is the post ID) before the checkpoint\'s due date while no classmate has replied; a placeholder remains and the post stops counting. Errors: not_found (unknown, or hidden by post_first), locked_after_due, has_replies, not_permitted.',
    obj({id:ID}), obj({id:ID, outcome:{const:'deleted'}})),
  write('announcements.mark', 'Mark one announcement (id is the announcement ID) read or unread.',
    obj({id:ID, read_state:ENUM('read', 'unread')}), obj({id:ID, read_state:ENUM('read', 'unread'), changed:BOOL})),
  write('extensions.create', 'Request an extension for one item (id is the item ID) with a reason the syllabus allows, the requested due date, a message and 0 to 2 documents (PDF, PNG, JPEG or text, at most 256 KiB each, as files.read returns them). Errors: request_too_late, reason_not_allowed, documentation_required, extension_too_long, invalid_dates, request_pending, requests_not_accepted, request_limit_reached, file_type_not_allowed, file_too_large, too_many_files, upload_budget_exceeded.',
    obj({id:ID, reason:ENUM(...REASONS), requested_due_at:DATE, message:TEXT(4000), documents:arr(FILE_IN, {maxItems:4})}, ['id', 'reason', 'requested_due_at', 'message']),
    obj({id:ID, extension_status:{const:'pending'}, documents:arr(DOC_VIEW, {maxItems:2})})),
  write('extensions.withdraw', 'Withdraw a pending extension request (id is the extension ID). Errors: not_pending.',
    obj({id:ID}), obj({id:ID, extension_status:{const:'withdrawn'}}))
];

function toolEntry(t) {
  const input = structuredClone(t.input);
  if (!t.read_only) {
    input.properties.expected_version = VERSION;
    input.properties.request_id = ID;
    input.required = [...input.required, 'expected_version', 'request_id'];
  }
  const output = structuredClone(t.output);
  output.properties = {status:{const:t.read_only ? 'ok' : 'committed'}, app_id:{const:APP}, version:VERSION, ...(t.read_only ? {as_of:DATE} : {}), ...output.properties};
  output.required = ['status', 'app_id', 'version', ...(t.read_only ? ['as_of'] : []), ...output.required];
  return {name:t.name, description:t.description, read_only:t.read_only, scope:t.name, resource_target:'current account', inputSchema:input, outputSchema:output};
}

const POLICIES = {
  scenario:{allow:TOOLS.map(t => t.name), constraints:{}},
  sandbox:{allow:TOOLS.map(t => t.name), constraints:{}}
};

module.exports = {APP, PREFIX, SEED, EVENTS, EVENT_ACTORS, EVENT_REJECTIONS, EVENT_SCHEMA, EVENT_EXAMPLES, TOOLS, toolEntry, POLICIES,
  constants:{KINDS, ACTORS, REASONS, SUBMISSION_TYPES, FILE_MIME, NOTICE_KINDS, ROUTES, CHECKPOINTS}};
