'use strict';
// Area D (W3b): recordings.auto_delete.set, trash, restore and purge, account.settings.update and quorumble.org.updated.
// Every write runs after settle (src/operations.cjs, src/events.cjs), so a recording's stored state is its state as of now.
const c = require('./common.cjs');
const z = require('./zones.cjs');
const rules = require('./time-rules.cjs');
const areas = require('./areas.cjs');

// ---- recording lifecycle (DESIGN §4, §6 W3 Lifecycle) ----------------------------------
const when = (data, value) => z.longDate(c.parse(value), data.user.time_zone);
const label = rec => '"' + rec.topic + '" (' + rec.recording_id + ')';
const purgeAt = rec => c.iso(c.parse(rec.trash.trashed_at) + rules.TRASH_DAYS * c.DAY);
const inTrash = (data, rec) => label(rec) + ' is in trash since ' + when(data, rec.trash.trashed_at) + (rec.trash.reason === 'user' ? '' : ' (auto-delete)') +
  ' and is purged on ' + when(data, purgeAt(rec)) + ' unless restored.';
function gone(data, rec) {
  if (rec.state === 'processing') return label(rec) + ' is still processing.';
  if (rec.state === 'failed') return label(rec) + ' failed (' + (rec.failure_reason === 'storage_full' ? 'storage was full' : 'processing error') + ') and has no files.';
  return label(rec) + ' was deleted on ' + when(data, rec.deleted_at) + (rec.deleted_reason === 'purged' ? ' (purged from trash)'
    : ' (30 days after it went to trash' + (rec.trash ? ' on ' + when(data, rec.trash.trashed_at) : '') + ')') + ' and keeps metadata only.';
}

// One of her recordings: a received share is not_owner, anything else unknown is not_found.
function ownRecording(data, id, action) {
  const rec = c.find(data.recordings, 'recording_id', id);
  if (rec) return rec;
  const share = c.find(data.received_shares, 'share_id', id);
  if (share) c.fail('not_owner', 'Cannot ' + action + ': "' + share.topic + '" (' + id + ') was shared with her by ' + share.owner.display_name + '; only the owner can change it.');
  return c.recording(data, id);
}
function availableOnly(data, rec, action) {
  if (rec.state === 'trash') c.fail('in_trash', 'Cannot ' + action + ': ' + inTrash(data, rec));
  if (rec.state !== 'available') c.fail('recording_not_available', 'Cannot ' + action + ': ' + gone(data, rec) + ' Only an available recording can be changed.');
}

// The stored record view (OWN_RECORDING_VIEW): exactly what Area C's recordings.get shows for it.
const recordingOut = (ctx, data, rec) => ({id:rec.recording_id, recording:areas.area('recordings').ops['recordings.get'](ctx, data, {id:rec.recording_id}).recording});

