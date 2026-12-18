// Keyhollow web vault. Each page reads the Agent tools through the Host's
// bridge every time it opens, and each action is one Agent tool call, so the
// page and any MCP client see the same state. Nothing is kept in browser storage.
import {el} from '/shared/client.js';

const TYPE = {login:'Login', card:'Card', identity:'Identity', note:'Secure note'};
const TYPE_PLURAL = {login:'Logins', card:'Cards', identity:'Identities', note:'Secure notes'};
const LEVEL = {view:'Can view', edit:'Can edit', manage:'Can manage', none:'No access'};
const ROLE = {organizer:'Organizer', member:'Member'};
const MEMBER_STATUS = {active:'Active', invited:'Invited', left:'Left', removed:'Removed'};
const LINK_STATUS = {active:'Active', expired:'Expired', exhausted:'View limit reached', revoked:'Revoked'};
const LINK_REVOKED = {revoked_by_member:'Revoked by hand', item_trashed:'Revoked when the item went to the trash', creator_departed:'Revoked when its creator left'};
const ARRANGEMENT_STATUS = {offered:'Invitation sent', ready:'Accepted', revoked:'Revoked'};
const REQUEST_STATUS = {pending:'Waiting', approved:'Approved', declined:'Declined', granted:'Granted after the waiting period'};
const FIELD = {username:'Username', password:'Password', urls:'Websites', totp_seed:'Authenticator key', one_time_code:'Verification code',
  passkey:'Passkey', cardholder:'Cardholder name', number:'Card number', expiry:'Expiration', security_code:'Security code', note:'Note',
  full_name:'Full name', date_of_birth:'Date of birth', address:'Address', document_number:'Document number', title:'Name', tags:'Tags',
  favourite:'Favourite'};
const WEAK = {too_short:'Too short', too_few_character_classes:'Too few kinds of characters', common_password:'A commonly used password'};
const CLASSES = [['lower', 'Lowercase (a–z)'], ['upper', 'Uppercase (A–Z)'], ['digits', 'Numbers (0–9)'], ['symbols', 'Symbols (!#$%&*+=?@^_~)']];
const TYPE_FIELDS = {login:['username', 'password', 'totp_seed', 'urls'], card:['cardholder', 'number', 'expiry', 'security_code'],
  identity:['full_name', 'date_of_birth', 'address', 'document_number'], note:['note']};
const SECRET = new Set(['password', 'totp_seed', 'one_time_code', 'number', 'security_code', 'note', 'document_number']);
const REQUIRED = {login:'password', card:'number', note:'note', identity:'full_name'};
const ERRORS = {
  stale_version:'Keyhollow changed after this page was loaded, so nothing was saved. Reload to see the latest version, then try again.',
  vault_access_denied:'You do not have the access this needs in that vault.',
  not_found:'This record does not exist, or it is no longer available to you.',
  item_trashed:'This item is in the trash. Restore it before changing it.',
  item_purged:'This item was deleted for good when its time in the trash ended.',
  field_not_secret:'That field is not a secret, so there is nothing to reveal.',
  empty_patch:'Nothing changed, so there was nothing to save.',
  link_closed:'This share link is no longer active: it has expired, reached its view limit or been revoked.',
  request_closed:'This request can no longer be answered. It was already answered, or its waiting period ended and access was granted.',
  arrangement_closed:'This emergency access was already revoked.',
  limit_reached:'You already have the most emergency contacts allowed. Revoke one before adding another.',
  already_member:'This person is already a member or already has an open invitation.',
  already_exists:'A vault with this name already exists.',
  role_not_allowed:'Only an organizer of the household can do this.',
  not_a_member:'That person is not an active member of the household.',
  last_manager:'Every shared vault must keep at least one active member who can manage it. Give someone else manage access first.',
  personal_vault:'A personal vault cannot be shared with other members.',
  invalid_transition:'This member has already left or been removed.',
  invalid_window:'Activity can be shown for at most 92 days at a time.',
  permission_denied:'This action is not allowed for your account in this session.',
  idempotency_conflict:'This form was already sent with different values. Reload the page and try again.',
  invalid_arguments:'Some of the values are not in the expected form.',
  host:'The Keyhollow host could not complete the request.'
};

class AppError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
// App messages for invalid values state the rule; only internal field and option names are replaced.
const plain = text => String(text || '').replace(/anyone_with_link/g, 'anyone with the link')
  .replace(/\b[a-z]+(?:_[a-z]+)+\b/g, word => FIELD[word] ? FIELD[word].toLowerCase() : word.replace(/_/g, ' '));
function explain(error) {
  if (error.code === 'invalid_value' && error.message) return plain(error.message);
  if (error.code === 'host') return error.message || ERRORS.host;
  return ERRORS[error.code] || plain(error.message) || 'Something went wrong.';
}

// Transport. Only the Host's session, discovery and business-call endpoints exist.
let csrf = '', allowed = new Set(), pageVersion = null;
const pending = new Map(), revealed = new Map();
async function http(url, body) {
  let r;
  try {
    r = await fetch(url, body === undefined ? {} :
      {method:'POST', headers:{'Content-Type':'application/json', 'X-Pale-CSRF':csrf}, body:JSON.stringify(body)});
  } catch {
    throw new AppError('host', 'The connection to the Keyhollow host was interrupted. Check that it is running and try again; sending the same form again will not repeat a change.');
  }
  let out;
  try { out = await r.json(); } catch { out = {}; }
  if (!r.ok) throw new AppError('host', out.error || ERRORS.host);
  return out;
}
async function call(name, args = {}) {
  const r = await http('/api/call', {name, arguments:args});
  if (!['ok', 'committed'].includes(r.status)) throw new AppError(r.status, r.message);
  return r;
}
const older = (a, b) => a.epoch < b.epoch || (a.epoch === b.epoch && a.revision < b.revision);
// The earliest version a page read is the one its forms send, so any change after that read is reported as stale.
function reader() {
  const read = async (name, args = {}) => {
    const r = await call(name, args);
    if (!read.version || older(r.version, read.version)) read.version = r.version;
    return r;
  };
  read.version = null;
  return read;
}
// A retry of an unchanged write reuses its request_id, so a lost reply never repeats the effect.
async function write(name, args, version) {
  if (!version) throw new AppError('stale_version');
  const payload = {...args, expected_version:version}, key = name + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  const result = await call(name, {...payload, request_id:pending.get(key)});
  pending.delete(key);
  return result;
}
const can = name => allowed.has(name);

