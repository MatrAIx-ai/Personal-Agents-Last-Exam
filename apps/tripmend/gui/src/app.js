// Tripmend's web pages. Their layout follows Allianz Travel Insurance's public pages;
// the brand, wording, plan terms and data are Tripmend's own. Every action calls one
// of the Agent tools through the Web Host's /api/call, so a page and an MCP client
// read and change the same state. The page keeps no business data in browser storage:
// each page reads the tools when it opens.

// ---------------------------------------------------------------- DOM

// Builds an element. Text is always inserted as text, never as HTML.
function h(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'value') node.value = value;
    else if (key === 'checked') node.checked = Boolean(value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child !== null && child !== undefined && child !== false) node.append(child instanceof Node ? child : String(child));
  }
  return node;
}
const link = (href, text, attrs = {}) => h('a', {href, ...attrs}, text);
const field = (label, control, hint) => h('label', {class:'field'}, h('span', {class:'field-label'}, label), control, hint ? h('small', {class:'field-hint'}, hint) : null);
const button = (text, onclick, attrs = {}) => h('button', {type:'button', class:'btn ' + (attrs.kind || 'btn-secondary'), onclick, ...attrs, kind:null}, text);

// ---------------------------------------------------------------- Host connection

class ToolError extends Error {
  constructor(code, message, result = null) { super(message); this.code = code; this.result = result; }
}
// Words for statuses that come from the Host or from Core rather than from the App.
const CORE_WORDS = {
  stale_version:'Tripmend changed after this page opened, so nothing was saved. Reload the page to see the latest, then try again.',
  permission_denied:'This action is not allowed for this account in this run of Tripmend.',
  idempotency_conflict:'This request was already sent with other values. Reload the page and try again.',
  invalid_arguments:'Some values are not in the form Tripmend expects. Check the form and try again.',
  not_available:'The file of this document cannot be read in this run of Tripmend.',
  internal_error:'Something went wrong. Nothing was saved.'
};
let csrf = '', observed = null;

async function http(url, method = 'GET', body) {
  let response;
  try {
    response = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {},
      body:body === undefined ? undefined : JSON.stringify(body)});
  } catch {
    throw new ToolError('host', 'Tripmend cannot reach its server. Check that it is still running, then reload the page.');
  }
  const out = await response.json().catch(() => ({}));
  if (response.status === 401) throw new ToolError('host', 'Open the access link that the Tripmend server printed when it started.');
  if (!response.ok) throw new ToolError('host', out.error || 'The Tripmend server refused this request.');
  return out;
}
async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    // The access token leaves the address bar and the history as soon as it is used.
    history.replaceState(null, '', location.pathname + '#/');
    ({csrf} = await http('/session', 'POST', {token}));
  } else ({csrf} = await http('/session'));
}
async function call(name, args = {}) {
  const result = await http('/api/call', 'POST', {name, arguments:args});
  if (result.version) observed = result.version;
  if (!['ok', 'committed', 'ready'].includes(result.status)) throw new ToolError(result.status, CORE_WORDS[result.status] || result.message || result.status, result);
  return result;
}
// A form keeps the version observed when its page opened, so a change made elsewhere
// meanwhile is reported instead of overwritten. Its request ID changes only when its
// values change, so an unchanged retry after a lost answer is not applied twice.
function writer() {
  const version = observed;
  let sent = null, id = null;
  return async (name, args) => {
    const fingerprint = JSON.stringify([name, args]);
    if (fingerprint !== sent) { sent = fingerprint; id = 'web-' + crypto.randomUUID(); }
    return call(name, {...args, expected_version:version, request_id:id});
  };
}

// An error shown where it happened. A stale form offers a reload.
function showError(slot, error) {
  const parts = [h('p', {}, explain(error))];
  if (error.code === 'stale_version') parts.push(button('Reload this page', () => render()));
  slot.replaceChildren(h('div', {class:'alert alert-error', role:'alert', 'data-code':error.code || 'error'}, ...parts));
  slot.scrollIntoView?.({block:'nearest'});
}
function clearError(slot) { slot.replaceChildren(); }
// The main area reads aria-busy while a page loads or a write is in flight, so a person,
// a test or a computer-use agent can tell when the page has settled.
let activity = 0;
function busy(delta) {
  activity += delta;
  const main = document.querySelector('main#main');
  if (main) activity > 0 ? main.setAttribute('aria-busy', 'true') : main.removeAttribute('aria-busy');
}
// Runs a write from a control: disables it while running and shows a refusal beside it.
async function act(control, slot, run) {
  clearError(slot);
  control.disabled = true;
  busy(1);
  try { await run(); }
  catch (error) { showError(slot, error); }
  finally { control.disabled = false; busy(-1); }
}

// ---------------------------------------------------------------- Time and money

let ZONE = 'America/New_York', NOW = new Date().toISOString();
const formats = new Map();
function parts(instant, zone = ZONE) {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit',
    day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'}));
  const p = Object.fromEntries(formats.get(zone).formatToParts(new Date(instant)).map(x => [x.type, x.value]));
  return {date:`${p.year}-${p.month}-${p.day}`, clock:`${p.hour}:${p.minute}:${p.second}`};
}
const offsetMs = (instant, zone) => { const whole = Math.floor(instant / 1000) * 1000, p = parts(whole, zone); return Date.parse(p.date + 'T' + p.clock + 'Z') - whole; };
// The instant of a wall-clock time in the account's zone, written with its offset.
function zoned(date, clock) {
  const wall = Date.parse(date + 'T' + clock + 'Z'), instant = wall - offsetMs(wall - offsetMs(wall, ZONE), ZONE);
  const offset = offsetMs(instant, ZONE) / 60000, abs = Math.abs(offset);
  return date + 'T' + clock + (offset < 0 ? '-' : '+') + String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}
const localDate = instant => parts(Date.parse(instant)).date;
const today = () => localDate(NOW);
const shift = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Dates as Allianz shows them: 03/05/2027 in tables and forms, March 5, 2027 in sentences.
const shortDate = date => date ? date.slice(5, 7) + '/' + date.slice(8, 10) + '/' + date.slice(0, 4) : '—';
const longDate = date => date ? MONTHS[Number(date.slice(5, 7)) - 1] + ' ' + Number(date.slice(8, 10)) + ', ' + date.slice(0, 4) : '—';
function clockText(instant) {
  const [hour, minute] = parts(Date.parse(instant)).clock.split(':').map(Number);
  return (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + (hour < 12 ? ' a.m.' : ' p.m.');
}
const when = instant => instant ? shortDate(localDate(instant)) + ' at ' + clockText(instant) : '—';
const money = cents => '$' + (cents / 100).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
const dollarsToCents = text => { const value = Number(String(text).replace(/[$,\s]/g, '')); return Number.isFinite(value) ? Math.round(value * 100) : NaN; };
const number = id => id ? id.toUpperCase() : '—';

// ---------------------------------------------------------------- Words for the App's codes

const REGIONS = {PT:'Portugal', 'CA-ON':'Ontario, Canada', IE:'Ireland', JP:'Japan', GR:'Greece', IS:'Iceland', GB:'United Kingdom', 'MX-ROO':'Quintana Roo, Mexico',
  ES:'Spain', 'US-FL':'Florida', CR:'Costa Rica', 'US-HI':'Hawaii', FR:'France', PR:'Puerto Rico', BS:'Bahamas', JM:'Jamaica', IT:'Italy',
  'CA-BC':'British Columbia, Canada', DE:'Germany', NL:'Netherlands', 'US-CA':'California', 'US-NY':'New York', CH:'Switzerland', AU:'Australia'};
const CLAIM_TYPES = {cancellation:'Trip cancellation', interruption:'Trip interruption', trip_delay:'Trip delay', baggage_delay:'Baggage delay'};
const REASONS = {sickness_injury:'Sickness or injury', carrier_weather_cancellation:'Carrier cancellation for weather', jury_duty_subpoena:'Jury duty or subpoena',
  layoff:'Layoff', home_uninhabitable:'Home made uninhabitable', named_storm:'Named storm at the destination', change_of_plans:'Change of plans',
  work_obligation:'Work obligation', fear_of_travel:'Fear of travel', carrier_delay:'Carrier delay', carrier_baggage_delay:'Delayed baggage'};
const CATEGORIES = {prepaid_cost:'Prepaid trip cost', refund_or_credit:'Refund or credit received', unused_prepaid_cost:'Unused prepaid cost',
  return_transport:'Transportation home', lodging:'Lodging', meals:'Meals', local_transport:'Local transportation', essentials:'Essential items'};
const KINDS = {carrier_notice:'Carrier delay or cancellation notice', receipt:'Receipt', invoice:'Invoice', refund_statement:'Refund or credit statement',
  cancellation_confirmation:'Booking cancellation confirmation', medical_statement:'Medical statement', court_summons:'Jury summons or subpoena',
  termination_letter:'Layoff letter', damage_report:'Home damage report', bank_statement:'Bank statement', other:'Other document'};
const EVENT_KINDS = {named_storm:'Named storm', labor_strike:'Labor strike', volcanic_ash:'Volcanic ash', civil_unrest:'Civil unrest'};
const STATUSES = {draft:'Draft', submitted:'Submitted', info_requested:'Information needed', under_review:'In review', decided:'Decided',
  appealed:'Appeal in review', appeal_decided:'Appeal decided', withdrawn:'Withdrawn', closed_incomplete:'Closed, incomplete'};
const OUTCOMES = {approved:'Approved', partially_approved:'Partially approved', denied:'Denied'};
const DECISION_REASONS = {paid_in_full:'Paid in full', not_in_decision:'Not included in the decision', daily_cap:'Daily benefit limit reached',
  benefit_limit:'Benefit limit reached', receipt_not_itemized:'Receipt not itemized'};
const PHASES = {before_departure:'Before departure', on_trip:'Trip in progress', ended:'Trip ended'};
const RELATIONSHIPS = {self:'Policyholder', spouse:'Spouse', partner:'Partner', child:'Child', parent:'Parent', sibling:'Sibling', relative:'Relative', friend:'Friend'};
// A code the App returns that has no wording here is written as words, never shown raw.
const words = (table, code) => table[code] || (/^[a-z0-9_]+$/.test(code || '') ? code.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : (code || '—'));
const region = code => REGIONS[code] || code;
const ZONES = {'America/New_York':'Eastern Time', 'America/Chicago':'Central Time', 'America/Denver':'Mountain Time', 'America/Phoenix':'Arizona Time',
  'America/Los_Angeles':'Pacific Time', 'America/Anchorage':'Alaska Time', 'Pacific/Honolulu':'Hawaii Time'};
const zoneName = zone => ZONES[zone] || zone.split('/').pop().replace(/_/g, ' ') + ' time';
const regions = list => list.map(region).join(', ');
function claimStatus(claim) {
  if (claim.claim_status === 'decided' && claim.decision) return OUTCOMES[claim.decision.outcome];
  if (claim.claim_status === 'appeal_decided' && claim.appeal) return claim.appeal.outcome === 'revised' ? 'Appeal decided: revised' : 'Appeal decided: confirmed';
  return words(STATUSES, claim.claim_status);
}
const badge = (text, tone = 'neutral') => h('span', {class:'badge badge-' + tone}, text);
const statusTone = s => ({draft:'neutral', submitted:'info', under_review:'info', info_requested:'warning', decided:'success', appealed:'info',
  appeal_decided:'success', withdrawn:'muted', closed_incomplete:'muted'})[s] || 'neutral';

// ---------------------------------------------------------------- Pictures

// Photographs under CC0 or in the public domain, served from the package's public
// folder. Their sources, authors and licences are listed in contribution/dataset.json.
// A region without a photograph shows a drawn placeholder with its name.
const PICTURES = {
  hero:{home:{src:'/images/hero-home.jpg', alt:'An airliner wing with a plain white winglet above a layer of clouds under a blue sky'},
    alerts:{src:'/images/hero-alerts.jpg', alt:'Hurricane Isabel photographed from the International Space Station in September 2003'},
    claims:{src:'/images/hero-claims.jpg', alt:'A stack of old leather and canvas suitcases with a few small travel stickers'}},
  plans:{basic:{src:'/images/plan-basic.jpg', alt:'An empty white-sand beach beside turquoise water on Shroud Cay in the Bahamas'},
    plus:{src:'/images/plan-plus.jpg', alt:'A calm mountain lake below forested slopes and rocky peaks'},
    premier:{src:'/images/plan-premier.jpg', alt:'The walled old town of Kor\u010dula, Croatia, seen across clear blue water'}},
  regions:{
    'BS':{src:'/images/region-bs.jpg', alt:'Clear turquoise water lapping a white-sand beach at Little Exuma in the Bahamas'},
    'CA-BC':{src:'/images/region-ca-bc.jpg', alt:'The downtown Vancouver skyline reflected in the harbour at dusk'},
    'CA-ON':{src:'/images/region-ca-on.jpg', alt:'The Toronto skyline and CN Tower seen across a calm lagoon from the Toronto Islands'},
    'CR':{src:'/images/region-cr.jpg', alt:'La Fortuna Waterfall falling through dense rainforest in Costa Rica'},
    'ES':{src:'/images/region-es.jpg', alt:'The Alc\u00e1zar of Toledo rising above the old city of Toledo, Spain'},
    'FR':{src:'/images/region-fr.jpg', alt:'Notre-Dame de Paris seen across the Seine from the \u00cele Saint-Louis side'},
    'GB':{src:'/images/region-gb.jpg', alt:'The City of London skyline, including the Gherkin, under a cloudy sky'},
    'GR':{src:'/images/region-gr.jpg', alt:'Blue-domed white churches above the sea in Oia, Santorini'},
    'IE':{src:'/images/region-ie.jpg', alt:'Green sea cliffs and a rocky shoreline near Dingle, Ireland'},
    'IS':{src:'/images/region-is.jpg', alt:'Kirkjufellsfoss waterfall with Kirkjufell mountain behind it in Iceland'},
    'IT':{src:'/images/region-it.jpg', alt:'The hillside town of Positano on the Amalfi Coast at sunset'},
    'JM':{src:'/images/region-jm.jpg', alt:'The long sandy beach and turquoise water at Negril, Jamaica'},
    'JP':{src:'/images/region-jp.jpg', alt:'A traditional wooden pavilion beside a raked gravel garden in Tokyo'},
    'MX-ROO':{src:'/images/region-mx-roo.jpg', alt:'Turquoise Caribbean waves washing onto a white-sand beach in Canc\u00fan'},
    'PR':{src:'/images/region-pr.jpg', alt:'A Spanish sentry box on the old fort wall of San Juan, Puerto Rico, at night'},
    'PT':{src:'/images/region-pt.jpg', alt:'A Lisbon street of tall old buildings with tram tracks under a sunset sky'},
    'US-FL':{src:'/images/region-us-fl.jpg', alt:'An aerial view of the Atlantic beach and coastline near St. Augustine, Florida'},
    'US-HI':{src:'/images/region-us-hi.jpg', alt:'An aerial view of the green, ridged cliffs of the N\u0101 Pali Coast on Kaua\u02bbi, Hawaii'}}
};
function picture(entry, label, attrs = {}) {
  if (!entry) return h('div', {class:'picture placeholder ' + (attrs.class || ''), role:'img', 'aria-label':label}, h('span', {}, label));
  return h('img', {src:entry.src, alt:entry.alt, loading:attrs.eager ? 'eager' : 'lazy', class:'picture ' + (attrs.class || ''), decoding:'async'});
}
const regionPicture = (code, attrs) => picture(PICTURES.regions[code] || null, region(code), attrs);

// ---------------------------------------------------------------- Router and shell

const ROUTES = [];
const route = (pattern, page, nav) => ROUTES.push({pattern, page, nav});
function current() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return {path:path || '/', query:new URLSearchParams(query)};
}
// Moves to another page. pushState fires no hashchange, so the page renders here once;
// links, back and forward still arrive as hashchange events.
const go = href => { if (location.hash !== href) history.pushState(null, '', href); render(); };

