// GateReturn traveler web pages. Controller declared in contribution/gui.json and served by the public Web Host.
// Routes use the history API; the Host returns this document for every extensionless path (spa: true), so reload,
// back/forward and direct links open the same page. Business state is always read through the Agent tools.
import {connect, read, readAll, write, currentVersion} from '/src/bridge.js';
import {h, link, img, notice, openText} from '/src/ui.js';
import * as site from '/src/pages/site.js';
import * as forms from '/src/pages/forms.js';
import * as mine from '/src/pages/mine.js';

const ROUTES = [
  [/^\/$/, site.home, 'site'],
  [/^\/report$/, forms.reportForm, 'portal'],
  [/^\/airline$/, site.airline, 'airline'],
  [/^\/airline\/report$/, forms.airlineForm, 'airline'],
  [/^\/desks$/, site.desks, 'site'],
  [/^\/help$/, site.help, 'site'],
  [/^\/reports$/, mine.reports, 'site'],
  [/^\/reports\/([A-Za-z0-9-]+)$/, mine.detail, 'site'],
  [/^\/reports\/([A-Za-z0-9-]+)\/edit$/, forms.editForm, 'site'],
  [/^\/reports\/([A-Za-z0-9-]+)\/transfer$/, forms.transferForm, 'airline'],
  [/^\/reports\/([A-Za-z0-9-]+)\/matches$/, mine.matches, 'site'],
  [/^\/reports\/([A-Za-z0-9-]+)\/return$/, mine.returns, 'site'],
  [/^\/notices$/, mine.notices, 'site']
];

const root = document.getElementById('app');
// shown: the page on screen, by the number of the render that drew it and the address it was drawn for.
const state = {desks: null, account: null, unread: 0, guard: null, rendering: 0, shown: {number: 0, address: null}, lastVersion: null, flash: null};
// The fragment is left out: it only says where on the page to start.
const address = () => location.pathname + location.search;
// A whole report reference, as filing assigns it.
const REFERENCE = /^GR-\d{6}-\d{4}$/;

// A page sends the browser to the canonical address of what it shows (an upper-case reference, a page number that
// exists, a report filter on this account) by throwing a Redirect: the address is replaced, not pushed, so back and
// forward never return to the address that was corrected.
class Redirect { constructor(to) { this.to = to; } }

// The leave guard belongs to the page on screen: every page drawn replaces it, and sets its own while it holds
// unsent input. A page that no longer has a form (the report was withdrawn meanwhile) therefore asks nothing.
const mayLeave = () => !state.guard?.() || confirm('Leave this page? What you typed has not been sent.');

// flash: a one-time confirmation for the page navigated to (see app.flash).
function navigate(path, {replace = false, flash = null} = {}) {
  state.flash = flash ? {path: new URL(path, location.href).pathname, key: flash, stamp: null} : null;
  if (replace) history.replaceState({}, '', path); else history.pushState({}, '', path);
  render();
}

document.addEventListener('click', event => {
  const anchor = event.target.closest('a[href]');
  if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const url = new URL(anchor.href, location.href);
  if (url.origin !== location.origin || anchor.target || anchor.hasAttribute('download')) return;
  if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
  event.preventDefault();
  if (!mayLeave()) return;
  state.guard = null;
  navigate(url.pathname + url.search + url.hash);
});
window.addEventListener('popstate', () => { state.guard = null; state.flash = null; render(); });

// Reference data shared by every page: desks, places, categories, the account and the virtual clock (as_of).
async function context() {
  const [desks, account] = [await read('desks.list'), await read('account.get')];
  state.desks = desks;
  state.account = account.account;
  const notices = await read('notices.list', {order: 'newest', limit: 1});
  state.unread = notices.total;
  return {desks: desks.desks, places: desks.places, categories: desks.categories, account: account.account, now: desks.as_of, version: desks.version};
}