// Presentation helpers.
let ctx = {zone:'UTC', now:new Date().toISOString(), account:null, organization:null};
const formatter = options => new Intl.DateTimeFormat('en-US', {timeZone:ctx.zone, ...options});
const fmtDateTime = iso => iso ? formatter({dateStyle:'medium', timeStyle:'short'}).format(new Date(iso)) : '—';
const fmtDate = iso => iso ? formatter({dateStyle:'medium'}).format(new Date(iso)) : '—';
const fmtTime = iso => formatter({timeStyle:'short'}).format(new Date(iso));
const fmtLocalDate = ymd => ymd ? new Intl.DateTimeFormat('en-US', {timeZone:'UTC', dateStyle:'medium'}).format(new Date(ymd + 'T00:00:00Z')) : '—';
const plural = (n, word, many = word + 's') => n + ' ' + (n === 1 ? word : many);
const listText = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1);
const hours = h => h % 24 ? plural(h, 'hour') : plural(h / 24, 'day');
function until(iso) {
  const ms = Date.parse(iso) - Date.parse(ctx.now);
  if (ms <= 0) return 'now';
  return ms < 86400000 ? 'in ' + plural(Math.ceil(ms / 3600000), 'hour') : 'in ' + plural(Math.ceil(ms / 86400000), 'day');
}
function hue(text) {
  let h = 7;
  for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) % 7919;
  return h % 360;
}
function siteKey(url) {
  try { return new URL(url).hostname.replace(/\.example$/, '').split('.').at(-1); } catch { return null; }
}
const hostOf = url => { try { return new URL(url).hostname; } catch { return url; } };
// Each site gets its own two-letter mark and colour, drawn with CSS, so no icon service is called.
function mark(key, size = '') {
  const letters = String(key).replace(/[^A-Za-z0-9]/g, '');
  const node = el('span', {class:'mark ' + size, 'aria-hidden':'true'}, (letters[0] || '?').toUpperCase() + (letters[1] || '').toLowerCase());
  node.style.setProperty('--hue', hue(key));
  return node;
}
const fieldValue = (item, name) => item.fields.find(f => f.name === name && !f.secret)?.value;
function itemIcon(item, size = '') {
  if (item.type !== 'login') return el('span', {class:'glyph glyph-' + item.type + ' ' + size, 'aria-hidden':'true'});
  const urls = fieldValue(item, 'urls') || [];
  return mark((urls.length && siteKey(urls[0])) || item.title, size);
}
function itemSubtitle(item) {
  if (item.type === 'login') return fieldValue(item, 'username') || hostOf((fieldValue(item, 'urls') || [])[0] || '') || 'Login';
  if (item.type === 'card') return [fieldValue(item, 'cardholder'), fieldValue(item, 'expiry') && 'Expires ' + fieldValue(item, 'expiry')].filter(Boolean).join(' · ') || 'Card';
  if (item.type === 'identity') return fieldValue(item, 'full_name') || 'Identity';
  return 'Secure note';
}
function avatar(name, size = '') {
  const node = el('span', {class:'avatar ' + size, 'aria-hidden':'true'}, String(name || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase());
  node.style.setProperty('--hue', hue(name || '?'));
  return node;
}
const badge = (text, tone = 'neutral') => el('span', {class:'badge ' + tone}, text);
const MASK = '••••••••••';
let uidCounter = 0;
const uid = () => 'f' + (++uidCounter);
function select(options, value, attrs = {}) {
  const node = el('select', attrs, options.map(([v, label]) => el('option', {value:v}, label)));
  if (value !== undefined) node.value = value;
  return node;
}
function field(label, control, help) {
  const id = control.id || (control.id = uid());
  return el('div', {class:'field'}, el('label', {for:id}, label), control, help ? el('small', {}, help) : null);
}
function table(headers, rows, empty) {
  if (!rows.length) return el('div', {class:'empty'}, el('p', {}, empty));
  // On a phone each row becomes a small card, and the stylesheet names each value from this label.
  for (const row of rows.flat()) [...(row.children || [])].forEach((cell, i) => { if (headers[i]) cell.dataset.label = headers[i]; });
  return el('table', {class:'grid'}, el('thead', {}, el('tr', {}, headers.map(h => el('th', {scope:'col'}, h)))), el('tbody', {}, rows));
}
const card = (title, ...children) => el('section', {class:'card'}, title ? el('h2', {class:'card-title'}, title) : null, ...children);
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// Shell: visible navigation, page header and one reusable dialog.
const NAV = [['#/vault', 'Vault', 'vault'], ['#/links', 'Share links', 'links'], ['#/reports', 'Reports', 'reports'],
  ['#/emergency', 'Emergency access', 'emergency'], ['#/activity', 'Activity', 'activity']];
const ORG_NAV = [['#/organization/members', 'Members', 'members'], ['#/organization/vaults', 'Vault access', 'access']];
const status = el('p', {class:'status', role:'status', 'aria-live':'polite'});
const pageTitle = el('h1', {class:'page-title'});
const who = el('div', {class:'who'});
const content = el('main', {class:'content', id:'content', tabindex:'-1'});
const dialog = el('dialog', {class:'modal'});
const navLinks = [];
function navLink([href, label, key]) {
  const a = el('a', {href, class:'nav-link'}, el('span', {class:'ico ico-' + key, 'aria-hidden':'true'}), el('span', {}, label));
  navLinks.push([a, key]);
  return a;
}
function shell() {
  document.querySelector('#app').replaceChildren(el('div', {class:'shell'},
    el('nav', {class:'side', 'aria-label':'Keyhollow'},
      el('a', {href:'#/vault', class:'brand'}, el('span', {class:'brand-mark', 'aria-hidden':'true'}), el('span', {}, 'Keyhollow')),
      el('div', {class:'nav-group'}, NAV.map(navLink)),
      el('p', {class:'nav-heading'}, 'Household'),
      el('div', {class:'nav-group'}, ORG_NAV.map(navLink))),
    el('div', {class:'main'},
      el('header', {class:'topbar'}, pageTitle, status,
        el('button', {type:'button', class:'btn ghost small', onclick:() => render()}, 'Refresh'), who),
      content)), dialog);
}
function say(text, tone = 'ok') {
  status.textContent = text || '';
  status.dataset.tone = tone;
}

// Routing. The hash holds the page and its filters, so reload, back, forward and a direct visit agree.
function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/vault';
  const [path, query = ''] = raw.split('?');
  return {path, params:new URLSearchParams(query)};
}
const ROUTES = [
  [/^\/vault$/, vaultPage, 'vault'],
  [/^\/item\/new$/, (p, m, rd) => editPage(null, p, rd), 'vault'],
  [/^\/item\/([^/]+)\/edit$/, (p, m, rd) => editPage(decodeURIComponent(m[1]), p, rd), 'vault'],
  [/^\/item\/([^/]+)$/, (p, m, rd) => itemPage(decodeURIComponent(m[1]), p, rd), 'vault'],
  [/^\/trash$/, trashPage, 'vault'],
  [/^\/links$/, linksPage, 'links'],
  [/^\/organization\/members$/, membersPage, 'members'],
  [/^\/organization\/vaults$/, accessPage, 'access'],
  [/^\/reports$/, reportsPage, 'reports'],
  [/^\/reports\/([a-z-]+)$/, (p, m, rd) => reportPage(m[1], p, rd), 'reports'],
  [/^\/emergency$/, emergencyPage, 'emergency'],
  [/^\/activity$/, activityPage, 'activity']
];
let ticket = 0, lastPath = null, flash = null, focusSearch = false;
function navigate(hash, message) {
  flash = message || null;
  if (location.hash === hash) render(); else location.hash = hash;
}
async function render() {
  const mine = ++ticket, {path, params} = parseHash();
  if (path !== lastPath) { revealed.clear(); say(''); lastPath = path; }
  const route = ROUTES.find(([pattern]) => pattern.test(path));
  const section = route ? route[2] : null;
  for (const [a, key] of navLinks) a.setAttribute('aria-current', key === section ? 'page' : 'false');
  document.querySelector('#app').setAttribute('aria-busy', 'true');
  const rd = reader();
  try {
    const [tools, account] = await Promise.all([http('/api/tools'), rd('keyhollow.account.get')]);
    allowed = new Set(tools.tools.map(t => t.name));
    ctx = {zone:account.organization.time_zone, now:account.now, account:account.account, organization:account.organization};
    const page = route ? await route[1](params, path.match(route[0]), rd) : notFound();
    if (mine !== ticket) return;
    pageVersion = rd.version;
    who.replaceChildren(avatar(ctx.account.name, 'small'), el('div', {}, el('strong', {}, ctx.account.name),
      el('small', {}, ctx.organization.name + ' · ' + fmtDate(ctx.now))));
    pageTitle.textContent = page.title;
    document.title = page.title + ' · Keyhollow';
    content.replaceChildren(page.body);
    if (flash) { say(flash); flash = null; }
    if (focusSearch) {
      focusSearch = false;
      const box = content.querySelector('input[type=search]');
      if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
    }
  } catch (error) {
    if (mine !== ticket) return;
    pageVersion = null;
    pageTitle.textContent = 'Something went wrong';
    content.replaceChildren(problem(error));
  } finally {
    if (mine === ticket) document.querySelector('#app').setAttribute('aria-busy', 'false');
  }
}
function problem(error) {
  return el('div', {class:'problem', role:'alert'},
    el('h2', {}, error.code === 'vault_access_denied' ? 'You cannot open this vault' : error.code === 'not_found' ? 'Not found' : 'This page could not be opened'),
    el('p', {}, explain(error)),
    el('div', {class:'actions'}, el('button', {type:'button', class:'btn', onclick:() => render()}, 'Try again'),
      el('a', {href:'#/vault', class:'btn primary'}, 'Go to the vault')));
}
function notFound() {
  return {title:'Page not found', body:el('div', {class:'problem'}, el('h2', {}, 'There is no page at this address'),
    el('p', {}, 'Use the navigation on the left to open a page.'), el('a', {href:'#/vault', class:'btn primary'}, 'Go to the vault'))};
}

// Dialogs. A form keeps the version seen when it opened and shows a conflict rather than overwriting.
function openDialog({title, intro, body = [], submit, tone = 'primary', onSubmit, wide = false}) {
  const version = pageVersion, error = el('div', {class:'dialog-error', role:'alert'});
  const send = el('button', {type:'submit', class:'btn ' + tone}, submit);
  const form = el('form', {class:'dialog-form' + (wide ? ' wide' : ''), novalidate:true},
    el('header', {}, el('h2', {id:'dialog-title'}, title), intro ? el('p', {class:'muted'}, intro) : null),
    el('div', {class:'dialog-body'}, body), error,
    el('footer', {}, el('button', {type:'button', class:'btn', onclick:() => dialog.close()}, 'Cancel'), send));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    send.disabled = true;
    // The page counts as busy from the click until it has redrawn with the result, so
    // assistive technology and browser tests do not read the old page in between.
    document.querySelector('#app').setAttribute('aria-busy', 'true');
    error.replaceChildren();
    try {
      const done = await onSubmit(version) || {};
      dialog.close();
      if (done.to) navigate(done.to, done.message);
      else { await render(); say(done.message || 'Saved.'); }
      if (done.after) done.after();
    } catch (e) {
      document.querySelector('#app').setAttribute('aria-busy', 'false');
      error.replaceChildren(errorText(e));
    } finally { send.disabled = false; }
  });
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.replaceChildren(form);
  dialog.showModal();
  form.querySelector('input:not([type=hidden]):not([disabled]),textarea,select')?.focus();
}
function errorText(e) {
  const parts = [el('p', {}, explain(e))];
  if (e.code === 'stale_version') parts.push(el('button', {type:'button', class:'btn small', onclick:() => { dialog.open && dialog.close(); render(); }}, 'Reload the latest version'));
  return el('div', {class:'error-box'}, parts);
}
function confirmDialog(title, intro, submit, action, tone = 'primary') {
  openDialog({title, intro, submit, tone, onSubmit:action});
}

// Vault filters, shared by the vault, item and trash pages.
function vaultHref(params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return '#/vault' + (s ? '?' + s : '');
}
function filterPanel(vaults, params, active) {
  const current = {vault:params.get('vault'), type:params.get('type'), favourite:params.get('favourite'), q:params.get('q')};
  const link = (label, href, on, icon) => el('a', {href, class:'filter' + (on ? ' on' : ''), 'aria-current':on ? 'true' : 'false'}, icon, el('span', {}, label));
  const search = el('input', {type:'search', name:'q', placeholder:active === 'trash' ? 'Search the trash' : 'Search the vault', 'aria-label':'Search', value:current.q || ''});
  // Searching the trash stays in the trash; from any other page it searches the vault.
  const searchHref = value => active === 'trash' ? '#/trash' + (value ? '?q=' + encodeURIComponent(value) : '') : vaultHref({...current, q:value});
  let timer;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const next = searchHref(search.value.trim());
      focusSearch = true;
      if (active === 'item') { location.hash = next; return; }
      // Typing keeps one history entry and the focus; the list is read again through the tools.
      history.replaceState(null, '', next);
      render();
    }, 300);
  });
  const mine = vaults.filter(v => v.my_level !== 'none');
  const typeKey = current.favourite ? 'favourite' : current.type || 'all';
  const inVault = active === 'vault' || active === 'item';
  return el('aside', {class:'filters', 'aria-label':'Filters'},
    el('form', {role:'search', onsubmit:e => { e.preventDefault(); clearTimeout(timer); navigate(searchHref(search.value.trim())); }}, search),
    el('h3', {}, 'Vaults'),
    link('All vaults', vaultHref({...current, vault:null}), inVault && !current.vault, el('span', {class:'glyph glyph-vaults', 'aria-hidden':'true'})),
    mine.map(v => link(v.kind === 'personal' ? v.name + ' (you)' : v.name, vaultHref({...current, vault:v.id}), inVault && current.vault === v.id,
      el('span', {class:'glyph glyph-' + (v.kind === 'personal' ? 'personal' : 'shared'), 'aria-hidden':'true'}))),
    el('h3', {}, 'Items'),
    link('All items', vaultHref({vault:current.vault, q:current.q}), inVault && typeKey === 'all', el('span', {class:'glyph glyph-all', 'aria-hidden':'true'})),
    link('Favourites', vaultHref({vault:current.vault, q:current.q, favourite:'1'}), inVault && typeKey === 'favourite', el('span', {class:'glyph glyph-star', 'aria-hidden':'true'})),
    el('h3', {}, 'Types'),
    Object.keys(TYPE).map(t => link(TYPE_PLURAL[t], vaultHref({vault:current.vault, q:current.q, type:t}), inVault && typeKey === t,
      el('span', {class:'glyph glyph-' + t, 'aria-hidden':'true'}))),
    el('div', {class:'filter-end'}, link('Trash', '#/trash', active === 'trash', el('span', {class:'glyph glyph-trash', 'aria-hidden':'true'}))));
}

