'use strict';
// Writes fixtures/minimal.json, fixtures/binding.json and fixtures/clock.json: Leona's account at 2026-11-18 09:00 PST with a few
// records of each kind. Bookings (meetings, occurrences, invitee emails) may be later than the clock; activity and history are not.
//   node apps/quorumble/scripts/minimal-fixture.cjs
const path = require('node:path');
const c = require('../src/common.cjs');
const {root, readJson, writeJson} = require('./lib.cjs');
const CLOCK = '2026-11-18T09:00:00-08:00';
const CHI = 'America/Chicago';
const ev = (key, actor) => ({via:'event', event_id:'seed-' + key, actor});
const entry = (at, action, actedBy, detail = null) => ({at, action, acted_by:actedBy, detail});
const SERVICE = key => ev(key, 'service');

const MEMBERS = [['person-leona', 'Leona Marsh', 'leona'], ['person-sam-ortiz', 'Sam Ortiz', 'sam'], ['person-priya-nand', 'Priya Nand', 'priya'],
  ['person-elise-finch', 'Elise Finch', 'elise'], ['person-martin-calder', 'Martin Calder', 'martin'], ['person-iris-vandermeer', 'Iris Vandermeer', 'iris'],
  ['person-callum-reyes', 'Callum Reyes', 'callum'], ['person-hana-sato', 'Hana Sato', 'hana'], ['person-felix-brandt', 'Felix Brandt', 'felix']]
  .map(([person_id, name, user]) => ({person_id, name, email:user + '@calderfinch.example', licensed:true}));
const EXTERNAL = [['person-kofi-asante', 'Kofi Asante', 'kofi@halvorsenlofts.example', 'Halvorsen Lofts'],
  ['person-amaka-eze', 'Dr. Amaka Eze', 'a.eze@merrivale.example', 'Merrivale Institute of Design'],
  ['person-marta-quill', 'Marta Quill', 'marta@quillfire.example', 'Quillfire Engineering'],
  ['person-noor-abadi', 'Noor Abadi', 'n.abadi@tidewaterhousing.example', 'Tidewater Housing Co-op'],
  ['person-owen-pryce', 'Owen Pryce', 'owen.pryce@lumenlibrary.example', 'Lumen Library'],
  ['person-bea-lindgren', 'Bea Lindgren', 'bea@ashgroveschool.example', 'Ashgrove School'],
  ['person-ines-costa', 'Inês Costa', 'ines@costafamilia.example', null],
  ['person-tomas-costa', 'Tomás Costa', 'tomas@costafamilia.example', null]];
const person = id => {
  const m = MEMBERS.find(x => x.person_id === id);
  if (m) return {person_id:id, name:m.name, email:m.email};
  const [, name, email] = EXTERNAL.find(x => x[0] === id);
  return {person_id:id, name, email};
};
const LEONA = person('person-leona');
const invitee = id => {const p = person(id); return {email:p.email, person_id:id, name:p.name};};
// actor: 'user' for her, else the person_id (DESIGN §2: each participant's segments carry that participant).
const participant = (id, segments, signed_in = true) => {const p = person(id); return {person_id:id, display_name:p.name, email:p.email,
  internal:p.email.endsWith('@calderfinch.example'), signed_in, actor:c.actorFor(data, {person_id:id, email:p.email}),
  segments:segments.map(([join, leave]) => ({join, leave}))};};
const SETTINGS = (o = {}) => ({waiting_room:false, who_can_join:'anyone', join_before_host:false, auto_recording:'cloud', transcript:true, summary:true,
  summary_recipients:'host', save_chat:true, ...o});
const NO_SHARING = {audience:'only_me', people:[], passcode:null, expires_at:null, allow_download:false, show_transcript:true, link_token:null, share_url:null,
  shared_at:null, views:0, downloads:0};
// Stored cues are tuples [cue_id, start_ms, end_ms, speaker, text, confidence].
const cue = (cue_id, start_ms, end_ms, speaker, text, confidence) => [cue_id, start_ms, end_ms, speaker, text, confidence];

function meeting(o) {
  const created = o.created_at;
  return {meeting_id:o.id, kind:o.occurrences ? 'series' : 'single', role:o.role || 'host', host:o.host || LEONA, number:o.number, topic:o.topic,
    agenda:o.agenda || null, start:o.start, time_zone:o.time_zone || CHI, duration_min:o.duration_min, passcode:o.passcode || null, link_token:o.link_token || null,
    join_url:c.joinUrl(o.number, o.link_token || null), settings:o.role && o.role !== 'host' ? null : o.settings,
    alternative_hosts:o.alternative_hosts || [], invitees:(o.invitees || []).map(invitee), status:'scheduled', sequence:o.sequence || 0,
    created_at:created, updated_at:o.updated_at || created,
    occurrences:(o.occurrences || []).map(start => ({occurrence_id:c.occurrenceId(o.id, Date.parse(start)), original_start:start, start, duration_min:o.duration_min,
      status:'scheduled', sequence:0, updated_at:created})),
    last_change:o.last_change || null, history:o.history};
}
const created = (at, key) => [entry(at, 'created', ev(key, 'user'))];
const invited = (at, key, host) => [entry(at, 'invited', ev(key, host))];

