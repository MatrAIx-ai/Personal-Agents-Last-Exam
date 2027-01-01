/*
 * The signed-in frame of every page: the side navigation with the logo, the product
 * switcher, the vaults, Tools, Manage and Settings, and the account at its foot; the
 * large page title with its actions; and the content area. The Admin Console uses the
 * same frame with the grey navigation and the organization switcher.
 *
 *   loadShellData()  reads keyhollow.account.get and keyhollow.preferences.get, and for
 *     custom members keyhollow.organization.get, once per page. Returns
 *     {account, preferences, organizations, adminOrganizations, premium}.
 *   renderShell(root, {data, location, product, organization})
 *     product is "pm" (Password Manager) or "admin"; for "admin", organization is the
 *     keyhollow.organization.get result of the organization in the URL.
 *     Returns {main, body, header(options), title(text), fill(on)}:
 *       header({title, tile, breadcrumbs, titleMenu, subtitle, actions, tabs}) draws the
 *         page header. breadcrumbs: [{label, href, icon, tile}]; the last one is the
 *         heading. tabs: [{label, href, active}].
 *       title(text) sets the browser tab title, "<text> | Keyhollow Web vault".
 *       fill(true) lets the body fill the height, so a table scrolls inside it.
 *   orgVault(org)  the tile descriptor of an organization, for vaultTile().
 */
import {h, clear, withReason} from './core/dom.js';
import {icon} from './core/icons.js';
import {read, write} from './core/api.js';
import {go, href} from './core/router.js';
import {setTimeZone} from './core/format.js';
import {applyTheme} from './core/theme.js';
import {avatar, vaultTile, upgradeChip, iconButton} from './components/controls.js';
import {openMenu, closeMenu} from './components/menu.js';
import {confirm} from './components/dialog.js';
import {toast, errorToast} from './components/toast.js';
import {premiumRequired} from './components/upgrade.js';
import {explainNotHere} from './components/unavailable.js';

// What the navigation keeps for this page load only: which groups are open and whether it is collapsed.
const memory = {groups:new Map(), collapsed:false};
const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'});
export const orgVault = org => ({kind:'organization', plan:org.plan});

export async function loadShellData() {
  const [{account}, {preferences}] = await Promise.all([read('keyhollow.account.get'), read('keyhollow.preferences.get')]);
  setTimeZone(account.time_zone);
  applyTheme(preferences.theme);
  const organizations = account.organizations.filter(o => o.status === 'confirmed').sort(byName);
  // Owners and admins reach the Admin Console; a custom member does when organization.get lets them in.
  const adminOrganizations = [];
  for (const org of organizations) {
    if (org.role === 'owner' || org.role === 'admin') adminOrganizations.push(org);
    else if (org.role === 'custom' && org.enabled) {
      try { await read('keyhollow.organization.get', {organization_id:org.id}); adminOrganizations.push(org); } catch { /* no admin area */ }
    }
  }
  return {account, preferences, organizations, adminOrganizations, premium:account.premium.source};
}

const SETTINGS = [
  ['My account', '/settings/account'], ['Security', '/settings/security'], ['Appearance', '/settings/appearance'],
  ['Subscription', null], ['Add plan', '/settings/add-plan'], ['Domain rules', '/settings/domain-rules'],
  ['Emergency access', '/settings/emergency-access'], ['Free Bitwarden Families', '/settings/sponsored-families'], ['Export', '/settings/export']];

function navRow({label, iconName, tile, path, active, end, onClick, className, title}) {
  const inner = [h('span', {class:'nav-icon'}, tile || (iconName && icon(iconName))), h('span', {class:'nav-text'}, label)];
  const link = onClick
    ? h('button', {type:'button', class:'nav-link', onclick:onClick, title:title || label}, inner)
    : h('a', {class:'nav-link', href:href(path), 'aria-current':active ? 'page' : null, title:title || label}, inner);
  return h('div', {class:['nav-row', active && 'active', className]}, link, end && h('div', {class:'nav-end'}, end));
}

