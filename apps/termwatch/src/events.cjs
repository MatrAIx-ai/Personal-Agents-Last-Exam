'use strict';
const {fail, key, termsOf, people, nextId, seeded, validValue, text} = require('./model.cjs');

function applyEvent(ctx, d, event) {
  if (ctx.role !== 'infra') fail('permission_denied','Peer events require Infra.');
  const at = ctx.virtual_now;
  const p = event.payload;
  if (event.at !== at || p.actor === d.owner_person_id || !text(people(ctx).get(p.actor),100)) {
    fail('invalid_event','Expected a bound peer at the supplied event time.');
  }
  if (event.operation === 'termwatch.peer_edit') {
    const latest = termsOf(d).get(p.item)?.get(key(p));
    if (!latest || latest.value !== p.before || !validValue(p.after) || p.before === p.after) {
      fail('invalid_event','The item or term is unknown, the prior differs, or the edit makes no change.');
    }
    const change = {id:nextId(d,'edit-',d.revisions), at, kind:'edit', ...p};
    if (latest.latest) change.prior_writer = latest.latest;
    d.revisions.push(change);
  } else if (event.operation === 'termwatch.peer_patrol') {
    const r = d.revisions.find(x => x.id === p.revision);
    if (!r || !seeded(r) || d.patrols.some(x => x.revision === r.id)) {
      fail('invalid_event','Peer patrol requires an unmarked seeded revision.');
    }
    d.patrols.push({id:nextId(d,'patrol-',d.patrols), at, revision:r.id, actor:p.actor});
  } else fail('invalid_event','Unsupported peer event.');
  return d;
}

module.exports = {applyEvent};
