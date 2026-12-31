'use strict';
// Reports: the five vault health reports, for the account holder's vaults or for one
// organization, the Data breach report, the member access report, and the Infra event
// that adds a new Have I Been Pwned breach. Rules and wording follow the Password
// Manager inventory (section 8) and the Admin Console inventory (sections 6.2 and 6.3).
const {fail} = require('../domain-utils.cjs');
const access = require('../core/access.cjs');
const {DENIED_PAGE, areaAccess, displayName} = require('../core/admin.cjs');
const {PLANS, myMember, needPremium} = require('../core/plans.cjs');
const {validEmail} = require('../core/user.cjs');
const {sha1Hex} = require('../core/crypto.cjs');
const notices = require('../core/notices.cjs');
const model = require('../core/items.cjs');
const strength = require('../strength.cjs');
const domains = require('../domains.cjs');
const time = require('../time.cjs');
const {breachRecord, searchable} = require('./reference.cjs');
const {peek} = require('../accounts.cjs');
const {twoStepOf} = require('../core/members.cjs');

// Each vault report: its title, the banner when it finds items, and the "Good news" text.
const VAULT_REPORTS = {
  exposed_passwords:{title:'Exposed passwords', found:'Exposed passwords found',
    text:'We found $COUNT$ items in your $VAULT$ that have passwords that were exposed in known data breaches. You should change them to use a new password.',
    none:'No items in your vault have passwords that have been exposed in known data breaches.'},
  reused_passwords:{title:'Reused passwords', found:'Reused passwords found',
    text:'We found $COUNT$ passwords that are being reused in your $VAULT$. You should change them to a unique value.',
    none:'No logins in your vault have passwords that are being reused.'},
  weak_passwords:{title:'Weak passwords', found:'Weak passwords found',
    text:'We found $COUNT$ items in your $VAULT$ with passwords that are not strong. You should update them to use stronger passwords.',
    none:'No items in your vault have weak passwords.'},
  unsecured_websites:{title:'Unsecure websites', found:'Unsecured websites found',
    text:'We found $COUNT$ items in your $VAULT$ with unsecured URIs. You should change their URI scheme to https:// if the website allows it.',
    none:'No items in your vault have unsecured URIs.'},
  inactive_two_step:{title:'Inactive two-step login', found:'Logins without two-step login found',
    text:'We found $COUNT$ website(s) in your $VAULT$ that may not be configured with two-step login (according to 2fa.directory). To further protect these accounts, you should set up two-step login.',
    none:'No websites were found in your vault with a missing two-step login configuration.'}
};
const KINDS = [...Object.keys(VAULT_REPORTS), 'data_breach'];
// The plan guards' dialogs in the Admin Console, title then body.
const PAID_ONLY = 'Close security gaps with monitoring reports. Stay ahead of security vulnerabilities by upgrading to a paid plan for enhanced monitoring.';
const ENTERPRISE_ONLY = 'Identify security risks by auditing member access. Quickly view member access across the organization by upgrading to an Enterprise plan.';
// "Very Weak" rows come first in the Weak passwords table's default sort.
const WEAKNESS_ORDER = {'Very Weak':0, Weak:1};

// Owners, Admins and Custom members with "Access reports" open an organization's reports,
// by the Admin Console's own rule. Each report page then applies its own plan guard.
function needReportAccess(data, id) {
  const org = access.needConfirmed(data, id);
  if (areaAccess(org, myMember(org), 'reports') === 'denied') fail('organization_access_denied', DENIED_PAGE);
  return org;
}

// The logins a report checks, outside the trash, with whether the user may see the
// password. Archived items stay in, as the report pages do not test for them. The
// personal reports read the user's own vaults and skip items the user cannot edit. An
// organization's reports read every item of the organization through the Admin
// Console, whose answer carries no edit right and lets every password be seen.
function candidates(data, org) {
  const logins = data.items.filter(i => i.type === 'login' && !i.deleted_at);
  if (org) return logins.filter(i => i.organization_id === org.id).map(item => ({item, viewPassword:true}));
  return logins.filter(i => !access.unassigned(i)).map(item => ({item, rights:access.itemAccess(data, item)})).filter(c => c.rights.visible && c.rights.edit)
    .map(({item, rights}) => ({item, viewPassword:rights.view_password}));
}