// A group with no page of its own opens and closes in place; one with an active child starts open.
function navGroup({key, label, iconName, tile, active, children, end}) {
  let open = memory.groups.has(key) ? memory.groups.get(key) : active;
  const kids = h('div', {class:'nav-children', role:'group', 'aria-label':label, hidden:!open}, children);
  const chevron = h('button', {type:'button', class:'icon-button chevron', 'aria-label':label, 'aria-expanded':String(open)}, icon('angle-down'));
  const toggle = () => {
    open = !open;
    memory.groups.set(key, open);
    kids.hidden = !open;
    chevron.setAttribute('aria-expanded', String(open));
    row.classList.toggle('open', open);
  };
  chevron.addEventListener('click', event => { event.stopPropagation(); toggle(); });
  const row = navRow({label, iconName, tile, end:[end, chevron].flat().filter(Boolean),
    onClick:() => { if (memory.collapsed) { expandNavigation(); if (open) return; } toggle(); }});
  row.classList.toggle('open', open);
  return h('div', {class:'nav-group'}, row, kids);
}
let expandNavigation = () => {};

const section = (label, rows, {showLabel = true} = {}) =>
  h('div', {class:'nav-section', role:'group', 'aria-label':label}, showLabel && h('div', {class:'nav-section-label', 'aria-hidden':'true'}, label), rows);

function passwordManagerEntries(data, path, refresh) {
  const {organizations, account} = data, several = organizations.length > 0;
  const personal = {kind:'personal', color:account.avatar_color};
  const rows = [];
  if (several) rows.push(navRow({label:'All items', tile:vaultTile({kind:'all'}), path:'/vault', active:path === '/vault', className:'all-items'}));
  const vaults = [navRow({label:'My vault', tile:vaultTile(personal), path:several ? '/vault/my-vault' : '/vault',
    active:several ? path === '/vault/my-vault' : path === '/vault'})];
  for (const org of organizations) {
    const base = '/vault/' + encodeURIComponent(org.id);
    const inOrg = path === base || path.startsWith(base + '/');
    const options = h('button', {type:'button', class:'icon-button hover-only', 'aria-label':'Vault options', 'aria-haspopup':'menu',
      onclick:event => { event.stopPropagation(); organizationMenu(event.currentTarget, org, path, refresh); }}, icon('ellipsis-h'));
    const suspended = !org.enabled ? h('span', {class:'nav-warning', title:'Organization suspended', role:'img', 'aria-label':'Organization suspended'}, icon('warning')) : null;
    // Shared folders the account pinned, under the organization's "Pinned" label; a pinned
    // folder that is open is highlighted there instead of under "Shared folders".
    const pins = account.pinned_shared_folders.filter(p => p.organization_id === org.id);
    const pinPath = p => base + '/shared-folders/' + encodeURIComponent(p.id), onPin = pins.some(p => path === pinPath(p));
    vaults.push(navGroup({key:'org:' + org.id, label:org.name, tile:vaultTile(orgVault(org)), active:inOrg, end:[suspended, options].filter(Boolean),
      children:[
        navRow({label:'All vault items', iconName:'list-alt', path:base, active:path === base || path === base + '/my-items'}),
        navRow({label:'Shared folders', iconName:'shared-folder', path:base + '/shared-folders', active:path.startsWith(base + '/shared-folders') && !onPin}),
        pins.length ? h('div', {class:'nav-pinned', role:'group', 'aria-label':'Pinned'}, h('div', {class:'nav-pinned-label', 'aria-hidden':'true'}, icon('pin'), 'Pinned'),
          pins.map(p => navRow({label:p.name.split('/').pop(), iconName:'shared-folder', path:pinPath(p), active:path === pinPath(p), title:p.name,
            end:h('button', {type:'button', class:'icon-button hover-only', 'aria-label':'Options for ' + p.name.split('/').pop(), 'aria-haspopup':'menu',
              onclick:event => { event.stopPropagation(); pinMenu(event.currentTarget, org, p, refresh); }}, icon('ellipsis-h'))}))) : null
      ].filter(Boolean)}));
  }
  rows.push(section('Vaults', vaults, {showLabel:several}));
  rows.push(section('Tools', [
    navRow({label:'Reports', iconName:'file-text', path:'/reports', active:path.startsWith('/reports')}),
    navRow({label:'Send', iconName:'send', path:'/sends', active:path.startsWith('/sends')}),
    navRow({label:'Generator', iconName:'generate', path:'/tools/generator', active:path === '/tools/generator'})
  ]));
  const archiveChip = data.premium ? null : upgradeChip(event => { event.stopPropagation(); premiumRequired(); });
  archiveChip?.classList.add('nav-upgrade');
  const settingsChildren = SETTINGS.filter(([label]) => {
    // Subscription is hidden when Premium comes only from an organization; the Families sponsorship needs an Enterprise organization.
    if (label === 'Subscription') return data.premium !== 'organization';
    if (label === 'Free Bitwarden Families') return organizations.some(o => o.plan === 'enterprise');
    return true;
  }).map(([label, route]) => {
    const target = route || (account.premium.status === 'none' || account.premium.status === 'canceled' ? '/settings/subscription/premium' : '/settings/subscription/user-subscription');
    const prefix = route ? route : '/settings/subscription';
    return navRow({label, path:target, active:path === prefix || path.startsWith(prefix + '/')});
  });
  rows.push(section('Manage', [
    navRow({label:'My folders', iconName:'folder', path:'/folders', active:path.startsWith('/folders')}),
    navRow({label:'Archive', iconName:'archive', active:path === '/vault/archive', end:archiveChip,
      onClick:() => openArchive(data)}),
    navRow({label:'Trash', iconName:'trash', path:'/vault/trash', active:path === '/vault/trash'}),
    navGroup({key:'settings', label:'Settings', iconName:'cog', active:path.startsWith('/settings'), children:settingsChildren})
  ]));
  return rows;
}

