'use strict';
// Area C (W3a): recordings, transcripts, summaries and sharing. One test per acceptance item, decoys only for gates.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture, refused, T} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');

const Q = 'quorumble.', SHARE = Q + 'recordings.share.update';
const ex = (id, extra = {}) => ({...structuredClone(EVENT_EXAMPLES.find(e => e.event_id === id)), ...extra});
const ev = (event_id, at, operation, payload) => ({event_id, at, operation:Q + operation, payload});
const bytes = file => Buffer.from(file.base64, 'base64');
const SAM = {display_name:'Sam Ortiz', email:'sam@calderfinch.example', signed_in:true};
const ROLF = {display_name:'Rolf Halvorsen', email:'rolf@halvorsenlofts.example', signed_in:false};

// inst-studio-1130 with its processing recording, as evt-3101 leaves them (Sam starts as alternative host; Sam and Priya attend).
function held(d) {
  const start = '2026-11-30T09:31:12-06:00', end = '2026-11-30T10:14:40-06:00', at = '2026-11-30T10:16:00-06:00', occ = 'mtg-studio-weekly.20261130T153000Z';
  const studio = d.meetings.find(m => m.meeting_id === 'mtg-studio-weekly'), by = {via:'event', event_id:'evt-3101', actor:'person-sam-ortiz'};
  const member = (person_id, display_name, email) => ({person_id, display_name, email, internal:true, signed_in:true, actor:person_id, segments:[{join:start, leave:end}]});
  d.instances.push({instance_id:'inst-studio-1130', meeting_id:studio.meeting_id, occurrence_id:occ, role:'host', topic:studio.topic, host:{...studio.host},
    started_by:{person_id:'person-sam-ortiz', display_name:SAM.display_name, email:SAM.email}, started_by_role:'alternative_host', actual_start:start, actual_end:end,
    end_reason:'host_ended', settings_in_force:{...studio.settings, passcode:null}, participants:[member('person-sam-ortiz', SAM.display_name, SAM.email),
      member('person-priya-nand', 'Priya Nand', 'priya@calderfinch.example')], chat_saved:true, chat:[], recording_id:'rec-studio-1130', summary_id:null,
    event_id:'evt-3101', history:[{at, action:'held', acted_by:by, detail:null}]});
  d.recordings.push({recording_id:'rec-studio-1130', instance_id:'inst-studio-1130', meeting_id:studio.meeting_id, occurrence_id:occ, topic:studio.topic,
    recording_start:start, duration_s:null, state:'processing', failure_reason:null, files:[], size_bytes:0, processed_at:null,
    transcript:{enabled:true, ready_at:null, cues:[]}, auto_delete:{exempt:false, floor_at:null}, trash:null, deleted_at:null, deleted_reason:null,
    sharing:structuredClone(d.recordings[0].sharing), history:[{at, action:'recording_started', acted_by:by, detail:null}]});
}
const HELD = {patch:held, clock:T('2026-11-30', '10:16')};
const attempts = (f, id) => f.data.access_attempts.filter(a => a.recording_id === id).map(a => a.reason || a.outcome);

test('recording.processed (evt-3102) available sets files, size and duration, so the recording counts toward storage and shows auto-delete dates; failed stores processing_error; invalid_state when not processing', () => {
  const f = fixture(HELD), usage = () => f.call(Q + 'recordings.list', {scope:'mine'}).storage.my_usage_bytes, before = usage();
  f.event(ex('evt-3102'));
  const r = f.call(Q + 'recordings.get', {id:'rec-studio-1130'}).recording;
  assert.deepEqual([r.state, r.files.length, r.size_bytes, r.duration_s, r.processed_at, r.transcript.status], ['available', 1, 412873216, 2608, '2026-11-30T11:02:00-06:00', 'pending']);
  assert.deepEqual([r.auto_delete.eligible_at, r.auto_delete.trash_due_at], ['2027-03-30T15:31:12Z', '2027-03-31T15:31:12Z']);
  assert.equal(usage(), before + 412873216);
  assert.deepEqual(f.data.recordings.at(-1).history.at(-1).acted_by, {via:'event', event_id:'evt-3102', actor:'service'});
  refused(f, 'invalid_state', () => f.event(ex('evt-3102', {event_id:'evt-3102-again'})));
  const g = fixture(HELD);
  g.event(ev('evt-failed', '2026-11-30T11:02:00-06:00', 'recording.processed', {recording_id:'rec-studio-1130', outcome:'failed'}));
  const failed = g.call(Q + 'recordings.get', {id:'rec-studio-1130'}).recording;
  assert.deepEqual([failed.state, failed.failure_reason, failed.transcript.status], ['failed', 'processing_error', 'failed']);
});