// The 2fa.directory lookup the Inactive two-step login report builds: entries without a
// domain or documentation are skipped, and an entry's own domain is set after its
// additional domains, so it wins when both name the same domain.
function directory(data) {
  const services = new Map();
  for (const e of data.reference.two_factor_directory) {
    if (!e.domain || !e.documentation) continue;
    for (const d of e.additional_domains) services.set(d, e.documentation);
    services.set(e.domain, e.documentation);
  }
  return services;
}
// For each website in order, without its first "www.", the host and then the
// registrable domain are looked up; the first match gives the documentation link.
function twoStepDocs(item, services) {
  for (const u of item.login.uris) {
    const uri = u.uri.replace('www.', '');
    for (const key of [domains.hostOf(uri), domains.baseDomain(uri)]) if (key && services.has(key)) return services.get(key);
  }
  return null;
}

// An organization report links an item name only when the user can manage the item:
// it sits in a shared folder, and admins may reach every item or the user reaches it.
const canManage = (data, org, item) => item.collection_ids.length > 0 && (org.settings.allow_admin_access_all || access.itemAccess(data, item).visible);

function vaultReport(data, kind, org, now) {
  if (org) { if (!PLANS[org.plan].reports) fail('plan_required', PAID_ONLY); }
  else needPremium(data, now);
  const spec = VAULT_REPORTS[kind], found = [];
  const add = (item, columns) => found.push({item, columns});
  const withPassword = candidates(data, org).filter(c => c.viewPassword && c.item.login.password).map(c => c.item);
  if (kind === 'exposed_passwords') {
    const counts = new Map(data.exposure.password_exposures.map(e => [e.sha1, e.count]));
    for (const item of withPassword) { const count = counts.get(sha1Hex(item.login.password)); if (count) add(item, {times_exposed:count}); }
  } else if (kind === 'reused_passwords') {
    const uses = new Map();
    for (const item of withPassword) uses.set(item.login.password, (uses.get(item.login.password) ?? 0) + 1);
    for (const item of withPassword) if (uses.get(item.login.password) > 1) add(item, {times_reused:uses.get(item.login.password)});
  } else if (kind === 'weak_passwords') {
    for (const item of withPassword) {
      const {score} = strength.estimate(item.login.password, strength.reportInputs(item.login.username));
      if (score <= 2) add(item, {weakness:{score, label:strength.REPORT[score][0], variant:strength.REPORT[score][1]}});
    }
  } else if (kind === 'unsecured_websites') {
    // This report does not need the password to be visible.
    for (const {item} of candidates(data, org)) if (item.login.uris.some(u => u.uri.startsWith('http://'))) add(item, {});
  } else {
    const services = directory(data);
    for (const {item, viewPassword} of candidates(data, org)) {
      if (!viewPassword || item.login.totp || !item.login.uris.length) continue;
      const docs = twoStepDocs(item, services);
      if (docs) add(item, {instructions_url:docs});
    }
  }
  const byName = (a, b) => a.item.name.localeCompare(b.item.name, 'en', {sensitivity:'base'}) || a.item.id.localeCompare(b.item.id);
  const order = {exposed_passwords:(a, b) => b.columns.times_exposed - a.columns.times_exposed,
    weak_passwords:(a, b) => WEAKNESS_ORDER[a.columns.weakness.label] - WEAKNESS_ORDER[b.columns.weakness.label]}[kind];
  found.sort((a, b) => (order ? order(a, b) : 0) || byName(a, b));
  const ownerName = id => id === 'my_vault' ? 'My vault' : data.organizations.find(o => o.id === id).name + ' vault';
  const rows = found.map(({item, columns}) => ({item_id:item.id, name:item.name, subtitle:model.subtitle(item), organization_id:item.organization_id,
    vault_name:org ? null : ownerName(item.organization_id ?? 'my_vault'), has_attachments:item.attachments.length > 0, reprompt:item.reprompt,
    can_open:org ? canManage(data, org, item) : true, times_exposed:null, times_reused:null, weakness:null, instructions_url:null, ...columns}));
  // The personal pages say "vaults" and offer an owner filter when the rows span two owners or more.
  const owners = ['my_vault', ...data.organizations.map(o => o.id)].filter(id => rows.some(r => (r.organization_id ?? 'my_vault') === id));
  const spread = !org && owners.length > 1;
  const banner = rows.length ? {variant:'danger', title:spec.found, text:spec.text.replace('$COUNT$', rows.length).replace('$VAULT$', spread ? 'vaults' : 'vault')}
    : {variant:'success', title:'Good news', text:spec.none};
  const ownerFilter = spread ? [{id:'all', label:'All', count:rows.length},
    ...owners.map(id => ({id, label:ownerName(id), count:rows.filter(r => (r.organization_id ?? 'my_vault') === id).length}))] : null;
  return {kind, title:spec.title, organization_id:org ? org.id : null, banner, owner_filter:ownerFilter, rows, count:rows.length};
}

