'use strict';
// Infra-applied incoming events. Core deduplicates event IDs, sets the clock to event.at and rolls back failures.
// An event that names an unknown area, trail, segment, trailhead, zone or permit type fails as a whole.
const {fail, copy, instant} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {COMMITTED} = require('./model.cjs');

function known(idx, map, ids, areaId, label) {
  for (const id of ids) if (idx[map].get(id)?.area_id !== areaId) fail('invalid_event', 'Unknown ' + label + ' ' + id + ' in area ' + areaId + '.');
}

function eventActivity(data, event, row) {
  data.activity.push({seq: data.activity.length + 1, at: event.at, actor: 'event', action: event.operation, object_type: row.object_type,
    object_id: row.object_id, person_id: null, request_id: null, event_id: event.event_id, version: null, fee_effect: null,
    replaced: row.replaced === undefined || row.replaced === null ? null : copy(row.replaced)});
}

// alert.publish adds an alert (version 1) or the next version of one. The version is dated by issued_at, which may
// not be later than the event; it becomes the alert's current version once the clock reaches it.
function alertPublish(ctx, data, event) {
  const p = event.payload, idx = c.index(data);
  if (!idx.areas.has(p.area_id)) fail('invalid_event', 'Unknown area ' + p.area_id + '.');
  known(idx, 'segments', p.covers.segments, p.area_id, 'segment');
  known(idx, 'trailheads', p.covers.trailheads, p.area_id, 'trailhead');
  known(idx, 'zones', p.covers.zones, p.area_id, 'zone');
  if (p.detour) known(idx, 'segments', p.detour.via_segments, p.area_id, 'detour segment');
  if (instant(p.issued_at) > instant(event.at)) fail('invalid_event', 'Alert version is issued after the event time.');
  if (p.effective_until !== null && instant(p.effective_until) <= instant(p.effective_from)) fail('invalid_event', 'Alert ends before it takes effect.');
  const version = {version: p.version, type: p.type, issued_at: p.issued_at, effective_from: p.effective_from, effective_until: p.effective_until,
    covers: copy(p.covers), detour: p.detour ? copy(p.detour) : null, summary: p.summary, cancels_permits: p.cancels_permits};
  const existing = idx.alerts.get(p.alert_id);
  let replaced = null;
  if (!existing) {
    if (p.version !== 1) fail('invalid_event', 'Alert ' + p.alert_id + ' does not exist; a new alert starts at version 1.');
    data.alerts.push({alert_id: p.alert_id, area_id: p.area_id, versions: [version], lift: null});
  } else {
    const last = existing.versions[existing.versions.length - 1];
    if (existing.area_id !== p.area_id) fail('invalid_event', 'Alert ' + p.alert_id + ' belongs to area ' + existing.area_id + '.');
    if (existing.lift) fail('invalid_event', 'Alert ' + p.alert_id + ' has been lifted; publish a new alert instead.');
    if (p.version !== last.version + 1) fail('invalid_event', 'Alert ' + p.alert_id + ' is at version ' + last.version + '; the next version is ' + (last.version + 1) + '.');
    if (instant(p.issued_at) <= instant(last.issued_at)) fail('invalid_event', 'Alert version ' + p.version + ' must be issued after version ' + last.version + '.');
    replaced = last;
    existing.versions.push(version);
  }
  // Marking covered permits affected (or cancelling them when cancels_permits is set) and writing notices come in
  // the next build phase. Until then an alert that could cover a committed permit is refused rather than ignored.
  if (c.closes(version) && data.permits.some(permit => COMMITTED.has(permit.status) && couldCover(idx, version, permit))) {
    fail('not_implemented', 'Alerts covering a confirmed permit are not available in this Ridgelog build yet.');
  }
  eventActivity(data, event, {object_type: 'alert', object_id: p.alert_id, replaced});
  log(ctx, 'ridgelog.alert_published', {alert_id: p.alert_id, version_count: p.version});
  return data;
}
function couldCover(idx, version, permit) {
  const type = idx.permitTypes.get(permit.permit_type_id);
  const segments = type.trail_ids.flatMap(id => idx.trails.get(id).segment_ids);
  const zones = permit.zone_id === null ? [] : [permit.zone_id];
  const trailheads = [...type.trailhead_ids, ...zones.flatMap(id => idx.zones.get(id).trailhead_ids)];
  return c.covers(version, {segments, trailheads, zones});
}

const HANDLERS = {'alert.publish': alertPublish};
const PENDING = new Set(['alert.lift', 'report.publish', 'lottery.draw', 'inventory.update']);

function applyEvent(ctx, data, event) {
  if (HANDLERS[event.operation]) return HANDLERS[event.operation](ctx, data, event);
  if (PENDING.has(event.operation)) fail('not_implemented', event.operation + ' is not available in this Ridgelog build yet.');
  fail('invalid_event', 'Unsupported operation.');
}

module.exports = {applyEvent};