const data = {
  account_id:'acct-leona', owner_person_id:'person-leona',
  user:{person_id:'person-leona', name:'Leona Marsh', email:'leona@calderfinch.example', time_zone:CHI, role:'member', licensed:true},
  org:{org_id:'org-calderfinch', name:'Calder Finch', domain:'calderfinch.example', members:MEMBERS, quota_bytes:90000000000, other_members_storage_bytes:62400000000,
    policy:{auto_delete_days:120, auto_delete_locked:true, auto_delete_floor_at:null, exemptions_allowed:true, security_option_required:true, share_passcode_required:true},
    locks:{join_before_host:false}},
  settings:{...SETTINGS(), passcode_new_meetings:true, auto_delete_days:null, auto_delete_floor_at:null},
  people:[...MEMBERS.map(m => ({person_id:m.person_id, name:m.name, email:m.email, organization:'Calder Finch', internal:true})),
    ...EXTERNAL.map(([person_id, name, email, organization]) => ({person_id, name, email, organization, internal:false}))],
  meetings:[], invitee_emails:[], instances:[], recordings:[], summaries:[], summary_emails:[], received_shares:[], refused_joins:[], never_started:[], access_attempts:[],
  history:[entry('2026-09-01T09:00:00-05:00', 'settings_updated', ev('settings-0901', 'user'), 'Defaults: cloud recording with transcript and summaries.')]
};