// The Data breach report checks one address, lower-cased, against the breaches
// Have I Been Pwned holds for it, in the order they are stored.
function breachReport(data, email) {
  if (typeof email !== 'string' || !email) fail('invalid_value', 'Email: Input is required.');
  if (!validEmail(email)) fail('invalid_value', 'Email: Input is not an email address.');
  const address = email.toLowerCase();
  const entry = data.exposure.breached_accounts.find(a => a.account.toLowerCase() === address);
  const breaches = (entry?.breach_ids ?? []).map(id => data.reference.breaches.find(b => b.id === id)).filter(searchable).map(b => structuredClone(b));
  const banner = breaches.length ? {variant:'danger', title:'Breached accounts found', text:`${address} was found in ${breaches.length} different data breaches online.`}
    : {variant:'success', title:'Good news', text:`${address} was not found in any known data breaches.`};
  return {kind:'data_breach', title:'Data breach', organization_id:null, email:address, banner, breaches, count:breaches.length};
}

// Every member, with the groups that reach a shared folder for them, the shared folders
// they reach directly or through a group, and the items in those folders. The export
// rows are the CSV's: one per member, shared folder and access path.
function memberAccess(data, id) {
  const org = needReportAccess(data, id);
  if (!PLANS[org.plan].member_access_report) fail('plan_required', ENTERPRISE_ONLY);
  const items = data.items.filter(i => i.organization_id === org.id && !i.deleted_at);
  const inFolder = c => items.filter(i => i.collection_ids.includes(c.id)).length;
  const members = [], exportRows = [];
  for (const m of [...org.members].sort((a, b) => a.email.localeCompare(b.email))) {
    const groups = org.groups.filter(g => g.member_ids.includes(m.id));
    const paths = org.collections.flatMap(c => c.access.filter(a => a.member_id === m.id || groups.some(g => g.id === a.group_id))
      .map(a => ({collection:c, group:groups.find(g => g.id === a.group_id) ?? null, level:a.level})));
    const folders = new Set(paths.map(p => p.collection.id));
    // A linked member's two-step login is read from their account, as on the Members page.
    const twoStep = twoStepOf(data, m);
    const name = displayName(m), person = {email:m.email, name, two_step_login:twoStep ? 'On' : 'Off',
      // The App keeps no account recovery enrolment, so no member is enrolled.
      account_recovery:'Off'};
    members.push({member_id:m.id, name, email:m.email, groups:new Set(paths.filter(p => p.group).map(p => p.group.id)).size, shared_folders:folders.size,
      items:items.filter(i => i.collection_ids.some(c => folders.has(c))).length});
    if (!paths.length) exportRows.push({...person, group:'(No Group)', shared_folder:'(No Collection)', permission:'(No Collection Permission)', total_items:'0'});
    for (const p of paths) exportRows.push({...person, group:p.group?.name ?? '(No Group)', shared_folder:p.collection.name,
      permission:access.LEVELS[p.level].label, total_items:String(inFolder(p.collection))});
  }
  return {organization_id:org.id, members, export_rows:exportRows};
}