function header(ctx) {
  const active = path => location.pathname === path || (path !== '/' && location.pathname.startsWith(path + '/')) ? 'page' : null;
  const search = h('input', {type: 'search', name: 'reference', placeholder: 'Track a report (GR-…)', 'aria-label': 'Track a report by reference', autocomplete: 'off'});
  return [
    h('header', {class: 'site-header'}, h('div', {class: 'wrap header-inner'},
      link('/', {class: 'brand', 'aria-label': 'GateReturn home'}, img('/media/logo.svg', '', {class: 'brand-mark', width: 52, height: 52, loading: 'eager'}),
        h('span', {class: 'brand-text'}, h('b', {}, 'GateReturn'), h('small', {}, 'Airport & airline lost property'))),
      h('div', {class: 'utility'},
        link('/notices', {}, 'Notices', h('span', {class: 'count', 'aria-label': ctx.unread + ' notices'}, String(ctx.unread))),
        link('/reports', {}, 'My reports'),
        link('/help', {}, 'Help'),
        h('span', {class: 'who'}, h('span', {class: 'avatar', 'aria-hidden': 'true'}, initials(ctx.account.name)), ctx.account.name)))),
    h('nav', {class: 'site-nav', 'aria-label': 'Main'}, h('div', {class: 'wrap nav-inner'},
      h('div', {class: 'nav-links'},
        link('/', {'aria-current': active('/')}, 'Home'),
        link('/report', {'aria-current': active('/report')}, 'Report a lost item'),
        link('/reports', {'aria-current': active('/reports')}, 'My reports'),
        link('/notices', {'aria-current': active('/notices')}, 'Notices'),
        link('/airline', {'aria-current': active('/airline')}, 'Lost on a plane'),
        link('/desks', {'aria-current': active('/desks')}, 'Desks & hours')),
      h('form', {class: 'track', role: 'search', onsubmit: async event => {
        event.preventDefault();
        // Only a whole reference opens a report (any case; spaces or dashes between its parts are read as hyphens):
        // a few digits never open one.
        const typed = search.value.trim();
        const wanted = typed.toUpperCase().replace(/[\s\-\u2010-\u2015\u2212]+/g, '-');
        const refuse = message => { search.setCustomValidity(message); search.reportValidity(); search.addEventListener('input', () => search.setCustomValidity(''), {once: true}); };
        if (!typed) { search.focus(); return; }
        if (!REFERENCE.test(wanted)) { refuse('Enter the whole reference from your report: GR, the six-digit filing date and four more digits.'); return; }
        const {reports} = await readAll('reports.list', {}, 'reports');
        const found = reports.find(row => row.reference === wanted);
        if (!found) { refuse('There is no report ' + wanted + ' on your account. Check the whole reference.'); return; }
        if (!mayLeave()) return;
        state.guard = null;
        search.value = '';
        navigate('/reports/' + found.reference);
      }}, search, h('button', {type: 'submit', class: 'track-go'}, 'Find'))))
  ];
}
const initials = name => name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();

function footer(ctx) {
  const desk = id => ctx.desks.find(row => row.id === id);
  return h('footer', {class: 'site-footer'}, h('div', {class: 'wrap footer-inner'},
    ...['terminal', 'airline'].map(id => h('div', {class: 'footer-col'}, h('h2', {}, desk(id).name), h('p', {}, desk(id).office),
      h('p', {}, openText(desk(id))), h('p', {}, desk(id).phone))),
    h('div', {class: 'footer-col'}, h('h2', {}, 'GateReturn'),
      h('p', {}, link('/help#privacy', {}, 'Privacy policy')), h('p', {}, link('/help#terms', {}, 'Terms of service')),
      h('p', {}, link('/help#credits', {}, 'Photo credits')), h('p', {class: 'fine'}, 'Times are desk time (UTC−08:00).'))));
}

function airlineBar() {
  return h('header', {class: 'airline-bar'}, h('div', {class: 'airline-bar-inner'},
    link('/airline', {class: 'airline-brand'}, img('/media/airline-mark.svg', '', {width: 34, height: 34, loading: 'eager'}),
      h('span', {}, h('b', {}, 'Airline Cabin Property'), h('small', {}, 'GateReturn'))),
    link('/', {class: 'airline-home', 'aria-label': 'GateReturn home'}, img('/media/home.svg', '', {width: 24, height: 24, loading: 'eager'}))));
}