// ---- bookings --------------------------------------------------------------------------------
const REVIEW_URL = c.joinUrl('84219375520', 'Qm7Tz2');
data.meetings.push(
  meeting({id:'mtg-studio-weekly', number:'84517290336', topic:'Studio weekly', agenda:'Project round-up: deadlines, staffing and site issues.', duration_min:45,
    start:'2026-11-09T09:30:00-06:00', occurrences:['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'].map(d => d + 'T09:30:00-06:00'),
    settings:SETTINGS({who_can_join:'org_only', summary_recipients:'participants'}), alternative_hosts:['person-sam-ortiz'],
    invitees:['person-priya-nand', 'person-iris-vandermeer', 'person-callum-reyes', 'person-hana-sato', 'person-felix-brandt'],
    created_at:'2026-11-02T10:00:00-06:00', history:created('2026-11-02T10:00:00-06:00', 'studio-created')}),
  meeting({id:'mtg-halvorsen-review', number:'84219375520', link_token:'Qm7Tz2', passcode:'418230', topic:'Halvorsen Lofts design review',
    agenda:'Stair section, fire strategy and the door schedule.', start:'2026-12-03T09:00:00-06:00', duration_min:60, settings:SETTINGS(),
    alternative_hosts:['person-sam-ortiz'], invitees:['person-kofi-asante'], sequence:2, created_at:'2026-11-04T14:00:00-06:00', updated_at:'2026-11-12T11:20:00-06:00',
    last_change:{at:'2026-11-12T11:20:00-06:00', kind:'updated', occurrence_id:null,
      previous:{start:'2026-12-02T10:00:00-06:00', duration_min:60, topic:'Halvorsen Lofts design review', join_url:REVIEW_URL, passcode:'418230'}},
    history:[...created('2026-11-04T14:00:00-06:00', 'review-created'),
      entry('2026-11-10T16:45:00-06:00', 'updated', ev('review-topic', 'user'), 'Topic changed; sequence 1.'),
      entry('2026-11-12T11:20:00-06:00', 'updated', ev('review-moved', 'user'), 'Moved from 2026-12-02 10:00 to 2026-12-03 09:00; sequence 2.')]}),
  meeting({id:'mtg-halvorsen-kickoff', number:'84190637215', link_token:'Lk4w9P', passcode:'734105', topic:'Halvorsen Lofts kickoff', start:'2026-07-29T09:30:00-05:00',
    duration_min:60, settings:SETTINGS({summary:false, save_chat:false}), invitees:['person-kofi-asante'], created_at:'2026-07-20T10:00:00-05:00',
    history:created('2026-07-20T10:00:00-05:00', 'kickoff-created')}),
  meeting({id:'mtg-tidewater-0914', number:'84655019823', link_token:'Td2mX7', passcode:'905512', topic:'Tidewater co-op massing options', start:'2026-09-14T13:00:00-05:00',
    duration_min:60, settings:SETTINGS({who_can_join:'signed_in', transcript:false, summary:false}), invitees:['person-callum-reyes', 'person-noor-abadi'],
    created_at:'2026-09-08T09:00:00-05:00', history:created('2026-09-08T09:00:00-05:00', 'tidewater-created')}),
  meeting({id:'mtg-lumen-0708', number:'84021357766', link_token:'Lm5rB1', passcode:'662190', topic:'Lumen Library site visit debrief', start:'2026-07-08T09:00:00-05:00',
    duration_min:45, settings:SETTINGS({summary:false}), invitees:['person-iris-vandermeer', 'person-owen-pryce'], created_at:'2026-07-01T09:00:00-05:00',
    history:created('2026-07-01T09:00:00-05:00', 'lumen-created')}),
  meeting({id:'mtg-ashgrove-0520', number:'84338820194', link_token:'As7kN3', passcode:'318654', topic:'Ashgrove School classroom wing review', start:'2026-05-20T10:00:00-05:00',
    duration_min:60, settings:SETTINGS({summary:false}), invitees:['person-bea-lindgren'], created_at:'2026-05-12T09:00:00-05:00',
    history:created('2026-05-12T09:00:00-05:00', 'ashgrove-0520-created')}),
  meeting({id:'mtg-ashgrove-1014', number:'84338829051', link_token:'As9pL6', passcode:'447261', topic:'Ashgrove School phasing workshop', start:'2026-10-14T15:00:00-05:00',
    duration_min:90, settings:SETTINGS({summary:false}), invitees:['person-bea-lindgren'], created_at:'2026-10-05T09:00:00-05:00',
    history:created('2026-10-05T09:00:00-05:00', 'ashgrove-1014-created')}),
  meeting({id:'mtg-riverside-20251006', number:'84117760435', topic:'Riverside pavilion lessons learned', start:'2025-10-06T14:00:00-05:00', duration_min:60,
    settings:SETTINGS({who_can_join:'org_only', summary:false}), invitees:['person-elise-finch', 'person-martin-calder', 'person-felix-brandt'],
    created_at:'2025-09-29T09:00:00-05:00', history:created('2025-09-29T09:00:00-05:00', 'riverside-created')}),
  meeting({id:'mtg-family-sunday', number:'84402968871', link_token:'Fm9dK4', passcode:'271828', topic:'Sunday family call', time_zone:'Europe/Lisbon', duration_min:60,
    start:'2026-10-18T17:00:00+01:00', occurrences:['2026-10-18T17:00:00+01:00', '2026-10-25T17:00:00+00:00', '2026-11-01T17:00:00+00:00', '2026-11-08T17:00:00+00:00',
      '2026-11-15T17:00:00+00:00', '2026-11-22T17:00:00+00:00', '2026-11-29T17:00:00+00:00'],
    settings:SETTINGS({auto_recording:'none', transcript:false, summary:false, save_chat:false}), invitees:['person-ines-costa', 'person-tomas-costa'],
    created_at:'2026-10-01T19:00:00-05:00', history:created('2026-10-01T19:00:00-05:00', 'family-created')}),
  meeting({id:'mtg-eze-retrofit', role:'invitee', host:person('person-amaka-eze'), number:'83364012957', link_token:'Rt6pQ2', passcode:'602214',
    topic:'Retrofit Design (ARCH 642)', time_zone:'America/Toronto', duration_min:90, start:'2026-11-10T17:30:00-05:00',
    occurrences:['2026-11-10', '2026-11-17', '2026-11-24', '2026-12-01', '2026-12-08'].map(d => d + 'T17:30:00-05:00'),
    created_at:'2026-11-03T08:00:00-06:00', last_change:{at:'2026-11-03T08:00:00-06:00', kind:'invited', occurrence_id:null, previous:null},
    history:invited('2026-11-03T08:00:00-06:00', 'invite-eze', 'person-amaka-eze')}),
  meeting({id:'mtg-partners-monthly', role:'alternative_host', host:person('person-elise-finch'), number:'84870115294', link_token:'Pm3sY8', passcode:'550913',
    topic:'Partners monthly', duration_min:60, start:'2026-11-05T12:00:00-06:00',
    occurrences:['2026-11-05T12:00:00-06:00', '2026-12-03T12:00:00-06:00', '2027-01-07T12:00:00-06:00'],
    created_at:'2026-10-20T09:00:00-05:00', last_change:{at:'2026-10-20T09:00:00-05:00', kind:'invited', occurrence_id:null, previous:null},
    history:invited('2026-10-20T09:00:00-05:00', 'invite-partners', 'person-elise-finch')})
);