// A pinned shared folder's options in the side navigation.
function pinMenu(anchor, org, pin, refresh) {
  openMenu(anchor, [{label:'Unpin from sidebar', icon:'pin', onSelect:async () => {
    try {
      const result = await write('keyhollow.collection.pin', {organization_id:org.id, id:pin.id, pinned:false});
      toast(result.message);
      refresh();
    } catch (error) { errorToast(error); }
  }}], {label:'Options for ' + pin.name.split('/').pop()});
}

// Archive is a button: without Premium and with nothing archived it offers the upgrade instead.
async function openArchive(data) {
  if (data.premium) return go('/vault/archive');
  try {
    const {count} = await read('keyhollow.items.list', {scope:'archive'});
    if (count) go('/vault/archive'); else premiumRequired();
  } catch (error) { errorToast(error); }
}

function organizationMenu(anchor, org, path, refresh) {
  openMenu(anchor, [{label:'Leave', icon:'sign-out', danger:true, onSelect:async () => {
    if (!await confirm({title:org.name, text:'Are you sure you want to leave this organization?'})) return;
    try {
      await write('keyhollow.organization.leave', {organization_id:org.id});
      toast('You left the organization');
      if (path.startsWith('/vault/' + org.id)) go('/vault'); else refresh();
    } catch (error) { errorToast(error); }
  }}], {label:'Vault options'});
}