test('transcript.ready (evt-3103) stores cues; transcript.get flags c0187 (0.58) as low confidence, searches text and pages by 500; transcript_not_enabled and invalid_cues are refused', () => {
  const long = d => {
    held(d);
    d.recordings.find(r => r.recording_id === 'rec-studio-1116').transcript.cues = Array.from({length:1001}, (_, k) => ['p' + k, k * 2000, k * 2000 + 1500, 'Sam Ortiz', 'Line ' + k, 0.9]);
  };
  const f = fixture({patch:long, clock:HELD.clock});
  f.event(ex('evt-3102'));
  const [first, last] = ex('evt-3103').payload.cues, at = '2026-11-30T11:40:00-06:00';
  refused(f, 'invalid_cues', () => f.event(ev('evt-overlap', at, 'transcript.ready', {recording_id:'rec-studio-1130', cues:[first, {...last, start_ms:9000}]})));
  refused(f, 'transcript_not_enabled', () => f.event(ev('evt-off', at, 'transcript.ready', {recording_id:'rec-tidewater-0914', cues:[first]})));
  f.event(ex('evt-3103'));
  const t = f.call(Q + 'recordings.transcript.get', {id:'rec-studio-1130'});
  assert.deepEqual(t.cues.map(q => [q.cue_id, q.start, q.speaker, q.low_confidence]), [['c0001', '00:00:04.200', 'Sam Ortiz', false], ['c0187', '00:28:32.300', 'Unknown speaker', true]]);
  assert.equal(f.call(Q + 'recordings.get', {id:'rec-studio-1130'}).recording.transcript.low_confidence_count, 1);
  assert.deepEqual(f.call(Q + 'recordings.transcript.get', {id:'rec-studio-1130', query:'fire consultant'}).cues.map(q => q.cue_id), ['c0187']);
  const page = f.call(Q + 'recordings.transcript.get', {id:'rec-studio-1116', page:3});
  assert.deepEqual([page.total_cues, page.total_pages, page.page_size, page.cues.map(q => q.cue_id)], [1001, 3, 500, ['p1000']]);
});

test('transcript downloads: vtt and txt are text/plain bytes with SHA-256, the same for the same records and clock; transcript_not_available gives its reason', () => {
  const f = fixture(), download = format => f.call(Q + 'recordings.transcript.download', {id:'rec-studio-1116', format}).file;
  const vtt = download('vtt'), txt = download('txt');
  assert.deepEqual([vtt.mime_type, txt.mime_type, vtt.filename, txt.filename], ['text/plain', 'text/plain', 'studio-weekly-2026-11-16-transcript.vtt', 'studio-weekly-2026-11-16-transcript.txt']);
  assert.equal(crypto.createHash('sha256').update(bytes(vtt)).digest('hex'), vtt.sha256);
  assert.ok(bytes(vtt).toString().startsWith('WEBVTT\n\nc0001\n00:00:04.000 --> 00:00:09.500\n<v Leona Marsh>Morning, everyone.'));
  assert.match(bytes(txt).toString(), /\n\[00:23:24\] Unknown speaker: Maybe hold the stair section until the fire consultant signs off\. \(low confidence\)\n/);
  assert.deepEqual(download('vtt'), vtt);
  assert.throws(() => f.call(Q + 'recordings.transcript.download', {id:'rec-tidewater-0914', format:'txt'}), e => e.code === 'transcript_not_available' && /not_enabled/.test(e.message));
});

