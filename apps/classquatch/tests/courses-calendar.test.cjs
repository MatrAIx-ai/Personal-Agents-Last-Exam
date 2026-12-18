'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, pdf, T} = require('./harness.cjs');

const ev = (event_id, at, op, payload) => ({event_id, at, operation:'classquatch.' + op, payload});
const span = d => {
  const course = structuredClone(d.courses.find(x => x.course_id === 'hist205-f26'));
  Object.assign(course, {course_id:'span202-f26', code:'SPAN 202', title:'Intermediate Spanish II',
    assignment_groups:[{group_id:'grp-span202-writing', name:'Writing', weight:null, drop_lowest:0, never_drop:[]}]});
  const item = structuredClone(d.items.find(x => x.item_id === 'asg-hist205-essay4'));
  Object.assign(item, {item_id:'asg-span202-comp4', course_id:'span202-f26', group_id:'grp-span202-writing', title:'Composition 4', due_at:T('2026-12-04', '23:59'), available_until:T('2026-12-06', '23:59')});
  d.courses.push(course);
  d.items.push(item);
};
const group = (f, id) => f.data.deadline_groups.find(g => g.group_id === id);
const mine = (f, id) => f.call('classquatch.items.list', {}).items.find(i => i.item_id === id);
const LAB6 = 'asg-envs310-lab6', FRI = 'due-20261205T0659Z', SUN = 'due-20261207T0659Z';

test('account, courses, items and notices read the seed without changing it', () => {
  const f = fixture();
  const account = f.call('classquatch.account.get').account;
  assert.equal(account.current_term_id, 'term-fa26');
  assert.equal(account.unread_announcements, 1);
  assert.deepEqual(f.call('classquatch.courses.list', {}).courses.map(x => [x.code, x.instructors[0].display_name, x.unread_announcements]),
    [['ENVS 310', 'Dr. Adaeze Okafor', 0], ['HIST 205', 'Prof. Erik Lindqvist', 1]]);
  const course = f.call('classquatch.courses.get', {id:'envs310-f26'}).course;
  assert.deepEqual([course.rubrics.length, course.syllabus.extension_rules.max_extension_days, course.official_final_grade], [1, 4, null]);
  const essay4 = f.call('classquatch.items.list', {course_id:'hist205-f26', kind:'assignment'}).items.find(i => i.item_id === 'asg-hist205-essay4');
  assert.deepEqual([essay4.base_dates.due_at, essay4.dates.due_at, essay4.override_source], [T('2026-12-08', '23:59'), T('2026-12-10', '23:59'), 'instructor']);
  assert.deepEqual(f.call('classquatch.notices.list', {kind:'due_date_changed'}).notices.map(n => n.object_id), ['asg-hist205-essay4']);
  assert.equal(f.call('classquatch.notices.list', {since:T('2026-11-25', '10:06')}).notices.length, 1);
  assert.throws(() => f.call('classquatch.courses.get', {id:'span202-f26'}), e => e.code === 'not_found');
});

test('calendar.list shows effective due dates, checkpoints, quiz windows, course events and groups; invalid_range past 120 days', () => {
  const f = fixture();
  const out = f.call('classquatch.calendar.list', {from:T('2026-11-30', '00:00'), to:T('2026-12-13', '00:00')});
  const row = (id, type) => out.entries.find(e => e.item_id === id && e.entry_type === type);
  assert.deepEqual([row('asg-hist205-essay4', 'due').start, row('asg-hist205-essay4', 'due').base_at, row('asg-hist205-essay4', 'due').overridden], [T('2026-12-10', '23:59'), T('2026-12-08', '23:59'), true]);
  assert.deepEqual([row('quiz-envs310-q4', 'quiz_window').start, row('quiz-envs310-q4', 'quiz_window').end], [T('2026-12-07', '08:00'), T('2026-12-09', '23:59')]);
  assert.equal(row('evt-envs310-field', 'course_event').location, 'Meet at the SCI 140 loading dock');
  assert.deepEqual([row('dsc-hist205-w14', 'initial_post').group_id, row('dsc-hist205-w14', 'replies').group_id], ['due-20261203T0659Z', SUN]);
  assert.deepEqual(out.groups.find(g => g.group_id === 'due-20261209T0659Z'), {id:'due-20261209T0659Z', group_id:'due-20261209T0659Z', due_at:'2026-12-09T06:59:00Z', sequence:2, group_status:'cancelled', entries:[]});
  refused(f, 'invalid_range', () => f.call('classquatch.calendar.list', {from:T('2026-11-30', '00:00'), to:T('2027-03-31', '00:00')}));
});

