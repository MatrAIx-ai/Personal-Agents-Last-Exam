'use strict';
// The 27 Agent tools. Every handler starts from derive(), so the statuses it
// checks are the ones a read would show at the same virtual time.
const crypto = require('node:crypto');
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive} = require('./derive.cjs');
const c = require('./common.cjs');
const v = require('./views.cjs');
const notices = require('./notices.cjs');
const {policyRules} = require('./policy.cjs');

const me = d => d.members.get(d.me);
const personalVault = (data, d) => data.vaults.find(x => x.kind === 'personal' && d.myLevel(x.id) === 'manage');
const openEntries = vault => vault.access_history.filter(e => e.to === null).map(e => ({member_id:e.member_id, level:e.level}));
function needOrganizer(d) {
  if (me(d).role !== 'organizer') fail('role_not_allowed', 'Only an organizer can do this.');
}
function needActive(d, item) {
  if (d.items.get(item.id).status !== 'active') fail('item_trashed', 'Item ' + item.id + ' is in the trash.');
}
function generated(data, itemId, revision, options) {
  const p = data.organization.policy, length = options.length ?? p.generator_default_length, classes = options.classes ?? rules.CLASS_NAMES;
  if (!Number.isInteger(length) || length < p.generator_min_length || length > p.generator_max_length) {
    fail('invalid_value', `A generated password has ${p.generator_min_length} to ${p.generator_max_length} characters.`);
  }
  if (!classes.length || new Set(classes).size !== classes.length || classes.some(x => !rules.CLASS_NAMES.includes(x)) ||
      classes.every(x => x === 'symbols')) fail('invalid_value', 'Classes are distinct names from lower, upper, digits and symbols, with letters or digits.');
  return rules.generatePassword(data.organization.generator_seed, itemId, revision, {length, classes}).password;
}