let shell = null, rendering = 0;
function buildShell(account) {
  const nav = (href, text, key) => h('a', {href, 'data-nav':key}, text);
  const header = h('header', {class:'site-header'},
    h('a', {href:'#/', class:'brand', 'aria-label':'Tripmend home'}, h('span', {class:'brand-mark', 'aria-hidden':'true'}, 'T'),
      h('span', {class:'brand-name'}, 'Tripmend'), h('span', {class:'brand-tag'}, 'Travel Insurance')),
    h('nav', {'aria-label':'Account', class:'utility-nav'},
      nav('#/alerts', 'Coverage alerts', 'alerts'),
      nav('#/account', 'My account', 'account')),
    h('nav', {'aria-label':'Main', class:'main-nav'},
      nav('#/', 'Get a quote', 'quote'),
      nav('#/plans', 'Our plans', 'plans'),
      nav('#/claims', 'Claims center', 'claims'),
      nav('#/account?view=policies', 'Manage a policy', 'policies')));
  const main = h('main', {id:'main', tabindex:'-1'});
  const footer = h('footer', {class:'site-footer'}, h('div', {class:'container footer-inner'},
    h('div', {class:'footer-brand'}, h('strong', {}, 'Tripmend'), h('p', {}, 'Tripmend is a synthetic insurer for testing personal agents. No policy, claim or payment on these pages is real.')),
    h('nav', {'aria-label':'Footer', class:'footer-nav'},
      link('#/plans', 'Our plans'), link('#/claims', 'Claims center'), link('#/claims/checklist', 'Document checklist'),
      link('#/alerts', 'Coverage alerts'), link('#/account', 'My account'))));
  document.querySelector('#app').replaceChildren(header, main, footer);
  document.querySelector('#app').removeAttribute('aria-busy');
  shell = {main, account};
}

async function render() {
  const ticket = ++rendering, {path, query} = current();
  const match = ROUTES.map(r => ({r, m:path.match(r.pattern)})).find(x => x.m);
  const main = shell.main;
  busy(1);
  for (const a of document.querySelectorAll('[data-nav]')) a.removeAttribute('aria-current');
  try {
    // Every page reads the account first: its time zone and the current virtual time.
    const {account, now} = await call('tripmend.account.get');
    ZONE = account.time_zone; NOW = now; shell.account = account;
    const view = match ? await match.r.page({params:match.m.slice(1).map(decodeURIComponent), query, account}) : notFound();
    if (ticket !== rendering) return;
    const nav = match?.r.nav === 'policies' && query.get('view') !== 'policies' ? 'account' : match?.r.nav;
    if (nav) document.querySelector(`[data-nav="${nav}"]`)?.setAttribute('aria-current', 'page');
    main.replaceChildren(view);
    document.title = (view.dataset.title ? view.dataset.title + ' | ' : '') + 'Tripmend Travel Insurance';
    const anchor = query.get('view');
    if (anchor && document.getElementById(anchor)) document.getElementById(anchor).scrollIntoView();
    else window.scrollTo(0, 0);
  } catch (error) {
    if (ticket !== rendering) return;
    main.replaceChildren(h('section', {class:'container page'}, h('h1', {}, 'This page could not be opened'),
      h('div', {class:'alert alert-error', role:'alert', 'data-code':error.code || 'error'}, h('p', {}, error.message)), link('#/', 'Return to the home page')));
  } finally {
    // The count of finished renders tells a test that a click has been answered.
    if (ticket === rendering) document.body.dataset.renders = String(Number(document.body.dataset.renders || 0) + 1);
    busy(-1);
  }
}
function notFound() {
  return h('section', {class:'container page', 'data-title':'Page not found'}, h('h1', {}, 'Page not found'),
    h('p', {}, 'This address does not match a Tripmend page.'), link('#/', 'Return to the home page'));
}
const page = (title, ...children) => h('div', {class:'page-wrap', 'data-title':title}, ...children);
const crumbs = (...items) => h('nav', {class:'breadcrumbs', 'aria-label':'Breadcrumb'}, h('ol', {},
  items.map(([href, text], i) => h('li', {}, i < items.length - 1 ? link(href, text) : h('span', {'aria-current':'page'}, text)))));
const stepper = (steps, active) => h('ol', {class:'stepper', 'aria-label':'Steps'}, steps.map((label, i) =>
  h('li', {class:i + 1 < active ? 'done' : i + 1 === active ? 'active' : '', 'aria-current':i + 1 === active ? 'step' : null},
    h('span', {class:'step-number'}, String(i + 1)), h('span', {class:'step-label'}, label))));
const facts = rows => h('dl', {class:'facts'}, rows.filter(Boolean).map(([term, value]) => h('div', {class:'fact'}, h('dt', {}, term), h('dd', {}, value))));
function table(caption, head, rows, empty) {
  if (!rows.length) return h('p', {class:'empty'}, empty);
  return h('div', {class:'table-wrap'}, h('table', {class:'data-table'}, caption ? h('caption', {class:'visually-hidden'}, caption) : null,
    h('thead', {}, h('tr', {}, head.map(x => h('th', {scope:'col'}, x)))),
    h('tbody', {}, rows.map(r => h('tr', {}, r.map((cell, i) => i === 0 ? h('th', {scope:'row'}, cell) : h('td', {}, cell)))))));
}
const section = (title, ...children) => h('section', {class:'block'}, h('h2', {}, title), ...children);

// ---------------------------------------------------------------- Error wording

// The App's refusals in the page's words. Dates and record numbers are written as the
// pages show them, and amounts in dollars. The code stays on the element for tests.
function explain(error) {
  const m = error.message || '';
  const special = {
    premium_mismatch:() => { const cents = Number((m.match(/(\d+) cents/) || [])[1]); return 'The premium for these trip details is ' + (Number.isFinite(cents) ? money(cents) : 'different') +
      ', not the total shown. Nothing was bought. Update the price, then buy again.'; },
    documents_missing:() => 'Documents are missing: ' + ((m.split(':')[1] || '').replace(/\.$/, '').split(',').map(x => words(KINDS, x.trim())).filter(Boolean).join(', ') ||
      'see the checklist') + '. Add them, then try again. Nothing was changed.',
    free_look_ended:() => 'The free-look period of this policy ended on ' + longDate((m.match(/\d{4}-\d{2}-\d{2}/) || [])[0]) + ', so it can no longer be cancelled for a refund. Nothing was changed.',
    appeal_window_closed:() => 'The appeal period for this decision ended on ' + longDate((m.match(/\d{4}-\d{2}-\d{2}/) || [])[0]) + '. Nothing was changed.',
    notice_deadline_passed:() => 'This claim had to be submitted by ' + longDate((m.match(/\d{4}-\d{2}-\d{2}/) || [])[0]) + '. Nothing was changed.'
  }[error.code];
  if (special) return special();
  return m.replace(/\b(\d{4}-\d{2}-\d{2})(T[\d:.+-]+)?\b/g, (all, date) => longDate(date))
    .replace(/\b(pol|cl|doc|pd|ln|lay)-(\d+)\b/g, (all, kind, n) => (kind + '-' + n).toUpperCase());
}

// ---------------------------------------------------------------- Quote and purchase

const PLAN_ORDER = ['basic', 'plus', 'premier'];
const percent = basisPoints => (basisPoints / 100).toFixed(1) + '%';
function planCopy(rules, id) {
  const p = rules.plans[id];
  return {
    basic:'Cancellation and interruption cover up to the trip cost you insure, with trip delay and baggage delay benefits for shorter disruptions.',
    plus:`Interruption cover up to ${p.interruption_percent}% of your trip cost, stronger delay benefits, and the option to cancel for any reason.`,
    premier:`Our highest limits: interruption cover up to ${p.interruption_percent}%, trip delay benefits after ${p.trip_delay.threshold_minutes / 60} hours, and the longest window for the waiver.`
  }[id];
}
const TAGLINES = {basic:'Essential protection', plus:'Most popular', premier:'Our highest limits'};
function benefits(rules, id) {
  const p = rules.plans[id], hours = m => (m / 60) + (m === 60 ? ' hour' : ' hours');
  return [
    ['Trip cancellation', `Up to ${p.cancellation_percent}% of the insured trip cost`],
    ['Trip interruption', `Up to ${p.interruption_percent}% of the insured trip cost`],
    ['Trip delay', `${money(p.trip_delay.daily_cents)} a day after ${hours(p.trip_delay.threshold_minutes)}, up to ${money(p.trip_delay.max_cents)}`],
    ['Baggage delay', `Essentials after ${hours(p.baggage_delay.threshold_minutes)}, up to ${money(p.baggage_delay.max_cents)}`],
    ['Pre-existing condition waiver', p.waiver_days === null ? 'Not included' : `Included when you buy within ${p.waiver_days} days of your first trip deposit`],
    ['Cancel for any reason', p.addon_available ? `Optional, ${rules.addon.payout_percent}% back, for ${rules.addon.premium_percent}% more premium` : 'Not available']
  ];
}

