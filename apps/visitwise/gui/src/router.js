// Path routes (the Host serves index.html for any extensionless path when pale.web.spa is true). The table below is the
// list; contribution/gui.json names the same routes. All page state is in the URL, so reload, back/forward and a direct
// visit return the same page. Every page re-reads the App when it renders; there is no browser-side business store. (The
// booking page draws a choice it has not sent yet, a reason, plan or answer, again from the reads it already holds; see
// pages/book.js.) A page is ready (body[data-ready], #page aria-busy=false) once it is in the document and its maps have
// their first view.
// Deep links: a notice links to {app_id: visitwise, route_id, object_id}. /open?route_id=…&object_id=… and
// /appointments?object_id=… both resolve to the canonical path (vw-appointments with an id opens that appointment),
// and the address bar is replaced with it, so reload and back/forward behave like a normal visit.
import {connect, read} from './bridge.js';
import {h, icon, link} from './dom.js';
import {buildShell, setAccount, setFrame, setSheet, setSpecialties} from './shell.js';
import {catalog} from './parts.js';
import {errorText, BRAND} from './meta.js';
import {mapsSettled} from './map.js';
import {localDate} from './format.js';
import {signedIn, loginWall} from './session.js';
import {homePage} from './pages/home.js';
import {resultsPage} from './pages/results.js';
import {providerPage} from './pages/provider.js';
import {specialtiesPage, specialtyPage} from './pages/specialties.js';
import {doctorsPage, practicesPage, practicePage, hospitalsPage, hospitalPage, insurersPage, insurerPage, locationsPage, locationPage, reasonListPage, reasonPage} from './pages/directories.js';
import {bookPage} from './pages/book.js';
import {appointmentsPage, appointmentPage} from './pages/appointments.js';
import {reschedulePage, cancelPage, reviewPage} from './pages/visit-actions.js';
import {careTeamPage, messagesPage, insurancePage, familyPage, reviewsPage, feesPage, profilePage, settingsPage} from './pages/account.js';
import {wellGuidePage} from './pages/guide.js';
import {loginPage, signupPage, passwordPage} from './pages/auth.js';
import {helpPage, helpTopicPage, howPage, aboutPage, privacyChoicesPage} from './pages/info.js';

