'use strict';
// Record consistency for seeds and for the data after every commit. Core runs
// the seed schema first; these checks cover what a schema cannot express.
const {fail} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const c = require('./common.cjs');
const {noticeId} = require('./notices.cjs');

const DERIVED = {item:['purged'], link:['expired', 'exhausted'], request:['granted']};
const NEXT = {invited:['active', 'left', 'removed'], active:['left', 'removed'], left:[], removed:[]};
const ms = Date.parse;

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  if (!people.has(data.owner_person_id) || !ctx.binding.accounts.some(a => a.app_id === ctx.app_id &&
      a.account_id === data.account_id && a.owner_person_id === data.owner_person_id)) bad('The account and its owner must be in the binding.');
  const org = data.organization, p = org?.policy;
  if (!p || !org.time_zone) bad('A seed needs an organization with a policy and a time zone.');
  if (!time.validZone(org.time_zone)) bad('Unknown IANA time zone ' + org.time_zone + '.');
  if (p.share_link_default_days > p.share_link_max_days || p.generator_default_length < p.generator_min_length ||
      p.generator_default_length > p.generator_max_length) bad('Policy defaults must lie within their ranges.');
  const unique = (list, what) => { if (new Set(list.map(r => r.id)).size !== list.length) bad('Duplicate ' + what + ' ID.'); };

  // Members: the timeline of statuses is the record of joining and leaving.
  unique(data.members, 'member');
  const members = new Map(data.members.map(m => [m.id, m])), window = new Map();
  for (const m of data.members) {
    if (!people.has(m.person_id)) bad('Member ' + m.id + ' refers to a person outside the binding.');
    const h = m.status_history;
    if (h[0].status === 'left' || h[0].status === 'removed' || h.at(-1).status !== m.status) bad('Member ' + m.id + ' has an inconsistent status history.');
    for (let i = 1; i < h.length; i++) {
      if (!NEXT[h[i-1].status].includes(h[i].status) || ms(h[i].at) < ms(h[i-1].at)) bad('Member ' + m.id + ' has an invalid status transition.');
    }
    if (m.status !== 'invited' && m.pending_access.length) bad('Only an invited member has pending access.');
    window.set(m.id, {joined:h.find(x => x.status === 'active')?.at ?? null, departed:['left', 'removed'].includes(m.status) ? h.at(-1).at : null});
  }
  const me = members.get(data.member_id);
  if (!me || me.person_id !== data.owner_person_id || me.status !== 'active') bad('The bound member must be an active member owned by the account owner.');
  const current = data.members.filter(m => ['invited', 'active'].includes(m.status)).map(m => m.person_id);
  if (new Set(current).size !== current.length) bad('A person has at most one active or invited membership.');

  // Vaults and access history.
  unique(data.vaults, 'vault');
  if (new Set(data.vaults.map(v => v.name)).size !== data.vaults.length) bad('Vault names must be distinct.');
  const vaults = new Map(data.vaults.map(v => [v.id, v]));
  for (const v of data.vaults) {
    for (const e of v.access_history) {
      const m = members.get(e.member_id), w = window.get(e.member_id);
      if (!m || !w.joined) bad('Vault ' + v.id + ' has an entry for a member who never joined.');
      if ((e.to !== null && ms(e.to) < ms(e.from)) || ms(e.from) < ms(w.joined)) bad('Vault ' + v.id + ' has an entry outside its member\'s time.');
      if (w.departed && (ms(e.from) > ms(w.departed) || e.to === null || ms(e.to) > ms(w.departed))) bad('Vault ' + v.id + ' has an access entry that starts or lasts after its member left.');
      if ((e.to === null) !== (e.closed_by === null)) bad('Vault ' + v.id + ' has an entry whose end and cause disagree.');
      if (v.access_history.some(o => o !== e && o.member_id === e.member_id && ms(o.from) < (e.to === null ? Infinity : ms(e.to)) &&
        ms(e.from) < (o.to === null ? Infinity : ms(o.to)))) bad('Vault ' + v.id + ' has overlapping entries for one member.');
    }
    const open = v.access_history.filter(e => e.to === null);
    if (v.kind === 'personal' && (new Set(v.access_history.map(e => e.member_id)).size > 1 || v.access_history.some(e => e.level !== 'manage'))) {
      bad('Personal vault ' + v.id + ' belongs to one member with manage.');
    }
    if (v.kind === 'shared' && !open.some(e => e.level === 'manage' && members.get(e.member_id).status === 'active')) {
      bad('Shared vault ' + v.id + ' has no active member with manage.');
    }
  }
  for (const m of data.members) for (const entry of m.pending_access) {
    if (vaults.get(entry.vault_id)?.kind !== 'shared') bad('Pending access must name a shared vault.');
  }
  if (data.vaults.filter(v => v.kind === 'personal' && v.access_history.some(e => e.member_id === me.id && e.to === null)).length !== 1) {
    bad('The bound member needs exactly one personal vault.');
  }

  // Items and revisions.
  unique(data.items, 'item');
  const items = new Map(data.items.map(i => [i.id, i]));
  for (const item of data.items) {
    if (DERIVED.item.includes(item.status)) bad('Item ' + item.id + ' stores the derived status ' + item.status + '.');
    if ((item.status === 'trashed') !== (item.trashed_at !== null)) bad('Item ' + item.id + ' has an inconsistent trash time.');
    const stays = item.vault_history;
    if (stays[0].from !== item.revisions[0].at || stays.at(-1).vault_id !== item.vault_id || stays.at(-1).to !== null ||
        stays.some((s, i) => !vaults.has(s.vault_id) || (i && (stays[i-1].to !== s.from || stays[i-1].vault_id === s.vault_id)))) {
      bad('Item ' + item.id + ' has an inconsistent vault history.');
    }
    const keys = ['title', 'tags', 'favourite', ...rules.TYPES[item.type].fields].sort().join();
    item.revisions.forEach((r, i) => {
      const where = 'Item ' + item.id + ' revision ' + r.number;
      if (r.number !== i + 1 || (i && ms(r.at) < ms(item.revisions[i-1].at)) || !members.has(r.author_member_id)) bad(where + ' is out of sequence.');
      if (Object.keys(r.values).sort().join() !== keys || !r.values.title.trim()) bad(where + ' does not hold the fields of a ' + item.type + '.');
      try { c.checkFields(item.type, Object.fromEntries(Object.entries(r.values).filter(([k, x]) =>
        rules.TYPES[item.type].fields.includes(k) && k !== 'passkey' && x !== null)), 'invalid_seed'); }
      catch (error) { bad(where + ': ' + error.message); }
      if (r.values.passkey !== undefined && r.values.passkey !== null && rules.fieldProblem('passkey', r.values.passkey)) bad(where + ' has invalid passkey metadata.');
      if (JSON.stringify(r.changed) !== JSON.stringify(rules.changedFields(i ? item.revisions[i-1].values : null, r.values))) {
        bad(where + ' does not list exactly the fields it changed.');
      }
      if ((r.origin !== null) !== (r.changed.includes('password') && r.values.password !== null)) bad(where + ' has an origin without a new password, or the reverse.');
      if (r.restored_from !== null && r.restored_from >= r.number) bad(where + ' restores a later revision.');
    });
  }

  // Share links and their views.
  unique(data.links, 'share link');
  const views = new Map();
  for (const link of data.links) {
    const item = items.get(link.item_id);
    if (DERIVED.link.includes(link.status)) bad('Link ' + link.id + ' stores the derived status ' + link.status + '.');
    if (!item || !item.revisions.some(r => r.number === link.revision) || !members.has(link.created_by_member_id)) bad('Link ' + link.id + ' refers to a missing record.');
    if (link.recipient !== 'anyone_with_link' && !rules.validEmail(link.recipient)) bad('Link ' + link.id + ' names an email address outside .example.');
    if (ms(link.expires_at) <= ms(link.created_at) || (link.status === 'revoked') !== (link.revoked_at !== null) ||
        (link.revoked_at === null) !== (link.revoked_reason === null)) bad('Link ' + link.id + ' has inconsistent times or status.');
  }
  unique(data.link_views, 'link view');
  for (const view of data.link_views) {
    const link = data.links.find(l => l.id === view.link_id);
    if (!link || ms(view.at) < ms(link.created_at) || ms(view.at) >= ms(link.expires_at)) bad('Link view ' + view.id + ' is outside its link\'s life.');
    views.set(link.id, (views.get(link.id) || 0) + 1);
    if (views.get(link.id) > link.max_views) bad('Link ' + link.id + ' has more views than its limit.');
  }

  // Breaches, emergency access, reveals and notices.
  unique(data.breaches, 'breach');
  for (const b of data.breaches) {
    if (!rules.siteName(b.domain) || !time.validDate(b.breach_date) || b.breach_date > time.localDate(b.reported_at, org.time_zone)) {
      bad('Breach ' + b.id + ' needs a .example domain and a breach date no later than its report.');
    }
    if (!rules.validPublishedTypes(b.exposed, b.exposed_as_published)) bad('Breach ' + b.id + ' needs the published wording of each exposed data type, in the same order.');
  }
  unique(data.emergency, 'emergency arrangement');
  unique(data.emergency.flatMap(a => a.requests), 'emergency request');
  for (const a of data.emergency) {
    if (!people.has(a.contact_person_id) || a.contact_person_id === data.owner_person_id) bad('Arrangement ' + a.id + ' needs a contact from the binding other than the owner.');
    if (!p.emergency_waiting_hours.includes(a.waiting_hours) || a.vault_ids.some(id => !vaults.has(id))) bad('Arrangement ' + a.id + ' has an invalid period or scope.');
    // An offer can be revoked before the contact accepts it, so a revoked arrangement may lack ready_at.
    if ((a.status === 'offered' && a.ready_at !== null) || (a.status === 'ready' && a.ready_at === null) ||
        (a.status === 'revoked') !== (a.revoked_at !== null)) bad('Arrangement ' + a.id + ' has inconsistent times.');
    for (const r of a.requests) {
      if (DERIVED.request.includes(r.status)) bad('Request ' + r.id + ' stores the derived status granted.');
      if (ms(r.grant_at) !== rules.grantAt(r.requested_at, a.waiting_hours) || (r.status === 'pending') !== (r.answered_at === null)) {
        bad('Request ' + r.id + ' has an inconsistent grant or answer time.');
      }
    }
    if (a.status === 'revoked' && a.requests.some(r => r.status === 'pending' && ms(r.grant_at) > ms(a.revoked_at))) bad('A revoked arrangement keeps no pending request.');
  }
  unique(data.reveals, 'reveal');
  for (const r of data.reveals) {
    if (!items.get(r.item_id)?.revisions.some(x => x.number === r.revision) || !members.has(r.member_id)) bad('Reveal ' + r.id + ' refers to a missing record.');
  }
  unique(data.activity, 'activity');
  unique(data.notices, 'notice');
  for (const n of data.notices) if (n.id !== noticeId(n)) bad('Notice ' + n.id + ' does not match its content.');

  // IDs that tools create come from these counters, so a counter may not lag behind.
  const used = [data.members, data.vaults, data.items, data.links, data.link_views, data.emergency, data.emergency.flatMap(a => a.requests),
    data.reveals, data.activity].flat().map(r => r.id);
  for (const id of used) {
    const [kind, n] = id.split('-');
    if (Number(n) > data.counters[kind]) bad('Counter ' + kind + ' is behind ID ' + id + '.');
  }
}

module.exports = {validateSeed, records:data => data.items, objects:data => data.items.map(i => i.id), references:() => []};