export const app = {
  read, readAll, write, navigate, currentVersion,
  setGuard(fn) { state.guard = fn; },
  refresh: () => render({refresh: true}),
  redirect(to) { throw new Redirect(to); },
  // The one-time confirmation for this page, if the last navigation brought one. stamp describes the record it
  // confirms; once the record changes (a desk reply, a review), the confirmation is gone for good. It lives in memory
  // only, so a reload, back/forward or a later visit never shows it again.
  flash(stamp) {
    const flash = state.flash;
    if (!flash || flash.path !== location.pathname) return null;
    if (flash.stamp === null) flash.stamp = stamp;
    else if (flash.stamp !== stamp) { state.flash = null; return null; }
    return flash.key;
  }
};
const safeDecode = text => { try { return decodeURIComponent(text); } catch { return text; } };

// What the traveler is in the middle of on the page a refresh replaces: which answers are open or closed, and the
// control that has the focus, with its selection. draw() reads it at the moment the old page goes, after all waiting,
// so what was opened, closed or typed while the new data was loading counts; the function returned puts it back.
function interaction() {
  const answers = new Map([...root.querySelectorAll('details[id]')].map(item => [item.id, item.open]));
  const focused = root.contains(document.activeElement) ? document.activeElement : null;
  // The same control on the new page: same kind, name and address, counted among those that look alike.
  const identity = node => JSON.stringify([node.id, node.className, node.getAttribute('href'), node.getAttribute('name'),
    node.type === 'radio' ? node.value : null, ['button', 'summary'].includes(node.localName) ? node.textContent : null]);
  const known = focused && identity(focused);
  const alike = () => [...root.querySelectorAll(focused.localName)].filter(node => identity(node) === known);
  const position = focused && alike().indexOf(focused);
  const selection = focused && typeof focused.selectionStart === 'number' ? [focused.selectionStart, focused.selectionEnd, focused.selectionDirection] : null;
  return () => {
    for (const item of root.querySelectorAll('details[id]')) if (answers.has(item.id)) item.open = answers.get(item.id);
    // Nothing had the focus, or it is in the navigation bar, which never left the page.
    if (!focused || focused.isConnected) return;
    const control = alike()[position];
    control?.focus({preventScroll: true});
    if (control && selection) control.setSelectionRange(...selection);
  };
}

// Puts a page on screen. A refresh leaves the navigation bar in the document and exchanges everything around it: the bar
// shows no data, only which page is open, and its track box stays the same element, so typing, the cursor, a selection,
// an input method's composition and a search already sent go on undisturbed.
function draw(parts, refreshing) {
  const kept = refreshing ? root.querySelector(':scope > .site-nav') : null;
  const place = kept ? parts.findIndex(part => part.matches('.site-nav')) : -1;
  const restore = refreshing ? interaction() : null;
  if (place < 0) root.replaceChildren(...parts);
  else {
    for (const part of [...root.childNodes]) if (part !== kept) part.remove();
    kept.before(...parts.slice(0, place));
    kept.after(...parts.slice(place + 1));
  }
  restore?.();
}

