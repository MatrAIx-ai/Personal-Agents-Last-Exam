/*
 * Reports: the reports home with its six cards, the five vault health reports and the
 * Data breach report.
 *
 *   REPORTS_ROUTES  "/reports" and "/reports/:report", where :report is the web vault's
 *                   route name, such as "exposed-passwords-report".
 *
 * The home page uses the web vault's classic card layout: a locked report shows its
 * card in greyscale with an "Upgrade" chip, and opening it shows the reports upgrade
 * prompt and stays on the home page. Each report runs keyhollow.report.get when it
 * opens. A row's name opens the item dialog of the vault pages, and the report runs
 * again after the dialog changed the item. The pictures are Bitwarden's own, in
 * public/report-art/ with their source and licence. A breach shows Have I Been Pwned's
 * logo from public/breach-logos/, found by the file name in the breach's logo_path
 * through the icon manifest, and a generic picture when the manifest lists none.
 */
import {h, clear} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read} from '../core/api.js';
import {go, href} from '../core/router.js';
import {date} from '../core/format.js';
import {button, busy, upgradeChip} from '../components/controls.js';
import {dataTable} from '../components/table.js';
import {formField, textBox, checkEmail} from '../components/forms.js';
import {errorToast} from '../components/toast.js';
import {closeMenu} from '../components/menu.js';
import {needsUpgrade} from '../components/upgrade.js';
import {premiumNudge} from '../components/nudge.js';
import {loadVaultContext} from './vault.js';
import {itemIcon, openItemDialog} from './item.js';

const REPORTS = [
  {route:'exposed-passwords-report', kind:'exposed_passwords', title:'Exposed passwords', art:'exposed-passwords', premium:true,
    description:'Passwords exposed in a data breach are easy targets for attackers. Change these passwords to prevent potential break-ins.'},
  {route:'reused-passwords-report', kind:'reused_passwords', title:'Reused passwords', art:'reused-passwords', premium:true,
    description:'Reusing passwords makes it easier for attackers to break into multiple accounts. Change these passwords so that each is unique.'},
  {route:'weak-passwords-report', kind:'weak_passwords', title:'Weak passwords', art:'weak-passwords', premium:true,
    description:'Weak passwords can be easily guessed by attackers. Change these passwords to strong ones using the password generator.'},
  {route:'unsecured-websites-report', kind:'unsecured_websites', title:'Unsecure websites', art:'unsecured-websites', premium:true,
    description:'URLs that start with http:// don’t use the best available encryption. Change the login URIs for these accounts to https:// for safer browsing.'},
  {route:'inactive-two-factor-report', kind:'inactive_two_step', title:'Inactive two-step login', art:'inactive-two-step', premium:true,
    description:'Two-step login adds a layer of protection to your accounts. Set up two-step login using Bitwarden authenticator for these accounts or use an alternative method.'},
  {route:'breach-report', kind:'data_breach', title:'Data breach', art:'data-breach', premium:false,
    description:'Breached accounts can expose your personal information. Secure breached accounts by enabling 2FA or creating a stronger password.'}
];

const reportsNudge = () => premiumNudge({title:'Find and fix security risks with reports', badge:true,
  text:'Health reports scan every item in your vault and flag what to fix.',
  features:['Weak, reused, and exposed passwords', 'Unsecure websites', 'Inactive two-step login']});

/* ---------------- the reports home ---------------- */