// Vault list.
async function vaultPage(params, _, rd) {
  const args = {};
  if (params.get('vault')) args.vault_id = params.get('vault');
  if (params.get('type')) args.type = params.get('type');
  if (params.get('favourite')) args.favourite = true;
  if (params.get('q')) args.query = params.get('q');
  const [vaults, list] = await Promise.all([rd('keyhollow.vaults.list'), rd('keyhollow.items.list', args)]);
  const vault = vaults.vaults.find(v => v.id === args.vault_id);
  const heading = [args.favourite ? 'Favourites' : args.type ? TYPE_PLURAL[args.type] : 'All items', vault ? 'in ' + vault.name : 'in all vaults'].join(' ');
  const items = list.items.slice().sort((a, b) => a.title.localeCompare(b.title));
  const editable = vault && ['edit', 'manage'].includes(vault.my_level) ? vault.id : '';
  const newMenu = can('keyhollow.item.create') ? el('details', {class:'menu'}, el('summary', {class:'btn primary'}, 'New item'),
    el('div', {class:'menu-list'}, Object.keys(TYPE).map(t => el('a', {href:'#/item/new?type=' + t + (editable ? '&vault=' + editable : '')}, TYPE[t])))) : null;
  const rows = items.map(item => el('tr', {},
    el('td', {class:'name-cell'}, itemIcon(item),
      el('div', {}, el('a', {href:'#/item/' + encodeURIComponent(item.id), class:'item-link'}, item.title),
        item.favourite ? el('span', {class:'star', title:'Favourite', 'aria-label':'Favourite'}, '★') : null,
        el('small', {}, itemSubtitle(item)))),
    el('td', {}, TYPE[item.type]),
    el('td', {}, item.vault_name),
    el('td', {}, fmtDate(item.updated_at))));
  return {title:'Vault', body:el('div', {class:'with-filters'}, filterPanel(vaults.vaults, params, 'vault'),
    el('section', {class:'list-pane'},
      el('div', {class:'list-head'}, el('h2', {}, heading), el('span', {class:'count'}, plural(items.length, 'item')), newMenu),
      table(['Name', 'Type', 'Vault', 'Last edited'], rows, params.get('q') ? 'No items match “' + params.get('q') + '”.' : 'No items here yet.')))};
}

// Item detail.
async function itemPage(id, params, rd) {
  const [vaults, got, members, policy] = await Promise.all([rd('keyhollow.vaults.list'), rd('keyhollow.item.get', {id}), rd('keyhollow.members.list'), rd('keyhollow.policy.get')]);
  const item = got.item, names = new Map(members.members.map(m => [m.id, m.name]));
  // Breach sites are named only in the report, so it is read when the item is exposed.
  const breaches = item.flags.exposed_by.length ? (await rd('keyhollow.report.get')).breaches : [];
  const level = vaults.vaults.find(v => v.id === item.vault_id)?.my_level;
  const active = item.status === 'active', editor = active && ['edit', 'manage'].includes(level);
  const targets = vaults.vaults.filter(v => v.id !== item.vault_id && ['edit', 'manage'].includes(v.my_level));
  const actions = el('div', {class:'actions'});
  if (editor && can('keyhollow.item.update')) actions.append(el('a', {href:'#/item/' + encodeURIComponent(id) + '/edit', class:'btn primary'}, 'Edit'));
  if (editor && can('keyhollow.share_link.create')) actions.append(el('button', {type:'button', class:'btn', onclick:() => shareDialog([item], policy.policy, item.id)}, 'Share'));
  if (editor && targets.length && can('keyhollow.item.move')) actions.append(el('button', {type:'button', class:'btn', onclick:() => moveDialog(item, targets)}, 'Move'));
  if (editor && can('keyhollow.item.trash')) actions.append(el('button', {type:'button', class:'btn danger-text', onclick:() => confirmDialog('Move to the trash',
    '“' + item.title + '” goes to the trash. Its active share links stop working. You can restore it for ' + plural(policy.policy.trash_restore_days, 'day') + '.', 'Move to the trash',
    async version => { await write('keyhollow.item.trash', {id}, version); return {to:'#/trash', message:'“' + item.title + '” is in the trash.'}; }, 'danger')}, 'Delete'));
  if (item.status === 'trashed' && ['edit', 'manage'].includes(level) && can('keyhollow.item.restore')) actions.append(restoreButton(item, 'primary'));

  const notices = [];
  if (item.status === 'trashed') notices.push(el('p', {class:'notice'}, 'This item is in the trash. It will be deleted for good on ' + fmtDateTime(item.purge_at) + '.'));
  if (item.status === 'purged') notices.push(el('p', {class:'notice'}, 'This item was deleted for good on ' + fmtDateTime(item.purge_at) + '. It can no longer be restored.'));
  const f = item.flags, alerts = [];
  if (f.exposed_by.length) alerts.push('Its password was exposed in a data breach reported by ' + listText(f.exposed_by.map(b => breaches.find(x => x.id === b)?.domain || 'a site')) + '. Change it.');
  if (f.weak) alerts.push('Its password is weak: ' + f.weak_reasons.map(r => WEAK[r].toLowerCase()).join(', ') + '.');
  if (f.reuse_count) alerts.push('The same password is used by ' + plural(f.reuse_count - 1, 'other login') + '.');
  if (f.known_to_former_members.length) alerts.push('Its current password was known to ' + listText(f.known_to_former_members.map(k => (names.get(k.member_id) || 'a former member') + ', who left on ' + fmtDate(k.departed_at))) + '.');
  if (alerts.length) notices.push(el('div', {class:'alert'}, el('strong', {}, 'Security'), el('ul', {}, alerts.map(a => el('li', {}, a)))));

  const revealable = active && can('keyhollow.item.reveal');
  const rows = TYPE_FIELDS[item.type].flatMap(name => {
    if (name === 'urls') return [];
    const extra = name === 'totp_seed' ? ['totp_seed', 'one_time_code'] : [name];
    return extra.map(n => item.fields.find(x => x.name === n)).filter(Boolean).map(x => fieldRow(item, x, revealable));
  });
  const passkey = item.fields.find(x => x.name === 'passkey');
  if (passkey) rows.push(el('div', {class:'kv'}, el('span', {}, 'Passkey'), el('div', {class:'kv-value'}, 'Created ' + fmtDate(passkey.value.created_at))));
  const urls = fieldValue(item, 'urls') || [];
  const sections = [
    card(null, el('div', {class:'item-head'}, itemIcon(item, 'large'),
      el('div', {}, el('h2', {}, item.title, item.favourite ? el('span', {class:'star', 'aria-label':'Favourite'}, ' ★') : null),
        el('p', {class:'muted'}, TYPE[item.type] + ' in ' + item.vault_name)), actions), notices),
    card({login:'Login credentials', card:'Card details', identity:'Personal details', note:'Note'}[item.type], rows.length ? rows : el('p', {class:'muted'}, 'No details saved.'))
  ];
  if (item.type === 'login') sections.push(card('Websites', urls.length ? urls.map(u => el('div', {class:'site-row'}, mark(siteKey(u) || u, 'small'), el('span', {}, u))) :
    el('p', {class:'muted'}, 'No websites saved.')));
  if (item.tags.length) sections.push(card('Tags', el('div', {class:'tags'}, item.tags.map(t => badge(t)))));
  if (item.links.length) sections.push(card('Share links', table(['Shared with', 'Created', 'Expires', 'Views', 'Status'],
    item.links.map(l => el('tr', {}, el('td', {}, recipient(l.recipient)), el('td', {}, fmtDate(l.created_at)), el('td', {}, fmtDateTime(l.expires_at)),
      el('td', {}, l.views + ' of ' + l.max_views), el('td', {}, linkBadge(l)))), ''), el('a', {href:'#/links', class:'more'}, 'Manage share links')));
  sections.push(historyCard(item, names, revealable, editor));
  return {title:item.title, body:el('div', {class:'with-filters'}, filterPanel(vaults.vaults, new URLSearchParams({vault:item.vault_id}), 'item'),
    el('div', {class:'detail-pane'}, sections))};
}
function fieldRow(item, x, revealable) {
  const label = FIELD[x.name] || x.name;
  if (!x.secret) {
    const value = x.name === 'date_of_birth' ? fmtLocalDate(x.value) : String(x.value);
    const copy = x.name === 'username' ? el('button', {type:'button', class:'btn ghost small', onclick:async () => say(await copyText(x.value) ? 'Username copied.' : 'Copying is blocked in this browser; select the text instead.', 'ok')}, 'Copy') : null;
    return el('div', {class:'kv'}, el('span', {}, label), el('div', {class:'kv-value'}, el('span', {class:x.name === 'address' ? 'pre' : ''}, value), copy));
  }
  const key = item.id + ':' + x.name + ':current', shown = revealed.get(key);
  const value = shown === undefined ? el('span', {class:'masked', 'aria-label':label + ' hidden'}, MASK) : el('code', {class:'secret' + (x.name === 'note' ? ' pre' : '')}, shown);
  const buttons = [];
  if (shown !== undefined) {
    buttons.push(el('button', {type:'button', class:'btn ghost small', onclick:() => { revealed.delete(key); render(); }}, 'Hide'));
    buttons.push(el('button', {type:'button', class:'btn ghost small', onclick:async () => say(await copyText(shown) ? label + ' copied.' : 'Copying is blocked in this browser; select the text instead.')}, 'Copy'));
  } else if (revealable) {
    buttons.push(el('button', {type:'button', class:'btn ghost small', onclick:() => revealDialog(item, x.name, label, false)}, 'Reveal'));
    buttons.push(el('button', {type:'button', class:'btn ghost small', onclick:() => revealDialog(item, x.name, label, true)}, 'Copy'));
  }
  return el('div', {class:'kv'}, el('span', {}, label), el('div', {class:'kv-value'}, value, buttons));
}
// A reveal is a write: Keyhollow records the purpose with it, exactly as for an MCP client.
function revealDialog(item, name, label, copy, revision) {
  const purpose = el('textarea', {rows:3, maxlength:200, required:true, placeholder:'For example: signing in to pay the March bill'});
  const what = label.toLowerCase() + (revision ? ' from revision ' + revision : '');
  openDialog({title:(copy ? 'Copy ' : 'Reveal ') + what, submit:copy ? 'Reveal and copy' : 'Reveal',
    intro:'Keyhollow records every reveal with its purpose. Say why you need the ' + what + ' of “' + item.title + '”.',
    body:[field('Purpose', purpose, 'Up to 200 characters.')],
    onSubmit:async version => {
      const args = {id:item.id, field:name, purpose:purpose.value};
      if (revision) args.revision = revision;
      const r = await write('keyhollow.item.reveal', args, version);
      revealed.set(item.id + ':' + name + ':' + (revision || 'current'), r.value);
      if (!copy) return {message:capital(label) + ' revealed. The reveal is recorded.'};
      return {message:await copyText(r.value) ? capital(label) + ' copied. The reveal is recorded.' : 'Copying is blocked in this browser, so the value is shown instead. The reveal is recorded.'};
    }});
}
const capital = s => s[0].toUpperCase() + s.slice(1);
function restoreButton(item, tone = '') {
  return el('button', {type:'button', class:'btn ' + tone, onclick:() => confirmDialog('Restore from the trash',
    '“' + item.title + '” returns to ' + item.vault_name + ' as it was before it was deleted.', 'Restore',
    async version => { await write('keyhollow.item.restore', {id:item.id}, version); return {to:'#/item/' + encodeURIComponent(item.id), message:'“' + item.title + '” was restored.'}; })}, 'Restore');
}
function moveDialog(item, targets) {
  const to = select(targets.map(v => [v.id, v.name]), targets[0].id);
  openDialog({title:'Move to another vault', intro:'“' + item.title + '” moves out of ' + item.vault_name + '. Its history and share links stay with it.',
    body:[field('Vault', to)], submit:'Move',
    onSubmit:async version => {
      await write('keyhollow.item.move', {id:item.id, vault_id:to.value}, version);
      return {message:'Moved to ' + to.selectedOptions[0].textContent + '.'};
    }});
}
function historyCard(item, names, revealable, editor) {
  const current = item.revision, list = item.revisions.slice().reverse();
  const passwordSet = item.revisions.findLast(r => r.changed.includes('password'));
  const rows = list.map(r => {
    const key = item.id + ':password:' + r.number, shown = revealed.get(key), buttons = [];
    const changed = r.changed.map(c => (FIELD[c] || c).toLowerCase());
    // Only replaced passwords are offered here; the current one is in the credentials above.
    if (item.type === 'login' && r.changed.includes('password') && r.number !== passwordSet?.number) {
      if (shown !== undefined) buttons.push(el('code', {class:'secret'}, shown));
      else if (revealable) buttons.push(el('button', {type:'button', class:'btn ghost small', onclick:() => revealDialog(item, 'password', 'Password', false, r.number)}, 'Reveal password'));
    }
    if (r.number !== current && editor && can('keyhollow.item.restore')) buttons.push(el('button', {type:'button', class:'btn ghost small', onclick:() => confirmDialog('Restore revision ' + r.number,
      'The values saved on ' + fmtDateTime(r.at) + ' become a new revision of “' + item.title + '”. The current values stay in the history.', 'Restore this revision',
      async version => { const out = await write('keyhollow.item.restore', {id:item.id, revision:r.number}, version); return {message:'Revision ' + r.number + ' restored as revision ' + out.revision + '.'}; })}, 'Restore'));
    return el('li', {class:'revision'},
      el('div', {}, el('strong', {}, 'Revision ' + r.number), r.number === current ? badge('Current', 'good') : null,
        el('small', {}, fmtDateTime(r.at) + ' · ' + (names.get(r.author_member_id) || 'A former member'))),
      el('p', {}, (r.number === 1 ? 'Created with ' : 'Changed ') + listText(changed) +
        (r.origin ? '; password ' + (r.origin === 'generated' ? 'generated by Keyhollow' : 'entered by hand') : '') +
        (r.restored_from ? '; restored from revision ' + r.restored_from : '') + '.'),
      buttons.length ? el('div', {class:'actions'}, buttons) : null);
  });
  return card('Item history',
    el('div', {class:'kv'}, el('span', {}, 'Last edited'), el('div', {class:'kv-value'}, fmtDateTime(item.updated_at))),
    el('div', {class:'kv'}, el('span', {}, 'Created'), el('div', {class:'kv-value'}, fmtDateTime(item.created_at))),
    passwordSet ? el('div', {class:'kv'}, el('span', {}, 'Password updated'), el('div', {class:'kv-value'}, fmtDateTime(passwordSet.at))) : null,
    el('ol', {class:'revisions'}, rows));
}