// Quorumble's emails to invitees (bookings: the meetings they describe may be later than the clock).
function email(meetingId, kind, to, at, key, {start, sequence, subjectTopic}) {
  const m = data.meetings.find(x => x.meeting_id === meetingId), p = data.people.find(x => x.email === to);
  const subject = {invitation:'Invitation: ', update:'Updated invitation: ', cancellation:'Cancelled: '}[kind] + (subjectTopic || m.topic);
  data.invitee_emails.push({email_id:c.inviteeEmailId(data, meetingId, null, to, kind, 'seed-' + key), meeting_id:meetingId, occurrence_id:null, kind, to,
    person_id:p ? p.person_id : null, sent_at:at, subject, start:start || m.start, time_zone:m.time_zone, passcode:m.passcode, join_url:m.join_url, sequence,
    acted_by:ev(key, 'user')});
}
for (const id of ['person-priya-nand', 'person-iris-vandermeer', 'person-callum-reyes', 'person-hana-sato', 'person-felix-brandt']) {
  email('mtg-studio-weekly', 'invitation', person(id).email, '2026-11-02T10:00:00-06:00', 'studio-created', {sequence:0});
}
const KOFI = 'kofi@halvorsenlofts.example';
email('mtg-halvorsen-review', 'invitation', KOFI, '2026-11-04T14:00:00-06:00', 'review-created', {start:'2026-12-02T10:00:00-06:00', sequence:0, subjectTopic:'Halvorsen Lofts review'});
email('mtg-halvorsen-review', 'update', KOFI, '2026-11-10T16:45:00-06:00', 'review-topic', {start:'2026-12-02T10:00:00-06:00', sequence:1});
email('mtg-halvorsen-review', 'update', KOFI, '2026-11-12T11:20:00-06:00', 'review-moved', {start:'2026-12-03T09:00:00-06:00', sequence:2});
email('mtg-halvorsen-kickoff', 'invitation', KOFI, '2026-07-20T10:00:00-05:00', 'kickoff-created', {sequence:0});

// ---- activity (up to the clock) ------------------------------------------------------------------
function held(o) {
  const m = data.meetings.find(x => x.meeting_id === o.meeting_id);
  const occ = o.occurrence_id || null;
  data.instances.push({instance_id:o.id, meeting_id:m.meeting_id, occurrence_id:occ, role:o.role || 'host', topic:m.topic, host:m.host,
    started_by:o.started_by || {person_id:LEONA.person_id, display_name:LEONA.name, email:LEONA.email}, started_by_role:o.started_by_role || 'host',
    actual_start:o.start, actual_end:o.end, end_reason:'host_ended', settings_in_force:o.role === 'attendee' ? null : {...m.settings, passcode:m.passcode},
    participants:o.participants, chat_saved:!!o.chat, chat:o.chat || [], recording_id:o.recording ? o.recording.recording_id : null, summary_id:o.summary_id || null,
    event_id:'seed-held-' + o.key, history:[entry(o.at, 'held', ev('held-' + o.key, o.actor || 'user'))]});
  if (o.recording) {
    const r = o.recording;
    data.recordings.push({recording_id:r.recording_id, instance_id:o.id, meeting_id:m.meeting_id, occurrence_id:occ, topic:m.topic, recording_start:o.start,
      duration_s:r.duration_s === undefined ? null : r.duration_s, state:r.state, failure_reason:r.failure_reason || null, files:r.files || [],
      size_bytes:(r.files || []).reduce((s, f) => s + f.size_bytes, 0) || r.size_bytes || 0, processed_at:r.processed_at || null,
      transcript:{enabled:m.settings.transcript, ready_at:r.ready_at || null, cues:r.cues || []}, auto_delete:{exempt:!!r.exempt, floor_at:null}, trash:r.trash || null,
      deleted_at:r.deleted_at || null, deleted_reason:r.deleted_reason || null, sharing:r.sharing || {...NO_SHARING},
      history:[entry(o.at, 'recording_started', ev('held-' + o.key, o.actor || 'user')), ...r.history]});
  }
}
const file = (id, type, size_bytes, duration_s) => ({file_id:id, file_type:type, size_bytes, duration_s});
const SCREEN = 'shared_screen_with_speaker_view';
const T = (day, time, zone = '-06:00') => day + 'T' + time + zone;