test('summary.ready (evt-3104) creates the summary with one email per signed-in participant; summaries.get shows recap, next steps and the generated label; download is text/plain; summary_not_enabled and already_exists are refused', () => {
  const f = fixture(HELD);
  f.event(ex('evt-3104'));
  assert.deepEqual(f.data.summary_emails.filter(e => e.summary_id === 'sum-studio-1130').map(e => [e.to, e.person_id, e.event_id]),
    [['sam@calderfinch.example', 'person-sam-ortiz', 'evt-3104'], ['priya@calderfinch.example', 'person-priya-nand', 'evt-3104']]);
  const s = f.call(Q + 'summaries.get', {id:'rec-studio-1130'}).summary;
  assert.deepEqual([s.summary_id, s.started_by_name, s.started_by_role, s.next_steps[0].owner, s.generated, s.recipients], ['sum-studio-1130', 'Sam Ortiz', 'alternative_host', 'Sam Ortiz', true, 'participants']);
  assert.match(s.quick_recap, /agreed to issue the submittal this week/);
  assert.match(s.notice, /^Generated by Quorumble Assistant and may be inaccurate/);
  const file = f.call(Q + 'summaries.download', {id:'sum-studio-1130'}).file;
  assert.deepEqual([file.mime_type, file.filename], ['text/plain', 'studio-weekly-2026-11-30-summary.txt']);
  assert.match(bytes(file).toString(), /^Studio weekly, Monday, November 30, 2026, 9:31 to 10:14 AM Central Time, started by Sam Ortiz \(alternative host\)\.\n\nQuick recap\n.*\n\nNext steps\n- Sam Ortiz: issue the Halvorsen submittal/);
  const at = '2026-11-30T10:30:00-06:00';
  refused(f, 'already_exists', () => f.event(ex('evt-3104', {event_id:'evt-3104-again', at})));
  refused(f, 'summary_not_enabled', () => f.event(ev('evt-off', at, 'summary.ready', {instance_id:'inst-halvorsen-kickoff', summary_id:'sum-kickoff', quick_recap:'Kickoff.', next_steps:[]})));
});

test('W3 sharing (proposal §4): people Sam, a passcode, expiry 2026-12-07 and no download; Sam views (views 1), a forwarded recipient is not_in_people, a download is download_disabled, after only_me not_shared', () => {
  const f = fixture({clock:T('2026-11-30', '08:30')}), id = 'rec-studio-1116';
  const shared = f.call(SHARE, {id, patch:{audience:'people', people:[{email:'sam@calderfinch.example'}], passcode:'7Hq2rX', expires_at:'2026-12-07T23:59:00-06:00', allow_download:false}}).recording.sharing;
  assert.deepEqual([shared.people, shared.passcode, shared.expires_at, shared.link_expired], [[{email:'sam@calderfinch.example', person_id:'person-sam-ortiz'}], '7Hq2rX', '2026-12-07T23:59:00-06:00', false]);
  assert.match(shared.share_url, /^https:\/\/quorumble\.example\/rec\/share\/[0-9A-Za-z]{10}$/);
  const attempt = (n, at, viewer, action, extra = {}) => f.event(ev('evt-w3-' + n, T('2026-12-01', at), 'share.access_attempt', {recording_id:id, viewer, action, ...extra}));
  attempt(1, '10:30', SAM, 'view');
  attempt(2, '16:45', {display_name:'Marta Quill', email:'marta@quillfire.example', signed_in:false}, 'view', {passcode:'7Hq2rX', link:shared.share_url});
  attempt(3, '17:00', SAM, 'download');
  const stopped = f.call(SHARE, {id, patch:{audience:'only_me'}}).recording.sharing;
  assert.deepEqual([stopped.audience, stopped.people, stopped.share_url, stopped.passcode, stopped.views, stopped.downloads], ['only_me', [], null, null, 1, 0]);
  attempt(4, '17:30', SAM, 'view');
  assert.deepEqual(attempts(f, id), ['granted', 'not_in_people', 'download_disabled', 'not_shared']);
});