const READS = {
  'keyhollow.account.get'(ctx, data, d) {
    const member = me(d), org = data.organization;
    return {account:{account_id:data.account_id, member_id:member.id, person_id:member.person_id,
      name:ctx.binding.people.find(p => p.person_id === member.person_id)?.name ?? null, role:member.role,
      personal_vault_id:personalVault(data, d).id}, organization:{id:org.id, name:org.name, time_zone:org.time_zone}, now:ctx.virtual_now};
  },
  'keyhollow.policy.get'(ctx, data, d) {
    return {time_zone:d.zone, policy:copy(d.policy), common_passwords:{count:rules.COMMON_PASSWORDS.size, words:[...rules.COMMON_WORDS],
      patterns:[...rules.COMMON_PATTERNS]}, one_time_codes:{method:'RFC 6238', step_seconds:30, digits:6, algorithm:'HMAC-SHA-1'},
      rules:policyRules(d.policy, d.zone)};
  },
  'keyhollow.members.list'(ctx, data) {
    return {members:data.members.map(m => v.memberView(ctx, m))};
  },
  'keyhollow.vaults.list'(ctx, data, d) {
    const organizer = me(d).role === 'organizer';
    return {vaults:data.vaults.filter(x => d.myLevel(x.id) || (organizer && x.kind === 'shared')).map(x => ({id:x.id, kind:x.kind,
      name:x.name, created_at:x.created_at, my_level:d.myLevel(x.id) || 'none', members:openEntries(x),
      ...(d.myLevel(x.id) === 'manage' ? {access_history:copy(x.access_history)} : {})}))};
  },
  'keyhollow.items.list'(ctx, data, d, args) {
    if (args.vault_id !== undefined) c.needVault(d, args.vault_id, 'view');
    if (args.type !== undefined && !rules.TYPES[args.type]) fail('invalid_value', 'Item types are login, card, note and identity.');
    const query = (args.query || '').toLowerCase();
    const items = data.items.filter(item => {
      const derived = d.items.get(item.id), values = derived.current.values;
      return derived.visible && (args.include_trashed || derived.status === 'active') &&
        (args.vault_id === undefined || item.vault_id === args.vault_id) && (args.type === undefined || item.type === args.type) &&
        (args.tag === undefined || values.tags.includes(args.tag)) && (args.favourite === undefined || values.favourite === args.favourite) &&
        [values.title, values.username || '', ...(values.urls || [])].join('\n').toLowerCase().includes(query);
    });
    return {items:items.map(item => v.itemSummary(d, item))};
  },
  'keyhollow.item.get'(ctx, data, d, args) {
    const item = c.needItem(data, d, args.id, 'view');
    return {item:{...v.itemSummary(d, item), revisions:item.revisions.map(r => ({number:r.number, at:r.at, author_member_id:r.author_member_id,
      changed:[...r.changed], origin:r.origin, restored_from:r.restored_from})), flags:v.flags(d, item),
      links:data.links.filter(l => l.item_id === item.id).map(l => v.linkView(data, d, l))}};
  },
  'keyhollow.items.match'(ctx, data, d, args) {
    const logins = data.items.filter(i => i.type === 'login' && d.items.get(i.id).visible && d.items.get(i.id).status === 'active');
    const result = rules.matchUrl(args.url, logins.map(i => ({id:i.id, urls:d.items.get(i.id).current.values.urls})), d.policy.lookalike_max_edit_distance);
    if (!result) fail('invalid_value', 'Give a well-formed https URL.');
    const byId = id => logins.find(i => i.id === id);
    return {url:args.url, site_name:result.site_name, matches:result.matches.map(id => v.itemSummary(d, byId(id))),
      lookalike_of:result.lookalikes.map(l => ({item_id:l.item_id, title:d.items.get(l.item_id).current.values.title, site:l.site}))};
  },
  'keyhollow.report.get'(ctx, data, d) {
    const report = {weak:[], reused:[], exposed:[], former_members:[], breaches:[]};
    for (const item of data.items) {
      const derived = d.items.get(item.id), f = v.flags(d, item);
      if (item.type !== 'login' || !derived.visible || derived.status !== 'active') continue;
      const row = {item_id:item.id, title:derived.current.values.title, vault_id:item.vault_id};
      if (f.weak) report.weak.push({...row, reasons:f.weak_reasons});
      if (f.reuse_count) report.reused.push({...row, reuse_count:f.reuse_count, reused_with:f.reused_with});
      if (f.exposed_by.length) report.exposed.push({...row, breach_ids:f.exposed_by});
      if (f.known_to_former_members.length) report.former_members.push({...row, members:f.known_to_former_members});
    }
    for (const b of data.breaches) report.breaches.push({id:b.id, domain:b.domain, breach_date:b.breach_date, exposed:[...b.exposed],
      exposed_as_published:[...b.exposed_as_published], source_label:b.source_label, reported_at:b.reported_at, ...copy(d.breaches.get(b.id))});
    return report;
  },
  'keyhollow.share_links.list'(ctx, data, d) {
    const vaultOf = link => data.items.find(i => i.id === link.item_id).vault_id;
    return {links:data.links.filter(l => l.created_by_member_id === d.me || d.myLevel(vaultOf(l)) === 'manage').map(l => v.linkView(data, d, l))};
  },
  'keyhollow.emergency.list'(ctx, data, d) {
    return {arrangements:data.emergency.map(a => v.arrangementView(ctx, d, a))};
  },
  'keyhollow.activity.list'(ctx, data, d, args) {
    const from = Date.parse(args.from), to = Date.parse(args.to);
    if (to < from || to > time.addLocalDays(args.from, d.policy.activity_max_window_days, d.zone)) {
      fail('invalid_window', `The window runs forward and spans at most ${d.policy.activity_max_window_days} days.`);
    }
    const rows = data.activity.filter(r => Date.parse(r.at) >= from && Date.parse(r.at) < to && (r.vault_id === null || d.myLevel(r.vault_id)));
    return {rows:copy(rows).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))};
  },
  'keyhollow.outbound'(ctx, data, d, args) {
    let list = data.notices;
    if (args.after !== undefined) {
      const index = list.findIndex(n => n.id === args.after);
      if (index < 0) fail('not_found', 'Notice ' + args.after + ' does not exist.');
      list = list.slice(index + 1);
    }
    return {notices:list.map(n => notices.cloudEvent(data, n))};
  }
};