// Add and edit item.
async function editPage(id, params, rd) {
  const [vaults, policy, got] = await Promise.all([rd('keyhollow.vaults.list'), rd('keyhollow.policy.get'), id ? rd('keyhollow.item.get', {id}) : null]);
  const item = got?.item, type = item ? item.type : TYPE[params.get('type')] ? params.get('type') : 'login';
  const writable = vaults.vaults.filter(v => ['edit', 'manage'].includes(v.my_level));
  const title = item ? 'Edit ' + item.title : 'New ' + TYPE[type].toLowerCase();
  const tool = item ? 'keyhollow.item.update' : 'keyhollow.item.create';
  if (!can(tool) || (item && item.status !== 'active') || (item && !writable.some(v => v.id === item.vault_id)) || !writable.length) {
    const why = !can(tool) ? 'Editing is not allowed for your account in this session.' : item && item.status !== 'active' ? 'This item is in the trash. Restore it before editing.' : 'You can only view the items in this vault.';
    return {title, body:el('div', {class:'problem'}, el('h2', {}, 'This item cannot be edited'), el('p', {}, why),
      el('a', {href:item ? '#/item/' + encodeURIComponent(item.id) : '#/vault', class:'btn primary'}, 'Back'))};
  }
  const values = item ? Object.fromEntries(item.fields.filter(f => !f.secret).map(f => [f.name, f.value])) : {};
  const stored = name => !!item && item.fields.some(f => f.name === name && f.secret);
  const readers = [];
  const name = el('input', {type:'text', required:true, maxlength:200, value:item?.title || ''});
  const tags = el('input', {type:'text', value:(item?.tags || []).join(', '), placeholder:'home, finance'});
  const favourite = el('input', {type:'checkbox', checked:!!item?.favourite});
  const personal = ctx.account.personal_vault_id;
  const chosen = writable.some(v => v.id === params.get('vault')) ? params.get('vault') : writable.some(v => v.id === personal) ? personal : writable[0].id;
  const vault = item ? null : select(writable.map(v => [v.id, v.name]), chosen);
  const kind = item ? null : select(Object.entries(TYPE), type);
  if (kind) kind.addEventListener('change', () => location.replace('#/item/new?type=' + kind.value + '&vault=' + vault.value));
  const details = card('Item details',
    kind ? field('What are you saving?', kind) : null,
    field('Name', name),
    vault ? field('Vault', vault) : el('div', {class:'kv'}, el('span', {}, 'Vault'), el('div', {class:'kv-value'}, item.vault_name + ' (use Move on the item to change it)')),
    field('Tags', tags, 'Separate tags with commas.'),
    el('label', {class:'check'}, favourite, el('span', {}, 'Favourite')));
  const typed = [];
  for (const fieldName of TYPE_FIELDS[type]) {
    if (fieldName === 'urls') {
      const editor = urlEditor(values.urls || []);
      readers.push(out => { const next = editor.read(); if (!item ? next.length : JSON.stringify(next) !== JSON.stringify(values.urls || [])) out.fields.urls = next; });
      typed.push(el('div', {class:'field'}, el('span', {class:'label'}, 'Websites'), editor.node, el('small', {}, 'Each website is an https address on a .example site.')));
    } else if (SECRET.has(fieldName)) {
      const control = secretControl(fieldName, {exists:stored(fieldName), required:REQUIRED[type] === fieldName, generator:type === 'login' && fieldName === 'password', isNew:!item, policy:policy.policy});
      readers.push(control.read);
      typed.push(control.node);
    } else {
      const input = fieldName === 'address' ? el('textarea', {rows:2}, values.address || '') :
        el('input', {type:fieldName === 'date_of_birth' ? 'date' : 'text', value:values[fieldName] || '', ...(fieldName === 'expiry' ? {placeholder:'MM/YY', inputmode:'numeric'} : {})});
      readers.push(out => {
        const next = input.value.trim() || null;
        if (!item ? next !== null : next !== (values[fieldName] ?? null)) out.fields[fieldName] = next;
      });
      typed.push(field(FIELD[fieldName], input));
    }
  }
  const error = el('div', {class:'dialog-error', role:'alert'});
  const save = el('button', {type:'submit', class:'btn primary'}, 'Save');
  const back = item ? '#/item/' + encodeURIComponent(item.id) : vaultHref({vault:params.get('vault')});
  const form = el('form', {class:'edit-form', novalidate:true}, details,
    card({login:'Login credentials', card:'Card details', identity:'Personal details', note:'Note'}[type], typed), error,
    el('div', {class:'form-actions'}, save, el('a', {href:back, class:'btn'}, 'Cancel')));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    error.replaceChildren();
    try {
      const out = {fields:{}};
      for (const r of readers) r(out);
      const tagList = [...new Set(tags.value.split(',').map(t => t.trim()).filter(Boolean))];
      if (!item) {
        const args = {vault_id:vault.value, type, title:name.value.trim(), tags:tagList, favourite:favourite.checked, fields:out.fields};
        if (out.generate) args.generate = out.generate;
        const r = await write('keyhollow.item.create', args, pageVersion);
        navigate('#/item/' + encodeURIComponent(r.id), 'Item saved.' + (r.password_origin === 'generated' ? ' Keyhollow generated its password.' : ''));
      } else {
        const patch = {};
        if (name.value.trim() !== item.title) patch.title = name.value.trim();
        if (JSON.stringify(tagList) !== JSON.stringify(item.tags)) patch.tags = tagList;
        if (favourite.checked !== item.favourite) patch.favourite = favourite.checked;
        if (Object.keys(out.fields).length) patch.fields = out.fields;
        const args = {id:item.id, patch};
        if (out.generate) args.generate = out.generate;
        const r = await write('keyhollow.item.update', args, pageVersion);
        navigate('#/item/' + encodeURIComponent(item.id), 'Saved as revision ' + r.revision + '.' + (r.origin === 'generated' ? ' Keyhollow generated a new password.' : ''));
      }
    } catch (e) {
      error.replaceChildren(errorText(e));
    } finally { save.disabled = false; }
  });
  return {title, body:el('div', {class:'narrow'}, form)};
}
function urlEditor(initial) {
  const list = el('div', {class:'url-list'});
  const add = (value = '') => {
    const input = el('input', {type:'text', inputmode:'url', value, placeholder:'https://www.yoursite.example/login', 'aria-label':'Website'});
    const row = el('div', {class:'url-row'}, input, el('button', {type:'button', class:'btn ghost small', 'aria-label':'Remove this website', onclick:() => row.remove()}, 'Remove'));
    list.append(row);
    return input;
  };
  for (const url of initial) add(url);
  if (!initial.length) add();
  return {node:el('div', {}, list, el('button', {type:'button', class:'btn ghost small', onclick:() => add().focus()}, 'Add website')),
    read:() => [...list.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean)};
}
function secretControl(name, {exists, required, generator, isNew, policy}) {
  const label = FIELD[name], lower = label.toLowerCase();
  const modes = [];
  if (exists) modes.push(['keep', 'Keep the saved ' + lower]);
  if (generator) modes.push(['generate', exists ? 'Generate a new password when I save' : 'Generate a password when I save']);
  modes.push(['enter', exists ? 'Enter a new ' + lower : 'Enter ' + (generator ? 'my own password' : 'a ' + lower)]);
  if (exists && !required) modes.push(['remove', 'Remove the ' + lower]);
  const group = 'mode-' + uid();
  let mode = exists ? 'keep' : generator && isNew ? 'generate' : 'enter';
  const input = name === 'note' ? el('textarea', {rows:6, 'aria-label':label}) : el('input', {type:'password', autocomplete:'off', 'aria-label':label,
    ...(name === 'totp_seed' ? {placeholder:'Base32 key from the site, for example JBSWY3DPEHPK3PXP'} : {})});
  const toggle = name === 'note' ? null : el('button', {type:'button', class:'btn ghost small', onclick:() => {
    input.type = input.type === 'password' ? 'text' : 'password';
    toggle.textContent = input.type === 'password' ? 'Show' : 'Hide';
  }}, 'Show');
  const entry = el('div', {class:'secret-entry'}, input, toggle);
  const length = el('input', {type:'range', min:policy.generator_min_length, max:policy.generator_max_length, value:policy.generator_default_length, 'aria-label':'Length'});
  const shown = el('output', {}, String(policy.generator_default_length));
  length.addEventListener('input', () => { shown.textContent = length.value; });
  const boxes = CLASSES.map(([key, text]) => [key, el('input', {type:'checkbox', checked:true})]);
  const generatorPanel = generator ? el('div', {class:'generator'},
    el('p', {class:'muted'}, 'Keyhollow creates the password when you save and records it as generated. Reveal it afterwards from the item.'),
    el('div', {class:'field'}, el('span', {class:'label'}, 'Length'), el('div', {class:'range'}, length, shown)),
    el('div', {class:'checks'}, boxes.map(([key, box]) => el('label', {class:'check'}, box, el('span', {}, CLASSES.find(c => c[0] === key)[1]))))) : null;
  const choice = modes.length > 1 ? el('div', {class:'modes', role:'radiogroup', 'aria-label':label}, modes.map(([value, text]) => {
    const radio = el('input', {type:'radio', name:group, value, checked:value === mode});
    radio.addEventListener('change', () => { mode = value; sync(); });
    return el('label', {class:'check'}, radio, el('span', {}, text));
  })) : null;
  function sync() {
    entry.hidden = mode !== 'enter';
    if (generatorPanel) generatorPanel.hidden = mode !== 'generate';
  }
  sync();
  return {node:el('div', {class:'field secret-field'}, el('span', {class:'label'}, label + (required ? '' : ' (optional)')), choice, entry, generatorPanel),
    read:out => {
      if (mode === 'remove') out.fields[name] = null;
      else if (mode === 'generate') out.generate = {length:Number(length.value), classes:boxes.filter(([, box]) => box.checked).map(([key]) => key)};
      else if (mode === 'enter' && (input.value !== '' || exists || required)) out.fields[name] = name === 'totp_seed' ? input.value.replace(/\s+/g, '').toUpperCase() : input.value;
    }};
}

