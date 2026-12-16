'use strict';
// Activity rows: one per committed Agent write or applied event, none for a replay, a rejected call or time passing.
// Each row records the sequence number, virtual time, actor, action, object, person, outcome (watch.record only) and
// the replaced value. For Agent writes, version is the App version Core assigns on commit (for joining with Core's
// audit). replaced holds what the write overwrote or removed as it stood at the clock; a later seeded record that an
// earlier-clock write supersedes is never recorded here, so the stored data cannot tell whether one existed.
const {copy} = require('./domain-utils.cjs');

const value = replaced => replaced === undefined || replaced === null ? null : copy(replaced);

function agentActivity(ctx, data, args, row) {
  data.activity.push({seq: data.activity.length + 1, at: ctx.virtual_now, actor: 'agent', action: row.action, object_type: row.object_type,
    object_id: row.object_id, person_id: data.owner_person_id, request_id: args.request_id, event_id: null,
    version: {epoch: args.expected_version.epoch, revision: args.expected_version.revision + 1}, outcome: null, replaced: value(row.replaced)});
}

function eventActivity(data, event, row) {
  data.activity.push({seq: data.activity.length + 1, at: event.at, actor: 'event', action: event.operation, object_type: row.object_type,
    object_id: row.object_id, person_id: row.person_id ?? null, request_id: null, event_id: event.event_id, version: null,
    outcome: row.outcome ?? null, replaced: value(row.replaced)});
}

module.exports = {agentActivity, eventActivity};