// The Admin Console entries, in the inventory's order, from the organization's areas and plan.
function adminEntries(org, path) {
  const base = '/organizations/' + encodeURIComponent(org.id);
  const area = name => org.areas.find(a => a.area === name)?.access;
  const can = name => area(name) && area(name) !== 'denied';
  const row = (label, iconName, route, prefix = route) => navRow({label, iconName, path:base + '/' + route, active:path === base + '/' + prefix || path.startsWith(base + '/' + prefix + '/')});
  const child = (label, route) => navRow({label, path:base + '/' + route, active:path === base + '/' + route});
  const rows = [];
  // Entries whose pages cannot work in Keyhollow stay in place, disabled, with the reason.
  const unavailable = (label, iconName, reason) => h('div', {class:'nav-row nav-unavailable'}, withReason(h('button', {type:'button', class:'nav-link'},
    h('span', {class:'nav-icon'}, icon(iconName)), h('span', {class:'nav-text'}, label)), reason, {block:true}));
  if (org.plan === 'enterprise' && area('reports') === 'allowed') {
    rows.push(unavailable('Access Intelligence', 'dashboard', 'Access Intelligence opens when Bitwarden\'s server turns on the organization\'s Access Intelligence ability, as it does for Enterprise, for members who can access reports. The feature flag that is off by default only swaps in a newer version of the same page. Keyhollow does not build this page.'));
    rows.push(unavailable('Privileged Controls', 'lock', 'Privileged Controls appear only while the feature flag pm-37044-pam-v-0 is on, and it is off by default.'));
  }
  if (can('shared_folders')) rows.push(row('Shared folders', 'shared-folder', 'vault'));
  if (can('members')) rows.push(row('Members', 'user', 'members'));
  if (can('groups') && org.abilities.groups) rows.push(row('Groups', 'users', 'groups'));
  if (can('reports') || can('event_logs')) {
    rows.push(navGroup({key:'admin-reporting', label:org.abilities.event_logs ? 'Reporting' : 'Reports', iconName:'sliders', active:path.startsWith(base + '/reporting'),
      children:[(area('event_logs') === 'allowed' || org.me.role === 'owner') && child('Event logs', 'reporting/events'), can('reports') && child('Reports', 'reporting/reports')].filter(Boolean)}));
  }
  if (can('billing')) {
    rows.push(navGroup({key:'admin-billing', label:'Billing', iconName:'billing', active:path.startsWith(base + '/billing'),
      children:[child('Subscription', 'billing/subscription'), child('Payment details', 'billing/payment-details'), child('Billing history', 'billing/history')]}));
  }
  if (org.plan === 'teams' || org.plan === 'enterprise') rows.push(row('Integrations', 'msp', 'integrations'));
  const settings = [can('organization_info') && child('Organization info', 'settings/account'), area('policies') === 'allowed' && child('Policies', 'settings/policies'),
    org.me.role === 'owner' && (org.plan === 'teams' || org.plan === 'enterprise') && child('Two-step login', 'settings/two-factor'),
    can('import_export') && child('Import', 'settings/tools/import'), can('import_export') && child('Export', 'settings/tools/export'),
    org.plan === 'enterprise' && child('Claimed domains', 'settings/domain-verification'), org.plan === 'enterprise' && child('Single sign-on', 'settings/sso'),
    org.plan === 'enterprise' && child('Device approvals', 'settings/device-approvals'), (org.plan === 'teams' || org.plan === 'enterprise') && ['owner', 'admin'].includes(org.me.role) && child('SCIM provisioning', 'settings/scim')].filter(Boolean);
  if (settings.length) rows.push(navGroup({key:'admin-settings', label:'Settings', iconName:'cog', active:path.startsWith(base + '/settings'), children:settings}));
  return rows;
}

function productSwitcher(data, product, organization) {
  const admin = product === 'admin';
  const tile = h('span', {class:['tile', 'tile-md', admin ? 'tile-grey' : 'tile-soft'], 'aria-hidden':'true'}, icon(admin ? 'admin-console' : 'lock'));
  const button = h('button', {type:'button', class:'switcher-button', 'aria-label':'Switch products', 'aria-haspopup':'menu', 'aria-expanded':'false',
    title:admin ? 'Admin Console' : 'Password Manager'},
    h('span', {class:'switcher-label'}, tile, h('span', {}, admin ? 'Admin Console' : 'Password Manager')), icon('up-down', {className:'switcher-chevron'}));
  button.addEventListener('click', () => {
    const target = organization && data.adminOrganizations.some(o => o.id === organization.id) ? organization : data.adminOrganizations[0];
    openMenu(button, [
      {label:'Password Manager', icon:'lock', check:!admin, active:!admin, onSelect:() => go('/vault')},
      target && {label:'Admin Console', icon:'admin-console', check:admin, active:admin, onSelect:() => go('/organizations/' + target.id)},
      {divider:true},
      {label:'Get Secrets Manager', icon:'cli', description:'Secure your infrastructure', end:'angle-right', disabled:true,
        reason:'Secrets Manager is a separate Bitwarden product with its own data, which Keyhollow does not include.'}
    ], {label:'Switch products', align:'start'});
  });
  return button;
}

