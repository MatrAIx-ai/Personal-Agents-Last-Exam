'use strict';
// Notices the App sent to the member, as stored App records [§3 Events and notifications]. The host-run publisher reads
// them here by the event_id or request_id that created them.
const c = require('../common.cjs');

// lungelot.notices.list: newest first, every stored field.
function list(ctx, data, args) {
  const rows = data.notices.map((n, i) => ({n, i}))
    .filter(({n}) => (!args.event_id || n.event_id === args.event_id) && (!args.request_id || n.request_id === args.request_id) && (!args.kind || n.kind === args.kind))
    .sort((a, b) => c.zone.parse(b.n.sent_at) - c.zone.parse(a.n.sent_at) || b.i - a.i);
  return {notices:rows.slice(0, args.limit || 50).map(({n}) => n)};
}

module.exports = {tools:{'notices.list':list}, events:{}};