const READS = {
  'keyhollow.report.get'(ctx, data, args) {
    if (!KINDS.includes(args.kind)) fail('invalid_value', 'Report kind is one of ' + KINDS.join(', ') + '.');
    if (args.kind === 'data_breach') {
      if (args.organization_id !== undefined) fail('invalid_value', 'The Data breach report is not part of the organization reports.');
      return {report:breachReport(data, args.email === undefined ? data.account.email : args.email)};
    }
    if (args.email !== undefined) fail('invalid_value', 'Only the Data breach report checks an email address.');
    const org = args.organization_id === undefined ? null : needReportAccess(data, args.organization_id);
    return {report:vaultReport(data, args.kind, org, ctx.virtual_now)};
  },
  'keyhollow.member_access.report'(ctx, data, args) {
    return memberAccess(data, args.organization_id);
  }
};

// The account holder's own addresses: the account email and the email addresses saved as
// usernames on the logins they saved themselves and can see outside the trash: their own
// items, and the shared items whose first revision their membership made. Another
// member's address on a shared login is that member's to hear about.
const savedByMe = (data, item) => item.organization_id === null ||
  item.revisions[0].actor_member_id === myMember(data.organizations.find(o => o.id === item.organization_id))?.id;
const holderAccounts = data => new Set([data.account.email, ...data.items.filter(i => i.type === 'login' && !i.deleted_at && !access.unassigned(i) &&
  access.itemAccess(data, i).visible && savedByMe(data, i)).map(i => i.login.username).filter(validEmail)].map(a => a.toLowerCase()));

const EVENTS = {
  // Have I Been Pwned adds a breach. The household accounts named in it are linked, and the
  // account holder gets a notice when one of their own addresses is in a breach the Data
  // breach report would show.
  'keyhollow.breach.reported'(ctx, data, p, at) {
    const published = p.breach;
    if (data.reference.breaches.some(b => b.id === published.Name)) fail('invalid_value', 'Breach ' + published.Name + ' is already in the reference records.');
    if (!time.validDate(published.BreachDate) || published.BreachDate > published.AddedDate.slice(0, 10)) {
      fail('invalid_value', 'A breach is added to Have I Been Pwned on or after the date it occurred.');
    }
    if (Date.parse(published.AddedDate) > Date.parse(at)) fail('invalid_value', 'The event cannot come before Have I Been Pwned added the breach.');
    const accounts = p.accounts.map(a => a.toLowerCase());
    if (new Set(accounts).size !== accounts.length) fail('invalid_value', 'An account is named twice.');
    const breach = breachRecord(published);
    data.reference.breaches.push(breach);
    for (const account of accounts) {
      const entry = data.exposure.breached_accounts.find(a => a.account.toLowerCase() === account);
      if (entry) entry.breach_ids.push(breach.id);
      else data.exposure.breached_accounts.push({account, breach_ids:[breach.id]});
    }
    if (!searchable(breach)) return;
    // Each account of the seed hears about its own addresses.
    for (const holder of data.seed.accounts) {
      if (holder.account.deleted_at) continue;
      peek(data.seed, holder.account_id, view => {
        const own = holderAccounts(view), mine = accounts.filter(a => own.has(a));
        if (mine.length) notices.record(view, {type:'breach_reported', at, object_type:'account', object_id:view.account.id,
          ...notices.TEXTS.breach_reported(breach, mine, time.localDate(breach.added_date, view.account.time_zone))});
      });
    }
  }
};
module.exports = {READS, WRITES:{}, EVENTS, KINDS, VAULT_KINDS:Object.keys(VAULT_REPORTS)};