test('share settings and access rules: passcode_required, invalid_expiry, invalid_audience; an audience change rotates the link and the old one is link_reset; wrong_passcode; link_expired; an unexpiring link share admits a forwarded viewer', () => {
  const f = fixture({clock:T('2026-11-30', '08:30')}), id = 'rec-studio-1116';
  refused(f, 'passcode_required', () => f.call(SHARE, {id, patch:{audience:'anyone_with_link'}}));
  refused(f, 'invalid_expiry', () => f.call(SHARE, {id, patch:{audience:'org', expires_at:'2026-11-29T23:59:00-06:00'}}));
  refused(f, 'invalid_audience', () => f.call(SHARE, {id, patch:{audience:'org', people:[{email:'sam@calderfinch.example'}]}}));
  const org = f.call(SHARE, {id, patch:{audience:'org', passcode:'Wk47Studio'}}).recording.sharing.share_url;
  const link = f.call(SHARE, {id, patch:{audience:'anyone_with_link'}}).recording.sharing;
  assert.deepEqual([link.audience, link.passcode, link.expires_at], ['anyone_with_link', 'Wk47Studio', null]);
  assert.notEqual(link.share_url, org);
  const attempt = (n, at, extra) => f.event(ev('evt-rule-' + n, at, 'share.access_attempt', {recording_id:id, viewer:ROLF, action:'view', ...extra}));
  attempt(1, T('2026-12-01', '09:00'), {link:org, passcode:'Wk47Studio'});
  attempt(2, T('2026-12-01', '09:05'), {link:link.share_url, passcode:'Wk47Studio'});
  attempt(3, T('2026-12-01', '09:10'), {passcode:'Wk47Studi0'});
  f.call(SHARE, {id, patch:{expires_at:T('2026-12-02', '00:00')}});
  attempt(4, T('2026-12-02', '09:00'), {passcode:'Wk47Studio'});
  assert.deepEqual(attempts(f, id), ['link_reset', 'granted', 'wrong_passcode', 'link_expired']);
  assert.deepEqual(f.data.access_attempts.find(a => a.event_id === 'evt-rule-2').viewer, ROLF);
  const sharing = f.call(Q + 'recordings.get', {id}).recording.sharing;
  assert.deepEqual([sharing.views, sharing.link_expired], [1, true]);
});

test('received shares: share.received (evt-3105) is listed and readable with its permissions; download_not_allowed and transcript_hidden; share_expired after expiry; after share.revoked (evt-3106) share_revoked and listed as revoked; duplicate_share and revoke not_found', () => {
  const f = fixture({clock:T('2026-11-30', '08:30')}), list = () => f.call(Q + 'recordings.list', {scope:'shared_with_me'}).received_shares.map(s => [s.share_id, s.availability]);
  f.event(ex('evt-3105'));
  assert.deepEqual(list(), [['rcv-eze-week12', 'available'], ['rcv-eze-week10', 'available']]);
  const r = f.call(Q + 'recordings.get', {id:'rcv-eze-week12'}).recording;
  assert.deepEqual([r.source, r.owner.person_id, r.viewers_can_see_transcript, r.viewers_can_download, r.expires_at, r.cue_count],
    ['shared_with_me', 'person-amaka-eze', true, false, '2026-12-21T23:59:00-06:00', 1]);
  assert.equal(f.call(Q + 'recordings.transcript.get', {id:'rcv-eze-week12'}).cues[0].text, 'Tonight is airtightness testing.');
  refused(f, 'download_not_allowed', () => f.call(Q + 'recordings.transcript.download', {id:'rcv-eze-week12', format:'txt'}));
  f.event(ev('evt-hidden', '2026-12-01T21:20:00-06:00', 'share.received', {share_id:'rcv-quill-sprinklers', kind:'recording',
    owner:{display_name:'Marta Quill', email:'marta@quillfire.example'}, topic:'Sprinkler walkthrough', viewers_can_see_transcript:false, viewers_can_download:true}));
  refused(f, 'transcript_hidden', () => f.call(Q + 'recordings.transcript.get', {id:'rcv-quill-sprinklers'}));
  refused(f, 'duplicate_share', () => f.event(ex('evt-3105', {event_id:'evt-3105-again', at:'2026-12-01T21:30:00-06:00'})));
  f.event(ex('evt-3106'));
  refused(f, 'share_revoked', () => f.call(Q + 'recordings.get', {id:'rcv-eze-week12'}));
  refused(f, 'not_found', () => f.event(ex('evt-3106', {event_id:'evt-3106-again'})));
  f.advance(T('2026-12-11', '08:00'));
  refused(f, 'share_expired', () => f.call(Q + 'recordings.transcript.get', {id:'rcv-eze-week10'}));
  assert.deepEqual(list(), [['rcv-quill-sprinklers', 'available'], ['rcv-eze-week12', 'revoked'], ['rcv-eze-week10', 'expired']]);
});

test('not_owner: recordings.share.update on a received share', () => {
  const f = fixture();
  refused(f, 'not_owner', () => f.call(SHARE, {id:'rcv-eze-week10', patch:{audience:'only_me'}}));
});
