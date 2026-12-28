// Starts the portal: the Host session, the operations this access allows, the
// practice's details, then the router. Every route is drawn by one function of a
// module in gui/pages/ (see ROUTES in lib/router.js), called with a page context:
//
//   ctx.route, ctx.params, ctx.query (URLSearchParams), ctx.url
//   ctx.root          the element to draw the page into, empty and new for each visit
//   ctx.actions       a slot beside the page heading for page-level buttons
//   ctx.flash         a notice handed over by the previous page, already shown above the page
//   ctx.practice      practice.get as read when the portal opened or at the last Refresh;
//                     ctx.today is its date in the portal time zone (practice.get's timezone,
//                     which ui.formatDate and ui.formatDateTime use). No page is drawn until
//                     the account has been read; until then the page area says why.
//   ctx.read(name, args) / ctx.write(name, args)   operations, short or full names
//   ctx.can(name)     whether this access allows the operation
//   ctx.deniedReason(name)  null, or the sentence to show beside a disabled control
//   ctx.setTitle(text), ctx.href(routeId, params, query)
//   ctx.navigate(to, options), ctx.setQuery(changes, options), ctx.refresh(options)
//     options: {replace, flash: {kind, title, text, code}, keepFocus, render: false};
//     a flash is text only, because it is kept in the browser history
//   ctx.isCurrent()   false once the person has moved on; later results are not shown
//
// A view may simply throw: the shell shows the error above the page and logs a defect.
// A page that catches an error itself shows it with ui.errorNotice, which logs a defect
// too. On stale_version a page shows the conflict and reads again, keeping what the
// person typed: ctx.refresh({flash: {kind: 'error', ...}}).
import * as bridge from './lib/bridge.js';
import * as ui from './lib/ui.js';
import { createRouter, href } from './lib/router.js';

const PORTAL = 'Corvane provider portal';
const VIEW_ONLY = 'Your portal access is view only, so this action is not available.';

const PAGES = {
  patients: () => import('./pages/patients.js'),
  eligibility: () => import('./pages/eligibility.js'),
  benefits: () => import('./pages/benefits.js'),
  limitations: () => import('./pages/limitations.js'),
  lookup: () => import('./pages/lookup.js'),
  totals: () => import('./pages/totals.js'),
  history: () => import('./pages/history.js'),
  estimates: () => import('./pages/estimates.js'),
  claims: () => import('./pages/claims.js'),
  messages: () => import('./pages/messages.js'),
  documents: () => import('./pages/documents.js'),
  practice: () => import('./pages/practice.js'),
};

const shell = {
  main: document.getElementById('main'),
  title: document.getElementById('page-title'),
  actions: document.getElementById('page-actions'),
  flash: document.getElementById('flash'),
  page: document.getElementById('page'),
  refresh: document.getElementById('refresh'),
  account: document.getElementById('account'),
  nav: Array.from(document.querySelectorAll('[data-nav]')),
};

let permitted = new Set();
let practice = null;
let practiceError = null;
let router = null;
let renders = 0;

function setTitle(text) {
  shell.title.textContent = text;
  document.title = `${text} · ${PORTAL}`;
}

function markNavigation(section, pathname) {
  for (const link of shell.nav) {
    if (link.dataset.nav !== section) link.removeAttribute('aria-current');
    else link.setAttribute('aria-current', link.pathname === pathname ? 'page' : 'true');
  }
}

function showAccount(result) {
  const name = result && result.practice && result.practice.name;
  const phone = result && result.insurer && result.insurer.provider_services_phone;
  shell.account.replaceChildren(...[
    name ? ui.h('span', { class: 'account-name' }, name) : null,
    phone ? ui.h('span', { class: 'account-help' }, 'Provider Services ', ui.h('span', { class: 'nowrap' }, phone)) : null,
  ].filter(Boolean));
}

