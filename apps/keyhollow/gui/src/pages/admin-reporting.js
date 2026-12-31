/*
 * Admin Console, Reporting (inventory section 6): Event logs with its date range,
 * "Load more", the CSV export and the upgrade state of plans without events; the
 * Reports home with its plan-dependent cards and guard dialogs; the five vault health
 * reports run on the organization's items; and the member access report with its export.
 *
 *   REPORTING_ROUTES
 */
import {h, clear} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read} from '../core/api.js';
import {go, href} from '../core/router.js';
import {dateTime, clock} from '../core/format.js';
import {button, busy, avatar, upgradeChip} from '../components/controls.js';
import {simpleDialog} from '../components/dialog.js';
import {dataTable} from '../components/table.js';
import {searchBox} from '../components/filters.js';
import {toast, errorToast} from '../components/toast.js';
import {askMasterPassword} from '../components/reprompt.js';
import {base, access, guard, denied, reportsCrumbs, fileStamp, saveCsv, eventMessage, memberName, rangeInputs, INVALID_RANGE, openEntityEvents,
  outsideLink, subjectOf} from './admin-common.js';
import {openChangePlan} from './admin-billing.js';
import {openMemberDialog} from './admin-members.js';
import {loadVaultContext} from './vault.js';
import {itemIcon, openItemDialog} from './item.js';

/* ---------------- Event logs (inventory 6.1) ---------------- */

// The web vault's example rows for plans without events (placeholder-events.ts).
const EXAMPLES = [['Extension - Firefox', 'Alice', 'Logged in'], ['Mobile - iOS', 'Bob', 'Viewed item 000000'],
  ['Desktop - Linux', 'Carlos', 'Login attempt failed with incorrect password'], ['Web vault - Chrome', 'Ivan', 'Confirmed user 000000'],
  ['Mobile - Android', 'Franz', 'Sent item 000000 to trash']];

// The default range, 30 days ago at 00:00 to today at 23:59, for the upgrade state, which reads no events.
// Today is the App's, as events.list takes it on the plans that have event logs.
function defaultRange(zone) {
  const day = offset => new Intl.DateTimeFormat('en-CA', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(Date.parse(clock()) - offset * 86400000));
  return {start:day(30) + 'T00:00', end:day(0) + 'T23:59'};
}