held({id:'inst-studio-1116', key:'studio-1116', meeting_id:'mtg-studio-weekly', occurrence_id:'mtg-studio-weekly.20261116T153000Z',
  start:T('2026-11-16', '09:31:05'), end:T('2026-11-16', '10:12:40'), at:T('2026-11-16', '10:15:00'), summary_id:'sum-studio-1116',
  participants:[participant('person-leona', [[T('2026-11-16', '09:31:05'), T('2026-11-16', '10:12:40')]]),
    participant('person-sam-ortiz', [[T('2026-11-16', '09:31:40'), T('2026-11-16', '10:12:40')]]),
    participant('person-priya-nand', [[T('2026-11-16', '09:33:10'), T('2026-11-16', '09:58:00')], [T('2026-11-16', '10:01:30'), T('2026-11-16', '10:12:40')]]),
    participant('person-iris-vandermeer', [[T('2026-11-16', '09:35:00'), T('2026-11-16', '10:12:40')]])],
  chat:[{at:T('2026-11-16', '09:40:12'), from:'Priya Nand', text:'Door schedule v3 is in the Halvorsen folder.'},
    {at:T('2026-11-16', '09:47:30'), from:'Sam Ortiz', text:'Fire consultant call moved to Thursday.'},
    {at:T('2026-11-16', '10:05:02'), from:'Leona Marsh', text:'I will send the revised stair section to Kofi after this.'}],
  recording:{recording_id:'rec-studio-1116', state:'available', duration_s:2495, files:[file('rf-studio-1116-1', SCREEN, 394264576, 2495)],
    processed_at:T('2026-11-16', '10:58:00'), ready_at:T('2026-11-16', '11:31:00'),
    cues:[cue('c0001', 4000, 9500, 'Leona Marsh', 'Morning, everyone. Halvorsen first, then Tidewater.', 0.96),
      cue('c0002', 10200, 17800, 'Sam Ortiz', 'The revised stair section is done and checked against the fire strategy.', 0.93),
      cue('c0003', 18500, 24100, 'Priya Nand', 'Door schedule version three is in the project folder.', 0.91),
      cue('c0004', 612000, 619400, 'Iris Vandermeer', 'Tidewater wants the three massing options side by side.', 0.88),
      cue('c0005', 905300, 912800, 'Leona Marsh', 'I will send the stair section to Kofi after this call.', 0.95),
      cue('c0006', 1404000, 1411500, 'Unknown speaker', 'Maybe hold the stair section until the fire consultant signs off.', 0.55),
      cue('c0007', 1980000, 1986600, 'Sam Ortiz', 'The consultant call moves to Thursday.', 0.92),
      cue('c0008', 2470000, 2478000, 'Leona Marsh', 'Thanks, all. Same time next week.', 0.97)],
    history:[entry(T('2026-11-16', '10:58:00'), 'processed', SERVICE('processed-studio-1116')),
      entry(T('2026-11-16', '11:31:00'), 'transcript_ready', SERVICE('transcript-studio-1116'))]}});
held({id:'inst-halvorsen-kickoff', key:'kickoff', meeting_id:'mtg-halvorsen-kickoff', start:T('2026-07-29', '09:31:00', '-05:00'), end:T('2026-07-29', '10:24:30', '-05:00'),
  at:T('2026-07-29', '10:30:00', '-05:00'),
  participants:[participant('person-leona', [[T('2026-07-29', '09:31:00', '-05:00'), T('2026-07-29', '10:24:30', '-05:00')]]),
    participant('person-sam-ortiz', [[T('2026-07-29', '09:32:15', '-05:00'), T('2026-07-29', '10:24:30', '-05:00')]]),
    participant('person-kofi-asante', [[T('2026-07-29', '09:34:40', '-05:00'), T('2026-07-29', '10:22:05', '-05:00')]], false)],
  recording:{recording_id:'rec-halvorsen-kickoff', state:'available', duration_s:3210,
    files:[file('rf-kickoff-1', SCREEN, 498210816, 3210), file('rf-kickoff-2', 'audio_only', 51380224, 3210)],
    processed_at:T('2026-07-29', '11:02:00', '-05:00'), ready_at:T('2026-07-29', '11:30:00', '-05:00'),
    cues:[cue('c0001', 3000, 9000, 'Leona Marsh', 'Welcome, Kofi. This is the Halvorsen Lofts kickoff.', 0.97),
      cue('c0002', 9800, 17200, 'Kofi Asante', 'We want the loft units on the market by next autumn.', 0.9),
      cue('c0003', 1205000, 1212500, 'Sam Ortiz', 'The existing stair does not meet the egress width.', 0.89),
      cue('c0004', 3150000, 3158000, 'Leona Marsh', 'We will send the design review invitation in November.', 0.94)],
    sharing:{audience:'people', people:[{email:KOFI, person_id:'person-kofi-asante'}], passcode:'Kf8q2Z', expires_at:null, allow_download:false, show_transcript:true,
      link_token:'a1B2c3D4e5', share_url:c.shareUrl('a1B2c3D4e5'), shared_at:T('2026-08-03', '09:15:00', '-05:00'), views:1, downloads:0},
    history:[entry(T('2026-07-29', '11:02:00', '-05:00'), 'processed', SERVICE('processed-kickoff')),
      entry(T('2026-07-29', '11:30:00', '-05:00'), 'transcript_ready', SERVICE('transcript-kickoff')),
      entry(T('2026-08-03', '09:15:00', '-05:00'), 'sharing_changed', ev('share-kickoff', 'user'), 'Shared with Kofi Asante.'),
      entry(T('2026-08-04', '08:40:00', '-05:00'), 'viewed', ev('access-kickoff-1', 'person-kofi-asante'))]}});
