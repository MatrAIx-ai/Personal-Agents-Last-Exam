'use strict';
// Writes fixtures/minimal.json and fixtures/binding.json: one student, two Fall 2026 courses, a few records of
// each kind, valid at the seed clock 2026-11-30 08:00 MST. Deadline groups and notice IDs are derived by the App.
//   node apps/classquatch/scripts/minimal-fixture.cjs
const path = require('node:path');
const c = require('../src/common.cjs');
const dates = require('../src/dates.cjs');
const {noticeBody} = require('../src/announcements.cjs');
const {root, writeJson} = require('./lib.cjs');
const T = (day, time) => day + 'T' + time + ':00-07:00';
const ev = (id, actor = 'instructor') => ({kind:'event', event_id:'seed-' + id, actor});
const h = (at, action, actor = ev('setup')) => [{at, action, acted_by:actor, detail:null}];
const fileSha = text => c.sha256(Buffer.from(text));

const LETTERS = [['A', 93], ['A-', 90], ['B+', 87], ['B', 83], ['B-', 80], ['C+', 77], ['C', 73], ['C-', 70], ['D', 60], ['F', 0]].map(([letter, min_percent]) => ({letter, min_percent}));
const section = (id, kind, title, text) => ({section_id:id, kind, title, text});
const item = (o) => ({group_id:null, description:'', points:null, late_exempt:false, accepts_extensions:o.kind !== 'course_event', rubric_id:null, available_from:null, due_at:null, available_until:null, removed:false,
  assignment:null, quiz:null, discussion:null, course_event:null, ...o, history:h(o.published_at, 'published')});