const ID = '([A-Za-z0-9][A-Za-z0-9_.:~-]{0,119})';
const one = path => new RegExp('^' + path + '/' + ID + '$');
const id = m => ({id: decodeURIComponent(m[1])});
// `account`: the page is someone's own (their visits, people, plans, messages), so a logged-out visitor is asked to log in.
const ROUTES = [
  {id: 'vw-home', path: '/', page: homePage},
  {id: 'vw-results', path: '/search', page: resultsPage},
  {id: 'vw-provider', re: one('/doctor'), page: providerPage, missing: 'provider', params: id},
  {id: 'vw-specialties', path: '/specialties', page: specialtiesPage},
  {id: 'vw-specialty', re: one('/specialties'), page: specialtyPage, missing: 'specialty', params: id},
  {id: 'vw-doctors', path: '/doctors', page: doctorsPage},
  {id: 'vw-practices', path: '/practices', page: practicesPage},
  {id: 'vw-practice', re: one('/practices'), page: practicePage, missing: 'practice', params: id},
  {id: 'vw-hospitals', path: '/hospitals', page: hospitalsPage},
  {id: 'vw-hospital', re: one('/hospitals'), page: hospitalPage, missing: 'hospital', params: id},
  {id: 'vw-insurers', path: '/insurance', page: insurersPage},
  {id: 'vw-insurer', re: one('/insurance'), page: insurerPage, missing: 'insurer', params: id},
  {id: 'vw-locations', path: '/locations', page: locationsPage},
  {id: 'vw-location', re: one('/locations'), page: locationPage, missing: 'location', params: id},
  {id: 'vw-conditions', path: '/conditions', page: ctx => reasonListPage(ctx, 'condition')},
  {id: 'vw-procedures', path: '/procedures', page: ctx => reasonListPage(ctx, 'procedure')},
  {id: 'vw-treatments', path: '/treatments', page: ctx => reasonListPage(ctx, 'treatment')},
  {id: 'vw-reason', re: new RegExp('^/(?:conditions|procedures|treatments)/' + ID + '$'), page: reasonPage, missing: 'reason', params: id},
  {id: 'vw-book', re: one('/book'), page: bookPage, account: 'Log in to book this visit', missing: 'book', params: id},
  {id: 'vw-appointments', path: '/appointments', page: appointmentsPage, account: 'Your appointments'},
  {id: 'vw-appointment', re: one('/appointments'), page: appointmentPage, account: 'Your visit', missing: 'appointment', params: id},
  {id: 'vw-reschedule', re: new RegExp('^/appointments/' + ID + '/reschedule$'), page: reschedulePage, account: 'Reschedule a visit', missing: 'appointment', params: id},
  {id: 'vw-cancel', re: new RegExp('^/appointments/' + ID + '/cancel$'), page: cancelPage, account: 'Cancel a visit', missing: 'appointment', params: id},
  {id: 'vw-review', re: new RegExp('^/appointments/' + ID + '/review$'), page: reviewPage, account: 'Review a visit', missing: 'appointment', params: id},
  {id: 'vw-well-guide', path: '/well-guide', page: wellGuidePage, account: 'Your Well Guide'},
  {id: 'vw-care-team', path: '/care-team', page: careTeamPage, account: 'Your care team'},
  {id: 'vw-messages', path: '/messages', page: messagesPage, account: 'Your messages'},
  {id: 'vw-insurance-cards', path: '/account/insurance', page: insurancePage, account: 'Your insurance'},
  {id: 'vw-family', path: '/account/family', page: familyPage, account: 'Your family'},
  {id: 'vw-my-reviews', path: '/account/reviews', page: reviewsPage, account: 'Your reviews'},
  {id: 'vw-fees', path: '/account/fees', page: feesPage, account: 'Fees'},
  {id: 'vw-profile', path: '/account/profile', page: profilePage, account: 'Your profile'},
  {id: 'vw-settings', path: '/account/settings', page: settingsPage, account: 'Settings'},
  {id: 'vw-login', path: '/login', page: loginPage},
  {id: 'vw-signup', path: '/signup', page: signupPage},
  {id: 'vw-password', path: '/password', page: passwordPage},
  {id: 'vw-how-it-works', path: '/how-it-works', page: howPage},
  {id: 'vw-help', path: '/help', page: helpPage},
  {id: 'vw-help-topic', re: one('/help'), page: helpTopicPage, params: id},
  {id: 'vw-about', path: '/about', page: aboutPage},
  {id: 'vw-about-page', re: one('/about'), page: aboutPage, params: id},
  {id: 'vw-privacy-choices', path: '/privacy-choices', page: privacyChoicesPage}
];
const routeOf = path => ROUTES.find(r => (r.path ? r.path === path : r.re.test(path)));

let shell, seq = 0;

// Route ids from contribution/gui.json, for deep links. An object id fills the route's one path parameter;
// vw-appointments with an object id is the appointment itself, as the booking notice's wire example has it. The routes of
// one visit's page (/appointments/<id>/cancel) put the id in the middle.
const OBJECT_PATHS = {'vw-provider': '/doctor/', 'vw-specialty': '/specialties/', 'vw-practice': '/practices/', 'vw-hospital': '/hospitals/', 'vw-insurer': '/insurance/', 'vw-location': '/locations/',
  'vw-reason': '/conditions/', 'vw-book': '/book/', 'vw-appointments': '/appointments/', 'vw-appointment': '/appointments/', 'vw-help-topic': '/help/', 'vw-about-page': '/about/'};
const LIST_PATHS = {'vw-specialty': '/specialties', 'vw-practice': '/practices', 'vw-hospital': '/hospitals', 'vw-insurer': '/insurance', 'vw-location': '/locations', 'vw-reason': '/conditions', 'vw-appointment': '/appointments', 'vw-help-topic': '/help', 'vw-about-page': '/about'};
const VISIT_ACTIONS = {'vw-reschedule': '/reschedule', 'vw-cancel': '/cancel', 'vw-review': '/review'};
function linkPath(routeId, object) {
  const enc = object ? encodeURIComponent(object) : '';
  if (VISIT_ACTIONS[routeId]) return enc ? '/appointments/' + enc + VISIT_ACTIONS[routeId] : '/appointments';
  if (enc && OBJECT_PATHS[routeId]) return OBJECT_PATHS[routeId] + enc;
  if (routeId === 'vw-password') return '/password?step=new';         // the link of the message about a new password
  const r = ROUTES.find(x => x.id === routeId);
  return (r && r.path) || LIST_PATHS[routeId] || null;
}
const ID_ONLY = new RegExp('^' + ID + '$');
function deepLink(url, path) {
  const object = url.searchParams.get('object_id');
  if (object !== null && !ID_ONLY.test(object)) return null;
  if (path === '/appointments' && object) return linkPath('vw-appointments', object);
  if (path !== '/open') return null;
  const app = url.searchParams.get('app_id');
  return app && app !== 'visitwise' ? null : linkPath(url.searchParams.get('route_id') || '', object);
}