function tripFromQuery(q) {
  return {regions:(q.get('regions') || '').split(',').filter(Boolean), departure_date:q.get('depart') || '', return_date:q.get('return') || '',
    travelers:(q.get('t') || '').split(',').filter(Boolean).map(x => { const [traveler_id, cents] = x.split(':'); return {traveler_id, insured_cents:Number(cents)}; }),
    first_deposit_date:q.get('deposit') || ''};
}
const tripQuery = (trip, extra = {}) => new URLSearchParams({regions:trip.regions.join(','), depart:trip.departure_date, return:trip.return_date,
  deposit:trip.first_deposit_date, t:trip.travelers.map(t => t.traveler_id + ':' + t.insured_cents).join(','), ...extra}).toString();
const travelerName = (account, id) => account.travelers.find(t => t.id === id)?.name || id;

route(/^\/$/, async ({query, account}) => {
  const [{rules}, {known_events}] = await Promise.all([call('tripmend.rules.get'), call('tripmend.known_events.list')]);
  const trip = tripFromQuery(query), error = h('div', {class:'error-slot'});
  const destinations = h('div', {class:'destinations'});
  function addDestination(code = '') {
    const row = h('div', {class:'destination-row'});
    const select = h('select', {name:'region', 'aria-label':'Destination'}, h('option', {value:''}, 'Choose a destination'),
      Object.keys(REGIONS).map(c => h('option', {value:c, selected:c === code}, region(c))));
    row.append(select);
    if (destinations.children.length) row.append(button('Remove', () => row.remove(), {kind:'btn-link', 'aria-label':'Remove this destination'}));
    destinations.append(row);
  }
  (trip.regions.length ? trip.regions : ['']).forEach(addDestination);
  const depart = h('input', {type:'date', name:'departure', required:true, min:shift(today(), 1), value:trip.departure_date || shift(today(), 30)});
  const ret = h('input', {type:'date', name:'return', required:true, min:shift(today(), 1), value:trip.return_date || shift(today(), 37)});
  const deposit = h('input', {type:'date', name:'deposit', required:true, max:today(), value:trip.first_deposit_date || today()});
  const rows = account.travelers.map(t => {
    const chosen = trip.travelers.find(x => x.traveler_id === t.id);
    const check = h('input', {type:'checkbox', name:'traveler', value:t.id, checked:chosen || (!trip.travelers.length && t.relationship === 'self')});
    const cost = h('input', {type:'text', inputmode:'decimal', name:'cost-' + t.id, 'aria-label':'Trip cost for ' + t.name, placeholder:'0.00',
      value:chosen ? (chosen.insured_cents / 100).toFixed(2) : ''});
    return {t, check, cost, row:h('div', {class:'traveler-row'}, h('label', {class:'check'}, check, h('span', {}, t.name, h('small', {}, words(RELATIONSHIPS, t.relationship)))),
      h('label', {class:'cost'}, h('span', {}, 'Trip cost'), h('span', {class:'money-input'}, '$', cost)))};
  });
  const submit = h('button', {type:'submit', class:'btn btn-primary btn-wide'}, 'Get a quote');
  const form = h('form', {class:'quote-form', 'aria-label':'Get a quote', novalidate:true, onsubmit:event => {
    event.preventDefault();
    clearError(error);
    const regionsChosen = [...destinations.querySelectorAll('select')].map(s => s.value).filter(Boolean);
    const travelers = rows.filter(r => r.check.checked).map(r => ({traveler_id:r.t.id, insured_cents:dollarsToCents(r.cost.value)}));
    const problem = !regionsChosen.length ? 'Choose a destination.' : !depart.value || !ret.value ? 'Enter your departure and return dates.'
      : !travelers.length ? 'Choose at least one traveler.' : travelers.some(t => !(t.insured_cents > 0)) ? 'Enter the trip cost for each traveler you insure.'
        : !deposit.value ? 'Enter the date of your first trip deposit.' : null;
    if (problem) return showError(error, new ToolError('form', problem));
    go('#/quote?' + tripQuery({regions:[...new Set(regionsChosen)], departure_date:depart.value, return_date:ret.value, first_deposit_date:deposit.value, travelers}));
  }},
    h('h1', {}, 'Travel protection for the trips you plan'),
    h('fieldset', {}, h('legend', {}, 'Where are you going?'), destinations,
      button('Add another destination', () => addDestination(), {kind:'btn-link'})),
    h('div', {class:'field-row'}, field('Departure date', depart), field('Return date', ret)),
    h('fieldset', {class:'travelers'}, h('legend', {}, 'Who is traveling?'), rows.map(r => r.row)),
    field('First trip deposit date', deposit, 'The day you made your first payment toward this trip.'),
    h('p', {class:'residence'}, 'Resident of ', h('strong', {}, account.state_of_residence), '. Prices are for residents of this state.'),
    error, submit);
  const latest = [...known_events].sort((a, b) => Date.parse(b.known_at) - Date.parse(a.known_at))[0];
  return page('Travel insurance',
    h('section', {class:'hero hero-home'},
      picture(PICTURES.hero.home, 'An airplane wing above the clouds', {class:'hero-picture', eager:true}),
      h('div', {class:'container hero-inner'}, h('div', {class:'hero-card'}, form))),
    h('section', {class:'why-band'}, h('div', {class:'container why-inner'},
      h('div', {class:'why-panel'}, h('h2', {}, 'Why protect your trip?'), h('p', {class:'why-sub'}, 'Because plans change.'),
        h('div', {class:'why-list'}, [['You have to cancel before you leave', 'Your prepaid, non-refundable trip costs can be paid back when you cancel for a covered reason, such as sickness or a layoff.'],
          ['Your flight leaves hours late', 'Lodging, meals and local transportation during a covered delay can be paid back, up to the daily amount of your plan.'],
          ['Your bag arrives a day after you do', 'Essential items you buy while you wait for a delayed bag can be paid back, up to your plan\'s limit.'],
          ['You need to come home early', 'Unused trip costs and the extra fare home can be paid back when a covered reason cuts your trip short.'],
          ['You change your mind', 'With Cancel for Any Reason on Plus or Premier, you get 75% back when you cancel at least 48 hours before departure.']]
          .map(([title, text]) => h('article', {class:'why-item'}, h('h3', {}, title), h('p', {}, text))))))),
    h('section', {class:'container band'},
      h('h2', {class:'band-title'}, 'Why travelers choose Tripmend'),
      h('p', {class:'band-intro'}, 'A synthetic insurer with published rules, clear windows and online claims.'),
      h('div', {class:'three-up'},
        [['Clear rules', 'Every benefit, window and deadline is stated before you buy, and the same rules decide your claim.'],
          ['Claims online', 'Start a claim, add documents and follow every decision from your account.'],
          ['Waiver for pre-existing conditions', 'Buy soon after your first trip deposit and a pre-existing condition is covered.']]
          .map(([title, text]) => h('article', {class:'up'}, h('h3', {}, title), h('p', {}, text)))),
      h('p', {class:'center'}, link('#/plans', 'See our plans', {class:'btn btn-primary'}))),
    h('section', {class:'container band'},
      h('h2', {class:'band-title'}, 'Find the plan that fits your trip'),
      h('div', {class:'card-grid'}, PLAN_ORDER.map(id => h('article', {class:'plan-card'},
        picture(PICTURES.plans[id], rules.plans[id].name + ' plan', {class:'card-picture'}),
        h('div', {class:'card-body'}, h('p', {class:'eyebrow'}, TAGLINES[id]), h('h3', {}, rules.plans[id].name),
          h('p', {}, planCopy(rules, id)), link('#/plans/' + id, 'View the ' + rules.plans[id].name + ' plan', {class:'btn btn-secondary'})))))),
    latest ? h('section', {class:'container band alert-strip'},
      h('div', {}, h('p', {class:'eyebrow'}, 'Coverage alert'), h('h2', {}, latest.name),
        h('p', {}, `${words(EVENT_KINDS, latest.kind)} affecting ${regions(latest.regions)}, known since ${longDate(localDate(latest.known_at))}.`)),
      link('#/alerts/' + encodeURIComponent(latest.id), 'Read the alert', {class:'btn btn-secondary'})) : null,
    h('section', {class:'container band claims-strip'},
      h('div', {}, h('h2', {}, 'Need to file a claim?'), h('p', {}, 'Start your claim online, add your documents and follow it from your account.')),
      link('#/claims/new', 'Start a new claim', {class:'btn btn-primary'})));
}, 'quote');

const PURCHASE_STEPS = ['Choose a plan', 'Traveler information', 'Confirmation'];
function tripSummary(account, trip, editHref) {
  return h('div', {class:'trip-summary'},
    facts([['Destination', regions(trip.regions) || '—'], ['Travel dates', shortDate(trip.departure_date) + ' to ' + shortDate(trip.return_date)],
      ['Travelers', trip.travelers.map(t => travelerName(account, t.traveler_id)).join(', ') || '—'],
      ['Insured trip cost', money(trip.travelers.reduce((n, t) => n + (t.insured_cents || 0), 0))]]),
    link(editHref, 'Change trip details', {class:'btn btn-link'}));
}

route(/^\/quote$/, async ({query, account}) => {
  const trip = tripFromQuery(query), {rules} = await call('tripmend.rules.get');
  const head = [crumbs(['#/', 'Home'], ['#/quote?' + query, 'Quote']), stepper(PURCHASE_STEPS, 1),
    h('h1', {}, 'Choose your plan'), tripSummary(account, trip, '#/?' + tripQuery(trip))];
  let quotes;
  try { quotes = await Promise.all(PLAN_ORDER.map(plan => call('tripmend.quote.price', {plan, ...trip, addon:true}))); }
  catch (failure) {
    const slot = h('div', {class:'error-slot'});
    showError(slot, failure);
    return page('Quote', h('section', {class:'container page'}, ...head, slot, link('#/?' + tripQuery(trip), 'Change trip details', {class:'btn btn-primary'})));
  }
  const columns = quotes.map(q => {
    const id = q.plan, plan = rules.plans[id], addonOn = h('input', {type:'checkbox', disabled:!q.addon.available, name:'addon-' + id});
    const total = h('p', {class:'price'}, money(q.base_premium_cents)), each = h('ul', {class:'per-traveler'});
    const draw = () => {
      const on = addonOn.checked && q.addon.available;
      total.textContent = money(on ? q.total_cents : q.base_premium_cents);
      each.replaceChildren(...q.travelers.map(t => h('li', {}, travelerName(account, t.traveler_id) + ': ' + money(t.premium_cents + (on ? t.addon_premium_cents : 0)))));
    };
    addonOn.addEventListener('change', draw);
    draw();
    return h('article', {class:'plan-column' + (id === 'plus' ? ' featured' : ''), 'data-plan':id},
      id === 'plus' ? h('p', {class:'ribbon'}, 'Most popular') : null,
      h('h2', {}, plan.name), h('p', {class:'muted'}, TAGLINES[id]),
      total, h('p', {class:'muted'}, 'Total for ' + q.travelers.length + (q.travelers.length === 1 ? ' traveler' : ' travelers')), each,
      h('p', {class:'waiver'}, q.waiver.available ? 'Pre-existing condition waiver included if you buy by ' + longDate(q.waiver.last_date) + '.'
        : plan.waiver_days === null ? 'No pre-existing condition waiver on this plan.' : 'The pre-existing condition waiver is no longer available for this trip.'),
      h('label', {class:'switch' + (q.addon.available ? '' : ' disabled')}, addonOn, h('span', {}, q.addon.available
        ? `Add Cancel for Any Reason, +${money(q.addon_premium_cents)} (until ${longDate(q.addon.last_date)})`
        : plan.addon_available ? 'Cancel for Any Reason is no longer available for this trip' : 'Cancel for Any Reason is not offered on this plan')),
      button('Buy now', () => {
        const on = addonOn.checked && q.addon.available;
        go('#/buy?' + tripQuery(trip, {plan:id, addon:on ? '1' : '0', total:String(on ? q.total_cents : q.base_premium_cents)}));
      }, {kind:'btn-primary btn-wide', 'aria-label':'Buy ' + plan.name}),
      h('details', {class:'benefits'}, h('summary', {}, 'Benefits and covered reasons'),
        h('ul', {}, benefits(rules, id).map(([name, text]) => h('li', {}, h('strong', {}, name + ': '), text))),
        h('p', {}, 'Covered reasons: ' + rules.covered_reasons.map(r => words(REASONS, r).toLowerCase()).join(', ') + '.')));
  });
  return page('Quote', h('section', {class:'container page'}, ...head,
    h('p', {class:'muted'}, 'Prices are for the whole trip and include every traveler you insure. The last day to buy is ' + longDate(quotes[0].last_purchase_date) + '.'),
    h('div', {class:'plan-columns'}, columns)));
}, 'quote');