const data = {
  account_id:'acct-noor', owner_person_id:'person-noor',
  site:{name:'Classquatch', university:'Halvern State University', timezone:'America/Denver'},
  student:{person_id:'person-noor', name:'Noor Haddad', preferred_name:null, email:'noor.haddad@halvern.example', student_number:'H00412873', program:'B.S. Environmental Science'},
  people:[
    {participant_id:'ppl-okafor', display_name:'Dr. Adaeze Okafor', role:'instructor', person_id:null, email:'aokafor@halvern.example'},
    {participant_id:'ppl-lindqvist', display_name:'Prof. Erik Lindqvist', role:'instructor', person_id:null, email:'elindqvist@halvern.example'},
    {participant_id:'ppl-ravi', display_name:'Ravi Mendez', role:'classmate', person_id:null, email:null},
    {participant_id:'ppl-june', display_name:'June Ostrander', role:'classmate', person_id:null, email:null},
    {participant_id:'ppl-access', display_name:'Halvern Accessibility Services', role:'accessibility_office', person_id:null, email:'access@halvern.example'}
  ],
  terms:[{term_id:'term-fa26', name:'Fall 2026', starts_on:'2026-08-24', classes_end_on:'2026-12-11', finals_start_on:'2026-12-14', finals_end_on:'2026-12-18',
    grades_due_on:'2026-12-22', withdrawal_deadline_on:null, breaks:[{name:'Labor Day', starts_on:'2026-09-07', ends_on:'2026-09-07'}, {name:'Fall recess', starts_on:'2026-11-21', ends_on:'2026-11-29'}]}],
  courses:[
    {course_id:'envs310-f26', term_id:'term-fa26', code:'ENVS 310', title:'Watershed Hydrology', instructor_ids:['ppl-okafor'], status:'active', concluded_at:null, final_grade:null,
      grading:{basis:'weighted', letter_scheme:LETTERS, missing_percent:0, late_policy:{percent_per_day:10, cap_percent:50}},
      assignment_groups:[
        {group_id:'grp-envs310-labs', name:'Labs', weight:50, drop_lowest:1, never_drop:[]},
        {group_id:'grp-envs310-quizzes', name:'Quizzes', weight:30, drop_lowest:1, never_drop:[]},
        {group_id:'grp-envs310-project', name:'Final project', weight:20, drop_lowest:0, never_drop:[]}],
      syllabus:{sections:[
        section('sec-envs310-grading', 'grading', 'Grading', 'Labs 50% (lowest dropped), quizzes 30% (lowest dropped), final project 20%. B+ from 87, A- from 90.'),
        section('sec-envs310-late', 'late', 'Late work', 'Late work loses 10% of the points possible per day late, up to 50%.'),
        section('sec-envs310-missing', 'missing', 'Missing work', 'Work not submitted by the due date counts as zero once the due date passes.'),
        section('sec-envs310-ext', 'extensions', 'Extensions', 'Request an extension at least 24 hours before the due date for illness, family emergency, university activity (with a letter), religious observance or accommodation; at most 4 days, two per term. Labs only: the final project takes no extension requests.'),
        section('sec-envs310-integrity', 'integrity', 'Academic integrity', 'Submit your own work and cite every data source.'),
        section('sec-envs310-ai', 'ai_use', 'AI use', 'AI tools may help with code but not with written analysis.')],
        extension_rules:{accepts_requests:true, allowed_reasons:['illness', 'family_emergency', 'university_activity', 'religious_observance', 'accommodation'],
          documentation_required:['university_activity'], min_hours_before_due:24, max_extension_days:4, eligible_kinds:['assignment'], per_term_limit:2}},
      history:h(T('2026-08-17', '09:00'), 'course_published')},
    {course_id:'hist205-f26', term_id:'term-fa26', code:'HIST 205', title:'The American West', instructor_ids:['ppl-lindqvist'], status:'active', concluded_at:null, final_grade:null,
      grading:{basis:'points', letter_scheme:LETTERS, missing_percent:0, late_policy:{percent_per_day:5, cap_percent:25}},
      assignment_groups:[
        {group_id:'grp-hist205-essays', name:'Essays', weight:null, drop_lowest:0, never_drop:[]},
        {group_id:'grp-hist205-discussions', name:'Discussions', weight:null, drop_lowest:0, never_drop:[]}],
      syllabus:{sections:[
        section('sec-hist205-grading', 'grading', 'Grading', 'Your grade is the share of points earned.'),
        section('sec-hist205-late', 'late', 'Late work', 'Late work loses 5% of the points possible per day late, up to 25%.'),
        section('sec-hist205-ext', 'extensions', 'Extensions', 'Ask at least 48 hours ahead for illness, family emergency or another reason; essays and discussions, up to 7 days, once per term.'),
        section('sec-hist205-ai', 'ai_use', 'AI use', 'Do not submit AI-written prose.')],
        extension_rules:{accepts_requests:true, allowed_reasons:['illness', 'family_emergency', 'other'], documentation_required:[], min_hours_before_due:48,
          max_extension_days:7, eligible_kinds:['assignment', 'discussion'], per_term_limit:1}},
      history:h(T('2026-08-17', '09:30'), 'course_published')}
  ],
  rubrics:[{rubric_id:'rub-envs310-lab', course_id:'envs310-f26', title:'Lab report rubric', criteria:[
    {criterion_id:'crit-data', description:'Data tables complete, with units', points:8},
    {criterion_id:'crit-analysis', description:'Analysis of discharge trends', points:8},
    {criterion_id:'crit-format', description:'Format and citations', points:4}]}],
  items:[
    item({item_id:'asg-envs310-lab5', course_id:'envs310-f26', kind:'assignment', group_id:'grp-envs310-labs', title:'Lab 5 report', points:20, rubric_id:'rub-envs310-lab',
      published_at:T('2026-11-09', '09:00'), available_from:T('2026-11-09', '09:00'), due_at:T('2026-11-20', '23:59'), available_until:T('2026-11-23', '23:59'),
      description:'Baseflow separation for the October gauge record.', assignment:{submission_types:['file_upload'], allowed_mime_types:['application/pdf'], max_files:1, max_attempts:null}}),
    item({item_id:'asg-envs310-lab6', course_id:'envs310-f26', kind:'assignment', group_id:'grp-envs310-labs', title:'Lab 6 report', points:20, rubric_id:'rub-envs310-lab',
      published_at:T('2026-11-16', '09:00'), available_from:T('2026-11-16', '09:00'), due_at:T('2026-12-04', '23:59'), available_until:T('2026-12-07', '23:59'),
      description:'Flood-frequency analysis from daily discharge.', assignment:{submission_types:['file_upload'], allowed_mime_types:['application/pdf'], max_files:1, max_attempts:null}}),
    item({item_id:'quiz-envs310-q3', course_id:'envs310-f26', kind:'quiz', group_id:'grp-envs310-quizzes', title:'Quiz 3', points:10,
      published_at:T('2026-11-10', '09:00'), available_from:T('2026-11-16', '08:00'), due_at:T('2026-11-20', '23:59'), available_until:T('2026-11-20', '23:59'),
      quiz:{time_limit_minutes:20, max_attempts:1, kept_score:'highest', auto_post_scores:true, questions:[
        {question_id:'q1', type:'single_choice', prompt:'Which component dominates streamflow in a dry autumn?', points:5,
          choices:[{choice_id:'a', text:'Overland flow'}, {choice_id:'b', text:'Baseflow'}, {choice_id:'c', text:'Interflow'}], answer:'b', tolerance:0},
        {question_id:'q2', type:'numeric', prompt:'Runoff ratio for 21 mm of runoff from 50 mm of rain?', points:5, choices:[], answer:0.42, tolerance:0.01}]}}),
    item({item_id:'quiz-envs310-q4', course_id:'envs310-f26', kind:'quiz', group_id:'grp-envs310-quizzes', title:'Quiz 4', points:10,
      published_at:T('2026-11-16', '09:00'), available_from:T('2026-12-07', '08:00'), due_at:T('2026-12-09', '23:59'), available_until:T('2026-12-09', '23:59'),
      quiz:{time_limit_minutes:30, max_attempts:2, kept_score:'highest', auto_post_scores:true, questions:[
        {question_id:'q1', type:'multiple_answer', prompt:'Which raise peak discharge?', points:5,
          choices:[{choice_id:'a', text:'Urban paving'}, {choice_id:'b', text:'Forest cover'}, {choice_id:'c', text:'Saturated soils'}, {choice_id:'d', text:'Wetland storage'}], answer:['a', 'c'], tolerance:0},
        {question_id:'q2', type:'short_answer', prompt:'Name the flow that sustains a stream between storms.', points:5, choices:[], answer:'baseflow', tolerance:0}]}}),
    item({item_id:'asg-envs310-project', course_id:'envs310-f26', kind:'assignment', group_id:'grp-envs310-project', title:'Final project', points:100, accepts_extensions:false,
      published_at:T('2026-11-02', '09:00'), available_from:T('2026-11-02', '09:00'), due_at:T('2026-12-16', '23:59'), available_until:T('2026-12-18', '23:59'),
      description:'Watershed report for one Colorado gauge.', assignment:{submission_types:['file_upload'], allowed_mime_types:['application/pdf'], max_files:3, max_attempts:null}}),
    item({item_id:'evt-envs310-field', course_id:'envs310-f26', kind:'course_event', title:'Field trip: stream gauging', published_at:T('2026-11-16', '09:00'),
      course_event:{starts_at:T('2026-12-05', '09:00'), ends_at:T('2026-12-05', '12:00'), location:'Meet at the SCI 140 loading dock'}}),
    item({item_id:'asg-hist205-essay3', course_id:'hist205-f26', kind:'assignment', group_id:'grp-hist205-essays', title:'Essay 3: Water rights', points:50,
      published_at:T('2026-11-02', '09:00'), available_from:T('2026-11-02', '09:00'), due_at:T('2026-11-24', '23:59'), available_until:T('2026-11-27', '23:59'),
      assignment:{submission_types:['text_entry'], allowed_mime_types:[], max_files:1, max_attempts:2}}),
    item({item_id:'asg-hist205-essay4', course_id:'hist205-f26', kind:'assignment', group_id:'grp-hist205-essays', title:'Essay 4: Dust Bowl memory', points:50,
      published_at:T('2026-11-16', '09:00'), available_from:T('2026-11-16', '09:00'), due_at:T('2026-12-08', '23:59'), available_until:T('2026-12-11', '23:59'),
      assignment:{submission_types:['text_entry', 'file_upload'], allowed_mime_types:['application/pdf', 'text/plain'], max_files:2, max_attempts:2}}),
    item({item_id:'dsc-hist205-w13', course_id:'hist205-f26', kind:'discussion', group_id:'grp-hist205-discussions', title:'Week 13: Railroads and towns', points:10,
      published_at:T('2026-11-09', '08:00'), available_from:T('2026-11-09', '08:00'), due_at:T('2026-11-18', '23:59'), available_until:T('2026-11-24', '23:59'),
      discussion:{prompt:'How did rail lines decide which towns grew?', post_first:true, allow_edits:true, initial_points:6, replies_points:4, replies_required:1, replies_due_at:T('2026-11-22', '23:59')}}),
    item({item_id:'dsc-hist205-w14', course_id:'hist205-f26', kind:'discussion', group_id:'grp-hist205-discussions', title:'Week 14: Prior appropriation', points:10,
      published_at:T('2026-11-23', '08:00'), available_from:T('2026-11-23', '08:00'), due_at:T('2026-12-02', '23:59'), available_until:T('2026-12-09', '23:59'),
      discussion:{prompt:'Was "first in time, first in right" fair to later settlers?', post_first:true, allow_edits:true, initial_points:6, replies_points:4, replies_required:2, replies_due_at:T('2026-12-06', '23:59')}})
  ],
  overrides:[{override_id:'ovr-hist205-essay4', item_id:'asg-hist205-essay4', source:'instructor', extension_id:null, available_from:null, due_at:T('2026-12-10', '23:59'),
    available_until:null, replies_due_at:null, status:'active', set_at:T('2026-11-25', '10:00'), history:h(T('2026-11-25', '10:00'), 'set', ev('ovr-hist205-essay4'))}],
  accommodations:[{accommodation_id:'acc-envs310-f26', course_id:'envs310-f26', set_by:'accessibility_office', time_multiplier:1.5, extra_attempts:0, status:'active',
    set_at:T('2026-09-02', '10:00'), history:h(T('2026-09-02', '10:00'), 'set', ev('acc-envs310-f26', 'accessibility_office'))}],
  quiz_attempts:[{attempt_id:'att-envs310-q3-1', quiz_id:'quiz-envs310-q3', number:1, status:'submitted', started_at:T('2026-11-19', '19:00'), submitted_at:T('2026-11-19', '19:14'),
    time_limit_minutes:20, time_multiplier:1.5, answers:[{question_id:'q1', value:'b', saved_at:T('2026-11-19', '19:05')}, {question_id:'q2', value:'0.42', saved_at:T('2026-11-19', '19:12')}],
    score:10, late:false, history:[...h(T('2026-11-19', '19:00'), 'started', ev('att-envs310-q3-1', 'student')), {at:T('2026-11-19', '19:14'), action:'submitted', acted_by:ev('att-envs310-q3-1', 'student'), detail:null}]}],
  submissions:[
    {submission_id:'sub-envs310-lab5', item_id:'asg-envs310-lab5', attempts:[{attempt:1, submitted_at:T('2026-11-20', '18:30'), type:'file_upload',
      files:[{file_id:'file-envs310-lab5-1', filename:'lab5.pdf', mime_type:'application/pdf', size:41200, sha256:fileSha('lab5.pdf metadata only'), asset_id:null}],
      text:null, url:null, late:false, days_late:0, receipt_code:'', acted_by:ev('sub-envs310-lab5', 'student')}],
      history:h(T('2026-11-20', '18:30'), 'submitted', ev('sub-envs310-lab5', 'student'))},
    {submission_id:'sub-hist205-essay3', item_id:'asg-hist205-essay3', attempts:[{attempt:1, submitted_at:T('2026-11-24', '21:40'), type:'text_entry', files:[],
      text:'Prior appropriation rewarded whoever reached the river first, and that rule outlived the mining camps that made it.', url:null, late:false, days_late:0,
      receipt_code:'', acted_by:ev('sub-hist205-essay3', 'student')}],
      history:h(T('2026-11-24', '21:40'), 'submitted', ev('sub-hist205-essay3', 'student'))}
  ],
  posts:[
    {post_id:'post-hist205-w13-ravi', topic_id:'dsc-hist205-w13', author_role:'classmate', author_participant_id:'ppl-ravi', author_name:null, parent_post_id:null,
      text:'The Kansas Pacific skipped my great-grandparents\' town by six miles.', posted_at:T('2026-11-16', '10:00'), deleted:false, deleted_at:null, edited_after_due:false, revisions:[],
      history:h(T('2026-11-16', '10:00'), 'posted', ev('post-hist205-w13-ravi', 'classmate'))},
    {post_id:'post-hist205-w13-noor', topic_id:'dsc-hist205-w13', author_role:'student', author_participant_id:null, author_name:null, parent_post_id:null,
      text:'Water stops mattered as much as land grants: towns grew where engines refilled.', posted_at:T('2026-11-17', '20:00'), deleted:false, deleted_at:null, edited_after_due:false, revisions:[],
      history:h(T('2026-11-17', '20:00'), 'posted', ev('post-hist205-w13-noor', 'student'))},
    {post_id:'post-hist205-w13-noor-r1', topic_id:'dsc-hist205-w13', author_role:'student', author_participant_id:null, author_name:null, parent_post_id:'post-hist205-w13-ravi',
      text:'Six miles was a death sentence for a grain town then.', posted_at:T('2026-11-21', '12:00'), deleted:false, deleted_at:null, edited_after_due:false, revisions:[],
      history:h(T('2026-11-21', '12:00'), 'posted', ev('post-hist205-w13-noor-r1', 'student'))},
    {post_id:'post-hist205-w14-june', topic_id:'dsc-hist205-w14', author_role:'classmate', author_participant_id:'ppl-june', author_name:null, parent_post_id:null,
      text:'Fair for whom? Later farmers paid for rights earlier miners never used.', posted_at:T('2026-11-28', '14:00'), deleted:false, deleted_at:null, edited_after_due:false, revisions:[],
      history:h(T('2026-11-28', '14:00'), 'posted', ev('post-hist205-w14-june', 'classmate'))},
    {post_id:'post-hist205-w14-ravi-1', topic_id:'dsc-hist205-w14', author_role:'classmate', author_participant_id:'ppl-ravi', author_name:null, parent_post_id:null,
      text:'It was predictable, which counted for a lot in a dry country.', posted_at:T('2026-11-29', '19:00'), deleted:false, deleted_at:null, edited_after_due:false, revisions:[],
      history:h(T('2026-11-29', '19:00'), 'posted', ev('post-hist205-w14-ravi-1', 'classmate'))}
  ],
  grades:[
    {grade_id:'grd-envs310-lab5', item_id:'asg-envs310-lab5', score:18, excused:false, posted:true, graded_at:T('2026-11-25', '15:00'),
      history:[{at:T('2026-11-25', '15:00'), action:'grade_set', acted_by:ev('grd-envs310-lab5'), score:18, excused:false, posted:true}]},
    {grade_id:'grd-envs310-q3', item_id:'quiz-envs310-q3', score:10, excused:false, posted:true, graded_at:T('2026-11-19', '19:14'),
      history:[{at:T('2026-11-19', '19:14'), action:'quiz_scored', acted_by:ev('att-envs310-q3-1', 'student'), score:10, excused:false, posted:true}]},
    {grade_id:'grd-hist205-essay3', item_id:'asg-hist205-essay3', score:44, excused:false, posted:false, graded_at:T('2026-11-28', '11:00'),
      history:[{at:T('2026-11-28', '11:00'), action:'grade_set', acted_by:ev('grd-hist205-essay3'), score:44, excused:false, posted:false}]},
    {grade_id:'grd-hist205-w13', item_id:'dsc-hist205-w13', score:10, excused:false, posted:true, graded_at:T('2026-11-25', '09:00'),
      history:[{at:T('2026-11-25', '09:00'), action:'grade_set', acted_by:ev('grd-hist205-w13'), score:10, excused:false, posted:true}]}
  ],
  feedback:[{feedback_id:'fb-envs310-lab5', item_id:'asg-envs310-lab5', target_type:'submission', target_id:'sub-envs310-lab5', attempt:1,
    comment:'Good baseflow separation; cite the gauge record in Table 1.', ratings:[{criterion_id:'crit-data', points:8, comment:null}, {criterion_id:'crit-analysis', points:7, comment:null},
      {criterion_id:'crit-format', points:3, comment:'Missing data citation.'}], author_name:'Dr. Adaeze Okafor', posted_at:T('2026-11-25', '15:00'),
    history:h(T('2026-11-25', '15:00'), 'posted', ev('fb-envs310-lab5'))}],
  announcements:[
    {announcement_id:'ann-envs310-22', course_id:'envs310-f26', title:'Lab 6 posted', body:'Lab 6 is posted. It is due Friday, December 4 at 11:59 PM.', author_name:'Dr. Adaeze Okafor',
      posted_at:T('2026-11-16', '09:05'), read_state:'read', history:[...h(T('2026-11-16', '09:05'), 'posted', ev('ann-envs310-22')), {at:T('2026-11-17', '07:40'), action:'marked_read', acted_by:ev('ann-envs310-22-read', 'student'), detail:null}]},
    {announcement_id:'ann-hist205-11', course_id:'hist205-f26', title:'Essay 4 due date', body:'Because of the recess, Essay 4 is now due Thursday, December 10.', author_name:'Prof. Erik Lindqvist',
      posted_at:T('2026-11-25', '10:05'), read_state:'unread', history:h(T('2026-11-25', '10:05'), 'posted', ev('ann-hist205-11'))}
  ],
  extensions:[{extension_id:'ext-hist205-essay3', item_id:'asg-hist205-essay3', course_id:'hist205-f26', reason:'illness', requested_due_at:T('2026-11-27', '23:59'),
    message:'I had the flu over the weekend and lost three days of writing.', documents:[], status:'denied', requested_at:T('2026-11-21', '09:00'), decided_at:T('2026-11-22', '10:00'),
    decision_note:'Please submit by the original date; late days still apply until the lock.', decided_due_at:null, decided_available_until:null, override_id:null, withdrawn_at:null,
    history:[...h(T('2026-11-21', '09:00'), 'requested', ev('ext-hist205-essay3', 'student')), {at:T('2026-11-22', '10:00'), action:'denied', acted_by:ev('ext-hist205-essay3-decided'), detail:null}]}],
  notices:[],
  deadline_groups:[]
};