async function eventsPage(ctx) {
  const org = ctx.organization, state = access(org, 'event_logs');
  // Owners reach the page on any plan and see its upgrade state; others need the plan's event logs.
  const upgrade = state === 'plan_required';
  if (state === 'denied' || (upgrade && org.me.role !== 'owner')) return denied(ctx);
  ctx.shell.header({title:'Event logs', tile:null, actions:[]});
  if (upgrade) ctx.shell.main.querySelector('.page-title h1').append(h('span', {class:'badge brand'}, 'Upgrade'));
  let rows = [], token = null, range = null, exported = true;
  const update = button('Update', {variant:'primary', disabled:upgrade, onClick:event => busy(event.currentTarget, () => load(false))});
  const exportButton = button('Export', {endIcon:'download', disabled:upgrade, onClick:event => busy(event.currentTarget, exportEvents)});
  const rangeSlot = h('div', {class:'range-bar'});
  const tableSlot = h('div', {});
  const more = button('Load more', {variant:'primary', onClick:event => busy(event.currentTarget, () => load(true))});
  more.hidden = true;
  // The body's own append would write a null as text, so the optional callout goes through h().
  ctx.shell.body.append(h('div', {}, rangeSlot, upgrade ? h('div', {class:'callout'}, icon('info'), h('div', {}, h('p', {class:'callout-title'}, 'Upgrade to see event logs from your organization.'),
    h('p', {}, 'These events are examples only and do not reflect real events within your Bitwarden organization.'))) : null, tableSlot, h('div', {class:'load-more'}, more)));
  const memberEvents = id => openEntityEvents({ctx, subtitle:id, filter:{member_id:id}});
  const sendEvents = id => openEntityEvents({ctx, subtitle:'Send ' + id, filter:{send_id:id}});
  function draw() {
    if (upgrade) {
      const stamp = Date.parse(clock());
      const sample = EXAMPLES.map((e, i) => h('tr', {}, h('td', {}, dateTime(new Date(stamp - (5 - i) * 3.7e6).toISOString())), h('td', {}, e[0]), h('td', {}, e[1]),
        h('td', {}, e[2].replace(/ 000000.*/, ''), e[2].includes('000000') ? [' ', h('code', {class:'event-id'}, '000000'), e[2].split('000000')[1]] : null)));
      const masked = Array.from({length:6}, () => h('tr', {class:'masked'}, h('td', {}, '******'), h('td', {}, '***'), h('td', {}, '**********'), h('td', {}, '**********')));
      return clear(tableSlot, h('div', {class:'events-upgrade'}, eventsTable([...sample, ...masked]),
        h('div', {class:'upgrade-overlay'}, h('div', {class:'upgrade-card'}, icon('business'), h('p', {class:'strong'}, 'Upgrade to see event logs from your organization.'),
          h('p', {}, 'Event logs are not stored for your organization. Upgrade to a Teams or Enterprise plan to get full access to organization event logs.'),
          button('Upgrade plan', {variant:'primary', onClick:async () => { if (await openChangePlan(ctx)) ctx.refresh(); }})))));
    }
    if (!rows.length) return clear(tableSlot, h('p', {class:'muted empty-line'}, 'There are no events to list.'));
    clear(tableSlot, eventsTable(rows.map(e => h('tr', {}, h('td', {class:'nowrap'}, dateTime(e.at)),
      h('td', {title:e.client + (e.ip_address ? ', ' + e.ip_address : '')}, e.client),
      h('td', {title:e.member_email || null}, memberName(e)),
      h('td', {}, eventMessage(e, org, {onMember:memberEvents, onSend:sendEvents}))))));
  }
  function eventsTable(body) {
    return h('div', {class:'table-scroll events-scroll'}, h('table', {class:'table events-table', 'aria-label':'Event logs'},
      h('thead', {}, h('tr', {}, h('th', {scope:'col', class:'col-time'}, 'Timestamp'), h('th', {scope:'col', class:'col-client'}, 'Client'),
        h('th', {scope:'col', class:'col-member'}, 'Member'), h('th', {scope:'col'}, 'Event'))), h('tbody', {}, body)));
  }
  async function fetchPage(args) {
    return read('keyhollow.events.list', {organization_id:org.id, ...args});
  }
  async function load(append) {
    if (range && !range.valid()) return errorToast(INVALID_RANGE);
    try {
      const result = await fetchPage({...(range ? range.value() : {}), ...(append && token ? {continuation_token:token} : {})});
      if (!range) {
        range = rangeInputs({start:result.start, end:result.end, disabled:upgrade});
        // Changing a date keeps the export on the range shown until "Update" runs again.
        const changed = () => { exported = false; exportButton.disabled = true; };
        range.from.addEventListener('input', changed); range.to.addEventListener('input', changed);
        clear(rangeSlot, range.el, update, exportButton);
      }
      rows = append ? [...rows, ...result.events] : result.events;
      token = result.continuation_token;
      more.hidden = !token;
      exported = true;
      exportButton.disabled = upgrade;
      draw();
    } catch (error) {
      if (error.code === 'plan_required' && upgrade) {
        range = rangeInputs({...defaultRange(ctx.data.account.time_zone), disabled:true});
        clear(rangeSlot, range.el, update, exportButton);
        return draw();
      }
      errorToast(error);
    }
  }
  async function exportEvents() {
    if (!exported) return;
    try {
      // Every remaining page of the range on screen goes into one file.
      let all = [...rows], next = token;
      while (next) {
        const page = await fetchPage({...range.value(), continuation_token:next});
        all = [...all, ...page.events];
        next = page.continuation_token;
      }
      const policyName = await read('keyhollow.policies.list', {organization_id:org.id}).then(r => new Map(r.policies.map(p => [p.type, p.name]))).catch(() => new Map());
      const columns = ['message', 'appIcon', 'appName', 'userId', 'userName', 'userEmail', 'date', 'ip', 'type', 'installationId'];
      saveCsv('bitwarden_org-events_export_' + fileStamp(ctx.data.account.time_zone) + '.csv', columns, all.map(e => ({
        message:subjectOf(e.type) === 'policy_type' && policyName.has(e.policy_type) ? e.description.replace(String(e.policy_type), policyName.get(e.policy_type)) : e.description,
        appIcon:/^Mobile/.test(e.client) ? 'bwi-mobile' : /^Extension/.test(e.client) ? 'bwi-puzzle' : /^Desktop/.test(e.client) ? 'bwi-desktop' : /^Web/.test(e.client) ? 'bwi-browser'
          : /^CLI/.test(e.client) ? 'bwi-cli' : 'bwi-globe',
        appName:e.client, userId:e.acting_member_id ?? e.member_id ?? '', userName:memberName(e), userEmail:e.member_email ?? '', date:e.at, ip:e.ip_address ?? '',
        type:e.type_name, installationId:''})));
    } catch (error) { errorToast(error); }
  }
  await load(false);
}