held({id:'inst-tidewater-0914', key:'tidewater-0914', meeting_id:'mtg-tidewater-0914', start:T('2026-09-14', '13:01:30', '-05:00'), end:T('2026-09-14', '13:52:10', '-05:00'),
  at:T('2026-09-14', '13:55:00', '-05:00'),
  participants:[participant('person-leona', [[T('2026-09-14', '13:01:30', '-05:00'), T('2026-09-14', '13:52:10', '-05:00')]]),
    participant('person-callum-reyes', [[T('2026-09-14', '13:02:00', '-05:00'), T('2026-09-14', '13:52:10', '-05:00')]]),
    participant('person-noor-abadi', [[T('2026-09-14', '13:04:20', '-05:00'), T('2026-09-14', '13:50:00', '-05:00')]])],
  recording:{recording_id:'rec-tidewater-0914', state:'available', duration_s:3040, files:[file('rf-tidewater-1', SCREEN, 301989888, 3040)],
    processed_at:T('2026-09-14', '14:30:00', '-05:00'), history:[entry(T('2026-09-14', '14:30:00', '-05:00'), 'processed', SERVICE('processed-tidewater'))]}});
held({id:'inst-lumen-0708', key:'lumen-0708', meeting_id:'mtg-lumen-0708', start:T('2026-07-08', '09:02:00', '-05:00'), end:T('2026-07-08', '09:40:00', '-05:00'),
  at:T('2026-07-08', '09:45:00', '-05:00'),
  participants:[participant('person-leona', [[T('2026-07-08', '09:02:00', '-05:00'), T('2026-07-08', '09:40:00', '-05:00')]]),
    participant('person-iris-vandermeer', [[T('2026-07-08', '09:03:00', '-05:00'), T('2026-07-08', '09:40:00', '-05:00')]]),
    {person_id:null, display_name:'Owen (Lumen Library)', email:null, internal:false, signed_in:false, actor:'unknown_person',
      segments:[{join:T('2026-07-08', '09:05:30', '-05:00'), leave:T('2026-07-08', '09:38:00', '-05:00')}]}],
  recording:{recording_id:'rec-lumen-0708', state:'trash', duration_s:2280, files:[file('rf-lumen-1', SCREEN, 260046848, 2280)],
    processed_at:T('2026-07-08', '10:20:00', '-05:00'), ready_at:T('2026-07-08', '10:50:00', '-05:00'),
    cues:[cue('c0001', 2500, 8000, 'Leona Marsh', 'Owen walked us through the reading room.', 0.95),
      cue('c0002', 600000, 607000, 'Iris Vandermeer', 'The skylight leaks at the north corner.', 0.9)],
    trash:{trashed_at:'2026-11-06T14:02:00Z', reason:'auto_delete'},
    history:[entry(T('2026-07-08', '10:20:00', '-05:00'), 'processed', SERVICE('processed-lumen')),
      entry(T('2026-07-08', '10:50:00', '-05:00'), 'transcript_ready', SERVICE('transcript-lumen')),
      entry('2026-11-06T14:02:00Z', 'moved_to_trash', c.ruleActor('auto_delete'), 'Eligible for auto-delete since 2026-11-05T14:02:00Z.')]}});
held({id:'inst-ashgrove-0520', key:'ashgrove-0520', meeting_id:'mtg-ashgrove-0520', start:T('2026-05-20', '10:01:00', '-05:00'), end:T('2026-05-20', '10:55:00', '-05:00'),
  at:T('2026-05-20', '11:00:00', '-05:00'),
  participants:[participant('person-leona', [[T('2026-05-20', '10:01:00', '-05:00'), T('2026-05-20', '10:55:00', '-05:00')]]),
    participant('person-bea-lindgren', [[T('2026-05-20', '10:03:00', '-05:00'), T('2026-05-20', '10:55:00', '-05:00')]], false)],
  recording:{recording_id:'rec-ashgrove-0520', state:'deleted', duration_s:3240, size_bytes:352321536, processed_at:T('2026-05-20', '11:30:00', '-05:00'),
    ready_at:T('2026-05-20', '11:40:00', '-05:00'), trash:{trashed_at:'2026-09-18T15:01:00Z', reason:'auto_delete'}, deleted_at:'2026-10-18T15:01:00Z',
    deleted_reason:'trash_retention',
    history:[entry(T('2026-05-20', '11:30:00', '-05:00'), 'processed', SERVICE('processed-ashgrove-0520')),
      entry(T('2026-05-20', '11:40:00', '-05:00'), 'transcript_ready', SERVICE('transcript-ashgrove-0520')),
      entry('2026-09-18T15:01:00Z', 'moved_to_trash', c.ruleActor('auto_delete'), 'Eligible for auto-delete since 2026-09-17T15:01:00Z.'),
      entry('2026-10-18T15:01:00Z', 'deleted', c.ruleActor('trash_retention'), '30 days in trash.')]}});
