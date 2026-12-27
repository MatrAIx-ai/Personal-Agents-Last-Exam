import {el, box, icon, btn, link, empty, count} from '/src/ui.js';
import {state, owner, cap, clockText, dateText, device, deviceName, room, roomName, errorText} from '/src/household.js';
import {roomsPage, devicesPage, detailPage, deviceBreadcrumb} from '/src/devices.js';
import {homePage, guestAccess} from '/src/home.js';
import {scenesPage} from '/src/scenes.js';
import {activityPage, confirmationsPage, receiptView} from '/src/records.js';
import {ADVANCED_ROUTES, advancedRail, openAddDeviceModal, hubsPage, groupsPage, rulesPage, catalogPage} from '/src/advanced.js';

const root = document.querySelector('#app');
const pages = {
  home: ['Home', 'Dashboard', homePage],
  rooms: ['Rooms', 'Rooms', roomsPage],
  devices: ['Devices', 'Devices', devicesPage],
  scenes: ['Scenes & routines', 'Automations', scenesPage],
  activity: ['Activity', 'Locations', activityPage],
  confirmations: ['Confirmations', 'Confirmations', confirmationsPage],
  hubs: ['Hubs', 'Hubs', hubsPage],
  groups: ['Device Groups', 'Device Groups', groupsPage],
  rules: ['Rules', 'Rules', rulesPage],
  catalog: ['Catalog', 'Works with SmartThings Catalog', catalogPage]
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
  document.body.className = '';
  root.replaceChildren(el('main', {class: 'not-found', 'data-page': 'missing'},
    el('h1', {}, 'Page not found'),
    el('p', {}, 'This address does not match a page in Brightwire.'),
    link('/home', 'Back to Home')
  ));
}
function render() {
  const {section, id} = route();
  setRouteTitle({section, id});
  const pending = state.confirmations.filter((c) => c.status === 'pending').length;
  const active = id ? 'rooms' : section;
  const isAdvanced = ADVANCED_ROUTES.has(active);
  document.body.className = isAdvanced ? 'shell-advanced' : 'shell-webapp';

  const navLink = (key, label, extra = null) => el(
    'a',
    {
      href: '/' + key,
      class: 'st-nav-link' + (active === key ? ' active' : ''),
      'aria-label': key === 'confirmations' ? label + ', ' + count(pending, 'pending request') : label,
      'data-section': key,
      'aria-current': active === key ? 'page' : null
    },
    el('span', {class: 'nav-label'}, label),
    extra
  );

  let header;
  if (isAdvanced) {
    header = el('header', {class: 'topbar advanced'},
      el('a', {class: 'adv-brand', href: '/devices'},
        el('img', {src: '/ui/brand.png', alt: ''}),
        el('span', {}, 'Brightwire Advanced')
      ),
      el('nav', {'aria-label': 'Household navigation', class: 'adv-top-nav'},
        navLink('home', 'Dashboard'),
        navLink('rooms', 'Rooms'),
        navLink('scenes', 'Automations'),
        navLink('devices', 'Devices'),
        navLink('activity', 'Activity'),
        navLink('confirmations', 'Confirmations', el('span', {class: 'nav-count'}, pending))
      ),
      box('adv-top-right',
        el('a', {class: 'notification', href: '/confirmations', 'aria-label': count(pending, 'pending confirmation')},
          icon('bell'),
          el('span', {}, pending)
        )
      )
    );
  } else {
    header = el('header', {class: 'topbar'},
      el('nav', {'aria-label': 'Household navigation', class: 'st-main-nav'},
        navLink('home', 'Dashboard'),
        navLink('rooms', 'Rooms'),
        navLink('scenes', 'Automations'),
        el('span', {class: 'st-beta-pill'}, 'Beta')
      ),
      box('st-header-right',
        el('div', {class: 'st-util-links'},
          navLink('devices', 'Devices'),
          navLink('activity', 'Activity'),
          navLink('confirmations', 'Confirmations', el('span', {class: 'nav-count'}, pending))
        ),
        btn(icon('plus'), () => openAddDeviceModal(() => state.refresh?.()), {class: 'st-hdr-icon', title: 'Add Device', 'aria-label': 'Add Device'}),
        el('a', {class: 'notification st-hdr-bell', href: '/confirmations', 'aria-label': count(pending, 'pending confirmation')},
          icon('bell'),
          el('span', {}, pending)
        ),
        el('a', {class: 'st-home-pill', href: '/activity'}, (state.household_name || 'My') + ' home')
      )
    );
  }

  const srHeading = !isAdvanced ? el('h1', {class: 'sr-only'}, pages[active][1]) : null;
  const mainContent = el(
    'main',
    {id: 'main', tabindex: -1, class: isAdvanced ? 'adv-main' : 'st-main', 'data-page': id ? 'device' : section},
    srHeading,
    id ? null : receiptView(state.receipt),
    ...pages[active][2]()
  );

  const footer = isAdvanced
    ? el('footer', {class: 'adv-footer'},
        el('span', {}, '© 2026 Brightwire Home'),
        box('footer-links',
          el('a', {href: '/catalog'}, 'Compatible Devices'),
          el('a', {href: '/activity#loc-summary'}, 'Privacy'),
          el('a', {href: '/activity#loc-summary'}, 'Terms')
        )
      )
    : el('footer', {class: 'st-footer'},
        box('footer-links',
          el('a', {href: '/activity#loc-summary'}, 'Terms of Service'),
          el('a', {href: '/activity#loc-summary'}, 'Privacy Policy'),
          el('a', {href: '/activity#loc-summary'}, 'Cookie Policy')
        ),
        el('span', {class: 'st-footer-clock'}, dateText(state.local_now, 'time'))
      );

  if (isAdvanced) {
    root.replaceChildren(
      header,
      box('adv-shell-body', advancedRail(active), box('adv-content-col', mainContent, footer))
    );
  } else {
    root.replaceChildren(header, mainContent, footer);
  }

  if (id) {
    const close = () => {
      history.replaceState(null, '', '/rooms');
      navigate().then(() => document.querySelector('a[data-device-id="' + CSS.escape(id) + '"]')?.focus());
    };
    const dlg = el('dialog', {
      class: 'device-dialog st-device-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': deviceName(state.detail),
      oncancel: event => { event.preventDefault(); close(); }
    },
      box('detail-toolbar', deviceBreadcrumb(state.detail),
        btn(icon('close'), close, {'aria-label': 'Close device'})),
      receiptView(state.receipt),
      ...detailPage(close),
      state.detail.type === 'lock' ? guestAccess(id) : null
    );
    mainContent.append(dlg);
    dlg.showModal();
  }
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
function hasDraft() {
  return [...document.querySelectorAll('form input, form textarea, form select')].some(input => {
    if (input.type === 'radio' || input.type === 'checkbox') return input.checked !== input.defaultChecked;
    if (input.tagName === 'SELECT')
      return input.selectedIndex !== Math.max(0, [...input.options].findIndex(option => option.defaultSelected));
    return input.value !== input.defaultValue;
  });
}
function safeToUpdate() {
  return document.visibilityState === 'visible' && !busy &&
    !root.querySelector('[aria-busy="true"], .not-found') &&
    !document.querySelector('dialog[open]:not(.device-dialog)') && !hasDraft() &&
    !document.activeElement?.matches('input, textarea, select, [contenteditable="true"]') &&
    !state.receipt?.refreshFailed && state.receipt?.error?.code !== 'stale_version';
}
let polling = false;
async function poll() {
  if (!version || polling || !safeToUpdate()) return;
  const serial = generation;
  polling = true;
  try {
    const probe = await call('rooms.list');
    if (serial !== generation || !safeToUpdate()) return;
    if (version.epoch !== probe.version.epoch || version.revision !== probe.version.revision ||
        state.local_now !== probe.local_now || state.receipt?.error?.code === 'refresh_failed')
      await readRoute(serial, probe);
  } catch (error) {
    if (serial === generation && safeToUpdate()) {
      state.receipt = {error: {message: errorText(error), code: 'refresh_failed'}};
      showReceipt();
    }
  } finally {
    polling = false;
  }
}
async function readRoute(serial, probe) {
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
  if (['scenes', 'activity', 'rules'].includes(section) || id) requests['routines.list'] = 'routines';
  if (section === 'home') Object.assign(requests, {'access_codes.list': 'codes', 'alerts.list': 'alerts'});
  if (['home', 'activity'].includes(section)) requests['activity.list'] = 'entries';
  const next = {};
  for (const [tool, key] of Object.entries(requests)) {
    const result = probe && key === 'rooms' ? probe : await call(tool);
    if (serial !== generation) return;
    if (key === 'devices') next.version = probe?.version || result.version;
    if (key === 'rooms')
      Object.assign(next, {
        household_name: result.household_name,
        sun: result.sun,
        next_sun: result.next_sun,
        utc_offset: result.utc_offset,
        local_now: result.local_now
      });
    next[key] = key === 'mode' ? result : result[key];
  }
  if (id) {
    const selected = next.devices.find((d) => d.device_id === id);
    if (!selected) {
      if (!probe || safeToUpdate()) pageNotFound();
      return;
    }
    setRouteTitle({section, id}, selected);
    const [details, history] = await Promise.all([
      call('devices.get', {device_id: id}),
      call('devices.history', {device_id: id})
    ]);
    next.detail = details.device;
    next.history = history.entries;
    if (selected.type === 'lock') next.codes = (await call('access_codes.list')).codes;
  }
  if (section === 'activity') {
    const end = next.local_now;
    next.energy = await call('energy.summary', {
      start: new Date(Date.parse(end) - 7 * 86400000).toISOString(),
      end
    });
  }
  if (serial !== generation || (probe && !safeToUpdate())) return;
  if (probe && state.receipt?.error?.code === 'refresh_failed') state.receipt = null;
  version = next.version;
  Object.assign(state, next);
  const dlg = probe && id && root.querySelector('.device-dialog[open]');
  if (dlg) {
    const [title, settingsPanel, grid] = detailPage();
    dlg.querySelector('.detail-title')?.replaceWith(title);
    dlg.querySelector('.detail-grid')?.replaceWith(grid);
    if (next.detail.type === 'lock') dlg.querySelector('.section')?.replaceWith(guestAccess(id));
    showReceipt();
    return;
  }
  render();
  if (probe) return;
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
  else root.replaceChildren(status);
  if (scroll && (status.closest('dialog[open]') || !document.querySelector('dialog[open]'))) status.scrollIntoView({block: 'nearest'});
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
    state.receipt = {error: {message: errorText(error), code: 'refresh_failed'}};
    showReceipt();
  }
};
state.write = async (name, args) => {
  if (busy) return false;
  busy = true;
  ++generation;
  document.body.dataset.busy = 'true';
  const source = document.activeElement?.closest('dialog[open]') ||
    document.querySelector('.device-dialog[open]') || document.querySelector('main');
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
    const actions = state.scenes.find(s => s.scene_id === args.scene_id)?.actions ||
      state.routines.find(r => r.routine_id === args.routine_id)?.actions;
    state.receipt = {result: pending.result, request: args, actions};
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
window.setInterval(poll, 5000);
window.addEventListener('focus', poll);
document.addEventListener('visibilitychange', poll);
start();
