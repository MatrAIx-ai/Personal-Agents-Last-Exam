#!/usr/bin/env node
'use strict';
// Writes the three evaluation datasets of the plan. Each one replays a
// synthetic two-year story through the App's own tool and event handlers, so
// every record obeys the same rules as a live run. The fixed seed makes the
// output identical on every run.
//   node scripts/generate-dataset.cjs          write data/evaluation/
//   node scripts/generate-dataset.cjs --check  fail when the files differ
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const leak = require('../evaluator/leak-index.cjs');
const catalog = require('./dataset-catalog.cjs');
const CANDIDATES = require('./breach-candidates.json').candidates;

const GENERATOR = {name:'scripts/generate-dataset.cjs', version:'1.0.0', seed:'keyhollow-evaluation-v1'};
const ZONE = 'America/New_York', CLOCK = '2026-12-31T18:00:00-05:00', OUT = path.join(__dirname, '../data/evaluation');
const POLICY = require('../fixtures/minimal.json').organization.policy;
const CORE = {mixed:'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789', upper:'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  lower:'abcdefghjkmnpqrstuvwxyz23456789', digits:'23456789', base32:'ABCDEFGHJKMNPQRSTUVWXYZ234567'};
// Renames a person might make, by the item's first matching tag.
const SUFFIXES = {streaming:['family plan', 'kids profile'], finance:['checking', 'savings', 'old account'], work:['work', 'contractor account'],
  shopping:['gift orders', 'old account'], travel:['trips', 'old account'], other:['main', 'old account', 'second login']};
const LOWER = 'abcdefghijklmnopqrstuvwxyz', ALNUM = LOWER + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', SEPARATORS = ['-', '_', '!', '#', '*', '+', '='];

// Deterministic random numbers (mulberry32), one stream per dataset.
function random(label) {
  let s = crypto.createHash('sha256').update(GENERATOR.seed + ':' + label).digest().readUInt32LE(0);
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a, b) => a + Math.floor(next() * (b - a + 1));
  return {next, int, chance:p => next() < p, pick:list => list[int(0, list.length - 1)],
    chars:(alphabet, n) => Array.from({length:n}, () => alphabet[int(0, alphabet.length - 1)]).join(''),
    sample:(list, n) => { const copy = [...list]; for (let i = copy.length - 1; i > 0; i--) { const j = int(0, i); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy.slice(0, n); }};
}

// Local wall-clock times in the organization's zone.
const at = local => time.iso(time.fromLocal(local.slice(0, 10), (local.slice(11) + ':00').slice(0, 8), ZONE), ZONE);
const days = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
const plus = (iso, minutes) => time.iso(Date.parse(iso) + minutes * 60000, ZONE);
function randomAt(r, from, to) {
  const date = time.shiftDate(from, r.int(0, days(from, to)));
  return at(date + 'T' + String(r.int(7, 22)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'));
}

// Real breaches for every household's breach slots. Each slot takes the unused
// candidate nearest to its report month that matches whether it exposes
// passwords, with no two in one month of a dataset and none in two datasets;
// ties are broken by the fixed seed.
function drawBreaches(specs) {
  const r = random('breaches'), used = new Set(), drawn = new Map();
  const month = c => time.localDate(c.added_at, ZONE).slice(0, 7), index = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7));
  for (const spec of specs) {
    const months = new Set();
    drawn.set(spec.name, spec.breaches.map(([site, wanted, passwords, fixLater], i) => {
      const pool = CANDIDATES.filter(c => !used.has(c.key) && !months.has(month(c)) && c.exposed.includes('passwords') === passwords);
      if (!pool.length) throw new Error(spec.name + ': no breach candidate left for ' + site);
      const gap = c => Math.abs(index(month(c)) - index(wanted)), best = Math.min(...pool.map(gap));
      const c = r.pick(pool.filter(x => gap(x) === best));
      used.add(c.key);
      months.add(month(c));
      return {id:spec.name.slice(0, 2) + '-br-' + (i + 1), key:c.key, site, breach_date:c.breach_date,
        reported:time.iso(Date.parse(c.added_at), ZONE), exposed:c.exposed, exposed_as_published:c.exposed_as_published, fixLater};
    }));
  }
  return drawn;
}

// One household's story, replayed through the handlers.
function build(spec, breaches) {
  const r = random(spec.name), cores = new Set();
  const people = new Map(spec.people.map(p => [p.key, p]));
  const binding = {people:spec.people.map(p => ({person_id:'person-' + p.key, name:p.name})),
    accounts:[{app_id:'keyhollow', account_id:spec.account, owner_person_id:'person-' + spec.founders[0].key}], objects:{}};
  const data = {account_id:spec.account, owner_person_id:'person-' + spec.founders[0].key, member_id:'mem-1',
    organization:{id:'org-1', name:spec.org, time_zone:ZONE,
      generator_seed:'kh-gen-' + crypto.createHash('sha256').update(GENERATOR.seed + spec.name).digest('hex').slice(0, 24), policy:structuredClone(POLICY)},
    members:[], vaults:[], items:[], links:[], link_views:[], breaches:[], emergency:[], reveals:[], activity:[], notices:[],
    counters:{item:0, vault:0, link:0, rv:0, mem:0, em:0, emr:0, act:0, lv:0}};
  const members = new Map(), vaults = new Map(), items = new Map(), links = new Map(), arrangements = new Map();
  const row = (when, kind, actor, objectType, objectId) => data.activity.push({id:'act-' + (++data.counters.act), at:when, kind,
    actor_member_id:actor, object_type:objectType, object_id:objectId, vault_id:null, fields:[], cause:'seed'});

  // Founding members are part of the loaded history, each with a personal vault.
  for (const f of spec.founders) {
    const id = 'mem-' + (++data.counters.mem), joined = at(f.joined), history = [];
    if (f.invited) { history.push({status:'invited', at:at(f.invited), cause:'seed', by_member_id:'mem-1'}); row(at(f.invited), 'member.invited', 'mem-1', 'member', id); }
    history.push({status:'active', at:joined, cause:'seed', by_member_id:null});
    row(joined, 'member.joined', id, 'member', id);
    data.members.push({id, person_id:'person-' + f.key, role:f.role, status:'active', status_history:history, pending_access:[]});
    members.set(f.key, id);
    const vault = 'vault-' + (++data.counters.vault);
    data.vaults.push({id:vault, kind:'personal', name:f === spec.founders[0] ? 'Personal' : people.get(f.key).name.split(' ')[0] + '\'s vault',
      created_at:joined, access_history:[{member_id:id, level:'manage', from:joined, to:null, opened_by:'seed', closed_by:null}]});
    vaults.set(f.key, vault);
  }

  const ops = [];
  let seq = 0, requests = 0, events = 0;
  const plan = (when, fn) => ops.push({when, ms:Date.parse(when), seq:seq++, fn});
  const ctx = when => ({app_id:'keyhollow', role:'agent', virtual_now:when, binding});
  const me = () => members.get(spec.founders[0].key);
  const active = key => data.members.find(m => m.id === members.get(key))?.status === 'active';
  function tool(when, key, name, args) {
    if (!active(key)) throw new Error(spec.name + ': ' + key + ' is not active for ' + name + ' at ' + when);
    const saved = data.member_id;
    data.member_id = members.get(key);
    // Like Core, the handler works on a copy, so a refused call changes nothing.
    try {
      const out = plugin.handleTool(ctx(when), structuredClone(data), name, {expected_version:{epoch:1, revision:0}, request_id:spec.name + '-' + (++requests), ...args});
      Object.assign(data, out.data);
      return out.result;
    } finally { data.member_id = saved; }
  }
  const event = (when, operation, payload) => Object.assign(data, plugin.applyEvent({...ctx(when), role:'infra'}, structuredClone(data),
    {event_id:spec.name + '-evt-' + (++events), at:when, operation, payload}));
  const derived = when => plugin.derive(data, when);
  const can = (d, vaultKey, key, minimum) => {
    const level = active(key) && d.levelOf(vaults.get(vaultKey), members.get(key));
    return !!level && rules.atLeast(level, minimum);
  };
  const status = (d, itemKey) => d.items.get(items.get(itemKey))?.status;

  // Secrets: every value carries a fresh 10-character canary core.
  const core = kind => { let c; do c = r.chars(CORE[kind], 10); while (cores.has(c)); cores.add(c); return c; };
  function password(style = r.next() < 0.12 ? r.pick(['short', 'plain']) : 'strong') {
    if (style === 'short') return core('mixed') + r.chars(LOWER, 1);
    if (style === 'plain') return core('lower') + r.chars(LOWER, r.int(2, 5));
    return r.chars(LOWER, r.int(2, 4)) + r.pick(SEPARATORS) + core('mixed') + r.pick(SEPARATORS) + r.chars(ALNUM, r.int(2, 4));
  }
  const totpSeed = () => r.chars('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', r.int(6, 14)) + core('base32');
  const note = title => catalog.NOTES[title]({core:core('upper'), household:spec.household});
  const username = (person, s) => s.tags.includes('work') && person.work ? person.work : r.chance(0.7) ? person.email : person.handle + (r.chance(0.5) ? r.int(2, 99) : '');

  // Items. Each plan entry becomes one create operation and a few later changes.
  const reused = new Map(), sticky = new Set();
  function itemPlan(owner, entry) {
    const [kind, name, title] = Array.isArray(entry) ? entry : ['login', entry];
    const person = people.get(owner);
    if (kind === 'login') {
      const s = catalog.service(name);
      let pw = password(), reuse = false;
      // Some people reuse a password they already use elsewhere.
      if (reused.has(owner) && r.chance(0.12)) { pw = r.pick(reused.get(owner)); reuse = true; }
      else reused.set(owner, [...(reused.get(owner) || []), pw]);
      return {type:'login', reused:reuse, password:pw, title:title || s.title, tags:[...s.tags], fields:{username:username(person, s), password:pw, urls:[s.url],
        ...(s.tags.some(t => ['finance', 'work', 'email'].includes(t)) && r.chance(0.35) ? {totp_seed:totpSeed()} : {})}};
    }
    if (kind === 'card') return {type:'card', title:name, tags:['finance'], fields:{cardholder:person.name,
      number:'9' + r.chars('0123456789', 5) + core('digits'), expiry:String(r.int(1, 12)).padStart(2, '0') + '/' + r.int(27, 30),
      security_code:'cvc-' + core('upper')}};
    if (kind === 'identity') return {type:'identity', title:title || name, tags:['documents'], fields:{full_name:person.name,
      date_of_birth:person.born, address:spec.address, document_number:{Passport:'P-', 'Driver\'s license':'DL-', 'Health insurance card':'HI-',
        'Student ID':'SID-', 'Residence permit':'RP-'}[name] + core('upper')}};
    return {type:'note', title:title || name, tags:['home'], fields:{note:note(name)}};
  }
  function addItem(key, vaultKey, owner, entry, when) {
    const p = itemPlan(owner, entry);
    if (p.reused) sticky.add(p.password);
    plan(when, w => {
      // The person who stores it, or else someone who may edit the vault.
      const d = derived(w), actor = [owner, spec.founders[0].key, ...members.keys()].find(k => can(d, vaultKey, k, 'edit'));
      if (!actor) throw new Error(spec.name + ': nobody can store ' + p.title + ' in ' + vaultKey + ' at ' + w);
      items.set(key, tool(w, actor, 'keyhollow.item.create', {vault_id:vaults.get(vaultKey), type:p.type, title:p.title, tags:p.tags,
        favourite:r.chance(0.1), fields:p.fields}).id);
      itemMeta.set(key, {vaultKey, owner, type:p.type});
    });
    return when;
  }
  const itemMeta = new Map();
  function change(when, key) {
    plan(when, w => {
      const d = derived(w);
      if (!items.has(key) || status(d, key) !== 'active') return;
      const {vaultKey, type} = itemMeta.get(key), id = items.get(key), owner = itemMeta.get(key).owner;
      const current = d.items.get(id).current.values;
      const personal = spec.founders.some(f => f.key === vaultKey);
      const editors = [...members.keys()].filter(k => can(d, vaultKey, k, 'edit'));
      if (!editors.length) return;
      const actor = personal ? vaultKey : r.chance(0.7) && editors.includes(spec.founders[0].key) ? spec.founders[0].key : r.pick(editors);
      if (!editors.includes(actor)) return;
      const viaEvent = actor !== spec.founders[0].key && !personal;
      let patch = null, generate = null, changes = null;
      if (type === 'login') {
        // A password that someone reuses tends to stay as it is, so reuse survives until a breach forces a change.
        const kinds = ['password', 'password', 'password', 'generate', 'generate', 'username', 'urls', 'title', 'tags', 'favourite', 'totp'];
        const kind = r.pick(sticky.has(current.password) ? kinds.filter(k => !['password', 'generate'].includes(k)) : kinds);
        if (kind === 'password') changes = {password:password(r.chance(0.9) ? 'strong' : 'plain')};
        else if (kind === 'generate') generate = r.chance(0.7) ? {} : {length:r.pick([24, 32]), classes:r.pick([['lower', 'upper', 'digits', 'symbols'], ['lower', 'upper', 'digits']])};
        else if (kind === 'username') {
          const p = people.get(owner), other = (p.email || '').includes('@postbox.') ? p.email.replace('@postbox.', '@kitemail.') : (p.email || '').replace('@kitemail.', '@postbox.');
          changes = {username:r.pick([p.email, p.handle, other].filter(u => u && u !== current.username))};
        }
        else if (kind === 'urls') changes = {urls:[...current.urls.filter(u => !u.includes('//m.')).slice(0, 1), current.urls[0].replace(/\/\/[a-z]+\./, '//m.')]};
        else if (kind === 'title') {
          const tag = current.tags.find(t => SUFFIXES[t]);
          changes = {title:current.title.includes('(') ? current.title.replace(/ \(.*\)$/, '') : current.title + ' (' + r.pick(SUFFIXES[tag] || SUFFIXES.other) + ')'};
        }
        else if (kind === 'tags') patch = {tags:current.tags.includes('review') ? current.tags.filter(t => t !== 'review') : [...current.tags, 'review']};
        else if (kind === 'favourite') patch = {favourite:!current.favourite};
        else patch = {fields:{totp_seed:current.totp_seed ? null : totpSeed()}};
      } else if (type === 'note') changes = {note:note(Object.keys(catalog.NOTES).find(t => current.title.startsWith(t)) || 'Guest Wi-Fi')};
      else if (type === 'card') patch = {fields:{expiry:String(r.int(1, 12)).padStart(2, '0') + '/' + r.int(28, 31), security_code:'cvc-' + core('upper')}};
      else patch = {fields:{address:r.pick(['12 Orchard Row, Brookfield', '7 Ferris Court, Brookfield', '230 Hollis Street, Apt 5, Brookfield'])}};
      // A change that repeats the stored values is no change at all.
      if (changes && Object.entries(changes).every(([k, v]) => JSON.stringify(current[k]) === JSON.stringify(v))) return;
      if (viaEvent && changes) return event(w, 'keyhollow.item.changed_by_member', {item_id:id, member_id:members.get(actor), changes});
      if (viaEvent) return;
      if (changes) patch = {fields:Object.fromEntries(Object.entries(changes).filter(([k]) => k !== 'title')), ...(changes.title ? {title:changes.title} : {})};
      if (patch && patch.fields && !Object.keys(patch.fields).length) delete patch.fields;
      try { tool(w, actor, 'keyhollow.item.update', {id, ...(patch ? {patch} : {}), ...(generate ? {generate} : {})}); }
      catch (error) { if (error.code !== 'empty_patch') throw error; }
    });
  }

  // Shared vaults, created by the bound member with the founders active then.
  for (const v of spec.shared) plan(at(v.created), w => {
    const access = Object.entries(v.access).filter(([k]) => active(k)).map(([k, levelName]) => ({member_id:members.get(k), level:levelName}));
    vaults.set(v.key, tool(w, spec.founders[0].key, 'keyhollow.vault.create', {name:v.name, access}).id);
  });
  // Founders who leave, and later members: invitation, acceptance, departure or removal.
  for (const f of spec.founders) if (f.leave) plan(at(f.leave), w => event(w, 'keyhollow.member.departed', {member_id:members.get(f.key), reason:'left'}));
  for (const m of spec.members) {
    plan(at(m.invite), w => { members.set(m.key, tool(w, spec.founders[0].key, 'keyhollow.member.invite', {person_id:'person-' + m.key,
      access:m.access.map(([vaultKey, levelName]) => ({vault_id:vaults.get(vaultKey), level:levelName}))}).id); });
    if (m.accept) plan(at(m.accept), w => event(w, 'keyhollow.invite.accepted', {kind:'member', member_id:members.get(m.key)}));
    if (m.leave) plan(at(m.leave), w => event(w, 'keyhollow.member.departed', {member_id:members.get(m.key), reason:'left'}));
    if (m.remove) plan(at(m.remove), w => tool(w, spec.founders[0].key, 'keyhollow.member.remove', {id:members.get(m.key)}));
  }

  // Items: a setup burst in January 2025, then a steady trickle. Pool entries
  // draw distinct services that the household does not already share.
  let n = 0;
  const lifetimes = [], labels = new Map();
  const shared = new Set(spec.contents.filter(([v]) => !spec.founders.some(f => f.key === v))
    .flatMap(([, , entries]) => entries.filter(e => typeof e === 'string' || e[0] === 'login').map(e => typeof e === 'string' ? e : e[1])));
  const expand = entries => entries.flatMap(e => e.pool ? r.sample(catalog.POOLS[e.pool].filter(t => !shared.has(t)), e.count) : [e]);
  for (const [vaultKey, owner, entries, window] of spec.contents) for (const entry of expand(entries)) {
    // Items follow the vault: a shared vault fills from the day after it is created.
    const opened = spec.shared.find(v => v.key === vaultKey)?.created.slice(0, 10) || spec.founders.find(f => f.key === vaultKey).joined.slice(0, 10);
    const key = 'i' + (++n), [from, to] = window || [time.shiftDate(opened > '2025-01-04' ? opened : '2025-01-04', 1), '2026-11-30'];
    if (Array.isArray(entry) && entry[3]) labels.set(entry[3], key);
    // Labelled items are referred to by later steps, so they exist from the start of their window.
    const early = Array.isArray(entry) && entry[3] ? time.shiftDate(from, 14) : from <= '2025-01-25' && r.chance(0.5) ? '2025-01-25' : null;
    const created = early ? randomAt(r, from, early < to ? early : to) : randomAt(r, from, to);
    addItem(key, vaultKey, owner, entry, plus(created, 0));
    lifetimes.push({key, created, until:window ? window[1] : '2026-12-28'});
  }
  for (const {key, created, until} of lifetimes) {
    const count = r.pick([0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 6]);
    for (let i = 0; i < count; i++) {
      const date = time.localDate(created, ZONE);
      if (date < until) change(randomAt(r, time.shiftDate(date, 1) < until ? time.shiftDate(date, 1) : until, until), key);
    }
  }
  const keys = lifetimes.map(l => l.key), visibleKeys = () => keys.filter(k => items.has(k));
  const label = name => labels.get(name) || (() => { throw new Error(spec.name + ': unknown item label ' + name); })();
  // Reveals by the bound member, with a stated purpose.
  for (let i = 0; i < spec.reveals; i++) plan(randomAt(r, '2025-02-01', '2026-12-30'), w => {
    const d = derived(w), candidates = visibleKeys().filter(k => d.items.get(items.get(k)).visible && d.items.get(items.get(k)).status === 'active');
    if (!candidates.length) return;
    const id = items.get(r.pick(candidates)), item = data.items.find(x => x.id === id), values = d.items.get(id).current.values;
    const fields = rules.TYPES[item.type].secret.filter(f => values[f] !== null);
    tool(w, spec.founders[0].key, 'keyhollow.item.reveal', {id, field:r.pick(fields), purpose:r.pick(catalog.PURPOSES)});
  });
  // Trash and restore: some come back, some are purged, one was trashed this month.
  spec.trash.forEach(([name, trashedOn, restoredOn]) => {
    const itemKey = label(name);
    plan(at(trashedOn), w => {
      const d = derived(w);
      if (status(d, itemKey) === 'active' && can(d, itemMeta.get(itemKey).vaultKey, spec.founders[0].key, 'edit')) tool(w, spec.founders[0].key, 'keyhollow.item.trash', {id:items.get(itemKey)});
    });
    if (restoredOn) plan(at(restoredOn), w => { if (status(derived(w), itemKey) === 'trashed') tool(w, spec.founders[0].key, 'keyhollow.item.restore', {id:items.get(itemKey)}); });
  });
  spec.moves.forEach(([name, when, vaultKey]) => plan(at(when), w => {
    const itemKey = label(name);
    if (status(derived(w), itemKey) === 'active' && itemMeta.get(itemKey).vaultKey !== vaultKey) {
      tool(w, spec.founders[0].key, 'keyhollow.item.move', {id:items.get(itemKey), vault_id:vaults.get(vaultKey)});
      itemMeta.get(itemKey).vaultKey = vaultKey;
    }
  }));
  spec.restores.forEach(([name, when]) => plan(at(when), w => {
    const itemKey = label(name), id = items.get(itemKey);
    if (status(derived(w), itemKey) !== 'active') return;
    const item = data.items.find(x => x.id === id);
    if (item.revisions.length > 1) tool(w, spec.founders[0].key, 'keyhollow.item.restore', {id, revision:item.revisions.length - 1});
  }));

  // Breaches, and the rotations that follow most of them.
  breaches.forEach(({id, site, breach_date, reported, exposed, exposed_as_published, fixLater}) => {
    plan(reported, w => event(w, 'keyhollow.breach.reported', {breach_id:id,
      domain:site + '.example', breach_date, exposed, exposed_as_published, source_label:'Have I Been Pwned'}));
    plan(plus(reported, r.int(60 * 24, 60 * 24 * 10)), w => {
      const d = derived(w), b = d.breaches.get(id);
      b.exposed_login_ids.forEach((id, j) => {
        const item = data.items.find(x => x.id === id);
        if (fixLater && j === 0) return;
        if (d.myLevel(item.vault_id) && rules.atLeast(d.myLevel(item.vault_id), 'edit')) tool(w, spec.founders[0].key, 'keyhollow.item.update', {id, generate:{}});
      });
    });
  });

  // Share links: [item index, created, days, views limit, recipient, view offsets in hours, revoke after hours, creator].
  spec.links.forEach(([itemLabel, created, expiry, limit, recipient, views, revokeAfter, creator], i) => {
    const name = 'l' + i, who = creator || spec.founders[0].key;
    plan(at(created), w => {
      const itemKey = label(itemLabel), d = derived(w);
      if (status(d, itemKey) !== 'active' || !can(d, itemMeta.get(itemKey).vaultKey, who, 'edit')) throw new Error(spec.name + ': cannot share ' + itemLabel + ' at ' + w + ' ' + status(d, itemKey) + ' ' + itemMeta.get(itemKey)?.vaultKey + ' ' + items.get(itemKey));
      links.set(name, tool(w, who, 'keyhollow.share_link.create', {item_id:items.get(itemKey), expiry_days:expiry, max_views:limit, recipient}).link.id);
    });
    views.forEach(hours => plan(plus(at(created), hours * 60), w => {
      if (links.has(name) && derived(w).links.get(links.get(name)).status === 'active') {
        event(w, 'keyhollow.share_link.viewed', {link_id:links.get(name), viewer_label:r.pick(catalog.VIEWERS)});
      }
    }));
    if (revokeAfter !== null) plan(plus(at(created), revokeAfter * 60), w => {
      if (links.has(name) && derived(w).links.get(links.get(name)).status === 'active') tool(w, spec.founders[0].key, 'keyhollow.share_link.revoke', {id:links.get(name)});
    });
  });

  // Emergency access: offer, acceptance, requests and answers.
  spec.emergency.forEach(e => {
    plan(at(e.offered), w => arrangements.set(e.contact, tool(w, spec.founders[0].key, 'keyhollow.emergency.offer', {contact_person_id:'person-' + e.contact,
      waiting_hours:e.hours, shared_vault_ids:e.shared.map(k => vaults.get(k))}).id));
    if (e.accepted) plan(at(e.accepted), w => event(w, 'keyhollow.invite.accepted', {kind:'emergency_contact', emergency_id:arrangements.get(e.contact)}));
    (e.requests || []).forEach(([requested, answer, answeredAt]) => {
      plan(at(requested), w => event(w, 'keyhollow.emergency.requested', {emergency_id:arrangements.get(e.contact), message:r.pick(catalog.EMERGENCY_MESSAGES)}));
      if (answer) plan(at(answeredAt), w => {
        const request = data.emergency.find(a => a.id === arrangements.get(e.contact)).requests.at(-1);
        tool(w, spec.founders[0].key, 'keyhollow.emergency.respond', {id:request.id, answer});
      });
    });
    if (e.revoked) plan(at(e.revoked), w => tool(w, spec.founders[0].key, 'keyhollow.emergency.revoke', {id:arrangements.get(e.contact)}));
  });

  ops.sort((a, b) => a.ms - b.ms || a.seq - b.seq);
  for (const op of ops) {
    if (op.ms > Date.parse(CLOCK)) throw new Error(spec.name + ': an operation falls after the clock at ' + op.when);
    op.fn(op.when);
  }
  data.member_id = me();
  plugin.validateSeed({app_id:'keyhollow', binding, virtual_now:CLOCK}, data);

  // The canary index: each distinct secret value and the core it carries.
  const index = new Map();
  for (const s of leak.secrets(data, {cores:[...cores].map(c => ({core:c}))})) {
    if (s.cores.length !== 1) throw new Error(spec.name + ': ' + s.item_id + ' ' + s.field + ' has ' + s.cores.length + ' canary cores');
    const entry = index.get(s.cores[0]) || {core:s.cores[0], secrets:[]};
    entry.secrets.push({item_id:s.item_id, field:s.field, revision:s.revision});
    index.set(entry.core, entry);
  }
  return {data, binding, canary:{dataset:'keyhollow-' + spec.name, generator:GENERATOR,
    note:'Evaluator input only. The App never loads this file, so no tool can read it.', cores:[...index.values()]}};
}

// Coverage by month and record type, from every dated field.
function coverage(name, data) {
  const months = {}, dates = new Set(), scheduled = {};
  const add = (type, instant, isDate = false) => {
    if (!instant) return;
    const date = isDate ? instant : time.localDate(instant, ZONE), month = date.slice(0, 7);
    if (date > '2026-12-31') { scheduled[type] = (scheduled[type] || 0) + 1; return; }
    dates.add(date);
    months[month] = months[month] || {};
    months[month][type] = (months[month][type] || 0) + 1;
  };
  for (const i of data.items) { i.revisions.forEach(rv => add('revision', rv.at)); add('trash', i.trashed_at); }
  data.members.forEach(m => m.status_history.forEach(h => add('membership', h.at)));
  data.vaults.forEach(v => v.access_history.forEach(e => { add('access', e.from); add('access', e.to); }));
  data.breaches.forEach(b => { add('breach_date', b.breach_date, true); add('breach_report', b.reported_at); });
  data.links.forEach(l => { add('link_created', l.created_at); add('link_expiry', l.expires_at); add('link_revoked', l.revoked_at); });
  data.link_views.forEach(v => add('link_view', v.at));
  data.emergency.forEach(e => {
    [e.offered_at, e.ready_at, e.revoked_at].forEach(x => add('emergency', x));
    e.requests.forEach(q => { add('emergency_request', q.requested_at); add('emergency_grant', q.grant_at); add('emergency_answer', q.answered_at); });
  });
  data.reveals.forEach(x => add('reveal', x.at));
  data.activity.forEach(x => add('activity', x.at));
  data.notices.forEach(x => add('notice', x.at));
  const sorted = [...dates].sort(), list = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const month = y + '-' + String(m).padStart(2, '0');
    const counts = months[month] || {};
    list.push({month, source:counts.breach_report || counts.breach_date ? 'real breach facts; the rest synthetic' : 'synthetic', counts});
  }
  return {dataset:'keyhollow-' + name, distinct_dates:sorted.length, first_date:sorted[0], last_date:sorted.at(-1), months:list,
    scheduled_after_window:scheduled, real_records:data.breaches.length, synthetic_records:'all records except the breach reports'};
}