function organizationSwitcher(data, organization) {
  const others = data.adminOrganizations;
  const warning = o => !o.enabled && h('span', {class:'nav-warning', title:'Organization suspended', role:'img', 'aria-label':'Organization suspended'}, icon('warning'));
  return navGroup({key:'org-switcher', label:organization.name, tile:vaultTile(orgVault(organization)), active:false, end:warning(organization),
    children:others.map(o => navRow({label:o.name, tile:vaultTile(orgVault(o)), path:'/organizations/' + o.id, active:o.id === organization.id, end:warning(o)}))});
}

const HELP_REASON = 'The help centre is an outside site; Keyhollow runs without outside sites.';
const APPS_REASON = 'The Bitwarden apps are downloads from an outside site; Keyhollow runs without outside sites.';
function accountMenu(data) {
  const {account} = data;
  const name = account.name || account.email;
  const trigger = h('button', {type:'button', class:'account-trigger', 'aria-haspopup':'menu', 'aria-expanded':'false', 'aria-label':'Account menu for ' + name},
    avatar(account), h('span', {class:'account-text'}, h('span', {}, name), h('small', {}, account.email)));
  trigger.addEventListener('click', () => openMenu(trigger, [
    {header:[avatar(account), h('span', {}, 'Logged in as', h('strong', {}, name))]},
    {divider:true},
    {label:'Account settings', icon:'user', onSelect:() => go('/settings/account')},
    {label:'Get help', icon:'question-circle', reason:HELP_REASON, onSelect:() => explainNotHere({feature:'Bitwarden\'s help centre', reason:HELP_REASON})},
    {label:'Get the apps', icon:'download', reason:APPS_REASON, onSelect:() => explainNotHere({feature:'The download page for the Bitwarden apps', reason:APPS_REASON})},
    {divider:true},
    {label:'Lock now', icon:'lock', onSelect:() => sessionAction('keyhollow.session.lock', '/lock')},
    {label:'Log out', icon:'sign-out', onSelect:() => sessionAction('keyhollow.session.logout', '/login')}
  ], {label:'Account menu', align:'start'}));
  return trigger;
}

async function sessionAction(tool, route) {
  try {
    await write(tool, {}, {fresh:true});
    go(route);
  } catch (error) { errorToast(error); }
}