function notFound(path) {
  return {title: 'Page not found', frame: 'site', route: 'not-found', node: h('div', {class: 'page-plain'},
    h('h1', {class: 'page-title'}, 'Page not found'),
    h('p', {class: 'page-desc'}, path === '/open' ? 'This link does not name a Visitwise page.'
      : 'There is no Visitwise page at this address.'),
    link('/', {class: 'btn btn-primary'}, 'Go to the home page'))};
}
// An id route whose record is not on Visitwise: a page of its own, with the way back and no Try again (a retry
// cannot find it). The App's not_found message names the id it looked for; on the booking page any not_found means
// the hold in the link (visitwise.holds.get), or its clinician or location, is not on record for this household.
const MISSING = {
  provider: ['We couldn’t find that clinician', 'This link does not match any clinician on Visitwise. It may be mistyped, or the clinician may no longer be listed.', '/', 'Home'],
  specialty: ['We couldn’t find that specialty', 'This link does not match any specialty on Visitwise. The full list is one click away.', '/specialties', 'Specialties'],
  practice: ['We couldn’t find that practice', 'This link does not match any practice on Visitwise. You can look it up by name.', '/practices', 'Practices'],
  hospital: ['We couldn’t find that hospital', 'This link does not match any hospital on Visitwise.', '/hospitals', 'Hospitals'],
  insurer: ['We couldn’t find that carrier', 'This link does not match any insurance carrier on Visitwise.', '/insurance', 'Insurance carriers'],
  location: ['We don’t cover that city', 'Visitwise lists clinicians in ten city areas. Pick one of them.', '/locations', 'Locations'],
  reason: ['We couldn’t find that visit reason', 'This link does not match any condition, procedure or treatment on Visitwise.', '/conditions', 'Conditions'],
  appointment: ['We couldn’t find that visit', 'This link does not match any visit in your household. All your visits are listed on one page.', '/appointments', 'All visits'],
  book: ['We couldn’t find that time', 'This booking link does not match any time held in your household. Search again and hold an open time.', '/', 'Home']
};
function missingPage(route, params, e) {
  if (!route || !route.missing || !e || e.code !== 'not_found') return null;
  if (route.missing !== 'book' && !String(e.message || '').includes(params.id)) return null;
  const [title, line, href, label] = MISSING[route.missing];
  return {title, frame: 'site', route: 'not-found', node: h('div', {class: 'page-plain', dataset: {code: 'not_found'}},
    h('h1', {class: 'page-title'}, title), h('p', {class: 'page-desc'}, line),
    link(href, {class: 'btn btn-primary'}, label))};
}
function failed(e, retry) {
  return h('div', {class: 'page-plain page-error', role: 'alert', dataset: {code: e.code || 'error'}},
    icon('warning', 'icon big-icon'), h('h1', {class: 'page-title'}, 'This page could not be loaded'),
    h('p', {class: 'page-desc'}, errorText(e)),
    h('div', {class: 'btn-row'}, h('button', {type: 'button', class: 'btn btn-primary', onclick: retry}, 'Try again'),
      link('/', {class: 'btn btn-outline'}, 'Home')));
}