route(/^\/buy$/, async ({query, account}) => {
  const trip = tripFromQuery(query), planId = query.get('plan'), addon = query.get('addon') === '1';
  const {rules} = await call('tripmend.rules.get'), plan = rules.plans[planId];
  if (!plan) return notFound();
  const write = writer(), error = h('div', {class:'error-slot'});
  let total = Number(query.get('total'));
  if (!query.get('total') || !Number.isInteger(total)) {
    try { total = (await call('tripmend.quote.price', {plan:planId, ...trip, addon})).total_cents; }
    catch (failure) { showError(error, failure); total = null; }
  }
  const inputs = trip.travelers.map(t => ({id:t.traveler_id, input:h('input', {type:'text', inputmode:'decimal', 'aria-label':'Trip cost for ' + travelerName(account, t.traveler_id),
    value:(t.insured_cents / 100).toFixed(2)})}));
  const entered = () => ({...trip, travelers:inputs.map(x => ({traveler_id:x.id, insured_cents:dollarsToCents(x.input.value)}))});
  const buy = button('Buy now', () => act(buy, error, async () => {
    const result = await write('tripmend.policy.purchase', {plan:planId, ...entered(), addon, confirm_premium_cents:total ?? -1});
    go('#/buy/complete/' + encodeURIComponent(result.id));
  }), {kind:'btn-primary btn-wide'});
  const update = button('Update price', () => act(update, error, async () => {
    const changed = entered(), q = await call('tripmend.quote.price', {plan:planId, ...changed, addon});
    go('#/buy?' + tripQuery(changed, {plan:planId, addon:addon ? '1' : '0', total:String(q.total_cents)}));
  }), {kind:'btn-secondary'});
  const card = account.payment_card;
  return page('Traveler information', h('section', {class:'container page'},
    crumbs(['#/', 'Home'], ['#/quote?' + tripQuery(trip), 'Quote'], ['#/buy?' + query, 'Traveler information']),
    stepper(PURCHASE_STEPS, 2), h('h1', {}, 'Traveler information'),
    h('div', {class:'two-col'},
      h('div', {class:'main-col'},
        section('Insured travelers', h('p', {class:'muted'}, 'Check the trip cost you are insuring for each traveler. If you change a cost, update the price before you buy.'),
          h('div', {class:'traveler-list'}, inputs.map(x => {
            const t = account.travelers.find(y => y.id === x.id);
            return h('div', {class:'traveler-card'}, h('div', {}, h('strong', {}, t ? t.name : x.id), h('small', {}, t ? words(RELATIONSHIPS, t.relationship) : '')),
              h('label', {class:'cost'}, h('span', {}, 'Trip cost'), h('span', {class:'money-input'}, '$', x.input)));
          })), update),
        section('Your trip', facts([['Destination', regions(trip.regions)], ['Departure', longDate(trip.departure_date)], ['Return', longDate(trip.return_date)],
          ['First trip deposit', longDate(trip.first_deposit_date)], ['State of residence', account.state_of_residence]]))),
      h('aside', {class:'summary-card', 'aria-label':'Plan summary'},
        h('h2', {}, 'Plan summary'), h('p', {class:'summary-plan'}, plan.name),
        facts([['Trip', shortDate(trip.departure_date) + ' to ' + shortDate(trip.return_date)], ['Cancel for Any Reason', addon ? 'Included' : 'Not included'],
          ['Charged to', card.label + ' ' + card.masked_number]]),
        h('p', {class:'summary-total'}, h('span', {}, 'Total price'), h('strong', {'data-total':total ?? ''}, total === null ? '—' : money(total))),
        h('p', {class:'muted small'}, 'There is no separate payment step: the premium is charged to the card on file when you buy.'),
        error, buy))));
}, 'quote');

route(/^\/buy\/complete\/([^/]+)$/, async ({params:[id], account}) => {
  const {policy} = await call('tripmend.policy.get', {id});
  const premium = policy.charges.filter(c => c.kind === 'premium').reduce((n, c) => n + c.amount_cents, 0);
  return page('Purchase complete', h('section', {class:'container page'},
    stepper(PURCHASE_STEPS, 3),
    h('div', {class:'confirmation'},
      h('div', {}, h('p', {class:'eyebrow'}, 'Purchase complete'), h('h1', {}, 'Thank you. Your policy is active.'),
        h('p', {class:'lead'}, 'Your policy number is ', h('strong', {}, number(policy.id)), '. We have charged ', money(premium), ' to ', account.payment_card.label, ' ',
          account.payment_card.masked_number, '.'),
        facts([['Plan', policy.plan_name + (policy.addon ? ' with Cancel for Any Reason' : '')], ['Destination', regions(policy.regions)],
          ['Travel dates', shortDate(policy.departure_date) + ' to ' + shortDate(policy.return_date)],
          ['Travelers', policy.traveler_ids.map(t => travelerName(account, t)).join(', ')], ['Total', money(premium)],
          ['Free-look period', 'Until ' + longDate(policy.free_look_last_date)]]),
        section('Policy documents', policy.documents.length ? h('ul', {}, policy.documents.map(d => h('li', {}, d.filename)))
          : h('p', {class:'muted'}, 'Your documents will appear on your policy page when Tripmend issues them.')),
        h('div', {class:'actions'}, link('#/policies/' + encodeURIComponent(policy.id), 'View your policy', {class:'btn btn-primary'}),
          link('#/account', 'Go to My account', {class:'btn btn-secondary'}))),
      regionPicture(policy.regions[0], {class:'confirmation-picture'}))));
}, 'quote');

// ---------------------------------------------------------------- Plans

route(/^\/plans$/, async () => {
  const {rules} = await call('tripmend.rules.get');
  return page('Our plans',
    h('section', {class:'page-hero'}, h('div', {class:'container'}, crumbs(['#/', 'Home'], ['#/plans', 'Our plans']),
      h('h1', {}, 'Our plans'), h('p', {class:'lead'}, 'Three single-trip plans that protect your prepaid trip costs. Compare them, then get a quote for your trip.'))),
    h('section', {class:'container band'}, h('div', {class:'card-grid'}, PLAN_ORDER.map(id => h('article', {class:'plan-card'},
      picture(PICTURES.plans[id], rules.plans[id].name + ' plan', {class:'card-picture'}),
      h('div', {class:'card-body'}, h('p', {class:'eyebrow'}, TAGLINES[id]), h('h2', {}, rules.plans[id].name), h('p', {}, planCopy(rules, id)),
        h('p', {class:'muted'}, 'Premium ' + percent(rules.plans[id].rate_basis_points) + ' of your trip cost, at least ' + money(rules.plans[id].min_premium_cents) + '.'),
        link('#/plans/' + id, 'View plan details', {class:'btn btn-secondary'})))))),
    h('section', {class:'container band claims-strip'}, h('div', {}, h('h2', {}, 'Ready to protect your trip?'), h('p', {}, 'Get a price for every plan in one step.')),
      link('#/', 'Get a quote', {class:'btn btn-primary'})));
}, 'plans');

route(/^\/plans\/([^/]+)$/, async ({params:[id]}) => {
  const {rules, statements} = await call('tripmend.rules.get'), plan = rules.plans[id];
  if (!plan) return notFound();
  const said = key => statements.find(s => s.rule === key)?.text;
  return page(plan.name + ' plan',
    h('section', {class:'plan-hero'}, picture(PICTURES.plans[id], plan.name + ' plan', {class:'hero-picture', eager:true}),
      h('div', {class:'container plan-hero-inner'},
        h('div', {class:'plan-hero-copy'}, crumbs(['#/', 'Home'], ['#/plans', 'Our plans'], ['#/plans/' + id, plan.name]),
          h('p', {class:'eyebrow'}, TAGLINES[id]), h('h1', {}, 'Tripmend ' + plan.name), h('p', {class:'lead'}, planCopy(rules, id)),
          h('p', {class:'lead'}, `Benefits apply to each insured traveler. Trips last up to ${rules.max_trip_days} days.`)),
        h('aside', {class:'hero-card plan-glance'}, h('h2', {}, 'At a glance'), facts(benefits(rules, id).slice(0, 4)), link('#/', 'Get a quote', {class:'btn btn-primary btn-wide'})))),
    h('div', {class:'container plan-body'},
      h('div', {class:'main-col'},
        section('Benefits', table('Benefits of the ' + plan.name + ' plan', ['Benefit', 'Limit'], benefits(rules, id), '')),
        section('Price', h('p', {}, `The premium for each traveler is ${percent(plan.rate_basis_points)} of that traveler's insured trip cost, rounded up to the cent, and at least ${money(plan.min_premium_cents)}.`)),
        section('Pre-existing condition waiver', h('p', {}, plan.waiver_days === null
          ? `This plan has no waiver. Sickness treated in the ${rules.pre_existing_lookback_days} days before purchase is not covered.`
          : `The waiver is included automatically when you buy within ${plan.waiver_days} days after your first trip deposit. A trip cost added later is covered by the waiver only if it is insured within ${plan.waiver_days} days after its own deposit.`)),
        section('Cancel for Any Reason', h('p', {}, plan.addon_available
          ? `For ${rules.addon.premium_percent}% more premium, cancel for a reason that is not otherwise covered, such as a change of plans, and get ${rules.addon.payout_percent}% of the covered amount back. You must cancel at least ${rules.addon.min_notice_hours} hours before departure, and buy within ${plan.waiver_days} days after your first trip deposit.`
          : 'This option is not offered on this plan.')),
        section('Covered reasons', h('ul', {class:'tick-list'}, rules.covered_reasons.map(r => h('li', {}, words(REASONS, r))))),
        section('Exclusions', h('ul', {}, [said('known_events'), said('sickness'), `${rules.addon.reasons.map(r => words(REASONS, r)).join(', ')}: covered only by Cancel for Any Reason.`,
          'Medical expenses, emergency evacuation, baggage loss and rental cars are not covered by these plans.'].filter(Boolean).map(t => h('li', {}, t)))),
        section('Documents for a claim', table('Documents for a claim', ['Claim type', 'Always needed', 'Needed for some reasons'],
          Object.entries(rules.claim_types).map(([type, t]) => [words(CLAIM_TYPES, type),
            h('ul', {}, [...t.required_documents.map(k => words(KINDS, k)), ...lineDocuments(rules, type)].map(x => h('li', {}, x))),
            h('ul', {}, Object.entries(t.documents_by_reason).map(([reason, kinds]) => h('li', {}, words(REASONS, reason) + ': ' + kinds.map(k => words(KINDS, k)).join(', '))))]), ''),
          link('#/claims/checklist', 'See the full document checklist', {class:'btn btn-link'})),
        section('Deadlines', h('ul', {}, [`Submit a claim within ${rules.claim_deadline_days} days after the incident.`,
          `Answer a request for information by the date it gives, within ${rules.info_response_days} days.`,
          `Appeal a decision once, within ${rules.appeal_days} days after it.`, `Cancel within ${rules.free_look_days} days after purchase for a full refund, before departure and before any claim.`]
          .map(t => h('li', {}, t)))))));
}, 'plans');

// ---------------------------------------------------------------- Dialogs and files

