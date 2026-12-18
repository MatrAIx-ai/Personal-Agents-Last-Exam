'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture, refused, T} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');

const HELD = 'quorumble.meeting.held', GET = 'quorumble.history.get', CHAT = 'quorumble.history.chat.download', LIST = 'quorumble.history.list';
const EVT_3101 = EVENT_EXAMPLES.find(e => e.event_id === 'evt-3101');
const S = (join, leave) => ({join, leave});
const meeting = (data, id) => data.meetings.find(m => m.meeting_id === id);
const instance = (f, id) => f.data.instances.find(i => i.instance_id === id);
const without = (o, key) => {const x = {...o}; delete x[key]; return x;};
// meeting.held of the December 3 client review (single, anyone, passcode 418230, started by her); Kofi's three emails carry 418230.
const review = attendees => ({event_id:'evt-review', at:T('2026-12-03', '10:05'), operation:HELD, payload:{meeting_id:'mtg-halvorsen-review',
  instance_id:'inst-review', started_by:'person-leona', actual_start:T('2026-12-03', '09:00'), actual_end:T('2026-12-03', '10:00'), attendees}});
const leona = {person_id:'person-leona', signed_in:true, segments:[S(T('2026-12-03', '09:00'), T('2026-12-03', '10:00'))]};
const joiner = fields => ({signed_in:true, segments:[S(T('2026-12-03', '09:02'), T('2026-12-03', '09:58'))], ...fields});

test('evt-3101: Sam starts the studio weekly as alternative host, Kofi is refused org_only, settings and chat are stored, rec-studio-1130 is processing', () => {
  const f = fixture();
  f.event(EVT_3101);
  const inst = instance(f, 'inst-studio-1130'), rec = f.data.recordings.find(r => r.recording_id === 'rec-studio-1130');
  assert.equal(f.now, EVT_3101.at);
  assert.deepEqual([inst.role, inst.started_by, inst.started_by_role, inst.history.map(h => h.acted_by)],
    ['host', {person_id:'person-sam-ortiz', display_name:'Sam Ortiz', email:'sam@calderfinch.example'}, 'alternative_host', [{via:'event', event_id:'evt-3101', actor:'person-sam-ortiz'}]]);
  assert.deepEqual(inst.settings_in_force, {waiting_room:false, who_can_join:'org_only', join_before_host:false, auto_recording:'cloud', transcript:true, summary:true,
    summary_recipients:'participants', save_chat:true, passcode:null});
  assert.deepEqual(inst.participants.map(p => [p.display_name, p.actor, p.segments.length]), [['Sam Ortiz', 'person-sam-ortiz', 1]], 'Leona has no segments');
  assert.deepEqual([inst.chat_saved, inst.chat], [true, EVT_3101.payload.chat]);
  assert.deepEqual(f.data.refused_joins.filter(j => j.event_id === 'evt-3101'), [{event_id:'evt-3101', meeting_id:'mtg-studio-weekly',
    occurrence_id:'mtg-studio-weekly.20261130T153000Z', instance_id:'inst-studio-1130', at:'2026-11-30T09:40:05-06:00', attendee_index:1,
    attendee:{person_id:'person-kofi-asante', display_name:'Kofi Asante', email:'kofi@halvorsenlofts.example', signed_in:false}, reason:'org_only'}]);
  assert.deepEqual([rec.state, rec.failure_reason, rec.transcript.enabled, rec.instance_id, inst.recording_id], ['processing', null, true, 'inst-studio-1130', 'rec-studio-1130']);
});

test('join checks run in order (who can join, passcode, waiting room) on the meeting\'s stored settings, across the passcode modes', () => {
  const f = fixture({patch:data => {
    const m = meeting(data, 'mtg-halvorsen-review');
    m.passcode = '771204';
    Object.assign(m.settings, {who_can_join:'signed_in', waiting_room:true});
  }});
  f.event(review([leona,
    joiner({display_name:'Guest 5521', signed_in:false, passcode:'000000', admitted:false}),
    joiner({email:'kofi@halvorsenlofts.example', passcode:'from_last_invitation', admitted:false}),
    joiner({email:'marta@quillfire.example', passcode:'from_last_invitation'}),
    joiner({email:'n.abadi@tidewaterhousing.example', passcode:'000000', admitted:false}),
    joiner({email:'bea@ashgroveschool.example', passcode:'771204', admitted:false})]));
  assert.deepEqual(f.data.refused_joins.filter(j => j.event_id === 'evt-review').map(j => [j.attendee_index, j.reason]),
    [[1, 'sign_in_required'], [2, 'outdated_passcode'], [3, 'no_invitation'], [4, 'wrong_passcode'], [5, 'not_admitted']]);
  assert.deepEqual(instance(f, 'inst-review').participants.map(p => p.actor), ['user']);
});

