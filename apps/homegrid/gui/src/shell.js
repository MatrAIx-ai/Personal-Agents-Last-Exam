// Site frame and router: a header with utility links, search and the main navigation, breadcrumbs, the page,
// and a footer. Every page has its own URL, so reload, Back/Forward and a direct link return the same page.
import {el, data, load, connect, img, balance, currentAlerts, plural, when, draft} from './core.js';

export const routes = []; // [pattern, render(match), {section, title, outageSite}]
let message = null, messages = 0, rendering = 0;
export const params = () => new URLSearchParams(location.search);

// Page messages: numbered, shown on the page they belong to until the next navigation.
export function say(kind, text, path = location.pathname) { message = {path, kind, text, seq: ++messages}; document.body.dataset.messages = String(messages); }
export function flash() {
  const f = message;
  return f && f.path === location.pathname ? el('div', {class: 'hg-flash ' + f.kind, role: f.kind === 'error' ? 'alert' : 'status', 'data-seq': String(f.seq)}, f.text) : null;
}
const STALE = 'Something on this account changed since the page loaded. Select Refresh at the top of the page, then try again.';
export const explain = e => (e.code === 'stale_version' ? STALE : e.message);

export async function go(href, {replace = false} = {}) {
  const u = new URL(href, location.origin);
  if (u.pathname !== location.pathname && message && message.path === location.pathname) message = null;
  history[replace ? 'replaceState' : 'pushState'](null, '', u.pathname + u.search + u.hash);
  await render(true, true);
}
// Runs a change or a lookup and shows its outcome. A successful change reloads the account; `to` moves to the page
// that shows the result. A refused change keeps the page and what was typed.
export async function run(fn, ok, {to = null, reload = true} = {}) {
  try {
    const r = await fn();
    const target = typeof to === 'function' ? to(r) : to;
    if (target) { history.pushState(null, '', target); }
    say('ok', typeof ok === 'function' ? ok(r) : ok);
    await render(reload, !!target);
    return r;
  } catch (e) {
    say('error', explain(e));
    await render(false);
    return null;
  }
}
export const rerender = () => render(false);