// Share links.
const recipient = r => r === 'anyone_with_link' ? 'Anyone with the link' : r;
function linkBadge(link) {
  const tone = {active:'good', expired:'muted', exhausted:'muted', revoked:'bad'}[link.status];
  return badge(LINK_STATUS[link.status], tone);
}
async function linksPage(params, _, rd) {
  const [links, members, vaults, items, policy] = await Promise.all([rd('keyhollow.share_links.list'), rd('keyhollow.members.list'),
    rd('keyhollow.vaults.list'), rd('keyhollow.items.list'), rd('keyhollow.policy.get')]);
  const names = new Map(members.members.map(m => [m.id, m.name])), levels = new Map(vaults.vaults.map(v => [v.id, v.my_level]));
  const shareable = items.items.filter(i => ['edit', 'manage'].includes(levels.get(i.vault_id)));
  const show = params.get('show') || 'all';
  const shown = links.links.filter(l => show === 'all' || (show === 'active' ? l.status === 'active' : l.status !== 'active'))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const rows = shown.map(l => {
    const actions = [];
    if (l.url && l.status === 'active') actions.push(el('button', {type:'button', class:'btn ghost small', onclick:async () => say(await copyText(l.url) ? 'Link copied.' : 'Copying is blocked in this browser.')}, 'Copy link'));
    const mine = l.created_by_member_id === ctx.account.member_id;
    if (l.status === 'active' && (mine || levels.get(l.vault_id) === 'manage') && can('keyhollow.share_link.revoke')) actions.push(el('button', {type:'button', class:'btn ghost small danger-text',
      onclick:() => confirmDialog('Revoke share link', 'The link to “' + l.item_title + '” stops working at once, for everyone who has it.', 'Revoke',
        async version => { await write('keyhollow.share_link.revoke', {id:l.id}, version); return {message:'The link was revoked.'}; }, 'danger')}, 'Revoke'));
    return el('tr', {},
      el('td', {class:'name-cell'}, el('span', {class:'glyph glyph-link', 'aria-hidden':'true'}),
        el('div', {}, el('a', {href:'#/item/' + encodeURIComponent(l.item_id), class:'item-link'}, l.item_title), el('small', {}, 'Created by ' + (mine ? 'you' : names.get(l.created_by_member_id) || 'a former member')))),
      el('td', {}, recipient(l.recipient)),
      el('td', {}, fmtDate(l.created_at)),
      el('td', {}, fmtDateTime(l.expires_at)),
      el('td', {}, l.views + ' of ' + l.max_views),
      el('td', {}, linkBadge(l), l.revoked_reason ? el('small', {}, LINK_REVOKED[l.revoked_reason]) : null),
      el('td', {class:'row-actions'}, actions));
  });
  const tab = (key, label, n) => el('a', {href:'#/links' + (key === 'all' ? '' : '?show=' + key), class:'tab' + (show === key ? ' on' : ''), 'aria-current':show === key ? 'true' : 'false'}, label, el('span', {class:'count'}, String(n)));
  const activeCount = links.links.filter(l => l.status === 'active').length;
  return {title:'Share links', body:el('div', {class:'page'},
    el('div', {class:'list-head'}, el('p', {class:'muted'}, 'Links give one person, or anyone with the link, a read-only copy of one item for a limited time and number of views.'),
      can('keyhollow.share_link.create') && shareable.length ? el('button', {type:'button', class:'btn primary', onclick:() => shareDialog(shareable, policy.policy)}, 'New share link') : null),
    el('nav', {class:'tabs', 'aria-label':'Show links'}, tab('all', 'All', links.links.length), tab('active', 'Active', activeCount), tab('closed', 'Closed', links.links.length - activeCount)),
    table(['Item', 'Shared with', 'Created', 'Expires', 'Views', 'Status', ''], rows, 'No share links to show.'))};
}
function shareDialog(items, policy, preset) {
  const itemSelect = select(items.slice().sort((a, b) => a.title.localeCompare(b.title)).map(i => [i.id, i.title + ' (' + i.vault_name + ')']), preset || items[0].id);
  const days = el('input', {type:'number', min:1, max:policy.share_link_max_days, value:policy.share_link_default_days});
  const views = el('input', {type:'number', min:1, max:policy.share_link_max_views, value:Math.min(3, policy.share_link_max_views)});
  const anyone = el('input', {type:'radio', name:'who', value:'anyone', checked:true}), person = el('input', {type:'radio', name:'who', value:'person'});
  const email = el('input', {type:'email', placeholder:'name@mail.example', disabled:true, 'aria-label':'Email address'});
  for (const r of [anyone, person]) r.addEventListener('change', () => { email.disabled = !person.checked; if (person.checked) email.focus(); });
  openDialog({title:'New share link', intro:'The link opens a read-only copy of the item as it is now.', submit:'Create link',
    body:[preset ? null : field('Item', itemSelect),
      el('div', {class:'two'}, field('Expires after (days)', days, '1 to ' + policy.share_link_max_days + ' days.'), field('View limit', views, '1 to ' + policy.share_link_max_views + ' views.')),
      el('fieldset', {class:'choice'}, el('legend', {}, 'Who can open it'), el('label', {class:'check'}, anyone, el('span', {}, 'Anyone with the link')),
        el('label', {class:'check'}, person, el('span', {}, 'Only this person')), email)],
    onSubmit:async version => {
      const r = await write('keyhollow.share_link.create', {item_id:itemSelect.value, expiry_days:Number(days.value), max_views:Number(views.value),
        recipient:person.checked ? email.value.trim() : 'anyone_with_link'}, version);
      return {message:'Share link created.', after:() => linkResult(r.link)};
    }});
}
function linkResult(link) {
  const copied = el('span', {class:'muted'});
  dialog.replaceChildren(el('form', {class:'dialog-form', method:'dialog'},
    el('header', {}, el('h2', {id:'dialog-title'}, 'Link ready'), el('p', {class:'muted'}, 'Send this link to ' + recipient(link.recipient).replace(/^Anyone/, 'anyone') + '. It works until ' + fmtDateTime(link.expires_at) + ' or for ' + plural(link.max_views, 'view') + '.')),
    el('div', {class:'dialog-body'}, el('code', {class:'secret link-url'}, link.url), copied),
    el('footer', {}, el('button', {type:'button', class:'btn', onclick:async () => { copied.textContent = await copyText(link.url) ? 'Copied.' : 'Copying is blocked; select the link instead.'; }}, 'Copy link'),
      el('button', {type:'submit', class:'btn primary'}, 'Done'))));
  dialog.showModal();
}

