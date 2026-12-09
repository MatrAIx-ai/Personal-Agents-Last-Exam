'use strict';
// Derives every time-dependent status and report flag from stored records and
// the current virtual time. Every tool and event handler starts here, so a
// read never writes a status back and graders can call the same function.
const rules = require('./rules.cjs');
const time = require('./time.cjs');

function derive(data, now) {
  const org = data.organization, zone = org.time_zone, policy = org.policy, me = data.member_id;
  const vaults = new Map(data.vaults.map(v => [v.id, v]));
  const members = new Map(data.members.map(m => [m.id, m]));
  const levelOf = (vaultId, memberId) =>
    vaults.get(vaultId)?.access_history.find(e => e.member_id === memberId && e.to === null)?.level || null;
  const myLevel = id => levelOf(id, me);
  const departedAt = new Map(data.members.filter(m => ['left','removed'].includes(m.status))
    .map(m => [m.id, m.status_history.at(-1).at]));

  const items = new Map();
  for (const item of data.items) {
    const current = item.revisions.at(-1);
    const setBy = item.revisions.findLast(r => r.changed.includes('password'));
    items.set(item.id, {status:rules.itemStatus(item, now, zone, policy), current, visible:myLevel(item.vault_id) !== null,
      purge_at:item.status === 'trashed' ? time.iso(rules.purgeAt(item, zone, policy), zone) : null,
      password_set_at:item.type === 'login' && current.values.password !== null && setBy ? setBy.at : null,
      flags:{weak:[], reused_with:[], exposed_by:[], known_to:[]}});
  }
  const login = item => ({id:item.id, urls:items.get(item.id).current.values.urls,
    password:items.get(item.id).current.values.password, password_set_at:items.get(item.id).password_set_at});
  // Only active logins the member can see are compared or reported.
  const logins = data.items.filter(i => i.type === 'login' && items.get(i.id).visible && items.get(i.id).status === 'active');
  for (const item of logins) {
    const view = login(item), flags = items.get(item.id).flags;
    if (view.password !== null) flags.weak = rules.weakReasons(view.password, policy);
    for (const member of data.members) {
      if (departedAt.has(member.id) && rules.formerMemberKnows(member, departedAt.get(member.id), item, view.password_set_at, vaults)) {
        flags.known_to.push({member_id:member.id, departed_at:departedAt.get(member.id)});
      }
    }
  }
  for (const [id, group] of rules.reuseCounts(logins.map(login))) items.get(id).flags.reused_with = group.filter(x => x !== id);
  const breaches = new Map();
  for (const breach of data.breaches) {
    const matching = logins.filter(i => rules.breachMatches(breach, login(i)));
    const exposed = matching.filter(i => rules.breachExposes(breach, login(i), zone)).map(i => i.id);
    for (const id of exposed) items.get(id).flags.exposed_by.push(breach.id);
    breaches.set(breach.id, {login_ids:matching.map(i => i.id), exposed_login_ids:exposed, resolved:!exposed.length});
  }

  const views = new Map();
  for (const view of data.link_views) views.set(view.link_id, (views.get(view.link_id) || 0) + 1);
  const links = new Map(data.links.map(l => [l.id, {views:views.get(l.id) || 0, status:rules.linkStatus(l, views.get(l.id) || 0, now)}]));

  const requests = new Map();
  for (const arrangement of data.emergency) for (const request of arrangement.requests) {
    const status = rules.requestStatus(request, now);
    const opened = status === 'approved' ? request.answered_at : status === 'granted' ? request.grant_at : null;
    requests.set(request.id, {status, arrangement, access_opened_at:opened,
      access_closed_at:opened && arrangement.status === 'revoked' ? arrangement.revoked_at : null});
  }
  return {now, zone, policy, me, vaults, members, levelOf, myLevel, departedAt, items, breaches, links, requests};
}
module.exports = {derive};
