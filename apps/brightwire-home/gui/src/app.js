import {el, box, icon, btn, action, link, empty, count} from '/src/ui.js';
import {state, owner, cap, clockText, dateText, device, deviceName, room, roomName, errorText} from '/src/household.js';
import {roomsPage, devicesPage, detailPage, deviceBreadcrumb} from '/src/devices.js';
import {homePage} from '/src/home.js';
import {scenesPage} from '/src/scenes.js';
import {activityPage, confirmationsPage, receiptView} from '/src/records.js';

const root = document.querySelector('#app');
const pages = {
  home: ['Home', 'Home overview', homePage],
  rooms: ['Rooms', 'Rooms', roomsPage],
  devices: ['Devices', 'Devices', devicesPage],
  scenes: ['Scenes & routines', 'Scenes & routines', scenesPage],
  activity: ['Activity', 'Activity', activityPage],
  confirmations: ['Confirmations', 'Confirmations', confirmationsPage]
};
let journal;
let writes = new Map();
function savePending() {
  const pending = [...writes].map(([key, entry]) => {
    const stored = {...entry};
    if (stored.result?.digits) {
      stored.result = {...stored.result};
      delete stored.result.digits;
    }
    return [key, stored];
  });
  if (pending.length) sessionStorage.setItem(journal, JSON.stringify(pending));
  else sessionStorage.removeItem(journal);
}
let csrf = '';
let version;
let generation = 0;
let busy = false;
function route() {
  const parts = location.pathname.split('/').filter(Boolean);
  if (parts.length === 2 && parts[0] === 'devices')
    return {section: 'devices', id: decodeURIComponent(parts[1])};
  return {section: parts.length > 1 ? 'missing' : parts[0] || 'home'};
}
async function request(path, body) {
  const response = await fetch(
    path,
    body
      ? {
          method: 'POST',
          headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf},
          body: JSON.stringify(body)
        }
      : {}
  );
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'The household could not be reached.');
  return data;
}
async function call(name, args = {}) {
  const result = await request('/api/call', {name: 'brightwire-home.' + name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(result.status))
    throw Object.assign(Error(result.message || result.status), {code: result.status});
  return result;
}
function description(section) {
  const s = state;
  if (section === 'home') {
    const parts = [dateText(s.local_now, 'day')];
    for (const kind of ['sunrise', 'sunset']) {
      if (s.sun?.[kind]) parts.push(cap(kind) + ' ' + clockText(s.sun[kind]));
    }
    return parts.join(' · ');
  }
  return {
    rooms: count(s.rooms.length, 'room') + ' · ' + count(s.devices.length, 'device'),
    devices: count(s.devices.length, 'device') + ' across ' + count(s.rooms.length, 'room'),
    scenes:
      count(s.scenes.filter((scene) => !scene.deleted).length, 'scene') +
      ' · ' +
      count(s.routines.filter((routine) => !routine.deleted).length, 'routine'),
    activity: 'Household history through ' + dateText(s.local_now),
    confirmations: count(
      s.confirmations.filter((item) => item.status === 'pending').length,
      'pending request'
    )
  }[section];
}
function setRouteTitle({section, id}, selectedDevice = id && device(id)) {
  let title = 'Page not found';
  if (Object.hasOwn(pages, section)) title = pages[section][0];
  if (selectedDevice) title = deviceName(selectedDevice);
  if (section === 'rooms') {
    const selected = room(new URLSearchParams(location.search).get('room'));
    if (selected) title = roomName(selected) + ' · Rooms';
  }
  document.title = title + ' · Brightwire';
}
function pageNotFound() {
  setRouteTitle({section: 'missing'});
  root.replaceChildren(el('main', {class: 'not-found', 'data-page': 'missing'},
    el('h1', {}, 'Page not found'),
    el('p', {}, 'This address does not match a page in Brightwire.'),
    link('/home', 'Back to Home')
  ));
}
function render() {
  const {section, id} = route();
  setRouteTitle({section, id});
  const person = owner();
  const pending = state.confirmations.filter((c) => c.status === 'pending').length;
  const connected = state.devices.filter((d) => d.online).length;
  const brand = el(
    'a',
    {class: 'brand', href: '/home'},
    el('img', {src: '/ui/brand.png', alt: ''}),
    'Brightwire'
  );
  const header = el(
    'header',
    {class: 'topbar'},
    brand,
    box(
      'location',
      icon('pin'),
      el('b', {}, state.household_name + ' home'),
      el('span', {class: 'mode-pill'}, cap(state.mode.home_mode))
    ),
    box(
      'account',
      el(
        'a',
        {class: 'notification', href: '/confirmations', 'aria-label': count(pending, 'pending confirmation')},
        icon('bell'),
        el('span', {}, pending)
      ),
      box(
        'avatar',
        person?.name
          .split(' ')
          .slice(0, 2)
          .map((x) => x[0])
          .join('') || '?'
      ),
      el('strong', {}, person?.name)
    )
  );
  const nav = el(
    'nav',
    {'aria-label': 'Household navigation'},
    Object.entries(pages).map(([key, [label]]) =>
      el(
        'a',
        {
          href: '/' + key,
          'aria-label': key === 'confirmations' ? label + ', ' + count(pending, 'pending request') : label,
          'data-section': key,
          'aria-current': section === key ? 'page' : null
        },
        icon(key),
        el('span', {class: 'nav-label'}, label),
        el('span', {class: 'nav-short'}, {scenes: 'Scenes', confirmations: 'Requests'}[key] || label),
        key === 'confirmations' ? el('span', {class: 'nav-count'}, pending) : null
      )
    )
  );
  const rail = el(
    'aside',
    {class: 'rail'},
    box(
      'rail-inner',
      nav,
      box(
        'rail-foot',
        box('signal-icon', icon('signal')),
        box(
          '',
          el('strong', {}, connected === state.devices.length ? 'Home connected' : 'Device connections'),
          el('small', {}, connected + ' of ' + count(state.devices.length, 'device') + ' online')
        )
      )
    )
  );
  const refresh = action('Refresh', 'refresh', () => state.refresh(true), {'data-action': 'refresh'});
  const content = id ? detailPage() : pages[section][2]();
  const title = pages[section][1];
  const heading = id
    ? box('detail-toolbar', deviceBreadcrumb(state.detail), refresh)
    : box('page-heading', box('', el('h1', {}, title), el('p', {}, description(section))), refresh);
  const main = el(
    'main',
    {id: 'main', tabindex: -1, 'data-page': id ? 'device' : section},
    heading,
    receiptView(state.receipt),
    ...content
  );
  root.replaceChildren(header, rail, main);
  document.body.dataset.app = 'brightwire-home';
}
async function readPage() {
  const serial = ++generation;
  const oldMain = document.querySelector('main');
  if (oldMain) {
    oldMain.inert = true;
    oldMain.setAttribute('aria-busy', 'true');
  }
  try {
    await readRoute(serial);
  } finally {
    if (serial === generation && oldMain?.isConnected) {
      oldMain.inert = false;
      oldMain.removeAttribute('aria-busy');
    }
  }
}
async function readRoute(serial) {
  const {section, id} = route();
  if (!Object.hasOwn(pages, section)) return pageNotFound();
  setRouteTitle({section, id});
  const requests = {
    'devices.list': 'devices',
    'rooms.list': 'rooms',
    'members.list': 'members',
    'modes.get': 'mode',
    'confirmations.list': 'confirmations'
  };
  if (['home', 'scenes'].includes(section)) requests['scenes.list'] = 'scenes';
  if (['scenes', 'activity'].includes(section) || id) requests['routines.list'] = 'routines';
  if (section === 'home') Object.assign(requests, {'access_codes.list': 'codes', 'alerts.list': 'alerts'});
  if (section === 'activity') requests['activity.list'] = 'entries';
  const next = {};
  await Promise.all(
    Object.entries(requests).map(async ([tool, key]) => {
      const result = await call(tool);
      if (key === 'devices') next.version = result.version;
      if (key === 'rooms')
        Object.assign(next, {
          household_name: result.household_name,
          sun: result.sun,
          next_sun: result.next_sun,
          utc_offset: result.utc_offset,
          local_now: result.local_now
        });
      next[key] = key === 'mode' ? result : result[key];
    })
  );
  if (serial !== generation) return;
  if (id) {
    const selected = next.devices.find((d) => d.device_id === id);
    if (!selected) return pageNotFound();
    setRouteTitle({section, id}, selected);
    const [details, history] = await Promise.all([
      call('devices.get', {device_id: id}),
      call('devices.history', {device_id: id})
    ]);
    next.detail = details.device;
    next.history = history.entries;
  }
  if (section === 'activity') {
    const end = next.local_now;
    next.energy = await call('energy.summary', {
      start: new Date(Date.parse(end) - 7 * 86400000).toISOString(),
      end
    });
  }
  if (serial !== generation) return;
  version = next.version;
  Object.assign(state, next);
  render();
  if (location.hash.startsWith('#request-'))
    document.getElementById(location.hash.slice(1))?.scrollIntoView({block: 'center'});
  if (section === 'rooms' && location.hash.startsWith('#room-'))
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
function showReceipt(scroll = false) {
  if (root.querySelector('.not-found')) return;
  const current = document.querySelector('#status');
  const status = receiptView(state.receipt);
  if (current) current.replaceWith(status);
  else
    root.replaceChildren(
      status,
      btn('Refresh', () => state.refresh())
    );
  if (scroll && !document.querySelector('dialog[open]')) status.scrollIntoView({block: 'nearest'});
}
state.refresh = async (manual = false) => {
  try {
    state.receipt = null;
    await readPage();
    if (manual) {
      for (const [key, entry] of writes) if (entry.result) writes.delete(key);
      savePending();
    }
  } catch (error) {
    state.receipt = {error: {message: errorText(error), code: error.code}};
    showReceipt();
  }
};
state.write = async (name, args) => {
  if (busy) return false;
  busy = true;
  document.body.dataset.busy = 'true';
  const source = document.querySelector('dialog[open] form') || document.querySelector('main');
  source.inert = true;
  const key = JSON.stringify([version.epoch, name, args]);
  let pending = writes.get(key);
  if (!pending) {
    pending = {expected_version: version, request_id: 'web-' + crypto.randomUUID()};
    writes.set(key, pending);
    savePending();
  }
  try {
    if (!pending.result) {
      pending.result = await call(name, {
        ...args,
        expected_version: pending.expected_version,
        request_id: pending.request_id
      });
      version = pending.result.version;
      savePending();
    }
    state.receipt = {result: pending.result};
    try {
      await readPage();
      writes.delete(key);
    } catch {
      state.receipt.refreshFailed = true;
    }
    showReceipt(true);
    return true;
  } catch (error) {
    if (error.code) writes.delete(key);
    state.receipt = {error: {code: error.code, message: errorText(error)}};
    if (route().id && state.detail && args.command?.startsWith('set_')) render();
    showReceipt(true);
    return false;
  } finally {
    savePending();
    busy = false;
    if (source.isConnected && !source.hasAttribute('aria-busy')) source.inert = false;
    delete document.body.dataset.busy;
  }
};
async function navigate() {
  state.receipt = null;
  for (const dlg of document.querySelectorAll('dialog[open]')) dlg.close();
  await state.refresh();
  if (!location.hash) window.scrollTo(0, 0);
}
document.addEventListener('click', (event) => {
  const a = event.target.closest('a[href]');
  if (
    !a ||
    !csrf ||
    a.origin !== location.origin ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  if (a.href !== location.href) history.pushState(null, '', a.href);
  navigate();
});
window.addEventListener('popstate', navigate);
async function start() {
  setRouteTitle(route());
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (!token && !Object.hasOwn(pages, route().section)) return pageNotFound();
  try {
    if (token) {
      history.replaceState(null, '', location.pathname + location.search);
      ({csrf} = await request('/session', {token}));
    } else ({csrf} = await request('/session'));
    const fingerprint = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(csrf));
    journal = 'brightwire.pending.' + Array.from(new Uint8Array(fingerprint).slice(0, 8)).join('.');
    writes = new Map(JSON.parse(sessionStorage.getItem(journal) || '[]'));
    await state.refresh();
  } catch (error) {
    root.replaceChildren(empty('lock', 'Household access required', error.message));
  }
}
start();