// Her trash (reason user): outside the quota, purged 30 days later unless restored.
function trash(ctx, data, args, actedBy) {
  const rec = ownRecording(data, args.id, 'move it to trash');
  availableOnly(data, rec, 'move it to trash');
  rec.state = 'trash';
  rec.trash = {trashed_at:ctx.virtual_now, reason:'user'};
  c.record(ctx, rec, 'moved_to_trash', actedBy, 'Moved to trash; purge due ' + purgeAt(rec) + '.');
  return recordingOut(ctx, data, rec);
}
// Back to available. Restore grace: it becomes eligible for auto-delete no earlier than now (auto_delete.floor_at), so a recording
// older than N days returns to trash 24 h later unless exempt and a younger one keeps its usual date. A deleted recording (purged,
// or 30 days in trash) is recovery_expired.
function restore(ctx, data, args, actedBy) {
  const rec = ownRecording(data, args.id, 'restore it');
  if (rec.state === 'deleted') c.fail('recovery_expired', 'Cannot restore: ' + gone(data, rec) + ' Recovery has expired.');
  if (rec.state !== 'trash') c.fail('not_in_trash', 'Cannot restore: ' + label(rec) + ' is not in trash; it is ' + rec.state + '.');
  const from = rec.trash;
  rec.state = 'available';
  rec.trash = null;
  rec.auto_delete.floor_at = ctx.virtual_now;
  const at = rules.recordingAt(data, rec, c.now(ctx));
  c.record(ctx, rec, 'restored', actedBy, 'Restored from trash (' + from.reason + ', since ' + from.trashed_at + '); ' +
    (rec.auto_delete.exempt ? 'exempt from auto-delete.' : 'eligible for auto-delete from ' + at.eligible_at + ', trash due ' + at.trash_due_at + '.'));
  return recordingOut(ctx, data, rec);
}
// Final: a deleted recording keeps metadata only (no files, no cues, sharing stopped), its trash record and its counts.
function purge(ctx, data, args, actedBy) {
  const rec = ownRecording(data, args.id, 'purge it');
  if (rec.state !== 'trash') c.fail('not_in_trash', 'Cannot purge: ' + (rec.state === 'deleted' ? gone(data, rec) : label(rec) + ' is ' + rec.state + ', not in trash; move it to trash first.'));
  rec.state = 'deleted';
  rec.deleted_at = ctx.virtual_now;
  rec.deleted_reason = 'purged';
  rules.stripContent(rec);
  c.record(ctx, rec, 'purged', actedBy, 'Purged from trash; metadata kept.');
  return recordingOut(ctx, data, rec);
}
// Exempt (setting_locked while the organization allows no exemptions) or end the exemption. Ending one starts the restore grace
// (floor = now), so the recording is not trashed before 24 h from now; a repeated value changes nothing.
function autoDeleteSet(ctx, data, args, actedBy) {
  const rec = ownRecording(data, args.id, 'change its auto-delete exemption');
  availableOnly(data, rec, 'change its auto-delete exemption');
  const policy = data.org.policy, was = rec.auto_delete.exempt;
  if (args.exempt && !policy.exemptions_allowed) {
    c.fail('setting_locked', data.org.name + ' does not allow exempting recordings from auto-delete; ' + label(rec) + ' follows the ' + rules.autoDeleteDays(data).days + '-day rule.');
  }
  rec.auto_delete.exempt = args.exempt;
  if (was && !args.exempt) rec.auto_delete.floor_at = ctx.virtual_now;
  const at = rules.recordingAt(data, rec, c.now(ctx));
  c.record(ctx, rec, args.exempt ? 'auto_delete_exempted' : 'auto_delete_exemption_ended', actedBy,
    was === args.exempt ? 'No change.' : args.exempt ? 'Exempt from auto-delete.' : 'Eligible for auto-delete from ' + at.eligible_at + ', trash due ' + at.trash_due_at + '.');
  return recordingOut(ctx, data, rec);
}

// ---- account settings (DESIGN §6 Account settings, W1 Locks) ---------------------------------
const MEETING_ONLY = ['topic', 'agenda', 'start', 'start_local', 'time_zone', 'duration_min', 'passcode', 'alternative_hosts', 'invitees'];
const SECURITY = ['passcode_new_meetings', 'waiting_room', 'who_can_join'];
// Her defaults for the next new meeting and her own auto-delete days. Refused: meeting-only keys (meeting_level_setting); a key the
// organization locks to another value, her own days while the organization locks them, or defaults leaving every security option
// off while one is required (setting_locked); days outside 1-3,650 (invalid_arguments). Shortening the days in effect sets her floor.
function settingsUpdate(ctx, data, args, actedBy) {
  const patch = args.patch, keys = Object.keys(patch), s = data.settings, org = data.org, policy = org.policy;
  const allowed = [...areas.area('account').SETTING_KEYS, 'auto_delete_days'];
  const level = keys.filter(k => MEETING_ONLY.includes(k)), unknown = keys.filter(k => !allowed.includes(k) && !MEETING_ONLY.includes(k));
  if (level.length) c.fail('meeting_level_setting', level.join(', ') + (level.length > 1 ? ' are' : ' is') + ' set per meeting with meetings.create or meetings.update, not in her account defaults.');
  if (!keys.length || unknown.length) c.fail('invalid_arguments', 'The patch must name at least one of ' + allowed.join(', ') + (unknown.length ? '; unknown: ' + unknown.join(', ') : '') + '.');
  for (const k of keys) if (Object.hasOwn(org.locks, k) && patch[k] !== org.locks[k]) c.fail('setting_locked', org.name + ' locks ' + k + ' to ' + org.locks[k] + '; it cannot be set to ' + patch[k] + '.');
  if (keys.includes('auto_delete_days') && patch.auto_delete_days !== s.auto_delete_days) {
    const n = patch.auto_delete_days;
    if (policy.auto_delete_locked) c.fail('setting_locked', org.name + ' locks auto-delete at ' + policy.auto_delete_days + ' days, so her own auto-delete days cannot be set (requested ' + n + ').');
    if (n !== null && (n < 1 || n > 3650)) c.fail('invalid_arguments', 'auto_delete_days must be 1 to 3,650, or null for the organization\'s ' + policy.auto_delete_days + ' days; got ' + n + '.');
  }
  const next = {...s, ...patch}, value = k => Object.hasOwn(org.locks, k) ? org.locks[k] : next[k];
  if (policy.security_option_required && SECURITY.some(k => keys.includes(k) && patch[k] !== s[k]) && !value('passcode_new_meetings') && !value('waiting_room') && value('who_can_join') === 'anyone') {
    c.fail('setting_locked', org.name + ' requires a security option: with no passcode for new meetings, no waiting room and anyone able to join, new meetings would have none.');
  }
  const before = rules.autoDeleteDays(data).days, changes = [];
  for (const k of keys) if (patch[k] !== s[k]) {changes.push(k + ' ' + s[k] + ' -> ' + patch[k]); s[k] = patch[k];}
  const after = rules.autoDeleteDays(data).days;
  if (after < before) s.auto_delete_floor_at = ctx.virtual_now;
  c.record(ctx, data, 'settings_updated', actedBy, changes.length ? ('Changed ' + changes.join(', ') + (after < before ? '; auto-delete days ' + before + ' -> ' + after + ' from now' : '') + '.').slice(0, 1000) : 'No change.');
  return {id:data.account_id, account:areas.area('account').accountView(ctx, data)};
}