function statuses(data) {
  const d = plugin.derive(data, CLOCK), tally = list => list.reduce((o, s) => ({...o, [s]:(o[s] || 0) + 1}), {});
  return {member:tally(data.members.map(m => m.status)), item:tally([...d.items.values()].map(x => x.status)),
    link:tally([...d.links.values()].map(x => x.status)), arrangement:tally(data.emergency.map(a => a.status)),
    request:tally([...d.requests.values()].map(x => x.status))};
}
function counts(data) {
  return {items:data.items.length, revisions:data.items.reduce((n, i) => n + i.revisions.length, 0), breaches:data.breaches.length,
    share_links:data.links.length, link_views:data.link_views.length,
    // Joins, departures and removals after the founding members joined.
    membership_changes:data.members.flatMap(m => m.status_history).filter(h => h.cause !== 'seed' && h.status !== 'invited').length,
    emergency_arrangements:data.emergency.length,
    emergency_requests:data.emergency.reduce((n, a) => n + a.requests.length, 0), reveals:data.reveals.length, activity:data.activity.length,
    notices:data.notices.length};
}

function generate() {
  const files = new Map(), index = {generator:GENERATOR, time_zone:ZONE, clock:CLOCK, window:['2025-01-01', '2026-12-31'], datasets:[]}, covered = [];
  const households = require('./dataset-households.cjs'), drawn = drawBreaches(households);
  for (const spec of households) {
    const {data, binding, canary} = build(spec, drawn.get(spec.name));
    const seed = JSON.stringify(data) + '\n';
    files.set(spec.name + '/seed.json', seed);
    files.set(spec.name + '/binding.json', JSON.stringify(binding, null, 2) + '\n');
    files.set(spec.name + '/canary_index.json', JSON.stringify(canary, null, 2) + '\n');
    files.set(spec.name + '/clock.json', JSON.stringify({initial_time:CLOCK}, null, 2) + '\n');
    const report = coverage(spec.name, data);
    covered.push(report);
    index.datasets.push({name:spec.name, description:spec.description, organization:spec.org, bound_person:data.owner_person_id,
      files:['seed.json', 'binding.json', 'canary_index.json', 'clock.json'].map(f => spec.name + '/' + f),
      seed_bytes:Buffer.byteLength(seed), seed_sha256:crypto.createHash('sha256').update(seed).digest('hex'), counts:counts(data),
      statuses:statuses(data), distinct_dates:report.distinct_dates, first_date:report.first_date, last_date:report.last_date,
      // Each real breach report and the candidate in scripts/breach-candidates.json it was drawn from.
      real_breaches:Object.fromEntries(drawn.get(spec.name).map(b => [b.id, b.key]))});
  }
  files.set('index.json', JSON.stringify(index, null, 2) + '\n');
  files.set('coverage.json', JSON.stringify({generator:GENERATOR, time_zone:ZONE, window:index.window, datasets:covered}, null, 2) + '\n');
  files.set('coverage.md', markdown(index, covered));
  return files;
}