/* ---------------- Reports (inventory 6.2) ---------------- */

const REPORTS = [
  {kind:'exposed_passwords', route:'exposed-passwords-report', title:'Exposed passwords', art:'exposed-passwords',
    text:'Passwords exposed in a data breach are easy targets for attackers. Change these passwords to prevent potential break-ins.'},
  {kind:'reused_passwords', route:'reused-passwords-report', title:'Reused passwords', art:'reused-passwords',
    text:'Reusing passwords makes it easier for attackers to break into multiple accounts. Change these passwords so that each is unique.'},
  {kind:'weak_passwords', route:'weak-passwords-report', title:'Weak passwords', art:'weak-passwords',
    text:'Weak passwords can be easily guessed by attackers. Change these passwords to strong ones using the password generator.'},
  {kind:'unsecured_websites', route:'unsecured-websites-report', title:'Unsecure websites', art:'unsecured-websites',
    text:'URLs that start with http:// don’t use the best available encryption. Change the login URIs for these accounts to https:// for safer browsing.'},
  {kind:'inactive_two_step', route:'inactive-two-factor-report', title:'Inactive two-step login', art:'inactive-two-step',
    text:'Two-step login adds a layer of protection to your accounts. Set up two-step login using Bitwarden authenticator for these accounts or use an alternative method.'}];
const MEMBER_ACCESS = {route:'member-access-report', title:'Member access', art:'member-access',
  text:'Ensure members have access to the right credentials and their accounts are secure. Use this report to obtain a CSV of member access and account configurations.'};

// The plan guards' dialogs: paid plans for the five reports, Enterprise for member access.
async function planDialog(ctx, enterprise) {
  const org = ctx.organization, owner = org.me.role === 'owner';
  const [title, text] = enterprise ? ['Identify security risks by auditing member access', 'Quickly view member access across the organization by upgrading to an Enterprise plan.']
    : ['Close security gaps with monitoring reports', 'Stay ahead of security vulnerabilities by upgrading to a paid plan for enhanced monitoring.'];
  const choice = await simpleDialog({title, text, type:'info', buttons:owner ? [{label:'Upgrade organization', value:'upgrade', variant:'primary'}, {label:'Cancel', value:null}]
    : [{label:'Ok', value:null, variant:'primary'}]});
  if (choice === 'upgrade') go(base(org) + '/billing/subscription', {query:{upgrade:'true', ...(enterprise ? {productTierType:'3'} : {})}});
}
const paid = org => org.plan !== 'free';