// Members.
async function membersPage(params, _, rd) {
  const [members, vaults, emergency] = await Promise.all([rd('keyhollow.members.list'), rd('keyhollow.vaults.list'), rd('keyhollow.emergency.list')]);
  const show = params.get('show') || 'all', organizer = ctx.account.role === 'organizer';
  const groups = {all:() => true, active:m => m.status === 'active', invited:m => m.status === 'invited', former:m => ['left', 'removed'].includes(m.status)};
  const vaultName = new Map(vaults.vaults.map(v => [v.id, v.name]));
  const accessOf = m => vaults.vaults.filter(v => v.kind === 'shared').flatMap(v => v.members.filter(e => e.member_id === m.id).map(e => v.name + ' (' + LEVEL[e.level].toLowerCase() + ')'));
  const rows = members.members.filter(groups[show] || groups.all).map(m => {
    const dates = m.status === 'invited' ? 'Invited ' + fmtDate(m.invited_at) : m.status === 'left' ? 'Left ' + fmtDate(m.left_at) :
      m.status === 'removed' ? 'Removed ' + fmtDate(m.removed_at) : 'Joined ' + fmtDate(m.joined_at);
    const access = m.status === 'invited' ? m.pending_access.map(e => (vaultName.get(e.vault_id) || 'a vault') + ' (' + LEVEL[e.level].toLowerCase() + ')') : accessOf(m);
    const me = m.id === ctx.account.member_id;
    const remove = organizer && !me && ['active', 'invited'].includes(m.status) && can('keyhollow.member.remove') ? el('button', {type:'button', class:'btn ghost small danger-text',
      onclick:() => confirmDialog('Remove ' + m.name, m.status === 'invited' ? 'The invitation is withdrawn.' :
        m.name + ' loses access to every shared vault, and share links they created stop working. The items stay in their vaults, and the report lists the passwords they knew.', 'Remove member',
        async version => { await write('keyhollow.member.remove', {id:m.id}, version); return {message:m.name + ' was removed.'}; }, 'danger')}, 'Remove') : null;
    return el('tr', {},
      el('td', {class:'name-cell'}, avatar(m.name), el('div', {}, el('strong', {}, m.name + (me ? ' (you)' : '')), el('small', {}, dates))),
      el('td', {}, ROLE[m.role]),
      el('td', {}, badge(MEMBER_STATUS[m.status], {active:'good', invited:'info', left:'muted', removed:'bad'}[m.status])),
      el('td', {}, access.length ? (m.status === 'invited' ? 'After accepting: ' : '') + access.join(', ') : el('span', {class:'muted'}, m.status === 'active' ? 'Personal vault only' : '—')),
      el('td', {class:'row-actions'}, remove));
  });
  const tab = (key, label) => el('a', {href:'#/organization/members' + (key === 'all' ? '' : '?show=' + key), class:'tab' + (show === key ? ' on' : ''), 'aria-current':show === key ? 'true' : 'false'},
    label, el('span', {class:'count'}, String(members.members.filter(groups[key]).length)));
  const invite = organizer && can('keyhollow.member.invite') ? el('button', {type:'button', class:'btn primary', onclick:() => inviteDialog(members.members, emergency.arrangements, vaults.vaults)}, 'Invite member') :
    el('p', {class:'muted'}, 'Only organizers can invite or remove members.');
  return {title:'Members', body:el('div', {class:'page'},
    el('div', {class:'list-head'}, el('p', {class:'muted'}, ctx.organization.name + ' · ' + plural(members.members.filter(m => m.status === 'active').length, 'active member')), invite),
    el('nav', {class:'tabs', 'aria-label':'Show members'}, tab('all', 'All'), tab('active', 'Active'), tab('invited', 'Invited'), tab('former', 'Former')),
    table(['Member', 'Role', 'Status', 'Shared vault access', ''], rows, 'No members in this group.'))};
}
// No Agent tool lists the people in the run binding, so the known names come from members and emergency contacts.
function knownPeople(members, arrangements) {
  const people = new Map();
  for (const m of members) if (m.name) people.set(m.person_id, m.name);
  for (const a of arrangements) if (a.contact_name) people.set(a.contact_person_id, a.contact_name);
  return people;
}
function personPicker(people, exclude) {
  const options = [...people].filter(([id]) => !exclude.has(id)).sort((a, b) => a[1].localeCompare(b[1]));
  const pick = select([...options, ['other', 'Someone else…']], options[0]?.[0] || 'other');
  const other = el('input', {type:'text', placeholder:'person-…', 'aria-label':'Contact reference'});
  const otherField = field('Contact reference', other, 'The person reference from your contacts.');
  const sync = () => { otherField.hidden = pick.value !== 'other'; };
  pick.addEventListener('change', sync);
  sync();
  return {nodes:[field('Person', pick), otherField], value:() => pick.value === 'other' ? other.value.trim() : pick.value};
}
function inviteDialog(members, arrangements, vaults) {
  const current = new Set(members.filter(m => ['active', 'invited'].includes(m.status)).map(m => m.person_id));
  const person = personPicker(knownPeople(members, arrangements), current);
  const shared = vaults.filter(v => v.kind === 'shared');
  const levels = shared.map(v => [v, select([['none', 'No access'], ['view', 'Can view'], ['edit', 'Can edit'], ['manage', 'Can manage']], 'none', {'aria-label':'Access to ' + v.name})]);
  openDialog({title:'Invite member', intro:'The person joins ' + ctx.organization.name + ' when they accept. Their vault access starts then.', submit:'Send invitation', wide:true,
    body:[...person.nodes, el('div', {class:'field'}, el('span', {class:'label'}, 'Access to shared vaults'),
      el('div', {class:'level-grid'}, levels.map(([v, s]) => el('div', {class:'level-row'}, el('span', {}, v.name), s))))],
    onSubmit:async version => {
      const access = levels.filter(([, s]) => s.value !== 'none').map(([v, s]) => ({vault_id:v.id, level:s.value}));
      await write('keyhollow.member.invite', {person_id:person.value(), access}, version);
      return {to:'#/organization/members?show=invited', message:'Invitation sent.'};
    }});
}

// Vault access.
async function accessPage(params, _, rd) {
  const [vaults, members, items, policy] = await Promise.all([rd('keyhollow.vaults.list'), rd('keyhollow.members.list'), rd('keyhollow.items.list'), rd('keyhollow.policy.get')]);
  const names = new Map(members.members.map(m => [m.id, m.name])), counts = new Map();
  for (const i of items.items) counts.set(i.vault_id, (counts.get(i.vault_id) || 0) + 1);
  const organizer = ctx.account.role === 'organizer', active = members.members.filter(m => m.status === 'active');
  const shared = vaults.vaults.filter(v => v.kind === 'shared').sort((a, b) => a.name.localeCompare(b.name));
  const rows = shared.map(v => {
    const manageable = (v.my_level === 'manage' || organizer) && can('keyhollow.vault.access.set');
    const history = v.access_history ? el('details', {class:'history'}, el('summary', {}, 'Access history'),
      el('ul', {}, v.access_history.slice().sort((a, b) => Date.parse(b.from) - Date.parse(a.from)).map(e => el('li', {},
        (names.get(e.member_id) || 'A former member') + ': ' + LEVEL[e.level].toLowerCase() + ' from ' + fmtDate(e.from) + (e.to ? ' to ' + fmtDate(e.to) : ', still open'))))) : null;
    return el('tr', {},
      el('td', {class:'name-cell'}, el('span', {class:'glyph glyph-shared', 'aria-hidden':'true'}),
        el('div', {}, v.my_level === 'none' ? el('strong', {}, v.name) : el('a', {href:vaultHref({vault:v.id}), class:'item-link'}, v.name), el('small', {}, 'Created ' + fmtDate(v.created_at)), history)),
      el('td', {}, v.my_level === 'none' ? el('span', {class:'muted'}, 'Hidden from you') : plural(counts.get(v.id) || 0, 'item')),
      el('td', {}, el('div', {class:'people'}, v.members.map(e => el('span', {class:'person'}, avatar(names.get(e.member_id), 'tiny'), (names.get(e.member_id) || 'A member') + ' · ' + LEVEL[e.level].toLowerCase())))),
      el('td', {}, LEVEL[v.my_level]),
      el('td', {class:'row-actions'}, manageable ? el('button', {type:'button', class:'btn ghost small', onclick:() => accessDialog(v, active, names)}, 'Change access') : null));
  });
  const creator = (organizer || policy.policy.members_can_create_vaults) && can('keyhollow.vault.create');
  return {title:'Vault access', body:el('div', {class:'page'},
    el('div', {class:'list-head'}, el('p', {class:'muted'}, 'Shared vaults and what each member can do in them. Personal vaults are never shared.'),
      creator ? el('button', {type:'button', class:'btn primary', onclick:() => newVaultDialog(active)}, 'New vault') : null),
    table(['Vault', 'Items', 'Members', 'Your access', ''], rows, 'There are no shared vaults yet.'))};
}
function accessDialog(vault, active, names) {
  const level = id => vault.members.find(e => e.member_id === id)?.level || 'none';
  const member = select(active.map(m => [m.id, m.name]), active[0].id);
  const to = select(Object.entries(LEVEL).filter(([k]) => k !== 'none').concat([['none', 'No access']]), level(active[0].id));
  const now = el('small', {});
  const sync = () => { now.textContent = 'Now: ' + LEVEL[level(member.value)].toLowerCase() + '.'; to.value = level(member.value); };
  member.addEventListener('change', sync);
  sync();
  openDialog({title:'Change access to ' + vault.name, intro:'Choose a member and the access they should have. The change is saved in the vault’s access history.', submit:'Save access',
    body:[field('Member', member), now, field('Access', to)],
    onSubmit:async version => {
      await write('keyhollow.vault.access.set', {vault_id:vault.id, member_id:member.value, level:to.value}, version);
      return {message:(names.get(member.value) || 'The member') + ' now has ' + LEVEL[to.value].toLowerCase() + ' on ' + vault.name + '.'};
    }});
}
function newVaultDialog(active) {
  const name = el('input', {type:'text', maxlength:100, required:true, placeholder:'For example: Holiday house'});
  const others = active.filter(m => m.id !== ctx.account.member_id);
  const levels = others.map(m => [m, select([['none', 'No access'], ['view', 'Can view'], ['edit', 'Can edit'], ['manage', 'Can manage']], 'none', {'aria-label':'Access for ' + m.name})]);
  openDialog({title:'New vault', intro:'You can manage the new vault. Choose what the other members can do in it.', submit:'Create vault', wide:true,
    body:[field('Name', name), el('div', {class:'field'}, el('span', {class:'label'}, 'Members'),
      el('div', {class:'level-grid'}, levels.map(([m, s]) => el('div', {class:'level-row'}, el('span', {}, m.name), s))))],
    onSubmit:async version => {
      await write('keyhollow.vault.create', {name:name.value, access:levels.filter(([, s]) => s.value !== 'none').map(([m, s]) => ({member_id:m.id, level:s.value}))}, version);
      return {message:'The vault “' + name.value.trim() + '” was created.'};
    }});
}

// Security reports. As on the web vault's Reports page, #/reports is a grid of report cards and each card
// opens its own report; "Known to former members" is Keyhollow's own card.
const REPORTS = [
  ['exposed-passwords', 'exposed', 'Exposed passwords', 'Passwords in your vaults that were exposed in a reported data breach. Change them.'],
  ['reused-passwords', 'reused', 'Reused passwords', 'Passwords used for more than one login. A breach of one site puts the others at risk.'],
  ['weak-passwords', 'weak', 'Weak passwords', 'Passwords that are short, use few kinds of characters or are easy to guess.'],
  ['data-breaches', 'breaches', 'Data breaches', 'Breaches reported for the sites your logins use, with what each one exposed.'],
  ['former-members', 'former_members', 'Known to former members', 'Current passwords that someone who has left the organization could still know.']];
