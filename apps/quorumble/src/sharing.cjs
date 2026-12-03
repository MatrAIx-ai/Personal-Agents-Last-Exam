'use strict';
// Area C (W3a): recordings.share.update, quorumble.share.received, share.revoked and share.access_attempt, plus the received-share
// helpers the recordings and summaries reads use (availability, rows, and the revoked-then-expired gate).
const c = require('./common.cjs');
const z = require('./zones.cjs');
const areas = require('./areas.cjs');
const {fail} = c;

const PASSCODE = /^[A-Za-z0-9]{6,10}$/;
const when = (data, iso) => z.longDate(c.parse(iso), data.user.time_zone);

// ---- received shares (view-only items other hosts shared with her) -------------------------------
const availability = require('./time-rules.cjs').shareAvailability;
// A received share of this kind that she may still open: not_found (unknown, or the other kind for recordings), share_revoked, share_expired.
// summaries.get answers summary_not_available for a recording share itself, before calling this.
function openShare(data, id, kind, nowMs) {
  const s = c.find(data.received_shares, 'share_id', id);
  if (!s) fail('not_found', (kind === 'recording' ? 'Recording ' : 'Summary ') + id + ' does not exist in this account.');
  if (s.kind !== kind) fail('not_found', 'Shared item ' + id + ' is a shared ' + s.kind + ', not a ' + kind + '; read it with quorumble.' + (s.kind === 'summary' ? 'summaries' : 'recordings') + '.get.');
  if (s.revoked_at !== null) fail('share_revoked', s.owner.display_name + ' stopped sharing "' + s.topic + '" (' + s.share_id + ') on ' + when(data, s.revoked_at) + '.');
  if (availability(s, nowMs) === 'expired') fail('share_expired', 'Access to "' + s.topic + '" (' + s.share_id + '), shared by ' + s.owner.display_name + ', ended on ' + when(data, s.expires_at) + '.');
  return s;
}
const shareRow = (s, nowMs) => ({id:s.share_id, share_id:s.share_id, kind:s.kind, topic:s.topic, owner:c.copy(s.owner), meeting_start:s.meeting_start,
  duration_s:s.duration_s, received_at:s.received_at, expires_at:s.expires_at, availability:availability(s, nowMs),
  viewers_can_see_transcript:s.viewers_can_see_transcript, viewers_can_download:s.viewers_can_download});
// Received shares of one kind, newest received first, filtered by received time and a topic or owner query.
function receivedRows(ctx, data, args, kind) {
  const nowMs = c.now(ctx), {from, to} = c.range(args);
  return data.received_shares.filter(s => {const t = c.parse(s.received_at); return s.kind === kind && t >= from && t <= to && c.matches(args.query, s.topic, s.owner.display_name);})
    .sort((a, b) => c.parse(b.received_at) - c.parse(a.received_at) || (a.share_id < b.share_id ? -1 : 1)).map(s => shareRow(s, nowMs));
}

// ---- recordings.share.update ----------------------------------------------------------------------
function expiry(value, nowMs, zone) {
  let ms = NaN;
  try {ms = c.instant(value, 'expires_at');} catch {}
  if (!Number.isFinite(ms)) fail('invalid_expiry', 'The expiry "' + String(value).slice(0, 64) + '" is not an instant like 2026-12-07T23:59:00-06:00.');
  if (ms <= nowMs) fail('invalid_expiry', 'The expiry ' + z.longDate(ms, zone) + ' is not later than now (' + z.longDate(nowMs, zone) + ').');
  return z.isoInZone(ms, zone);
}
const peopleKey = list => list.map(p => c.lower(p.email)).sort().join(' ');
const uniquePeople = (data, list) => list.filter((p, k) => list.findIndex(q => c.lower(q.email) === c.lower(p.email)) === k)
  .map(p => ({email:p.email, person_id:p.person_id || (c.lookupPerson(data, {email:p.email}) || {}).person_id || null}));