// A modal confirmation. Resolves true when the person confirms.
function confirmDialog(title, text, confirmLabel, cancelLabel = 'Go back') {
  return new Promise(resolve => {
    const dialog = h('dialog', {class:'dialog', 'aria-label':title});
    const done = value => { dialog.close(); dialog.remove(); resolve(value); };
    dialog.append(h('h2', {}, title), h('p', {}, text), h('div', {class:'actions'},
      button(cancelLabel, () => done(false), {kind:'btn-secondary'}), button(confirmLabel, () => done(true), {kind:'btn-primary', 'data-confirm':'true'})));
    dialog.addEventListener('cancel', event => { event.preventDefault(); done(false); });
    document.body.append(dialog);
    dialog.showModal();
  });
}
// Reads a chosen file into the shared file shape of Mail's and Files' tools. Images
// also give their size, which Core checks against the bytes.
async function fileShape(file) {
  if (file.size > 1048576) throw new ToolError('form', file.name + ' is larger than 1 MB.');
  const type = file.type || ({pdf:'application/pdf', txt:'text/plain', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg'}[file.name.split('.').pop().toLowerCase()]);
  if (!['application/pdf', 'text/plain', 'image/png', 'image/jpeg'].includes(type)) throw new ToolError('form', file.name + ' is not a PDF, text, PNG or JPEG file.');
  const buffer = await file.arrayBuffer(), bytes = new Uint8Array(buffer), digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const shape = {filename:file.name, mime_type:type, base64:btoa(binary), sha256:Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')};
  if (type.startsWith('image/')) {
    const image = await createImageBitmap(file).catch(() => null);
    if (!image) throw new ToolError('form', file.name + ' could not be read as an image.');
    shape.media = {image:{width:image.width, height:image.height}};
    image.close();
  }
  return shape;
}
// Downloads a document's bytes through its document tool.
async function download(tool, id, documentId) {
  const {file} = await call(tool, {id, document_id:documentId});
  const bytes = Uint8Array.from(atob(file.base64), c => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], {type:file.mime_type}));
  const a = h('a', {href:url, download:file.filename, class:'visually-hidden'});
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const size = bytes => bytes < 1024 ? bytes + ' bytes' : (bytes / 1024).toFixed(1) + ' KB';
function downloadButton(tool, id, doc, slot) {
  if (!doc.available) return h('span', {class:'muted'}, 'Archived: file not kept');
  const control = button('Download', () => act(control, slot, () => download(tool, id, doc.id)), {kind:'btn-link', 'aria-label':'Download ' + doc.filename});
  return control;
}

// ---------------------------------------------------------------- Coverage alerts

const alertRegions = (event, policies) => policies.filter(p => p.regions.some(r => event.regions.includes(r)));
route(/^\/alerts$/, async () => {
  const {known_events} = await call('tripmend.known_events.list');
  const sorted = [...known_events].sort((a, b) => Date.parse(b.known_at) - Date.parse(a.known_at));
  return page('Coverage alerts',
    h('section', {class:'hero hero-slim'}, picture(PICTURES.hero.alerts, 'Storm clouds over the sea', {class:'hero-picture', eager:true}),
      h('div', {class:'container hero-inner'}, h('div', {class:'hero-copy'}, crumbs(['#/', 'Home'], ['#/alerts', 'Coverage alerts']),
        h('h1', {}, 'Coverage alerts'), h('p', {class:'lead'}, 'Events that Tripmend has declared known. A loss an event causes is not covered for trip costs insured after it became known.')))),
    h('section', {class:'container band'},
      h('h2', {class:'band-title'}, 'Current and past alerts'),
      h('p', {class:'band-intro'}, 'The events below are known as of the dates shown. Check this page again before you buy a policy or add a trip cost.'),
      sorted.length ? h('ul', {class:'alert-list'}, sorted.map(e => h('li', {class:'alert-row'},
        link('#/alerts/' + encodeURIComponent(e.id), e.name, {class:'alert-title'}),
        h('p', {class:'alert-date'}, 'Known since ' + longDate(localDate(e.known_at)) + ' at ' + clockText(e.known_at)),
        h('p', {}, `${words(EVENT_KINDS, e.kind)} affecting ${regions(e.regions)}. A loss it causes is not covered for trip costs insured after it became known.`),
        link('#/alerts/' + encodeURIComponent(e.id), 'Read more', {class:'btn btn-link', 'aria-label':'Read more about ' + e.name}))))
        : h('p', {class:'empty'}, 'There are no coverage alerts.')));
}, 'alerts');

route(/^\/alerts\/([^/]+)$/, async ({params:[id], account}) => {
  const [{known_events}, {policies}] = await Promise.all([call('tripmend.known_events.list'), call('tripmend.policies.list')]);
  const event = known_events.find(e => e.id === id);
  if (!event) return notFound();
  const affected = alertRegions(event, policies), known = longDate(localDate(event.known_at));
  const part = (title, ...body) => h('section', {class:'article-part'}, h('h2', {}, title), ...body);
  return page(event.name,
    h('section', {class:'banner'}, picture(PICTURES.hero.alerts, 'Storm clouds', {class:'hero-picture', eager:true}),
      h('div', {class:'container banner-inner'}, h('p', {class:'banner-title'}, 'Coverage alerts'))),
    h('section', {class:'container page article'},
      crumbs(['#/', 'Home'], ['#/alerts', 'Coverage alerts'], ['#/alerts/' + encodeURIComponent(id), event.name]),
      h('div', {class:'article-grid'},
        h('div', {class:'article-main'},
          h('h1', {}, 'Coverage alert: ' + event.name),
          h('p', {class:'meta'}, 'Known since ' + known + ' at ' + clockText(event.known_at) + ' · ' + words(EVENT_KINDS, event.kind) + ' · ' + regions(event.regions)),
          part('What happened', h('p', {}, `Tripmend declared ${event.name}, ${words(EVENT_KINDS, event.kind).toLowerCase()} affecting ${regions(event.regions)}, a known event on ${known}.`)),
          part('How it affects coverage', h('p', {}, 'Policies bought before then cover a covered loss it causes. A trip cost insured after that time is not covered for a loss this event causes, whatever the plan.')),
          part('What you can do', h('p', {}, 'If your trip is affected, check your policy, keep your booking and carrier documents, and start a claim if your trip is cancelled or interrupted.')),
          part('Your policies with an affected destination', affected.length ? h('ul', {class:'policy-list'}, affected.map(p => {
            const later = p.layers.filter(l => Date.parse(l.insured_at) > Date.parse(event.known_at));
            return h('li', {class:'policy-item'},
              h('div', {}, link('#/policies/' + encodeURIComponent(p.id), 'Policy ' + number(p.id)), ' · ', p.plan_name, ' · ', regions(p.regions), ' · ',
                shortDate(p.departure_date) + ' to ' + shortDate(p.return_date), ' · ', p.policy_status === 'active' ? words(PHASES, p.phase) : 'Cancelled'),
              later.length ? h('ul', {class:'layers-after'}, later.map(l => h('li', {}, `${travelerName(account, l.traveler_id)}: ${money(l.amount_cents)} insured on ` +
                `${shortDate(localDate(l.insured_at))}, after this event became known, is not covered for a loss it causes.`)))
                : h('p', {class:'muted'}, 'Every trip cost on this policy was insured before this event became known.'));
          })) : h('p', {class:'empty'}, 'None of your policies lists a destination affected by this event.'))),
        h('aside', {class:'article-side'}, h('h2', {}, 'Affected destinations'), h('ul', {}, event.regions.map(r => h('li', {}, region(r)))),
          link('#/claims', 'Go to the claims center', {class:'btn btn-secondary'})))));
}, 'alerts');

// ---------------------------------------------------------------- My account

const policyTotal = p => p.charges.filter(c => c.kind === 'premium').reduce((n, c) => n + c.amount_cents, 0);
const policyState = p => p.policy_status === 'cancelled_free_look' ? badge('Cancelled', 'muted') : badge(words(PHASES, p.phase), p.phase === 'ended' ? 'muted' : 'success');
route(/^\/account$/, async ({account}) => {
  const [{policies}, {claims}] = await Promise.all([call('tripmend.policies.list'), call('tripmend.claims.list')]);
  const byPurchase = [...policies].sort((a, b) => Date.parse(b.purchased_at) - Date.parse(a.purchased_at));
  const byFiling = [...claims].sort((a, b) => Date.parse(b.submitted_at || b.created_at) - Date.parse(a.submitted_at || a.created_at));
  return page('My account', h('section', {class:'container page'},
    crumbs(['#/', 'Home'], ['#/account', 'My account']),
    h('h1', {}, 'My account'), h('p', {class:'lead'}, 'Welcome back, ' + (account.holder.name || 'policyholder') + '.'),
    h('div', {class:'account-grid'},
      h('section', {class:'panel'}, h('h2', {}, 'Profile'), facts([['Name', account.holder.name], ['State of residence', account.state_of_residence],
        ['Time zone', zoneName(account.time_zone)], ['Payment card', account.payment_card.label + ' ' + account.payment_card.masked_number],
        ['Payout account', account.payout_account.label + ' ' + account.payout_account.masked_number]])),
      h('section', {class:'panel'}, h('h2', {}, 'Travelers on file'), h('ul', {class:'people'}, account.travelers.map(t =>
        h('li', {}, h('strong', {}, t.name), h('span', {}, words(RELATIONSHIPS, t.relationship))))))),
    h('section', {class:'block', id:'policies'}, h('div', {class:'block-head'}, h('h2', {}, 'My policies'), link('#/', 'Buy a new policy', {class:'btn btn-secondary'})),
      table('My policies', ['Purchase date', 'Plan', 'Policy number', 'Destination', 'Departure', 'Status', 'Total'], byPurchase.map(p => [
        shortDate(localDate(p.purchased_at)), p.plan_name, link('#/policies/' + encodeURIComponent(p.id), number(p.id)), regions(p.regions),
        shortDate(p.departure_date), policyState(p), money(policyTotal(p))]), 'You have no policies yet.')),
    h('section', {class:'block', id:'claims'}, h('div', {class:'block-head'}, h('h2', {}, 'My claims'), link('#/claims/new', 'Start a new claim', {class:'btn btn-secondary'})),
      table('My claims', ['Filed', 'Claim number', 'Type', 'Policy number', 'Incident date', 'Status'], byFiling.map(c => [
        c.submitted_at ? shortDate(localDate(c.submitted_at)) : 'Not filed', link('#/claims/' + encodeURIComponent(c.id), number(c.id)), words(CLAIM_TYPES, c.type),
        link('#/policies/' + encodeURIComponent(c.policy_id), number(c.policy_id)), shortDate(c.incident_date), badge(claimStatus(c), statusTone(c.claim_status))]),
      'You have no claims.'))));
}, 'policies');

// ---------------------------------------------------------------- Policy

// The premium of an added trip cost, as the rules compute it: the plan's rate, rounded up
// to the cent and at least the plan minimum, with the add-on's share while its window is open.
function addedPremium(rules, policy, cents, deposit) {
  const plan = rules.plans[policy.plan], base = Math.max(plan.min_premium_cents, Math.ceil(cents * plan.rate_basis_points / 10000));
  const inWindow = plan.waiver_days !== null && deposit && today() <= shift(deposit, plan.waiver_days);
  const addon = policy.addon && inWindow ? Math.ceil(base * rules.addon.premium_percent / 100) : 0;
  return {total:base + addon, waiver:Boolean(inWindow), addon:addon > 0};
}
route(/^\/policies\/([^/]+)$/, async ({params:[id], account}) => {
  const [{policy}, {rules}, {claims}] = await Promise.all([call('tripmend.policy.get', {id}), call('tripmend.rules.get'), call('tripmend.claims.list')]);
  const write = writer(), docError = h('div', {class:'error-slot'}), mine = claims.filter(c => c.policy_id === policy.id);
  const changeable = policy.policy_status === 'active' && policy.phase === 'before_departure';
  const manage = [];
  if (changeable) {
    const datesError = h('div', {class:'error-slot'}), depart = h('input', {type:'date', name:'departure', value:policy.departure_date}), ret = h('input', {type:'date', name:'return', value:policy.return_date});
    const save = h('button', {type:'submit', class:'btn btn-primary'}, 'Save new dates');
    manage.push(h('form', {class:'panel', 'aria-label':'Change trip dates', onsubmit:event => { event.preventDefault(); act(save, datesError, async () => {
      await write('tripmend.policy.update', {id:policy.id, kind:'dates', departure_date:depart.value, return_date:ret.value});
      render();
    }); }}, h('h3', {}, 'Change trip dates'), h('div', {class:'field-row'}, field('New departure date', depart), field('New return date', ret)), datesError, save));

    const costError = h('div', {class:'error-slot'}), who = h('select', {name:'traveler'}, policy.traveler_ids.map(t => h('option', {value:t}, travelerName(account, t))));
    const amount = h('input', {type:'text', inputmode:'decimal', name:'amount', placeholder:'0.00'}), deposit = h('input', {type:'date', name:'deposit', max:today(), value:today()});
    const quoteLine = h('p', {class:'premium-line', 'aria-live':'polite'}, 'Enter an amount to see the added premium.');
    const add = h('button', {type:'submit', class:'btn btn-primary', disabled:true}, 'Add trip cost');
    let premium = null;
    const recalc = () => {
      const cents = dollarsToCents(amount.value);
      if (!(cents > 0)) { premium = null; add.disabled = true; quoteLine.textContent = 'Enter an amount to see the added premium.'; return; }
      premium = addedPremium(rules, policy, cents, deposit.value);
      add.disabled = false;
      add.textContent = 'Add trip cost for ' + money(premium.total);
      quoteLine.textContent = `Added premium: ${money(premium.total)} at the ${policy.plan_name} rate. ` + (premium.waiver
        ? 'This cost is covered by the waiver' + (premium.addon ? ' and Cancel for Any Reason.' : '.') : 'This cost is a standard layer: no waiver and no Cancel for Any Reason.');
    };
    amount.addEventListener('input', recalc);
    deposit.addEventListener('input', recalc);
    manage.push(h('form', {class:'panel', 'aria-label':'Add a trip cost', onsubmit:event => { event.preventDefault(); act(add, costError, async () => {
      await write('tripmend.policy.update', {id:policy.id, kind:'add_cost', traveler_id:who.value, amount_cents:dollarsToCents(amount.value),
        deposit_date:deposit.value, confirm_premium_cents:premium.total});
      render();
    }); }}, h('h3', {}, 'Add a trip cost'), h('p', {class:'muted'}, 'Insure a cost you paid after you bought this policy, such as an excursion.'),
    h('div', {class:'field-row'}, field('Traveler', who), field('Amount paid', h('span', {class:'money-input'}, '$', amount)), field('Date paid', deposit)),
    quoteLine, costError, add));

    const cancelError = h('div', {class:'error-slot'});
    const refund = policy.premium_paid_cents;
    const cancel = button('Cancel this policy', async () => {
      const yes = await confirmDialog('Cancel policy ' + number(policy.id) + '?',
        `If this policy is still in its free-look period, all premiums, ${money(refund)}, are refunded to ${account.payment_card.label} ${account.payment_card.masked_number}. ` +
        'The policy then ends and cannot be restored.', 'Cancel policy', 'Keep my policy');
      if (yes) act(cancel, cancelError, async () => { await write('tripmend.policy.cancel', {id:policy.id}); render(); });
    }, {kind:'btn-danger'});
    manage.push(h('div', {class:'panel'}, h('h3', {}, 'Cancel your policy'), h('p', {}, policy.free_look_open
      ? `You can cancel for a full refund until ${longDate(policy.free_look_last_date)}, before departure and before any claim is submitted.`
      : `The free-look period ended on ${longDate(policy.free_look_last_date)}.`), cancelError, cancel));
  }
  return page('Policy ' + number(policy.id), h('section', {class:'container page'},
    crumbs(['#/', 'Home'], ['#/account?view=policies', 'My account'], ['#/policies/' + encodeURIComponent(id), 'Policy ' + number(policy.id)]),
    h('div', {class:'record-head'},
      h('div', {}, h('p', {class:'eyebrow'}, policy.plan_name + ' plan'), h('h1', {}, 'Policy ' + number(policy.id)),
        h('p', {class:'badges'}, policyState(policy), policy.waiver ? badge('Waiver included', 'info') : null, policy.addon ? badge('Cancel for Any Reason', 'info') : null),
        facts([['Destination', regions(policy.regions)], ['Travel dates', shortDate(policy.departure_date) + ' to ' + shortDate(policy.return_date) + ' (' + policy.trip_days + ' days)'],
          ['Travelers', policy.traveler_ids.map(t => travelerName(account, t)).join(', ')], ['Purchased', when(policy.purchased_at)],
          ['First trip deposit', shortDate(policy.first_deposit_date)], ['Free-look period', policy.policy_status === 'active' ? 'Until ' + longDate(policy.free_look_last_date) : 'Cancelled ' + when(policy.cancelled_at)],
          ['Insured trip cost', money(policy.insured_cents)], ['Premium paid', money(policy.premium_paid_cents)]])),
      h('div', {class:'record-pictures'}, policy.regions.slice(0, 2).map(r => regionPicture(r, {class:'record-picture'})))),
    section('Trip costs insured', table('Trip costs insured', ['Traveler', 'Trip cost', 'Deposit date', 'Insured on', 'Premium', 'Waiver', 'Cancel for Any Reason'],
      policy.layers.map(l => [travelerName(account, l.traveler_id), money(l.amount_cents), shortDate(l.deposit_date), shortDate(localDate(l.insured_at)),
        money(l.base_premium_cents + l.addon_premium_cents), l.waiver ? 'Yes' : 'No', l.addon ? 'Yes' : 'No']), '')),
    section('Premium history', table('Premium history', ['Date', 'Item', 'Amount'], policy.charges.map(c => [shortDate(localDate(c.at)),
      c.kind === 'premium' ? 'Premium charged' : 'Premium refunded', (c.kind === 'refund' ? '−' : '') + money(c.amount_cents)]), '')),
    section('Verified carrier disruptions', table('Verified carrier disruptions', ['Carrier', 'Flight', 'Disruption', 'From', 'To', 'Verified'],
      policy.disruptions.map(d => [d.carrier, d.service_number, {delay:'Delay', cancellation:'Cancellation', baggage_delay:'Baggage delay'}[d.kind], when(d.starts_at), when(d.ends_at),
        shortDate(localDate(d.reported_at))]), 'No carrier disruption has been verified for this trip.')),
    section('Policy documents', docError, table('Policy documents', ['Document', 'Issued', 'Size', ''], policy.documents.map(d => [d.filename,
      shortDate(localDate(d.issued_at)), size(d.size), downloadButton('tripmend.policy.document.get', policy.id, d, docError)]), 'Tripmend has not issued documents for this policy yet.')),
    section('Claims on this policy', mine.length ? table('Claims on this policy', ['Claim number', 'Type', 'Incident date', 'Status'], mine.map(c => [
      link('#/claims/' + encodeURIComponent(c.id), number(c.id)), words(CLAIM_TYPES, c.type), shortDate(c.incident_date), badge(claimStatus(c), statusTone(c.claim_status))]), '')
      : h('p', {class:'empty'}, 'There are no claims on this policy.'),
    policy.policy_status === 'active' ? link('#/claims/new?policy=' + encodeURIComponent(policy.id), 'Start a claim on this policy', {class:'btn btn-secondary'}) : null),
    h('section', {class:'block'}, h('h2', {}, 'Manage your policy'), changeable ? h('div', {class:'manage-grid'}, manage)
      : h('p', {class:'muted'}, policy.policy_status !== 'active' ? 'This policy was cancelled and can no longer be changed.'
        : 'This trip has started, so the dates and costs can no longer be changed and the policy can no longer be cancelled.'))));
}, 'policies');

// ---------------------------------------------------------------- Claims center and checklist

const CLAIM_STEPS = ['Policy', 'Claim details', 'Expenses and documents', 'Review and submit'];
const claimsTable = (claims, caption) => table(caption, ['Claim number', 'Type', 'Policy number', 'Incident date', 'Status'],
  [...claims].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).map(c => [link('#/claims/' + encodeURIComponent(c.id), number(c.id)),
    words(CLAIM_TYPES, c.type), number(c.policy_id), shortDate(c.incident_date), badge(claimStatus(c), statusTone(c.claim_status))]), 'You have no claims yet.');

route(/^\/claims$/, async () => {
  const [{claims}, {rules}] = await Promise.all([call('tripmend.claims.list'), call('tripmend.rules.get')]);
  return page('Claims center',
    h('section', {class:'hero hero-slim'}, picture(PICTURES.hero.claims, 'A suitcase in an airport', {class:'hero-picture', eager:true}),
      h('div', {class:'container hero-inner'}, h('div', {class:'hero-copy'}, crumbs(['#/', 'Home'], ['#/claims', 'Claims center']),
        h('h1', {}, 'Claims center'), h('p', {class:'lead'}, 'File a claim online, add your documents and follow each decision.'),
        h('div', {class:'actions'}, link('#/claims/new', 'Start a new claim', {class:'btn btn-primary'}), link('#/claims/checklist', 'Document checklist', {class:'btn btn-secondary btn-on-dark'}))))),
    h('section', {class:'container band'}, h('h2', {class:'band-title'}, 'Filing a claim takes three steps'),
      h('ol', {class:'three-steps'}, [['Start your claim', 'Choose your policy and tell us what happened and when.'],
        ['Add your documents', 'Enter your expenses and upload a receipt or notice for each one. The checklist shows what each claim needs.'],
        ['Track your claim', 'Answer any request for information, read the decision for each expense category, and appeal if you disagree.']]
        .map(([title, text], i) => h('li', {class:'step-card'}, h('span', {class:'step-number'}, String(i + 1)), h('h3', {}, title), h('p', {}, text))))),
    h('section', {class:'container band', id:'my-claims'}, h('h2', {class:'band-title'}, 'Your claims'), claimsTable(claims, 'Your claims')),
    h('section', {class:'container band'}, h('div', {class:'feature-grid'},
      [['Deadlines', `Submit a claim within ${rules.claim_deadline_days} days after the incident. Appeal a decision within ${rules.appeal_days} days.`],
        ['Requests for information', 'If we need more, we tell you what to send and by when. A claim with no answer by then is closed.'],
        ['Payouts', 'Approved amounts are paid to the payout account on file on the date in the decision.'],
        ['Verified disruptions', 'When we have verified a carrier delay or cancellation for your trip, you do not need to send the carrier notice.']]
        .map(([title, text]) => h('article', {class:'feature'}, h('h3', {}, title), h('p', {}, text))))));
}, 'claims');

function neededKinds(rules, type, reason) {
  const t = rules.claim_types[type];
  return [...t.required_documents, ...(t.documents_by_reason[reason] || [])];
}
function lineDocuments(rules, type) {
  const t = rules.claim_types[type], byKind = {};
  for (const category of t.categories) (byKind[t.line_documents[category]] ||= []).push(words(CATEGORIES, category).toLowerCase());
  return Object.entries(byKind).map(([kind, cats]) => `${words(KINDS, kind)} for each ${cats.join(' or ')} expense`);
}
route(/^\/claims\/checklist$/, async () => {
  const {rules} = await call('tripmend.rules.get');
  return page('Document checklist', h('section', {class:'container page'},
    crumbs(['#/', 'Home'], ['#/claims', 'Claims center'], ['#/claims/checklist', 'Document checklist']),
    h('h1', {}, 'Claim document checklist'),
    h('p', {class:'lead'}, 'Each claim needs the documents below for its type and reason. Upload PDF, text, PNG or JPEG files, up to eight at a time.'),
    h('div', {class:'checklist'}, Object.keys(rules.claim_types).map(type => h('section', {class:'block checklist-type', id:'type-' + type},
      h('h2', {}, words(CLAIM_TYPES, type)),
      table(words(CLAIM_TYPES, type) + ' documents', ['Reason', 'Always needed', 'Needed for this reason', 'For each expense'], rules.claim_types[type].reasons.map(reason => [words(REASONS, reason),
        h('ul', {}, rules.claim_types[type].required_documents.map(k => h('li', {}, words(KINDS, k)))),
        h('ul', {}, (rules.claim_types[type].documents_by_reason[reason] || []).map(k => h('li', {}, words(KINDS, k)))),
        h('ul', {}, lineDocuments(rules, type).map(x => h('li', {}, x)))]), ''),
      rules.claim_types[type].required_documents.includes('carrier_notice') || Object.values(rules.claim_types[type].documents_by_reason).flat().includes('carrier_notice')
        ? h('p', {class:'muted'}, 'A carrier delay or cancellation that Tripmend has verified for your trip counts as the carrier notice.') : null))),
    link('#/claims/new', 'Start a new claim', {class:'btn btn-primary'})));
}, 'claims');

// ---------------------------------------------------------------- File a claim

route(/^\/claims\/new$/, async ({query, account}) => {
  const [{policies}, {rules}, {known_events}] = await Promise.all([call('tripmend.policies.list'), call('tripmend.rules.get'), call('tripmend.known_events.list')]);
  const active = policies.filter(p => p.policy_status === 'active').sort((a, b) => b.departure_date.localeCompare(a.departure_date));
  const chosen = active.find(p => p.id === query.get('policy'));
  const frame = (step, ...body) => page('File a claim', h('section', {class:'container page'},
    crumbs(['#/', 'Home'], ['#/claims', 'Claims center'], ['#/claims/new', 'File a claim']), h('h1', {}, 'File a claim'), stepper(CLAIM_STEPS, step), ...body));
  if (!chosen) {
    const error = h('div', {class:'error-slot'});
    const options = active.map((p, i) => h('label', {class:'choice'}, h('input', {type:'radio', name:'policy', value:p.id, checked:i === 0}),
      h('span', {}, h('strong', {}, 'Policy ' + number(p.id) + ' · ' + p.plan_name), h('small', {}, regions(p.regions) + ' · ' + shortDate(p.departure_date) + ' to ' +
        shortDate(p.return_date) + ' · ' + words(PHASES, p.phase)))));
    const next = h('button', {type:'submit', class:'btn btn-primary'}, 'Continue');
    return frame(1, h('form', {class:'panel wizard', 'aria-label':'Choose a policy', onsubmit:event => {
      event.preventDefault();
      const picked = event.target.querySelector('input[name=policy]:checked');
      if (!picked) return showError(error, new ToolError('form', 'Choose the policy for this claim.'));
      go('#/claims/new?policy=' + encodeURIComponent(picked.value));
    }}, h('h2', {}, 'Which policy is this claim for?'), active.length ? h('div', {class:'choices'}, options) : h('p', {class:'empty'}, 'You have no active policy.'),
    error, active.length ? next : link('#/', 'Get a quote', {class:'btn btn-primary'})));
  }
  const write = writer(), error = h('div', {class:'error-slot'}), types = Object.keys(rules.claim_types);
  const type = h('select', {name:'type'}, types.map(t => h('option', {value:t}, words(CLAIM_TYPES, t))));
  const reason = h('select', {name:'reason'});
  const at = {date:h('input', {type:'date', name:'incident-date', max:today()}), time:h('input', {type:'time', name:'incident-time', value:'09:00'})};
  const from = {date:h('input', {type:'date', name:'delay-start-date', value:chosen.departure_date}), time:h('input', {type:'time', name:'delay-start-time', value:'08:00'})};
  const to = {date:h('input', {type:'date', name:'delay-end-date', value:chosen.departure_date}), time:h('input', {type:'time', name:'delay-end-time', value:'20:00'})};
  const incident = h('div', {class:'field-row'}, field('Date of the incident', at.date), field('Time', at.time));
  const delay = h('div', {class:'field-row'}, field('Delay started', h('span', {class:'pair'}, from.date, from.time)), field('Delay ended', h('span', {class:'pair'}, to.date, to.time)));
  const travelers = chosen.traveler_ids.map(t => h('label', {class:'check'}, h('input', {type:'checkbox', name:'traveler', value:t, checked:chosen.traveler_ids.length === 1}),
    h('span', {}, travelerName(account, t))));
  const pre = h('fieldset', {class:'radio-row'}, h('legend', {}, 'Was this condition treated in the 60 days before the policy was bought?'),
    h('label', {class:'check'}, h('input', {type:'radio', name:'pre_existing', value:'yes'}), h('span', {}, 'Yes')),
    h('label', {class:'check'}, h('input', {type:'radio', name:'pre_existing', value:'no'}), h('span', {}, 'No')));
  const storms = known_events.filter(e => e.kind === 'named_storm' && e.regions.some(r => chosen.regions.includes(r)));
  const storm = h('select', {name:'known_event'}, h('option', {value:''}, 'Choose the storm'), storms.map(e => h('option', {value:e.id}, e.name)));
  const stormField = field('Named storm', storm, 'Only storms declared for this trip\'s destinations are listed.');
  const description = h('textarea', {name:'description', rows:'4', maxlength:'2000', placeholder:'Tell us briefly what happened.'});
  const sync = () => {
    const t = rules.claim_types[type.value], keep = reason.value;
    reason.replaceChildren(...t.reasons.map(r => h('option', {value:r, selected:r === keep}, words(REASONS, r) + (rules.addon.reasons.includes(r) ? ' (Cancel for Any Reason)' : ''))));
    const isDelay = type.value === 'trip_delay' || type.value === 'baggage_delay';
    incident.hidden = isDelay; delay.hidden = !isDelay;
    pre.hidden = reason.value !== 'sickness_injury';
    stormField.hidden = reason.value !== 'named_storm';
  };
  type.addEventListener('change', sync); reason.addEventListener('change', sync); sync();
  const save = h('button', {type:'submit', class:'btn btn-primary'}, 'Save and continue');
  return frame(2, h('form', {class:'panel wizard', 'aria-label':'Claim details', onsubmit:event => {
    event.preventDefault();
    const isDelay = type.value === 'trip_delay' || type.value === 'baggage_delay';
    const ids = travelers.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
    const answer = pre.querySelector('input:checked');
    const args = {policy_id:chosen.id, type:type.value, reason:reason.value, traveler_ids:ids, description:description.value.trim()};
    clearError(error);
    if (!ids.length) return showError(error, new ToolError('form', 'Choose at least one traveler.'));
    if (isDelay) {
      if (!from.date.value || !to.date.value) return showError(error, new ToolError('form', 'Enter when the delay started and ended.'));
      Object.assign(args, {delay_starts_at:zoned(from.date.value, (from.time.value || '00:00') + ':00'), delay_ends_at:zoned(to.date.value, (to.time.value || '00:00') + ':00')});
    } else {
      if (!at.date.value) return showError(error, new ToolError('form', 'Enter the date of the incident.'));
      args.incident_at = zoned(at.date.value, (at.time.value || '00:00') + ':00');
    }
    if (reason.value === 'sickness_injury') {
      if (!answer) return showError(error, new ToolError('form', 'Answer the question about a pre-existing condition.'));
      args.pre_existing = answer.value === 'yes';
    }
    if (reason.value === 'named_storm' && storm.value) args.known_event_id = storm.value;
    act(save, error, async () => {
      const result = await write('tripmend.claim.create', args);
      go('#/claims/' + encodeURIComponent(result.id) + '/edit');
    });
  }},
  h('h2', {}, 'What happened?'), h('p', {class:'muted'}, 'Policy ' + number(chosen.id) + ' · ' + chosen.plan_name + ' · ' + regions(chosen.regions) + ' · ' +
    shortDate(chosen.departure_date) + ' to ' + shortDate(chosen.return_date)),
  h('div', {class:'field-row'}, field('Claim type', type), field('Reason', reason)),
  incident, delay, h('fieldset', {}, h('legend', {}, 'Who was affected?'), h('div', {class:'check-row'}, travelers)), pre, stormField,
  field('Description', description), error, h('div', {class:'actions'}, link('#/claims/new', 'Back', {class:'btn btn-secondary'}), save)));
}, 'claims');

// The expense lines of a claim, edited as one list and saved with one update.
function linesEditor(claim, rules, account, write, error) {
  const t = rules.claim_types[claim.type], body = h('tbody');
  const docLabel = d => d.filename + ' (' + words(KINDS, d.kind) + ')';
  function row(line = {}) {
    const category = h('select', {'aria-label':'Category'}, t.categories.map(c => h('option', {value:c, selected:c === line.category}, words(CATEGORIES, c))));
    const traveler = h('select', {'aria-label':'Traveler'}, claim.traveler_ids.map(x => h('option', {value:x, selected:x === line.traveler_id}, travelerName(account, x))));
    const amount = h('input', {type:'text', inputmode:'decimal', 'aria-label':'Amount', value:line.amount_cents ? (line.amount_cents / 100).toFixed(2) : '', placeholder:'0.00'});
    const date = h('input', {type:'date', 'aria-label':'Date', value:line.date || claim.incident_date});
    const doc = h('select', {'aria-label':'Document'}, h('option', {value:''}, 'Choose a document'),
      claim.documents.map(d => h('option', {value:d.id, selected:d.id === line.document_id}, docLabel(d))));
    const tr = h('tr', {'data-line':line.id || ''}, h('td', {}, category), h('td', {}, traveler), h('td', {}, h('span', {class:'money-input'}, '$', amount)), h('td', {}, date), h('td', {}, doc),
      h('td', {}, button('Remove', () => tr.remove(), {kind:'btn-link', 'aria-label':'Remove this expense'})));
    tr.read = () => ({...(line.id ? {id:line.id} : {}), category:category.value, traveler_id:traveler.value, amount_cents:dollarsToCents(amount.value), date:date.value, document_id:doc.value});
    body.append(tr);
  }
  claim.lines.forEach(row);
  const save = button('Save expenses', () => act(save, error, async () => {
    const lines = [...body.children].map(tr => tr.read());
    if (lines.some(l => !(l.amount_cents > 0) || !l.date || !l.document_id)) throw new ToolError('form', 'Each expense needs an amount, a date and a document.');
    await write('tripmend.claim.update', {id:claim.id, patch:{lines}});
    render();
  }), {kind:'btn-primary'});
  return h('div', {class:'lines-editor'}, h('div', {class:'table-wrap'}, h('table', {class:'data-table edit-table'},
    h('thead', {}, h('tr', {}, ['Category', 'Traveler', 'Amount', 'Date', 'Document', ''].map(x => h('th', {scope:'col'}, x)))), body)),
    h('div', {class:'actions'}, button('Add an expense', () => row(), {kind:'btn-secondary'}), save));
}
// Uploads 1 to 8 files of one kind to a claim.
function uploader(claim, rules, write, error, kinds = rules.document_kinds) {
  const kind = h('select', {'aria-label':'Document type'}, kinds.map(k => h('option', {value:k}, words(KINDS, k))));
  const input = h('input', {type:'file', multiple:true, accept:'.pdf,.txt,.png,.jpg,.jpeg,application/pdf,text/plain,image/png,image/jpeg', 'aria-label':'Choose files'});
  const send = button('Upload', () => act(send, error, async () => {
    const chosen = [...input.files];
    if (!chosen.length) throw new ToolError('form', 'Choose a file to upload.');
    if (chosen.length > 8) throw new ToolError('form', 'Upload at most eight files at a time.');
    const files = await Promise.all(chosen.map(fileShape));
    await write('tripmend.claim.document.add', {id:claim.id, files:files.map(file => ({kind:kind.value, file}))});
    render();
  }), {kind:'btn-primary'});
  return h('div', {class:'uploader'}, field('Document type', kind), field('Files', input, 'PDF, text, PNG or JPEG, up to 1 MB each.'), send);
}
function documentsTable(claim, write, error, removable) {
  const inUse = new Set(claim.lines.map(l => l.document_id));
  return table('Documents', ['Document', 'Type', 'Added', 'Size', '', ''], claim.documents.map(d => [d.filename, words(KINDS, d.kind), shortDate(localDate(d.added_at)), size(d.size),
    downloadButton('tripmend.claim.document.get', claim.id, d, error),
    removable && d.submitted_at === null && !inUse.has(d.id) ? (() => { const remove = button('Remove', () => act(remove, error, async () => {
      await write('tripmend.claim.document.remove', {id:claim.id, document_id:d.id}); render(); }), {kind:'btn-link', 'aria-label':'Remove ' + d.filename}); return remove; })() : '']),
  'No documents yet.');
}
// The checklist of one claim: each needed kind, present or satisfied by a verified disruption.
function claimChecklist(claim, policy, rules) {
  const kinds = new Set(claim.documents.map(d => d.kind)), disruptionKind = {interruption:'cancellation', trip_delay:'delay', baggage_delay:'baggage_delay'}[claim.type];
  const [from, to] = claim.incident_at ? [claim.incident_at, claim.incident_at] : [claim.delay_starts_at, claim.delay_ends_at];
  const verified = policy.disruptions.some(d => d.kind === disruptionKind && Date.parse(d.starts_at) <= Date.parse(to) && Date.parse(from) <= Date.parse(d.ends_at));
  const items = neededKinds(rules, claim.type, claim.reason).map(k => {
    const ok = kinds.has(k) || (k === 'carrier_notice' && verified);
    return h('li', {class:ok ? 'ok' : 'missing'}, h('span', {class:'tick', 'aria-hidden':'true'}, ok ? '✓' : '○'),
      words(KINDS, k) + (k === 'carrier_notice' && verified && !kinds.has(k) ? ' (verified by the carrier)' : ''));
  });
  for (const text of lineDocuments(rules, claim.type)) items.push(h('li', {class:'note'}, h('span', {class:'tick', 'aria-hidden':'true'}, '•'), text));
  return h('aside', {class:'summary-card checklist-card', 'aria-label':'Document checklist'}, h('h2', {}, 'Documents this claim needs'), h('ul', {class:'needs'}, items),
    link('#/claims/checklist', 'See the full checklist', {class:'btn btn-link'}));
}

route(/^\/claims\/([^/]+)\/edit$/, async ({params:[id], query, account}) => {
  const [{claim}, {rules}] = await Promise.all([call('tripmend.claim.get', {id}), call('tripmend.rules.get')]);
  const {policy} = await call('tripmend.policy.get', {id:claim.policy_id});
  const write = writer(), error = h('div', {class:'error-slot'}), review = query.get('step') === 'review';
  const head = [crumbs(['#/', 'Home'], ['#/claims', 'Claims center'], ['#/claims/' + encodeURIComponent(id) + '/edit', 'Claim ' + number(id)]),
    h('h1', {}, 'File a claim: ' + number(claim.id)), stepper(CLAIM_STEPS, review ? 4 : 3)];
  if (claim.claim_status !== 'draft') {
    return page('Claim ' + number(id), h('section', {class:'container page'}, ...head, h('div', {class:'notice'},
      h('p', {}, 'This claim is no longer a draft. It reads: ' + claimStatus(claim) + '.'), link('#/claims/' + encodeURIComponent(id), 'Go to the claim', {class:'btn btn-primary'}))));
  }
  const withdraw = button('Withdraw this claim', async () => {
    if (await confirmDialog('Withdraw claim ' + number(claim.id) + '?', 'A withdrawn claim cannot be reopened. You can start a new claim while the deadline allows.', 'Withdraw claim', 'Keep my claim')) {
      act(withdraw, error, async () => { await write('tripmend.claim.withdraw', {id:claim.id}); go('#/claims/' + encodeURIComponent(claim.id)); });
    }
  }, {kind:'btn-danger'});
  const details = facts([['Policy', link('#/policies/' + encodeURIComponent(policy.id), 'Policy ' + number(policy.id))], ['Claim type', words(CLAIM_TYPES, claim.type)],
    ['Reason', words(REASONS, claim.reason)], claim.incident_at ? ['Incident', when(claim.incident_at)] : ['Delay', when(claim.delay_starts_at) + ' to ' + when(claim.delay_ends_at)],
    ['Travelers', claim.traveler_ids.map(t => travelerName(account, t)).join(', ')], claim.pre_existing === null ? null : ['Treated before purchase', claim.pre_existing ? 'Yes' : 'No'],
    ['Submit by', longDate(claim.submit_last_date)]]);
  if (review) {
    const submit = button('Submit claim', () => act(submit, error, async () => { await write('tripmend.claim.submit', {id:claim.id}); go('#/claims/' + encodeURIComponent(claim.id)); }),
      {kind:'btn-primary'});
    return page('Review claim ' + number(id), h('section', {class:'container page'}, ...head, h('div', {class:'two-col'},
      h('div', {class:'main-col'},
        section('Claim details', details, claim.description ? h('p', {class:'quote'}, claim.description) : null),
        section('Expenses', table('Expenses', ['Category', 'Traveler', 'Amount', 'Date', 'Document'], claim.lines.map(l => [words(CATEGORIES, l.category),
          travelerName(account, l.traveler_id), money(l.amount_cents), shortDate(l.date), claim.documents.find(d => d.id === l.document_id)?.filename || '—']), 'No expenses entered yet.'),
        h('p', {class:'total-line'}, 'Total claimed: ', h('strong', {}, money(claim.claimed_cents)))),
        section('Documents', documentsTable(claim, write, error, false)),
        section('Payment', h('p', {}, 'If your claim is approved, we pay it to ', h('strong', {}, account.payout_account.label + ' ' + account.payout_account.masked_number), '.')),
        error, h('div', {class:'actions'}, link('#/claims/' + encodeURIComponent(id) + '/edit', 'Back to expenses', {class:'btn btn-secondary'}), withdraw, submit)),
      claimChecklist(claim, policy, rules))));
  }
  return page('Claim ' + number(id) + ' expenses', h('section', {class:'container page'}, ...head, h('div', {class:'two-col'},
    h('div', {class:'main-col'},
      section('Claim details', details),
      section('Documents', h('p', {class:'muted'}, 'Upload your receipts and other documents, then point each expense to its document.'),
        uploader(claim, rules, write, error), documentsTable(claim, write, error, true)),
      section('Expenses', linesEditor(claim, rules, account, write, error)),
      error,
      h('div', {class:'actions'}, link('#/claims', 'Save and finish later', {class:'btn btn-secondary'}), withdraw,
        link('#/claims/' + encodeURIComponent(id) + '/edit?step=review', 'Continue to review', {class:'btn btn-primary'}))),
    claimChecklist(claim, policy, rules))));
}, 'claims');

// ---------------------------------------------------------------- Claim

function statusHistory(claim) {
  const rows = [[claim.created_at, 'Claim started']];
  if (claim.submitted_at) rows.push([claim.submitted_at, 'Claim submitted']);
  for (const r of claim.info_requests) {
    rows.push([r.requested_at, 'Information requested, due ' + longDate(localDate(r.respond_by))]);
    if (r.response) rows.push([r.response.at, 'Information sent']);
  }
  if (claim.decision) rows.push([claim.decision.at, 'Decision: ' + OUTCOMES[claim.decision.outcome]]);
  if (claim.appeal) {
    rows.push([claim.appeal.at, 'Appeal submitted']);
    if (claim.appeal.decided_at) rows.push([claim.appeal.decided_at, claim.appeal.outcome === 'revised' ? 'Appeal decided: decision revised' : 'Appeal decided: decision confirmed']);
  }
  if (claim.withdrawn_at) rows.push([claim.withdrawn_at, 'Claim withdrawn']);
  rows.sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]));
  if (claim.claim_status === 'closed_incomplete') rows.push([null, 'Closed: the request for information was not answered in time']);
  return h('ol', {class:'timeline'}, rows.map(([at, text]) => h('li', {}, h('span', {class:'timeline-date'}, at ? when(at) : ''), h('span', {}, text))));
}
const decisionTable = (decision, caption) => table(caption, ['Expense category', 'Claimed', 'Approved', 'Reason'], decision.categories.map(x => [words(CATEGORIES, x.category),
  money(x.claimed_cents), money(x.approved_cents), words(DECISION_REASONS, x.reason)]), 'The decision names no expense category.');