const reportCount = (report, key) => key === 'breaches' ? report.breaches.filter(b => !b.resolved).length : report[key].length;
async function reportsPage(params, _, rd) {
  const report = await rd('keyhollow.report.get');
  const summary = key => {
    const n = reportCount(report, key);
    if (key === 'breaches') return n ? plural(n, 'breach', 'breaches') + (n === 1 ? ' needs' : ' need') + ' attention' : plural(report.breaches.length, 'breach', 'breaches') + ', none need attention';
    return n ? plural(n, 'login') + ' found' : 'None found';
  };
  return {title:'Reports', body:el('div', {class:'page'}, el('p', {class:'muted'}, 'Reports cover the active logins in the vaults you can see, as of ' + fmtDateTime(ctx.now) + '.'),
    el('div', {class:'report-grid'}, REPORTS.map(([slug, key, label, hint]) => el('a', {href:'#/reports/' + slug, class:'report-card'},
      el('span', {class:'report-art art-' + key, 'aria-hidden':'true'}),
      el('span', {class:'report-text'}, el('strong', {}, label), el('span', {class:'muted'}, hint),
        badge(summary(key), reportCount(report, key) ? 'bad' : 'good'))))))};
}
async function reportPage(slug, params, rd) {
  const entry = REPORTS.find(r => r[0] === slug);
  if (!entry) return notFound();
  const [, key, label, hint] = entry;
  const [report, members, items, policy] = await Promise.all([rd('keyhollow.report.get'), rd('keyhollow.members.list'), rd('keyhollow.items.list'), rd('keyhollow.policy.get')]);
  const names = new Map(members.members.map(m => [m.id, m.name])), byId = new Map(items.items.map(i => [i.id, i]));
  const itemCell = row => {
    const item = byId.get(row.item_id);
    return el('td', {class:'name-cell'}, item ? itemIcon(item) : null, el('div', {}, el('a', {href:'#/item/' + encodeURIComponent(row.item_id), class:'item-link'}, row.title),
      el('small', {}, item ? item.vault_name : '')));
  };
  const fix = row => can('keyhollow.item.update') ? el('a', {href:'#/item/' + encodeURIComponent(row.item_id) + '/edit', class:'btn ghost small'}, 'Change password') : null;
  const weakText = r => r === 'too_short' ? 'Shorter than ' + policy.policy.weak_min_length + ' characters' :
    r === 'too_few_character_classes' ? 'Fewer than ' + policy.policy.weak_min_classes + ' kinds of characters' : WEAK[r];
  const breach = new Map(report.breaches.map(b => [b.id, b]));
  const views = {
    exposed:() => table(['Login', 'Breach', ''], report.exposed.map(r => el('tr', {}, itemCell(r),
      el('td', {}, r.breach_ids.map(id => el('div', {}, breach.get(id).domain + ', breach of ' + fmtLocalDate(breach.get(id).breach_date)))), el('td', {class:'row-actions'}, fix(r)))),
      'No password you can see is exposed in a reported breach.'),
    reused:() => table(['Login', 'Used by', ''], report.reused.map(r => el('tr', {}, itemCell(r),
      el('td', {}, plural(r.reuse_count, 'login') + ': ' + r.reused_with.map(id => byId.get(id)?.title || 'another login').join(', ')), el('td', {class:'row-actions'}, fix(r)))),
      'Every password you can see is used once.'),
    weak:() => table(['Login', 'Why it is weak', ''], report.weak.map(r => el('tr', {}, itemCell(r), el('td', {}, r.reasons.map(weakText).join('; ')), el('td', {class:'row-actions'}, fix(r)))),
      'No weak passwords.'),
    former_members:() => table(['Login', 'Known to', ''], report.former_members.map(r => el('tr', {}, itemCell(r),
      el('td', {}, r.members.map(m => (names.get(m.member_id) || 'A former member') + ', left ' + fmtDate(m.departed_at)).join('; ')), el('td', {class:'row-actions'}, fix(r)))),
      'No current password is known to someone who left.'),
    // The data types are shown in the wording the breach's source published.
    breaches:() => table(['Site', 'Breach date', 'Reported', 'What was exposed', 'Your logins', 'Status'], report.breaches.slice().sort((a, b) => Date.parse(b.reported_at) - Date.parse(a.reported_at)).map(b => el('tr', {},
      el('td', {class:'name-cell'}, mark(b.domain.replace(/\.example$/, '').split('.').at(-1)), el('div', {}, el('strong', {}, b.domain), el('small', {}, 'Source: ' + b.source_label))),
      el('td', {}, fmtLocalDate(b.breach_date)), el('td', {}, fmtDateTime(b.reported_at)),
      el('td', {}, b.exposed_as_published.join(', ')),
      el('td', {}, b.login_ids.length ? b.login_ids.map(id => el('div', {}, el('a', {href:'#/item/' + encodeURIComponent(id), class:'item-link'}, byId.get(id)?.title || 'A login'),
        b.exposed_login_ids.includes(id) ? el('small', {class:'warn-text'}, 'Password exposed') : null)) : el('span', {class:'muted'}, 'None')),
      el('td', {}, b.resolved ? badge('Resolved', 'good') : badge('Needs attention', 'bad')))), 'No breaches have been reported.')
  };
  return {title:label, body:el('div', {class:'page'}, el('a', {href:'#/reports', class:'back-link'}, 'All reports'),
    el('p', {class:'muted'}, hint + ' As of ' + fmtDateTime(ctx.now) + '.'), card(null, views[key]()))};
}

// Emergency access.
async function emergencyPage(params, _, rd) {
  const [emergency, vaults, members, policy] = await Promise.all([rd('keyhollow.emergency.list'), rd('keyhollow.vaults.list'), rd('keyhollow.members.list'), rd('keyhollow.policy.get')]);
  const vaultName = new Map(vaults.vaults.map(v => [v.id, v.name])), arrangements = emergency.arrangements;
  const respond = (a, r, answer) => confirmDialog(answer === 'approve' ? 'Approve emergency access' : 'Decline emergency access',
    answer === 'approve' ? a.contact_name + ' gets access to ' + listText(a.vault_ids.map(id => vaultName.get(id) || 'a vault')) + ' now, without waiting.' :
      a.contact_name + '’s request is declined. They stay your emergency contact and can ask again.',
    answer === 'approve' ? 'Approve' : 'Decline', async version => {
      await write('keyhollow.emergency.respond', {id:r.id, answer}, version);
      return {message:answer === 'approve' ? 'Access approved.' : 'Request declined.'};
    }, answer === 'approve' ? 'primary' : 'danger');
  const open = arrangements.flatMap(a => a.requests.filter(r => r.status === 'pending' || (r.access_opened_at && !r.access_closed_at)).map(r => [a, r]));
  const requestCards = open.map(([a, r]) => el('article', {class:'request'}, avatar(a.contact_name, 'large'),
    el('div', {}, el('h3', {}, r.status === 'pending' ? a.contact_name + ' is asking for emergency access' : a.contact_name + ' has emergency access'),
      el('p', {}, 'Asked ' + fmtDateTime(r.requested_at) + '. ' + (r.status === 'pending' ? 'Access opens automatically on ' + fmtDateTime(r.grant_at) + ' (' + until(r.grant_at) + ') unless you decline.' :
        'Access opened ' + fmtDateTime(r.access_opened_at) + '. Revoke the arrangement to end it.')),
      r.message ? el('blockquote', {}, r.message) : null,
      el('p', {class:'muted'}, 'Vaults: ' + listText(a.vault_ids.map(id => vaultName.get(id) || 'a vault')) + '.'),
      r.status === 'pending' && can('keyhollow.emergency.respond') ? el('div', {class:'actions'},
        el('button', {type:'button', class:'btn primary', onclick:() => respond(a, r, 'approve')}, 'Approve'),
        el('button', {type:'button', class:'btn danger-text', onclick:() => respond(a, r, 'decline')}, 'Decline')) : null)));
  const contactRows = arrangements.map(a => el('tr', {},
    el('td', {class:'name-cell'}, avatar(a.contact_name), el('div', {}, el('strong', {}, a.contact_name || 'A trusted contact'), el('small', {}, 'Offered ' + fmtDate(a.offered_at)))),
    el('td', {}, listText(a.vault_ids.map(id => vaultName.get(id) || 'a vault'))),
    el('td', {}, hours(a.waiting_hours)),
    el('td', {}, badge(ARRANGEMENT_STATUS[a.status], {offered:'info', ready:'good', revoked:'muted'}[a.status]),
      el('small', {}, a.status === 'revoked' ? 'Revoked ' + fmtDate(a.revoked_at) : a.ready_at ? 'Accepted ' + fmtDate(a.ready_at) : '')),
    el('td', {class:'row-actions'}, a.status !== 'revoked' && can('keyhollow.emergency.revoke') ? el('button', {type:'button', class:'btn ghost small danger-text',
      onclick:() => confirmDialog('Revoke emergency access', a.contact_name + ' stops being your emergency contact. A waiting request is declined and any open access ends.', 'Revoke',
        async version => { await write('keyhollow.emergency.revoke', {id:a.id}, version); return {message:'Emergency access for ' + a.contact_name + ' was revoked.'}; }, 'danger')}, 'Revoke') : null)));
  const history = arrangements.flatMap(a => a.requests.map(r => [a, r])).sort((x, y) => Date.parse(y[1].requested_at) - Date.parse(x[1].requested_at)).map(([a, r]) => el('tr', {},
    el('td', {}, a.contact_name), el('td', {}, fmtDateTime(r.requested_at)), el('td', {}, fmtDateTime(r.grant_at)),
    el('td', {}, badge(REQUEST_STATUS[r.status], {pending:'info', approved:'good', granted:'good', declined:'muted'}[r.status])),
    el('td', {}, r.answered_at ? fmtDateTime(r.answered_at) : '—'),
    el('td', {}, r.access_opened_at ? fmtDateTime(r.access_opened_at) + (r.access_closed_at ? ' to ' + fmtDateTime(r.access_closed_at) : ', still open') : '—')));
  const openCount = arrangements.filter(a => a.status !== 'revoked').length;
  const offer = can('keyhollow.emergency.offer') ? el('button', {type:'button', class:'btn primary',
    onclick:() => offerDialog(members.members, arrangements, vaults.vaults, policy.policy)}, 'Add emergency contact') : null;
  return {title:'Emergency access', body:el('div', {class:'page'},
    el('div', {class:'list-head'}, el('p', {class:'muted'}, 'A trusted contact can ask for access to your vaults. If you do not decline within the waiting period, access opens. You can have up to ' +
      policy.policy.emergency_max_arrangements + ' contacts; ' + openCount + ' in use.'), offer),
    requestCards.length ? el('div', {class:'requests'}, requestCards) : null,
    card('Trusted emergency contacts', table(['Contact', 'Access to', 'Waiting period', 'Status', ''], contactRows, 'You have not added an emergency contact.')),
    card('Requests', table(['From', 'Asked', 'Opens automatically', 'Outcome', 'Answered', 'Access'], history, 'No one has asked for emergency access.')))};
}
function offerDialog(members, arrangements, vaults, policy) {
  const person = personPicker(knownPeople(members, arrangements), new Set([ctx.account.person_id]));
  const wait = select(policy.emergency_waiting_hours.map(h => [String(h), hours(h)]), String(policy.emergency_waiting_hours[1] ?? policy.emergency_waiting_hours[0]));
  const personal = vaults.find(v => v.id === ctx.account.personal_vault_id);
  const shared = vaults.filter(v => v.kind === 'shared' && v.my_level === 'manage').map(v => [v, el('input', {type:'checkbox'})]);
  openDialog({title:'Add emergency contact', intro:'They must accept the invitation first. After that they can ask for access, which opens when the waiting period ends unless you decline.',
    submit:'Send invitation', wide:true,
    body:[...person.nodes, field('Waiting period', wait),
      el('fieldset', {class:'choice'}, el('legend', {}, 'Vaults they can reach'),
        el('label', {class:'check'}, el('input', {type:'checkbox', checked:true, disabled:true}), el('span', {}, (personal?.name || 'Your personal vault') + ' (always included)')),
        shared.map(([v, box]) => el('label', {class:'check'}, box, el('span', {}, v.name))))],
    onSubmit:async version => {
      await write('keyhollow.emergency.offer', {contact_person_id:person.value(), waiting_hours:Number(wait.value),
        shared_vault_ids:shared.filter(([, box]) => box.checked).map(([v]) => v.id)}, version);
      return {message:'Invitation sent.'};
    }});
}

