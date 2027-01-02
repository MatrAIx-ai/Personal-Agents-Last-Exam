import {el, box, span, p, btn, icon, iconBtn, link, fill, menu, menuBtn, closeMenu, menuOpen, toast, notice, empty} from '/src/ui.js';
import {state, errorText, device, room, here, nameOf, actionTitle, dateText} from '/src/household.js';
import {authPage} from '/src/auth.js';
import {legal} from '/src/legal.js';
import {dashboardPage, roomsPage} from '/src/home.js';
import {openDevice} from '/src/devices.js';
import {automationsPage, editorPage} from '/src/scenes.js';
import {advancedPages, RAIL} from '/src/advanced.js';
import {addDevice} from '/src/catalog.js';
import {addRoom, addLocation, createGroup, inviteMember, switchLocation, settingsDialog} from '/src/manage.js';
import {pages as homePages} from '/src/records.js';

const root = document.getElementById('app');
const APP = 'brightwire-home.';
let csrf = '', version = null, serial = 0, busy = 0, chain = Promise.resolve(), signedIn = false, journal = '';
let pending = new Map();
let current = null, deviceDialog = null, backdrop = 'rooms', activityLimit = 100;

// ---------- transport
async function request(path, body) {
  const res = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify(body)} : {});
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || 'Brightwire could not be reached.'), {code: res.status === 403 ? 'permission_denied' : 'unreachable'});
  return data;
}
async function call(name, args = {}) {
  const out = await request('/api/call', {name: APP + name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(out.status)) throw Object.assign(new Error(out.message || out.status), {code: out.status});
  return out;
}
const savePending = () => { if (pending.size) sessionStorage.setItem(journal, JSON.stringify([...pending])); else sessionStorage.removeItem(journal); };
// Sends one write. A write whose answer was lost is sent again under the same request id.
async function send(name, args = {}, fresh = false) {
  if (!version || fresh) version = (await call('account.session')).version;
  const secret = name.startsWith('account.');
  const key = JSON.stringify([version.epoch, name, args]);
  const ticket = pending.get(key) || {expected_version: version, request_id: 'web-' + crypto.randomUUID()};
  if (!secret) { pending.set(key, ticket); savePending(); }
  try {
    const out = await call(name, {...args, ...ticket});
    version = out.version;
    pending.delete(key); savePending();
    return out;
  } catch (err) {
    if (err.code) { pending.delete(key); savePending(); }
    if (secret && err.code === 'stale_version' && !fresh) return send(name, args, true);
    throw err;
  }
}
function queue(fn) {
  busy += 1;
  document.body.dataset.busy = 'true';
  const run = chain.then(fn).finally(() => { busy -= 1; if (!busy) delete document.body.dataset.busy; });
  chain = run.catch(() => {});
  return run;
}
function report(out, message) {
  if (out.outcome === 'confirmation_required') {
    toast('Approval requested. This will happen once the owner approves it.', {kind: 'warn', code: 'confirmation_required', action: {label: 'View request', href: '/confirmations#request-' + out.confirmation_id}});
  } else if (out.outcome === 'partial') {
    const held = (out.results || []).find(r => r.outcome === 'confirmation_required');
    const failed = (out.results || []).filter(r => r.outcome !== 'applied' && r.outcome !== 'confirmation_required');
    const text = [held ? 'Some actions are waiting for approval.' : '', ...failed.slice(0, 2).map(r => actionTitle({kind: 'device', ...r}) + ': ' + errorText(r.outcome))].filter(Boolean).join(' ');
    toast(text || errorText('partial'), {kind: 'warn', code: 'partial', action: held ? {label: 'View request', href: '/confirmations#request-' + held.confirmation_id} : null});
  } else if (out.outcome === 'conditions_not_met') toast("The routine's conditions aren't met right now.", {kind: 'warn', code: out.outcome});
  else if (message) toast(typeof message === 'function' ? message(out) : message, {code: 'applied'});
}
// write(): reports problems in a toast and resolves to the result or null.
// save(): the same, but throws a readable error for a form to show.
function write(name, args, message) {
  return queue(async () => {
    try {
      const out = await send(name, args);
      await load();
      report(out, message);
      return out;
    } catch (err) {
      if (err.code === 'stale_version' || err.code === 'sign_in_required') await load().catch(() => {});
      toast(errorText(err), {kind: 'error', code: err.code || 'network'});
      return null;
    }
  });
}
function save(name, args, message) {
  return queue(async () => {
    let out;
    try { out = await send(name, args); }
    catch (err) {
      if (err.code === 'stale_version') await load().catch(() => {});
      throw Object.assign(new Error(errorText(err)), {code: err.code});
    }
    await load();
    setTimeout(() => report(out, message));
    return out;
  });
}
Object.assign(state, {call, send: (n, a) => send(n, a, true), write, save, go, refresh: () => queue(load), render: () => render(), more: n => { activityLimit = n; return queue(load).catch(fail); }});

// ---------- routes
const WEB = {
  home: ['Dashboard', dashboardPage],
  rooms: ['Rooms', roomsPage],
  scenes: ['Automations', automationsPage],
  ...homePages
};
function route() {
  let parts;
  try { parts = location.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { return {page: 'missing'}; }
  const [a = 'home', b, c] = parts;
  if (parts.length > 3) return {page: 'missing'};
  if (a === 'devices' && b && !c) return {page: 'device', id: b};
  if (a === 'automations' && b) return {page: 'editor', kind: b, id: c};
  if (a === 'advanced' && b && advancedPages[b]) return {page: 'advanced', section: b, id: c};
  if (a === 'advanced' && !b) return {page: 'advanced', section: 'home'};
  if (b) return {page: 'missing'};
  if (a === 'devices') return {page: 'advanced', section: 'devices'};
  if (a === 'activity') return {page: 'advanced', section: 'locations', id: 'current'};
  if (a === 'hubs' || a === 'rules') return {page: 'advanced', section: a};
  return WEB[a] ? {page: a} : {page: 'missing'};
}
function go(url, replace = false) {
  if (route().page === 'home' || route().page === 'rooms') backdrop = route().page;
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  closeMenu();
  for (const d of document.querySelectorAll('dialog[open]:not(.device-dialog)')) d.close();
  render();
  if (route().page !== 'device') scrollTo(0, 0);
  jump();
}
function jump() {
  if (location.hash.length > 1) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({block: 'start'});
}

// ---------- loading
async function load() {
  const mine = ++serial;
  const r = route();
  const wantsHistory = r.id && (r.page === 'device' || r.section === 'devices');
  const [view, past] = await Promise.all([
    call('home.overview', {activity_limit: activityLimit}).catch(err => { if (err.code === 'sign_in_required') return null; throw err; }),
    wantsHistory ? call('devices.history', {device_id: r.id}).catch(() => null) : null
  ]);
  if (mine !== serial) return;
  if (!view || !view.session.signed_in) {
    version = view ? view.version : (await call('account.session')).version;
    if (signedIn || !document.querySelector('.auth')) showSignIn();
    return;
  }
  const {session, ...rest} = view;
  const history_ = past && view.devices.some(d => d.device_id === r.id) ? past.entries : null;
  version = view.version;
  Object.assign(state, rest, {user: session.user, history: history_, historyFor: history_ ? r.id : null});
  signedIn = true;
  render(true);
}
function showSignIn() {
  signedIn = false;
  current = null;
  closeAll();
  document.body.className = 'shell-auth';
  authPage(root, async () => {
    if (route().page === 'missing') history.replaceState(null, '', '/');
    activityLimit = 100;
    await load();
  });
}
function closeAll() {
  closeMenu();
  deviceDialog = null;
  for (const d of document.querySelectorAll('dialog')) d.remove();
}
async function signOut() {
  await queue(async () => {
    await send('account.sign_out', {}, true).catch(() => {});
    history.replaceState(null, '', '/');
    backdrop = 'rooms';
    await load();
  });
}
state.signOut = signOut;

// ---------- shells
const waiting = () => state.confirmations.filter(c => c.status === 'pending').length;
const unread = () => state.alerts.filter(a => a.status === 'open').length;

function webHeader(active) {
  const tab = (key, label) => link('/' + key, label, {class: 'tab' + (active === key ? ' active' : ''), 'aria-current': active === key ? 'page' : null});
  const add = menuBtn('plus', 'Add', () => [
    {label: 'Add device', icon: 'device', run: () => addDevice()},
    {label: 'Add room', icon: 'rooms', run: () => addRoom()},
    {label: 'Create routine', icon: 'clock', href: '/automations/new'},
    {label: 'Create scene', icon: 'playc', href: '/automations/new-scene'},
    {label: 'Create lighting group', icon: 'group', run: () => createGroup()},
    {label: 'Invite member', icon: 'users', run: () => inviteMember()}
  ], {class: 'icon-btn head-icon'});
  const n = waiting();
  const more = menuBtn('dots', n ? 'More options, ' + n + ' waiting for approval' : 'More options', () => [
    {heading: state.user.email},
    {label: 'Manage location', icon: 'home', href: '/location'},
    {label: 'Members', icon: 'users', href: '/members'},
    {label: 'Home Monitor', icon: 'shield', href: '/monitor'},
    {label: 'Guest access', icon: 'key', href: '/access'},
    {label: 'Notifications', icon: 'bell', href: '/notifications', badge: unread() || null},
    {label: 'Confirmations', icon: 'check', href: '/confirmations', badge: waiting() || null},
    {label: 'History', icon: 'history', href: '/history'},
    {label: 'Energy', icon: 'bolt', href: '/energy'},
    '-',
    {label: 'Settings', icon: 'gear', run: settingsDialog},
    {label: 'Advanced Users', icon: 'sliders', href: '/advanced'},
    {label: 'Sign out', icon: 'signout', run: signOut}
  ], {class: 'icon-btn head-icon more' + (n ? ' flagged' : '')});
  const where = btn(span('', here().name), () => menu(where, [
    ...state.locations.map(l => ({label: l.name, checked: l.active, run: () => switchLocation(l.location_id)})),
    '-', {label: 'Add location', run: () => addLocation()}, {label: 'Manage locations', href: '/location'}
  ], 'Locations'), {class: 'home-pill', 'aria-haspopup': 'menu', title: 'Locations'});
  return el('header', {class: 'topbar'},
    el('nav', {class: 'tabs', 'aria-label': 'Main'}, tab('home', 'Dashboard'), tab('rooms', 'Rooms'), tab('scenes', 'Automations'),
      btn('Beta', () => notice('Brightwire on the web', 'You are using the beta of Brightwire on the web. Some features may change as we improve them.'), {class: 'beta'})),
    box('head-right', add, more, where));
}
const webFooter = () => el('div', {class: 'web-foot'},
  box('foot-links', btn('Terms of Service', () => legal('terms')), btn('Privacy Policy', () => legal('privacy')), btn('Cookie Policy', () => legal('cookies'))),
  el('time', {class: 'foot-clock', datetime: state.local_now, title: dateText(state.local_now)}, span('dot'), span('dot'), dateText(state.local_now, 'time')));

function advShell(section, main) {
  const initials = state.user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const avatar = btn(initials, () => menu(avatar, [{heading: state.user.email}, {label: 'My Brightwire', href: '/home'}, {label: 'Settings', run: settingsDialog}, '-', {label: 'Sign out', run: signOut}], 'Account'), {class: 'avatar', 'aria-label': 'Account', 'aria-haspopup': 'menu'});
  return [
    el('header', {class: 'adv-top'}, link('/advanced', [el('img', {src: '/ui/brand.png', alt: '', width: 30, height: 30}), span('', 'Brightwire Advanced')], {class: 'adv-brand'}), avatar),
    box('adv-body',
      el('nav', {class: 'adv-rail', 'aria-label': 'Advanced'}, RAIL.map(([key, label, ic, href]) => link(href, [icon(ic), span('rail-label', label)], {class: key === section ? 'active' : '', 'aria-label': label, 'aria-current': key === section ? 'page' : null, 'data-rail': key}))),
      main),
    el('footer', {class: 'adv-foot'}, el('strong', {}, '© 2026 Brightwire Home, Inc.'), box('', btn('Report Vulnerability', () => legal('security')), btn('Privacy', () => legal('privacy')), btn('Terms', () => legal('terms'))))
  ];
}
function missing() {
  closeAll();
  current = null;
  document.body.className = 'shell-plain';
  document.title = 'Page not found · Brightwire';
  fill(root, el('main', {class: 'missing', 'data-page': 'missing'}, el('h1', {}, 'Page not found'), p('', "We couldn't find that page."), link('/home', 'Back to Dashboard', {class: 'btn primary'})));
}

function render(refresh = false) {
  if (!signedIn) return;
  const r = route();
  const key = location.pathname + location.search;
  const same = refresh && current === key;
  if (r.page === 'missing') return missing();
  if (r.page === 'device' && !device(r.id)) {
    if (same && deviceDialog) { deviceDialog = null; closeAll(); return go('/' + backdrop, true); }
    return missing();
  }
  if ((r.page === 'device' || (r.section === 'devices' && r.id && device(r.id))) && state.historyFor !== r.id) {
    call('devices.history', {device_id: r.id}).then(h => { Object.assign(state, {history: h.entries, historyFor: r.id}); render(refresh); }).catch(fail);
    return;
  }
  current = key;

  if (r.page === 'device' && deviceDialog) {
    // Keep the open dialog and redraw what is behind it.
    const main = root.querySelector('main');
    fill(main, WEB[backdrop][1]());
    root.querySelector('.topbar').replaceWith(webHeader(backdrop));
    deviceDialog.update();
    return;
  }
  if (deviceDialog) { deviceDialog.node.remove(); deviceDialog = null; }

  if (r.page === 'editor') {
    if (same) return;
    const view = editorPage(r.kind, r.id);
    if (!view) return missing();
    document.body.className = 'shell-web';
    document.title = view.title + ' · Brightwire';
    fill(root, webHeader('scenes'), el('main', {class: 'web-main', 'data-page': 'editor'}, view.node), webFooter());
    return;
  }
  const focus = same ? focusKey() : null;
  const y = scrollY;
  if (r.page === 'advanced') {
    const view = advancedPages[r.section](r.id);
    if (!view) return missing();
    document.body.className = 'shell-adv';
    document.title = view.title + ' · Brightwire Advanced';
    fill(root, advShell(r.section, el('main', {class: 'adv-main', 'data-page': 'advanced-' + r.section}, view.node)));
  } else {
    const page = r.page === 'device' ? backdrop : r.page;
    const [title, draw] = WEB[page];
    const only = page === 'rooms' && room(new URLSearchParams(location.search).get('room'));
    document.body.className = 'shell-web';
    document.title = (only ? only.name + ' · ' : '') + title + ' · Brightwire';
    fill(root, webHeader(page), el('main', {class: 'web-main', 'data-page': r.page}, draw()), webFooter());
  }
  if (same) { scrollTo(0, y); restoreFocus(focus); }
  if (r.page === 'device') {
    document.title = nameOf(r.id) + ' · Brightwire';
    deviceDialog = openDevice(r.id, () => go('/' + backdrop, true));
  }
}
// Keeps keyboard focus on the same control across a redraw.
const focusKey = () => { const a = document.activeElement; return a && a !== document.body && root.contains(a) ? a.getAttribute('data-key') || a.getAttribute('aria-label') : null; };
function restoreFocus(k) {
  if (!k) return;
  const n = root.querySelector('[data-key="' + CSS.escape(k) + '"]') || root.querySelector('[aria-label="' + CSS.escape(k) + '"]');
  n?.focus({preventScroll: true});
}
function fail(err) {
  if (signedIn) { toast(errorText(err), {kind: 'error', code: 'network', action: {label: 'Retry', run: () => load().catch(fail)}}); return; }
  document.body.className = 'shell-plain';
  fill(root, el('main', {class: 'missing'}, el('h1', {}, "Can't connect to Brightwire"), p('', errorText(err)), btn('Try again', () => load().catch(fail), {class: 'btn primary'})));
}

// ---------- live updates
let polling = false;
const idle = () => {
  const a = document.activeElement;
  return !busy && !menuOpen() && !document.querySelector('dialog[open]:not(.device-dialog)') && !document.querySelector('[data-dirty]') &&
    !(a && a.matches('input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea, select'));
};
async function poll() {
  if (polling || busy || !version || document.visibilityState !== 'visible') return;
  polling = true;
  try {
    const s = await call('account.session');
    if ((s.version.epoch !== version.epoch || s.version.revision !== version.revision) && !busy) {
      if (!s.signed_in && signedIn) await load();
      else if (idle()) await load();
    }
  } catch { /* the next poll tries again */ } finally { polling = false; }
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || !signedIn || a.origin !== location.origin || a.hasAttribute('download') || a.target || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (a.pathname === location.pathname && a.search === location.search && a.hash) { history.replaceState(null, '', a.hash); jump(); return; }
  go(a.pathname + a.search + a.hash);
});
window.addEventListener('popstate', () => { closeMenu(); for (const d of document.querySelectorAll('dialog[open]:not(.device-dialog)')) d.close(); render(); });

async function start() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  try {
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', {token})); }
    else ({csrf} = await request('/session'));
  } catch {
    document.body.className = 'shell-plain';
    fill(root, el('main', {class: 'missing'}, el('h1', {}, 'This link has expired'), p('', 'Open Brightwire again from the link you were given.')));
    return;
  }
  journal = 'brightwire.pending.' + csrf.slice(0, 12);
  try { pending = new Map(JSON.parse(sessionStorage.getItem(journal) || '[]')); } catch { pending = new Map(); }
  try { await load(); jump(); } catch (err) { fail(err); }
  setInterval(poll, 4000);
  window.addEventListener('focus', poll);
  document.addEventListener('visibilitychange', poll);
}
start();