// The patch is merged with the current sharing and the result is checked before anything changes. A new audience or people list issues
// a new link (token keyed by request_id, or event_id under user.acted); only_me stops sharing and clears link, passcode, people and expiry.
// View and download counts always survive.
function shareUpdate(ctx, data, args, actedBy) {
  const stored = c.find(data.recordings, 'recording_id', args.id);
  if (!stored && c.find(data.received_shares, 'share_id', args.id)) fail('not_owner', 'Shared item ' + args.id + ' belongs to the person who shared it; she can only view it.');
  if (!stored) fail('not_found', 'Recording ' + args.id + ' does not exist in this account.');
  const nowMs = c.now(ctx), zone = data.user.time_zone, rec = stored;
  areas.area('recordings').usable(data, rec, nowMs, 'change its sharing');
  const p = args.patch, s = rec.sharing, audience = p.audience !== undefined ? p.audience : s.audience;
  if (p.people !== undefined && p.people.length && audience !== 'people') {
    fail('invalid_audience', 'People are listed only with audience people; this share would be ' + audience + ' with ' + p.people.length + ' listed people.');
  }
  const people = audience !== 'people' ? [] : p.people !== undefined ? uniquePeople(data, p.people) : c.copy(s.people);
  if (audience === 'people' && !people.length) fail('invalid_audience', 'Audience people needs at least one email in people.');
  if (p.passcode !== undefined && p.passcode !== null && !PASSCODE.test(p.passcode)) {
    fail('invalid_passcode', 'A share passcode has 6 to 10 letters or digits; "' + p.passcode.slice(0, 64) + '" has ' + p.passcode.length + ' characters' + (/[^A-Za-z0-9]/.test(p.passcode) ? ', some of them neither letters nor digits.' : '.'));
  }
  const expires = p.expires_at === undefined ? s.expires_at : p.expires_at === null ? null : expiry(p.expires_at, nowMs, zone);
  const sharing = audience !== 'only_me', passcode = sharing ? (p.passcode !== undefined ? p.passcode : s.passcode) : null;
  if (audience === 'anyone_with_link' && passcode === null && data.org.policy.share_passcode_required) {
    fail('passcode_required', data.org.name + ' requires a passcode on anyone-with-link shares; add one of 6 to 10 letters or digits.');
  }
  const before = c.copy(s), rotate = sharing && (s.link_token === null || audience !== s.audience || peopleKey(people) !== peopleKey(s.people));
  Object.assign(s, {audience, people, passcode, expires_at:sharing ? expires : null,
    allow_download:p.allow_download !== undefined ? p.allow_download : s.allow_download, show_transcript:p.show_transcript !== undefined ? p.show_transcript : s.show_transcript});
  if (!sharing) Object.assign(s, {link_token:null, share_url:null});
  else if (rotate) {
    const token = c.shareToken(data, rec.recording_id, c.keyOf(actedBy));
    Object.assign(s, {link_token:token, share_url:c.shareUrl(token), shared_at:ctx.virtual_now});
  }
  const changed = Object.keys(s).filter(k => JSON.stringify(s[k]) !== JSON.stringify(before[k]));
  c.record(ctx, rec, !sharing && before.audience !== 'only_me' ? 'sharing_stopped' : 'sharing_changed', actedBy,
    changed.length ? 'Changed ' + changed.join(', ') + (rotate ? '; new link issued' : '') + '.' : 'No change.');
  return {id:rec.recording_id, recording:areas.area('recordings').ownView(data, rec, nowMs)};
}

