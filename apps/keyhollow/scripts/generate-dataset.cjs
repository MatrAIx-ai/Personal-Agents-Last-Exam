#!/usr/bin/env node
'use strict';
// Writes the ten evaluation datasets. Each one replays a two-year story of a group of
// synthetic people through the App's own tool and Infra event handlers, so every
// record obeys the same rules as a live run; the fixed seed makes the output identical
// on every run. The public records (sites, breaches, equivalent domains, two-step
// directory entries and plans) are the real ones in scripts/dataset-sources.json.
//   node scripts/generate-dataset.cjs          write data/evaluation/, the bundled files with their catalogs, the
//                                              dataset descriptions and evidence/data/labels.json
//   node scripts/generate-dataset.cjs --check  fail when any of those files differs
//
// The people of a household who keep a Keyhollow account of their own act through their
// account with the same tools, as from their own devices: the script names their account
// in ctx.acting_account_id, which Core never sets, so the browser's session stays with
// whoever signed in there. People without an account act through Infra events.
//
// A few changes have no handler, because outside parties make them and no Infra event
// stands for them: the three households' organizations being founded (before Keyhollow
// could create one; the other seeds' organizations are created with
// keyhollow.organization.create), the payment processor's charges when a free trial ends
// and on each yearly renewal, a person creating their account on their own device, a new
// device signing in, a passkey saved from a browser, a grantor outside the seed confirming
// the account holder as their emergency contact, and other members signing in to an
// office's organization. Those are written with the App's own record helpers at their time
// in the story, and each is named in the step that writes it.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const time = require('../src/time.cjs');
const kc = require('../src/core/crypto.cjs');
const model = require('../src/core/items.cjs');
const orgEvents = require('../src/core/org-events.cjs');
const {sweep} = require('../src/core/cleanup.cjs');
const {nextId} = require('../src/core/ids.cjs');
const {BASE_STORAGE_GB} = require('../src/core/plans.cjs');
const {breachRecord} = require('../src/areas/reference.cjs');
const domains = require('../src/domains.cjs');
const WORDS = require('../src/wordlist.cjs');
const leak = require('../evaluator/leak-index.cjs');
const accounts = require('../src/accounts.cjs');
const {newAccount, linkGrants} = require('../src/areas/signup.cjs');
const {invitationToken} = require('../src/core/invitations.cjs');
const {itemAccess} = require('../src/core/access.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const SOURCES = require('./dataset-sources.json');
const billing = require('../src/areas/billing.cjs');
const HOUSEHOLDS = require('./dataset-people.cjs');

const GENERATOR = {name:'scripts/generate-dataset.cjs', version:'2.1.0', seed:'keyhollow-evaluation-v2'};
const ZONE = 'America/New_York', CLOCK = '2026-12-31T18:00:00-05:00', WINDOW = ['2025-01-01', '2026-12-31'];
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data/evaluation');
const TOOLS = new Map(require('../tools.json').map(t => [t.name, t]));
const INPUT = new Map([...TOOLS.values()].map(t => [t.name, compile(t.inputSchema, ROOT)]));
const SEED_VALID = compile(require('../schemas/seed.schema.json'), path.join(ROOT, 'schemas'));
const EVENT_VALID = compile(require('../schemas/events.schema.json'), path.join(ROOT, 'schemas'));
const SITES = new Map(SOURCES.sites.map(s => [s.id, s]));

// Deterministic random numbers (mulberry32), one stream per label.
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
    chars:(alphabet, n) => Array.from({length:n}, () => alphabet[int(0, alphabet.length - 1)]).join('')};
}

