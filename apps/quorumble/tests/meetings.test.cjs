'use strict';
// Area A (W1): meeting tools, invitee emails, the invitation and .ics documents, invitation.received and meeting.changed_by_host.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');
const {RECORD_LISTS} = require('../src/model.cjs');
const c = require('../src/common.cjs');

const P = 'quorumble.meetings.', LIST = P + 'list', GET = P + 'get', ICS = P + 'ics', CREATE = P + 'create', UPDATE = P + 'update', CANCEL = P + 'cancel';
const SEED = T('2026-11-30', '08:30'), STUDIO = 'mtg-studio-weekly', REVIEW = 'mtg-halvorsen-review', SITE = 'mtg-in-halvorsen-site';
const occ = day => STUDIO + '.' + day + 'T153000Z';
const example = id => structuredClone(EVENT_EXAMPLES.find(e => e.event_id === id));
const emails = (f, id) => f.data.invitee_emails.filter(e => e.meeting_id === id);
const STUDIO_INVITEES = ['priya', 'iris', 'callum', 'hana', 'felix'].map(n => n + '@calderfinch.example');

test('W1 Core example: the client review moves to 2026-12-04 09:00 Chicago with sequence 3, one update email to Kofi and the new .ics; every notified save that changes something emails him', () => {
  const f = fixture({clock:SEED}), sent = emails(f, REVIEW).length;
  const {meeting} = f.call(UPDATE, {id:REVIEW, patch:{start_local:'2026-12-04T09:00'}, notify_invitees:true});
  assert.equal(new Date(meeting.start).toISOString(), '2026-12-04T15:00:00.000Z');
  assert.deepEqual([meeting.sequence, meeting.last_change.previous.start], [3, '2026-12-03T09:00:00-06:00']);
  assert.deepEqual(emails(f, REVIEW).slice(sent).map(e => [e.kind, e.to, e.sequence, e.start, e.passcode]),
    [['update', 'kofi@halvorsenlofts.example', 3, '2026-12-04T09:00:00-06:00', '418230']]);
  const {text} = f.call(ICS, {id:REVIEW});
  assert.ok(text.includes('\r\nDTSTART:20261204T150000Z\r\n') && text.includes('\r\nSEQUENCE:3\r\n'), text);
  const agenda = {id:REVIEW, patch:{agenda:'Stair section, fire strategy and the landing detail.'}}, n = emails(f, REVIEW).length;
  f.call(UPDATE, agenda);
  f.call(UPDATE, agenda);
  assert.deepEqual(emails(f, REVIEW).slice(n).map(e => [e.kind, e.to, e.sequence]), [['update', 'kofi@halvorsenlofts.example', 3]], 'an agenda change keeps sequence 3; a save that changes nothing records no email');
});

test('the client review .ics at the seed clock is byte-identical to the proposal example', () => {
  const expected = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Quorumble//Meetings 1.0//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:mtg-halvorsen-review@quorumble.example', 'DTSTAMP:20261130T143000Z', 'DTSTART:20261203T150000Z', 'DTEND:20261203T160000Z',
    'SUMMARY:Halvorsen Lofts design review', 'LOCATION:https://quorumble.example/j/84219375520?pwd=Qm7Tz2', 'SEQUENCE:2', 'STATUS:CONFIRMED',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  const out = fixture({clock:SEED}).call(ICS, {id:REVIEW});
  assert.equal(out.text, expected);
  assert.equal(Buffer.from(out.file.base64, 'base64').toString('utf8'), expected);
  assert.deepEqual([out.uid, out.sequence, out.ics_status, out.file.mime_type, out.file.sha256], ['mtg-halvorsen-review@quorumble.example', 2, 'CONFIRMED',
    'text/calendar', c.sha256(Buffer.from(expected))]);
});

test('editing the 2026-11-23 studio occurrence is meeting_in_past; a future occurrence moves, keeps its ID and raises its sequence', () => {
  const f = fixture({clock:SEED});
  refused(f, 'meeting_in_past', () => f.call(UPDATE, {id:STUDIO, occurrence_id:occ('20261123'), patch:{start_local:'2026-12-01T09:30'}}));
  const sent = emails(f, STUDIO).length;
  const {meeting} = f.call(UPDATE, {id:STUDIO, occurrence_id:occ('20261207'), patch:{start_local:'2026-12-08T09:30'}});
  const o = meeting.occurrences.find(x => x.occurrence_id === occ('20261207'));
  assert.deepEqual([o.status, o.original_start, o.start, o.sequence, meeting.sequence], ['moved', '2026-12-07T09:30:00-06:00', '2026-12-08T09:30:00-06:00', 1, 1]);
  assert.deepEqual(emails(f, STUDIO).slice(sent).map(e => [e.kind, e.to, e.occurrence_id, e.sequence]), STUDIO_INVITEES.map(to => ['update', to, occ('20261207'), 1]));
});