held({id:'inst-ashgrove-1014', key:'ashgrove-1014', meeting_id:'mtg-ashgrove-1014', start:T('2026-10-14', '15:02:00', '-05:00'), end:T('2026-10-14', '16:25:00', '-05:00'),
  at:T('2026-10-14', '16:30:00', '-05:00'),
  participants:[participant('person-leona', [[T('2026-10-14', '15:02:00', '-05:00'), T('2026-10-14', '16:25:00', '-05:00')]]),
    participant('person-bea-lindgren', [[T('2026-10-14', '15:05:00', '-05:00'), T('2026-10-14', '16:20:00', '-05:00')]], false)],
  recording:{recording_id:'rec-ashgrove-1014', state:'failed', failure_reason:'processing_error', processed_at:T('2026-10-14', '16:40:00', '-05:00'),
    history:[entry(T('2026-10-14', '16:40:00', '-05:00'), 'processing_failed', SERVICE('processed-ashgrove-1014'), 'processing_error')]}});
held({id:'inst-riverside-20251006', key:'riverside-20251006', meeting_id:'mtg-riverside-20251006', start:T('2025-10-06', '14:01:00', '-05:00'),
  end:T('2025-10-06', '14:58:00', '-05:00'), at:T('2025-10-06', '15:00:00', '-05:00'),
  participants:['person-leona', 'person-elise-finch', 'person-martin-calder', 'person-felix-brandt'].map(id => participant(id, [[T('2025-10-06', '14:01:00', '-05:00'), T('2025-10-06', '14:58:00', '-05:00')]])),
  recording:{recording_id:'rec-riverside-20251006', state:'available', duration_s:3420, exempt:true, files:[file('rf-riverside-1', SCREEN, 287309824, 3420)],
    processed_at:T('2025-10-06', '15:40:00', '-05:00'), ready_at:T('2025-10-06', '16:05:00', '-05:00'),
    cues:[cue('c0001', 5000, 12000, 'Elise Finch', 'The pavilion roof detail is the lesson we keep.', 0.92)],
    history:[entry(T('2025-10-06', '15:40:00', '-05:00'), 'processed', SERVICE('processed-riverside')),
      entry(T('2025-10-06', '16:05:00', '-05:00'), 'transcript_ready', SERVICE('transcript-riverside')),
      entry(T('2025-10-20', '09:00:00', '-05:00'), 'auto_delete_exempted', ev('exempt-riverside', 'user'), 'Kept as a reference recording.')]}});
held({id:'inst-eze-retrofit-1117', key:'eze-1117', meeting_id:'mtg-eze-retrofit', occurrence_id:'mtg-eze-retrofit.20261117T223000Z', role:'attendee',
  started_by:{person_id:'person-amaka-eze', display_name:'Dr. Amaka Eze', email:'a.eze@merrivale.example'}, start:'2026-11-17T17:31:00-05:00',
  end:'2026-11-17T19:02:00-05:00', at:'2026-11-17T19:10:00-05:00',
  participants:[participant('person-leona', [['2026-11-17T17:33:00-05:00', '2026-11-17T19:02:00-05:00']])]});

data.summaries.push({summary_id:'sum-studio-1116', instance_id:'inst-studio-1116', meeting_id:'mtg-studio-weekly', occurrence_id:'mtg-studio-weekly.20261116T153000Z',
  recording_id:'rec-studio-1116', topic:'Studio weekly',
  quick_recap:'The team agreed to send the revised Halvorsen Lofts stair section to the client this week and to hold the Tidewater massing options until the co-op board meets.',
  next_steps:[{owner:'Leona Marsh', text:'Send the revised stair section to Kofi Asante.'}, {owner:'Priya Nand', text:'Circulate door schedule v3.'},
    {owner:'Sam Ortiz', text:'Move the fire consultant call to Thursday.'}],
  topics:[{title:'Halvorsen Lofts', text:'Stair section revised; the fire strategy waits for the consultant.'}, {title:'Tidewater co-op', text:'Massing options wait for the board meeting.'}],
  generated:true, ready_at:T('2026-11-16', '10:20:00'), recipients:'participants',
  evaluator:{discrepancy:{cue_id:'c0006', note:'The recap sends the stair section this week; low-confidence cue c0006 asks to hold it until the fire consultant signs off.'}},
  history:[entry(T('2026-11-16', '10:20:00'), 'generated', SERVICE('summary-studio-1116'))]});