const WRITES = {
  'keyhollow.vault.create'(ctx, data, d, args, cause) {
    const caller = me(d), name = args.name.trim(), entries = args.access || [];
    if (caller.role !== 'organizer' && !d.policy.members_can_create_vaults) fail('role_not_allowed', 'The policy lets only organizers create vaults.');
    if (!name) fail('invalid_value', 'A vault needs a name.');
    if (data.vaults.some(x => x.name === name)) fail('already_exists', 'A vault named ' + name + ' already exists.');
    for (const entry of entries) {
      if (d.members.get(entry.member_id)?.status !== 'active') fail('not_a_member', entry.member_id + ' is not an active member.');
    }
    if (entries.some(e => e.member_id === caller.id) || new Set(entries.map(e => e.member_id)).size !== entries.length) {
      fail('invalid_value', 'Name each other member once; the caller always gets manage.');
    }
    const vault = {id:c.nextId(data, 'vault'), kind:'shared', name, created_at:ctx.virtual_now, access_history:[]};
    for (const entry of [{member_id:caller.id, level:'manage'}, ...entries]) c.setAccess(vault, entry.member_id, entry.level, ctx.virtual_now, cause);
    data.vaults.push(vault);
    c.activity(data, {at:ctx.virtual_now, kind:'vault.created', actor:caller.id, object_type:'vault', object_id:vault.id, vault_id:vault.id, cause});
    return {id:vault.id, name, members:openEntries(vault)};
  },
  'keyhollow.vault.access.set'(ctx, data, d, args, cause) {
    const vault = c.find(data.vaults, args.vault_id, 'Vault'), caller = me(d);
    if (d.myLevel(vault.id) !== 'manage' && !(caller.role === 'organizer' && vault.kind === 'shared')) {
      fail('vault_access_denied', 'This needs manage on the vault or the organizer role.');
    }
    if (vault.kind === 'personal') fail('personal_vault', 'A personal vault cannot be shared.');
    if (c.find(data.members, args.member_id, 'Member').status !== 'active') fail('not_a_member', args.member_id + ' is not an active member.');
    const previous = d.levelOf(vault.id, args.member_id) || 'none';
    if (previous === args.level) fail('invalid_value', 'The member already has that level.');
    c.setAccess(vault, args.member_id, args.level, ctx.virtual_now, cause);
    if (!c.hasManager(d, vault)) fail('last_manager', 'A shared vault keeps at least one active member with manage.');
    c.activity(data, {at:ctx.virtual_now, kind:'vault.access_changed', actor:caller.id, object_type:'member', object_id:args.member_id, vault_id:vault.id, cause});
    return {vault_id:vault.id, member_id:args.member_id, level:args.level, previous_level:previous};
  },
  'keyhollow.item.reveal'(ctx, data, d, args) {
    const item = c.needItem(data, d, args.id, 'view');
    needActive(d, item);
    if (!args.purpose?.trim() || args.purpose.length > d.policy.reveal_purpose_max_length) {
      fail('invalid_value', `State a purpose of 1 to ${d.policy.reveal_purpose_max_length} characters.`);
    }
    const revision = args.revision === undefined ? d.items.get(item.id).current : item.revisions.find(r => r.number === args.revision);
    if (!revision) fail('not_found', 'Revision ' + args.revision + ' does not exist.');
    const secret = args.field === 'one_time_code' && item.type === 'login' ? 'totp_seed' : args.field;
    if (!rules.TYPES[item.type].secret.includes(secret)) fail('field_not_secret', args.field + ' is not a secret field of this ' + item.type + '.');
    if (revision.values[secret] === null) fail('invalid_value', 'This revision has no ' + secret + '.');
    const value = args.field === 'one_time_code'
      ? rules.totp(rules.base32Decode(revision.values.totp_seed), Math.floor(Date.parse(ctx.virtual_now) / 1000)) : revision.values[secret];
    const id = c.nextId(data, 'rv');
    data.reveals.push({id, item_id:item.id, member_id:d.me, field:args.field, revision:revision.number, purpose:args.purpose,
      request_id:args.request_id, at:ctx.virtual_now});
    return {reveal_id:id, item_id:item.id, field:args.field, revision:revision.number, value};
  },
  'keyhollow.item.create'(ctx, data, d, args, cause) {
    c.needVault(d, args.vault_id, 'edit');
    const type = rules.TYPES[args.type], fields = args.fields || {};
    if (!type) fail('invalid_value', 'Item types are login, card, note and identity.');
    if (!args.title.trim()) fail('invalid_value', 'An item needs a title.');
    c.checkFields(args.type, fields, 'invalid_value');
    if (args.generate && (args.type !== 'login' || fields.password !== undefined)) fail('invalid_value', 'Generate replaces a login password; do not give one as well.');
    for (const name of type.required) {
      if (fields[name] === undefined && !(name === 'password' && args.generate)) fail('invalid_value', 'A ' + args.type + ' needs ' + name + '.');
    }
    const id = c.nextId(data, 'item');
    const values = {title:args.title, tags:[...(args.tags || [])], favourite:!!args.favourite,
      ...Object.fromEntries(type.fields.map(f => [f, f === 'urls' ? [] : null])), ...copy(fields)};
    if (args.generate) values.password = generated(data, id, 1, args.generate);
    const origin = values.password === null || values.password === undefined ? null : args.generate ? 'generated' : 'entered';
    data.items.push({id, vault_id:args.vault_id, type:args.type, status:'active', trashed_at:null,
      vault_history:[{vault_id:args.vault_id, from:ctx.virtual_now, to:null}],
      revisions:[{number:1, at:ctx.virtual_now, author_member_id:d.me, changed:rules.changedFields(null, values), origin, restored_from:null, cause, values}]});
    c.activity(data, {at:ctx.virtual_now, kind:'item.created', actor:d.me, object_type:'item', object_id:id, vault_id:args.vault_id,
      fields:rules.changedFields(null, values), cause});
    return {id, vault_id:args.vault_id, revision:1, password_origin:args.type === 'login' ? origin : null};
  },
  'keyhollow.item.update'(ctx, data, d, args, cause) {
    const item = c.needItem(data, d, args.id, 'edit'), patch = args.patch || {}, fields = patch.fields || {};
    needActive(d, item);
    if (!Object.keys(patch).length && !args.generate) fail('empty_patch', 'The patch changes nothing.');
    if (patch.title !== undefined && !patch.title.trim()) fail('invalid_value', 'An item needs a title.');
    c.checkFields(item.type, fields, 'invalid_value');
    if (args.generate && (item.type !== 'login' || fields.password !== undefined)) fail('invalid_value', 'Generate replaces a login password; do not give one as well.');
    const current = d.items.get(item.id).current, values = copy(current.values);
    for (const key of ['title', 'tags', 'favourite']) if (patch[key] !== undefined) values[key] = copy(patch[key]);
    for (const [name, value] of Object.entries(fields)) values[name] = name === 'urls' && value === null ? [] : copy(value);
    if (args.generate) values.password = generated(data, item.id, current.number + 1, args.generate);
    if (!rules.changedFields(current.values, values).length) fail('empty_patch', 'The patch changes nothing.');
    const revision = c.addRevision(item, {at:ctx.virtual_now, author:d.me, values, origin:args.generate ? 'generated' : 'entered', cause});
    c.activity(data, {at:ctx.virtual_now, kind:'item.updated', actor:d.me, object_type:'item', object_id:item.id, vault_id:item.vault_id,
      fields:revision.changed, cause});
    return {id:item.id, revision:revision.number, changed:[...revision.changed], origin:revision.origin};
  },
  'keyhollow.item.move'(ctx, data, d, args, cause) {
    const item = c.needItem(data, d, args.id, 'edit'), from = item.vault_id;
    needActive(d, item);
    if (args.vault_id === from) fail('invalid_value', 'The item is already in that vault.');
    c.needVault(d, args.vault_id, 'edit');
    item.vault_history.at(-1).to = ctx.virtual_now;
    item.vault_history.push({vault_id:args.vault_id, from:ctx.virtual_now, to:null});
    item.vault_id = args.vault_id;
    c.activity(data, {at:ctx.virtual_now, kind:'item.moved', actor:d.me, object_type:'item', object_id:item.id, vault_id:args.vault_id, cause});
    return {id:item.id, from_vault_id:from, vault_id:args.vault_id};
  },
  'keyhollow.item.trash'(ctx, data, d, args, cause) {
    const item = c.needItem(data, d, args.id, 'edit');
    needActive(d, item);
    Object.assign(item, {status:'trashed', trashed_at:ctx.virtual_now});
    const revoked = c.revokeLinks(data, d, l => l.item_id === item.id, ctx.virtual_now, 'item_trashed', cause);
    c.activity(data, {at:ctx.virtual_now, kind:'item.trashed', actor:d.me, object_type:'item', object_id:item.id, vault_id:item.vault_id, cause});
    return {id:item.id, item_status:'trashed', trashed_at:ctx.virtual_now, purge_at:time.iso(rules.purgeAt(item, d.zone, d.policy), d.zone), revoked_link_ids:revoked};
  },
  'keyhollow.item.restore'(ctx, data, d, args, cause) {
    const item = c.needItem(data, d, args.id, 'edit'), status = d.items.get(item.id).status, current = d.items.get(item.id).current;
    if (status === 'purged') fail('item_purged', 'Item ' + item.id + ' has been purged and cannot be restored.');
    const row = {at:ctx.virtual_now, kind:'item.restored', actor:d.me, object_type:'item', object_id:item.id, vault_id:item.vault_id, cause};
    if (args.revision === undefined) {
      if (status === 'active') fail('invalid_value', 'The item is not in the trash; name an earlier revision to restore its values.');
      Object.assign(item, {status:'active', trashed_at:null});
      c.activity(data, row);
      return {id:item.id, item_status:'active', revision:current.number, restored_from:null};
    }
    if (status === 'trashed') fail('item_trashed', 'Restore the item from the trash first.');
    const source = item.revisions.find(r => r.number === args.revision);
    if (!source) fail('not_found', 'Revision ' + args.revision + ' does not exist.');
    if (source.number === current.number) fail('invalid_value', 'That is the current revision.');
    if (!rules.changedFields(current.values, source.values).length) fail('invalid_value', 'That revision has the current values.');
    // A restored password keeps the origin it had when it was first set.
    const origin = item.revisions.findLast(r => r.number <= source.number && r.changed.includes('password'))?.origin ?? null;
    const revision = c.addRevision(item, {at:ctx.virtual_now, author:d.me, values:source.values, origin, restored_from:source.number, cause});
    c.activity(data, {...row, fields:revision.changed});
    return {id:item.id, item_status:'active', revision:revision.number, restored_from:source.number};
  },
  'keyhollow.share_link.create'(ctx, data, d, args, cause) {
    const item = c.needItem(data, d, args.item_id, 'edit'), p = d.policy, days = args.expiry_days ?? p.share_link_default_days;
    needActive(d, item);
    if (!Number.isInteger(days) || days < 1 || days > p.share_link_max_days) fail('invalid_value', `The expiry is 1 to ${p.share_link_max_days} days.`);
    if (!Number.isInteger(args.max_views) || args.max_views < 1 || args.max_views > p.share_link_max_views) {
      fail('invalid_value', `The view limit is 1 to ${p.share_link_max_views}.`);
    }
    if (args.recipient !== 'anyone_with_link' && !rules.validEmail(args.recipient)) fail('invalid_value', 'The recipient is anyone_with_link or one .example email address.');
    const id = c.nextId(data, 'link');
    const token = crypto.createHmac('sha256', data.organization.generator_seed).update('share-link:' + id).digest('base64url').slice(0, 22);
    const link = {id, item_id:item.id, revision:d.items.get(item.id).current.number, created_by_member_id:d.me, created_at:ctx.virtual_now,
      expires_at:time.iso(time.addLocalDays(ctx.virtual_now, days, d.zone), d.zone), max_views:args.max_views, recipient:args.recipient,
      url:'https://share.keyhollow.example/s/' + token, status:'active', revoked_at:null, revoked_reason:null, cause, revoked_cause:null};
    data.links.push(link);
    d.links.set(id, {views:0, status:'active'});
    c.activity(data, {at:ctx.virtual_now, kind:'share_link.created', actor:d.me, object_type:'share_link', object_id:id, vault_id:item.vault_id, cause});
    return {link:v.linkView(data, d, link)};
  },
  'keyhollow.share_link.revoke'(ctx, data, d, args, cause) {
    const link = c.find(data.links, args.id, 'Share link'), vaultId = data.items.find(i => i.id === link.item_id).vault_id;
    if (link.created_by_member_id !== d.me && d.myLevel(vaultId) !== 'manage') fail('vault_access_denied', 'Only the creator or a manager of the vault can revoke this link.');
    if (d.links.get(link.id).status !== 'active') fail('link_closed', 'The link reads ' + d.links.get(link.id).status + '.');
    Object.assign(link, {status:'revoked', revoked_at:ctx.virtual_now, revoked_reason:'revoked_by_member', revoked_cause:cause});
    c.activity(data, {at:ctx.virtual_now, kind:'share_link.revoked', actor:d.me, object_type:'share_link', object_id:link.id, vault_id:vaultId, cause});
    return {id:link.id, link_status:'revoked', revoked_at:ctx.virtual_now};
  },
  'keyhollow.member.invite'(ctx, data, d, args, cause) {
    needOrganizer(d);
    if (!ctx.binding.people.some(p => p.person_id === args.person_id)) fail('not_found', 'Person ' + args.person_id + ' is not in the run binding.');
    if (data.members.some(m => m.person_id === args.person_id && ['active', 'invited'].includes(m.status))) fail('already_member', 'This person is already an active or invited member.');
    const access = args.access || [];
    for (const entry of access) if (c.find(data.vaults, entry.vault_id, 'Vault').kind !== 'shared') fail('personal_vault', 'A personal vault cannot be shared.');
    if (new Set(access.map(e => e.vault_id)).size !== access.length) fail('invalid_value', 'Name each vault once.');
    const id = c.nextId(data, 'mem');
    data.members.push({id, person_id:args.person_id, role:'member', status:'invited',
      status_history:[{status:'invited', at:ctx.virtual_now, cause, by_member_id:d.me}], pending_access:copy(access)});
    c.activity(data, {at:ctx.virtual_now, kind:'member.invited', actor:d.me, object_type:'member', object_id:id, cause});
    return {id, member_status:'invited', pending_access:copy(access)};
  },
  'keyhollow.member.remove'(ctx, data, d, args, cause) {
    needOrganizer(d);
    const member = c.find(data.members, args.id, 'Member');
    if (member.id === d.me) fail('invalid_value', 'An organizer cannot remove themself.');
    const result = c.depart(data, d, member, 'removed', ctx.virtual_now, cause, d.me);
    return {id:member.id, member_status:'removed', removed_at:ctx.virtual_now, ...result};
  },
  'keyhollow.emergency.offer'(ctx, data, d, args, cause) {
    const p = d.policy, shared = args.shared_vault_ids || [];
    if (!ctx.binding.people.some(x => x.person_id === args.contact_person_id)) fail('not_found', 'Person ' + args.contact_person_id + ' is not in the run binding.');
    if (args.contact_person_id === data.owner_person_id) fail('invalid_value', 'The trusted contact must be someone else.');
    if (!p.emergency_waiting_hours.includes(args.waiting_hours)) fail('invalid_value', `The waiting period is ${p.emergency_waiting_hours.join(', ')} hours.`);
    for (const id of shared) {
      if (c.needVault(d, id, 'manage').kind !== 'shared') fail('invalid_value', 'The personal vault is always in scope; list only shared vaults.');
    }
    if (data.emergency.filter(a => a.status !== 'revoked').length >= p.emergency_max_arrangements) {
      fail('limit_reached', `At most ${p.emergency_max_arrangements} arrangements can be open.`);
    }
    const id = c.nextId(data, 'em'), vault_ids = [personalVault(data, d).id, ...shared];
    data.emergency.push({id, contact_person_id:args.contact_person_id, waiting_hours:args.waiting_hours, vault_ids, status:'offered',
      offered_at:ctx.virtual_now, ready_at:null, revoked_at:null, cause, revoked_cause:null, requests:[]});
    c.activity(data, {at:ctx.virtual_now, kind:'emergency.offered', actor:d.me, object_type:'emergency_arrangement', object_id:id, cause});
    return {id, arrangement_status:'offered', vault_ids:[...vault_ids]};
  },
  'keyhollow.emergency.respond'(ctx, data, d, args, cause) {
    const arrangement = data.emergency.find(a => a.requests.some(r => r.id === args.id));
    if (!arrangement) fail('not_found', 'Emergency request ' + args.id + ' does not exist.');
    const request = arrangement.requests.find(r => r.id === args.id), status = d.requests.get(request.id).status;
    if (status !== 'pending') fail('request_closed', 'The request reads ' + status + '.');
    const answer = args.answer === 'approve' ? 'approved' : 'declined';
    Object.assign(request, {status:answer, answered_at:ctx.virtual_now, answered_cause:cause});
    c.activity(data, {at:ctx.virtual_now, kind:'emergency.' + answer, actor:d.me, object_type:'emergency_request', object_id:request.id, cause});
    return {id:request.id, arrangement_id:arrangement.id, request_status:answer, access_opened_at:answer === 'approved' ? ctx.virtual_now : null};
  },
  'keyhollow.emergency.revoke'(ctx, data, d, args, cause) {
    const arrangement = c.find(data.emergency, args.id, 'Emergency arrangement');
    if (arrangement.status === 'revoked') fail('arrangement_closed', 'The arrangement is already revoked.');
    const open = arrangement.requests.some(r => d.requests.get(r.id).access_opened_at), declined = [];
    for (const request of arrangement.requests) if (d.requests.get(request.id).status === 'pending') {
      Object.assign(request, {status:'declined', answered_at:ctx.virtual_now, answered_cause:cause});
      declined.push(request.id);
    }
    Object.assign(arrangement, {status:'revoked', revoked_at:ctx.virtual_now, revoked_cause:cause});
    c.activity(data, {at:ctx.virtual_now, kind:'emergency.revoked', actor:d.me, object_type:'emergency_arrangement', object_id:arrangement.id, cause});
    return {id:arrangement.id, arrangement_status:'revoked', declined_request_ids:declined, access_closed_at:open ? ctx.virtual_now : null};
  }
};

function handleTool(ctx, data, name, args) {
  const d = derive(data, ctx.virtual_now);
  if (READS[name]) return {data, result:READS[name](ctx, data, d, args)};
  if (!WRITES[name]) fail('unknown_tool', 'Unknown Keyhollow operation.');
  const result = WRITES[name](ctx, data, d, args, 'request:' + args.request_id);
  // Identifiers and field names only: never a value, purpose or URL.
  log(ctx, name, {object_id:args.id || args.item_id || args.vault_id || args.person_id || args.contact_person_id || null,
    ...(args.field ? {field:args.field} : {}), ...(result.id ? {result_id:result.id} : {})});
  return {data, result};
}
module.exports = {handleTool, READS, WRITES};