function homePage(ctx) {
  ctx.shell.header({title:'Reports'});
  const locked = r => r.premium && !ctx.data.premium;
  const cards = REPORTS.map(r => {
    const card = h('a', {class:['report-tile', locked(r) && 'locked'], href:href('/reports/' + r.route),
      // A locked report stays on this page and offers the upgrade, as the web vault's route guard does.
      onclick:locked(r) ? event => { event.preventDefault(); reportsNudge(); } : null},
    h('span', {class:'report-tile-art'}, h('img', {src:'/public/report-art/' + r.art + '.svg', alt:''})),
    h('span', {class:'report-tile-text'}, h('h3', {}, r.title), h('p', {}, r.description)));
    return h('div', {class:'report-tile-cell'}, card, locked(r) ? upgradeChip(() => reportsNudge()) : null);
  });
  ctx.shell.body.append(h('div', {class:'reports-home'},
    h('p', {class:'reports-intro'}, 'Identify and close security gaps in your online accounts by clicking the reports below.'),
    h('div', {class:'report-tiles'}, cards)));
}

/* ---------------- one report ---------------- */

async function reportPage(ctx) {
  const spec = REPORTS.find(r => r.route === ctx.params.report);
  if (!spec) return go('/reports', {replace:true});
  if (spec.premium && !ctx.data.premium) { go('/reports', {replace:true}); reportsNudge(); return undefined; }
  ctx.shell.title(spec.title);
  ctx.shell.header({breadcrumbs:[{label:'Reports', href:href('/reports'), icon:'sliders'}, {label:spec.title}]});
  return spec.kind === 'data_breach' ? breachReport(ctx, spec) : vaultReport(ctx, spec);
}

const banner = ({variant, title, text}) => h('div', {class:['callout', variant], role:'status'}, icon(variant === 'success' ? 'check-circle' : 'error'),
  h('div', {}, h('p', {class:'callout-title'}, title), h('p', {}, text)));
const ownerOf = row => row.organization_id ?? 'my_vault';
// The extra column of each report, its heading and how it sorts.
const EXTRA = {
  exposed_passwords:{label:'Times exposed', sort:r => r.times_exposed, render:r => h('span', {class:'badge warning'}, 'Exposed ' + r.times_exposed.toLocaleString('en-US') + ' time(s)')},
  reused_passwords:{label:'Times reused', render:r => h('span', {class:'badge warning'}, 'Reused ' + r.times_reused + ' times')},
  // "Very Weak" covers scores 0 and 1, which rank together, as the web vault sorts them.
  weak_passwords:{label:'Weakness', sort:r => r.weakness.label === 'Very Weak' ? 1 : 0, render:r => h('span', {class:['badge', r.weakness.variant]}, r.weakness.label)},
  // Only a web address becomes a link, so a record cannot run script from the page.
  inactive_two_step:{label:'', render:r => /^https:\/\//.test(r.instructions_url || '') ? h('a', {class:'folder-chip instructions-link', href:r.instructions_url, target:'_blank', rel:'noopener noreferrer'},
    h('span', {}, 'Instructions'), icon('external-link')) : null}
};
const SORTABLE = ['exposed_passwords', 'weak_passwords'];