async function reportsHome(ctx) {
  if (!guard(ctx, 'reports', {plan:'gate'})) return;
  const org = ctx.organization, b = base(org);
  ctx.shell.header({title:'Reports'});
  // The same cards and pictures as the account's Reports page, as in the web vault; a report the plan lacks is greyed.
  const card = (r, {enabled, badge, enterprise}) => h('div', {class:'report-tile-cell'},
    h('a', {class:['report-tile', !enabled && 'locked'], href:href(b + '/reporting/reports/' + r.route),
      onclick:event => { if (!enabled) { event.preventDefault(); planDialog(ctx, enterprise); } }},
      h('span', {class:'report-tile-art'}, h('img', {src:'/public/report-art/' + r.art + '.svg', alt:''})),
      h('span', {class:'report-tile-text'}, h('h3', {}, r.title), h('p', {}, r.text))),
    badge ? upgradeChip(() => planDialog(ctx, enterprise)) : null);
  ctx.shell.body.append(h('div', {class:'reports-home'},
    h('p', {class:'reports-intro'}, 'Identify and close security gaps in your organization vault by clicking the reports below.'),
    h('div', {class:'report-tiles'}, REPORTS.map(r => card(r, {enabled:paid(org), badge:!paid(org)})),
      card(MEMBER_ACCESS, {enabled:org.plan === 'enterprise', badge:false, enterprise:true}))));
}

function reportPage(spec) {
  return async ctx => {
    if (!guard(ctx, 'reports', {plan:'gate'})) return;
    const org = ctx.organization;
    if (!paid(org)) { go(base(org) + '/reporting/reports', {replace:true}); return planDialog(ctx, false); }
    ctx.shell.header({breadcrumbs:reportsCrumbs(ctx, spec.title)});
    const check = spec.kind === 'exposed_passwords' ? button('Check exposed passwords', {variant:'primary', onClick:event => busy(event.currentTarget, run)}) : null;
    const result = h('div', {class:'report-result'}, h('p', {class:'muted', role:'status'}, icon('refresh'), ' Loading'));
    ctx.shell.body.append(h('div', {}, h('p', {class:'page-intro'}, spec.text), check ? h('div', {class:'form-gap'}, check) : null, result));
    let context = null;
    async function run() {
      try {
        const [{report}, loaded] = await Promise.all([read('keyhollow.report.get', {kind:spec.kind, organization_id:org.id}), context ? context : loadVaultContext(ctx)]);
        context = loaded;
        draw(report);
      } catch (error) { errorToast(error); }
    }
    function draw(report) {
      const banner = h('div', {class:['callout', report.banner.variant === 'danger' ? 'danger' : 'success']}, icon(report.banner.variant === 'danger' ? 'warning' : 'check-circle'),
        h('div', {}, h('p', {class:'callout-title'}, report.banner.title), h('p', {}, report.banner.text)));
      if (!report.rows.length) return clear(result, banner);
      const open = async row => {
        if (row.reprompt && !await askMasterPassword(p => read('keyhollow.item.get', {id:row.item_id, master_password:p}))) return;
        openItemDialog({id:row.item_id, action:'view', context, admin:true, onChanged:run, onRoute:() => {}});
      };
      const columns = [{key:'icon', label:h('span', {class:'sr-only'}, 'Icon'), className:'col-icon', render:r => itemIcon({type:'login', uri:null, ...r, id:r.item_id}, context)},
        {key:'name', label:'Name', sortable:spec.kind === 'exposed_passwords' || spec.kind === 'weak_passwords', className:'col-name', render:r => h('div', {class:'name-text'},
          h('div', {class:'name-line'}, r.can_open ? h('button', {type:'button', class:'item-name', title:'Edit item - ' + r.name, onclick:() => open(r)}, r.name)
            : h('span', {class:'item-name plain', title:r.name}, r.name), r.has_attachments ? icon('paperclip', {label:'Attachments'}) : null),
          r.subtitle ? h('span', {class:'item-sub'}, r.subtitle) : null)}];
      if (spec.kind === 'exposed_passwords') columns.push({key:'exposed', label:'Times exposed', sortable:true, align:'end', className:'col-measure',
        render:r => h('span', {class:'badge warning'}, `Exposed ${r.times_exposed} time(s)`)});
      if (spec.kind === 'reused_passwords') columns.push({key:'reused', label:'Times reused', align:'end', className:'col-measure', render:r => h('span', {class:'badge warning'}, `Reused ${r.times_reused} times`)});
      if (spec.kind === 'weak_passwords') columns.push({key:'weakness', label:'Weakness', sortable:true, align:'end', className:'col-measure',
        render:r => h('span', {class:['badge', r.weakness.label === 'Weak' ? 'warning' : 'danger']}, r.weakness.label)});
      if (spec.kind === 'inactive_two_step') columns.push({key:'instructions', label:h('span', {class:'sr-only'}, 'Instructions'), align:'end', className:'col-measure',
        render:() => outsideLink('Instructions', 'The instructions are on 2fa.directory, an outside site; Keyhollow runs without outside sites.')});
      let sort = spec.kind === 'exposed_passwords' ? {key:'exposed', direction:'desc'} : spec.kind === 'weak_passwords' ? {key:'weakness', direction:'desc'} : null;
      const ordered = () => !sort ? report.rows : [...report.rows].sort((a, b) => {
        const sign = sort.direction === 'desc' ? -1 : 1;
        if (sort.key === 'exposed') return sign * (a.times_exposed - b.times_exposed);
        if (sort.key === 'weakness') return sign * (b.weakness.score - a.weakness.score);
        return sign * a.name.localeCompare(b.name, 'en', {sensitivity:'base'});
      });
      const drawTable = () => clear(result, banner, h('div', {class:'table-card'}, h('div', {class:'table-scroll'}, dataTable({columns, rows:ordered(), rowKey:r => r.item_id, label:spec.title,
        sort:sort || undefined, onSort:key => { sort = {key, direction:sort?.key === key && sort.direction === 'asc' ? 'desc' : 'asc'}; drawTable(); }}).el)));
      drawTable();
    }
    await run();
  };
}