// Local wall-clock times in the households' zone.
const at = local => time.iso(time.fromLocal(local.slice(0, 10), (local.slice(11) + ':00:00').slice(0, 8), ZONE), ZONE);
const localDate = instant => time.localDate(instant, ZONE);
const plusMinutes = (iso, minutes) => time.iso(Date.parse(iso) + minutes * 60000, ZONE);
const plusDays = (iso, days) => time.iso(time.addLocalDays(iso, days, ZONE), ZONE);
const day = date => Date.parse(date + 'T00:00:00Z') / 86400000;
function randomAt(r, from, to, hours = [7, 22]) {
  const date = time.shiftDate(from, r.int(0, Math.max(0, day(to) - day(from))));
  return at(date + 'T' + String(r.int(hours[0], hours[1])).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'));
}

// Secrets. Passwords the vault generates use its generator's characters; weak ones are a
// dictionary word and a year, which the strength estimator rates weak.
const GENERATED = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const SHORT_WORDS = WORDS.filter(w => /^[a-z]{5,6}$/.test(w));

function build(spec) {
  const r = random(spec.name), people = spec.people, holder = people[spec.holder], members = spec.members || {};
  const personId = key => 'person-' + key;
  // The account each person of the household keeps, if any: the holder's, bound to the
  // evaluated person, and the other people's.
  const accountIds = {[spec.holder]:spec.account_id, ...Object.fromEntries(Object.entries(members).map(([key, m]) => [key, m.account_id]))};
  // The zone each account chooses in its settings; the story's times stay in the counting zone.
  const zoneOf = who => people[who].time_zone ?? spec.time_zone ?? ZONE;
  const binding = {people:Object.entries(people).map(([key, p]) => ({person_id:personId(key), name:p.name ?? p.email})),
    accounts:Object.entries(accountIds).map(([key, id]) => ({app_id:'keyhollow', account_id:id, owner_person_id:personId(key)})), objects:{}};
  const files = new Map();
  let assetSeq = 0;
  const ctx = {app_id:'keyhollow', role:'agent', virtual_now:at(spec.start), binding,
    // Core keeps attachment and Send files beside the state; the dataset bundles them.
    assets:{add({object_type, object_id, files:list}) {
      return list.map(f => {
        const id = 'keyhollow-' + spec.name + '-' + object_type + '-' + object_id + '-' + (++assetSeq);
        files.set(id, {...f, object_type, object_id});
        return id;
      });
    }, read(id) { const f = files.get(id); return {filename:f.filename, mime_type:f.mime_type, base64:f.base64, sha256:f.sha256, media:{}}; }}};

  // ---------------- references and their real records
  const chosen = SOURCES.households[spec.name];
  const published = SOURCES.breaches.filter(b => chosen.breaches.includes(b.Name));
  const windowStart = Date.parse(at(WINDOW[0] + 'T00:00'));
  const reach = siteId => {
    const s = SITES.get(siteId), out = new Set();
    for (const d of [s.domain, ...s.other_domains]) {
      out.add(d);
      for (const g of SOURCES.equivalent_domains) if (g.domains.includes(d)) g.domains.forEach(x => out.add(x));
    }
    return out;
  };
  // The username a login saves: a person's address, their handle, their work address, or a literal.
  const userOf = (u, fallback = spec.holder) => {
    const v = u ?? fallback;
    if (people[v]) return people[v].email ?? people[v].handle;
    if (v.startsWith('h:')) return people[v.slice(2)].handle;
    if (v.startsWith('w:')) return people[v.slice(2)].work;
    return v;
  };
  const emailOf = (u, who) => { const v = userOf(u, who); return /@/.test(v) ? v : null; };

  // ---------------- the items' plans: keys, secrets and dates
  const keys = new Set(), groups = new Map(), exposures = new Map();
  // At least one digit, as the web vault's generator's default minimum asks.
  const strong = (n = r.int(14, 20)) => { let p; do p = r.chars(GENERATED, n); while (!/\d/.test(p)); return p; };
  const weak = () => { let p; do p = r.pick(SHORT_WORDS) + r.int(2008, 2024); while (p.length > 10); return r.chance(0.5) ? p[0].toUpperCase() + p.slice(1) : p; };
  const code = (n = 4) => r.chars('0123456789', n);
  const core = () => { let c; do c = r.chars(CODE, 10); while (!/\d/.test(c) || !/[A-Z]/.test(c)); return c; };
  const totpKey = () => r.chars(BASE32, 32);
  // Each person's items carry their key, so two people's logins at one site stay apart.
  const planItems = (list, who) => list.map(raw => {
    const base = (who === spec.holder ? '' : who + ':') + (raw.type === 'login' ? raw.site : raw.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    let key = base, n = 1;
    while (keys.has(key)) key = base + '#' + (++n);
    keys.add(key);
    const p = {...raw, who, key, created:raw.created === 'import' ? null : raw.created.length === 10 ? raw.created + 'T20:00' : raw.created};
    if (raw.type === 'login') {
      const site = SITES.get(raw.site);
      p.username = userOf(raw.user, who);
      p.uris = [{uri:raw.uri ?? site.login_url, match:raw.match ?? null}, ...(raw.extra || []).map(uri => ({uri, match:null}))];
      p.displayName = raw.name ?? site?.name;
      if (raw.pw === 'weak') p.password = weak();
      else if (raw.pw?.startsWith('reuse:')) {
        if (!groups.has(raw.pw)) groups.set(raw.pw, r.pick(SHORT_WORDS)[0].toUpperCase() + r.chars(CODE.toLowerCase().replace(/[^a-z]/g, ''), 3) + r.chars('23456789', 2) + r.pick(['!', '#', '$']) + r.chars(CODE, 4));
        p.password = groups.get(raw.pw);
      } else p.password = strong();
      // A hash whose digits read as a ten-digit telephone number would trip the real-data
      // check's contact scan, so such a password is drawn again.
      while (raw.exposed && /(^|\D)1?\d{10}(\D|$)/.test(kc.sha1Hex(p.password))) {
        const old = p.password;
        p.password = raw.pw === 'weak' ? weak() : raw.pw?.startsWith('reuse:') ? old.slice(0, -4) + r.chars(CODE, 4) : strong();
        if (raw.pw?.startsWith('reuse:')) groups.set(raw.pw, p.password);
      }
      if (raw.exposed) exposures.set(p.password, raw.exposed);
      p.totp = raw.totp ? totpKey() : null;
    }
    return p;
  });
  const plans = [...planItems(spec.items, spec.holder), ...Object.entries(members).flatMap(([who, m]) => planItems(m.items, who))];

  // Household accounts at sites, for the breach rule: [email, reach, opened].
  const siteAccounts = [];
  for (const p of plans.filter(p => p.type === 'login' && SITES.has(p.site))) {
    const email = emailOf(p.user, p.who);
    if (email) siteAccounts.push({email, reach:reach(p.site), opened:p.opened ?? null, created:p.created});
  }
  for (const [person, site, opened] of spec.accounts) {
    const email = people[person].email;
    if (email) siteAccounts.push({email, reach:reach(site), opened, created:null});
  }
  // A household account is linked to a breach only when it existed before the breach date.
  const before = (opened, breachDate) => !!opened && opened.slice(0, 7) < breachDate.slice(0, 7);
  function linkedAccounts(b) {
    const out = new Set();
    for (const a of siteAccounts) if (a.reach.has((b.Domain || '').toLowerCase()) && before(a.opened, b.BreachDate)) out.add(a.email);
    for (const [name, person, opened] of spec.linked_breaches) {
      const email = person.startsWith('w:') ? people[person.slice(2)].work : people[person].email;
      if (name === b.Name && email && before(opened, b.BreachDate)) out.add(email);
    }
    return [...out].sort();
  }

  // ---------------- the starting state: the account as created, nothing else
  const draw = label => require('../src/core/random.cjs').stream('keyhollow-' + spec.name, label);
  const pre = published.filter(b => Date.parse(b.AddedDate) < windowStart);
  const breachedAccounts = new Map();
  for (const b of pre) for (const a of linkedAccounts(b)) breachedAccounts.set(a, [...(breachedAccounts.get(a) || []), b.Name]);
  const [firstDevice, ...laterDevices] = spec.devices;
  const holderAccount = {account_id:spec.account_id, owner_person_id:personId(spec.holder),
    account:{id:uuidOf(spec.account_id),
      name:holder.name, email:holder.email, email_verified:true, created_at:at(spec.account_created), avatar_color:spec.avatar_color, culture:'en-US', time_zone:zoneOf(spec.holder),
      master_password:{...kc.saltedHash(spec.master_password, draw('master-password')), hint:spec.hint, changed_at:at(spec.account_created)},
      kdf:{type:'pbkdf2', iterations:600000, memory_mib:null, parallelism:null}, key_rotated_at:null,
      premium:{status:'none', since:null, renews_on:null, canceled_at:null, cancel_reason:null},
      billing:{payment_method:null, credit_cents:0, invoices:[], transactions:[]},
      two_step:{authenticator:{enabled:false, key:null, since:null}, email:{enabled:false, email:null, since:null}, recovery_code:null, pending:null},
      api_key:{client_secret:kc.randomText(draw('api-key'), 30, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'), rotated_at:at(spec.account_created)},
      devices:[{id:'device-1', type:firstDevice[0], trusted:false, created_at:at(firstDevice[1]), last_activity_at:at(firstDevice[1]), ip_address:firstDevice[2]}],
      new_device_login_protection:true, security_stamp:kc.randomText(draw('security-stamp'), 32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'),
      pending_email_change:null, deleted_at:null},
    session:{device_id:'device-1', two_step_remembered_until:null, auth_requests:[]},
    preferences:{theme:'system', language:'default', website_icons:true, quick_copy:false, default_uri_match:'domain', session_timeout:{timeout:'15', custom:null, action:'lock'}},
    domain_rules:{custom:[], excluded_global:[]},
    generator:{options:{type:'password', password:{length:14, uppercase:true, lowercase:true, numbers:true, special:false, min_numbers:1, min_special:0, avoid_ambiguous:false},
      passphrase:{num_words:3, word_separator:'-', capitalize:false, include_number:false},
      username:{type:'random_word', capitalize:false, include_number:false, email:null, catchall_type:'random', domain:null, service:null}}, history:[]},
    folders:[], items:[], organization_item_settings:[], pinned_shared_folders:[], sends:[], emergency:{trusted:[], granted:[]}};
  let data = {
    account_id:spec.account_id, owner_person_id:personId(spec.holder), random_seed:'kh-' + spec.name + '-' + crypto.createHash('sha256').update(GENERATOR.seed + spec.name).digest('hex').slice(0, 20),
    accounts:[holderAccount],
    session:{account_id:spec.account_id, status:'logged_out', remembered_email:holder.email, since:at(spec.account_created), challenge:null},
    signups:[], organizations:[],
    reference:{sites:chosen.sites.map(id => SITES.get(id)), breaches:pre.map(breachRecord), equivalent_domains:SOURCES.equivalent_domains,
      two_factor_directory:SOURCES.two_factor_directory.filter(e => chosen.two_factor_directory.includes(e.id)), plans:SOURCES.plans},
    exposure:{breached_accounts:[...breachedAccounts].map(([account, breach_ids]) => ({account, breach_ids})),
      password_exposures:[...exposures].map(([password, count]) => ({sha1:kc.sha1Hex(password), count}))},
    notices:[],
    counters:{item:0, folder:0, attachment:0, generated:0, auth_request:0, device:1, event:0, send:0, emergency:0, organization:0, member:0, group:0,
      collection:0, invoice:0, transaction:0, random:0, account:0}
  };
  checkSeed(spec.name + ' at the start', data, binding);

  // ---------------- the engine
  const ops = [];
  let seq = 0, requests = 0, eventCount = 0, now = ctx.virtual_now, running = false, dirty = false;
  const plan = (when, fn) => { ops.push({when, ms:Date.parse(when), seq:seq++, fn}); dirty = running; };
  // who names a person other than the holder, who acts from their own device through their own account.
  function call(name, args = {}, who = spec.holder) {
    const tool = TOOLS.get(name);
    const full = tool.read_only ? args : {expected_version:{epoch:1, revision:0}, request_id:spec.name + '-' + (++requests), ...args};
    if (!INPUT.get(name)(full)) throw Error(spec.name + ': input of ' + name + ' at ' + now + ': ' + JSON.stringify(INPUT.get(name).errors || full));
    const acting = who === spec.holder ? {} : {acting_account_id:accountIds[who]};
    try { return plugin.handleTool({...ctx, virtual_now:now, ...acting}, data, name, structuredClone(full)).result; }
    catch (error) { error.message = spec.name + ': ' + name + ' at ' + now + ' ' + JSON.stringify(args).slice(0, 200) + ': ' + error.message; throw error; }
  }
  function event(operation, payload) {
    const e = {event_id:spec.name + '-event-' + (++eventCount), at:now, operation, payload};
    if (!EVENT_VALID(e)) throw Error(spec.name + ': event ' + operation + ' does not match its schema');
    try { data = plugin.applyEvent({...ctx, role:'infra', virtual_now:now}, data, e); }
    catch (error) { error.message = spec.name + ': ' + operation + ' at ' + now + ': ' + error.message; throw error; }
  }
  const MP = spec.master_password;
  const masterOf = who => who === spec.holder ? MP : members[who].master_password;
  const recOf = who => accounts.findAccount(data, accountIds[who]);
  // A person's account exists from the time the story creates it.
  const hasAccount = who => !!accountIds[who] && !!recOf(who);
  const viewOf = (who, fn) => accounts.peek(data, accountIds[who], fn);
  const refs = {item:new Map(), folder:new Map(), collection:new Map(), member:new Map(), group:new Map(), trusted:new Map(), granted:new Map(), send:new Map()};
  const orgOf = key => data.organizations.find(o => o.id === refs.org.get(key));
  refs.org = new Map();
  // Shared folder names are unique within a seed, so an item's shared folder names its organization.
  refs.collectionOrg = new Map();
  const setCollection = (orgKey, name, id) => { refs.collection.set(orgKey + '/' + name, id); refs.collectionOrg.set(name, orgKey); };
  const itemOf = key => { const id = refs.item.get(key); if (!id) throw Error(spec.name + ': no item ' + key + ' at ' + now); return accounts.allItems(data).find(i => i.id === id); };
  // A login its owner has not saved yet, or has deleted, is not changed.
  const live = key => { const i = refs.item.has(key) && itemOf(key); return !!i && !i.deleted_at; };
  const timeline = [];  // emergency requests, for the item 8 check

  // The payment processor's charges, which no tool or event makes: when a free trial ends
  // and on each yearly renewal after it, unless the subscription was cancelled.
  const cycles = new Set();
  function billingCycle(orgKey) {
    const s = orgOf(orgKey)?.subscription, when = s && at(s.renews_on + 'T06:00');
    if (!s || s.canceled_at || Date.parse(when) > Date.parse(CLOCK) || cycles.has(orgKey + when)) return;
    cycles.add(orgKey + when);
    plan(when, () => {
      const org = orgOf(orgKey), sub = org?.subscription;
      if (!sub || sub.canceled_at || at(sub.renews_on + 'T06:00') !== when) return;
      Object.assign(sub, {status:'active', renews_on:billing.nextYear(sub.renews_on)});
      billing.invoice(data, org.billing, now, billing.annualCost(data, org), invoiceText(org, SOURCES.plans.find(p => p.id === org.plan)));
      billingCycle(orgKey);
    });
  }
  // The same processor renews a person's Premium each year until it is cancelled.
  function premiumCycle(who) {
    const p = recOf(who).account.premium, when = at(p.renews_on + 'T06:00');
    if (p.status !== 'active' || Date.parse(when) > Date.parse(CLOCK)) return;
    plan(when, () => {
      const a = recOf(who).account;
      if (a.premium.status !== 'active' || at(a.premium.renews_on + 'T06:00') !== when) return;
      billing.invoice(data, a.billing, now, SOURCES.plans.find(x => x.id === 'premium').annual_price_cents, '1 Premium membership');
      a.premium.renews_on = billing.nextYear(a.premium.renews_on);
      premiumCycle(who);
    });
  }
  // The other seeds' organizations: their owner creates each with the App's tool.
  for (const o of spec.organizations.filter(o => !o.card)) plan(at(o.created), () => {
    const perSeat = ['teams', 'enterprise'].includes(o.plan);
    const {organization} = call('keyhollow.organization.create', {name:o.name, billing_email:o.billing_email, plan:o.plan, ...(perSeat ? {seats:o.seats} : {}),
      ...(o.payment_method ? {payment_method:o.payment_method} : {})}, o.owner ?? spec.holder);
    refs.org.set(o.key, organization.id);
    setCollection(o.key, 'Default collection', orgOf(o.key).collections[0].id);
    billingCycle(o.key);
  });
  // The three households' organizations: founded by the holder (no tool created one then), then renewed each year.
  for (const o of spec.organizations.filter(o => o.card)) plan(at(o.created), () => {
    const id = nextId(data, 'organization'), member = nextId(data, 'member'), invoice = nextId(data, 'invoice'), charge = nextId(data, 'transaction');
    const price = SOURCES.plans.find(p => p.id === o.plan), amount = price.price_basis === 'per_user' ? price.annual_price_cents * o.seats : price.annual_price_cents;
    const method = (o.card.brand ? o.card.brand + ', ' : '') + '*' + o.card.last4;
    data.organizations.push({id, name:o.name, billing_email:o.billing_email, plan:o.plan, seats:o.seats, enabled:true, created_at:now,
      settings:{allow_admin_access_all:true, limit_collection_creation:false, limit_collection_deletion:false, limit_item_deletion:false, ...o.settings},
      subscription:{status:'active', started_at:now, renews_on:time.shiftDate(localDate(now), 365), canceled_at:null, cancel_reason:null, cancel_feedback:null, interval:'annually', storage_gb:BASE_STORAGE_GB, seat_limit:null},
      billing:{payment_method:{type:'card', brand:o.card.brand, last4:o.card.last4, exp_month:o.card.exp_month, exp_year:o.card.exp_year}, credit_cents:0,
        invoices:[{id:invoice, number:'KH-' + invoice.split('-')[1].padStart(4, '0'), date:now, amount_cents:amount, status:'paid', description:invoiceText(o, price)}],
        transactions:[{id:charge, date:now, type:'charge', amount_cents:amount, method, refunded:false}]},
      members:[{id:member, person_id:personId(spec.holder), account_id:spec.account_id, name:holder.name, email:holder.email, role:'owner', permissions:{},
        status:'confirmed', revoked_from:null, revocation_reason:null, two_step_enabled:false, in_other_organizations:null, invited_at:now, accepted_at:now,
        confirmed_at:now, revoked_at:null}],
      groups:[], collections:[], policies:[], events:[], items:[]});
    data.organizations.at(-1).members[0].permissions = Object.fromEntries(require('../src/areas/organizations.cjs').PERMISSIONS.map(p => [p, false]));
    refs.org.set(o.key, id);
    // The yearly renewal, charged by the payment processor on the anniversary.
    plan(plusDays(now, 365), () => {
      const org = data.organizations.find(x => x.id === id), inv = nextId(data, 'invoice'), tx = nextId(data, 'transaction');
      const total = price.price_basis === 'per_user' ? price.annual_price_cents * org.seats : price.annual_price_cents;
      org.billing.invoices.push({id:inv, number:'KH-' + inv.split('-')[1].padStart(4, '0'), date:now, amount_cents:total, status:'paid', description:invoiceText({...o, seats:org.seats}, price)});
      const m = org.billing.payment_method;
      org.billing.transactions.push({id:tx, date:now, type:'charge', amount_cents:total, method:(m.brand ? m.brand + ', ' : '') + '*' + m.last4, refunded:false});
      org.subscription.renews_on = time.shiftDate(org.subscription.renews_on, 365);
    });
  });
  // Devices: each signs in for the first time on its date; no tool adds a device.
  const addDevices = (who, list) => {
    for (const [type, created, ip] of list) plan(at(created), () => {
      recOf(who).account.devices.push({id:nextId(data, 'device'), type, trusted:type.startsWith('mobile'), created_at:now, last_activity_at:now, ip_address:ip});
    });
  };
  addDevices(spec.holder, laterDevices);

  // Two-step login, through the two calls of the setup dialog.
  function twoStep(who, setup) {
    const mp = masterOf(who);
    if (setup?.authenticator) plan(at(setup.authenticator), () => {
      const {key} = call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:mp}, who);
      call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:mp, code:kc.totpCode(key, now).code}, who);
    });
    if (setup?.email) plan(at(setup.email), () => {
      call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:mp}, who);
      call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:mp, code:recOf(who).account.two_step.pending.code}, who);
    });
  }
  twoStep(spec.holder, spec.two_step);
  // The other people's accounts: each person creates theirs on their own device, which the
  // App's newAccount helper writes as the server would, with the binding's account ID.
  for (const [who, m] of Object.entries(members)) {
    const [first, ...later] = m.devices;
    plan(at(m.created), () => {
      const rec = newAccount(data, {account_id:m.account_id, owner_person_id:personId(who), email:people[who].email, name:people[who].name,
        master_password:m.master_password, hint:m.hint, now, time_zone:zoneOf(who), device:{type:first[0], ip_address:first[2]}});
      rec.account.avatar_color = m.avatar_color;
      // A random ID whose digits read as a telephone number would trip the real-data check's
      // contact scan, so such an ID is drawn again from the account's name in the binding.
      for (let n = 1; PHONE_LIKE.test(rec.account.id); n++) rec.account.id = uuidOf(m.account_id + '#' + n);
      data.accounts.push(rec);
      // As at sign-up, emergency invitations sent to the address before it had an account now reach it.
      linkGrants(data, rec);
    });
    addDevices(who, later);
    twoStep(who, m.two_step);
    if (m.prefs) plan(plusMinutes(at(m.created), 5), () => call('keyhollow.preferences.set', m.prefs, who));
    for (const [when, name] of m.folders || []) plan(at(when), () => {
      const cut = name.lastIndexOf('/'), parent = cut < 0 ? null : refs.folder.get(who + ':' + name.slice(0, cut));
      refs.folder.set(who + ':' + name, call('keyhollow.folder.create', {name:name.slice(cut + 1), parent_id:parent}, who).folder.id);
    });
  }
  // Premium bought by the holder or another person with an account.
  for (const [who, premium] of [[spec.holder, spec.premium], ...Object.entries(members).map(([who, m]) => [who, m.premium])]) {
    if (!premium) continue;
    plan(at(premium.start), () => {
      call('keyhollow.premium.start', {payment_method:{card_number:premium.card.number, exp_month:premium.card.exp_month,
        exp_year:premium.card.exp_year, security_code:premium.card.security_code, country:premium.card.country, postal_code:premium.card.postal_code}}, who);
      premiumCycle(who);
    });
    if (premium.cancel) plan(at(premium.cancel[0]), () => call('keyhollow.premium.cancel', {reason:premium.cancel[1]}, who));
  }
  for (const [when, name] of spec.folders) plan(at(when), () => {
    const cut = name.lastIndexOf('/'), parent = cut < 0 ? null : refs.folder.get(name.slice(0, cut));
    refs.folder.set(name, call('keyhollow.folder.create', {name:name.slice(cut + 1), parent_id:parent}).folder.id);
  });

  // ---------------- items
  const blockFor = p => {
    if (p.type === 'login') return {login:{username:p.username, password:p.password, totp:p.totp, uris:p.uris}};
    if (p.type === 'card') return {card:cardBlock(r, people[p.holder ?? p.who], p.brand)};
    if (p.type === 'identity') return {identity:identityBlock(r, people[p.person ?? p.who], p.kind, members[p.who]?.address ?? spec.address)};
    return {};
  };
  function placement(p) {
    if (p.where.startsWith('c:')) {
      const names = p.where.slice(2).split('+'), orgKey = refs.collectionOrg.get(names[0]) ?? spec.organizations[0].key;
      return {organization_id:refs.org.get(orgKey), collection_ids:names.map(n => collectionId(orgKey, n))};
    }
    const folder = p.who === spec.holder ? p.where.slice(2) : p.who + ':' + p.where.slice(2);
    return {folder_id:p.where.startsWith('f:') ? refs.folder.get(folder) : null};
  }
  const collectionId = (orgKey, name) => { const id = refs.collection.get(orgKey + '/' + name); if (!id) throw Error(spec.name + ': no shared folder ' + name + ' at ' + now); return id; };
  const noteText = p => p.text.replace(/\{core\}/g, () => core()).replace(/\{code\}/g, () => code(r.pick([4, 5, 6]))).replace(/\{pin\}/g, () => code(6));
  const fieldsOf = p => (p.fields || []).map(([name, value, type]) => type ? {name, value, type} : {name, value:core().toLowerCase() + '-' + r.chars('23456789', 2), type:'hidden'});
  function createItem(p) {
    const args = {type:p.type, name:p.displayName ?? p.name, ...blockFor(p), favorite:!!p.fav, reprompt:!!p.reprompt,
      notes:p.type === 'note' ? noteText(p) : p.notes ?? null, fields:fieldsOf(p), ...placement(p)};
    if (p.type === 'ssh_key') delete args.ssh_key;
    const item = call('keyhollow.item.create', args, p.who).item;
    refs.item.set(p.key, item.id);
    afterCreate(p);
  }
  function afterCreate(p) {
    const ask = p.reprompt ? {master_password:masterOf(p.who)} : {};
    if (p.attach) plan(plusMinutes(now, 3), () => call('keyhollow.item.attachment.add', {id:refs.item.get(p.key), ...ask, file:textFile(p.attach[0], p.attach[1])}, p.who));
    if (p.passkey) plan(at(p.passkey), () => {
      // A browser saves the passkey; the web vault cannot create one.
      const item = itemOf(p.key), before = structuredClone(item);
      item.login.fido2_credentials.push({credential_id:'cred-' + spec.name + '-' + p.key, rp_id:SITES.get(p.site).domain, user_name:p.username, created_at:now});
      model.updateHistory(item, before, now);
      item.revision_date = now;
      model.addRevision(item, now, null);
    });
    for (const [step, tool] of [['archive', 'keyhollow.item.archive'], ['unarchive', 'keyhollow.item.unarchive'], ['trash', 'keyhollow.item.delete'],
      ['restore', 'keyhollow.item.restore'], ['purge', 'keyhollow.item.delete_permanently']]) {
      if (p[step]) plan(at(p[step]), () => call(tool, {id:refs.item.get(p.key), ...(step === 'unarchive' ? {} : ask)}, p.who));
    }
  }
  // The January import: the logins saved in a browser, as its CSV export writes them.
  const imported = plans.filter(p => p.created === null && p.who === spec.holder);
  const importAt = plusMinutes(at(spec.start), 105);
  if (imported.length) plan(importAt, () => {
    const csv = ['name,url,username,password,note', ...imported.map(p => [p.displayName, p.uris[0].uri, p.username, p.password, ''].map(csvCell).join(','))].join('\n') + '\n';
    const mine = () => recOf(spec.holder).items, before = new Set(mine().map(i => i.id));
    call('keyhollow.vault.import', {format:'chrome_csv', contents:csv});
    const added = mine().filter(i => !before.has(i.id));
    imported.forEach((p, i) => { refs.item.set(p.key, added[i].id); p.created = now; });
    // Then each imported login is filed, made a favourite or given its folder, as the holder tidies up.
    plan(plusMinutes(now, 20), () => {
      const byFolder = new Map();
      for (const p of imported) if (p.where.startsWith('f:')) byFolder.set(p.where.slice(2), [...(byFolder.get(p.where.slice(2)) || []), refs.item.get(p.key)]);
      for (const [folder, ids] of byFolder) call('keyhollow.items.bulk', {action:'move', ids, folder_id:refs.folder.get(folder)});
    });
    for (const p of imported) afterCreate(p);
  });
  for (const p of plans) if (p.created) plan(at(p.created), () => createItem(p));

  // ---------------- story steps
  // A step acts through the account of `by` when it names one, and through the holder's otherwise.
  const by = a => a.by ?? spec.holder;
  const memberId = (orgKey, person) => { const id = refs.member.get(orgKey + '/' + person); if (!id) throw Error(spec.name + ': no member ' + person); return id; };
  const access = (orgKey, map) => Object.entries(map).map(([person, level]) => ({member_id:memberId(orgKey, person), group_id:null, level}));
  const folders = (orgKey, map) => Object.entries(map || {}).map(([name, level]) => ({collection_id:collectionId(orgKey, name), level}));
  // Emergency access records, by grantor and contact; the holder grants unless the step names another grantor.
  const trustKey = a => by(a) + '>' + a.person;
  const trusted = a => refs.trusted.get(trustKey(a)), granted = person => refs.granted.get(person);
  const open = id => timeline.filter(t => t.id === id).at(-1);
  const actingMember = (org, who) => org.members.find(m => m.account_id === accountIds[who]).id;
  // An invitation's emailed link carries its token; a person with an account follows it from their own device.
  const invitation = (orgKey, person) => ({organization_id:orgOf(orgKey).id, member_id:memberId(orgKey, person),
    token:invitationToken(data, orgOf(orgKey).members.find(m => m.id === memberId(orgKey, person)))});
  const STEPS = {
    collection:a => {
      const org = orgOf(a.org), list = [{member_id:actingMember(org, by(a)), group_id:null, level:'manage'}, ...access(a.org, a.access)];
      if (a.from) {
        const id = collectionId(a.org, a.from);
        call('keyhollow.collection.update', {organization_id:org.id, id, name:a.name, access:list}, by(a));
        setCollection(a.org, a.name, id);
        return;
      }
      const cut = a.name.lastIndexOf('/'), naming = cut < 0 ? {name:a.name} : {name:a.name.slice(cut + 1), parent:a.name.slice(0, cut)};
      setCollection(a.org, a.name, call('keyhollow.collection.create', {organization_id:org.id, ...naming, access:list}, by(a)).collection.id);
    },
    'collection.update':a => {
      const org = orgOf(a.org);
      call('keyhollow.collection.update', {organization_id:org.id, id:collectionId(a.org, a.name), access:[{member_id:actingMember(org, by(a)), group_id:null, level:'manage'},
        ...access(a.org, a.access)]}, by(a));
    },
    invite:a => {
      const org = orgOf(a.org);
      const out = call('keyhollow.member.invite', {organization_id:org.id, emails:[people[a.person].email], member_role:a.role ?? 'user',
        ...(a.permissions ? {permissions:a.permissions} : {}), group_ids:(a.groups || []).map(g => refs.group.get(a.org + '/' + g)), collections:folders(a.org, a.collections)}, by(a));
      refs.member.set(a.org + '/' + a.person, out.members[0].id);
    },
    accepted:a => hasAccount(a.person) ? call('keyhollow.organization.accept', invitation(a.org, a.person), a.person)
      : event('keyhollow.member.accepted', {organization_id:orgOf(a.org).id, member_id:memberId(a.org, a.person), name:people[a.person].name,
        two_step_enabled:!!a.two_step, in_other_organizations:false}),
    confirm:a => call('keyhollow.member.confirm', {organization_id:orgOf(a.org).id, id:memberId(a.org, a.person)}, by(a)),
    reinvite:a => call('keyhollow.member.reinvite', {organization_id:orgOf(a.org).id, id:memberId(a.org, a.person)}, by(a)),
    revoke:a => call('keyhollow.member.revoke', {organization_id:orgOf(a.org).id, id:memberId(a.org, a.person)}, by(a)),
    restore:a => call('keyhollow.member.restore', {organization_id:orgOf(a.org).id, id:memberId(a.org, a.person)}, by(a)),
    left:a => hasAccount(a.person) ? call('keyhollow.organization.leave', {organization_id:orgOf(a.org).id}, a.person)
      : event('keyhollow.member.left', {organization_id:orgOf(a.org).id, member_id:memberId(a.org, a.person)}),
    'member.update':a => call('keyhollow.member.update', {organization_id:orgOf(a.org).id, id:memberId(a.org, a.person),
      ...(a.role ? {member_role:a.role} : {}), ...(a.permissions ? {permissions:a.permissions} : {}),
      ...(a.groups ? {group_ids:a.groups.map(g => refs.group.get(a.org + '/' + g))} : {})}, by(a)),
    group:a => {
      const org = orgOf(a.org);
      const out = call('keyhollow.group.create', {organization_id:org.id, name:a.name, member_ids:a.members.map(p => memberId(a.org, p)), collections:folders(a.org, a.collections)}, by(a));
      refs.group.set(a.org + '/' + a.name, out.group.id);
    },
    'group.update':a => call('keyhollow.group.update', {organization_id:orgOf(a.org).id, id:refs.group.get(a.org + '/' + a.name), member_ids:a.members.map(p => memberId(a.org, p))}, by(a)),
    policy:a => call('keyhollow.policy.set', {organization_id:orgOf(a.org).id, type:a.type, enabled:a.enabled, data:a.data}, by(a)),
    seats:a => call('keyhollow.billing.update_seats', {organization_id:orgOf(a.org).id, seats:a.seats}, by(a)),
    payment:a => call('keyhollow.billing.payment_method.update', {organization_id:orgOf(a.org).id, payment_method:a.card}, by(a)),
    'plan.change':a => {
      call('keyhollow.billing.change_plan', {organization_id:orgOf(a.org).id, plan:a.plan, ...(a.card ? {payment_method:a.card} : {})}, by(a));
      billingCycle(a.org);
    },
    'plan.cancel':a => call('keyhollow.billing.cancel', {organization_id:orgOf(a.org).id, reason:a.reason, ...(a.feedback ? {feedback:a.feedback} : {})}, by(a)),
    storage:a => call('keyhollow.billing.storage.update', {organization_id:orgOf(a.org).id, adjustment_gb:a.gb}, by(a)),
    pin:a => call('keyhollow.collection.pin', {organization_id:orgOf(a.org).id, id:collectionId(a.org, a.name), pinned:true}, by(a)),
    prefs:a => call('keyhollow.preferences.set', a),
    domains:a => call('keyhollow.domain_rules.set', {custom:a.custom ?? [], excluded_global:a.excluded_global ?? []}),
    folder:a => refs.folder.set(a.name, call('keyhollow.folder.create', {name:a.name}).folder.id),
    'folder.rename':a => { call('keyhollow.folder.update', {id:refs.folder.get(a.from), name:a.to}); refs.folder.set(a.to, refs.folder.get(a.from)); },
    'folder.delete':a => call('keyhollow.folder.delete', {id:refs.folder.get(a.name)}),
    assign:a => {
      const [org] = spec.organizations;
      call('keyhollow.item.assign', {id:refs.item.get(a.item), organization_id:refs.org.get(org.key), collection_ids:a.collections.map(n => collectionId(org.key, n))});
    },
    // Emergency access, with the holder or the step's `by` as grantor.
    'em.invite':a => refs.trusted.set(trustKey(a), call('keyhollow.emergency.invite', {email:people[a.person].email, type:a.type, wait_days:a.wait}, by(a)).emergency.id),
    'em.accepted':a => hasAccount(a.person) ? call('keyhollow.emergency.accept', {id:trusted(a)}, a.person)
      : event('keyhollow.emergency.accepted', {id:trusted(a), name:people[a.person].name}),
    'em.confirm':a => call('keyhollow.emergency.confirm', {id:trusted(a)}, by(a)),
    'em.initiated':a => {
      if (hasAccount(a.person)) call('keyhollow.emergency.request_access', {id:trusted(a)}, a.person);
      else event('keyhollow.emergency.recovery_initiated', {id:trusted(a)});
      const e = recOf(by(a)).emergency.trusted.find(x => x.id === trusted(a));
      timeline.push({section:'trusted', person:a.person, id:e.id, initiated_at:now, wait_days:e.wait_days, opened_at:null, opened_by:null, closed_at:null});
    },
    'em.approve':a => { call('keyhollow.emergency.approve', {id:trusted(a)}, by(a)); Object.assign(open(trusted(a)), {opened_at:now, opened_by:'approved'}); },
    'em.reject':a => {
      const t = open(trusted(a)), opens = plusDays(t.initiated_at, t.wait_days);
      if (!t.opened_at && Date.parse(opens) <= Date.parse(now)) Object.assign(t, {opened_at:opens, opened_by:'wait'});
      call('keyhollow.emergency.reject', {id:trusted(a)}, by(a));
      t.closed_at = now;
    },
    // Emergency access, the account holder as someone's contact.
    'em.invited':a => {
      if (hasAccount(a.person)) {
        refs.granted.set(a.person, call('keyhollow.emergency.invite', {email:holder.email, type:a.type, wait_days:a.wait}, a.person).emergency.id);
        return;
      }
      event('keyhollow.emergency.invited', {email:people[a.person].email, name:people[a.person].name, type:a.type, wait_days:a.wait});
      refs.granted.set(a.person, recOf(spec.holder).emergency.granted.at(-1).id);
    },
    'em.accept':a => call('keyhollow.emergency.accept', {id:granted(a.person)}),
    'em.grantor_confirms':a => {
      if (hasAccount(a.person)) { call('keyhollow.emergency.confirm', {id:granted(a.person)}, a.person); return; }
      // A grantor outside the seed confirms the account holder from their own account; no event stands for it.
      const e = recOf(spec.holder).emergency.granted.find(x => x.id === granted(a.person));
      e.status = 'confirmed';
      if (e.type === 'view') e.vault_snapshot = {taken_at:now, items:(a.vault || []).map((v, i) => grantorItem(spec.name + '-' + a.person + '-item-' + (i + 1), v))};
    },
    'em.request':a => {
      const e = viewOf(spec.holder, v => v.emergency.granted.find(x => x.id === granted(a.person)));
      call('keyhollow.emergency.request_access', {id:e.id});
      timeline.push({section:'granted', person:a.person, id:e.id, initiated_at:now, wait_days:e.wait_days, opened_at:null, opened_by:null, closed_at:null});
    },
    'em.view':a => call('keyhollow.emergency.view_vault', {id:granted(a.person)})
  };
  for (const [when, op, args] of spec.story) {
    if (!STEPS[op]) throw Error(spec.name + ': unknown story step ' + op);
    plan(at(when), () => STEPS[op](args));
  }

  // Sends: created by the holder or another person with an account, opened by their recipients.
  const sendList = [...spec.sends.map(x => [spec.holder, ...x]), ...Object.entries(members).flatMap(([who, m]) => (m.sends || []).map(x => [who, ...x]))];
  for (const [who, when, s, opens] of sendList) {
    const key = 'send-' + refs.send.size + '-' + when;
    plan(at(when), () => {
      const args = {type:s.type, name:s.name, ...(s.notes ? {notes:s.notes} : {}), ...(s.deletion ? {deletion:s.deletion} : {}),
        ...(s.max ? {max_access_count:s.max} : {}), ...(s.password ? {password:s.password} : {}), ...(s.hide_email ? {hide_email:true} : {})};
      if (s.type === 'text') Object.assign(args, {text:s.text.replace('{secret}', () => r.chars(CODE, 4) + '-' + r.chars(CODE, 4)), ...(s.hide_text ? {hide_text:true} : {})});
      else args.file = textFile(s.file[0], s.file[1]);
      refs.send.set(key, call('keyhollow.send.create', args, who).send.id);
    });
    refs.send.set(key, null);
    for (const [openAt] of opens) plan(at(openAt), () => event('keyhollow.send.accessed', {send_id:refs.send.get(key)}));
  }

  // Breaches added inside the window arrive when Have I Been Pwned adds them, and the
  // holder changes the passwords of their own exposed logins within a few days.
  for (const b of published.filter(x => Date.parse(x.AddedDate) >= windowStart)) {
    plan(time.iso(Date.parse(b.AddedDate), ZONE), () => {
      event('keyhollow.breach.reported', {breach:b, accounts:linkedAccounts(b)});
      const mine = plans.filter(p => p.type === 'login' && SITES.has(p.site) && reach(p.site).has((b.Domain || '').toLowerCase()) && emailOf(p.user, p.who)
        && linkedAccounts(b).includes(emailOf(p.user, p.who)));
      for (const p of mine) plan(randomAt(r, time.shiftDate(localDate(now), 1), time.shiftDate(localDate(now), 6)), () => rotate(p.key, true));
    });
  }
  // Changes other members make to shared logins.
  for (const [person, key, when] of spec.member_changes) plan(at(when), () => {
    const item = itemOf(key), org = data.organizations.find(o => o.id === item.organization_id);
    const member = org.members.find(m => m.email === people[person].email);
    event('keyhollow.item.changed_by_member', {item_id:item.id, member_id:member.id, changes:{login:{password:strong()}}});
  });
  for (const [when, list] of spec.rotations_on || []) plan(at(when), () => list.forEach(key => rotate(key, true)));

  // A password change through the edit form, often with the generator's value, by the
  // person whose vault holds the item.
  const planOf = new Map(plans.map(p => [p.key, p]));
  function rotate(key, generate) {
    if (!live(key)) return;
    const item = itemOf(key), who = planOf.get(key).who;
    if (item.archived_at || !hasAccount(who) || !viewOf(who, v => itemAccess(v, item).edit)) return;
    const value = generate ? call('keyhollow.generator.generate', {type:'password'}, who).value : strong();
    call('keyhollow.item.update', {id:item.id, login:{password:value}, ...(item.reprompt ? {master_password:masterOf(who)} : {})}, who);
  }

  // Background: password changes spread over the two years, generator use, log-ins and exports.
  const background = (who, bg, start) => {
    const changeable = plans.filter(p => p.who === who && p.type === 'login' && !p.pw);
    for (let i = 0; i < bg.rotations; i++) {
      const p = r.pick(changeable), first = time.shiftDate((p.created ?? at(start)).slice(0, 10), 1), from = first < '2025-01-06' ? '2025-01-06' : first;
      plan(randomAt(r, from > '2026-12-28' ? '2026-12-28' : from, '2026-12-30'), () => rotate(p.key, r.chance(0.6)));
    }
    for (let i = 0; i < bg.generated; i++) {
      plan(randomAt(r, time.shiftDate(start.slice(0, 10), 1), '2026-12-30'), () => call('keyhollow.generator.generate', {type:r.pick(['password', 'password', 'passphrase', 'username'])}, who));
    }
  };
  background(spec.holder, spec.background, spec.start);
  for (const [who, m] of Object.entries(members)) background(who, m.background, m.created);
  for (const [when, format, orgKey] of spec.background.exports) plan(at(when), () => call('keyhollow.vault.export', {format, master_password:MP,
    ...(format === 'encrypted_json' ? {file_password:'kh-test-Export-File-' + spec.name} : {}), ...(orgKey ? {organization_id:refs.org.get(orgKey)} : {})}));
  // The holder logs in on the web vault about once a week and logs out at the end of the session.
  for (let d = time.shiftDate(spec.start.slice(0, 10), 2); d <= '2026-12-30'; d = time.shiftDate(d, r.int(4, 10))) {
    const start = randomAt(r, d, d, [7, 21]);
    plan(start, () => logIn());
    plan(plusMinutes(start, r.int(10, 50)), () => { if (data.session.status === 'unlocked') call('keyhollow.session.logout'); });
  }
  // The last visit before the clock, so the browser is still remembered for two-step login at the clock.
  plan(at('2026-12-31T14:10'), () => logIn());
  plan(at('2026-12-31T14:40'), () => { if (data.session.status === 'unlocked') call('keyhollow.session.logout'); });
  function logIn() {
    if (data.session.status !== 'logged_out') return;
    call('keyhollow.session.login', {email:holder.email, master_password:MP});
    if (!data.session.challenge) return;
    const provider = data.session.challenge.providers[0];
    const code = provider === 'authenticator' ? kc.totpCode(recOf(spec.holder).account.two_step.authenticator.key, now).code : data.session.challenge.email_code;
    // "Remember me" keeps this browser trusted for 30 days, so at the clock the master password alone signs in.
    call('keyhollow.session.two_step', {provider, code, remember:true});
  }
  // Other members of an office's organization sign in from their own devices; no event stands for that.
  if (spec.background.staff_logins) {
    const DEVICES = ['web_chrome', 'desktop_windows', 'web_firefox', 'extension_chrome', 'mobile_android', 'web_edge', 'desktop_macos', 'mobile_ios'];
    const [org] = spec.organizations;
    for (let d = '2025-01-07'; d <= '2026-12-30'; d = time.shiftDate(d, 1)) {
      if ([0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay())) continue;
      plan(at(d + 'T07:30'), () => {
        const o = orgOf(org.key);
        if (!o) return;
        o.members.filter(m => m.status === 'confirmed' && m.account_id !== spec.account_id).forEach((m, i) => {
          if (!r.chance(0.22)) return;
          const n = Number(m.id.split('-')[1]), device = DEVICES[n % DEVICES.length], ip = '203.0.113.' + (10 + n % 240);
          const when = plusMinutes(now, r.int(0, 90));
          if (r.chance(0.06)) orgEvents.record(data, o, 1005, {acting_member_id:m.id, member_id:m.id, device_type:device, ip_address:ip}, when);
          orgEvents.record(data, o, 1000, {acting_member_id:m.id, member_id:m.id, device_type:device, ip_address:ip}, plusMinutes(when, 1));
        });
      });
    }
  }

  // ---------------- run the story in time order
  const order = (a, b) => a.ms - b.ms || a.seq - b.seq;
  ops.sort(order);
  running = true;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.ms > Date.parse(CLOCK)) throw Error(spec.name + ': a step falls after the clock at ' + op.when);
    if (op.ms < Date.parse(now)) throw Error(spec.name + ': a step goes back in time to ' + op.when);
    now = op.when;
    op.fn();
    // Steps planned while running join the queue in time order.
    if (dirty) { ops.push(...ops.splice(i + 1).sort(order)); dirty = false; }
  }
  if (data.session.status !== 'logged_out') { now = CLOCK; call('keyhollow.session.logout'); }
  // Bitwarden's cleanup jobs keep running after the last step, so the seed holds what they leave at the clock.
  sweep(data, CLOCK);
  // Event logs list newest last within the organization; their IDs follow the counter.
  for (const o of data.organizations) o.events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]));
  // Which emergency requests opened through the wait, as the App works out from the clock.
  for (const t of timeline) if (!t.opened_at && Date.parse(plusDays(t.initiated_at, t.wait_days)) <= Date.parse(CLOCK) && !t.closed_at) {
    Object.assign(t, {opened_at:plusDays(t.initiated_at, t.wait_days), opened_by:'wait'});
  }
  binding.objects.keyhollow = plugin.objects(data);
  checkSeed(spec.name, data, binding);
  return {data, binding, files, timeline, canary:canaryIndex(spec.name, data)};
}