route(/^\/claims\/([^/]+)$/, async ({params:[id], account}) => {
  const [{claim}, {rules}] = await Promise.all([call('tripmend.claim.get', {id}), call('tripmend.rules.get')]);
  const {policy} = await call('tripmend.policy.get', {id:claim.policy_id});
  const write = writer(), error = h('div', {class:'error-slot'}), status = claim.claim_status, blocks = [];
  const open = claim.info_requests.find(r => r.response === null);
  if (status === 'info_requested' && open) {
    const respondError = h('div', {class:'error-slot'}), note = h('textarea', {name:'note', rows:'3', maxlength:'2000', placeholder:'Tell us what you are sending.'});
    const send = button('Send response', () => act(send, respondError, async () => {
      if (!note.value.trim()) throw new ToolError('form', 'Write a short note with your response.');
      await write('tripmend.claim.respond', {id:claim.id, note:note.value.trim()}); render();
    }), {kind:'btn-primary'});
    blocks.push(h('section', {class:'block request', id:'request'}, h('h2', {}, 'We need more information'),
      h('div', {class:'notice notice-warning'}, h('p', {}, open.message), h('p', {}, h('strong', {}, 'Send: '), open.kinds.map(k => words(KINDS, k)).join(', '), '. ',
        h('strong', {}, 'Respond by: '), longDate(localDate(open.respond_by)) + ' at ' + clockText(open.respond_by) + '.')),
      h('h3', {}, '1. Add the documents'), uploader(claim, rules, write, respondError, [...new Set([...open.kinds, ...rules.document_kinds])]),
      h('h3', {}, '2. Correct your expenses if needed'), linesEditor(claim, rules, account, write, respondError),
      h('h3', {}, '3. Send your response'), field('Note', note), respondError, send));
  }
  if (status === 'closed_incomplete') blocks.push(h('div', {class:'notice'}, h('p', {}, 'We did not receive the requested information by ' +
    longDate(localDate(claim.info_requests.at(-1).respond_by)) + ', so this claim is closed. You can start a new claim while the submission deadline, ' + longDate(claim.submit_last_date) + ', allows.')));
  if (claim.decision) {
    const d = claim.decision;
    blocks.push(h('section', {class:'block', id:'decision'}, h('h2', {}, 'Decision'),
      h('p', {class:'decision-head'}, badge(OUTCOMES[d.outcome], d.outcome === 'denied' ? 'danger' : 'success'), ' Decided on ' + longDate(localDate(d.at)) + '.'),
      decisionTable(d, 'Decision by expense category'),
      h('p', {class:'total-line'}, 'Claimed ', h('strong', {}, money(d.claimed_cents)), ' · Approved ', h('strong', {}, money(d.total_cents)))));
  }
  if (claim.appeal) {
    const a = claim.appeal;
    blocks.push(h('section', {class:'block', id:'appeal'}, h('h2', {}, 'Appeal'), facts([['Submitted', when(a.at)], ['Your reason', a.reason],
      ['Result', a.decided_at ? (a.outcome === 'revised' ? 'Decision revised on ' : 'Decision confirmed on ') + longDate(localDate(a.decided_at)) : 'In review']]),
    a.outcome === 'revised' ? decisionTable(a, 'Revised decision by expense category') : null,
    a.outcome === 'revised' ? h('p', {class:'total-line'}, 'Approved after appeal ', h('strong', {}, money(a.total_cents))) : null));
  }
  if (claim.payout) {
    blocks.push(h('section', {class:'block', id:'payout'}, h('h2', {}, 'Payment'), facts([['Amount', money(claim.payout.amount_cents)],
      ['Payment date', longDate(claim.payout.payout_on)], ['Status', claim.payout.payout_state === 'paid' ? 'Paid' : 'Scheduled'],
      ['Paid to', account.payout_account.label + ' ' + account.payout_account.masked_number]])));
  }
  if (status === 'decided' && claim.decision.outcome !== 'approved') {
    const appealError = h('div', {class:'error-slot'}), reason = h('textarea', {name:'appeal-reason', rows:'3', maxlength:'2000', placeholder:'Why should we look at this decision again?'});
    const send = button('Submit appeal', () => act(send, appealError, async () => {
      if (!reason.value.trim()) throw new ToolError('form', 'Tell us why you are appealing.');
      await write('tripmend.claim.appeal', {id:claim.id, reason:reason.value.trim()}); render();
    }), {kind:'btn-primary'});
    blocks.push(h('section', {class:'block', id:'appeal-form'}, h('h2', {}, 'Appeal this decision'),
      h('p', {}, claim.appeal_open ? 'You can appeal once, until ' + longDate(claim.appeal_last_date) + '. Add any new documents first.'
        : 'The appeal period for this decision ended on ' + longDate(claim.appeal_last_date) + '.'),
      claim.appeal_open ? uploader(claim, rules, write, appealError) : null, field('Reason for your appeal', reason), appealError, send));
  }
  const withdrawable = ['draft', 'submitted', 'info_requested', 'under_review'].includes(status);
  const withdraw = withdrawable ? button('Withdraw this claim', async () => {
    if (await confirmDialog('Withdraw claim ' + number(claim.id) + '?', 'A withdrawn claim cannot be reopened. You can start a new claim while the deadline allows.', 'Withdraw claim', 'Keep my claim')) {
      act(withdraw, error, async () => { await write('tripmend.claim.withdraw', {id:claim.id}); render(); });
    }
  }, {kind:'btn-danger'}) : null;
  return page('Claim ' + number(claim.id), h('section', {class:'container page'},
    crumbs(['#/', 'Home'], ['#/claims', 'Claims center'], ['#/claims/' + encodeURIComponent(id), 'Claim ' + number(claim.id)]),
    h('div', {class:'record-head'}, h('div', {},
      h('p', {class:'eyebrow'}, words(CLAIM_TYPES, claim.type)), h('h1', {}, 'Claim ' + number(claim.id)),
      h('p', {class:'badges'}, badge(claimStatus(claim), statusTone(status))),
      facts([['Policy', link('#/policies/' + encodeURIComponent(policy.id), 'Policy ' + number(policy.id) + ' · ' + policy.plan_name)], ['Reason', words(REASONS, claim.reason)],
        claim.incident_at ? ['Incident', when(claim.incident_at)] : ['Delay', when(claim.delay_starts_at) + ' to ' + when(claim.delay_ends_at)],
        ['Travelers', claim.traveler_ids.map(t => travelerName(account, t)).join(', ')], ['Filed', claim.submitted_at ? when(claim.submitted_at) : 'Not submitted yet'],
        ['Submit by', longDate(claim.submit_last_date)], ['Total claimed', money(claim.claimed_cents)]])),
    h('div', {class:'record-side'}, h('h2', {}, 'Status history'), statusHistory(claim))),
    status === 'draft' ? h('div', {class:'notice'}, h('p', {}, 'This claim is a draft and has not been submitted.'),
      link('#/claims/' + encodeURIComponent(id) + '/edit', 'Continue this claim', {class:'btn btn-primary'})) : null,
    ...blocks,
    section('Expenses', table('Expenses', ['Category', 'Traveler', 'Amount', 'Date', 'Document'], claim.lines.map(l => [words(CATEGORIES, l.category),
      travelerName(account, l.traveler_id), money(l.amount_cents), shortDate(l.date), claim.documents.find(d => d.id === l.document_id)?.filename || '—']), 'No expenses entered.')),
    section('Documents', documentsTable(claim, write, error, false)),
    error, withdraw ? h('div', {class:'actions'}, withdraw) : null));
}, 'claims');

// ---------------------------------------------------------------- Start

async function boot() {
  try {
    await connect();
  } catch (error) {
    document.querySelector('#app').replaceChildren(h('main', {class:'container page'}, h('h1', {}, 'Tripmend'),
      h('div', {class:'alert alert-error', role:'alert'}, h('p', {}, error.message))));
    document.querySelector('#app').removeAttribute('aria-busy');
    return;
  }
  buildShell();
  window.addEventListener('hashchange', () => render());
  await render();
}
boot();