/* ---------------- Member access (inventory 6.3) ---------------- */

async function memberAccessPage(ctx) {
  if (!guard(ctx, 'reports', {plan:'gate'})) return;
  const org = ctx.organization;
  if (org.plan !== 'enterprise') { go(base(org) + '/reporting/reports', {replace:true}); return planDialog(ctx, true); }
  let report = null, term = '', sort = {key:'email', direction:'asc'};
  const search = searchBox({placeholder:'Search members', label:'Search members', shortcut:false, onInput:value => { term = value.trim().toLowerCase(); draw(); }});
  const exportButton = button('Export', {variant:'primary', icon:'download', onClick:event => busy(event.currentTarget, exportReport)});
  const header = () => ctx.shell.header({breadcrumbs:reportsCrumbs(ctx, 'Member access'), actions:report ? [search.el, exportButton] : []});
  header();
  const slot = h('div', {}, h('div', {class:'loading-state', role:'status'}, icon('refresh'), h('h2', {}, 'Loading')));
  ctx.shell.body.append(h('p', {class:'page-intro'}, 'Audit member access across groups, shared folders, and items. The CSV export provides a detailed breakdown per member, including information on permissions and account configurations.'), slot);
  async function load() {
    try { report = await read('keyhollow.member_access.report', {organization_id:org.id}); }
    catch (error) {
      report = {members:[], export_rows:[]};
      toast('Failed to load the member access report. This may be due to a large organization size or network issue. Please try again or contact support if the problem persists.', {variant:'error'});
    }
    header();
    draw();
  }
  function draw() {
    const rows = report.members.filter(m => !term || [m.name, m.email, String(m.groups), String(m.shared_folders), String(m.items)].some(v => v.toLowerCase().includes(term)))
      .sort((a, b) => (sort.direction === 'desc' ? -1 : 1) * (sort.key === 'email' ? a.email.localeCompare(b.email) : a[sort.key] - b[sort.key]));
    const columns = [
      {key:'email', label:'Members', sortable:true, className:'col-member', render:m => h('div', {class:'name-cell'}, avatar({name:m.name, email:m.email}),
        h('div', {class:'name-text'}, h('button', {type:'button', class:'item-name', onclick:() => openMemberDialog({ctx, memberId:m.member_id, tab:'details', onDone:load})}, m.name),
          h('span', {class:'item-sub'}, m.email)))},
      {key:'groups', label:'Groups', sortable:true, className:'col-count', render:m => String(m.groups)},
      {key:'shared_folders', label:'Shared folders', sortable:true, className:'col-count', render:m => String(m.shared_folders)},
      {key:'items', label:'Items', sortable:true, className:'col-count', render:m => String(m.items)}];
    clear(slot, h('div', {class:'table-card'}, h('div', {class:'table-scroll'}, dataTable({columns, rows, rowKey:m => m.member_id, label:'Member access', sort,
      onSort:key => { sort = {key, direction:sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc'}; draw(); }}).el)));
  }
  async function exportReport() {
    try {
      const fresh = await read('keyhollow.member_access.report', {organization_id:org.id});
      const columns = ['Email', 'Name', 'Two-Step Login', 'Account Recovery', 'Group', 'Shared Folder', 'Shared Folder Permission', 'Total Items'];
      saveCsv('bitwarden_member-access_export_' + fileStamp(ctx.data.account.time_zone) + '.csv', columns, fresh.export_rows.map(r => ({Email:r.email, Name:r.name,
        'Two-Step Login':r.two_step_login, 'Account Recovery':r.account_recovery, Group:r.group, 'Shared Folder':r.shared_folder, 'Shared Folder Permission':r.permission,
        'Total Items':r.total_items})));
    } catch (error) { errorToast(error); }
  }
  await load();
}

const report = kind => REPORTS.find(r => r.kind === kind);
export const REPORTING_ROUTES = [
  {path:'/organizations/:organizationId/reporting', layout:'admin', title:'Reporting', page:ctx => go(base(ctx.organization) +
    (access(ctx.organization, 'event_logs') === 'allowed' ? '/reporting/events' : '/reporting/reports'), {replace:true})},
  {path:'/organizations/:organizationId/reporting/events', layout:'admin', title:'Event logs', page:eventsPage},
  {path:'/organizations/:organizationId/reporting/reports', layout:'admin', title:'Reports', page:reportsHome},
  {path:'/organizations/:organizationId/reporting/reports/member-access-report', layout:'admin', title:'Member access', page:memberAccessPage},
  {path:'/organizations/:organizationId/reporting/reports/exposed-passwords-report', layout:'admin', title:'Exposed passwords', page:reportPage(report('exposed_passwords'))},
  {path:'/organizations/:organizationId/reporting/reports/reused-passwords-report', layout:'admin', title:'Reused passwords', page:reportPage(report('reused_passwords'))},
  {path:'/organizations/:organizationId/reporting/reports/weak-passwords-report', layout:'admin', title:'Weak passwords', page:reportPage(report('weak_passwords'))},
  {path:'/organizations/:organizationId/reporting/reports/unsecured-websites-report', layout:'admin', title:'Unsecure websites', page:reportPage(report('unsecured_websites'))},
  {path:'/organizations/:organizationId/reporting/reports/inactive-two-factor-report', layout:'admin', title:'Inactive two-step login', page:reportPage(report('inactive_two_step'))}
];
