'use strict';
// The six Infra events: actions of outside actors whose timing the Task decides.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive} = require('./derive.cjs');
const c = require('./common.cjs');
const notices = require('./notices.cjs');

const HANDLERS = {
  'keyhollow.breach.reported'(ctx, data, d, p, at, cause) {
    if (!/^[a-z0-9.-]+$/.test(p.domain) || !rules.siteName(p.domain)) fail('invalid_value', 'The domain must be a site on .example.');
    if (data.breaches.some(b => b.id === p.breach_id)) fail('already_exists', 'Breach ' + p.breach_id + ' was already reported.');
    if (!rules.validDataTypes(p.exposed)) {
      fail('invalid_value', 'A breach exposes 1 to 40 distinct data types, each in lowercase with underscores.');
    }
    if (!rules.validPublishedTypes(p.exposed, p.exposed_as_published)) {
      fail('invalid_value', 'Each exposed data type needs the wording its source published, in the same order.');
    }
    if (!time.validDate(p.breach_date) || p.breach_date > time.localDate(at, d.zone)) {
      fail('invalid_value', 'The breach date is a calendar date no later than the report\'s local date.');
    }
    const breach = {id:p.breach_id, domain:p.domain, breach_date:p.breach_date, exposed:[...p.exposed],
      exposed_as_published:[...p.exposed_as_published], source_label:p.source_label, reported_at:at, cause};
    data.breaches.push(breach);
    c.activity(data, {at, kind:'breach.reported', object_type:'breach', object_id:breach.id, cause});
    const visible = data.items.filter(i => i.type === 'login' && d.items.get(i.id).visible && d.items.get(i.id).status === 'active' &&
      rules.breachMatches(breach, {urls:d.items.get(i.id).current.values.urls}));
    if (visible.length) notices.record(data, {type:'breach_alert', at, object_type:'breach', object_id:breach.id, ...notices.breachAlert(breach, visible.length)});
  },
  'keyhollow.invite.accepted'(ctx, data, d, p, at, cause) {
    if (p.kind === 'member') {
      const member = c.find(data.members, p.member_id, 'Member');
      if (member.status !== 'invited') fail('invalid_transition', 'Member ' + member.id + ' is not invited.');
      member.status = 'active';
      member.status_history.push({status:'active', at, cause, by_member_id:null});
      for (const entry of member.pending_access) c.setAccess(c.find(data.vaults, entry.vault_id, 'Vault'), member.id, entry.level, at, cause);
      member.pending_access = [];
      c.activity(data, {at, kind:'member.joined', actor:member.id, object_type:'member', object_id:member.id, cause});
      notices.record(data, {type:'invite_accepted', at, object_type:'member', object_id:member.id, ...notices.memberJoined(ctx, data, member)});
      return;
    }
    const arrangement = c.find(data.emergency, p.emergency_id, 'Emergency arrangement');
    if (arrangement.status !== 'offered') fail('invalid_transition', 'Arrangement ' + arrangement.id + ' is not offered.');
    Object.assign(arrangement, {status:'ready', ready_at:at});
    c.activity(data, {at, kind:'emergency.accepted', object_type:'emergency_arrangement', object_id:arrangement.id, cause});
    notices.record(data, {type:'invite_accepted', at, object_type:'emergency_arrangement', object_id:arrangement.id,
      ...notices.contactAccepted(ctx, arrangement)});
  },
  'keyhollow.member.departed'(ctx, data, d, p, at, cause) {
    const member = c.find(data.members, p.member_id, 'Member');
    if (member.id === data.member_id) fail('invalid_value', 'The bound member cannot leave through an event.');
    if (!['active', 'invited'].includes(member.status)) fail('invalid_transition', 'Member ' + member.id + ' has already left or been removed.');
    const by = p.by_member_id === undefined ? null : d.members.get(p.by_member_id);
    if (p.reason === 'left' ? by !== null : !(by && by.status === 'active' && by.role === 'organizer' && by.id !== member.id)) {
      fail('invalid_value', 'A removal names an active organizer in by_member_id; a member who left names nobody.');
    }
    const status = p.reason === 'left' ? 'left' : 'removed';
    c.depart(data, d, member, status, at, cause, by ? by.id : null);
    notices.record(data, {type:'member_departed', at, object_type:'member', object_id:member.id, ...notices.memberDeparted(ctx, data, member, status)});
  },
  'keyhollow.item.changed_by_member'(ctx, data, d, p, at, cause) {
    const item = c.find(data.items, p.item_id, 'Item'), member = c.find(data.members, p.member_id, 'Member');
    const level = d.levelOf(item.vault_id, member.id);
    if (member.status !== 'active' || !level || !rules.atLeast(level, 'edit')) fail('vault_access_denied', 'The member needs edit on the item\'s vault.');
    if (d.items.get(item.id).status !== 'active') fail('item_trashed', 'Item ' + item.id + ' is in the trash.');
    if (!Object.keys(p.changes).length) fail('invalid_value', 'A change names at least one field.');
    const {title, ...fields} = p.changes;
    if (title !== undefined && !title.trim()) fail('invalid_value', 'An item needs a title.');
    c.checkFields(item.type, fields, 'invalid_value');
    const values = {...copy(d.items.get(item.id).current.values), ...copy(p.changes)};
    if (!rules.changedFields(d.items.get(item.id).current.values, values).length) fail('invalid_value', 'The change repeats the current values.');
    const revision = c.addRevision(item, {at, author:member.id, values, origin:'entered', cause});
    c.activity(data, {at, kind:'item.changed_by_member', actor:member.id, object_type:'item', object_id:item.id, vault_id:item.vault_id,
      fields:revision.changed, cause});
  },
  'keyhollow.share_link.viewed'(ctx, data, d, p, at, cause) {
    const link = c.find(data.links, p.link_id, 'Share link'), derived = d.links.get(link.id);
    if (derived.status !== 'active') fail('link_closed', 'The link reads ' + derived.status + '.');
    data.link_views.push({id:c.nextId(data, 'lv'), link_id:link.id, at, viewer_label:p.viewer_label, cause});
    const item = data.items.find(i => i.id === link.item_id);
    c.activity(data, {at, kind:'share_link.viewed', object_type:'share_link', object_id:link.id, vault_id:item.vault_id, cause});
    if (link.created_by_member_id === data.member_id) {
      notices.record(data, {type:'share_link_viewed', at, object_type:'share_link', object_id:link.id,
        ...notices.linkViewed(d.items.get(item.id).current.values.title, derived.views + 1, link.max_views)});
    }
  },
  'keyhollow.emergency.requested'(ctx, data, d, p, at, cause) {
    const arrangement = c.find(data.emergency, p.emergency_id, 'Emergency arrangement');
    if (arrangement.status !== 'ready' || arrangement.requests.some(r => d.requests.get(r.id).status === 'pending')) {
      fail('invalid_transition', 'The arrangement must be ready, with no pending request.');
    }
    const grant = rules.grantAt(at, arrangement.waiting_hours), id = c.nextId(data, 'emr');
    arrangement.requests.push({id, requested_at:at, grant_at:time.iso(grant, d.zone), message:p.message ?? null, status:'pending',
      answered_at:null, cause, answered_cause:null});
    c.activity(data, {at, kind:'emergency.requested', object_type:'emergency_request', object_id:id, cause});
    notices.record(data, {type:'emergency_requested', at, object_type:'emergency_request', object_id:id,
      ...notices.emergencyRequested(ctx, arrangement, grant, d.zone)});
  }
};

function applyEvent(ctx, data, event) {
  if (!HANDLERS[event.operation]) fail('invalid_event', 'Unsupported operation.');
  HANDLERS[event.operation](ctx, data, derive(data, event.at), event.payload, event.at, 'event:' + event.event_id);
  log(ctx, 'keyhollow.event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent};