async function vaultReport(ctx, spec) {
  const {shell} = ctx;
  let context = null, report = null, owner = 'all', uris = new Map(), dialog = null, destroyed = false;
  let sort = {key:'extra', direction:'desc'};
  const spinner = h('p', {class:'report-loading', title:'Loading'}, h('span', {class:'spinner', 'aria-hidden':'true'}), h('span', {class:'sr-only'}, 'Loading'));
  const check = spec.kind === 'exposed_passwords' ? button('Check exposed passwords', {variant:'primary', onClick:event => busy(event.currentTarget, run)}) : null;
  const results = h('div', {class:'report-results'});
  shell.body.append(h('div', {class:'report-page'}, h('p', {class:'report-description'}, spec.description), check ? h('div', {class:'report-actions'}, check) : spinner, results));

  async function run() {
    let fresh, list;
    try {
      [{report:fresh}, {items:list}] = await Promise.all([read('keyhollow.report.get', {kind:spec.kind}), read('keyhollow.items.list', {scope:'all'})]);
    } catch (error) {
      if (needsUpgrade(error)) { go('/reports', {replace:true}); reportsNudge(); } else errorToast(error);
      return;
    }
    if (destroyed) return;
    report = fresh;
    // The report rows carry no websites, so a login's site icon comes from the vault list.
    uris = new Map(list.map(i => [i.id, i.uri]));
    // After a change the chosen owner stays while more than two items remain.
    if (owner !== 'all' && !(report.rows.length > 2 && report.owner_filter?.some(o => o.id === owner))) owner = 'all';
    draw();
  }

  function draw() {
    const rows = report.rows.filter(r => owner === 'all' || ownerOf(r) === owner);
    const parts = [banner(report.banner)];
    if (report.owner_filter) parts.push(ownerFilter(report.owner_filter));
    if (report.rows.length) parts.push(h('div', {class:'table-card report-table'}, table(sorted(rows)).el));
    clear(results, parts);
  }
  function ownerFilter(options) {
    if (options.length <= 5) {
      return h('div', {class:'segmented owner-filter', role:'group', 'aria-label':'Add Access Filter'}, options.map(o =>
        h('button', {type:'button', 'aria-pressed':String(o.id === owner), onclick:() => { owner = o.id; draw(); }}, h('span', {}, o.label), h('span', {class:'berry'}, o.count))));
    }
    const select = h('select', {class:'owner-select', 'aria-label':'Add Access Filter', onchange:event => { owner = event.target.value; draw(); }},
      options.map(o => h('option', {value:o.id, selected:o.id === owner}, o.label + ' (' + o.count + ')')));
    return h('div', {class:'field-box owner-select-box'}, select);
  }
  function sorted(rows) {
    if (!SORTABLE.includes(spec.kind)) return rows;
    const by = {name:r => r.name.toLowerCase(), vault:r => r.vault_name.toLowerCase(), extra:EXTRA[spec.kind].sort}[sort.key];
    const sign = sort.direction === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => { const x = by(a), y = by(b); return sign * (x < y ? -1 : x > y ? 1 : 0); });
  }
  function table(rows) {
    const sortable = SORTABLE.includes(spec.kind);
    const columns = [
      {key:'icon', label:'', className:'col-report-icon', render:r => itemIcon({type:'login', uri:uris.get(r.item_id)}, context || {preferences:ctx.data.preferences})},
      {key:'name', label:'Name', sortable, className:'col-report-name', render:nameCell},
      {key:'vault', label:'Vault', sortable, className:'col-report-vault', render:r => h('span', {class:'badge'}, r.vault_name)}];
    if (EXTRA[spec.kind]) columns.push({key:'extra', label:EXTRA[spec.kind].label, sortable, align:spec.kind === 'inactive_two_step' ? null : 'end',
      className:'col-report-extra', render:EXTRA[spec.kind].render});
    return dataTable({columns, rows, rowKey:r => r.item_id, label:spec.title, sort:sortable ? sort : null,
      onSort:key => { sort = {key, direction:sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc'}; draw(); }});
  }
  function nameCell(r) {
    const marks = [r.organization_id && icon('shared-folder', {label:'Shared'}), r.has_attachments && icon('paperclip', {label:'Attachments'})].filter(Boolean);
    const name = r.can_open ? h('button', {type:'button', class:'item-name', title:'Edit item - ' + r.name, onclick:() => openItem(r)}, r.name) : h('span', {class:'item-name'}, r.name);
    return h('div', {class:'name-text'}, h('div', {class:'name-line'}, name, marks.length ? h('span', {class:'marks'}, marks) : null),
      r.subtitle && h('span', {class:'item-sub'}, r.subtitle));
  }
  // The item dialog asks for the master password first when the item has re-prompt on.
  async function openItem(r) {
    if (dialog) return;
    try { context = context || await loadVaultContext(ctx); } catch (error) { return errorToast(error); }
    let changed = false;
    dialog = await openItemDialog({id:r.item_id, action:'view', context, onChanged:() => { changed = true; },
      onRoute:mode => {
        if (mode) return;
        dialog = null;
        if (changed && !destroyed) run();
      }});
  }

  const first = Promise.all([run(), loadVaultContext(ctx).then(c => { context = c; }).catch(() => {})]);
  if (check) await busy(check, () => first); else { await first; spinner.remove(); }
  if (report) draw();
  return {destroy() { destroyed = true; closeMenu(); dialog?.close({quiet:true}); }};
}

/* ---------------- Data breach ---------------- */

// Have I Been Pwned's descriptions are HTML; the page shows their text only, as untrusted HTML is shown here.
const textOf = html => new DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent;
// A breach date is a day without a time, so it is not moved into any time zone.
const day = value => new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'}).format(new Date(value + 'T00:00:00Z'));

function breachReport(ctx, spec) {
  const email = textBox({type:'email', value:ctx.data.account.email, autocomplete:'email'});
  const field = formField({label:'Email', required:true, control:email.box, hint:'Check any email addresses that you use.', className:'breach-email'});
  email.input.addEventListener('input', () => checkEmail(field, email.input.value));
  const submit = button('Check breaches', {variant:'primary', type:'submit'});
  const result = h('div', {class:'breach-result', 'aria-live':'polite'});
  const form = h('form', {novalidate:true, class:'breach-form'}, field.el, submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!checkEmail(field, email.input.value)) return;
    busy(submit, async () => {
      try {
        const [{report}, logos] = await Promise.all([read('keyhollow.report.get', {kind:'data_breach', email:email.input.value.trim().toLowerCase()}), loadBreachLogos()]);
        clear(result, banner(report.banner), report.breaches.length ? h('ul', {class:'breach-list'}, report.breaches.map(b => breachRow(b, logos))) : null);
      } catch (error) {
        if (error.code === 'invalid_value' && /^Email: /.test(error.message)) field.setError(error.message.replace(/^Email: /, ''));
        else clear(result, h('p', {}, 'An error occurred trying to load the report. Try again...'));
      }
    });
  });
  ctx.shell.body.append(h('div', {class:'report-page'}, h('p', {class:'report-description'}, spec.description), form, result));
}

// The page loads images from its own origin only, so it shows the logos the App ships, listed in the icon manifest.
let breachLogos = null;
async function loadBreachLogos() {
  if (breachLogos) return breachLogos;
  try {
    const manifest = await (await fetch('/public/site-icons/manifest.json')).json();
    breachLogos = new Map((manifest.breach_logos || []).map(l => [l.file, '/public/breach-logos/' + l.file]));
  } catch { breachLogos = new Map(); }
  return breachLogos;
}
const logoFile = path => String(path || '').split(/[?#]/)[0].split('/').pop();

function breachRow(b, logos) {
  const logo = logos.get(logoFile(b.logo_path));
  return h('li', {class:'breach-row'},
    logo ? h('img', {class:'breach-logo-image', src:logo, alt:''}) : h('div', {class:'breach-logo', 'aria-hidden':'true'}, icon('warning')),
    h('div', {class:'breach-main'}, h('h3', {}, b.title), h('p', {}, textOf(b.description)),
      h('p', {class:'breach-classes-label'}, 'Compromised data:'), h('ul', {class:'breach-classes'}, b.data_classes.map(c => h('li', {}, c)))),
    h('dl', {class:'breach-facts'},
      h('dt', {}, 'Website'), h('dd', {}, b.domain || '—'),
      h('dt', {}, 'Affected users'), h('dd', {}, Number(b.pwn_count).toLocaleString('en-US')),
      h('dt', {}, 'Breach occurred'), h('dd', {}, day(b.breach_date)),
      h('dt', {}, 'Breach reported'), h('dd', {}, date(b.added_date))));
}

export const REPORTS_ROUTES = [
  {path:'/reports', layout:'app', title:'Reports', page:homePage},
  {path:'/reports/:report', layout:'app', title:'Reports', page:reportPage}
];