// Keyboard focus across a re-render of the same page (ctx.refresh, a same-address link, the tab coming back): the
// control that had focus is found again in the new page by its id, by its group and value (radios, checkboxes), by
// its role, accessible name and place among controls of that role and name, or by its role and place in the same
// section. A text field keeps its caret. When the control is gone, focus goes to the nearest heading above where it
// was, or to the main region; never to the top of the document.
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
const clean = t => String(t || '').replace(/\s+/g, ' ').trim();
function roleOf(el) {
  const r = el.getAttribute('role');
  if (r) return r;
  const t = el.tagName;
  if (t === 'A') return 'link';
  if (t === 'BUTTON' || t === 'SUMMARY') return 'button';
  if (t === 'SELECT') return 'combobox';
  if (t === 'TEXTAREA') return 'textbox';
  if (t === 'INPUT') return ['checkbox', 'radio'].includes(el.type) ? el.type : ['button', 'submit', 'reset'].includes(el.type) ? 'button' : 'textbox';
  return t.toLowerCase();
}
function nameOf(el) {
  const by = el.getAttribute('aria-labelledby');
  return clean(el.getAttribute('aria-label'))
    || (by ? clean(by.split(/\s+/).map(id => (document.getElementById(id) || {}).textContent || '').join(' ')) : '')
    || (el.labels && el.labels.length ? clean([...el.labels].map(l => l.textContent).join(' ')) : '')
    || (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) ? '' : clean(el.textContent))
    || clean(el.getAttribute('title') || el.getAttribute('placeholder'));
}
const sectionOf = el => el.closest('section, article, fieldset, aside, form, [role="region"], [role="radiogroup"], [role="group"]');
function sectionName(sec) {
  if (!sec) return '';
  const hd = sec.querySelector('h1, h2, h3, h4, legend');
  return clean(sec.getAttribute('aria-label')) || (hd ? clean(hd.textContent) : '') || sec.tagName;
}
const controls = root => [...root.querySelectorAll(FOCUSABLE)].filter(x => !x.disabled && !x.closest('[inert], [hidden]'));
function focusKey(root) {
  const el = document.activeElement;
  if (!el || el === document.body || el === root || !root.contains(el)) return null;
  const all = controls(root), role = roleOf(el), name = nameOf(el), sec = sectionOf(el);
  const key = {id: el.id || '', role, name, group: el.name || '', value: 'value' in el ? String(el.value) : '',
    index: all.filter(x => roleOf(x) === role && nameOf(x) === name).indexOf(el),
    section: sectionName(sec), inSection: sec ? controls(sec).filter(x => roleOf(x) === role).indexOf(el) : -1, caret: null, heading: ''};
  if (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && key.role === 'textbox')) {
    try { key.caret = [el.selectionStart, el.selectionEnd, el.selectionDirection]; } catch { /* not a text field */ }
  }
  const above = [...root.querySelectorAll('h1, h2, h3, h4')].filter(x => x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  key.heading = above.length ? clean(above[above.length - 1].textContent) : '';
  return key;
}
function refocus(root, key) {
  const all = controls(root);
  const byId = key.id && document.getElementById(key.id);
  let target = byId && root.contains(byId) && all.includes(byId) ? byId : null;
  if (!target && (key.role === 'radio' || key.role === 'checkbox') && key.group) {
    target = all.find(x => x.name === key.group && String(x.value) === key.value) || null;
  }
  if (!target) {
    const same = all.filter(x => roleOf(x) === key.role && nameOf(x) === key.name);
    target = same[key.index] || same[0] || null;
  }
  if (!target && key.inSection >= 0) {
    const sec = [...root.querySelectorAll('section, article, fieldset, aside, form, [role="region"], [role="radiogroup"], [role="group"]')]
      .find(x => sectionName(x) === key.section);
    if (sec) target = controls(sec).filter(x => roleOf(x) === key.role)[key.inSection] || null;
  }
  if (!target && key.heading) {
    target = [...root.querySelectorAll('h1, h2, h3, h4')].find(x => clean(x.textContent) === key.heading) || null;
    if (target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  }
  target = target || root;
  target.focus({preventScroll: true});
  if (key.caret && target !== root && typeof target.setSelectionRange === 'function' && nameOf(target) === key.name) {
    try { target.setSelectionRange(...key.caret); } catch { /* not a text field */ }
  }
  const r = target.getBoundingClientRect();
  if (target !== root && (r.bottom < 0 || r.top > innerHeight)) target.scrollIntoView({block: 'center'});
}

export function navigate(href, {replace = false} = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', href);
  return render();
}
// Change the query of the current entry without a new history entry (typing, a selection that is not a step).
export function setQuery(params, {push = false} = {}) {
  const url = new URL(location.href);
  url.search = '';
  for (const [k, v] of Object.entries(params || {})) if (v !== null && v !== undefined && v !== '' && v !== false) url.searchParams.set(k, v);
  history[push ? 'pushState' : 'replaceState'](history.state, '', url.pathname + url.search);
}

export async function render({keepScroll = false} = {}) {
  const my = ++seq;
  let url = new URL(location.href);
  let path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const linked = deepLink(url, path);
  if (linked) {
    history.replaceState(history.state, '', linked);
    url = new URL(location.href);
    path = url.pathname;
  }
  const route = routeOf(path);
  const params = route && route.params ? route.params(path.match(route.re)) : {};
  const page = shell.page;
  page.setAttribute('aria-busy', 'true');
  document.documentElement.classList.add('is-loading');
  document.body.dataset.ready = 'false';
  const y = scrollY;
  // One household read per render at most: the account menu, the clock and most pages need it.
  let household = null, today = null;
  const ctx = {
    params, query: url.searchParams, path,
    navigate: href => navigate(href),
    replace: href => history.replaceState(history.state, '', href),
    refresh: () => render({keepScroll: true}),
    setQuery,
    household: async () => {
      if (!household) household = read('household.get', {}).then(r => { setAccount(r); return r; });
      return household;
    },
    // A page that draws again from a household it already read hands it back, so it is not read again.
    useHousehold: hh => { household = Promise.resolve(hh); setAccount(hh); return hh; },
    // The App's calendar date: household.get reports it (today, the local date of virtual_now).
    today: async () => {
      if (!today) today = ctx.household().then(hh => (hh && hh.today) || (hh && hh.virtual_now && localDate(hh.virtual_now)) || '');
      return today;
    },
    isCurrent: () => my === seq
  };
  let result;
  try {
    try {
      result = !route ? notFound(path) : route.account && !signedIn(await ctx.household()) ? loginWall(route.account) : await route.page(ctx);
    } catch (e) {
      result = missingPage(route, params, e);
      if (!result) throw e;
    }
    // The header always shows the account and clock, on a not-found page too.
    if (!household) await ctx.household().catch(() => null);
  } catch (e) {
    if (my !== seq) return null;
    setFrame('site', null);
    setSheet(false);
    document.body.dataset.route = 'error';
    page.replaceChildren(failed(e, () => render({keepScroll})));
    document.title = BRAND;
    page.setAttribute('aria-busy', 'false');
    document.documentElement.classList.remove('is-loading');
    document.body.dataset.ready = 'true';
    return null;
  }
  if (my !== seq) return null;      // a newer navigation replaced this one
  setFrame(result.frame || 'site', result.search || null, result.hero || '');
  setSheet(!!result.sheet);
  document.body.dataset.route = result.route || '';
  page.className = 'page ' + (result.cls || '') + (result.flush ? ' is-flush' : '');
  const focused = keepScroll ? focusKey(page) : null;
  page.replaceChildren(result.node);
  document.title = result.title + ' · ' + BRAND;
  window.scrollTo(0, keepScroll ? y : 0);
  if (focused) refocus(page, focused);
  // The page's maps fit their first view once they are in the document; ready waits for it.
  const settling = mapsSettled();
  if (settling) { await settling; if (my !== seq) return null; }
  page.setAttribute('aria-busy', 'false');
  document.documentElement.classList.remove('is-loading');
  document.body.dataset.ready = 'true';
  // The Browse menu's specialties, once per session from the catalogue (cached, so most pages add no read).
  if (!menuFilled) { menuFilled = true; catalog().then(c => setSpecialties(c.specialties)).catch(() => { menuFilled = false; }); }
  if (result.after) result.after();
  return result;
}
let menuFilled = false;

function onClick(ev) {
  const a = ev.target.closest && ev.target.closest('a[data-link]');
  if (!a || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  if (a.getAttribute('aria-disabled') === 'true') { ev.preventDefault(); return; }
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;
  ev.preventDefault();
  if (document.querySelector('dialog[open]')) for (const d of document.querySelectorAll('dialog.modal')) d.dispatchEvent(new Event('cancel'));
  if (url.hash && url.pathname + url.search === location.pathname + location.search) {
    const target = document.getElementById(url.hash.slice(1));
    if (target) target.scrollIntoView({behavior: 'smooth', block: 'start'});
    return;
  }
  if (url.pathname + url.search === location.pathname + location.search) render({keepScroll: true});
  // A link to a section of another page ("…/doctor/x#reviews") opens the page, then scrolls to the section.
  else navigate(url.pathname + url.search).then(r => {
    const target = r && url.hash && document.getElementById(url.hash.slice(1));
    if (target) target.scrollIntoView({block: 'start'});
  });
}

export async function start() {
  await connect();
  shell = buildShell();
  document.addEventListener('click', onClick);
  window.addEventListener('popstate', () => {
    for (const d of document.querySelectorAll('dialog.modal')) d.dispatchEvent(new Event('cancel'));
    render();
  });
  // Coming back to the tab re-reads the App, so changes made elsewhere (MCP, another tab, an event) appear.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]') && !document.body.hasAttribute('data-typing')) render({keepScroll: true});
  });
  await render();
}