test('start rule: a participant cannot start it with join before host off (never_started host_absent, no instance); decoy: join before host on, waiting room off', () => {
  const at = hm => T('2026-11-23', hm);
  const event = {event_id:'evt-studio-1123', at:at('10:20'), operation:HELD, payload:{meeting_id:'mtg-studio-weekly', occurrence_id:'mtg-studio-weekly.20261123T153000Z',
    instance_id:'inst-studio-1123', started_by:'priya@calderfinch.example', actual_start:at('09:31'), actual_end:at('10:10'),
    attendees:[{email:'priya@calderfinch.example', signed_in:true, segments:[S(at('09:31'), at('10:10'))]},
      {person_id:'person-iris-vandermeer', signed_in:true, segments:[S(at('09:34'), at('10:10'))]}]}};
  const f = fixture();
  f.event(event);
  assert.equal(instance(f, 'inst-studio-1123'), undefined);
  assert.deepEqual(f.data.never_started.at(-1), {event_id:'evt-studio-1123', meeting_id:'mtg-studio-weekly', occurrence_id:'mtg-studio-weekly.20261123T153000Z',
    at:at('10:20'), scheduled_start:'2026-11-23T09:30:00-06:00', attempted:[{display_name:'Priya Nand', email:'priya@calderfinch.example', person_id:'person-priya-nand'},
      {display_name:'Iris Vandermeer', email:'iris@calderfinch.example', person_id:'person-iris-vandermeer'}], reason:'host_absent'});
  const open = fixture({patch:data => {data.org.locks = {}; meeting(data, 'mtg-studio-weekly').settings.join_before_host = true;}});
  open.event(event);
  const inst = instance(open, 'inst-studio-1123');
  assert.deepEqual([inst.started_by.display_name, inst.started_by_role, inst.history[0].acted_by.actor, inst.participants.length],
    ['Priya Nand', 'participant', 'person-priya-nand', 2]);
});

test('storage full at actual_start: the new recording is failed with storage_full', () => {
  const f = fixture({patch:data => {data.org.other_members_storage_bytes = data.org.quota_bytes;}});
  f.event(EVT_3101);
  const rec = f.data.recordings.find(r => r.recording_id === 'rec-studio-1130');
  assert.deepEqual([rec.state, rec.failure_reason, rec.files, rec.history.map(h => h.action)], ['failed', 'storage_full', [], ['recording_failed']]);
});

test('attended: only her segments are kept (actor user); history.get shows the host, the times and her segments; chat download is not_host', () => {
  const t = hm => '2026-11-24T' + hm + ':00-05:00';
  const f = fixture();
  f.event({event_id:'evt-eze-1124', at:t('19:10'), operation:HELD, payload:{meeting_id:'mtg-eze-retrofit', occurrence_id:'mtg-eze-retrofit.20261124T223000Z',
    instance_id:'inst-eze-1124', started_by:'a.eze@merrivale.example', actual_start:t('17:30'), actual_end:t('19:00'), manual_recording:true,
    attendees:[{email:'a.eze@merrivale.example', signed_in:true, segments:[S(t('17:30'), t('19:00'))]},
      {email:'leona@calderfinch.example', signed_in:true, segments:[S(t('17:32'), t('18:15')), S(t('18:20'), t('19:00'))]}],
    chat:[{at:t('17:45'), from:'Dr. Amaka Eze', text:'Slides are on the course page.'}]}});
  const stored = instance(f, 'inst-eze-1124');
  assert.deepEqual([stored.participants.map(p => p.actor), stored.history[0].acted_by.actor, stored.chat, stored.recording_id], [['user'], 'user', [], null]);
  assert.deepEqual(f.call(GET, {id:'inst-eze-1124'}).instance, {id:'inst-eze-1124', instance_id:'inst-eze-1124', meeting_id:'mtg-eze-retrofit',
    occurrence_id:'mtg-eze-retrofit.20261124T223000Z', role:'attendee', topic:'Retrofit Design (ARCH 642)',
    host:{person_id:'person-amaka-eze', name:'Dr. Amaka Eze', email:'a.eze@merrivale.example'}, actual_start:t('17:30'), actual_end:t('19:00'),
    started_by:null, started_by_role:null, end_reason:null, settings_in_force:null,
    participants:[{person_id:'person-leona', display_name:'Leona Marsh', email:'leona@calderfinch.example', internal:true, identity:'signed_in', me:true,
      segments:[S(t('17:32'), t('18:15')), S(t('18:20'), t('19:00'))]}], chat_saved:null, chat:[], recording_id:null, summary_id:null});
  refused(f, 'not_host', () => f.call(CHAT, {id:'inst-eze-1124'}));
});