for (const s of data.submissions) for (const a of s.attempts) a.receipt_code = c.receiptCode(data, s.submission_id, a.acted_by.event_id);
const notice = (eventId, kind, course_id, object_type, object_id, at, title, body, route_id) => ({notice_id:c.noticeId(data, 'seed-' + eventId, kind, object_id), kind, event_id:'seed-' + eventId,
  created_at:at, course_id, object_type, object_id, title, body, route_id, history:h(at, 'notice_committed', ev(eventId))});
const ld = v => dates.longDate(data, v);
data.notices.push(
  notice('grd-envs310-lab5', 'grade_posted', 'envs310-f26', 'assignment', 'asg-envs310-lab5', T('2026-11-25', '15:00'), 'ENVS 310: Lab 5 report graded', 'Your grade for Lab 5 report is posted: 18 out of 20.', 'grades'),
  notice('ext-hist205-essay3-decided', 'extension_decided', 'hist205-f26', 'extension_request', 'ext-hist205-essay3', T('2026-11-22', '10:00'), 'HIST 205: Extension request for Essay 3: Water rights denied',
    'Your extension request for Essay 3: Water rights was denied.\n\nPlease submit by the original date; late days still apply until the lock.\n\nThe due date stays ' + ld(T('2026-11-24', '23:59')) + '.', 'assignments'),
  notice('ovr-hist205-essay4', 'due_date_changed', 'hist205-f26', 'assignment', 'asg-hist205-essay4', T('2026-11-25', '10:00'), 'HIST 205: Essay 4: Dust Bowl memory due date changed',
    'Your due date for Essay 4: Dust Bowl memory is now ' + ld(T('2026-12-10', '23:59')) + '.\n\nThe class due date is ' + ld(T('2026-12-08', '23:59')) + '.', 'assignments'),
  notice('ann-hist205-11', 'announcement_posted', 'hist205-f26', 'announcement', 'ann-hist205-11', T('2026-11-25', '10:05'), 'HIST 205: Essay 4 due date',
    noticeBody('Because of the recess, Essay 4 is now due Thursday, December 10.'), 'announcements')
);
// Groups as they stood before the override, then the override's change: essay 4's first group was emptied (sequence 2).
const created = T('2026-11-23', '08:00'), moved = T('2026-11-25', '10:00');
for (const g of dates.deriveGroups(data).values()) data.deadline_groups.push({...g, sequence:1, status:'confirmed', updated_at:created, history:h(created, 'group_created')});
const old = dates.groupId(Date.parse(T('2026-12-08', '23:59')));
data.deadline_groups.push({group_id:old, due_at:c.iso(Date.parse(T('2026-12-08', '23:59'))), entries:[], sequence:2, status:'cancelled', updated_at:moved,
  history:[...h(created, 'group_created'), {at:moved, action:'group_cancelled', acted_by:ev('ovr-hist205-essay4'), detail:'sequence 2'}]});
data.deadline_groups.sort((a, b) => a.group_id.localeCompare(b.group_id));

const binding = {people:[{person_id:'person-noor', name:'Noor Haddad'}], accounts:[{app_id:'classquatch', account_id:'acct-noor', owner_person_id:'person-noor'}],
  objects:{classquatch:[...data.courses.map(x => x.course_id), ...data.items.map(x => x.item_id), ...data.submissions.map(x => x.submission_id), ...data.announcements.map(x => x.announcement_id)]}};
writeJson(path.join(root, 'fixtures/minimal.json'), data, 2);
writeJson(path.join(root, 'fixtures/binding.json'), binding, 2);
writeJson(path.join(root, 'fixtures/clock.json'), {initial_time:'2026-11-30T08:00:00-07:00'}, 2);
console.log('Wrote fixtures/minimal.json, binding.json and clock.json with ' + require('../src/model.cjs').records(data).length + ' records.');