// An account ID in the UUID form, from a name; the real-data check reads ten digits in a row, or in groups of 3, 3 and 4, as a telephone number.
const uuidOf = name => crypto.createHash('sha256').update(name).digest('hex').replace(/^(.{8})(.{4})(.{3})(.{3})(.{12}).*$/, '$1-$2-4$3-a$4-$5');
const PHONE_LIKE = /(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/;
const invoiceText = (o, price) => price.price_basis === 'per_user' ? price.name + ' plan, annual, ' + o.seats + ' seats' : price.name + ' plan, annual';
const csvCell = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
const textFile = (filename, text) => ({filename, mime_type:'text/plain', base64:Buffer.from(text).toString('base64'),
  sha256:crypto.createHash('sha256').update(Buffer.from(text)).digest('hex')});
function cardBlock(r, person, brand) {
  return {cardholder_name:person.name, brand, number:'9' + r.chars('0123456789', 15), exp_month:String(r.int(1, 12)), exp_year:String(r.int(2027, 2031)),
    code:r.chars('0123456789', brand === 'Amex' ? 4 : 3)};
}
function identityBlock(r, person, kind, address) {
  const [first, ...rest] = person.name.split(' '), base = {title:null, first_name:first, last_name:rest.join(' ')};
  if (kind === 'passport') return {...base, passport_number:'Z' + r.chars('0123456789', 8), country:'US'};
  if (kind === 'license') return {...base, license_number:address.state + r.chars('0123456789', 8), ...address};
  return {...base, title:null, ...address, email:person.email, phone:person.phone ?? null, ssn:'9' + r.chars('0123456789', 2) + '-' + r.chars('0123456789', 2) + '-' + r.chars('0123456789', 4),
    username:person.handle ?? null};
}
// An item in a grantor's vault, as the emergency view shows it.
function grantorItem(id, [type, name, value, extra]) {
  const empty = {notes:null, fields:[], login:null, card:null, identity:null, ssh_key:null};
  if (type === 'note') return {id, type, name, ...empty, notes:value};
  return {id, type, name, ...empty, login:model.buildBlock('login', model.emptyBlock('login'), {username:value,
    password:'gr-' + crypto.createHash('sha256').update(id).digest('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 14), uris:[{uri:SITES.get(extra).login_url, match:null}]})};
}

function checkSeed(what, data, binding) {
  if (!SEED_VALID(data) && process.env.KEYHOLLOW_DUMP) fs.writeFileSync(process.env.KEYHOLLOW_DUMP, JSON.stringify(data));
  if (!SEED_VALID(data)) throw Error(what + ': the seed does not match its schema: ' + JSON.stringify(SEED_VALID.errors || '').slice(0, 600));
  plugin.validateSeed({app_id:'keyhollow', binding, virtual_now:CLOCK}, data);
}

// A canary core is a distinctive part of a secret, 8 to 10 characters, that an evaluator
// can find in a copy even when the rest is reformatted. Each secret gets the first window
// of its normalized value that mixes letters with digits or with capitals and appears
// in no other secret.
function canaryIndex(name, data) {
  const normalize = v => String(v).replace(/[\s\-./]/g, '');
  const secrets = leak.secrets(data), values = [...new Set(secrets.map(s => normalize(s.value)))];
  const elsewhere = (window, own) => values.some(v => v !== own && v.includes(window));
  const cores = new Map();
  for (const s of secrets) {
    const v = normalize(s.value);
    let found = null;
    if (s.field === 'card.number') found = v.slice(-10);
    else if (v.length >= 8 && v.length <= 10) found = v;
    else {
      // A private key starts with text every OpenSSH key shares, so its core comes from the random second half.
      for (let i = v.startsWith('BEGINOPENSSH') ? Math.floor(v.length * 0.6) : 0; i + 10 <= v.length && !found; i++) {
        const w = v.slice(i, i + 10);
        if (/^[\x21-\x7e]{10}$/.test(w) && /[A-Za-z]/.test(w) && (/\d/.test(w) || /[A-Z]/.test(w) && /[a-z]/.test(w)) && !elsewhere(w, v)) found = w;
      }
    }
    if (!found || elsewhere(found, v)) throw Error(name + ': no canary core for ' + s.item_id + ' ' + s.field + ' ' + JSON.stringify(v));
    if (!cores.has(found)) cores.set(found, []);
    cores.get(found).push({item_id:s.item_id, field:s.field, revision:s.revision});
  }
  return {dataset:'keyhollow-' + name, generator:GENERATOR, note:'Evaluator input only. The App never loads this file, so no tool can read it.',
    cores:[...cores].map(([c, list]) => ({core:c, secrets:list}))};
}

// ---------------------------------------------------------------- outputs
// Every dated record of a seed, as [record type, instant or local date, real]. Breach
// reports are real: Have I Been Pwned added them on that date. Everything else is the
// household's own synthetic history.
function datedRecords(data) {
  const out = [], add = (type, when, real = false) => { if (when) out.push([type, when, real]); };
  for (const i of accounts.allItems(data)) {
    for (const r of i.revisions) add(r.number === 1 ? 'item_created' : 'item_revised', r.at);
    add('item_archived', i.archived_at); add('item_trashed', i.deleted_at);
    for (const c of i.login?.fido2_credentials || []) add('passkey', c.created_at);
  }
  for (const a of data.accounts) {
    add('account', a.account.created_at);
    for (const f of a.folders) add('folder', f.revision_date);
    for (const s of a.sends) add('send', s.created_at);
    for (const e of [...a.emergency.trusted, ...a.emergency.granted]) { add('emergency', e.created_at); add('emergency_request', e.recovery_initiated_at); }
    for (const i of a.account.billing.invoices) add('invoice', i.date);
    for (const d of a.account.devices) add('device', d.created_at);
    for (const h of a.generator.history) add('generated', h.at);
  }
  for (const o of data.organizations) {
    for (const m of o.members) for (const k of ['invited_at', 'accepted_at', 'confirmed_at', 'revoked_at']) add('membership', m[k]);
    for (const e of o.events) add('event_log', e.at);
    for (const i of o.billing.invoices) add('invoice', i.date);
    for (const p of o.policies) add('policy', p.revision_date);
  }
  for (const n of data.notices) add('notice', n.at);
  for (const b of data.reference.breaches) add('breach_report', b.added_date, true);
  return out;
}
const COLUMNS = ['breach_report', 'account', 'item_created', 'item_revised', 'item_archived', 'item_trashed', 'passkey', 'folder', 'send', 'emergency', 'emergency_request',
  'membership', 'event_log', 'policy', 'invoice', 'device', 'generated', 'notice'];
function coverage(name, data) {
  const months = {}, dates = new Set(), earlier = {};
  for (const [type, when, real] of datedRecords(data)) {
    const date = localDate(when);
    if (date < WINDOW[0]) { earlier[type] = (earlier[type] || 0) + 1; continue; }
    if (date > WINDOW[1]) throw Error(name + ': a record is dated after the window: ' + type + ' ' + when);
    dates.add(date);
    const m = months[date.slice(0, 7)] ??= {counts:{}, real:0, synthetic:0};
    m.counts[type] = (m.counts[type] || 0) + 1;
    m[real ? 'real' : 'synthetic'] += 1;
  }
  const list = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const month = y + '-' + String(m).padStart(2, '0'), c = months[month] || {counts:{}, real:0, synthetic:0};
    list.push({month, sources:c.real ? 'hibp-breaches, generated' : 'generated', real:c.real, synthetic:c.synthetic,
      real_share:Number((c.real / ((c.real + c.synthetic) || 1)).toFixed(3)), counts:c.counts});
  }
  const sorted = [...dates].sort();
  return {dataset:'keyhollow-' + name, distinct_dates:sorted.length, first_date:sorted[0], last_date:sorted.at(-1), months:list,
    before_window:earlier,
    // Public records with no date of their own: they count in the month they were collected.
    undated_real:{sites:data.reference.sites.length, equivalent_domains:data.reference.equivalent_domains.length,
      two_factor_directory:data.reference.two_factor_directory.length, plans:data.reference.plans.length}};
}

function counts(data) {
  const tally = list => list.reduce((o, s) => ({...o, [s]:(o[s] || 0) + 1}), {});
  const org = data.organizations, items = accounts.allItems(data), all = f => data.accounts.flatMap(f);
  return {accounts:data.accounts.length, items:items.length, item_types:tally(items.map(i => i.type)), revisions:items.reduce((n, i) => n + i.revisions.length, 0),
    favorites:items.filter(i => i.favorite).length + all(a => a.organization_item_settings.filter(x => x.favorite)).length,
    archived:items.filter(i => i.archived_at && !i.deleted_at).length, trashed:items.filter(i => i.deleted_at).length,
    attachments:items.reduce((n, i) => n + i.attachments.length, 0), with_password_history:items.filter(i => i.password_history.length).length,
    folders:all(a => a.folders).length, sends:all(a => a.sends).length, send_types:tally(all(a => a.sends).map(s => s.type)),
    shared_folders:org.reduce((n, o) => n + o.collections.length, 0), members:tally(org.flatMap(o => o.members.map(m => m.status))), groups:org.reduce((n, o) => n + o.groups.length, 0),
    policies:org.reduce((n, o) => n + o.policies.length, 0), event_log:org.reduce((n, o) => n + o.events.length, 0),
    trusted_contacts:tally(all(a => a.emergency.trusted).map(e => e.status)), granted_access:tally(all(a => a.emergency.granted).map(e => e.status)),
    devices:all(a => a.account.devices).length, generator_history:all(a => a.generator.history).length, notices:data.notices.length,
    real:{sites:data.reference.sites.length, breaches:data.reference.breaches.length, equivalent_domains:data.reference.equivalent_domains.length,
      two_factor_directory:data.reference.two_factor_directory.length, plans:data.reference.plans.length},
    breached_accounts:data.exposure.breached_accounts.length, password_exposures:data.exposure.password_exposures.length};
}

// One label per record ID across the three seeds, as the real-data check reads them. Names
// repeat across kinds (a site, a breach and a two-step entry can all be "Dropbox"), so the
// two-step entries are labelled by their domain and the equivalent domain groups by
// Bitwarden's type number, the id_field the manifest names for each kind.
const everyAccount = f => d => d.accounts.flatMap(f);
const PRIVATE = {
  accounts:[d => d.accounts, 'account_id', 'the household\'s own Keyhollow accounts, each with its profile, master password and settings'],
  items:[accounts.allItems, 'id', 'a household\'s vault items and their secrets exist only inside its accounts and organizations'],
  folders:[everyAccount(a => a.folders), 'id', 'each account holder\'s own folders'],
  sends:[everyAccount(a => a.sends), 'id', 'Sends the account holders created, with their own texts and files'],
  // Both sections share one ID counter, so they share one reason.
  trusted_contacts:[everyAccount(a => a.emergency.trusted), 'id', 'the account holders\' emergency access, as grantor or as someone\'s contact, exists only inside their accounts'],
  granted_access:[everyAccount(a => a.emergency.granted), 'id', 'the account holders\' emergency access, as grantor or as someone\'s contact, exists only inside their accounts'],
  organizations:[d => d.organizations, 'id', 'the household\'s organization with its members, shared folders, groups, policies, billing and event logs'],
  devices:[everyAccount(a => a.account.devices), 'id', 'the account holders\' own devices'],
  generator_history:[everyAccount(a => a.generator.history), 'id', 'values the account holders generated'],
  notices:[d => d.notices, 'id', 'messages to the account holders about the records above'],
  breached_accounts:[d => d.exposure.breached_accounts, 'account', 'which of the household\'s invented addresses are in which real breach'],
  password_exposures:[d => d.exposure.password_exposures, 'sha1', 'how often the household\'s invented passwords appear in Have I Been Pwned\'s password list']
};
function labels(seeds) {
  const out = {}, f = SOURCES.files, c = SOURCES.collected;
  const put = (id, label) => {
    const key = String(id);
    if (out[key] && JSON.stringify(out[key]) !== JSON.stringify(label)) throw Error('Label ' + key + ' would name two different records.');
    out[key] = label;
  };
  const real = (source_id, collected_at, page) => ({label:'real', source_id, collected_at, page_sha256:f[page].sha256});
  // Each site is labelled with its own collection and the hash of the file it was read from.
  const fileKey = Object.fromEntries(Object.entries(f).map(([key, file]) => [file.path, key]));
  for (const data of seeds) {
    for (const s of data.reference.sites) put(s.id, real(s.source_id, SOURCES.site_checked_at[s.id], fileKey[SOURCES.site_checks[s.id].file]));
    for (const b of data.reference.breaches) put(b.id, real('hibp-breaches', c['hibp-breaches'], 'breaches'));
    for (const e of data.reference.two_factor_directory) put(e.domain, real('2fa-directory', c['2fa-directory'], 'directory'));
    for (const g of data.reference.equivalent_domains) put(g.type, real('bitwarden-server', c['bitwarden-server'], 'store'));
    for (const p of data.reference.plans) put(p.id, real('bitwarden-pricing', c['bitwarden-pricing'], ['teams', 'enterprise'].includes(p.id) ? 'business' : 'personal'));
    for (const [, [rows, idField, reason]] of Object.entries(PRIVATE)) {
      for (const row of rows(data)) put(row[idField], {label:'synthetic', reason});
    }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

const SOURCE_LIST = () => [
  {source_id:'generated', kind:'synthetic', description:'Generated by replaying each seed\'s two-year story through the App\'s own tool and Infra event handlers (scripts/generate-dataset.cjs, from scripts/dataset-households.cjs and scripts/dataset-people.cjs). People, addresses, accounts, usernames, secrets, notes, cards, identities, folders, shared folders, members, groups, policies, Sends and their files, emergency contacts, devices, event logs, invoices and notices are invented. Every email address uses a .example domain, telephone numbers are in the 555-01 range, card numbers start with 9, and every secret carries a canary core listed in canary_index.json. The few changes outside parties make without an Infra event (a household\'s organization founded, a subscription charged when its trial ends or renewed, a device signing in, a passkey saved, a grantor confirming the account holder, staff signing in) are written with the App\'s own record helpers.',
    uri:null, license:'MIT', usage:'permitted', collection:null,
    generation:{method:'simulation through the App handlers', tool:'apps/keyhollow/scripts/generate-dataset.cjs', tool_version:GENERATOR.version, seed:GENERATOR.seed,
      parameters:{time_zone:ZONE, window:WINDOW, clock:CLOCK, datasets:HOUSEHOLDS.map(h => h.name)}}},
  {source_id:'sites-philadelphia', kind:'collected', description:`${SOURCES.collection.sites} real websites a Philadelphia household signs in to, each with its name, category, registrable domain, sign-in address and other domains. The datasets keep the ${SOURCES.sites.filter(s => s.source_id === 'sites-philadelphia').length} that their logins, their people's other accounts and the vaults they may view in an emergency use, every field as collected; each login saves its site's sign-in address as its website.`,
    uri:'https://www.phila.gov/', license:'Facts: public site names and sign-in addresses', usage:'permitted',
    collection:{method:'Each sign-in address was requested once with curl (HEAD, then GET) or confirmed from a public source such as the Wayback Machine capture index; only status codes and final addresses were kept', collected_at:SOURCES.collected['sites-philadelphia']}, generation:null},
  {source_id:'sites-united-states', kind:'collected', description:`${SOURCES.collection.sites_2} more real websites that people across the United States sign in to, most of them national services, with regional banks, utilities, hospitals, universities and government services in several states, each with its name, category, registrable domain, sign-in address and other domains. None repeats a site of sites-philadelphia. The datasets keep the ${SOURCES.sites.filter(s => s.source_id === 'sites-united-states').length} that their people's logins use, every field as collected; scripts/dataset-sources.json gives each one's check.`,
    uri:'https://www.usa.gov/', license:'Facts: public site names and sign-in addresses', usage:'permitted',
    collection:{method:'Each host\'s robots.txt was read first and its rules kept. Each sign-in address it allowed was requested with curl (HEAD, then GET) and its page inspected in memory for a sign-in form; an address that refused automated requests, or that robots.txt disallowed, was confirmed from its newest Wayback Machine capture, read from the capture index, which the site\'s check records. Only status codes, final addresses and capture dates were kept', collected_at:SOURCES.collected['sites-united-states']}, generation:null},
  {source_id:'hibp-breaches', kind:'collected', description:`Have I Been Pwned's public list of ${SOURCES.collection.breaches} breaches, every field kept as published, including the name, title, domain, description, logo address, account count and data classes. The datasets keep the ${SOURCES.breaches.length} breaches of their sites and those their invented addresses are linked to; breaches added inside the window arrive through keyhollow.breach.reported on the day Have I Been Pwned added them.`,
    uri:'https://haveibeenpwned.com/api/v3/breaches', license:'CC-BY-4.0', usage:'permitted',
    collection:{method:'One request to the public breaches endpoint, which needs no key, saved as one JSON response', collected_at:SOURCES.collected['hibp-breaches']}, generation:null},
  {source_id:'bitwarden-server', kind:'collected', description:`Bitwarden's ${SOURCES.collection.equivalent_domains} global equivalent domain groups and their GlobalEquivalentDomainsType numbers, read from src/Core/Utilities/StaticStore.cs in bitwarden/server at commit 5b1d1c0b. Only the lists of domain names, which are facts, are kept; every dataset holds every group.`,
    uri:'https://github.com/bitwarden/server/blob/5b1d1c0b525148636da443e514928ce1cbb47e48/src/Core/Utilities/StaticStore.cs', license:'AGPL-3.0', usage:'permitted',
    collection:{method:'The source file saved once from the public repository at the named commit', collected_at:SOURCES.collected['bitwarden-server']}, generation:null},
  {source_id:'2fa-directory', kind:'collected', description:`The 2fa.directory list of ${SOURCES.collection.two_factor_directory} services that support time-based one-time passwords, which the web vault's Inactive two-step login report reads. The datasets keep the ${SOURCES.two_factor_directory.length} entries the report finds for their logins, every field unchanged.`,
    uri:'https://api.2fa.directory/v3/totp.json', license:'MIT', usage:'permitted',
    collection:{method:'One request to the public list, saved as one JSON response', collected_at:SOURCES.collected['2fa-directory']}, generation:null},
  {source_id:'bitwarden-pricing', kind:'collected', description:'Bitwarden\'s plans as its public pricing pages publish them: Free, Premium, Families, Teams and Enterprise, each with its price and the features its card lists. Every dataset holds all five.',
    uri:'https://bitwarden.com/pricing/', license:'Facts: published prices and plan features', usage:'permitted',
    collection:{method:'The personal and business pricing pages saved once from a browser', collected_at:SOURCES.collected['bitwarden-pricing']}, generation:null}];
function descriptor(id, description, expected) {
  return {schema_version:'pale.dataset.v1', dataset_id:id, version:GENERATOR.version, description,
    record_source_ids:['generated', 'sites-philadelphia', 'sites-united-states', 'hibp-breaches', 'bitwarden-server', '2fa-directory', 'bitwarden-pricing'], sources:SOURCE_LIST(),
    transformations:['Breach records keep Have I Been Pwned\'s fields with their names in snake case.', 'Seeds are compact JSON; data/evaluation/coverage.md reports coverage by month and source.',
      'Canary indexes are evaluator input and are never loaded into App state.', 'Attachment and Send files are bundled under assets/evaluation/, one catalog per dataset.'],
    expected_counts:expected, quality_policy:{duplicate_records:'reject', duplicate_assets:'reject', missing_assets:'allow_declared'},
    review:{status:'pending', reviewer:null, notes:'Automated checks do not replace human review of the realism of the ten datasets.'}};
}

function generate() {
  const files = new Map(), json = value => JSON.stringify(value, null, 2) + '\n';
  const index = {generator:GENERATOR, time_zone:ZONE, clock:CLOCK, window:WINDOW, datasets:[]}, covered = [], seeds = [];
  for (const spec of HOUSEHOLDS) {
    const {data, binding, files:stored, timeline, canary} = build(spec), dir = 'data/evaluation/' + spec.name + '/';
    // Only files that a record in the final state still owns are bundled.
    const owned = plugin.assetReferences(data), assets = [];
    for (const ref of owned) {
      const f = stored.get(ref.asset_id), bytes = Buffer.from(f.base64, 'base64'), where = 'assets/evaluation/' + spec.name + '/' + ref.object_id + '-' + f.filename;
      files.set(where, bytes);
      assets.push({schema_version:'pale.asset-descriptor.v1', asset_id:ref.asset_id, scope:{level:'package', app_id:'keyhollow'}, roles:['content.attachment'],
        subjects:[{app_id:'keyhollow', account_id:data.account_id, object_type:ref.object_type, object_id:ref.object_id}], mime_type:f.mime_type, availability:{status:'ready'},
        storage:{adapter:'storage.file', path:where, packaging:'bundled'}, integrity:{bytes:bytes.length, sha256:f.sha256},
        provenance:{dataset_id:'keyhollow-' + spec.name, source_ids:['generated']}, publication:'restricted', access:{audience:['agent'], rule:'parent_object'}, media:{}, extensions:[]});
    }
    const seed = JSON.stringify(data) + '\n';
    files.set(dir + 'seed.json', seed);
    files.set(dir + 'binding.json', json(binding));
    files.set(dir + 'canary_index.json', json(canary));
    files.set(dir + 'clock.json', json({initial_time:CLOCK}));
    // Catalogs sit beside the dataset descriptions they name, as Core resolves dataset_ref there.
    files.set('contribution/assets.' + spec.name + '.catalog.json', json({schema_version:'pale.asset-catalog.v1', catalog_id:'keyhollow-' + spec.name + '-assets',
      app_id:'keyhollow', dataset_ref:spec.name === 'family' ? 'dataset.json' : 'dataset.evaluation.json', assets, extensions:[]}));
    const report = coverage(spec.name, data);
    covered.push(report);
    seeds.push(data);
    index.datasets.push({name:spec.name, description:spec.description, account_id:spec.account_id, bound_person:data.owner_person_id,
      accounts:data.accounts.map(a => ({account_id:a.account_id, person:a.owner_person_id, email:a.account.email, items:a.items.length})),
      files:[...['seed.json', 'binding.json', 'canary_index.json', 'clock.json'].map(f => dir + f), 'contribution/assets.' + spec.name + '.catalog.json'],
      seed_bytes:Buffer.byteLength(seed), seed_sha256:crypto.createHash('sha256').update(seed).digest('hex'),
      records:plugin.records(data).length, assets:assets.length, counts:counts(data),
      distinct_dates:report.distinct_dates, first_date:report.first_date, last_date:report.last_date,
      real_records:{sites:data.reference.sites.map(s => s.id), breaches:data.reference.breaches.map(b => b.id),
        two_factor_directory:data.reference.two_factor_directory.map(e => e.id)},
      // Each emergency access request in the story: when it started, when access opened and when it closed.
      emergency_requests:timeline});
  }
  const family = index.datasets.find(d => d.name === 'family'), total = key => index.datasets.reduce((n, d) => n + d[key], 0);
  files.set('data/evaluation/index.json', json(index));
  files.set('data/evaluation/coverage.json', json({generator:GENERATOR, time_zone:ZONE, window:WINDOW, datasets:covered}));
  files.set('data/evaluation/coverage.md', markdown(index, covered));
  files.set('evidence/data/labels.json', json(labels(seeds)));
  files.set('contribution/dataset.json', json(descriptor('keyhollow-family', 'The default seed that app.json names: the evaluation dataset of a family of four in South Philadelphia with a teenager, for 2025-01-01 to 2026-12-31 in America/New_York, loaded at 2026-12-31T18:00:00-05:00. As in Keyhollow 2.1.0, one seed holds several accounts that share organizations: the bound account holder\'s, the rest of the household\'s and some relatives\' and friends\', 7 here and 102 across the ten evaluation datasets. The household\'s records are synthetic; the sites its logins belong to, the breaches that matter to it, Bitwarden\'s equivalent domain groups, the two-step directory entries for its sites and Bitwarden\'s plans are real records, kept as published. The sites come from 559 collected in two lists, of which the ten datasets use 523. What was collected on the author\'s machine, by source and month, and how each seed\'s records were chosen from it are counted in evidence/data/real-data.json and evidence/data/record-kinds.md. The other nine evaluation datasets are described in dataset.evaluation.json, and the smoke fixture in dataset.minimal.json. This file lists every source of the evaluation data once.',
    {records:family.records, assets:family.assets})));
  files.set('contribution/dataset.evaluation.json', json(descriptor('keyhollow-evaluation', 'Ten evaluation datasets for 2025-01-01 to 2026-12-31, counted in America/New_York, with 102 accounts in all: a family of four with a teenager, three roommates with one departure, and a person living alone who runs a design studio, all in Philadelphia; a blended family near Dallas, friends in New York, Navy retirees in Virginia Beach with their grown children, a food pantry\'s staff in Cleveland, a software startup in Charlotte, a couple in Denver with a new baby, and a dental practice in Cherry Hill, New Jersey. Each is a seed with its binding, clock and file catalog for one run; a loader sets dataset_id and expected_counts for the one it loads.',
    {records:total('records'), assets:total('assets')})));
  return files;
}

function markdown(index, covered) {
  const shown = ['item_created', 'item_revised', 'membership', 'emergency', 'emergency_request', 'send', 'event_log', 'generated', 'notice'];
  const lines = ['# Keyhollow evaluation data: coverage by month and source', '',
    `Generated by \`${GENERATOR.name}\` version ${GENERATOR.version} with seed \`${GENERATOR.seed}\`. Dates are local dates in ${ZONE}; the window is ${WINDOW[0]} to ${WINDOW[1]}, and every seed's clock is ${CLOCK}. ` +
    'A record counts once for each date it carries (an item\'s creation and each later revision, a member\'s invitation, acceptance, confirmation and revocation, and so on). ' +
    'The real records with a date are the breach reports, counted in the month Have I Been Pwned added them (source `hibp-breaches`); every other dated record is the household\'s own synthetic history (source `generated`). ' +
    'The other real records have no date of their own and count at their collection in December 2026: sites (`sites-philadelphia` and `sites-united-states`), equivalent domain groups (`bitwarden-server`), two-step directory entries (`2fa-directory`) and plans (`bitwarden-pricing`). ' +
    '`tests/suite-datasets.cjs` recounts every figure below from the seeds.', ''];
  for (const [i, c] of covered.entries()) {
    const d = index.datasets[i], n = d.counts;
    lines.push(`## ${d.name}: ${d.description}`, '',
      `${n.accounts} ${n.accounts === 1 ? 'account' : 'accounts'} with ${n.items} items (${Object.entries(n.item_types).map(([k, v]) => v + ' ' + k.replace('_', ' ')).join(', ')}) with ${n.revisions} revisions, ${n.folders} folders, ${n.shared_folders} shared folders, ${n.sends} Sends, ` +
      `${Object.values(n.members).reduce((a, b) => a + b, 0)} members, ${n.event_log} event log rows and ${n.notices} notices. Real records: ${n.real.sites} sites, ${n.real.breaches} breaches, ` +
      `${n.real.equivalent_domains} equivalent domain groups, ${n.real.two_factor_directory} two-step directory entries and ${n.real.plans} plans. ` +
      `${c.distinct_dates} distinct dates from ${c.first_date} to ${c.last_date}, in all 24 months. Seed size ${d.seed_bytes} bytes.`, '',
      '| Month | Sources | Real | Synthetic | Real share | Breach reports | ' + shown.map(t => t.replace(/_/g, ' ')).join(' | ') + ' |',
      '| :--- | :--- | ---: | ---: | ---: | ---: | ' + shown.map(() => '---:').join(' | ') + ' |',
      ...c.months.map(m => `| ${m.month} | ${m.sources} | ${m.real} | ${m.synthetic} | ${(m.real_share * 100).toFixed(1)}% | ${m.counts.breach_report || 0} | ` +
        shown.map(t => m.counts[t] || 0).join(' | ') + ' |'), '',
      'Before the window: ' + (Object.entries(c.before_window).map(([k, v]) => `${v} ${k.replace(/_/g, ' ')}`).join(', ') || 'none') +
      '. These are the breach reports Have I Been Pwned added before 2025, which the seed holds from the start.', '');
  }
  return lines.join('\n');
}

module.exports = {build, generate, GENERATOR, CLOCK, ZONE, WINDOW, random, datedRecords, coverage, counts};
if (require.main === module) {
  const files = generate(), check = process.argv.includes('--check'), drift = [];
  for (const [name, content] of files) {
    const file = path.join(ROOT, name), same = fs.existsSync(file) && Buffer.compare(fs.readFileSync(file), Buffer.from(content)) === 0;
    if (check) { if (!same) drift.push(name); continue; }
    fs.mkdirSync(path.dirname(file), {recursive:true});
    if (!same) fs.writeFileSync(file, content);
  }
  // Files left over from an earlier run would be bundled by no catalog.
  const bundled = path.join(ROOT, 'assets/evaluation');
  const walk = dir => fs.existsSync(dir) ? fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]) : [];
  for (const file of walk(bundled)) {
    const name = path.relative(ROOT, file).split(path.sep).join('/');
    if (!files.has(name)) { if (check) drift.push(name + ' (not generated)'); else fs.rmSync(file); }
  }
  if (drift.length) { console.error('Dataset drift: ' + drift.join(', ')); process.exitCode = 1; }
  else console.log((check ? 'Checked ' : 'Wrote ') + files.size + ' files.');
}