// ---- Frame ----
const NAV = [['/', 'Account', 'home'], ['/billing', 'Billing', 'billing'], ['/usage', 'Usage', 'usage'], ['/services', 'Start/Stop/Move', 'services'], ['/outages', 'Outages', 'outages'], ['/notices', 'Notices', 'notices']];
function header(section) {
  const q = el('input', {type: 'search', name: 'q', placeholder: 'Search', 'aria-label': 'Search bills, notices and pages', value: section === 'search' ? params().get('q') || '' : ''});
  const unread = data.notifications ? data.notifications.filter(n => !n.acknowledged_at).length : 0;
  const name = data.account?.name || '';
  return el('header', {class: 'hg-header'},
    el('div', {class: 'hg-wrap hg-util'},
      el('form', {class: 'hg-search', role: 'search', onsubmit: e => { e.preventDefault(); go('/search?q=' + encodeURIComponent(q.value.trim())); }}, q, el('button', {type: 'submit', 'aria-label': 'Search', class: 'hg-search-go'}, img('/img/search.svg', ''))),
      el('a', {href: '/outages', class: 'hg-util-link'}, img('/img/warning.svg', '', {class: 'hg-ico'}), 'Outages'),
      el('span', {class: 'hg-util-link'}, img('/img/phone.svg', '', {class: 'hg-ico'}), '1-800-555-0142'),
      el('button', {type: 'button', class: 'hg-util-link hg-refresh', 'data-action': 'refresh', onclick: () => render(true).then(() => { say('ok', 'Account refreshed as of ' + when(data.as_of) + '.'); return render(false); })}, img('/img/refresh.svg', '', {class: 'hg-ico'}), 'Refresh')),
    el('div', {class: 'hg-wrap hg-mainbar'},
      el('a', {href: '/', class: 'hg-logo', 'aria-label': 'Homegrid account home'}, img('/img/logo.svg', '', {width: 58, height: 64}), el('span', {}, 'Homegrid')),
      el('nav', {class: 'hg-nav', 'aria-label': 'Main'}, ...NAV.map(([href, text, id]) => el('a', {href, 'aria-current': id === section ? 'page' : false},
        text, id === 'notices' && unread ? el('span', {class: 'hg-badge', 'aria-label': `${unread} unread`}, String(unread)) : null))),
      el('a', {href: '/account', class: 'hg-account' + (section === 'account' ? ' current' : ''), 'aria-current': section === 'account' ? 'page' : false}, name ? name.split(' ')[0] : 'Account', img('/img/person.svg', '', {class: 'hg-ico'}))));
}
// The Outage Center is its own sub-site, as a utility's outage centre is: its wordmark beside the logo, a two-item
// navigation (Home and an Outage Tools menu), a link back to the main site and the phone line, and no account controls.
const TOOLS = [['/outages/report', 'Report an outage'], ['/outages#map', 'Outage map'], ['/outages#current', 'Current outages'], ['/account#alerts', 'Outage alerts'], ['/notices?filter=outage', 'Outage notices']];
function outageHeader(page) {
  const menu = el('details', {class: 'hg-toolsmenu' + (page === 'report' ? ' current' : '')},
    el('summary', {'data-action': 'outage-tools'}, 'Outage Tools'),
    el('ul', {}, ...TOOLS.map(([href, text]) => el('li', {}, el('a', {href, onclick: () => menu.removeAttribute('open')}, text)))));
  return el('header', {class: 'hg-header hg-ocheader'},
    el('div', {class: 'hg-wrap hg-ocbar'},
      el('a', {href: '/outages', class: 'hg-logo hg-oclogo', 'aria-label': 'Homegrid Outage Center home'}, img('/img/logo.svg', '', {width: 58, height: 64}), el('span', {}, 'Outage', el('br'), 'Center')),
      el('nav', {class: 'hg-nav hg-ocnav', 'aria-label': 'Outage Center'},
        el('a', {href: '/outages', 'aria-current': page === 'center' ? 'page' : false}, 'Home'), menu),
      el('div', {class: 'hg-ocutil'},
        el('a', {href: '/', class: 'hg-util-link', 'data-action': 'visit-account'}, img('/img/external.svg', '', {class: 'hg-ico'}), 'Visit your account'),
        el('span', {class: 'hg-util-link'}, img('/img/phone.svg', '', {class: 'hg-ico'}), '1-800-555-0142'))));
}
// The outage pages carry a status strip, like a utility's outage centre.
function alertBar() {
  const live = data.outages ? currentAlerts() : [];
  const text = live.length ? `${plural(live.length, 'outage or advisory', 'outages or advisories')} at your addresses.` : 'No known outages at your addresses.';
  if (draft.get('alertbar') === text) return null;
  const bar = el('div', {class: 'hg-alertbar ' + (live.length ? 'bad' : 'ok'), role: 'region', 'aria-label': 'Service status'},
    el('div', {class: 'hg-wrap'}, img(live.length ? '/img/warning-red.svg' : '/img/check.svg', '', {class: 'hg-ico'}), el('strong', {}, text),
      live.length ? el('a', {href: '/outages#current'}, 'Details') : null,
      el('button', {type: 'button', class: 'hg-close', 'aria-label': 'Close status message', onclick: () => { draft.set('alertbar', text); bar.remove(); }}, '×')));
  return bar;
}
function footer() {
  const col = (title, links) => el('div', {}, el('h2', {}, title), el('ul', {}, ...links.map(([href, text]) => el('li', {}, el('a', {href}, text)))));
  return el('footer', {class: 'hg-footer'},
    el('div', {class: 'hg-wrap hg-footcols'},
      col('Account', [['/', 'Account overview'], ['/billing', 'Billing & payment history'], ['/billing/pay', 'Pay bill'], ['/usage', 'Usage']]),
      col('Service', [['/services', 'Start, stop or move'], ['/services/move', 'Move my services'], ['/services/hotspot', 'Borrow a hotspot']]),
      col('Outages', [['/outages', 'Outage center'], ['/outages/report', 'Report an outage'], ['/notices?filter=outage', 'Outage notices']]),
      col('Help', [['/notices', 'Notices'], ['/account#alerts', 'Alerts & preferences'], ['/account#autopay', 'Autopay']])),
    el('div', {class: 'hg-wrap hg-footnote'}, el('p', {}, el('a', {href: '/credits'}, 'Photo credits')),
      el('p', {}, `© 2026 Homegrid Utilities · Customer service 1-800-555-0142, Monday to Saturday, 7 AM – 8 PM`)));
}
export function crumbs(...items) {
  return el('div', {class: 'hg-crumbs'}, el('nav', {class: 'hg-wrap', 'aria-label': 'Breadcrumb'}, ...items.map(([href, text], i) => i === items.length - 1
    ? el('span', {'aria-current': 'page'}, text) : el('span', {}, el('a', {href}, text), el('span', {class: 'hg-sep', 'aria-hidden': 'true'}, '›')))));
}