// ---- organization (DESIGN §7 org.updated) -------------------------------------------
const POLICY_KEYS = ['auto_delete_days', 'auto_delete_locked', 'exemptions_allowed', 'security_option_required', 'share_passcode_required'];
const ORG_KEYS = ['quota_bytes', 'other_members_storage_bytes'];
// Changes policy, quota, others' usage or the locked settings (locks replaces the whole map). When the auto-delete days in
// effect get shorter, policy.auto_delete_floor_at = at, so older recordings become eligible at `at`, not earlier.
// Only schema validation can reject it.
function orgUpdated(ctx, data, p, actedBy) {
  const before = rules.autoDeleteDays(data).days, policy = data.org.policy, changed = [];
  for (const k of POLICY_KEYS) if (p[k] !== undefined && policy[k] !== p[k]) {policy[k] = p[k]; changed.push(k);}
  for (const k of ORG_KEYS) if (p[k] !== undefined && data.org[k] !== p[k]) {data.org[k] = p[k]; changed.push(k);}
  if (p.locks !== undefined && JSON.stringify(data.org.locks) !== JSON.stringify(p.locks)) {data.org.locks = c.copy(p.locks); changed.push('locks');}
  const after = rules.autoDeleteDays(data).days;
  if (after < before) {policy.auto_delete_floor_at = ctx.virtual_now; changed.push('auto_delete_floor_at');}
  c.record(ctx, data, 'org_updated', actedBy, changed.length ? 'Changed ' + changed.join(', ') + (after !== before ? '; auto-delete days ' + before + ' -> ' + after : '') + '.' : 'No change.');
}

// Floors record when an organization change, her shorter days, a restore or an un-exempt happened: never after the clock.
function validate(ctx, data) {
  const nowMs = c.now(ctx), late = (what, at) => {if (at !== null && c.parse(at) > nowMs) c.fail('invalid_seed', what + ' auto-delete floor (' + at + ') is after the clock.');};
  late('The organization\'s', data.org.policy.auto_delete_floor_at);
  late('Her own', data.settings.auto_delete_floor_at);
  for (const r of data.recordings) late('Recording ' + r.recording_id + '\'s', r.auto_delete.floor_at);
}

module.exports = {
  ops:{'account.settings.update':settingsUpdate, 'recordings.auto_delete.set':autoDeleteSet, 'recordings.trash':trash, 'recordings.restore':restore, 'recordings.purge':purge},
  events:{'org.updated':orgUpdated},
  validate
};
