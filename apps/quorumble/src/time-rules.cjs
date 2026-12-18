'use strict';
// Time rules (DESIGN §4). There is no App clock and nothing fires on env.advance_time: past meetings, auto-delete, trash, purge and
// expiries are pure functions of the records and the clock. Reads compute them (slotStatus, recordingAt, shareAvailability,
// linkExpired, storage) without writing, every write and event first stores the recording transitions due (settle), and graders
// apply effectiveState(data, virtual_now) to env.snapshot().data.
const c = require('./common.cjs');
const TRASH_DAYS = 30;

// N: her own auto_delete_days while the organization leaves N unlocked and she has set it; otherwise the organization's.
function autoDeleteDays(data) {
  const p = data.org.policy, own = data.settings.auto_delete_days;
  return !p.auto_delete_locked && own !== null ? {days:own, source:'user'} : {days:p.auto_delete_days, source:'org'};
}
// eligible_at = max(recording_start + N x 24 h, the policy floor, her own floor, the recording's floor, processed_at) in ms.
// The policy floor is set when quorumble.org.updated shortens N, hers when she shortens her own N, the recording's by a restore
// or an un-exempt (the restore-grace rule). processed_at (the auto-delete date is set when the recording becomes available) keeps
// a late-processed recording from owing a rule transition dated before its own processing.
function eligibleMs(data, rec) {
  let t = c.parse(rec.recording_start) + autoDeleteDays(data).days * c.DAY;
  for (const floor of [data.org.policy.auto_delete_floor_at, data.settings.auto_delete_floor_at, rec.auto_delete.floor_at, rec.processed_at]) if (floor !== null) t = Math.max(t, c.parse(floor));
  return t;
}
// Auto-delete facts of one recording as of nowMs (pure). eligible_at and trash_due_at apply only while it is available
// (trash_due_at is null while exempt); in trash it has trashed_at, trash_reason and purge_at; deleted it has deleted_at and
// deleted_reason. Processing and failed recordings have none.
function recordingAt(data, rec, nowMs) {
  const out = {state:rec.state, eligible_at:null, trash_due_at:null, trashed_at:null, trash_reason:null, purge_at:null, deleted_at:null, deleted_reason:null};
  if (rec.state === 'deleted') {
    return {...out, trashed_at:rec.trash ? rec.trash.trashed_at : null, trash_reason:rec.trash ? rec.trash.reason : null,
      deleted_at:rec.deleted_at, deleted_reason:rec.deleted_reason};
  }
  let trashed = null, reason = null;
  if (rec.state === 'trash') {trashed = rec.trash.trashed_at; reason = rec.trash.reason;}
  else if (rec.state === 'available') {
    const eligible = eligibleMs(data, rec), due = eligible + c.DAY;
    if (rec.auto_delete.exempt || nowMs < due) return {...out, eligible_at:c.iso(eligible), trash_due_at:rec.auto_delete.exempt ? null : c.iso(due)};
    trashed = c.iso(due); reason = 'auto_delete';
  } else return out;
  const purge = c.parse(trashed) + TRASH_DAYS * c.DAY;
  if (nowMs < purge) return {...out, state:'trash', trashed_at:trashed, trash_reason:reason, purge_at:c.iso(purge)};
  return {...out, state:'deleted', trashed_at:trashed, trash_reason:reason, deleted_at:c.iso(purge), deleted_reason:'trash_retention'};
}
// A deleted recording keeps metadata only: no files, no cues, audience only_me without link, passcode or people.
// Counts, permissions and the trash record stay as metadata.
function stripContent(rec) {
  rec.files = [];
  rec.transcript.cues = [];
  Object.assign(rec.sharing, {audience:'only_me', people:[], passcode:null, expires_at:null, link_token:null, share_url:null});
}
// Stores every transition due at ctx.virtual_now, each at the instant it became due with acted_by {via:'rule'}:
// available -> trash (rule auto_delete), trash -> deleted (rule trash_retention); both may apply in one settle.
function settle(ctx, data) {
  const nowMs = c.now(ctx);
  for (const rec of data.recordings) {
    if (rec.state !== 'available' && rec.state !== 'trash') continue;
    const at = recordingAt(data, rec, nowMs);
    if (at.state === rec.state) continue;
    if (rec.state === 'available') {
      rec.state = 'trash';
      rec.trash = {trashed_at:at.trashed_at, reason:'auto_delete'};
      c.record(ctx, rec, 'moved_to_trash', c.ruleActor('auto_delete'), 'Eligible for auto-delete since ' + c.iso(c.parse(at.trashed_at) - c.DAY) + '.', at.trashed_at);
    }
    if (at.state === 'deleted') {
      rec.state = 'deleted';
      rec.deleted_at = at.deleted_at;
      rec.deleted_reason = 'trash_retention';
      stripContent(rec);
      c.record(ctx, rec, 'deleted', c.ruleActor('trash_retention'), TRASH_DAYS + ' days in trash.', at.deleted_at);
    }
  }
  return data;
}
// Past meetings (derived, never stored): a single meeting or occurrence keeps its stored status (scheduled, moved or cancelled) while
// its end is ahead or when cancelled; once the end has passed it is held (an instance exists) or ended.
function slotStatus(stored, startMs, minutes, instanceId, nowMs) {
  if (stored === 'cancelled') return 'cancelled';
  if (startMs + minutes * c.MINUTE > nowMs) return stored;
  return instanceId ? 'held' : 'ended';
}
// meeting_id|occurrence_id ('' for a single meeting) -> the instance of a held meeting or occurrence.
function heldIndex(data) {
  const out = new Map();
  for (const i of data.instances) out.set(i.meeting_id + '|' + (i.occurrence_id || ''), i.instance_id);
  return out;
}
// Expiries (derived, never stored): a received share is revoked, expired (expires_at <= now) or available; her link is expired likewise.
const shareAvailability = (s, nowMs) => s.revoked_at !== null ? 'revoked' : s.expires_at !== null && c.parse(s.expires_at) <= nowMs ? 'expired' : 'available';
const linkExpired = (sharing, nowMs) => sharing.expires_at !== null && c.parse(sharing.expires_at) <= nowMs;
// settle on a copy at virtual_now, plus what the read views derive without storing, in their field names: each occurrence's and
// each single meeting's status as meetings.list rows give it (held or ended once the end has passed), a single meeting's time_status
// as meetings.get gives it (null for a series), each received share's availability and her sharing's link_expired. The copy is for
// comparison only, not a seed: held and ended are not stored statuses.
function effectiveState(data, virtualNow) {
  const out = settle({virtual_now:virtualNow}, structuredClone(data)), nowMs = c.parse(virtualNow), held = heldIndex(out);
  for (const m of out.meetings) {
    const start = c.parse(m.start), id = held.get(m.meeting_id + '|') || null;
    m.time_status = m.kind === 'single' ? (start + m.duration_min * c.MINUTE > nowMs ? 'upcoming' : id ? 'held' : 'ended') : null;
    if (m.kind === 'single') m.status = slotStatus(m.status, start, m.duration_min, id, nowMs);
    for (const o of m.occurrences) o.status = slotStatus(o.status, c.parse(o.start), o.duration_min, held.get(m.meeting_id + '|' + o.occurrence_id) || null, nowMs);
  }
  for (const s of out.received_shares) s.availability = shareAvailability(s, nowMs);
  for (const r of out.recordings) r.sharing.link_expired = linkExpired(r.sharing, nowMs);
  return out;
}
// Pooled storage: her usage is the size of recordings available as of nowMs (stored states when nowMs is null); trash,
// processing, failed and deleted recordings do not count. nearly_full from 90% of the quota, full from 100%.
function storage(data, nowMs = null) {
  let mine = 0;
  for (const r of data.recordings) {
    if (r.state !== 'available') continue;
    if (nowMs === null || recordingAt(data, r, nowMs).state === 'available') mine += r.size_bytes;
  }
  const quota = data.org.quota_bytes, others = data.org.other_members_storage_bytes, total = others + mine;
  return {quota_bytes:quota, my_usage_bytes:mine, other_members_bytes:others, total_bytes:total,
    used_percent:quota > 0 ? Math.round(total / quota * 1000) / 10 : 100,
    status:total >= quota ? 'full' : total * 10 >= quota * 9 ? 'nearly_full' : 'normal'};
}

module.exports = {TRASH_DAYS, autoDeleteDays, eligibleMs, recordingAt, stripContent, settle, slotStatus, heldIndex, shareAvailability, linkExpired, effectiveState, storage};