function fatal(error) {
  setTitle(error && error.code === 'session' ? 'Portal session required' : 'Portal unavailable');
  shell.page.replaceChildren(ui.errorNotice(error));
  shell.refresh.hidden = true; // Nothing to refresh until the portal can start.
  shell.main.setAttribute('aria-busy', 'false');
}

// The practice account for the header, ctx.practice, ctx.today and the time zone.
// Pages show every time in that zone, so none is drawn until the account has been read.
async function loadPractice() {
  try {
    const result = await bridge.read('practice.get');
    ui.setTimeZone(result.timezone);
    practice = result;
    practiceError = null;
    showAccount(result);
  } catch (error) {
    practiceError = error;
    // With an account read before, pages go on with it; otherwise render shows the error.
    if (practice) ui.report(error);
  }
}

function context(location, root, actions, options, current) {
  return {
    route: location.route,
    params: location.params || {},
    query: location.query,
    path: location.pathname,
    url: location.pathname + location.search,
    root,
    actions,
    flash: options.flash || null,
    practice,
    today: practice.today,
    read: (name, args) => bridge.read(name, args),
    write: (name, args) => bridge.write(name, args),
    can: (name) => permitted.has(bridge.fullName(name)),
    deniedReason: (name) => (permitted.has(bridge.fullName(name)) ? null : VIEW_ONLY),
    href,
    setTitle: (text) => { if (current()) setTitle(text); },
    navigate: (to, navigation) => (current() ? router.navigate(to, navigation) : Promise.resolve()),
    setQuery: (changes, navigation) => (current() ? router.setQuery(changes, navigation) : Promise.resolve()),
    refresh: (navigation) => (current() ? router.refresh(navigation) : Promise.resolve()),
    isCurrent: current,
  };
}

function notFound(root) {
  root.append(
    ui.h('p', null, 'There is no portal page at this address.'),
    ui.h('p', null, ui.link('/patients', 'Go to Patient search')));
}

async function render(location, options) {
  const token = ++renders;
  const current = () => token === renders;
  const focused = options.keepFocus && document.activeElement ? document.activeElement.id : '';
  const root = ui.h('div', { class: 'page-body' });
  const actions = ui.h('div', { class: 'cluster' });
  shell.main.setAttribute('aria-busy', 'true');
  shell.page.replaceChildren(root);
  shell.actions.replaceChildren(actions);
  shell.flash.replaceChildren(...(options.flash ? [ui.notice(options.flash)] : []));
  const route = location.route;
  shell.page.dataset.route = route ? route.id : 'not-found';
  setTitle(route ? route.title : 'Page not found');
  markNavigation(route ? route.nav : null, location.pathname);
  if (options.push && !options.keepFocus) {
    window.scrollTo(0, 0);
    shell.title.focus({ preventScroll: true });
  }
  try {
    if (!route) return notFound(root);
    if (!practice) throw practiceError;
    const page = await PAGES[route.module]();
    const view = page[route.view];
    if (typeof view !== 'function') throw new Error(`gui/pages/${route.module}.js does not export ${route.view}()`);
    await view(context(location, root, actions, options, current));
  } catch (error) {
    if (current()) root.prepend(ui.errorNotice(error));
    else ui.report(error);
  } finally {
    if (current()) {
      shell.main.setAttribute('aria-busy', 'false');
      if (focused && document.getElementById(focused)) document.getElementById(focused).focus();
    }
  }
}

async function boot() {
  try {
    await bridge.connect();
    permitted = new Set((await bridge.tools()).map((tool) => tool.name));
  } catch (error) {
    return fatal(error);
  }
  await loadPractice();
  router = createRouter({ render });
  // Refresh reads the account again too, so today, the time zone and the header follow
  // events and clock changes.
  shell.refresh.addEventListener('click', async () => {
    shell.main.setAttribute('aria-busy', 'true');
    await loadPractice();
    await router.refresh();
  });
  return router.start();
}

boot();