test('meetings.create refuses each W1 error and changes nothing', () => {
  const f = fixture({clock:SEED}), local = (start_local, time_zone = 'America/Chicago') => ({start_local, time_zone});
  const create = (extra, when = {start:'2026-12-10T10:00:00-06:00'}) => () => f.call(CREATE, {topic:'Ashgrove phase 2 review', duration_min:60, ...when, ...extra});
  refused(f, 'security_option_required', create({passcode:null}));
  refused(f, 'alternative_host_invalid', create({alternative_hosts:['kofi@halvorsenlofts.example']}));
  refused(f, 'nonexistent_local_time', create({}, local('2027-03-14T02:30')));
  refused(f, 'invalid_passcode', create({passcode:'12345'}));
  refused(f, 'invalid_time_zone', create({time_zone:'Mars/Olympus'}));
  refused(f, 'invalid_time', create({duration_min:10}));
  refused(f, 'setting_locked', create({join_before_host:true}));
  const early = fixture({clock:'2026-10-20T09:00:00-05:00', patch:d => {for (const k of RECORD_LISTS) d[k] = [];}});
  refused(early, 'ambiguous_local_time', () => early.call(CREATE, {topic:'Fall-back check', duration_min:30, ...local('2026-11-01T01:30')}));
});

test('not_host on update and cancel of an invited and an alternative-host meeting; a meeting-wide key with occurrence_id is meeting_level_setting', () => {
  const f = fixture({clock:SEED});
  for (const id of ['mtg-eze-retrofit', 'mtg-partners-monthly']) {
    refused(f, 'not_host', () => f.call(UPDATE, {id, patch:{topic:'Renamed'}}));
    refused(f, 'not_host', () => f.call(CANCEL, {id}));
  }
  refused(f, 'meeting_level_setting', () => f.call(UPDATE, {id:STUDIO, occurrence_id:occ('20261207'), patch:{topic:'Studio weekly (short)'}}));
});

test('cancel all_future cancels 12-07 and 12-14 with emails and STATUS:CANCELLED exports; evt-3111 cancels one occurrence as the user', () => {
  const f = fixture({clock:SEED}), sent = emails(f, STUDIO).length;
  const out = f.call(CANCEL, {id:STUDIO, occurrence_id:occ('20261207'), scope:'all_future'});
  const state = id => {const o = out.meeting.occurrences.find(x => x.occurrence_id === id); return [o.status, o.sequence];};
  assert.deepEqual([state(occ('20261130')), state(occ('20261207')), state(occ('20261214')), out.meeting.sequence], [['scheduled', 0], ['cancelled', 1], ['cancelled', 1], 1]);
  assert.deepEqual(out.exports.map(e => [e.uid, e.ics_status, e.sequence, e.text.includes('\r\nSTATUS:CANCELLED\r\n')]),
    [occ('20261207'), occ('20261214')].map(id => [id + '@quorumble.example', 'CANCELLED', 1, true]));
  assert.deepEqual(emails(f, STUDIO).slice(sent).map(e => [e.kind, e.to]), STUDIO_INVITEES.map(to => ['cancellation', to]));
  const g = fixture({clock:SEED});
  g.event(example('evt-3111'));
  const m = g.data.meetings.find(x => x.meeting_id === STUDIO), o = m.occurrences.find(x => x.occurrence_id === occ('20261207'));
  assert.deepEqual([o.status, o.sequence, m.sequence, m.last_change.kind, m.last_change.occurrence_id], ['cancelled', 1, 1, 'cancelled', occ('20261207')]);
  assert.deepEqual(emails(g, STUDIO).filter(e => e.kind === 'cancellation').map(e => [e.to, e.acted_by]),
    STUDIO_INVITEES.map(to => [to, {via:'event', event_id:'evt-3111', actor:'user'}]));
});

test('invitation.received (evt-3108) adds the invited meeting in Toronto with last_change invited; a repeat is duplicate_meeting', () => {
  const f = fixture({clock:SEED});
  f.event(example('evt-3108'));
  const m = f.call(GET, {id:SITE}).meeting;
  assert.deepEqual([m.role, m.kind, m.time_zone, m.start, m.start_local, m.duration_min, m.number, m.passcode, m.settings, m.sequence, m.invitee_emails],
    ['invitee', 'single', 'America/Toronto', '2026-12-08T15:00:00-05:00', '2026-12-08T14:00:00-06:00', 30, '87122094415', '481207', null, 0, []]);
  assert.deepEqual(m.host, {person_id:'person-kofi-asante', name:'Kofi Asante', email:'kofi@halvorsenlofts.example'});
  assert.deepEqual(m.last_change, {at:'2026-11-30T13:05:00-06:00', kind:'invited', occurrence_id:null, previous:null});
  assert.match(f.call(P + 'invitation', {id:SITE}).text, /Time: Tuesday, December 8, 2026, 3:00 PM Eastern Time \(30 minutes\)\n +Tuesday, December 8, 2026, 2:00 PM Central Time\n/);
  assert.deepEqual(f.data.meetings.find(x => x.meeting_id === SITE).history.map(h => h.acted_by), [{via:'event', event_id:'evt-3108', actor:'person-kofi-asante'}]);
  refused(f, 'duplicate_meeting', () => f.event({...example('evt-3108'), event_id:'evt-3108-again'}));
});