test('W2 Core example: the held studio meeting shows segments, internal or external, signed in or guest; its chat downloads with SHA-256; decoy chat_not_saved', () => {
  const f = fixture();
  const studio = f.call(GET, {id:'inst-studio-1116'}).instance;
  assert.deepEqual(studio.participants.map(p => [p.display_name, p.internal, p.identity, p.me, p.segments.length]), [['Leona Marsh', true, 'signed_in', true, 1],
    ['Sam Ortiz', true, 'signed_in', false, 1], ['Priya Nand', true, 'signed_in', false, 2], ['Iris Vandermeer', true, 'signed_in', false, 1]]);
  assert.deepEqual([studio.started_by_role, studio.end_reason, studio.chat_saved, studio.recording_id, studio.summary_id], ['host', 'host_ended', true, 'rec-studio-1116', 'sum-studio-1116']);
  const {file} = f.call(CHAT, {id:'inst-studio-1116'});
  const text = '[09:40] Priya Nand: Door schedule v3 is in the Halvorsen folder.\n[09:47] Sam Ortiz: Fire consultant call moved to Thursday.\n'
    + '[10:05] Leona Marsh: I will send the revised stair section to Kofi after this.\n';
  assert.equal(Buffer.from(file.base64, 'base64').toString('utf8'), text);
  assert.deepEqual([file.filename, file.mime_type, file.size, file.sha256],
    ['studio-weekly-2026-11-16-chat.txt', 'text/plain', Buffer.byteLength(text), crypto.createHash('sha256').update(text).digest('hex')]);
  refused(f, 'chat_not_saved', () => f.call(CHAT, {id:'inst-halvorsen-kickoff'}));
  // Held through the event: Kofi as an external guest (his latest email's passcode is current) and an addressless attendee, a guest whatever signed_in says.
  f.event(review([leona, joiner({email:'kofi@halvorsenlofts.example', signed_in:false, passcode:'from_last_invitation'}), joiner({display_name:'Guest 5521'})]));
  assert.deepEqual(f.call(GET, {id:'inst-review'}).instance.participants.map(p => [p.display_name, p.email, p.internal, p.identity]),
    [['Leona Marsh', 'leona@calderfinch.example', true, 'signed_in'], ['Kofi Asante', 'kofi@halvorsenlofts.example', false, 'guest'], ['Guest 5521', null, false, 'guest']]);
});

test('meeting.held rejections change neither data nor clock: not_found, meeting_cancelled, already_held, invalid_segments, user_not_attending', () => {
  const f = fixture({patch:data => {meeting(data, 'mtg-studio-weekly').occurrences[2].status = 'cancelled';}});
  const studio = fields => ({...EVT_3101, payload:{...EVT_3101.payload, ...fields}});
  const sam = segments => [{...EVT_3101.payload.attendees[0], segments}];
  refused(f, 'not_found', () => f.event({...EVT_3101, payload:without(EVT_3101.payload, 'occurrence_id')}));
  refused(f, 'meeting_cancelled', () => f.event(studio({occurrence_id:'mtg-studio-weekly.20261123T153000Z'})));
  refused(f, 'already_held', () => f.event(studio({occurrence_id:'mtg-studio-weekly.20261116T153000Z'})));
  refused(f, 'already_held', () => f.event(studio({meeting_id:'mtg-family-sunday', occurrence_id:'mtg-family-sunday.20261108T170000Z'})));
  refused(f, 'invalid_segments', () => f.event(studio({attendees:sam([S('2026-11-30T09:31:12-06:00', '2026-11-30T10:00:00-06:00'), S('2026-11-30T09:55:00-06:00', '2026-11-30T10:14:40-06:00')])})));
  refused(f, 'invalid_segments', () => f.event(studio({attendees:sam([S('2026-11-30T09:31:12-06:00', '2026-11-30T10:20:00-06:00')])})));
  const t = hm => '2026-11-24T' + hm + ':00-05:00';
  refused(f, 'user_not_attending', () => f.event({event_id:'evt-eze-1124', at:t('19:10'), operation:HELD, payload:{meeting_id:'mtg-eze-retrofit',
    occurrence_id:'mtg-eze-retrofit.20261124T223000Z', instance_id:'inst-eze-1124', started_by:'person-amaka-eze', actual_start:t('17:30'), actual_end:t('19:00'),
    attendees:[{person_id:'person-amaka-eze', signed_in:true, segments:[S(t('17:30'), t('19:00'))]}]}}));
});

test('history.list filters hosted versus attended and a range of actual start, newest first', () => {
  const f = fixture();
  const ids = args => f.call(LIST, args).instances.map(r => r.id);
  assert.deepEqual(ids({role:'attended'}), ['inst-eze-retrofit-1117']);
  assert.deepEqual(ids({role:'hosted'}), ['inst-studio-1116', 'inst-ashgrove-1014', 'inst-tidewater-0914', 'inst-halvorsen-kickoff', 'inst-lumen-0708',
    'inst-ashgrove-0520', 'inst-riverside-20251006']);
  assert.deepEqual(ids({from:'2026-11-01T00:00:00-05:00', to:'2026-11-30T00:00:00-06:00'}), ['inst-eze-retrofit-1117', 'inst-studio-1116']);
  const [row] = f.call(LIST, {role:'attended'}).instances;
  assert.deepEqual([row.host_name, row.participant_count, row.recording_id, row.summary_id], ['Dr. Amaka Eze', null, null, null]);
});