// ---- events -------------------------------------------------------------------------------------------
// Cues are kept only on a recording share with a visible transcript, and a summary only on a summary share (validateSeed refuses
// the others); malformed cues are an invalid event, since duplicate_share is this event's only business refusal.
function received(ctx, data, p, actedBy) {
  c.unusedId(data, p.share_id, 'duplicate_share', 'Shared item');
  const cues = p.kind === 'recording' && p.viewers_can_see_transcript && p.cues ? p.cues : [];
  const duration = p.duration_s === undefined ? null : p.duration_s;
  if (cues.length) areas.area('recordings').checkCues(cues, duration, 'invalid_event', 'Shared item ' + p.share_id);
  const known = c.lookupPerson(data, {person_id:p.owner.person_id || null, email:p.owner.email});
  const s = {share_id:p.share_id, kind:p.kind, owner:{display_name:p.owner.display_name, email:p.owner.email, person_id:p.owner.person_id || (known && known.person_id) || null},
    topic:p.topic, meeting_start:p.meeting_start || null, duration_s:duration, viewers_can_see_transcript:p.viewers_can_see_transcript,
    viewers_can_download:p.viewers_can_download, expires_at:p.expires_at || null, note:p.note || null, received_at:ctx.virtual_now, revoked_at:null,
    cues:cues.map(c.cueTuple), summary:p.kind === 'summary' && p.summary ? {quick_recap:p.summary.quick_recap, next_steps:c.copy(p.summary.next_steps),
      topics:c.copy(p.summary.topics || [])} : null, history:[]};
  c.record(ctx, s, 'received', actedBy, 'Shared ' + p.kind + ' from ' + p.owner.display_name + (s.expires_at ? ', until ' + s.expires_at : ', no expiry') + '.');
  data.received_shares.push(s);
}
function revoked(ctx, data, p, actedBy) {
  const s = c.find(data.received_shares, 'share_id', p.share_id);
  if (!s) fail('not_found', 'Shared item ' + p.share_id + ' does not exist in this account.');
  if (s.revoked_at !== null) fail('not_found', 'Shared item ' + p.share_id + ' was already revoked on ' + when(data, s.revoked_at) + '.');
  s.revoked_at = ctx.virtual_now;
  c.record(ctx, s, 'revoked', actedBy);
}
// The checks of DESIGN §7 in order; null grants. The link is the current one when omitted, else a token or URL compared exactly.
function refusal(data, rec, p, nowMs) {
  const s = rec.sharing, v = p.viewer, email = v.email || null;
  if (rec.state !== 'available') return 'not_available';
  if (s.audience === 'only_me' || (s.audience === 'org' && !(v.signed_in && c.isInternal(data, email)))) return 'not_shared';
  const listed = s.audience === 'people' && !!email && s.people.some(x => c.lower(x.email) === c.lower(email));
  if (s.audience === 'people' && !listed) return 'not_in_people';
  if (p.link !== undefined && p.link.trim() !== s.link_token && p.link.trim() !== s.share_url) return 'link_reset';
  if (s.expires_at !== null && c.parse(s.expires_at) <= nowMs) return 'link_expired';
  if (s.passcode !== null && !listed && p.passcode !== s.passcode) return 'wrong_passcode';
  if (p.action === 'download' && !s.allow_download) return 'download_disabled';
  if (p.action === 'transcript' && !s.show_transcript) return 'transcript_hidden';
  return null;
}
// Every attempt is an access_attempts row; a grant raises views (view, transcript) or downloads and is recorded on the recording.
function accessAttempt(ctx, data, p, actedBy, event) {
  const rec = c.find(data.recordings, 'recording_id', p.recording_id);
  if (!rec) fail('not_found', 'Recording ' + p.recording_id + ' does not exist in this account.');
  const reason = refusal(data, rec, p, c.now(ctx));
  data.access_attempts.push({event_id:event.event_id, recording_id:rec.recording_id, at:ctx.virtual_now,
    viewer:{display_name:p.viewer.display_name, email:p.viewer.email || null, signed_in:p.viewer.signed_in}, action:p.action, outcome:reason ? 'refused' : 'granted', reason});
  if (reason) return;
  const download = p.action === 'download';
  rec.sharing[download ? 'downloads' : 'views'] += 1;
  c.record(ctx, rec, download ? 'downloaded' : p.action === 'transcript' ? 'transcript_viewed' : 'viewed', actedBy, 'By ' + p.viewer.display_name + '.');
}

module.exports = {
  ops:{'recordings.share.update':shareUpdate},
  events:{'share.received':received, 'share.revoked':revoked, 'share.access_attempt':accessAttempt},
  availability, openShare, shareRow, receivedRows
};