// ---- Rendering ----
const root = () => document.querySelector('#app');
let ready = false;
export async function render(reload = false, navigated = false) {
  const ticket = ++rendering;
  root().setAttribute('aria-busy', 'true');
  try {
    if (reload || !ready) { await load(); ready = true; }
    if (ticket !== rendering) return;
    let match = null, route = null;
    for (const r of routes) { match = r[0].exec(location.pathname); if (match) { route = r; break; } }
    const opts = route ? route[2] : {section: '', title: 'Page not found'};
    let main;
    try { main = route ? await route[1](match) : notFound(); }
    catch (e) { main = el('div', {class: 'hg-wrap hg-page'}, el('h1', {}, 'Something went wrong'), el('p', {role: 'alert'}, e.message), el('a', {href: '/'}, 'Back to your account')); }
    if (ticket !== rendering) return;
    document.title = (typeof opts.title === 'function' ? opts.title(match) : opts.title) + ' · Homegrid';
    document.body.dataset.section = opts.section || '';
    root().replaceChildren(...[el('a', {href: '#main', class: 'hg-skip'}, 'Skip to main content'), opts.outageSite ? alertBar() : null, opts.outageSite ? outageHeader(opts.outageSite) : header(opts.section),
      el('main', {id: 'main', class: opts.tint ? 'tint' : ''}, main), footer()].filter(Boolean));
    if (navigated) { const target = location.hash && document.getElementById(location.hash.slice(1)); if (target) target.scrollIntoView(); else window.scrollTo(0, 0); }
  } finally { if (ticket === rendering) root().setAttribute('aria-busy', 'false'); }
}
function notFound() {
  return el('div', {class: 'hg-wrap hg-page'}, el('h1', {}, 'Page not found'), el('p', {}, 'This page does not exist on your account.'), el('a', {href: '/', class: 'hg-arrow'}, 'Go to your account'));
}
export async function start() {
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const u = new URL(a.getAttribute('href'), location.href);
    if (u.origin !== location.origin) return;
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return; // in-page anchor
    e.preventDefault();
    go(u.pathname + u.search + u.hash);
  });
  window.addEventListener('popstate', () => render(true, true));
  try { await connect(); await render(true, true); }
  catch (e) {
    root().replaceChildren(el('div', {class: 'hg-wrap hg-page'}, el('h1', {}, 'Sign-in needed'), el('p', {role: 'alert'}, e.message || 'Open the access link printed by the Host.')));
    root().setAttribute('aria-busy', 'false');
  }
}
export {balance};