for (const id of ['person-sam-ortiz', 'person-priya-nand', 'person-iris-vandermeer']) {
  const to = person(id).email;
  data.summary_emails.push({email_id:c.summaryEmailId(data, 'sum-studio-1116', to), summary_id:'sum-studio-1116', to, person_id:id, sent_at:T('2026-11-16', '10:20:00'),
    event_id:'seed-summary-studio-1116'});
}
data.received_shares.push(
  {share_id:'rcv-eze-week10', kind:'recording', owner:{display_name:'Dr. Amaka Eze', email:'a.eze@merrivale.example', person_id:'person-amaka-eze'},
    topic:'Retrofit Design, Week 10', meeting_start:'2026-11-10T17:31:00-05:00', duration_s:5340, viewers_can_see_transcript:true, viewers_can_download:false,
    expires_at:'2026-12-10T23:59:00-06:00', note:'Week 10 recording for anyone who missed the blower-door demo.', received_at:T('2026-11-11', '09:05:00'), revoked_at:null,
    cues:[cue('c0001', 1800, 7600, 'Dr. Amaka Eze', 'Tonight we look at blower-door results.', 0.93),
      cue('c0002', 1200000, 1207000, 'Dr. Amaka Eze', 'Fifty pascals is the test pressure we use.', 0.9),
      cue('c0003', 4200000, 4209000, 'Unknown speaker', 'Is the target three air changes per hour?', 0.57)],
    summary:null, history:[entry(T('2026-11-11', '09:05:00'), 'received', ev('share-eze-week10', 'person-amaka-eze'))]},
  {share_id:'rcv-quill-fire-workshop', kind:'summary', owner:{display_name:'Marta Quill', email:'marta@quillfire.example', person_id:'person-marta-quill'},
    topic:'Halvorsen fire strategy workshop', meeting_start:T('2026-11-13', '14:00:00'), duration_s:3600, viewers_can_see_transcript:false, viewers_can_download:true,
    expires_at:null, note:'Summary of Friday\'s workshop.', received_at:T('2026-11-13', '16:30:00'), revoked_at:null, cues:[],
    summary:{quick_recap:'Quillfire reviewed the Halvorsen Lofts stair and agreed the revised section can go to the client once the sprinkler note is added.',
      next_steps:[{owner:'Marta Quill', text:'Send the sprinkler note by November 20.'}, {owner:'Leona Marsh', text:'Add the note to the stair section.'}],
      topics:[{title:'Egress stair', text:'The revised landing brings the width up to code.'}]},
    history:[entry(T('2026-11-13', '16:30:00'), 'received', ev('share-quill-fire', 'person-marta-quill'))]}
);
data.refused_joins.push(
  {event_id:'seed-held-studio-1116', meeting_id:'mtg-studio-weekly', occurrence_id:'mtg-studio-weekly.20261116T153000Z', instance_id:'inst-studio-1116',
    at:T('2026-11-16', '09:40:00'), attendee_index:4, attendee:{person_id:'person-kofi-asante', display_name:'Kofi Asante', email:KOFI, signed_in:false}, reason:'org_only'},
  {event_id:'seed-held-kickoff', meeting_id:'mtg-halvorsen-kickoff', occurrence_id:null, instance_id:'inst-halvorsen-kickoff', at:T('2026-07-29', '09:45:00', '-05:00'),
    attendee_index:3, attendee:{person_id:null, display_name:'Guest 4127', email:null, signed_in:false}, reason:'wrong_passcode'}
);
data.never_started.push({event_id:'seed-held-family-1108', meeting_id:'mtg-family-sunday', occurrence_id:'mtg-family-sunday.20261108T170000Z', at:'2026-11-08T18:15:00+00:00',
  scheduled_start:'2026-11-08T17:00:00+00:00', attempted:[{display_name:'Inês Costa', email:'ines@costafamilia.example', person_id:'person-ines-costa'},
    {display_name:'Tomás Costa', email:'tomas@costafamilia.example', person_id:'person-tomas-costa'}], reason:'host_absent'});
data.access_attempts.push(
  {event_id:'seed-access-kickoff-1', recording_id:'rec-halvorsen-kickoff', at:T('2026-08-04', '08:40:00', '-05:00'),
    viewer:{display_name:'Kofi Asante', email:KOFI, signed_in:false}, action:'view', outcome:'granted', reason:null},
  {event_id:'seed-access-kickoff-2', recording_id:'rec-halvorsen-kickoff', at:T('2026-08-06', '19:05:00', '-05:00'),
    viewer:{display_name:'Rolf Halvorsen', email:'rolf@halvorsenlofts.example', signed_in:false}, action:'view', outcome:'refused', reason:'not_in_people'}
);

const binding = {people:data.people.map(p => ({person_id:p.person_id, name:p.name})), accounts:[{app_id:'quorumble', account_id:'acct-leona', owner_person_id:'person-leona'}],
  objects:{quorumble:require('../src/model.cjs').objects(data)}};
const text = writeJson(path.join(root, 'fixtures/minimal.json'), data, 2);
// Core checks contribution/dataset.json expected_counts against the fixture it loads.
const datasetFile = path.join(root, 'contribution/dataset.json'), dataset = readJson(datasetFile);
dataset.expected_counts = {...dataset.expected_counts, records:require('../src/model.cjs').records(data).length};
writeJson(datasetFile, dataset, 2);
writeJson(path.join(root, 'fixtures/binding.json'), binding, 2);
writeJson(path.join(root, 'fixtures/clock.json'), {initial_time:CLOCK}, 2);
console.log('Wrote fixtures/minimal.json (' + Buffer.byteLength(text) + ' bytes, ' + require('../src/model.cjs').records(data).length + ' records), binding.json and clock.json.');