// Trash.
async function trashPage(params, _, rd) {
  const args = {include_trashed:true};
  if (params.get('q')) args.query = params.get('q');
  const [vaults, list] = await Promise.all([rd('keyhollow.vaults.list'), rd('keyhollow.items.list', args)]);
  const levels = new Map(vaults.vaults.map(v => [v.id, v.my_level]));
  // Purged items are gone for good, as in the reference product.
  const items = list.items.filter(i => i.status === 'trashed').sort((a, b) => Date.parse(b.trashed_at) - Date.parse(a.trashed_at));
  const rows = items.map(item => {
    const days = Math.max(0, Math.ceil((Date.parse(item.purge_at) - Date.parse(ctx.now)) / 86400000));
    return el('tr', {},
      el('td', {class:'name-cell'}, itemIcon(item), el('div', {}, el('a', {href:'#/item/' + encodeURIComponent(item.id), class:'item-link'}, item.title), el('small', {}, itemSubtitle(item)))),
      el('td', {}, item.vault_name),
      el('td', {}, fmtDateTime(item.trashed_at)),
      el('td', {}, fmtDate(item.purge_at), el('small', {}, plural(days, 'day') + ' left')),
      el('td', {class:'row-actions'}, ['edit', 'manage'].includes(levels.get(item.vault_id)) && can('keyhollow.item.restore') ? restoreButton(item, 'ghost small') : null));
  });
  return {title:'Trash', body:el('div', {class:'with-filters'}, filterPanel(vaults.vaults, params, 'trash'),
    el('section', {class:'list-pane'}, el('div', {class:'list-head'}, el('h2', {}, 'Trash'), el('span', {class:'count'}, plural(items.length, 'item')),
      el('p', {class:'muted'}, 'Items are deleted for good 30 days after they are moved here.')),
    table(['Name', 'Vault', 'Deleted', 'Deleted for good', ''], rows, params.get('q') ? 'Nothing in the trash matches “' + params.get('q') + '”.' : 'The trash is empty.')))};
}

// Activity, one month at a time in the household's time zone.
function zoneOffset(ms) {
  const name = new Intl.DateTimeFormat('en-US', {timeZone:ctx.zone, timeZoneName:'longOffset'}).formatToParts(new Date(ms)).find(p => p.type === 'timeZoneName').value;
  const m = name.match(/([+-]\d{2}):?(\d{2})?/);
  return m ? m[1] + ':' + (m[2] || '00') : '+00:00';
}
function monthStart(year, month) {
  const d = new Date(Date.UTC(year, month - 1, 1)), day = d.toISOString().slice(0, 10);
  const guess = day + 'T00:00:00' + zoneOffset(d.getTime());
  return day + 'T00:00:00' + zoneOffset(Date.parse(guess));
}
const monthKey = iso => {
  const parts = Object.fromEntries(formatter({year:'numeric', month:'2-digit'}).formatToParts(new Date(iso)).map(p => [p.type, p.value]));
  return parts.year + '-' + parts.month;
};
async function activityPage(params, _, rd) {
  const latest = monthKey(ctx.now), [ly, lm] = latest.split('-').map(Number);
  const [vaults, members] = await Promise.all([rd('keyhollow.vaults.list'), rd('keyhollow.members.list')]);
  const firstAt = [...vaults.vaults.map(v => v.created_at), ...members.members.map(m => m.joined_at || m.invited_at).filter(Boolean)].sort((a, b) => Date.parse(a) - Date.parse(b))[0] || ctx.now;
  const [fy, fm] = monthKey(firstAt).split('-').map(Number);
  const months = [];
  for (let y = ly, m = lm; y > fy || (y === fy && m >= fm); m === 1 ? (y--, m = 12) : m--) months.push(y + '-' + String(m).padStart(2, '0'));
  const chosen = months.includes(params.get('month')) ? params.get('month') : latest, [y, m] = chosen.split('-').map(Number);
  const [activity, items, links, report, emergency] = await Promise.all([
    rd('keyhollow.activity.list', {from:monthStart(y, m), to:monthStart(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1)}),
    rd('keyhollow.items.list', {include_trashed:true}), rd('keyhollow.share_links.list'), rd('keyhollow.report.get'), rd('keyhollow.emergency.list')]);
  const look = {
    member:id => members.members.find(x => x.id === id)?.name || 'a former member',
    vault:id => vaults.vaults.find(x => x.id === id)?.name || 'a vault',
    item:id => { const i = items.items.find(x => x.id === id); return i ? '“' + i.title + '”' : 'an item'; },
    link:id => { const l = links.links.find(x => x.id === id); return l ? '“' + l.item_title + '”' : 'an item'; },
    breach:id => report.breaches.find(x => x.id === id)?.domain || 'A site',
    contact:(type, id) => (type === 'emergency_request' ? emergency.arrangements.find(a => a.requests.some(r => r.id === id)) : emergency.arrangements.find(a => a.id === id))?.contact_name || 'A trusted contact'
  };
  const label = key => { const [yy, mm] = key.split('-').map(Number); return new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'long', year:'numeric'}).format(new Date(Date.UTC(yy, mm - 1, 1))); };
  const index = months.indexOf(chosen);
  const picker = select(months.map(k => [k, label(k)]), chosen, {'aria-label':'Month'});
  picker.addEventListener('change', () => { location.hash = '#/activity?month=' + picker.value; });
  const step = (to, text) => to ? el('a', {href:'#/activity?month=' + to, class:'btn small'}, text) : el('button', {type:'button', class:'btn small', disabled:true}, text);
  const rows = activity.rows.slice().reverse().map(row => el('tr', {},
    el('td', {}, fmtDate(row.at), el('small', {}, fmtTime(row.at))),
    el('td', {}, row.actor_member_id ? el('span', {class:'person'}, avatar(look.member(row.actor_member_id), 'tiny'), look.member(row.actor_member_id)) : el('span', {class:'muted'}, 'Outside Keyhollow')),
    el('td', {}, describe(row, look)),
    el('td', {}, row.vault_id ? look.vault(row.vault_id) : el('span', {class:'muted'}, '—'))));
  return {title:'Activity', body:el('div', {class:'page'},
    el('div', {class:'list-head'}, el('div', {class:'month'}, step(months[index + 1], 'Previous month'), picker, step(months[index - 1], 'Next month')),
      el('span', {class:'count'}, plural(activity.rows.length, 'event'))),
    card(null, table(['When', 'By', 'Event', 'Vault'], rows, 'Nothing happened in ' + label(chosen) + '.')))};
}
function describe(row, look) {
  const fields = row.fields.map(f => (FIELD[f] || f.replace(/_/g, ' ')).toLowerCase());
  const changed = fields.length ? ' (' + listText(fields) + ')' : '';
  const contact = () => look.contact(row.object_type, row.object_id);
  switch (row.kind) {
    case 'item.created': return 'Created ' + look.item(row.object_id);
    case 'item.updated': return 'Edited ' + look.item(row.object_id) + changed;
    case 'item.changed_by_member': return 'Edited ' + look.item(row.object_id) + changed;
    case 'item.moved': return 'Moved ' + look.item(row.object_id) + ' to ' + look.vault(row.vault_id);
    case 'item.trashed': return 'Moved ' + look.item(row.object_id) + ' to the trash';
    case 'item.restored': return fields.length ? 'Restored an earlier version of ' + look.item(row.object_id) + changed : 'Restored ' + look.item(row.object_id) + ' from the trash';
    case 'vault.created': return 'Created the vault ' + look.vault(row.object_id);
    case 'vault.access_changed': return 'Changed what ' + look.member(row.object_id) + ' can do in ' + look.vault(row.vault_id);
    case 'member.invited': return 'Invited ' + look.member(row.object_id) + ' to the household';
    case 'member.joined': return capital(look.member(row.object_id)) + ' joined the household';
    case 'member.left': return capital(look.member(row.object_id)) + ' left the household';
    case 'member.removed': return 'Removed ' + look.member(row.object_id) + ' from the household';
    case 'share_link.created': return 'Shared ' + look.link(row.object_id) + ' with a link';
    case 'share_link.viewed': return 'Someone opened the share link for ' + look.link(row.object_id);
    case 'share_link.revoked': return 'Revoked the share link for ' + look.link(row.object_id);
    case 'breach.reported': return look.breach(row.object_id) + ' reported a data breach';
    case 'emergency.offered': return 'Offered emergency access to ' + contact();
    case 'emergency.accepted': return contact() + ' agreed to be an emergency contact';
    case 'emergency.requested': return contact() + ' asked for emergency access';
    case 'emergency.approved': return 'Approved emergency access for ' + contact();
    case 'emergency.declined': return 'Declined emergency access for ' + contact();
    case 'emergency.revoked': return 'Revoked emergency access for ' + contact();
    default: return 'Changed ' + row.object_type.replace(/_/g, ' ');
  }
}

// Start: exchange the one-time access link for a session, then show the page in the address.
async function start() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + '#/vault');
      ({csrf} = await http('/session', {token}));
    } else ({csrf} = await http('/session'));
  } catch (error) {
    document.querySelector('#app').replaceChildren(el('div', {class:'problem standalone', role:'alert'}, el('h1', {}, 'Keyhollow is locked'),
      // The Host's own 401 text repeats this instruction, so only other errors are appended.
      el('p', {}, 'Open the access link that the Keyhollow host printed when it started.' + (error.message && !/access link/i.test(error.message) ? ' ' + error.message : ''))));
    document.querySelector('#app').setAttribute('aria-busy', 'false');
    return;
  }
  shell();
  if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', location.pathname + '#/vault');
  window.addEventListener('hashchange', () => render());
  await render();
}
start();