test('calendar.ics exports the Friday group exactly as the proposal example, and a course event at sequence 0', () => {
  const f = fixture({patch:span});
  const out = f.call('classquatch.calendar.ics', {id:FRI});
  assert.equal(out.text, ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Classquatch//Courses 1.0//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:due-20261205T0659Z@classquatch.example', 'DTSTAMP:20261130T150000Z', 'DTSTART:20261205T065800Z', 'DTEND:20261205T065900Z',
    'SUMMARY:Due 11:59 PM MST: ENVS 310 Lab 6 report\\, SPAN 202 Composition 4', 'LOCATION:Classquatch', 'SEQUENCE:1', 'STATUS:CONFIRMED',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'));
  assert.deepEqual([out.export_kind, out.sequence, out.file.mime_type, Buffer.from(out.file.base64, 'base64').toString()], ['deadline_group', 1, 'text/calendar', out.text]);
  const field = f.call('classquatch.calendar.ics', {id:'evt-envs310-field'});
  assert.deepEqual([field.export_kind, field.sequence], ['course_event', 0]);
  assert.match(field.text, /UID:evt-envs310-field@classquatch\.example\r\nDTSTAMP:20261130T150000Z\r\nDTSTART:20261205T160000Z\r\nDTEND:20261205T190000Z\r\nSUMMARY:ENVS 310 Field trip: stream gauging\r\n/);
  assert.throws(() => f.call('classquatch.calendar.ics', {id:'due-20990101T0000Z'}), e => e.code === 'not_found');
});

test('todo.list shows work due in the next 7 days, then overdue work still open; invalid_range outside 1 to 30', () => {
  const f = fixture();
  const soon = f.call('classquatch.todo.list', {});
  assert.deepEqual(soon.items.map(i => [i.item_id, i.checkpoint, i.reason]),
    [['dsc-hist205-w14', 'initial_post', 'due_soon'], [LAB6, 'due', 'due_soon'], ['dsc-hist205-w14', 'replies', 'due_soon']]);
  assert.deepEqual([soon.to, soon.unread_announcements], ['2026-12-07T15:00:00Z', 1]);
  f.advance(T('2026-12-05', '08:00'));
  const later = f.call('classquatch.todo.list', {days:3}).items.filter(i => i.reason === 'overdue_open').map(i => [i.item_id, i.checkpoint, i.late]);
  assert.deepEqual(later, [['dsc-hist205-w14', 'initial_post', true], [LAB6, 'due', true]]);
  refused(f, 'invalid_range', () => f.call('classquatch.todo.list', {days:31}));
});

test('W6: a request in time is pending; approval makes her override, raises both groups and sends one extension_decided notice; a later class-wide move keeps her date', () => {
  const f = fixture({patch:span, clock:T('2026-12-02', '21:00')});
  const made = f.call('classquatch.extensions.create', {id:LAB6, reason:'illness', requested_due_at:T('2026-12-07', '23:59'), message:'I have the flu.'});
  assert.equal(made.extension_status, 'pending');
  assert.deepEqual(f.data.extensions.find(e => e.extension_id === made.id).history[0].acted_by.kind, 'agent');
  f.event(ev('evt-4108', T('2026-12-03', '10:30'), 'extension.decided', {extension_id:made.id, decision:'approved', due_at:T('2026-12-06', '23:59'), note:'Approved through Sunday.'}));
  assert.deepEqual([mine(f, LAB6).dates.due_at, mine(f, LAB6).override_source], [T('2026-12-06', '23:59'), 'extension']);
  assert.deepEqual([group(f, FRI).sequence, group(f, SUN).sequence], [2, 2]);
  assert.equal(f.data.notices.filter(n => n.event_id === 'evt-4108' && n.kind === 'extension_decided').length, 1);
  assert.match(f.call('classquatch.calendar.ics', {id:FRI}).text, /SUMMARY:Due 11:59 PM MST: SPAN 202 Composition 4\r\n[^]*SEQUENCE:2\r\n/);
  f.event(ev('evt-4109', T('2026-12-03', '12:00'), 'item.dates_changed', {item_id:LAB6, due_at:T('2026-12-07', '23:59'), available_until:T('2026-12-09', '23:59')}));
  assert.equal(mine(f, LAB6).dates.due_at, T('2026-12-06', '23:59'));
  const n = f.call('classquatch.notices.list', {kind:'due_date_changed', since:T('2026-12-03', '12:00')}).notices;
  assert.deepEqual(n.map(x => [x.id, x.title, x.body, x.route_id]), [['ntc-3bbea398711e88b3', 'ENVS 310: Lab 6 report due date changed',
    'The class due date for Lab 6 report moved to Monday, December 7, 2026, 11:59 PM MST.\n\nYour extended due date stays Sunday, December 6, 2026, 11:59 PM MST.', 'assignments']]);
});

test('W6 refusals: request_too_late, documentation_required, extension_too_long, requests_not_accepted; a letter satisfies the rule', () => {
  const f = fixture({clock:T('2026-12-02', '21:00')});
  const ask = (id, reason, due, extra = {}) => () => f.call('classquatch.extensions.create', {id, reason, requested_due_at:due, message:'Please.', ...extra});
  refused(f, 'documentation_required', ask(LAB6, 'university_activity', T('2026-12-07', '23:59')));
  refused(f, 'extension_too_long', ask(LAB6, 'illness', T('2026-12-09', '23:59')));
  refused(f, 'requests_not_accepted', ask('asg-envs310-project', 'illness', T('2026-12-18', '23:59')));
  const ok = ask(LAB6, 'university_activity', T('2026-12-07', '23:59'), {documents:[pdf('travel-letter.pdf', 900)]})();
  assert.deepEqual(ok.documents.map(d => [d.filename, d.size]), [['travel-letter.pdf', 900]]);
  const g = fixture({clock:T('2026-12-04', '08:00')});
  refused(g, 'request_too_late', () => g.call('classquatch.extensions.create', {id:LAB6, reason:'illness', requested_due_at:T('2026-12-06', '23:59'), message:'Please.'}));
});

test('withdraw cancels a pending request and allows asking again; not_pending, request_pending and request_limit_reached refuse', () => {
  const f = fixture();
  const args = {id:LAB6, reason:'illness', requested_due_at:T('2026-12-06', '23:59'), message:'Flu.'};
  const first = f.call('classquatch.extensions.create', args);
  refused(f, 'request_pending', () => f.call('classquatch.extensions.create', args));
  assert.equal(f.call('classquatch.extensions.withdraw', {id:first.id}).extension_status, 'withdrawn');
  refused(f, 'not_pending', () => f.call('classquatch.extensions.withdraw', {id:first.id}));
  const second = f.call('classquatch.extensions.create', {...args, requested_due_at:T('2026-12-07', '23:59')});
  const listed = f.call('classquatch.extensions.list', {course_id:'envs310-f26'}).extensions;
  assert.deepEqual(Object.fromEntries(listed.map(e => [e.id, e.extension_status])), {[first.id]:'withdrawn', [second.id]:'pending'});
  refused(f, 'request_limit_reached', () => f.call('classquatch.extensions.create', {id:'asg-hist205-essay4', reason:'illness', requested_due_at:T('2026-12-12', '23:59'), message:'Flu.'}));
});

test('extension.decided denied keeps her dates and records the note; a decided request is not_pending', () => {
  const f = fixture();
  const made = f.call('classquatch.extensions.create', {id:LAB6, reason:'illness', requested_due_at:T('2026-12-06', '23:59'), message:'Flu.'});
  const deny = ev('evt-5001', T('2026-11-30', '12:00'), 'extension.decided', {extension_id:made.id, decision:'denied', note:'Lab time is available Friday.'});
  f.event(deny);
  const listed = f.call('classquatch.extensions.list', {extension_status:'denied'}).extensions.find(e => e.id === made.id);
  assert.deepEqual([listed.decision_note, mine(f, LAB6).dates.due_at], ['Lab time is available Friday.', T('2026-12-04', '23:59')]);
  assert.equal(f.data.notices.find(n => n.event_id === 'evt-5001').title, 'ENVS 310: Extension request for Lab 6 report denied');
  refused(f, 'not_pending', () => f.event({...deny, event_id:'evt-5002'}));
});

test('override.set replaces her earlier override with a notice, clear restores the class date; invalid_dates and not_found refuse', () => {
  const f = fixture();
  f.event(ev('evt-4101', T('2026-11-30', '12:10'), 'override.set', {item_id:'asg-hist205-essay4', due_at:T('2026-12-11', '23:59')}));
  assert.deepEqual(f.data.overrides.map(o => [o.source, o.status, o.due_at]), [['instructor', 'replaced', T('2026-12-10', '23:59')], ['instructor', 'active', T('2026-12-11', '23:59')]]);
  assert.equal(f.data.notices.find(n => n.event_id === 'evt-4101').body,
    'Your due date for Essay 4: Dust Bowl memory is now Friday, December 11, 2026, 11:59 PM MST.\n\nThe class due date is Tuesday, December 8, 2026, 11:59 PM MST.');
  f.event(ev('evt-4101b', T('2026-11-30', '12:20'), 'override.set', {item_id:'asg-hist205-essay4', clear:true}));
  assert.deepEqual([mine(f, 'asg-hist205-essay4').dates.due_at, mine(f, 'asg-hist205-essay4').override_source], [T('2026-12-08', '23:59'), null]);
  refused(f, 'invalid_dates', () => f.event(ev('evt-4101c', T('2026-11-30', '12:30'), 'override.set', {item_id:LAB6, due_at:T('2026-11-10', '23:59')})));
  refused(f, 'not_found', () => f.event(ev('evt-4101d', T('2026-11-30', '12:30'), 'override.set', {item_id:'asg-nope', due_at:T('2026-12-11', '23:59')})));
});

test('item.published adds an item and its deadline group; duplicate_id, unknown_group and invalid_dates refuse', () => {
  const f = fixture();
  const lab7 = ev('evt-4103', T('2026-12-01', '10:00'), 'item.published', {item_id:'asg-envs310-lab7', course_id:'envs310-f26', kind:'assignment', group_id:'grp-envs310-labs',
    title:'Lab 7 report', points:20, submission_types:['file_upload'], due_at:T('2026-12-11', '23:59')});
  f.event(lab7);
  assert.deepEqual([mine(f, 'asg-envs310-lab7').availability, group(f, 'due-20261212T0659Z').entries.map(e => e.label)], ['open', ['ENVS 310 Lab 7 report']]);
  refused(f, 'duplicate_id', () => f.event({...lab7, event_id:'evt-4103b'}));
  refused(f, 'unknown_group', () => f.event({...lab7, event_id:'evt-4103c', payload:{...lab7.payload, item_id:'asg-x', group_id:'grp-hist205-essays'}}));
  refused(f, 'invalid_dates', () => f.event({...lab7, event_id:'evt-4103d', payload:{...lab7.payload, item_id:'asg-y', available_until:T('2026-12-10', '23:59')}}));
});

test('item.dates_changed removes an item and cancels its emptied group; invalid_dates refuses a lock before the due date', () => {
  const f = fixture();
  refused(f, 'invalid_dates', () => f.event(ev('evt-6001', T('2026-12-01', '09:00'), 'item.dates_changed', {item_id:LAB6, available_until:T('2026-12-03', '23:59')})));
  f.event(ev('evt-6002', T('2026-12-01', '09:00'), 'item.dates_changed', {item_id:LAB6, removed:true}));
  assert.equal(mine(f, LAB6), undefined);
  assert.deepEqual([group(f, FRI).status, group(f, FRI).sequence], ['cancelled', 2]);
  assert.match(f.call('classquatch.calendar.ics', {id:FRI}).text, /SUMMARY:Due 11:59 PM MST: no deadlines \(cancelled\)\r\n[^]*STATUS:CANCELLED/);
});

test('validateSeed rejects a request whose reason its course does not allow (decoy)', () => {
  assert.throws(() => fixture({patch:d => {d.extensions[0].reason = 'university_activity';}}), e => e.code === 'invalid_seed' && /reason/.test(e.message));
});