// refresh: read the page on screen again, in place; for any other address it is an ordinary visit. background: nobody
// asked for it (see poll), so it gives way to what the traveler has started meanwhile.
async function render({refresh = false, background = false} = {}, redirects = 0) {
  const number = ++state.rendering;
  const refreshing = refresh && state.shown.address === address();
  if (!refreshing) state.guard = null;
  root.setAttribute('aria-busy', 'true');
  let path = location.pathname.replace(/\/+$/, '') || '/';
  // References are upper case: a lower-case link opens the same report, at its canonical address.
  const canonical = path.replace(/^\/reports\/([^/]+)/, (all, reference) => '/reports/' + reference.toUpperCase());
  if (canonical !== path) { history.replaceState(history.state, '', canonical + location.search + location.hash); path = canonical; }
  const route = ROUTES.find(([pattern]) => pattern.test(path));
  // The page's own app: the guard it sets counts from the moment it is drawn, for as long as it is the one on screen.
  let guard = null;
  const page = {...app, setGuard(fn) { if (number === state.shown.number) state.guard = fn; else guard = fn; }};
  try {
    await connect();
    const ctx = await context();
    if (number !== state.rendering) return;
    ctx.unread = state.unread;
    ctx.query = new URLSearchParams(location.search);
    let content;
    let chrome = route ? route[2] : 'site';
    try {
      content = route ? await route[1](ctx, page, ...path.match(route[0]).slice(1)) : notFound();
    } catch (error) {
      if (!['not_available', 'not_found'].includes(error.code)) throw error;
      content = notFound(error.code === 'not_available' ? 'This report is not on your account.' : null);
      chrome = 'site';
    }
    if (number !== state.rendering) return;
    // What the traveler began while the page was read again is left alone; the next poll finds the change again.
    if (background && refreshing && occupied()) { root.setAttribute('aria-busy', 'false'); return; }
    // The version of the first read: a change that came in between two reads of this page is then seen by the next poll.
    state.lastVersion = ctx.version;
    const body = chrome === 'portal' ? [content, footer(ctx)]
      : chrome === 'airline' ? [airlineBar(), h('main', {id: 'main', class: 'airline-main'}, content), footer(ctx)]
        : [...header(ctx), h('main', {id: 'main', class: 'site-main'}, content), footer(ctx)];
    document.body.dataset.chrome = chrome;
    const scroll = window.scrollY;
    draw([h('a', {class: 'skip', href: '#main'}, 'Skip to content'), ...body], refreshing);
    state.shown = {number, address: address()};
    state.guard = guard;
    root.setAttribute('aria-busy', 'false');
    if (refreshing) window.scrollTo(0, scroll);
    else if (location.hash) document.getElementById(safeDecode(location.hash.slice(1)))?.scrollIntoView();
    else window.scrollTo(0, 0);
  } catch (error) {
    if (number !== state.rendering) return;
    if (error instanceof Redirect && redirects < 3) {
      history.replaceState(history.state, '', error.to);
      // A refresh that corrects the address (the last report of a page has closed) is still the same page.
      if (refreshing) state.shown.address = address();
      return render({refresh, background}, redirects + 1);
    }
    // A background refresh that got no answer leaves the page as it is; the next poll tries again.
    if (background && refreshing) { root.setAttribute('aria-busy', 'false'); return; }
    state.shown = {number, address: null};
    state.guard = null;
    root.replaceChildren(h('main', {class: 'site-main'}, h('div', {class: 'wrap'},
      notice('error', 'GateReturn could not load this page.', error.message, h('p', {}, h('button', {type: 'button', class: 'button', onclick: () => render()}, 'Try again'))))));
    root.setAttribute('aria-busy', 'false');
  }
}

function notFound(message) {
  document.title = 'Page not found · GateReturn';
  return h('div', {class: 'wrap page narrow'}, h('h1', {}, 'Page not found'),
    h('p', {}, message || 'There is no GateReturn page at this address.'),
    h('p', {}, link('/', {class: 'button'}, 'Go to Lost and Found'), ' ', link('/reports', {class: 'button button-quiet'}, 'My reports')));
}

// What a redraw would destroy and nothing could put back: input that has not been sent, an open dialog or drop-down list,
// and a date or time typed halfway (its field has no value yet).
const OPEN = 'dialog[open]' + (CSS.supports('selector(select:open)') ? ', select:open' : '');
const occupied = () => Boolean(state.guard?.() || document.querySelector(OPEN) || [...root.querySelectorAll('main input')].some(field => field.validity.badInput));

// Desk and carrier updates arrive through separate Infra events. Re-read when the window regains focus and every
// few seconds while visible, unless the traveler is editing a form. What is typed in the track box and which answers
// are open does not hold a refresh back: draw() keeps them. A page still being read is not started over: on a slow
// connection it would never be finished.
const loading = () => root.getAttribute('aria-busy') === 'true';
async function poll() {
  if (document.visibilityState !== 'visible' || loading() || occupied()) return;
  try {
    await read('desks.list');
    const shown = state.lastVersion;
    const now = currentVersion();
    if (!loading() && shown && now && (shown.epoch !== now.epoch || shown.revision !== now.revision)) render({refresh: true, background: true});
  } catch { /* the next poll retries */ }
}
setInterval(poll, 4000);
window.addEventListener('focus', poll);

render();
