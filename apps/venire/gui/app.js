// Venire's pages. They follow the court's public juror pages (sign-in, reporting message,
// excusal and rescheduling information) and the signed-in juror portal (home tiles,
// questionnaire, orientation, juror service requests, reporting, history, profile).
// Every value shown comes from a Venire tool over the Host's Agent connection; every
// change is a Venire write. The page keeps only navigation and the signed-in summons.
import { connect, read, write, settlePending, hasPending, Refusal, Unreachable, Unconfirmed } from '/bridge.js';
import { el, icon, table, slashDate, longDate, clock } from '/ui.js';
import { portalRoutes } from '/portal.js';

const app = document.querySelector('#app');
const SIGNED_IN = 'venire-summons';

export const session = {
  get summonsId() { return sessionStorage.getItem(SIGNED_IN); },
  signIn(id) { sessionStorage.setItem(SIGNED_IN, id); },
  signOut() { sessionStorage.clear(); },
};

// ---- navigation --------------------------------------------------------------------------
export async function go(path, { replace = false } = {}) {
  const from = location.pathname;
  if (replace) history.replaceState({}, '', path); else history.pushState({}, '', path);
  try { await render(); } catch (error) {
    if (!(error instanceof Unreachable) || !shown) throw error;
    // The page that was open is still on the screen, so the address goes back to it.
    history.replaceState({}, '', from);
    say('error', UNREACHABLE, ['Try again', () => go(path, { replace })]);
    return;
  }
  scrollTo(0, 0);
}
export const link = (path, attrs, ...children) => el('a', { href: path, 'data-link': '', ...attrs }, ...children);
document.addEventListener('click', event => {
  const anchor = event.target.closest('a[data-link]');
  if (!anchor || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  go(anchor.getAttribute('href')).catch(showFatal);
});
addEventListener('popstate', () => refresh().catch(showFatal));
// Renders the current address again; without a connection the page on the screen is left alone.
export async function refresh() {
  try { await render(); } catch (error) {
    if (!(error instanceof Unreachable) || !shown) throw error;
    say('error', UNREACHABLE, ['Try again', refresh]);
  }
}

// ---- messages ----------------------------------------------------------------------------
const UNREACHABLE = 'The Juror Portal cannot be reached. Check your connection and try again. Nothing you typed is lost.';
const UNCONFIRMED = 'The connection was lost before the court answered, so this page cannot tell whether your change was saved. Check again when you are back online.';
let flash = null;
export function notify(kind, text) { flash = { kind, text }; }
function messageLine(kind, text, button) {
  return el('p', { class: 'message message-' + kind, role: kind === 'error' ? 'alert' : null }, text,
    button ? [' ', el('button', { type: 'button', class: 'button-link message-action', onclick: button[1] }, button[0])] : null);
}
export function messageBox() {
  const box = el('div', { id: 'messages', role: 'status', 'aria-live': 'polite' });
  if (flash) { box.append(messageLine(flash.kind, flash.text)); flash = null; }
  return box;
}
// Shows a message on the page as it stands, without reading or drawing anything again.
export function say(kind, text, button) {
  const box = document.querySelector('#messages');
  if (!box) return;
  box.replaceChildren(messageLine(kind, text, button));
  box.scrollIntoView({ block: 'nearest' });
  drawn();
}
export function explain(error) {
  if (error.status === 'stale_version') return 'Your account changed since this page loaded. The page now shows the current details. Review them and try again.';
  if (error.status === 'permission_denied') return 'This session does not allow that change.';
  if (error.status === 'invalid_arguments' && /inputSchema/.test(error.message)) return 'Something on this page is missing or not in the expected form. Check what you entered and try again.';
  return error.message;
}

// ---- one change at a time ----------------------------------------------------------------
let running = false;
let lost = null;
// The second click of a double click must not reach whatever the next page puts in that place.
let pressed = null, claimed = null;
const near = (event, press) => performance.now() - press.at < 400 && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 12;
document.addEventListener('pointerdown', event => {
  if (claimed && !near(event, claimed)) claimed = null;
  pressed = { x: event.clientX, y: event.clientY, at: performance.now() };
}, true);
document.addEventListener('input', () => { claimed = null; }, true);
document.addEventListener('click', event => {
  if (claimed && event.detail && near(event, claimed)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);

// Runs one change with the page's buttons blocked. success is the message, done tidies up
// after a stored change, then opens the next page. A refusal shows the court's explanation
// and leaves what the juror typed; refused can bring the page up to date first.
export async function attempt(action, options = {}) {
  if (running) return null;
  running = true;
  claimed = pressed && performance.now() - pressed.at < 400 ? pressed : null;
  const blocked = [...app.querySelectorAll('#main button:not(:disabled)')];
  for (const button of blocked) button.disabled = true;
  try {
    const result = await action();
    options.done?.(result);
    fresh = true;
    if (options.success) notify('success', typeof options.success === 'function' ? options.success(result) : options.success);
    if (options.then) await options.then(result); else await render();
    return result;
  } catch (error) {
    claimed = null; // the same page is still open, so pressing again is harmless
    if (error instanceof Unconfirmed) {
      lost = options;
      say('error', UNCONFIRMED, ['Check again', () => attempt(recheck, options)]);
    } else if (error instanceof Unreachable) say('error', UNREACHABLE);
    else {
      if (error instanceof Refusal) await options.refused?.(error);
      notify('error', explain(error));
      await refresh();
      document.querySelector('#messages')?.scrollIntoView({ block: 'nearest' });
    }
    return null;
  } finally {
    running = false;
    for (const button of blocked) button.disabled = false;
  }
}
async function recheck() {
  let late;
  try { late = await settlePending(); } catch (error) { throw error instanceof Unreachable ? new Unconfirmed(error.message) : error; }
  if (!late || !late.stored) throw new Refusal({ status: 'not_saved', message: 'Your change was not saved. What you typed is still here, so you can send it again.' });
  return late.result;
}
// A change whose answer was lost, followed by another page instead of Check again.
async function reportLost() {
  const late = await settlePending();
  if (!late) return;
  if (late.stored) {
    lost?.done?.(late.result);
    notify('success', 'The connection was lost earlier, but your last change was saved.');
  } else notify('info', 'The connection was lost earlier, and your last change was not saved.');
}
function showFatal(error) {
  app.setAttribute('aria-busy', 'false');
  const away = error instanceof Unreachable;
  app.replaceChildren(el('main', { class: 'fatal' }, el('h1', {}, 'Venire is not available'), el('p', {}, away ? UNREACHABLE : error.message),
    away ? el('button', { type: 'button', class: 'button-primary', onclick: () => location.reload() }, 'Try again') : el('p', {}, 'Open the access link printed by the Host to start a session.')));
}

// ---- typed text --------------------------------------------------------------------------
// Drawing the same page again (after a refusal, or when a choice changes the form) keeps
// what the juror typed and refreshes everything they did not touch. A certification is
// never carried over: it has to be given for what the page shows now.
let shown = null; // { path, values } of the page on the screen
let fresh = false; // true after a stored change: the next page starts from what Venire holds
const controls = () => [...app.querySelectorAll('#main input, #main select, #main textarea')].filter(c => !c.disabled && !c.closest('.certify'));
const keyOf = c => (c.type === 'radio' ? 'radio:' + c.name : c.id);
function values() {
  const map = new Map();
  for (const c of controls()) {
    if (c.type === 'radio') { if (c.checked || !map.has(keyOf(c))) map.set(keyOf(c), c.checked ? c.value : null); }
    else map.set(keyOf(c), c.type === 'checkbox' ? c.checked : c.value);
  }
  return map;
}
function typed() {
  const now = values();
  return new Map([...now].filter(([key, value]) => shown.values.has(key) && shown.values.get(key) !== value));
}
function retype(map) {
  for (const c of controls()) {
    const key = keyOf(c);
    if (!map.has(key)) continue;
    // A date or month that is no longer offered cannot be chosen again.
    if (c.type === 'select-one' && ![...c.options].some(o => o.value === map.get(key))) continue;
    if (c.type === 'radio') { if (c.value === map.get(key)) c.checked = true; }
    else if (c.type === 'checkbox') c.checked = map.get(key);
    else c.value = map.get(key);
  }
}
const drawn = () => { app.dataset.renders = String(Number(app.dataset.renders || 0) + 1); };

// ---- the court's public site -------------------------------------------------------------
const PUBLIC_NAV = [
  ['/', 'Complete Your Questionnaire'], ['/jurors/contact', 'Contact Jury Manager'], ['/jurors/excusal-requests', 'Excusal Requests'],
  ['/jurors/reporting', 'Reporting Information'], ['/jurors/rescheduling-requests', 'Rescheduling Requests'],
];
// Every account has one court; its county names the site. Set by court() before a page is drawn.
let county = null;
const courtName = () => (county ? county + ' County Courts' : 'County Courts');
function brand() {
  return link('/', { class: 'brand', 'aria-label': courtName() + ' home' },
    el('span', { class: 'brand-mark', 'aria-hidden': 'true' }, el('span', {}), el('span', {}), el('span', {})),
    el('span', { class: 'brand-text' }, el('span', { class: 'brand-name' }, courtName()), el('span', { class: 'brand-tag' }, 'Jury Management Office')));
}
function siteShell({ title, path, side, body }) {
  return el('div', { class: 'site' },
    el('div', { class: 'utility' }, el('div', { class: 'wrap' }, link('/', { class: 'utility-link' }, icon('back'), ' Juror Portal Log In'))),
    el('header', { class: 'masthead' }, el('div', { class: 'wrap masthead-row' }, brand(),
      el('nav', { class: 'topnav', 'aria-label': 'Main' },
        [['/', 'Jurors'], ['/jurors/reporting', 'Reporting'], ['/jurors/excusal-requests', 'Excusals'], ['/jurors/rescheduling-requests', 'Rescheduling'], ['/jurors/contact', 'Contact']]
          .map(([href, label]) => link(href, { class: 'topnav-link' + (href === path ? ' active' : ''), 'aria-current': href === path ? 'page' : null }, label))))),
    el('section', { class: 'banner' }, el('div', { class: 'wrap' }, el('h1', {}, title),
      el('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, link('/', {}, 'Home'), el('span', { 'aria-hidden': 'true' }, ' › '), el('span', {}, title)))),
    el('div', { class: 'wrap page' }, el('aside', { class: 'sidenav' }, side), el('main', { class: 'content', id: 'main' }, messageBox(), body)),
    el('footer', { class: 'footer' }, el('div', { class: 'wrap' }, el('p', {}, courtName() + ' · Jury Management Office'),
      el('p', { class: 'footer-note' }, 'Venire is a benchmark environment. ' + (county ? county + ' County, its court' : 'The court') + ' and every juror record here are fictional.'))));
}
function jurorSide(path) {
  return [link('/', { class: 'side-back' }, icon('back'), ' Jurors'),
    el('ul', {}, PUBLIC_NAV.map(([href, label]) => el('li', {}, link(href, { class: href === path ? 'active' : null, 'aria-current': href === path ? 'page' : null }, label))))];
}
async function court() {
  const list = (await read('venire.summons.list')).summonses;
  const courthouse = list.length ? (await read('venire.summons.get', { id: list[0].id })).summons.courthouse : null;
  county = courthouse && courthouse.county;
  return courthouse;
}

async function landing() {
  const [summonses, profile, courthouse] = [(await read('venire.summons.list')).summonses, (await read('venire.profile.get')).profile, await court()];
  const error = el('p', { class: 'form-error', role: 'alert', id: 'login-error' });
  const participant = el('input', { id: 'participant', name: 'participant', inputmode: 'numeric', maxlength: '10', placeholder: 'Enter your ten-digit Participant ID', autocomplete: 'off', required: true });
  const zip = el('input', { id: 'zip', name: 'zip', inputmode: 'numeric', maxlength: '5', placeholder: 'Enter your five-digit zip code', autocomplete: 'off', required: true });
  const last = el('input', { id: 'last-name', name: 'last-name', placeholder: 'Enter your last name as shown on your summons', autocomplete: 'off', required: true });
  const form = el('form', { class: 'login-form', id: 'login', 'aria-label': 'Juror Portal log in', onsubmit: event => {
    event.preventDefault();
    const found = summonses.find(s => s.participant_id === participant.value.trim());
    const surname = profile.name.split(' ').at(-1).toLowerCase();
    if (!/^\d{10}$/.test(participant.value.trim())) { error.textContent = 'Enter all ten digits of your Participant ID, including the zeros.'; return; }
    if (!found || zip.value.trim() !== profile.mailing_address.postal_code || last.value.trim().toLowerCase() !== surname) {
      error.textContent = 'We could not find a summons with those details. Check them against your summons postcard.'; return;
    }
    session.signIn(found.id);
    go('/portal').catch(showFatal);
  } },
    el('label', { for: 'participant' }, 'Participant ID (as listed on Summons) ', el('span', { class: 'required' }, '*')), participant,
    el('label', { for: 'zip' }, 'Zip code (first five digits) ', el('span', { class: 'required' }, '*')), zip,
    el('label', { for: 'last-name' }, 'Last name ', el('span', { class: 'required' }, '*')), last,
    error, el('button', { type: 'submit', class: 'button-primary' }, 'Log in'));
  const body = [
    el('h2', {}, 'Log in to the Juror Portal'),
    el('button', { type: 'button', class: 'button-navy', onclick: () => participant.focus() }, 'LOG IN'),
    el('p', {}, 'Instructions for logging into the Juror Portal'),
    el('ol', {}, el('li', {}, 'Enter your 10-digit ', el('strong', {}, 'Participant ID'), ' (including all zeros), printed under the barcode on your summons.'),
      el('li', {}, 'Enter your ', el('strong', {}, '5-digit zip code'), ' as it appears on your summons.'),
      el('li', {}, 'Enter your ', el('strong', {}, 'last name'), ' as it appears on your summons postcard. If the jury management office updated your name, use the corrected name.')),
    form,
    el('p', {}, 'If you need an accommodation or an interpreter, tell the jury management office in your questionnaire or by contacting the office.'),
    el('h3', {}, 'Using the Juror Portal'),
    el('ul', {}, el('li', {}, link('/jurors/excusal-requests', {}, 'How to ask to be excused')), el('li', {}, link('/jurors/rescheduling-requests', {}, 'How to reschedule (defer) your service')),
      el('li', {}, link('/jurors/reporting', {}, 'How to check your reporting message'))),
    el('h3', {}, 'Where to find login information:'),
    el('p', {}, 'Postcard Summons'),
    el('p', { class: 'indent' }, el('strong', {}, 'Finding Password'), ': the password is the zip code on the front of the postcard.'),
    el('figure', { class: 'postcard' }, el('img', { src: '/postcard-front.svg', width: '800', height: '530', alt: 'Sample summons postcard, front: County Courts, Jury Service Notice, addressed to Jordan Q Sample, 12 Sample Road, Sampletown 01234-0000. The zip code 01234 is marked as the password.' })),
    el('p', { class: 'indent' }, el('strong', {}, 'Finding User ID'), ': the User ID is the Participant ID on the back of the postcard.'),
    el('figure', { class: 'postcard' }, el('img', { src: '/postcard-back.svg', width: '800', height: '560', alt: 'Sample summons postcard, back: you are summoned to serve as a petit juror, three steps, and the Participant ID 0005550142 printed under the barcode and marked as the User ID.' })),
    el('h3', {}, 'Check Juror Reporting Message'),
    el('p', {}, 'After completing the questionnaire, check the jury reporting message after 5:30 p.m. the night before your summons date at ', link('/jurors/reporting', {}, 'Check Jury Reporting'), '.'),
    el('h3', {}, 'Contact Information'),
    courthouse ? el('p', {}, 'For issues logging into the Juror Portal, email ', el('span', { class: 'mono' }, courthouse.jury_office.email), ' or call ', courthouse.jury_office.phone, '.') : null,
  ];
  return siteShell({ title: 'Complete Your Questionnaire', path: '/', side: jurorSide('/'), body });
}

async function reportingPublic() {
  const courthouse = await court();
  const message = courthouse ? await read('venire.reporting.message', { id: courthouse.id }) : null;
  const side = [link('/jurors/reporting', { class: 'side-back' }, icon('back'), ' Reporting Information'),
    el('ul', {}, courthouse ? el('li', {}, link('/jurors/reporting', { class: 'active', 'aria-current': 'page' }, courthouse.county)) : null)];
  const paragraphs = message ? message.message.split('\n\n') : [];
  const body = message ? el('article', { class: 'notice-box', 'aria-label': 'County reporting message' },
    el('h2', { class: 'notice-title' }, paragraphs[0].replace(/\..*$/, '')),
    paragraphs.map((text, index) => index === 0 ? el('p', { class: 'strong' }, text.slice(text.indexOf('.') + 1).trim()) : el('p', {}, text)),
    el('p', {}, 'Jury management office: ', courthouse.jury_office.hours, '. Phone ', courthouse.jury_office.phone, ', email ', el('span', { class: 'mono' }, courthouse.jury_office.email), '.'),
    el('p', {}, 'Courthouse: ', courthouse.name, ', ', courthouse.address, '. ', courthouse.assembly_room, '.'),
    el('p', { class: 'muted' }, 'Check this message after ', clock('2000-01-01T' + message.check_after_local), ' the night before your service date.'))
    : el('p', {}, 'No courthouse is set up for this account yet.');
  return siteShell({ title: (courthouse ? courthouse.county + ' County ' : '') + 'Reporting Information', path: '/jurors/reporting', side, body });
}

async function excusalPublic() {
  await court();
  const policies = await read('venire.policies.get');
  const body = [
    el('h2', {}, 'Excusal Requests & Required Documentation'),
    el('p', {}, 'Complete the juror qualification questionnaire before submitting a request to be excused.'),
    el('p', {}, 'Send the documents with your request in the Juror Portal. The court will tell you if it needs more information.'),
    policies.excuse_reasons.map(reason => el('section', { class: 'reason', id: 'reason-' + reason.reason },
      el('h3', {}, reason.label),
      el('p', {}, el('strong', {}, 'How: '), 'Submit ', reason.needs, '.'),
      reason.documents_required ? el('p', { class: 'muted' }, reason.documents_required === 1 ? 'One document is required.' : reason.documents_required + ' documents are required.') : el('p', { class: 'muted' }, 'No document is required; the court checks its own records.'))),
  ];
  return siteShell({ title: 'Excusal Requests', path: '/jurors/excusal-requests', side: jurorSide('/jurors/excusal-requests'), body });
}

async function reschedulingPublic() {
  await court();
  const policies = await read('venire.policies.get');
  const rules = policies.rules;
  const body = [
    el('h2', {}, 'Deferral Requests (Rescheduling Your Service)'),
    el('p', {}, 'Complete the juror qualification questionnaire before submitting a request to be deferred.'),
    el('p', {}, 'Deferral requests may be submitted for the following needs:'),
    policies.deferral_reasons.map(reason => el('section', { class: 'reason' }, el('h3', {}, reason.label), el('p', { class: 'muted' }, reason.needs + '.'))),
    el('p', {}, 'You can defer (reschedule) your jury service ', rules.deferrals_per_summons === 1 ? 'once' : rules.deferrals_per_summons + ' times', ' in the Juror Portal.'),
    el('h3', {}, 'Requesting a Deferral Using the Juror Portal'),
    el('ol', {}, ['Log in to the Juror Portal and complete your questionnaire.', 'On the Home page, select the "Juror Service Request" tile.', 'Select "Create Juror Service Request", then "Deferral".',
      'Under "Deferral Month" select the month, then select a date from the available deferral dates.', 'Select the deferral reason and add any notes.', 'Review the new date and select "Submit".']
      .map(text => el('li', {}, text))),
    el('p', { class: 'note' }, 'Note: if the court asks for documents and they do not arrive ', rules.request_cutoff_days_before, ' days before your summons date, your request is denied and you must report on your scheduled date.'),
  ];
  return siteShell({ title: 'Rescheduling Requests', path: '/jurors/rescheduling-requests', side: jurorSide('/jurors/rescheduling-requests'), body });
}

async function contactPublic() {
  const courthouse = await court();
  const body = courthouse ? [
    el('h2', {}, 'Jury Management Office Contact List'),
    table(['County', 'Address', 'Phone', 'Email', 'Hours'], [[courthouse.county, [courthouse.name, el('br'), courthouse.address], courthouse.jury_office.phone,
      el('span', { class: 'mono' }, courthouse.jury_office.email), courthouse.jury_office.hours]]),
    el('p', {}, 'Have your 10-digit Participant ID ready when you call.'),
  ] : el('p', {}, 'No courthouse is set up for this account yet.');
  return siteShell({ title: 'Contact Jury Manager', path: '/jurors/contact', side: jurorSide('/jurors/contact'), body });
}

const publicRoutes = { '/': landing, '/jurors/reporting': reportingPublic, '/jurors/excusal-requests': excusalPublic, '/jurors/rescheduling-requests': reschedulingPublic, '/jurors/contact': contactPublic };

async function notFound() {
  await court();
  return siteShell({ title: 'Page not found', path: '', side: jurorSide(''), body: [el('h2', {}, 'This page does not exist.'), el('p', {}, link('/', {}, 'Go to the juror home page'))] });
}

// ---- render ------------------------------------------------------------------------------
let rendering = 0;
export async function render() {
  const number = ++rendering;
  app.setAttribute('aria-busy', 'true');
  try { await draw(number); } catch (error) { if (number === rendering) app.setAttribute('aria-busy', 'false'); throw error; }
}
async function draw(number) {
  await connect();
  if (hasPending()) await reportLost();
  const path = location.pathname.replace(/\/+$/, '') || '/';
  let view;
  if (path.startsWith('/portal')) {
    if (!session.summonsId) { notify('info', 'Log in with the details on your summons to open the Juror Portal.'); history.replaceState({}, '', '/'); view = await landing(); }
    else {
      view = await portalRoutes(path);
      if (!view && !session.summonsId) view = await landing();
    }
  } else view = await (publicRoutes[path] || notFound)();
  if (number !== rendering) return;
  view = view || await notFound();
  if (number !== rendering) return;
  // The address can have changed while the page was made (a review without a quote).
  const same = shown !== null && shown.path === location.pathname && !fresh;
  const kept = same ? typed() : new Map(), focus = same ? document.activeElement?.id : null;
  fresh = false;
  app.replaceChildren(view);
  shown = { path: location.pathname, values: values() };
  retype(kept);
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  document.title = (document.querySelector('h1')?.textContent || 'Venire') + ' · Venire';
  app.setAttribute('aria-busy', 'false');
  drawn();
}

render().catch(showFatal);
export { read, write, slashDate, longDate };