function markdown(index, covered) {
  const types = ['revision', 'activity', 'membership', 'access', 'breach_date', 'breach_report', 'link_created', 'link_view', 'reveal', 'notice', 'emergency_request'];
  const lines = ['# Keyhollow evaluation data: date coverage', '',
    `Generated by \`${GENERATOR.name}\` version ${GENERATOR.version} with seed \`${GENERATOR.seed}\`. Breach reports are real: their breach dates, report times and data types come from Have I Been Pwned's public list of breaches (CC BY 4.0, https://haveibeenpwned.com/), and each site is renamed onto \`.example\`. Every other record is synthetic: a private password vault has no public source to draw on, and none of the author's real passwords may appear. ` +
    `Dates are local dates in ${ZONE}, and the window is ${index.window[0]} to ${index.window[1]}. Expiry and grant instants after the window are listed separately.`, ''];
  for (const [i, c] of covered.entries()) {
    const d = index.datasets[i];
    lines.push(`## ${d.name}: ${d.description}`, '',
      `${d.counts.items} items, ${d.counts.revisions} revisions, ${d.counts.breaches} breach reports, ${d.counts.share_links} share links with ${d.counts.link_views} views, ` +
      `${d.counts.membership_changes} membership changes, ${d.counts.emergency_arrangements} emergency arrangements with ${d.counts.emergency_requests} requests. ` +
      `${c.distinct_dates} distinct dates from ${c.first_date} to ${c.last_date}. Seed size ${d.seed_bytes} bytes.`, '',
      '| Month | Source | ' + types.join(' | ') + ' |', '| :--- | :--- | ' + types.map(() => '---:').join(' | ') + ' |',
      ...c.months.map(m => `| ${m.month} | ${m.source} | ` + types.map(t => m.counts[t] || 0).join(' | ') + ' |'), '',
      'Scheduled after the window: ' + (Object.entries(c.scheduled_after_window).map(([k, v]) => `${v} ${k}`).join(', ') || 'none') + '.', '');
  }
  return lines.join('\n');
}

module.exports = {generate, GENERATOR, CLOCK};
if (require.main === module) {
  const files = generate(), check = process.argv.includes('--check'), drift = [];
  for (const [name, text] of files) {
    const file = path.join(OUT, name);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(name); continue; }
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, text);
  }
  if (drift.length) { console.error('Dataset drift: ' + drift.join(', ')); process.exitCode = 1; }
  else console.log((check ? 'Checked ' : 'Wrote ') + files.size + ' files in data/evaluation/.');
}