export function renderShell(root, {data, location, product = 'pm', organization = null, refresh}) {
  const admin = product === 'admin';
  const path = location.path;
  closeMenu();
  // admin.css applies only under this class, so its rules never reach Password Manager pages.
  document.body.classList.toggle('admin-console', admin);
  const layout = h('div', {class:['layout', memory.collapsed && 'nav-collapsed']});
  const closeOverlay = () => layout.classList.remove('nav-open');
  expandNavigation = () => { if (memory.collapsed) toggleNav(); };
  const toggleNav = () => {
    if (window.matchMedia('(max-width: 679px)').matches) { layout.classList.toggle('nav-open'); if (layout.classList.contains('nav-open')) nav.querySelector('a, button')?.focus(); return; }
    memory.collapsed = !memory.collapsed;
    layout.classList.toggle('nav-collapsed', memory.collapsed);
    navToggle.replaceChildren(icon(memory.collapsed ? 'expand-nav' : 'collapse-nav'));
    navToggle.setAttribute('aria-expanded', String(!memory.collapsed));
  };
  const logo = () => h('a', {class:'nav-logo', href:admin ? href('/organizations/' + organization.id) : href('/vault'), title:admin ? 'Admin Console' : 'Password Manager',
    'aria-label':admin ? 'Admin Console' : 'Password Manager'}, h('img', {src:'/favicon.svg', alt:''}), h('span', {class:'logo-word'}, 'Keyhollow'));
  const navToggle = iconButton(memory.collapsed ? 'expand-nav' : 'collapse-nav', 'Toggle side navigation', {className:'nav-toggle', onClick:toggleNav});
  navToggle.setAttribute('aria-expanded', String(!memory.collapsed));
  navToggle.setAttribute('aria-controls', 'side-navigation');
  const entries = admin ? adminEntries(organization, path) : passwordManagerEntries(data, path, refresh);
  const nav = h('nav', {class:['sidenav', admin && 'admin'], id:'side-navigation', 'aria-label':'Side navigation'},
    h('div', {class:'sidenav-header'}, logo(), navToggle),
    h('div', {class:'sidenav-pinned'}, productSwitcher(data, product, organization), admin && organizationSwitcher(data, organization)),
    h('div', {class:'sidenav-body'}, entries),
    h('div', {class:'sidenav-footer'}, accountMenu(data)));
  // On narrow screens the navigation overlays the page and closes after any navigation.
  nav.addEventListener('click', event => { if (event.target.closest('a[href]')) closeOverlay(); });
  nav.addEventListener('keydown', event => { if (event.key === 'Escape' && layout.classList.contains('nav-open')) { closeOverlay(); mobileToggle.focus(); } });
  const mobileToggle = iconButton('menu', 'Toggle side navigation', {onClick:toggleNav});
  const mobileBar = h('div', {class:['mobile-bar', admin && 'admin']}, mobileToggle, logo());
  const headerNode = h('header', {class:'page-header'});
  const body = h('div', {class:'page-body'});
  const main = h('main', {class:'main', id:'main-content', tabindex:'-1'}, headerNode, body);
  layout.append(mobileBar, nav, h('div', {class:'nav-backdrop', onclick:closeOverlay}), main);
  clear(root, layout);

  const shell = {main, body, layout,
    title(text) { document.title = (text ? text + ' | ' : '') + 'Keyhollow Web vault'; },
    fill(on = true) { main.classList.toggle('fill', on); },
    header({title, tile, breadcrumbs, titleMenu, subtitle, actions = [], tabs} = {}) {
      const heading = breadcrumbs?.length ? breadcrumbs.at(-1).label : title;
      const h1 = h('h1', {title:heading}, tile, h('span', {class:'title-text'}, heading));
      // The web vault draws a page with parents as one 20 px line: each parent, an arrow, and the page itself as the heading.
      const titleRow = breadcrumbs?.length > 1
        ? h('div', {class:'page-title crumbs'}, h('nav', {class:'breadcrumbs', 'aria-label':'Breadcrumbs'},
          breadcrumbs.slice(0, -1).flatMap(c => [h('a', {href:c.href}, c.tile || (c.icon && icon(c.icon)), h('span', {class:'title-text'}, c.label)),
            h('span', {class:'sep', 'aria-hidden':'true'}, icon('angle-right'))]), h1), titleMenu)
        : h('div', {class:'page-title'}, h1, titleMenu);
      clear(headerNode,
        h('div', {class:'page-header-row'},
          h('div', {class:'page-title-block'}, titleRow, subtitle && h('div', {class:'page-subtitle'}, subtitle)),
          [actions].flat().filter(Boolean).length ? h('div', {class:'page-actions'}, actions) : null),
        tabs?.length ? h('nav', {class:'page-tabs', 'aria-label':heading + ' tabs'}, tabs.map(t => h('a', {href:t.href, class:t.active && 'active',
          'aria-current':t.active ? 'page' : null}, t.label))) : null);
    }};
  return shell;
}