test('meeting.changed_by_host (evt-3109) moves it to 2026-12-09 09:00 Toronto for 45 minutes and fills last_change.previous; not_found and not_invited refuse', () => {
  const f = fixture({clock:SEED}), change = (event_id, meeting_id) => {const e = example('evt-3109'); return {...e, event_id, payload:{...e.payload, meeting_id}};};
  f.event(example('evt-3108'));
  refused(f, 'not_found', () => f.event(change('evt-3109-unknown', 'mtg-in-unknown')));
  refused(f, 'not_invited', () => f.event(change('evt-3109-hosted', REVIEW)));
  f.event(example('evt-3109'));
  const m = f.call(GET, {id:SITE}).meeting;
  assert.deepEqual([m.start, m.start_local, m.duration_min, m.sequence], ['2026-12-09T09:00:00-05:00', '2026-12-09T08:00:00-06:00', 45, 1]);
  assert.deepEqual(m.last_change, {at:'2026-12-04T09:12:00-06:00', kind:'updated', occurrence_id:null, previous:{start:'2026-12-08T15:00:00-05:00',
    duration_min:30, topic:'Site walk debrief', join_url:'https://quorumble.example/j/87122094415?pwd=Hq2v8T', passcode:'481207'}});
});

test('meetings.list by role in a 92-day range shows moved and cancelled studio occurrences; 93 days is invalid_time', () => {
  const f = fixture({clock:SEED}), range = {from:'2026-11-01T00:00:00-06:00', to:'2027-02-01T00:00:00-06:00'};
  f.call(UPDATE, {id:STUDIO, occurrence_id:occ('20261207'), patch:{start_local:'2026-12-08T09:30'}});
  f.call(CANCEL, {id:STUDIO, occurrence_id:occ('20261214')});
  const rows = f.call(LIST, {role:'host', include_cancelled:true, ...range}).meetings;
  assert.ok(rows.every(r => r.role === 'host') && rows.some(r => r.meeting_id === REVIEW));
  assert.deepEqual(rows.filter(r => r.meeting_id === STUDIO).map(r => r.status), ['ended', 'held', 'ended', 'scheduled', 'moved', 'cancelled']);
  assert.ok(!f.call(LIST, {role:'host', ...range}).meetings.some(r => r.status === 'cancelled'));
  assert.deepEqual([...new Set(f.call(LIST, {role:'alternative_host', ...range}).meetings.map(r => r.meeting_id))], ['mtg-partners-monthly']);
  refused(f, 'invalid_time', () => f.call(LIST, {role:'host', from:range.from, to:'2027-02-02T00:00:00-06:00'}));
});

test('meetings.create uses her defaults and the derived number, passcode and link; a replayed request_id is a duplicate with one meeting and one acted_by', () => {
  const f = fixture({clock:SEED, patch:d => {d.settings.waiting_room = true; d.settings.save_chat = false;}}), key = 'create-fire-1';
  const args = {topic:'Halvorsen Lofts fire strategy', start_local:'2026-12-10T14:00', duration_min:45, invitees:[{email:'kofi@halvorsenlofts.example'}],
    request_id:key, expected_version:{epoch:1, revision:0}};
  const out = f.call(CREATE, args), m = out.meeting, data = f.data, id = c.newMeetingId(data, key), number = c.meetingNumber(data, id, key);
  assert.deepEqual([out.id, m.number, m.passcode, m.join_url, m.start, m.sequence], [id, number, c.generatedPasscode(data, id, key),
    'https://quorumble.example/j/' + number + '?pwd=' + c.linkToken(data, id, key), '2026-12-10T14:00:00-06:00', 0]);
  assert.deepEqual(m.settings, {waiting_room:true, who_can_join:'anyone', join_before_host:false, auto_recording:'cloud', transcript:true, summary:true,
    summary_recipients:'host', save_chat:false});
  assert.deepEqual(m.invitee_emails.map(e => [e.kind, e.to, e.person_id, e.passcode]), [['invitation', 'kofi@halvorsenlofts.example', 'person-kofi-asante', m.passcode]]);
  assert.equal(f.call(CREATE, args).duplicate, true);
  const stored = f.data.meetings.filter(x => x.topic === args.topic);
  assert.deepEqual([stored.length, stored[0].history.map(h => h.acted_by)], [1, [{via:'tool', request_id:key}]]);
});
