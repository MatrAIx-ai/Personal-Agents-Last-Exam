// Merrowby Passport Agency, the web portal of a fictional passport agency.
// Each page reads the Agent tools through the Host's bridge every time it opens,
// and each action is one Agent tool call, so the page and any MCP client see the
// same state. Nothing is kept in browser storage.
import {el} from '/shared/client.js';

// Words for the App's stored values. The page never shows a status name or a record ID.
const PRODUCT = {book:'Passport book', card:'Passport card', both:'Passport book and card'};
const KIND = {book:'Passport book', card:'Passport card'};
const SERVICE = {routine:'Routine service', expedited:'Expedited service'};
const DELIVERY = {standard:'Standard return delivery', fast:'1–3 day return delivery'};
const FEE = {book:'Passport book', card:'Passport card', expedite:'Expedited service', fast_return:'1–3 day return delivery'};
const APP_STATUS = {draft:'Draft, not submitted', draft_expired:'Draft expired', discarded:'Discarded', submitted:'Received', in_process:'In process',
  action_required:'Action required', approved:'Approved', mailed:'Mailed', completed:'Completed', superseded:'Replaced at an office visit',
  closed_incomplete:'Closed, incomplete'};
const APP_TONE = {draft:'neutral', draft_expired:'warning', discarded:'neutral', submitted:'info', in_process:'info', action_required:'warning',
  approved:'success', mailed:'success', completed:'success', superseded:'neutral', closed_incomplete:'error'};
const DOC_STATUS = {issued:'Issued', cancelled_by_renewal:'Cancelled', reported_lost:'Reported lost', reported_stolen:'Reported stolen'};
const VALIDITY = {valid:'Valid for travel', expired:'Expired', cancelled:'Cancelled', cancelled_unclaimed:'Cancelled, not claimed'};
const VALIDITY_TONE = {valid:'success', expired:'neutral', cancelled:'error', reported:'error', cancelled_unclaimed:'error'};
const SHIPMENT = {in_transit:'In transit', out_for_delivery:'Out for delivery', delivered:'Delivered', returned_to_agency:'Returned to the agency'};
const SHIPMENT_TONE = {in_transit:'info', out_for_delivery:'info', delivered:'success', returned_to_agency:'warning'};
const APPOINTMENT = {booked:'Booked', cancelled:'Cancelled', attended:'Attended', no_show:'Missed'};
const APPOINTMENT_TONE = {booked:'info', cancelled:'neutral', attended:'success', no_show:'warning'};
const ITEM = {photo:'photo', name_document:'name change document'};
const NAME_DOC = {marriage_certificate:'Marriage certificate', divorce_decree:'Divorce decree', court_order:'Court order'};
const OFFICE_SERVICE = {urgent_travel:'Urgent international travel', visa_travel:'Travel that needs a foreign visa'};
const PAYMENT = {submission:'Application fee', upgrade:'Upgrade', counter:'Paid at the office'};
const COUNTRY = {US:'United States', CA:'Canada', MX:'Mexico'};
const STATES = [['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'],
  ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'],
  ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'],
  ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'], ['NH', 'New Hampshire'],
  ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'],
  ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'],
  ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming']];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Navigation. Every page sits in one section, and each section lists its pages on the left.
const PAGES = {
  '#/home':['Passport home', 'Your passports, your application and your appointment at a glance.'],
  '#/documents':['My documents', 'Every passport book and card on file, with its dates and whether it is valid for travel.'],
  '#/card':['Book or card', 'What a passport book and a passport card each cover, and what they cost.'],
  '#/report':['Report lost or stolen', 'Report a passport that is lost or stolen. A report is permanent.'],
  '#/renew':['Renew online', 'Check the conditions, then start, continue or discard your online renewal.'],
  '#/fees':['Fees and eligibility', 'See the fees and check whether you can renew online.'],
  '#/times':['Processing times', 'How long a decision and delivery take for each service.'],
  '#/applications':['Application status', 'Follow your application from receipt to delivery.'],
  '#/notices':['Notices', 'The messages we sent you about your applications and appointments.'],
  '#/account':['Account and address', 'Your name, mailing address, contact email and payment cards.'],
  '#/offices':['Passport offices', 'Where to get an urgent travel appointment, with hours and services.'],
  '#/appointments/new':['Book an urgent appointment', 'Book a visit at a passport office when you travel soon.'],
  '#/appointments':['My appointments', 'See, reschedule or cancel your urgent travel appointment.']
};
const SECTIONS = [
  {key:'passports', label:'My passports', href:'#/documents', pages:['#/documents', '#/card', '#/report']},
  {key:'renew', label:'Renew your passport', href:'#/renew', pages:['#/renew', '#/fees', '#/times']},
  {key:'after', label:'After you apply', href:'#/applications', pages:['#/applications', '#/notices', '#/account']},
  {key:'urgent', label:'Urgent travel', href:'#/offices', pages:['#/offices', '#/appointments/new', '#/appointments']}
];
const NAV = [['#/home', 'Home', 'home'], ...SECTIONS.map(s => [s.href, s.label, s.key])];
const STEPS = [['product', 'Passport and service'], ['name', 'Name and address'], ['travel', 'Travel plans and declarations'], ['photo', 'Photo'],
  ['name-document', 'Name change document'], ['review', 'Review and submit']];

class AppError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const local = message => new AppError('local', message);

// Error text. Each App code has its own sentence; App messages are used only where they state a rule.
const ERRORS = {
  stale_version:'Merrowby changed after this page was opened, so nothing was saved. Reload the latest version; your answers on this page are kept. Then check them and send them again.',
  acknowledgement_required:'Check the box to confirm that you understand your current passport will be cancelled. Nothing was submitted and nothing was charged.',
  photo_missing:'Add a photo before you submit your application. Nothing was submitted.',
  name_document_missing:'The name to print is different from the name on your passport, so a name change document is needed. Add it in step 5. Nothing was submitted.',
  name_document_mismatch:'The names do not match. The former name must be the name on your current passport, and the new name must be the name to print.',
  name_change_not_supported:'A name change needs a marriage certificate, a divorce decree or a court order.',
  card_expired:'That payment card has expired. Choose another card. Nothing was charged.',
  draft_expired:'This draft was not saved in time and has expired. It can only be discarded.',
  application_closed:'This application can no longer be changed here.',
  application_exists:'You already have an application in progress. Continue it, or discard the draft, before you start another.',
  respond_closed:'The deadline to respond has passed, so this application was closed as incomplete. You can start a new renewal.',
  already_expedited:'This application already has expedited service.',
  already_fast_return:'This application already has 1–3 day return delivery.',
  not_available:'1–3 day return delivery is only available when a passport book is ordered.',
  address_locked:'This application has been approved, so its mailing address can no longer be changed. Nothing was changed.',
  remail_window_closed:'The hold on your returned passport has ended, so it can no longer be mailed again. Nothing was changed.',
  slot_after_departure:'The appointment must be before the day you leave. Choose an earlier time. Nothing was booked.',
  slot_taken:'That time is no longer available. Choose another time.',
  appointment_exists:'You already have an urgent appointment. Reschedule or cancel it instead of booking another.',
  office_application_open:'An application taken at a passport office is still in process, so you cannot book another appointment.',
  appointment_closed:'This appointment is no longer booked, so it cannot change.',
  confirmation_required:'Check the box to confirm that you understand this report is permanent. Nothing was reported.',
  not_delivered:'This passport has not been delivered to you yet, so it cannot be reported lost or stolen.',
  already_reported:'This passport was already reported lost or stolen.',
  not_found:'This record does not exist, or it is no longer available.',
  permission_denied:'This action is not allowed for your account in this session.',
  idempotency_conflict:'This form was already sent with different values. Reload the page and try again.',
  invalid_arguments:'Some answers are missing or not in the expected form. Check each answer and try again.',
  invalid_attachment:'That file could not be read as the kind of file it claims to be. A photo must be a JPEG picture. Choose another file. Nothing was uploaded.',
  host:'Merrowby could not complete the request. Try again in a moment.'
};
const HOME_ONLY = 'Your passport is mailed only to an address in the United States. Choose United States as the country.';
const RANGE = 'Choose an end date on or after the start date, and no more than 31 days after it.';
const FIELD_WORDS = {departure_on:'departure date', issued_on:'issue date', missing_on:'date it went missing', destination_country:'destination country',
  name_to_print:'name to print', contact_email:'contact email', mailing_address:'mailing address', postal_code:'ZIP code'};
const isoDates = text => String(text || '').match(/\d{4}-\d{2}-\d{2}/g) || [];
const dollarsIn = text => (String(text || '').match(/\$[\d,]+\.\d{2}/) || [])[0];
// An App message that states a rule is shown with its dates, references and field names in words.
function plain(text) {
  return String(text || '')
    .replace(/\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:\d{2}))?/g, s => s.length > 10 ? fmtWhen(s) : fmtDate(s))
    .replace(/\bap-(e?\d+)\b/g, (_, n) => 'AP-' + n.toUpperCase())
    .replace(/\b(?:doc|apt|sl|of|rp|pay|card|sh|cr)-e?\d+\b/g, 'this record')
    .replace(/\b[a-z]+(?:_[a-z0-9]+)+\b/g, word => FIELD_WORDS[word] || word.replace(/_/g, ' '))
    .replace(/^./, c => c.toUpperCase());
}
function reasonText(code, message) {
  const date = isoDates(message)[0], r = ctx.rules, on = r.online_renewal;
  switch (code) {
    case 'no_book_to_renew': return 'There is no passport book on file to renew.';
    case 'no_card_to_renew': return 'A card can be renewed on its own only if you already have a passport card. A first card can be added together with a book.';
    case 'issued_under_16': return 'Your passport was issued before you were ' + on.min_age_at_issue + ', so it cannot be renewed online.';
    case 'issued_too_long_ago': return 'Your passport was issued more than ' + on.max_years_since_issue + ' years ago' + (date ? '. The last day to renew it online was ' + fmtDate(date) : '') + '.';
    case 'not_in_hand': return 'Your most recent passport must be in your possession.';
    case 'damaged': return 'Your passport must be undamaged, apart from normal wear.';
    case 'reported_lost_or_stolen': return 'Your passport was reported lost or stolen, so it cannot be renewed online. Book an urgent travel appointment instead.';
    case 'declaration_missing': return 'Answer every question about your passport and where you live.';
    case 'lives_abroad': return 'Online renewal is only for people who live in the United States.';
    case 'address_abroad': return 'Your mailing address must be in the United States.';
    case 'travel_too_soon': return 'Your trip is too soon for an online renewal.' + (date ? ' A renewal submitted today needs a departure on or after ' + fmtDate(date) + '.' : '') +
      ' Renew after your trip, or book an urgent travel appointment.';
    case 'fast_return_not_available': return '1–3 day return delivery is only available when a passport book is ordered.';
    default: return plain(message);
  }
}
// not_eligible carries "code: message" pairs, one for each failed condition.
function reasonsFrom(message) {
  const out = [...String(message || '').matchAll(/([a-z][a-z0-9_]*): (.*?)(?= [a-z][a-z0-9_]*: |$)/g)].map(m => reasonText(m[1], m[2]));
  return out.length ? out : [plain(message)];
}
function explain(e, tool = '') {
  const m = e.message, r = ctx.rules;
  switch (e.code) {
    case 'local': return m;
    case 'host': return m || ERRORS.host;
    case 'fee_mismatch': return (tool.endsWith('upgrade') ? 'The amount does not match the cost of the upgrade' : 'The amount you authorized does not match the fee for this application') +
      (dollarsIn(m) ? ', which is ' + dollarsIn(m) : '') + '. Nothing was charged and nothing changed.';
    case 'not_eligible': return tool.endsWith('start') ? 'A renewal cannot be started for this passport:' :
      'This application cannot be submitted online. Nothing was submitted, nothing was charged and your passport was not cancelled:';
    case 'too_late_to_change': return tool.startsWith('merrowby.appointment') ?
      'An appointment can be changed or cancelled only up to ' + plural(r.urgent.change_cutoff_hours, 'hour') + ' before it starts. This appointment can no longer change. Nothing was changed.' :
      'This application has been approved, so its service and delivery can no longer change. Nothing was charged.';
    case 'not_urgent': {
      const d = isoDates(m)[0];
      return 'Your departure is too far away for an urgent appointment.' + (d ? ' Booking for this trip opens on ' + fmtDate(d) + '.' : '') + ' Nothing was booked.';
    }
    case 'invalid_address': return /must be in/.test(m) ? HOME_ONLY :
      'Check the mailing address: it needs a street address, a city, a state, a ZIP code of five digits and a country.';
    case 'invalid_value': if (tool === 'merrowby.slots.search') return RANGE;
      return plain(m) || ERRORS.invalid_arguments;
    case 'photo_invalid': return plain(m) || ERRORS.invalid_arguments;
    default: return ERRORS[e.code] || plain(m) || 'Something went wrong.';
  }
}
// A dialog passes its own reload, which keeps the dialog and its answers open over the redrawn page.
function errorText(e, tool, reload = () => render()) {
  const parts = [el('p', {}, explain(e, tool))];
  tidy(parts[0]);
  if (e.code === 'not_eligible') parts.push(el('ul', {}, reasonsFrom(e.message).map(t => el('li', {}, t))));
  if (e.code === 'stale_version') parts.push(button('Reload the latest version', reload, 'secondary small'));
  return alertBox('error', e.code === 'stale_version' ? 'This page is out of date' : 'There is a problem', ...parts);
}

// Transport. Only the Host's session, discovery and business-call endpoints exist.
let csrf = '', allowed = new Set(), pageVersion = null, busy = false;
const pending = new Map();
async function http(url, body) {
  let r;
  try {
    r = await fetch(url, body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json', 'X-Pale-CSRF':csrf}, body:JSON.stringify(body)});
  } catch {
    throw new AppError('host', 'Merrowby could not be reached. Try again in a moment. Sending the same form again does not repeat a change.');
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

// Dates, times and amounts, written as the agency writes them: "March 3, 2027", "9:00 a.m.", "$246.87".
let ctx = {zone:'UTC', now:new Date().toISOString(), account:null, rules:null, notices:[]};
const formats = new Map();
function parts(iso, zone = ctx.zone) {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'}));
  const p = Object.fromEntries(formats.get(zone).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return {date:p.year + '-' + p.month + '-' + p.day, hour:Number(p.hour), minute:p.minute};
}
const localDate = (iso, zone) => parts(iso, zone).date;
const todayLocal = () => localDate(ctx.now);
const fmtDate = ymd => MONTHS[Number(ymd.slice(5, 7)) - 1] + ' ' + Number(ymd.slice(8, 10)) + ', ' + ymd.slice(0, 4);
const weekday = ymd => WEEKDAYS[(new Date(ymd + 'T00:00:00Z').getUTCDay() + 6) % 7];
const fmtLongDate = ymd => weekday(ymd) + ', ' + fmtDate(ymd);
const clock = (hour, minute) => (hour % 12 || 12) + ':' + minute + (hour < 12 ? ' a.m.' : ' p.m.');
const fmtTime = (iso, zone) => { const p = parts(iso, zone); return clock(p.hour, p.minute); };
const fmtOn = (iso, zone) => fmtDate(localDate(iso, zone));
const fmtWhen = (iso, zone) => fmtOn(iso, zone) + ', ' + fmtTime(iso, zone);
const fmtClock = hhmm => clock(Number(hhmm.slice(0, 2)), hhmm.slice(3, 5));
const fmtMonth = ym => MONTHS[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4);
const money = cents => '$' + (cents / 100).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
// A typed date is used only when it is a real calendar date with a four-digit year.
const isDate = ymd => /^\d{4}-\d{2}-\d{2}$/.test(ymd || '') && !Number.isNaN(Date.parse(ymd + 'T00:00:00Z')) &&
  new Date(ymd + 'T00:00:00Z').toISOString().slice(0, 10) === ymd;
const BAD_DATE = 'Enter the date as month, day and year, with a four-digit year.';
const shiftDate = (ymd, days) => new Date(Date.parse(ymd + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
const plural = (n, word, many = word + 's') => n + ' ' + (n === 1 ? word : many);
const listText = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1);
const weeksText = days => days % 7 === 0 ? plural(days / 7, 'week') + ' (' + days + ' days)' : plural(days, 'day');
const fileSize = n => n < 1024 ? plural(n, 'byte') : (n / 1024).toFixed(1) + ' KB (' + n.toLocaleString('en-US') + ' bytes)';
const appLabel = id => 'Application ' + id.toUpperCase();
const docLabel = doc => KIND[doc.kind] + ' ending in ' + doc.number_last4;
const cardLabel = c => c.label + ' ending in ' + c.masked_number.slice(-4);
const sameName = (a, b) => String(a).trim().replace(/\s+/g, ' ').toLowerCase() === String(b).trim().replace(/\s+/g, ' ').toLowerCase();
const zoneName = zone => (new Intl.DateTimeFormat('en-US', {timeZone:zone, timeZoneName:'longGeneric'}).formatToParts(new Date(ctx.now)).find(p => p.type === 'timeZoneName') || {}).value || zone;
// Amounts are typed as dollars and cents; the tools take whole cents.
function cents(text) {
  const m = String(text).trim().replace(/,/g, '').match(/^\$?\s*(\d+)(?:\.(\d{1,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] || '0').padEnd(2, '0')) : null;
}
const addressLines = a => [a.line1, a.line2, a.city + ', ' + a.state + ' ' + a.postal_code, COUNTRY[a.country] || a.country].filter(Boolean);
const addressBlock = a => el('address', {class:'address'}, addressLines(a).map(line => el('span', {}, line)));
function validityText(doc) {
  if (doc.validity === 'reported') return doc.document_status === 'reported_stolen' ? 'Reported stolen' : 'Reported lost';
  return VALIDITY[doc.validity] || 'Not valid for travel';
}
const validityBadge = doc => badge(validityText(doc), VALIDITY_TONE[doc.validity] || 'neutral');
const appBadge = a => badge(APP_STATUS[a.application_status] || 'Unknown', APP_TONE[a.application_status] || 'neutral');
function sortDocs(list) {
  const rank = d => d.validity === 'valid' ? 0 : 1;
  return list.slice().sort((a, b) => rank(a) - rank(b) || (a.issued_on < b.issued_on ? 1 : a.issued_on > b.issued_on ? -1 : 0));
}
// The open online application comes first; a draft is shown only when nothing was submitted.
function currentApplication(list) {
  const open = list.filter(a => a.open);
  return open.find(a => a.channel === 'online' && !['draft', 'draft_expired'].includes(a.application_status)) ||
    open.find(a => a.channel === 'online') || open.find(a => a.channel === 'office') || null;
}

// Page building blocks.
let uidCounter = 0;
const uid = () => 'm' + (++uidCounter);
function field(label, control, hint) {
  const id = control.id || (control.id = uid());
  const note = hint ? el('span', {class:'hint', id:id + '-hint'}, hint) : null;
  if (note) control.setAttribute('aria-describedby', note.id);
  return el('div', {class:'field'}, el('label', {for:id}, label), note, control);
}
function choices(options, value, {legend, hint, type = 'radio', onchange} = {}) {
  const group = uid();
  const items = options.map(([v, label, note, disabled]) => {
    const input = el('input', {type, name:group, value:v, id:uid(), checked:v === value, disabled:!!disabled});
    if (onchange) input.addEventListener('change', onchange);
    return [input, el('div', {class:'choice'}, input, el('label', {for:input.id}, el('span', {class:'choice-label'}, label), note ? el('span', {class:'hint'}, note) : null))];
  });
  const node = el('fieldset', {class:'fieldset'}, el('legend', {}, legend), hint ? el('span', {class:'hint'}, hint) : null, items.map(x => x[1]));
  return {node, inputs:items.map(x => x[0]), get value() { const hit = items.find(([i]) => i.checked); return hit ? hit[0].value : null; }};
}
function yesNo(value, legend, hint) {
  const c = choices([['yes', 'Yes'], ['no', 'No']], value === true ? 'yes' : value === false ? 'no' : value, {legend, hint});
  c.node.classList.add('inline');
  return Object.defineProperty(c, 'answer', {get:() => c.value === 'yes' ? true : c.value === 'no' ? false : null});
}
const textInput = (value = '', attrs = {}) => el('input', {type:'text', value:value ?? '', ...attrs});
function select(options, value, attrs = {}) {
  const node = el('select', attrs, options.map(([v, label]) => el('option', {value:v}, label)));
  if (value !== undefined && value !== null) node.value = value;
  return node;
}
function summary(rows) {
  return el('dl', {class:'summary'}, rows.filter(Boolean).map(([k, v, action]) =>
    el('div', {class:'summary-row'}, el('dt', {}, k), el('dd', {}, v), action ? el('dd', {class:'summary-action'}, action) : null)));
}
function table(headers, rows, empty, cls = '') {
  if (!rows.length) return el('p', {class:'empty'}, empty);
  return el('div', {class:'table-wrap'}, el('table', {class:'data-table ' + cls},
    el('thead', {}, el('tr', {}, headers.map(h => el('th', {scope:'col'}, h)))),
    el('tbody', {}, rows.map(r => r instanceof Node ? r : el('tr', {}, r.map((c, i) => i === 0 ? el('th', {scope:'row'}, c) : el('td', {}, c)))))));
}
const badge = (text, tone = 'neutral') => el('span', {class:'tag ' + tone}, text);
function alertBox(tone, heading, ...body) {
  return el('div', {class:'alert ' + tone, role:tone === 'error' ? 'alert' : null}, el('div', {class:'alert-body'}, heading ? el('h3', {class:'alert-heading'}, heading) : null, ...body));
}
const section = (id, title, ...children) => el('section', {class:'page-section', id:'section-' + id}, el('h2', {}, title), ...children);
const accordion = (title, ...children) => el('details', {class:'accordion'}, el('summary', {}, title), el('div', {class:'accordion-body'}, ...children));
const button = (label, onclick, cls = 'primary', attrs = {}) => el('button', {type:'button', class:'btn ' + cls, onclick, ...attrs}, label);
const linkButton = (label, href, cls = 'primary') => el('a', {href, class:'btn ' + cls}, label);
const link = (label, href) => el('a', {href}, label);
const para = (...children) => el('p', {}, ...children);
const actions = (...children) => el('div', {class:'actions'}, ...children);
const submit = (label, cls = 'primary') => el('button', {type:'submit', class:'btn ' + cls}, label);
const bullets = items => el('ul', {class:'bullets'}, items.map(t => el('li', {}, t)));
function feeTable(lines, total, firstCard = false) {
  return table(['Item', 'Fee'], [...lines.map(l => [FEE[l.code] + (l.code === 'card' && firstCard ? ', first card' : ''), money(l.amount_cents)]),
    el('tr', {class:'total'}, el('th', {scope:'row'}, 'Total'), el('td', {}, money(total)))], 'No fees.', 'fees');
}
function fileRows(f) {
  return [['File name', f.filename], ['Size', fileSize(f.size)], ['Added', fmtWhen(f.added_at)]];
}
function addressFields(value) {
  const v = value || {line1:'', line2:null, city:'', state:'IL', postal_code:'', country:'US'};
  const line1 = textInput(v.line1, {autocomplete:'address-line1', maxlength:120}), line2 = textInput(v.line2 || '', {autocomplete:'address-line2', maxlength:120});
  const city = textInput(v.city, {autocomplete:'address-level2', maxlength:80});
  const state = select(STATES.some(s => s[0] === v.state) ? STATES : [[v.state, v.state], ...STATES], v.state, {autocomplete:'address-level1'});
  const zip = textInput(v.postal_code, {autocomplete:'postal-code', inputmode:'numeric', maxlength:5, class:'short'});
  const country = select(Object.entries(COUNTRY).concat(COUNTRY[v.country] ? [] : [[v.country, v.country]]), v.country, {autocomplete:'country'});
  const node = el('fieldset', {class:'fieldset address-fields'}, el('legend', {}, 'Mailing address'),
    field('Street address', line1), field('Apartment, suite or unit (optional)', line2), field('City', city),
    el('div', {class:'field-row'}, field('State', state), field('ZIP code', zip, 'Five digits.')), field('Country', country));
  const read = () => ({line1:line1.value.trim(), line2:line2.value.trim() || null, city:city.value.trim(), state:state.value, postal_code:zip.value.trim(), country:country.value});
  // An application's address must be in the United States; the account's may be abroad.
  const problem = homeOnly => {
    const a = read();
    if (!a.line1) return 'Enter the street address.';
    if (!a.city) return 'Enter the city.';
    if (!/^\d{5}$/.test(a.postal_code)) return 'Enter a ZIP code of five digits, for example 60601.';
    return homeOnly && a.country !== 'US' ? HOME_ONLY : null;
  };
  return {node, read, problem};
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sameAddress = (a, b) => JSON.stringify([a.line1, a.line2 || null, a.city, a.state, a.postal_code, a.country]) === JSON.stringify([b.line1, b.line2 || null, b.city, b.state, b.postal_code, b.country]);
function svg(tag, attrs = {}, ...children) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const c of children) n.append(c);
  return n;
}

// A chosen file becomes the same object the tools take; the image size comes from decoding it.
async function fileObject(file) {
  const buffer = await file.arrayBuffer(), bytes = new Uint8Array(buffer);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const extension = file.name.split('.').pop().toLowerCase();
  const mime = file.type || {jpg:'image/jpeg', jpeg:'image/jpeg', pdf:'application/pdf', png:'image/png'}[extension] || 'application/octet-stream';
  const out = {filename:file.name, mime_type:mime, base64:btoa(binary), sha256:Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')};
  if (mime === 'image/jpeg') {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      out.media = {image:{width:image.naturalWidth, height:image.naturalHeight}};
    } catch {
      // A JPEG the browser cannot decode still goes to the App, which checks only its type and size.
    } finally { URL.revokeObjectURL(url); }
  }
  return out;
}
// The chosen picture is previewed from the browser's own copy; no tool returns stored bytes.
function photoInput() {
  const input = el('input', {type:'file', accept:'image/jpeg,.jpg,.jpeg'});
  const preview = el('div', {class:'photo-preview', hidden:true});
  input.addEventListener('change', () => {
    preview.replaceChildren();
    preview.hidden = !input.files.length;
    if (!input.files.length) return;
    const url = URL.createObjectURL(input.files[0]), image = el('img', {alt:'Preview of the chosen photo'});
    image.addEventListener('load', () => URL.revokeObjectURL(url), {once:true});
    image.src = url;
    preview.append(image, el('span', {class:'hint'}, input.files[0].name + ', ' + fileSize(input.files[0].size)));
  });
  return {input, preview};
}

// Shell: agency banner, header, main navigation, page area and footer.
const root = () => document.querySelector('#app');
const content = el('main', {id:'content', class:'content', tabindex:'-1'});
const dialog = el('dialog', {class:'modal'});
// A closed dialog keeps no form, so its fields never mix with the page's own.
dialog.addEventListener('close', () => { if (!dialog.open) dialog.replaceChildren(); });
const navLinks = [];
const noticeCount = el('span', {class:'count'});
const who = el('span', {class:'who'});
const siteAlert = el('div', {class:'site-alert'});
const query = el('input', {type:'search', name:'q', placeholder:'Search Merrowby', 'aria-label':'Search Merrowby', maxlength:100});
let statusArea = el('div');
// The photograph above each related page's card: CC0 photos from Wikimedia Commons, served from gui/public/photos.
const PHOTO = {'#/documents':'documents', '#/card':'card', '#/report':'report', '#/renew':'renew', '#/fees':'fees', '#/times':'times',
  '#/applications':'applications', '#/notices':'notices', '#/account':'account', '#/offices':'offices', '#/appointments/new':'book', '#/appointments':'appointments'};
function wordmark() {
  return el('a', {href:'#/home', class:'brand'}, el('span', {class:'brand-mark', 'aria-hidden':'true'}, el('span', {}, 'M')),
    el('span', {class:'brand-text'}, el('span', {class:'brand-name'}, 'Merrowby'), el('span', {class:'brand-sub'}, 'Passport Agency')));
}
function shell() {
  const nav = el('nav', {class:'main-nav', 'aria-label':'Main'}, el('ul', {}, NAV.map(([href, label, key]) => {
    const a = el('a', {href}, label);
    navLinks.push([a, key]);
    return el('li', {}, a);
  })));
  const search = el('form', {class:'search', role:'search'}, query, el('button', {type:'submit', class:'search-button'}, 'Search'));
  search.addEventListener('submit', event => {
    event.preventDefault();
    navigate('#/search?' + new URLSearchParams({q:query.value.trim()}).toString());
  });
  root().replaceChildren(
    el('a', {href:'#content', class:'skip', onclick:e => { e.preventDefault(); content.focus(); }}, 'Skip to main content'),
    el('div', {class:'gov-banner'}, el('div', {class:'container'}, el('span', {class:'banner-mark', 'aria-hidden':'true'}),
      el('span', {}, 'A portal of the fictional Merrowby Passport Agency. It is not a government website.'))),
    siteAlert,
    el('header', {class:'site-header'}, el('div', {class:'container'}, el('div', {class:'header-inner'}, wordmark(),
      el('div', {class:'header-tools'}, el('div', {class:'utility'}, el('a', {href:'#/notices', class:'utility-link'}, 'Notices', noticeCount),
        el('a', {href:'#/account', class:'utility-link'}, 'Account'), who), search)), nav)),
    content,
    el('footer', {class:'site-footer'},
      el('div', {class:'footer-top'}, el('div', {class:'container footer-grid'},
        el('div', {class:'footer-brand'}, wordmark(), el('p', {}, 'Online passport renewal, application status and urgent travel appointments.')),
        [{label:'Start here', pages:['#/home']}, ...SECTIONS].map(s => el('div', {class:'footer-col'}, el('h2', {}, s.label),
          el('ul', {}, s.pages.map(href => el('li', {}, el('a', {href}, PAGES[href][0])))))))),
      el('div', {class:'footer-bottom'}, el('div', {class:'container'}, el('span', {}, 'Merrowby Passport Agency'),
        el('span', {}, 'The Merrowby Passport Agency is a fictional agency. This is not a government website.')))),
    dialog);
}
// Two standing notices under the official-site strip, written from the published rules.
function alerts() {
  // A first page that fails before the rules arrive keeps the notices empty.
  if (!ctx.rules) return;
  const r = ctx.rules, e = r.estimates;
  siteAlert.replaceChildren(el('div', {class:'container'},
    el('p', {}, el('strong', {}, 'Processing times: '), 'routine service takes up to ' + weeksText(e.routine_days) + ' to a decision, and expedited service up to ' +
      weeksText(e.expedited_days) + '. Mailing takes longer. ', link('See processing times', '#/times')),
    el('p', {}, el('strong', {}, 'Urgent travel: '), 'if you travel within ' + r.urgent.days + ' days, or within ' + r.urgent.visa_days +
      ' days and need a visa, ', link('book an urgent appointment', '#/appointments/new'), ' at a passport office.')));
}
// A second click of a double click must not press the button that a redraw or a dialog has just put
// under the pointer, so new submit buttons take a click only after a short pause.
function arm(scope) {
  const buttons = [...scope.querySelectorAll('button[type=submit]:not(:disabled)')];
  for (const b of buttons) { b.disabled = true; b.classList.add('arming'); }
  setTimeout(() => { for (const b of buttons) { b.disabled = false; b.classList.remove('arming'); } }, 900);
}
// Times end in "a.m." or "p.m.", so a sentence that ends with a time must not gain a second full stop.
function tidy(node) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    t.nodeValue = t.nodeValue.replace(/([ap]\.m\.)\./g, '$1');
    if (/[ap]\.m\.$/.test(t.nodeValue) && texts[i + 1] && texts[i + 1].nodeValue.startsWith('.')) texts[i + 1].nodeValue = texts[i + 1].nodeValue.slice(1);
  }
  return node;
}

// Routing. The hash holds the page and its choices, so reload, back, forward and a direct visit agree.
function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/home';
  const [path, query = ''] = raw.split('?');
  return {path, params:new URLSearchParams(query)};
}
const ROUTES = [
  [/^\/home$/, homePage],
  [/^\/documents$/, documentsPage],
  [/^\/card$/, cardPage],
  [/^\/fees$/, feesPage],
  [/^\/times$/, timesPage],
  [/^\/renew$/, renewPage],
  [/^\/renew\/([^/]+)\/([a-z-]+)$/, renewalPage],
  [/^\/applications$/, applicationsPage],
  [/^\/applications\/([^/]+)$/, statusPage],
  [/^\/account$/, accountPage],
  [/^\/offices$/, officesPage],
  [/^\/offices\/([^/]+)$/, officePage],
  [/^\/appointments\/new$/, bookPage],
  [/^\/appointments$/, appointmentsPage],
  [/^\/report$/, reportPage],
  [/^\/notices$/, noticesPage],
  [/^\/search$/, searchPage]
];
// flash is the confirmation of the last save: its text, and the section it belongs in (none puts it at the top).
let ticket = 0, flash = null, lastClicked = null;
function navigate(hash, message) {
  flash = message ? {text:message} : null;
  if (location.hash === hash) render(); else location.hash = hash;
}
// Back and Forward return to where a page was left; a new page starts at the top. Each history entry
// carries a key, and the place is kept in memory under it.
history.scrollRestoration = 'manual';
const places = new Map();
window.addEventListener('scroll', () => { if (history.state?.k) places.set(history.state.k, scrollY); }, {passive:true});
document.addEventListener('click', event => { lastClicked = event.target; }, true);
// Typed answers not yet saved, by page address and field. A redraw, a reload after a stale page and a
// visit to another page and back all keep them. They are kept in memory only, never in browser storage.
const drafts = new Map();
let formCount = new Map();
async function render() {
  const mine = ++ticket, {path, params} = parseHash();
  const revisit = Boolean(history.state?.k);
  if (!revisit) history.replaceState({k:crypto.randomUUID()}, '');
  const place = revisit ? places.get(history.state.k) : undefined;
  root().setAttribute('aria-busy', 'true');
  const rd = reader();
  formCount = new Map();
  try {
    const [tools, account, rules, outbound] = await Promise.all([http('/api/tools'), rd('merrowby.account.get'), rd('merrowby.rules.get'), rd('merrowby.outbound')]);
    allowed = new Set(tools.tools.map(t => t.name));
    ctx = {zone:account.account.time_zone, now:account.now, account:account.account, rules:rules.rules, notices:outbound.notices};
    const route = ROUTES.find(([pattern]) => pattern.test(path));
    const page = route ? await route[1](params, path.match(route[0]), rd) : notFound();
    if (mine !== ticket) return;
    pageVersion = rd.version;
    if (path === '/search') query.value = params.get('q') || ''; else if (!revisit) query.value = '';
    draw(page);
    window.scrollTo(0, place || 0);
    if (flash) {
      showConfirmation(flash);
      flash = null;
    } else {
      const focus = page.focus && content.querySelector(page.focus);
      if (focus) focus.scrollIntoView({block:'start'});
    }
  } catch (error) {
    if (mine !== ticket) return;
    pageVersion = null;
    draw({title:'This page could not be opened', body:[problem(error)]});
  } finally {
    if (mine === ticket) root().setAttribute('aria-busy', 'false');
  }
}
// The confirmation goes at the top of the section the saved form was in, and takes the keyboard focus,
// so the page does not jump; when that section is gone it goes at the top of the page.
function showConfirmation({text, anchor}) {
  const note = tidy(alertBox('success', null, el('p', {}, text)));
  note.setAttribute('tabindex', '-1');
  const holder = anchor ? document.getElementById(anchor) : null;
  if (holder && content.contains(holder)) {
    note.setAttribute('role', 'status');
    const heading = holder.querySelector(':scope > h2');
    if (heading) heading.after(note); else holder.prepend(note);
    note.focus({preventScroll:true});
    const box = note.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) note.scrollIntoView({block:'center'});
  } else {
    statusArea.append(note);
    window.scrollTo(0, 0);
    note.focus({preventScroll:true});
  }
}
function draw(page) {
  document.title = page.title + ' | Merrowby Passport Agency';
  alerts();
  for (const [a, key] of navLinks) {
    if (key === (page.section || (page.landing ? 'home' : null))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  noticeCount.textContent = String(ctx.notices.length);
  noticeCount.setAttribute('aria-label', plural(ctx.notices.length, 'notice'));
  who.replaceChildren(el('span', {}, 'Signed in as '), el('strong', {}, ctx.account ? ctx.account.full_name : 'nobody'),
    el('span', {class:'who-date'}, ctx.account ? fmtOn(ctx.now) : ''));
  const sec = SECTIONS.find(s => s.key === page.section);
  const trail = [['Home', '#/home'], ...(sec ? [[sec.label, sec.href]] : []), ...(page.crumbs || []), ...(page.landing ? [] : [[page.title, null]])];
  const crumbs = el('div', {class:'crumb-band'}, el('div', {class:'container'}, el('nav', {class:'crumbs', 'aria-label':'Breadcrumb'}, el('ol', {}, trail.map(([label, href], i) =>
    el('li', {}, href && i < trail.length - 1 ? el('a', {href}, label) : el('span', {'aria-current':'page'}, label)))))));
  statusArea = el('div', {class:'status-area', role:'status', 'aria-live':'polite'});
  const body = el('div', {class:'page-body'}, page.body);
  const related = page.related?.length ? el('section', {class:'related'}, el('h2', {}, 'Related information'),
    el('div', {class:'card-row'}, page.related.map(href => el('a', {href, class:'related-card'}, el('img', {class:'related-photo', src:'/photos/' + PHOTO[href] + '.jpg', alt:''}),
      el('span', {class:'related-title'}, PAGES[href][0]), el('span', {class:'related-text'}, PAGES[href][1]))))) : null;
  if (page.landing) {
    content.replaceChildren(el('div', {class:'landing'}, crumbs, page.hero, el('div', {class:'container landing-body'}, statusArea, body, related)));
    tidy(content);
    arm(content);
    return;
  }
  const sections = [...body.querySelectorAll(':scope > section.page-section')];
  const here = location.hash;
  const toc = page.toc !== false && sections.length > 2 ? el('aside', {class:'toc-col'}, el('nav', {class:'toc', 'aria-label':'On this page'}, el('h2', {}, 'On this page'),
    el('ul', {}, sections.map(s => el('li', {}, el('a', {href:here, onclick:e => { e.preventDefault(); s.scrollIntoView({block:'start'}); }}, s.querySelector('h2').textContent)))))) : null;
  const side = sec && page.side !== false ? el('nav', {class:'side-nav', 'aria-label':'In this section'},
    el('a', {href:sec.href, class:'side-title'}, sec.label),
    el('ul', {}, sec.pages.map(href => el('li', {class:href === page.current ? 'current' : null},
      el('a', {href, 'aria-current':href === page.current ? 'page' : null}, PAGES[href][0]), href === page.current ? page.subnav : null)))) : null;
  content.replaceChildren(crumbs, el('div', {class:'container'}, el('div', {class:'page-grid' + (side ? ' has-side' : '') + (toc ? ' has-toc' : '')}, side,
    el('div', {class:'content-col'}, el('header', {class:'page-head'}, page.kicker ? el('p', {class:'kicker'}, page.kicker) : null,
      el('h1', {class:'page-title'}, page.title), page.lead ? el('p', {class:'lead'}, page.lead) : null), statusArea, body, related), toc)));
  tidy(content);
  arm(content);
}
function problem(error) {
  const missing = error.code === 'not_found';
  return el('div', {class:'problem'}, alertBox('error', missing ? 'We could not find that record' : 'Something went wrong', el('p', {}, explain(error))),
    actions(button('Try again', () => render(), 'secondary'), linkButton('Go to passport home', '#/home')));
}
function notFound() {
  return {title:'Page not found', body:[alertBox('warning', 'There is no page at this address', para('Use the navigation above to open a page.')), actions(linkButton('Go to passport home', '#/home'))]};
}

// Forms. An inline form sends the version of the page it is on, shows its error in place
// and leaves the page as it was; a dialog keeps the version seen when it opened.
// A control's name in the drafts: its group's legend for a radio button, otherwise its label.
function controlKey(form, input) {
  if (input.type === 'radio') return 'radio:' + (input.closest('fieldset')?.querySelector('legend')?.textContent || input.name);
  const label = input.id ? form.querySelector('label[for="' + input.id + '"]') : null;
  return (label ? label.textContent : input.type) + ':' + input.type;
}
function keepAnswers(form, key) {
  let saved = drafts.get(key) || {};
  // A choice named in the page address wins. A draft that chose something else there is dropped
  // whole, so its other answers are never sent with the choice the address names.
  for (const input of form.querySelectorAll('fieldset[data-from-address] input:checked')) {
    const k = controlKey(form, input);
    if (k in saved && saved[k] !== input.value) { drafts.delete(key); saved = {}; }
  }
  for (const input of form.querySelectorAll('input, select, textarea')) {
    const k = controlKey(form, input);
    if (!(k in saved)) continue;
    const v = saved[k];
    if (input.type === 'radio') { if (input.value !== v || input.disabled) continue; input.checked = true; }
    else if (input.type === 'checkbox') input.checked = v;
    else if (input.type === 'file') { const files = new DataTransfer(); v.forEach(f => files.items.add(f)); input.files = files.files; }
    else input.value = v;
    // The page's own listeners show conditional questions and the photo preview for the restored answer.
    input.dispatchEvent(new Event('change'));
  }
  const store = event => {
    const input = event.target;
    if (!input.matches('input, select, textarea') || (input.type === 'radio' && !input.checked)) return;
    const value = input.type === 'checkbox' ? input.checked : input.type === 'file' ? [...input.files] : input.value;
    drafts.set(key, {...(drafts.get(key) || {}), [controlKey(form, input)]:value});
  };
  form.addEventListener('input', store);
  form.addEventListener('change', store);
}
// keep is false for a form whose answers live in the page address, as the booking steps' do.
function wire(form, tool, run, {keep = true} = {}) {
  const error = el('div', {class:'form-error'});
  (form.querySelector(':scope > .actions') || form.lastChild)?.before(error);
  // The address's query is part of the key, so a report opened for one passport keeps its own draft.
  const {path, params} = parseHash(), n = formCount.get(tool) || 0, key = path + '?' + params + '|' + tool + '#' + n;
  formCount.set(tool, n + 1);
  if (keep) keepAnswers(form, key);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const sender = event.submitter || form.querySelector('[type=submit]');
    if (sender) sender.disabled = true;
    root().setAttribute('aria-busy', 'true');
    error.replaceChildren();
    try {
      const done = await run(pageVersion) || {};
      busy = false;
      drafts.delete(key);
      if (done.to) navigate(done.to, done.message);
      else { flash = done.message ? {text:done.message, anchor:form.closest('section.page-section')?.id} : null; await render(); }
    } catch (e) {
      busy = false;
      root().setAttribute('aria-busy', 'false');
      error.replaceChildren(errorText(e, tool));
      error.scrollIntoView({block:'center'});
    } finally { if (sender) sender.disabled = false; }
  });
  return error;
}
function openDialog({title, intro, body = [], submitLabel, tone = 'primary', dismiss = 'Cancel', tool, onSubmit}) {
  const anchor = lastClicked?.closest?.('section.page-section')?.id;
  let version = pageVersion;
  const error = el('div', {class:'form-error'});
  const send = el('button', {type:'submit', class:'btn ' + tone}, submitLabel);
  const form = el('form', {class:'dialog-form', novalidate:true},
    el('header', {}, el('h2', {id:'dialog-title'}, title), intro ? el('p', {}, intro) : null),
    el('div', {class:'dialog-body'}, body), error,
    el('footer', {}, send, el('button', {type:'button', class:'btn secondary', onclick:() => dialog.close()}, dismiss)));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    send.disabled = true;
    // The page counts as busy from the click until it has redrawn, so assistive technology
    // and browser tests do not read the old page in between.
    root().setAttribute('aria-busy', 'true');
    error.replaceChildren();
    try {
      const done = await onSubmit(version) || {};
      busy = false;
      dialog.close();
      if (done.to) navigate(done.to, done.message); else { flash = done.message ? {text:done.message, anchor} : null; await render(); }
    } catch (e) {
      busy = false;
      root().setAttribute('aria-busy', 'false');
      // The page behind is redrawn and the dialog keeps its answers, now sent with the latest version.
      error.replaceChildren(errorText(e, tool, async () => {
        await render();
        version = pageVersion;
        error.replaceChildren(alertBox('info', null, para('The page now shows the latest version, and your answers are kept. Check them, then send them again.')));
      }));
    } finally { send.disabled = false; }
  });
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.replaceChildren(tidy(form));
  dialog.showModal();
  arm(form);
  form.querySelector('input:not([disabled]),select,textarea')?.focus();
}

// Home: the agency's landing page with the applicant's own passports, application and appointment.
async function homePage(params, m, rd) {
  const [docs, apps, appts] = await Promise.all([rd('merrowby.documents.list'), rd('merrowby.applications.list'), rd('merrowby.appointments.list')]);
  const r = ctx.rules, documents = sortDocs(docs.documents), open = currentApplication(apps.applications);
  const appt = appts.appointments.find(a => a.appointment_status === 'booked');
  const tasks = [
    ['#/renew', 'Renew online', 'Renew an adult passport book or card online when it meets the conditions.', 'renew'],
    ['#/applications', 'Check application status', 'Follow your application from receipt to delivery.', 'status'],
    ['#/appointments/new', 'Get a passport fast', 'Book an urgent appointment when you travel within ' + r.urgent.days + ' days, or ' + r.urgent.visa_days + ' days if you need a visa.', 'fast'],
    ['#/report', 'Report lost or stolen', 'Report a passport you no longer have. A report cannot be undone.', 'report'],
    ['#/fees', 'Fees and eligibility', 'See what a renewal costs and check whether you can renew online.', 'fees'],
    ['#/times', 'Processing times', 'How long a decision and delivery take for each service.', 'times'],
    ['#/card', 'Book or card', 'Compare a passport book with a passport card before you choose.', 'card'],
    ['#/offices', 'Find a passport office', 'Offices, hours and services for urgent travel appointments.', 'office']];
  const hero = el('section', {class:'hero'}, el('div', {class:'container hero-inner'},
    el('div', {class:'hero-text'}, el('h1', {class:'page-title'}, 'Passports'),
      el('p', {class:'lead'}, 'Renew your passport online, follow your application to your door, and get an urgent appointment when you travel soon.')),
    el('div', {class:'hero-panel'}, el('h2', {}, 'Traveling within ' + r.urgent.days + ' days?'),
      el('p', {}, 'Book an urgent appointment at a passport office, or within ' + r.urgent.visa_days + ' days if you need a visa first.'),
      linkButton('Book an urgent appointment', '#/appointments/new', 'light'))));
  const taskGrid = section('tasks', 'What do you need to do?', el('div', {class:'task-grid'}, tasks.map(([href, title, text, icon]) =>
    el('a', {href, class:'task-card'}, el('span', {class:'task-icon icon-' + icon, 'aria-hidden':'true'}), el('span', {class:'task-title'}, title), el('span', {class:'task-text'}, text)))));
  const passports = section('passports', 'Your passports', table(['Passport', 'Name printed', 'Expires', 'For travel'],
    documents.map(d => [docLabel(d), d.printed_name, fmtDate(d.expires_on), validityBadge(d)]), 'You have no passport on file.'), para(link('See all your documents', '#/documents')));
  let application;
  if (!open) application = [para('You have no application in progress.'), para(link('Renew your passport online', '#/renew'))];
  else {
    const draft = ['draft', 'draft_expired'].includes(open.application_status);
    application = [el('p', {class:'panel-title'}, appLabel(open.id), ' ', appBadge(open)), para(PRODUCT[open.product] + (open.channel === 'office' ? ', taken at a passport office' : ', online renewal')),
      draft ? null : stages(open, true),
      open.estimates ? para('Estimated decision by ' + fmtDate(open.estimates.estimated_decision_on) + '.') : null,
      para(draft ? link('Continue your renewal', '#/renew') : link('View application status', '#/applications/' + encodeURIComponent(open.id)))];
  }
  const appointment = appt ? [el('p', {class:'panel-title'}, fmtLongDate(localDate(appt.starts_at)) + ', ' + fmtTime(appt.starts_at)), para(appt.office_name),
    para(link('Manage your appointment', '#/appointments'))] : [para('You have no urgent travel appointment.'), para(link('Book an urgent appointment', '#/appointments/new'))];
  return {title:'Passports', landing:true, hero, related:['#/times', '#/fees', '#/offices'],
    body:[taskGrid, el('div', {class:'home-grid'}, passports, el('div', {class:'home-side'},
      el('section', {class:'panel page-section', id:'section-application'}, el('h2', {}, 'Your application'), application),
      el('section', {class:'panel page-section', id:'section-appointment'}, el('h2', {}, 'Your appointment'), appointment)))]};
}

// My documents.
function shipmentText(doc) {
  const s = doc.shipment;
  if (!s) return 'No';
  if (s.status === 'returned_to_agency') return 'No. It was returned to the agency' + (doc.hold_ends_at ? ', which holds it until ' + fmtWhen(doc.hold_ends_at) : '') + '.';
  return 'Not yet. Mailed with ' + s.carrier + ' on ' + fmtOn(s.mailed_at) + ', tracking number ending in ' + s.tracking_last4 + ', expected by ' + fmtDate(s.expected_on) + '.';
}
function docCard(doc) {
  const coverage = doc.kind === 'book' ? 'International travel by air, land and sea.' :
    'Land and sea crossings from ' + listText(doc.card_regions) + '. Never valid for international flights.';
  let status = DOC_STATUS[doc.document_status];
  if (doc.cancelled_at) status += ' on ' + fmtOn(doc.cancelled_at) + (doc.cancelled_by_application_id ? ', when ' + appLabel(doc.cancelled_by_application_id) + ' was ' +
    (doc.cancelled_by_application_id.includes('-e') ? 'taken at a passport office' : 'submitted') : '');
  const renewable = doc.document_status === 'issued' ? [doc.renewable_online_until >= todayLocal() ? 'Renew online by' : 'Online renewal',
    doc.renewable_online_until >= todayLocal() ? fmtDate(doc.renewable_online_until) : 'No longer possible. The last day was ' + fmtDate(doc.renewable_online_until) + '.'] : null;
  const reportable = doc.in_hand && !doc.document_status.startsWith('reported_');
  return el('article', {class:'doc-card'}, el('header', {}, el('h3', {}, docLabel(doc)), validityBadge(doc)),
    summary([['Name printed', doc.printed_name], ['Issued', fmtDate(doc.issued_on)], ['Expires', fmtDate(doc.expires_on)], ['Status', status],
      ['Valid for travel', doc.validity === 'valid' ? 'Yes' : 'No. ' + validityText(doc) + '.'],
      ['In your hands', doc.in_hand ? 'Yes, since ' + fmtOn(doc.in_hand_from) : shipmentText(doc)], ['Covers', coverage], renewable]),
    reportable ? el('p', {class:'doc-actions'}, link('Report this ' + doc.kind + ' lost or stolen', '#/report?document=' + encodeURIComponent(doc.id))) : null);
}
async function documentsPage(params, m, rd) {
  const list = sortDocs((await rd('merrowby.documents.list')).documents);
  const books = list.filter(d => d.kind === 'book'), cards = list.filter(d => d.kind === 'card');
  return {title:'My documents', section:'passports', current:'#/documents', related:['#/report', '#/renew', '#/card'],
    lead:'Every passport book and card on file, newest first. A passport is valid for travel only while it is unexpired, not cancelled and not reported lost or stolen.',
    body:[
      section('books', 'Passport books', books.length ? books.map(docCard) : para('You have no passport book on file.')),
      section('cards', 'Passport cards', cards.length ? cards.map(docCard) :
        para('You have no passport card. You can add a first card when you renew your passport book. ', link('Compare a book and a card', '#/card'))),
      section('meaning', 'What the statuses mean',
        accordion('Valid for travel', para('The passport is unexpired, was not cancelled and was not reported lost or stolen.')),
        accordion('Cancelled', para('Submitting an online renewal cancels the passport it replaces at that moment, even if the application is later closed. A visit to a passport office cancels a valid book in the same way.')),
        accordion('Reported lost or stolen', para('A report is permanent. The passport stays invalid for travel even if it is found later.')),
        accordion('In your hands', para('A new passport is in your hands from the moment the carrier records it as delivered. Until then it cannot be reported lost or stolen.')))]};
}

// Book or card.
async function cardPage(params, m, rd) {
  const docs = (await rd('merrowby.documents.list')).documents, r = ctx.rules, f = r.fees_cents;
  const cards = sortDocs(docs.filter(d => d.kind === 'card'));
  const row = (label, book, card) => el('tr', {}, el('th', {scope:'row'}, label), el('td', {}, book), el('td', {}, card));
  const compare = table(['', 'Passport book', 'Passport card'], [
    row('What it is for', 'International travel by air, land and sea', 'Land and sea crossings from ' + listText(r.card_regions)),
    row('International flights', 'Valid', 'Never valid'),
    row('Adult renewal fee', money(f.book), money(f.card)),
    row('Valid for', plural(r.validity_years, 'year') + ' less one day', plural(r.validity_years, 'year') + ' less one day'),
    row('Return delivery', 'Standard post, or 1–3 day delivery for ' + money(f.fast_return), 'Always standard post'),
    row('Renewing online', 'When it meets the conditions for online renewal', 'Only if you already have a card. A first card can be added together with a book.')], '', 'compare');
  return {title:'Book or card', section:'passports', current:'#/card', related:['#/fees', '#/renew', '#/documents'],
    lead:'A passport book is for any international travel. A passport card is a cheaper, wallet-sized card for land and sea crossings to nearby regions only.',
    body:[
      section('compare', 'Compare the book and the card', compare),
      section('regions', 'Where a passport card is valid', bullets(r.card_regions.map(x => x[0].toUpperCase() + x.slice(1))),
        alertBox('warning', 'A passport card is never valid for international flights', para('To fly to another country, or to fly home from one, you need a passport book.'))),
      section('yours', 'Your passport card', cards.length ? cards.map(docCard) :
        para('You do not have a passport card. You can add a first card when you renew your passport book: choose "Passport book and card" when you start your renewal.')),
      section('questions', 'Questions about the card',
        accordion('Can I fly with a passport card?', para('No. A card is valid only for crossing by land or sea from ' + listText(r.card_regions) + '.')),
        accordion('Can I renew only my card?', para('Yes, if you already have a passport card that meets the conditions for online renewal. A first card can only be added together with a book.')),
        accordion('How is a card mailed?', para('Cards always travel by standard post, even when you pay for 1–3 day delivery of a book. A book and a card are mailed separately.')),
        accordion('What does a book and a card cost together?', para('A renewal of a book with a first card costs ' + money(f.book + f.card) + '. Expedited service adds ' + money(f.expedite) + ' to the application.'))),
      section('start', 'Ready to renew?', para('Check your eligibility and fee first, then start your renewal online.'),
        actions(linkButton('Check eligibility and fees', '#/fees', 'secondary'), linkButton('Renew online', '#/renew')))]};
}

// Fees and eligibility. The calculator's answers live in the address, so a reload shows the same result.
async function feesPage(params, m, rd) {
  const r = ctx.rules, f = r.fees_cents, v = key => params.get(key);
  const docs = (await rd('merrowby.documents.list')).documents;
  let result = null;
  if (params.has('product')) {
    const declarations = {};
    for (const [key, name] of [['inhand', 'passport_in_hand'], ['undamaged', 'passport_undamaged'], ['home', 'lives_in_home_country']]) {
      if (['yes', 'no'].includes(v(key))) declarations[name] = v(key) === 'yes';
    }
    const args = {product:v('product'), service:v('service') || 'routine', return_delivery:v('delivery') || 'standard', declarations,
      departure_on:v('travel') === 'yes' ? v('departure') || null : null, visa_needed:v('travel') === 'yes' && v('visa') === 'yes'};
    if (v('travel') === 'yes' && !v('departure')) result = {args, error:local('Enter the date of your next international departure, or answer "No" to the travel question.')};
    else if (v('travel') === 'yes' && !isDate(v('departure'))) result = {args, error:local(BAD_DATE)};
    else {
      try { result = {args, check:await rd('merrowby.eligibility.check', args)}; } catch (e) { if (e.code === 'host') throw e; result = {args, error:e}; }
    }
  }
  const product = choices([['book', 'Passport book', money(f.book)], ['card', 'Passport card', money(f.card) + '. Only if you already have a card.'],
    ['both', 'Passport book and card', money(f.book + f.card)]], v('product') || 'book', {legend:'What do you want to renew?'});
  const service = choices([['routine', 'Routine service', 'No extra fee'], ['expedited', 'Expedited service', 'Adds ' + money(f.expedite)]], v('service') || 'routine', {legend:'How fast do you need it?'});
  const delivery = choices([['standard', 'Standard return delivery', 'No extra fee'], ['fast', '1–3 day return delivery', 'Adds ' + money(f.fast_return) + '. For a book only.']],
    v('delivery') || 'standard', {legend:'How should we return your passport?'});
  const inHand = yesNo(v('inhand'), 'Is your most recent passport in your possession?');
  const undamaged = yesNo(v('undamaged'), 'Is it undamaged, apart from normal wear?');
  const home = yesNo(v('home'), 'Do you live in the United States?');
  const travel = yesNo(v('travel') || 'no', 'Do you have international travel planned?');
  const departure = el('input', {type:'date', value:v('departure') || '', min:todayLocal()});
  const visa = yesNo(v('visa') || 'no', 'Do you need a visa for that trip?');
  const tripFields = el('div', {class:'conditional'}, field('Date of your next international departure', departure, 'The day you leave the country.'), visa.node);
  const sync = () => { tripFields.hidden = travel.value !== 'yes'; };
  travel.inputs.forEach(i => i.addEventListener('change', sync));
  sync();
  const form = el('form', {class:'form calculator', novalidate:true}, product.node, service.node, delivery.node,
    el('fieldset', {class:'fieldset group'}, el('legend', {}, 'About you and your passport'), inHand.node, undamaged.node, home.node), travel.node, tripFields,
    actions(submit('Check eligibility and fee')));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const q = new URLSearchParams({product:product.value, service:service.value, delivery:delivery.value});
    for (const [key, c] of [['inhand', inHand], ['undamaged', undamaged], ['home', home], ['travel', travel]]) if (c.value) q.set(key, c.value);
    if (travel.value === 'yes') { if (departure.value) q.set('departure', departure.value); q.set('visa', visa.value || 'no'); }
    navigate('#/fees?' + q.toString());
  });
  const examples = [['A routine book renewal', f.book], ['A book and a first card, routine', f.book + f.card],
    ['A book and a first card, expedited, with 1–3 day delivery of the book', f.book + f.card + f.expedite + f.fast_return]];
  const body = [
    section('fees', 'Renewal fees', para('Adult renewal fees. Fees are paid by card when you submit, and no fee is refunded.'),
      table(['Item', 'Fee'], [['Passport book', money(f.book)], ['Passport card', money(f.card)], ['Expedited service, per application', money(f.expedite)],
        ['1–3 day return delivery, book only', money(f.fast_return)]], '', 'fees'),
      accordion('Examples', table(['Renewal', 'Total'], examples.map(([label, amount]) => [label, money(amount)]), ''))),
    section('check', 'Check your eligibility and fee', para('Answer the questions to see whether you can renew online today, what it costs, when to expect your passport and which passport submitting would cancel. Nothing is saved.'), form)];
  if (result) body.push(section('result', 'Your result', checkResult(result, docs)));
  body.push(section('help', 'About these answers',
    accordion('Why does my travel date matter?', para('An online renewal needs ' + r.online_renewal.min_days_to_departure + ' days or more between the day you submit and your next international departure, because your current passport is cancelled when you submit.')),
    accordion('What if I need my passport sooner?', para('Book an urgent travel appointment at a passport office when you travel within ' + r.urgent.days + ' days, or within ' + r.urgent.visa_days + ' days if you need a visa first. ', link('See passport offices', '#/offices')))));
  return {title:'Fees and eligibility', section:'renew', current:'#/fees', related:['#/times', '#/renew', '#/card'], focus:result ? '#section-result' : null,
    lead:'What an adult renewal costs, and a check of whether you can renew online with your answers. The check uses the agency\'s published rules and the passports on file.', body};
}
function checkResult(result, docs) {
  if (result.error) return alertBox('error', 'We could not check these answers', el('p', {}, explain(result.error, 'merrowby.eligibility.check')));
  const c = result.check, a = result.args;
  const head = c.eligible ? alertBox('success', 'You can renew online', para('Your answers meet every condition for an online renewal of a ' + PRODUCT[a.product].toLowerCase() + ' today.')) :
    alertBox('error', 'You cannot renew online with these answers', para('These conditions are not met:'), bullets(c.failed.map(x => reasonText(x.code, x.message))));
  const cancels = c.cancels_document_ids.map(id => docs.find(d => d.id === id)).filter(Boolean);
  const urgent = c.urgent_bookable_from ? para(c.urgent_bookable_from <= todayLocal() ? 'If you cannot wait, you can book an urgent travel appointment now. ' :
    'If you cannot wait, you can book an urgent travel appointment from ' + fmtDate(c.urgent_bookable_from) + '. ',
    link('Book an urgent appointment', '#/appointments/new?' + new URLSearchParams({departure:a.departure_on, visa:a.visa_needed ? 'yes' : 'no'}).toString())) : null;
  return el('div', {class:'check-result'}, head,
    el('h3', {}, 'Fees'), feeTable(c.fee_lines, c.total_cents, c.first_card),
    el('h3', {}, 'Estimated dates'), summary([['Decision', fmtDate(c.estimated_decision_on)],
      ...Object.entries(c.estimated_delivery_by_kind).map(([k, d]) => ['Delivery of the ' + KIND[k].toLowerCase(), fmtDate(d)])]),
    el('h3', {}, 'Your current passport'), cancels.length ? alertBox('warning', 'Submitting would cancel your current passport',
      para('If you submit a renewal with these choices today, we cancel your ' + listText(cancels.map(x => docLabel(x).toLowerCase())) + ' at once. You cannot use it for travel after that.')) :
      para('Submitting with these choices would not cancel any passport.'),
    urgent ? el('h3', {}, 'Urgent travel') : null, urgent);
}

// Processing times.
async function timesPage(params, m, rd) {
  const apps = (await rd('merrowby.applications.list')).applications, r = ctx.rules, e = r.estimates, f = r.fees_cents, today = todayLocal();
  const open = currentApplication(apps);
  const yours = open && open.estimates ? [para(appLabel(open.id) + ', ' + PRODUCT[open.product].toLowerCase() + ', ' + SERVICE[open.service].toLowerCase() + '. Its status is ' + APP_STATUS[open.application_status].toLowerCase() + '.'),
    summary([['Estimated decision', fmtDate(open.estimates.estimated_decision_on)],
      ...Object.entries(open.estimates.estimated_delivery_by_kind).map(([k, d]) => ['Estimated delivery of the ' + KIND[k].toLowerCase(), fmtDate(d)])]),
    para(link('View application status', '#/applications/' + encodeURIComponent(open.id)))] :
    [para('You have no application in progress, so there are no dates to show. ', link('Renew online', '#/renew'))];
  const decision = shiftDate(today, e.routine_days);
  return {title:'Processing times', section:'renew', current:'#/times', related:['#/fees', '#/applications', '#/appointments/new'],
    lead:'Processing times start the day we receive your application and do not include mailing. They are estimates; your application status shows the actual dates.',
    body:[
      section('decision', 'Time to a decision', table(['Service', 'Time to a decision', 'Fee'], [
        ['Routine service', 'Up to ' + weeksText(e.routine_days), 'Included'], ['Expedited service', 'Up to ' + weeksText(e.expedited_days), money(f.expedite) + ' more']], '')),
      section('delivery', 'Time to receive your passport', table(['Return delivery', 'After we mail it', 'Fee'], [
        ['Standard post', 'Up to ' + weeksText(e.standard_delivery_days), 'Included'], ['1–3 day delivery, book only', 'Up to ' + plural(e.fast_delivery_days, 'day'), money(f.fast_return) + ' more']], ''),
        para('A book and a card are mailed separately. A card always travels by standard post.')),
      section('corrections', 'If we need more from you', para('If we ask for a new photo or a name change document, the days until you send it are added to your estimate. You have ' +
        r.correction_response_days + ' days to respond. After the deadline the application is closed as incomplete, and the passport cancelled when you applied stays cancelled.')),
      section('yours', 'Your application', yours),
      section('how', 'How we estimate dates',
        accordion('An example', para('A routine renewal submitted today, ' + fmtDate(today) + ', has an estimated decision by ' + fmtDate(decision) + ' and delivery by standard post by ' +
          fmtDate(shiftDate(decision, e.standard_delivery_days)) + '.')),
        accordion('After an upgrade', para('If you add expedited service after you apply, the estimated decision is the earlier of the routine estimate and ' + e.expedited_days + ' days after the upgrade.')),
        accordion('Need it sooner?', para('If you travel within ' + r.urgent.days + ' days, or ' + r.urgent.visa_days + ' days when you need a visa, book an urgent appointment at a passport office. ',
          link('Book an urgent appointment', '#/appointments/new'))))]};
}

// Renew online.
async function renewPage(params, m, rd) {
  const [docs, apps] = await Promise.all([rd('merrowby.documents.list'), rd('merrowby.applications.list')]);
  const r = ctx.rules, on = r.online_renewal, f = r.fees_cents, open = apps.applications.find(a => a.channel === 'online' && a.open);
  const book = sortDocs(docs.documents.filter(d => d.kind === 'book'))[0];
  let yours;
  if (!open) {
    const product = choices([['book', 'Passport book', money(f.book)], ['card', 'Passport card', money(f.card) + '. Only if you already have a card.'],
      ['both', 'Passport book and card', money(f.book + f.card) + '. Adds a card if you do not have one.']], 'book', {legend:'What do you want to renew?'});
    const form = el('form', {class:'form', novalidate:true}, product.node, actions(submit('Start my renewal')));
    wire(form, 'merrowby.application.start', async version => {
      const out = await write('merrowby.application.start', {product:product.value}, version);
      return {to:'#/renew/' + encodeURIComponent(out.id) + '/product', message:'Your renewal was started as ' + appLabel(out.id) + '. Your answers are saved at each step.'};
    });
    yours = [para('You have no renewal in progress.' + (book ? ' Your most recent passport book is the ' + docLabel(book).toLowerCase() + '.' : '')), can('merrowby.application.start') ? form : null];
  } else if (open.application_status === 'draft') {
    yours = [alertBox('info', 'You have a renewal in progress', para(appLabel(open.id) + ' for a ' + PRODUCT[open.product].toLowerCase() + ' was last saved on ' + fmtWhen(open.saved_at) + '.')),
      summary([['Application', appLabel(open.id)], ['Renewing', PRODUCT[open.product]], ['Started', fmtWhen(open.created_at)], ['Last saved', fmtWhen(open.saved_at)],
        ['Saved answers kept until', fmtWhen(open.draft_expires_at)]]),
      actions(linkButton('Continue your renewal', '#/renew/' + encodeURIComponent(open.id) + '/product'),
        can('merrowby.application.discard') ? button('Discard this draft', () => discardDialog(open), 'secondary') : null)];
  } else if (open.application_status === 'draft_expired') {
    yours = [alertBox('warning', 'Your draft has expired', para(appLabel(open.id) + ' was last saved on ' + fmtWhen(open.saved_at) + '. A draft that is not saved for ' + r.draft_expiry_days +
      ' days expires and can only be discarded. Discard it to start a new renewal.')),
      actions(can('merrowby.application.discard') ? button('Discard this draft', () => discardDialog(open), 'secondary') : null)];
  } else {
    yours = [alertBox('info', 'You have an application in progress', para(appLabel(open.id) + ' was submitted on ' + fmtWhen(open.submitted_at) + '. Its status is ' +
      APP_STATUS[open.application_status].toLowerCase() + '. You can start a new renewal when it is finished.')),
      actions(linkButton('Check its status', '#/applications/' + encodeURIComponent(open.id)))];
  }
  return {title:'Renew online', section:'renew', current:'#/renew', related:['#/fees', '#/times', '#/card'],
    lead:'Adults who live in the United States can renew a passport book or card online when their most recent passport meets every condition below.',
    body:[
      section('conditions', 'Can I renew online?', para('You can renew online if every statement is true:'), bullets([
        'Your most recent passport was issued when you were ' + on.min_age_at_issue + ' or older.',
        'It was issued no more than ' + on.max_years_since_issue + ' years ago.',
        'It is in your possession and undamaged, apart from normal wear.',
        'It was not reported lost or stolen.',
        'You live in the United States, and your mailing address is in the United States.',
        'You have no international travel planned in the next ' + on.min_days_to_departure + ' days.',
        'If your name changed, you have a marriage certificate, a divorce decree or a court order that shows the change.']),
        para(link('Check your eligibility and fee', '#/fees'))),
      section('cancellation', 'What happens to your current passport', alertBox('warning', 'Your passport is cancelled when you submit',
        para('When you submit an online renewal, the passport you are renewing is cancelled at once. You cannot use it for travel after that, even if your application is later closed. If only your book is renewed, a card you hold stays valid.'))),
      section('yours', 'Your renewal', yours),
      section('more', 'More about online renewal',
        accordion('Book, card or both', para('A renewal covers a book, a card or both. A card on its own can be renewed only when you already have a card. A first card can be added together with a book. ', link('Compare a book and a card', '#/card'))),
        accordion('Saving and returning', para('Your answers are saved at each step. A draft that is not saved for ' + r.draft_expiry_days + ' days expires and can only be discarded. You can have one renewal in progress at a time.')),
        accordion('Photo and documents', para('You upload one photo, a JPEG file between ' + r.photo.min_bytes / 1024 + ' KB and ' + r.photo.max_bytes / 1024 + ' KB. After a name change you also upload the marriage certificate, divorce decree or court order.')))]};
}
function discardDialog(a) {
  openDialog({title:'Discard this draft?', intro:appLabel(a.id) + ' and its saved answers are discarded. Your current passport is not affected. You cannot undo this.',
    submitLabel:'Discard draft', tone:'danger', dismiss:'Keep my draft', tool:'merrowby.application.discard',
    onSubmit:async version => {
      await write('merrowby.application.discard', {id:a.id}, version);
      return {to:'#/renew', message:appLabel(a.id) + ' was discarded. You can start a new renewal.'};
    }});
}

// Renewal application, one step per address.
async function renewalPage(params, m, rd) {
  const id = decodeURIComponent(m[1]), step = m[2], index = STEPS.findIndex(s => s[0] === step);
  if (index < 0) return notFound();
  const [got, docs] = await Promise.all([rd('merrowby.application.get', {id}), rd('merrowby.documents.list')]);
  const a = got.application, enc = encodeURIComponent(id);
  const base = {section:'renew', current:'#/renew', crumbs:[[appLabel(id), '#/renew/' + enc + '/product']], related:['#/fees', '#/times', '#/account']};
  if (a.channel !== 'online' || !['draft', 'draft_expired'].includes(a.application_status)) {
    return {...base, title:appLabel(id), body:[alertBox('info', 'This application can no longer be edited', para(appLabel(id) + ' is ' + APP_STATUS[a.application_status].toLowerCase() +
      (a.submitted_at ? '. It was submitted on ' + fmtWhen(a.submitted_at) : '') + '.')), actions(linkButton('View its status', '#/applications/' + enc), linkButton('Renew online', '#/renew', 'secondary'))]};
  }
  if (a.application_status === 'draft_expired') {
    return {...base, title:appLabel(id), body:[alertBox('warning', 'This draft has expired', para('It was last saved on ' + fmtWhen(a.saved_at) + '. An expired draft can only be discarded.')),
      actions(button('Discard this draft', () => discardDialog(a), 'secondary'), linkButton('Renew online', '#/renew', 'secondary'))]};
  }
  const href = key => '#/renew/' + enc + '/' + key;
  const nav = {id, next:index < STEPS.length - 1 ? href(STEPS[index + 1][0]) : null, prev:index ? href(STEPS[index - 1][0]) : '#/renew', href};
  const subnav = el('ol', {class:'step-list'}, STEPS.map(([key, label], i) => el('li', {class:i === index ? 'current' : i < index ? 'done' : null},
    el('a', {href:href(key), 'aria-current':i === index ? 'step' : null}, el('span', {class:'step-number'}, String(i + 1)), el('span', {}, label)))));
  const views = {product:productStep, name:nameStep, travel:travelStep, photo:photoStep, 'name-document':nameDocumentStep, review:reviewStep};
  const body = await views[step](a, docs.documents, rd, nav);
  return {...base, title:STEPS[index][1], kicker:'Online renewal, ' + appLabel(id) + ', step ' + (index + 1) + ' of ' + STEPS.length, subnav, body,
    toc:step === 'review' ? undefined : false};
}
const stepActions = (nav, label = 'Save and continue') => actions(submit(label), el('a', {href:nav.prev, class:'btn secondary'}, 'Back'));
// Unchanged answers need no write; the step simply moves on.
async function saveDraft(a, patch, version, nav) {
  if (!Object.keys(patch).length) return {to:nav.next};
  await write('merrowby.application.update', {id:a.id, patch}, version);
  return {to:nav.next, message:'Your answers were saved.'};
}
function productStep(a, docs, rd, nav) {
  const f = ctx.rules.fees_cents;
  const product = choices([['book', 'Passport book', money(f.book)], ['card', 'Passport card', money(f.card) + '. Only if you already have a card.'],
    ['both', 'Passport book and card', money(f.book + f.card)]], a.product, {legend:'What do you want to renew?'});
  const service = choices([['routine', 'Routine service', 'Up to ' + weeksText(ctx.rules.estimates.routine_days) + ' to a decision. No extra fee.'],
    ['expedited', 'Expedited service', 'Up to ' + weeksText(ctx.rules.estimates.expedited_days) + ' to a decision. Adds ' + money(f.expedite) + '.']], a.service, {legend:'Processing service'});
  const delivery = choices([['standard', 'Standard return delivery', 'No extra fee.'], ['fast', '1–3 day return delivery', 'Adds ' + money(f.fast_return) + '. For a book only; a card always travels by standard post.']],
    a.return_delivery, {legend:'Return delivery'});
  const form = el('form', {class:'form', novalidate:true}, product.node, service.node, delivery.node, stepActions(nav));
  wire(form, 'merrowby.application.update', version => {
    const patch = {};
    if (product.value !== a.product) patch.product = product.value;
    if (service.value !== a.service) patch.service = service.value;
    if (delivery.value !== a.return_delivery) patch.return_delivery = delivery.value;
    return saveDraft(a, patch, version, nav);
  });
  return [para('Choose what to renew, how fast we should process it and how we should return it. You can change these until you submit.'), form];
}
function nameStep(a, docs, rd, nav) {
  const name = textInput(a.name_to_print, {maxlength:100, autocomplete:'name'});
  const address = addressFields(a.mailing_address);
  const form = el('form', {class:'form', novalidate:true}, field('Name to print in your passport', name, 'As on your current passport, unless your name changed. After a name change you add a document in step 5.'),
    address.node, stepActions(nav));
  wire(form, 'merrowby.application.update', version => {
    const problem = address.problem(true);
    if (problem) throw local(problem);
    const patch = {}, next = address.read();
    if (name.value.trim() !== a.name_to_print) patch.name_to_print = name.value;
    if (!sameAddress(next, a.mailing_address)) patch.mailing_address = next;
    return saveDraft(a, patch, version, nav);
  });
  return [para('We print this name in your new passport and mail the passport to this address. The address on this application stays as it is if you later change the address on your account.'), form];
}
function travelStep(a, docs, rd, nav) {
  const travel = yesNo(a.departure_on ? 'yes' : 'no', 'Do you have international travel planned?', 'Your next trip outside the United States.');
  const departure = el('input', {type:'date', value:a.departure_on || '', min:todayLocal()});
  const visa = yesNo(a.visa_needed, 'Do you need a visa for that trip?');
  const trip = el('div', {class:'conditional'}, field('Date of your next international departure', departure), visa.node);
  const sync = () => { trip.hidden = travel.value !== 'yes'; };
  travel.inputs.forEach(i => i.addEventListener('change', sync));
  sync();
  const d = a.declarations;
  const inHand = yesNo(d.passport_in_hand, 'Is your most recent passport in your possession?');
  const undamaged = yesNo(d.passport_undamaged, 'Is it undamaged, apart from normal wear?');
  const home = yesNo(d.lives_in_home_country, 'Do you live in the United States?');
  const form = el('form', {class:'form', novalidate:true}, travel.node, trip, el('fieldset', {class:'fieldset group'}, el('legend', {}, 'About you and your passport'), inHand.node, undamaged.node, home.node),
    stepActions(nav));
  wire(form, 'merrowby.application.update', version => {
    if (travel.value === 'yes' && !departure.value) throw local('Enter the date of your next international departure, or answer "No".');
    if (travel.value === 'yes' && !isDate(departure.value)) throw local(BAD_DATE);
    const patch = {}, departureOn = travel.value === 'yes' ? departure.value : null, needVisa = travel.value === 'yes' && visa.answer === true;
    if (departureOn !== a.departure_on) patch.departure_on = departureOn;
    if (needVisa !== a.visa_needed) patch.visa_needed = needVisa;
    const changed = {};
    for (const [key, c] of [['passport_in_hand', inHand], ['passport_undamaged', undamaged], ['lives_in_home_country', home]]) if (c.answer !== null && c.answer !== d[key]) changed[key] = c.answer;
    if (Object.keys(changed).length) patch.declarations = changed;
    return saveDraft(a, patch, version, nav);
  });
  return [alertBox('info', null, para('An online renewal needs ' + ctx.rules.online_renewal.min_days_to_departure + ' days or more between the day you submit and your next international departure. Your current passport is cancelled when you submit.')), form];
}
function photoStep(a, docs, rd, nav) {
  const r = ctx.rules.photo, picker = photoInput();
  const form = el('form', {class:'form', novalidate:true}, field(a.photo ? 'Choose a new photo' : 'Choose your photo', picker.input,
    'A JPEG file between ' + r.min_bytes / 1024 + ' KB and ' + r.max_bytes / 1024 + ' KB. A new photo replaces the one on file; with none chosen, ' +
    (a.photo ? 'the photo on file is kept.' : 'you can add it later, before you submit.')), picker.preview, stepActions(nav));
  wire(form, 'merrowby.application.photo.set', async version => {
    if (!picker.input.files.length) return {to:nav.next};
    const file = await fileObject(picker.input.files[0]);
    await write('merrowby.application.photo.set', {id:a.id, file}, version);
    return {to:nav.next, message:'Your photo ' + file.filename + ' was uploaded.'};
  });
  return [para('Merrowby checks only the file type and size. The agency reviews the picture itself after you submit, and asks for a new one if it cannot be accepted.'),
    el('h2', {class:'sub'}, 'Photo on file'), a.photo ? summary(fileRows(a.photo)) : para('No photo yet.'), el('h2', {class:'sub'}, a.photo ? 'Replace the photo' : 'Add a photo'), form];
}
// The name on the passport being renewed: the book's when a book is ordered, otherwise the card's.
function renewedDocument(a, docs) {
  const id = a.product === 'card' ? a.renews.card : a.renews.book;
  return docs.find(d => d.id === id) || null;
}
function nameDocumentForm(a, former, tool, done) {
  const kinds = ctx.rules.name_document.kinds;
  const kind = select(kinds.map(k => [k, NAME_DOC[k] || plain(k)]), kinds[0]);
  const issued = el('input', {type:'date', max:todayLocal()});
  const formerName = textInput(former || '', {maxlength:100}), newName = textInput(a.name_to_print, {maxlength:100});
  const files = el('input', {type:'file', multiple:true, accept:'application/pdf,image/jpeg,.pdf,.jpg,.jpeg'});
  const form = el('form', {class:'form', novalidate:true}, field('Kind of document', kind), field('Date the document was issued', issued),
    field('Former name shown on the document', formerName, 'Must match the name on your current passport.'),
    field('New name shown on the document', newName, 'Must match the name to print.'),
    field('Scan of the document', files, '1 to ' + ctx.rules.name_document.max_files + ' PDF or JPEG files.'), actions(submit(done.label, done.cls || 'secondary'), ...(done.extra || [])));
  wire(form, tool, async version => {
    if (done.skip && !issued.value && !files.files.length) return {to:done.skip};
    if (!issued.value) throw local('Enter the date the document was issued.');
    if (!isDate(issued.value)) throw local(BAD_DATE);
    if (!files.files.length) throw local('Choose the scanned document to upload.');
    const objects = await Promise.all([...files.files].map(fileObject));
    await write('merrowby.application.name_document.set', {id:a.id, kind:kind.value, issued_on:issued.value, former_name:formerName.value.trim(), new_name:newName.value.trim(), files:objects}, version);
    return {to:done.skip, message:done.message};
  });
  return form;
}
function nameDocumentRows(nd) {
  return [['Kind', NAME_DOC[nd.kind] || plain(nd.kind)], ['Issued', fmtDate(nd.issued_on)], ['Former name', nd.former_name], ['New name', nd.new_name],
    ['Files', el('ul', {class:'file-list'}, nd.files.map(f => el('li', {}, f.filename + ', ' + fileSize(f.size))))], ['Added', fmtWhen(nd.added_at)]];
}
function nameDocumentStep(a, docs, rd, nav) {
  const doc = renewedDocument(a, docs), former = doc ? doc.printed_name : null;
  const needed = former !== null && !sameName(former, a.name_to_print);
  if (!needed) {
    return [alertBox('info', 'No document is needed', para('The name to print, ' + a.name_to_print + ', matches the name on your ' + (doc ? docLabel(doc).toLowerCase() : 'passport') + '.')),
      a.name_document ? summary(nameDocumentRows(a.name_document)) : null, actions(linkButton('Continue', nav.next), el('a', {href:nav.prev, class:'btn secondary'}, 'Back'))];
  }
  return [para('The name to print, ' + a.name_to_print + ', is different from the name on your ' + docLabel(doc).toLowerCase() + ', ' + former + '. Upload the document that shows the change.'),
    el('h2', {class:'sub'}, 'Document on file'), a.name_document ? summary(nameDocumentRows(a.name_document)) : para('No document yet.'),
    el('h2', {class:'sub'}, a.name_document ? 'Replace the document' : 'Add the document'),
    nameDocumentForm(a, former, 'merrowby.application.name_document.set', {label:'Save and continue', cls:'primary', skip:nav.next,
      message:'Your name change document was uploaded.', extra:[el('a', {href:nav.prev, class:'btn secondary'}, 'Back')]})];
}
async function reviewStep(a, docs, rd, nav) {
  const declarations = Object.fromEntries(Object.entries(a.declarations).filter(([, v]) => typeof v === 'boolean'));
  const args = {product:a.product, service:a.service, return_delivery:a.return_delivery, declarations, departure_on:a.departure_on, visa_needed:a.visa_needed, mailing_address:a.mailing_address};
  let check = null, checkError = null;
  try { check = await rd('merrowby.eligibility.check', args); } catch (e) { if (e.code === 'host') throw e; checkError = e; }
  const change = key => el('a', {href:nav.href(key)}, 'Change');
  const answer = value => value === true ? 'Yes' : value === false ? 'No' : 'Not answered';
  const d = a.declarations;
  const answers = summary([['Renewing', PRODUCT[a.product], change('product')], ['Service', SERVICE[a.service], change('product')], ['Return delivery', DELIVERY[a.return_delivery], change('product')],
    ['Name to print', a.name_to_print, change('name')], ['Mailing address', addressBlock(a.mailing_address), change('name')],
    ['International travel', a.departure_on ? 'Departure on ' + fmtDate(a.departure_on) + (a.visa_needed ? ', visa needed' : '') : 'None planned', change('travel')],
    ['Passport in your possession', answer(d.passport_in_hand), change('travel')], ['Passport undamaged', answer(d.passport_undamaged), change('travel')],
    ['Live in the United States', answer(d.lives_in_home_country), change('travel')],
    ['Photo', a.photo ? a.photo.filename + ', ' + fileSize(a.photo.size) : 'No photo yet', change('photo')],
    ['Name change document', a.name_document ? (NAME_DOC[a.name_document.kind] || plain(a.name_document.kind)) + ', ' + plural(a.name_document.files.length, 'file') : 'None', change('name-document')]]);
  const status = checkError ? alertBox('error', 'We could not check this application', el('p', {}, explain(checkError, 'merrowby.eligibility.check'))) :
    check.eligible ? alertBox('success', 'Your application meets the conditions for online renewal', para('Review the fee, confirm the cancellation of your current passport and pay to submit.')) :
      alertBox('error', 'This application cannot be submitted yet', para('These conditions are not met. Change your answers, or renew after your trip.'), bullets(check.failed.map(x => reasonText(x.code, x.message))));
  const cancels = check ? check.cancels_document_ids.map(id => docs.find(x => x.id === id)).filter(Boolean) : [];
  const renewed = renewedDocument(a, docs);
  const already = !cancels.length && renewed && renewed.document_status === 'cancelled_by_renewal' ? renewed : null;
  const ackText = cancels.length ? 'I understand that submitting this application cancels my ' + listText(cancels.map(x => docLabel(x).toLowerCase())) + ' for travel at once.' :
    already ? 'I understand that my ' + docLabel(already).toLowerCase() + ' is already cancelled and stays cancelled.' :
      'I understand that submitting this application cancels no passport.';
  const ack = el('input', {type:'checkbox', id:uid()});
  const cards = ctx.account.cards;
  const usable = cards.find(c => !c.expired);
  const card = choices(cards.map(c => [c.id, cardLabel(c), c.expired ? 'Expired ' + fmtMonth(c.expires) : 'Expires ' + fmtMonth(c.expires), c.expired]), usable ? usable.id : null, {legend:'Pay with'});
  const amount = textInput(check ? money(check.total_cents) : '', {inputmode:'decimal', class:'short', autocomplete:'off'});
  const form = el('form', {class:'form submit-form', novalidate:true},
    cancels.length ? alertBox('warning', 'Submitting cancels your current passport', para('The moment you submit, we cancel:'), bullets(cancels.map(docLabel)),
      para('You cannot use a cancelled passport for travel, whatever happens to this application later.')) :
      already ? alertBox('info', 'Your passport is already cancelled', para('Your ' + docLabel(already).toLowerCase() + ' was cancelled on ' + fmtOn(already.cancelled_at) +
        (already.cancelled_by_application_id ? ', when ' + appLabel(already.cancelled_by_application_id) + ' was submitted' : '') + '. Submitting this application cancels no other passport.')) : null,
    el('div', {class:'choice checkbox ack'}, ack, el('label', {for:ack.id}, ackText)),
    card.node, field('Amount to authorize', amount, 'The total shown above. It is charged to the card you choose when you submit.'),
    actions(submit('Submit and pay'), el('a', {href:nav.prev, class:'btn secondary'}, 'Back')));
  wire(form, 'merrowby.application.submit', async version => {
    const authorized = cents(amount.value);
    if (authorized === null) throw local('Enter the amount as dollars and cents, for example ' + money(check ? check.total_cents : 13000) + '.');
    if (!card.value) throw local('Choose a payment card.');
    const out = await write('merrowby.application.submit', {id:a.id, card_id:card.value, confirm_fee_cents:authorized, acknowledge_cancellation:ack.checked}, version);
    const used = cards.find(c => c.id === card.value);
    return {to:'#/applications/' + encodeURIComponent(a.id), message:'Your application was submitted. We charged ' + money(out.total_cents) + ' to your ' + cardLabel(used) + '.' +
      (cancels.length ? ' Your ' + listText(cancels.map(x => docLabel(x).toLowerCase())) + ' is now cancelled for travel.' : '')};
  });
  return [
    section('answers', 'Your answers', answers),
    section('eligibility', 'Eligibility', status),
    section('fees', 'Fees and dates', check ? feeTable(check.fee_lines, check.total_cents, check.first_card) : para('The fee cannot be shown until the problem above is fixed.'),
      check ? summary([['Estimated decision', fmtDate(check.estimated_decision_on)], ...Object.entries(check.estimated_delivery_by_kind).map(([k, x]) => ['Estimated delivery of the ' + KIND[k].toLowerCase(), fmtDate(x)])]) : null),
    section('submit', 'Confirm and pay', form)];
}

// Application status.
function stages(a, compact = false) {
  const list = a.channel === 'office' ? [['in_process', 'In process'], ['completed', 'Collected']] :
    [['submitted', 'Received'], ['in_process', 'In process'], ['approved', 'Approved'], ['mailed', 'Mailed'], ['completed', 'Completed']];
  const at = status => list.findIndex(([k]) => k === (status === 'action_required' ? 'in_process' : status));
  const reached = Math.max(-1, ...a.status_history.map(h => at(h.status)));
  const finished = a.application_status === 'completed', stopped = ['superseded', 'closed_incomplete', 'discarded'].includes(a.application_status);
  return el('ol', {class:'stages' + (compact ? ' compact' : ''), 'aria-label':'Application stages'}, list.map(([, label], i) => {
    const state = finished || i < reached ? 'done' : i === reached ? (stopped ? 'stopped' : a.application_status === 'action_required' ? 'attention' : 'current') : 'todo';
    return el('li', {class:state}, el('span', {class:'stage-label'}, label), el('span', {class:'visually-hidden'}, {done:', complete', current:', current stage', attention:', action required',
      stopped:', stopped here', todo:', not yet'}[state]));
  }));
}
async function applicationsPage(params, m, rd) {
  const apps = (await rd('merrowby.applications.list')).applications.slice().sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at));
  return {title:'Application status', section:'after', current:'#/applications', related:['#/times', '#/notices', '#/account'],
    lead:'Each application you started online or at a passport office, newest first. Open an application to see its stages, dates, payments and delivery.',
    body:[
      section('list', 'Your applications', table(['Application', 'Type', 'Renewing', 'Submitted', 'Status'], apps.map(a => [
        link(appLabel(a.id), '#/applications/' + encodeURIComponent(a.id)), a.channel === 'online' ? 'Online renewal' : 'Office application', PRODUCT[a.product],
        a.submitted_at ? fmtDate(localDate(a.submitted_at)) : 'Not submitted', appBadge(a)]), 'You have no applications yet.')),
      section('stages', 'What each status means', summary([
        ['Received', 'We received your application and payment.'], ['In process', 'We are reviewing your application.'],
        ['Action required', 'We need a new photo or name change document from you by the date shown.'], ['Approved', 'We approved your application and will mail your passport.'],
        ['Mailed', 'We mailed at least one of your new documents. Follow each delivery on the status page.'], ['Completed', 'Every document you ordered was delivered.'],
        ['Closed, incomplete', 'We did not receive what we asked for by the deadline.'], ['Replaced at an office visit', 'An application taken at a passport office replaced this online application.']])),
      section('help', 'Help with your application',
        accordion('I moved after I applied', para('Change the address on the application from its status page until it is approved. Changing the address on your account does not change an application you already submitted.')),
        accordion('We asked for a new photo', para('Upload the new photo from the application\'s status page before the deadline. The days until you respond are added to your estimate.')))]};
}
function correctionNode(a, c, former) {
  const head = alertBox(c.deadline_open ? 'warning' : 'error', c.deadline_open ? 'We need a new ' + ITEM[c.item] + ' by ' + fmtWhen(c.respond_by) : 'The deadline to send a new ' + ITEM[c.item] + ' has passed',
    para('Reason: ' + plain(c.reason) + '. We asked on ' + fmtWhen(c.requested_at) + '.'));
  if (!c.deadline_open) return [head];
  if (c.item === 'photo') {
    const picker = photoInput();
    const form = el('form', {class:'form', novalidate:true}, field('Choose a new photo', picker.input, 'A JPEG file between ' + ctx.rules.photo.min_bytes / 1024 + ' KB and ' +
      ctx.rules.photo.max_bytes / 1024 + ' KB.'), picker.preview, actions(submit('Send the new photo')));
    wire(form, 'merrowby.application.photo.set', async version => {
      if (!picker.input.files.length) throw local('Choose a photo file to upload.');
      const file = await fileObject(picker.input.files[0]);
      await write('merrowby.application.photo.set', {id:a.id, file}, version);
      return {message:'We received your new photo ' + file.filename + '. Your application is back in process.'};
    });
    return [head, form];
  }
  return [head, nameDocumentForm(a, former, 'merrowby.application.name_document.set',
    {label:'Send the document', cls:'primary', message:'We received your name change document. Your application is back in process.'})];
}
function shipmentCard(s, a, docsById) {
  const doc = docsById.get(s.document_id), remail = a.remail_requests.find(q => q.shipment_id === s.id);
  let note = null;
  if (s.status === 'returned_to_agency') {
    note = s.remail_requested ? alertBox('info', 'Mailing again', para('You asked us on ' + fmtWhen(remail.at) + ' to mail it again to ' + addressLines(remail.mailing_address).join(', ') + '.')) :
      s.hold_open ? alertBox('warning', 'Returned to the agency', para('The carrier returned it to us on ' + fmtWhen(s.returned_at) + '. We hold it until ' + fmtWhen(s.hold_ends_at) +
        '. To have it mailed again, change the mailing address on this application before then.')) :
        alertBox('error', 'Not claimed', para('The hold ended on ' + fmtWhen(s.hold_ends_at) + '. The document was not claimed and is cancelled.'));
  }
  return el('article', {class:'doc-card shipment'}, el('header', {}, el('h3', {}, KIND[s.document_kind] + (doc ? ' ending in ' + doc.number_last4 : '')), badge(SHIPMENT[s.status], SHIPMENT_TONE[s.status])),
    summary([['Carrier', s.carrier], ['Tracking number', 'Ending in ' + s.tracking_last4], ['Delivery', s.method === 'fast' ? '1–3 day delivery' : 'Standard post'],
      ['Mailed', fmtWhen(s.mailed_at)], ['Expected by', fmtDate(s.expected_on)], s.remail_of ? ['Second mailing', 'Mailed again after it was returned to us'] : null]),
    note, table(['Scanned', 'Status', 'Where'], s.scans.slice().reverse().map(x => [fmtWhen(x.scanned_at), SHIPMENT[x.status], x.location]), 'No carrier scans yet.', 'scans'));
}
async function statusPage(params, m, rd) {
  const id = decodeURIComponent(m[1]);
  const [got, docs, offices] = await Promise.all([rd('merrowby.application.get', {id}), rd('merrowby.documents.list'), rd('merrowby.offices.list')]);
  const a = got.application, s = a.application_status, enc = encodeURIComponent(id), docsById = new Map(docs.documents.map(d => [d.id, d]));
  const cards = new Map(ctx.account.cards.map(c => [c.id, c]));
  const office = a.office ? offices.offices.find(o => o.id === a.office.office_id) : null;
  const opened = a.corrections.find(c => c.responded_at === null);
  const changeable = a.channel === 'online' && ['submitted', 'in_process', 'action_required', 'approved', 'mailed'].includes(s) && can('merrowby.application.update_address');
  const heading = {
    draft:() => alertBox('info', 'This application has not been submitted', para('It is a draft, last saved on ' + fmtWhen(a.saved_at) + '. ', link('Continue your renewal', '#/renew/' + enc + '/product'))),
    draft_expired:() => alertBox('warning', 'This draft has expired', para('It can only be discarded. ', link('Renew online', '#/renew'))),
    discarded:() => alertBox('info', 'This draft was discarded', para('It was discarded on ' + fmtWhen(a.status_history.at(-1).at) + ' and was never submitted.')),
    submitted:() => alertBox('info', 'We received your application', para('We received it on ' + fmtWhen(a.submitted_at) + '. We will review it soon.')),
    in_process:() => alertBox('info', 'Your application is in process', para('We are reviewing your application.' + (a.estimates ? ' We expect a decision by ' + fmtDate(a.estimates.estimated_decision_on) + '.' : ''))),
    action_required:() => alertBox('warning', 'Action required', para('We need a new ' + ITEM[opened.item] + ' from you by ' + fmtWhen(opened.respond_by) + '. See "What we need from you" below.')),
    approved:() => alertBox('success', 'Your application was approved', para('We approved it on ' + fmtWhen(a.approved_at) + '. We will mail your new ' + (a.product === 'both' ? 'book and card' : a.product) + ' soon.')),
    mailed:() => {
      const back = a.shipments.find(x => x.status === 'returned_to_agency' && !x.remail_requested);
      if (back && back.hold_open) {
        return alertBox('warning', 'Your ' + KIND[back.document_kind].toLowerCase() + ' was returned to us', para('The carrier returned it on ' + fmtWhen(back.returned_at) +
          '. We hold it until ' + fmtWhen(back.hold_ends_at) + '. To have it mailed again, change the mailing address on this application before then.'),
          changeable ? button('Change the address and mail it again', () => addressDialog(a), 'secondary small') : null);
      }
      if (back) {
        return alertBox('error', 'Your ' + KIND[back.document_kind].toLowerCase() + ' was not claimed', para('We held it until ' + fmtWhen(back.hold_ends_at) +
          '. It was not claimed and is cancelled. You can start a new online renewal. ', link('Renew online', '#/renew')));
      }
      return alertBox('success', 'We mailed your passport', para('Follow each delivery under "Delivery" below.'));
    },
    completed:() => alertBox('success', 'Your application is complete', para(a.channel === 'office' ? 'You collected your new book.' : 'Every document you ordered was delivered.')),
    superseded:() => alertBox('info', 'Replaced at an office visit', para('At your visit to a passport office, ' + (a.superseded_by ? appLabel(a.superseded_by) : 'an office application') +
      ' replaced this online application. Its fees are not refunded. ', a.superseded_by ? link('View ' + appLabel(a.superseded_by), '#/applications/' + encodeURIComponent(a.superseded_by)) : '')),
    closed_incomplete:() => alertBox('error', 'Closed, incomplete', para('We did not receive the ' + ITEM[opened ? opened.item : 'photo'] + ' we asked for by the deadline, so the application was closed. A passport cancelled when you applied stays cancelled. ',
      link('Start a new renewal', '#/renew')))
  }[s];
  const dates = [a.submitted_at ? ['Submitted', fmtWhen(a.submitted_at)] : ['Started', fmtWhen(a.created_at)], a.approved_at ? ['Approved', fmtWhen(a.approved_at)] : null,
    a.mailed_at ? ['Mailed', fmtWhen(a.mailed_at)] : null, a.completed_at ? ['Completed', fmtWhen(a.completed_at)] : null];
  const returned = a.shipments.some(x => x.hold_open);
  const upgradeable = ['submitted', 'in_process', 'action_required'].includes(s) && a.channel === 'online' && can('merrowby.application.upgrade') &&
    (a.service === 'routine' || (a.return_delivery === 'standard' && a.product !== 'card'));
  const cancelled = a.cancelled_document_ids.map(x => docsById.get(x)).filter(Boolean);
  const order = summary([['Type', a.channel === 'online' ? 'Online renewal' : 'Application taken at ' + (office ? 'the ' + office.name : 'a passport office')],
    ['Renewing', PRODUCT[a.product]], ['Service', SERVICE[a.service]], ['Return delivery', a.channel === 'office' ? 'Collected at the office' : DELIVERY[a.return_delivery]],
    ['Name to print', a.name_to_print], a.channel === 'online' ? ['Mailing address', addressBlock(a.mailing_address)] : null,
    a.office ? ['Ready to collect', fmtDate(a.office.ready_on)] : null,
    ['Cancelled when you applied', cancelled.length ? listText(cancelled.map(docLabel)) : 'No passport was cancelled']]);
  const orderActions = actions(
    upgradeable ? button('Upgrade service or delivery', () => upgradeDialog(a), 'secondary') : null,
    changeable ? button(returned ? 'Change the address and mail it again' : 'Change the mailing address', () => addressDialog(a), 'secondary') : null);
  const body = [section('status', 'Status', heading ? heading() : null, a.submitted_at ? stages(a) : null, summary(dates))];
  if (a.corrections.length) {
    const renewed = docsById.get(a.product === 'card' ? a.renews.card : a.renews.book);
    body.push(section('correction', 'What we need from you', ...(opened ? correctionNode(a, a.corrections.find(c => c.id === opened.id), renewed ? renewed.printed_name : '') : [para('We have no open request for you.')]),
      a.corrections.some(c => c.responded_at) ? table(['Item', 'Reason', 'Asked', 'Answered'], a.corrections.filter(c => c.responded_at).map(c =>
        [capital(ITEM[c.item]), plain(c.reason), fmtWhen(c.requested_at), fmtWhen(c.responded_at)]), '', 'corrections') : null));
  }
  // A closed application keeps its stored estimate, but no date is still expected.
  if (a.estimates && ['draft', 'submitted', 'in_process', 'action_required'].includes(s)) {
    body.push(section('dates', 'Estimated dates', summary([['Decision', fmtDate(a.estimates.estimated_decision_on)],
      ...Object.entries(a.estimates.estimated_delivery_by_kind).map(([k, x]) => ['Delivery of the ' + KIND[k].toLowerCase(), fmtDate(x)])]),
      para('Estimates are for information only. Days while we wait for something from you are added.')));
  }
  body.push(section('order', 'What you ordered', order,
    changeable && ['approved', 'mailed'].includes(s) && !returned ? para('After approval the agency can no longer change the mailing address, unless a document is returned to us.') : null,
    orderActions.childElementCount ? orderActions : null));
  body.push(section('payments', 'Fees and payments', a.fee_lines.length ? feeTable(a.fee_lines, a.total_cents) : para('No fee is due until you submit.'),
    table(['Date', 'Payment', 'Card', 'Amount'], a.payments.map(p => [fmtWhen(p.at), PAYMENT[p.kind] + ': ' + listText(p.lines.map(l => FEE[l.code].toLowerCase())),
      p.card_id && cards.get(p.card_id) ? cardLabel(cards.get(p.card_id)) : 'Paid at the office', money(p.amount_cents)]), 'No payments yet.', 'payments')));
  if (a.shipments.length) body.push(section('delivery', 'Delivery', a.shipments.map(x => shipmentCard(x, a, docsById))));
  if (a.channel === 'online') {
    body.push(section('files', 'Photo and documents', el('h3', {}, 'Photo'), a.photo ? summary(fileRows(a.photo)) : para('No photo on file.'),
      a.name_document ? el('h3', {}, 'Name change document') : null, a.name_document ? summary(nameDocumentRows(a.name_document)) : null));
  }
  body.push(section('history', 'Status history', accordion('Show every status change', table(['When', 'Status'], a.status_history.slice().reverse().map(h => [fmtWhen(h.at), APP_STATUS[h.status] || plain(h.status)]), ''))));
  return {title:appLabel(id), section:'after', current:'#/applications', crumbs:[['Application status', '#/applications']], related:['#/times', '#/notices', '#/account'],
    lead:PRODUCT[a.product] + ', ' + (a.channel === 'online' ? 'online renewal' : 'office application') + '. Status: ' + APP_STATUS[s].toLowerCase() + '.', body};
}
const capital = s => s[0].toUpperCase() + s.slice(1);
function upgradeDialog(a) {
  const f = ctx.rules.fees_cents, options = [];
  if (a.service === 'routine') options.push(['expedite', 'Add expedited service', money(f.expedite) + '. Up to ' + weeksText(ctx.rules.estimates.expedited_days) + ' to a decision.']);
  if (a.return_delivery === 'standard' && a.product !== 'card') options.push(['fast_return', 'Add 1–3 day return delivery', money(f.fast_return) + '. For the book; a card always travels by standard post.']);
  const boxes = choices(options, null, {legend:'What do you want to add?', type:'checkbox'});
  const cards = ctx.account.cards, usable = cards.find(c => !c.expired);
  const card = choices(cards.map(c => [c.id, cardLabel(c), c.expired ? 'Expired ' + fmtMonth(c.expires) : 'Expires ' + fmtMonth(c.expires), c.expired]), usable ? usable.id : null, {legend:'Pay with'});
  const total = el('p', {class:'total-line'});
  const picked = () => boxes.inputs.filter(i => i.checked).map(i => i.value);
  const amount = () => picked().reduce((n, k) => n + (k === 'expedite' ? f.expedite : f.fast_return), 0);
  const sync = () => { total.textContent = 'Total to pay: ' + money(amount()); };
  boxes.inputs.forEach(i => i.addEventListener('change', sync));
  sync();
  openDialog({title:'Upgrade ' + appLabel(a.id), intro:'An upgrade is charged now and is not refunded. Your estimated dates are recalculated.', body:[boxes.node, card.node, total],
    submitLabel:'Pay and upgrade', tool:'merrowby.application.upgrade',
    onSubmit:async version => {
      if (!picked().length) throw local('Choose at least one upgrade.');
      if (!card.value) throw local('Choose a payment card.');
      const out = await write('merrowby.application.upgrade', {id:a.id, expedite:picked().includes('expedite'), fast_return:picked().includes('fast_return'), card_id:card.value,
        confirm_fee_cents:amount()}, version);
      return {message:'We upgraded ' + appLabel(a.id) + ' and charged ' + money(out.amount_cents) + '. The estimated decision is now ' + fmtDate(out.estimated_decision_on) + '.'};
    }});
}
function addressDialog(a) {
  const address = addressFields(a.mailing_address);
  openDialog({title:'Change the mailing address on ' + appLabel(a.id), intro:'We mail your new passport to this address. The address on your account is not changed.',
    body:[address.node], submitLabel:'Save the new address', tool:'merrowby.application.update_address',
    onSubmit:async version => {
      const problem = address.problem(true);
      if (problem) throw local(problem);
      const next = address.read();
      if (sameAddress(next, a.mailing_address)) throw local('The address is the same as before. Change it, or cancel.');
      const out = await write('merrowby.application.update_address', {id:a.id, mailing_address:next}, version);
      return {message:out.remail_shipment_ids.length ? 'The address was changed. We will mail your returned passport again to the new address.' : 'The mailing address on ' + appLabel(a.id) + ' was changed.'};
    }});
}

// Account and address.
async function accountPage(params, m, rd) {
  const apps = (await rd('merrowby.applications.list')).applications, acc = ctx.account;
  const open = apps.filter(a => a.channel === 'online' && a.open && !['draft', 'draft_expired'].includes(a.application_status));
  const address = addressFields(acc.mailing_address);
  const addressForm = el('form', {class:'form', novalidate:true}, address.node, actions(submit('Save address')));
  wire(addressForm, 'merrowby.profile.update', async version => {
    const problem = address.problem(false);
    if (problem) throw local(problem);
    const next = address.read();
    if (sameAddress(next, acc.mailing_address)) throw local('You have not changed the address.');
    await write('merrowby.profile.update', {patch:{mailing_address:next}}, version);
    return {message:'Your mailing address on file was changed.' + (open.length ? ' ' + listText(open.map(a => appLabel(a.id))) + ' keeps its own address.' : '')};
  });
  const email = el('input', {type:'email', value:acc.contact_email, maxlength:200, autocomplete:'email'});
  const emailForm = el('form', {class:'form', novalidate:true}, field('Contact email', email, 'We send notices about your applications and appointments to this address.'), actions(submit('Save email')));
  wire(emailForm, 'merrowby.profile.update', async version => {
    const typed = email.value.trim();
    if (!EMAIL.test(typed)) throw local(typed ? 'Enter the email address in full, for example name@mailbox.example.' : 'Enter your contact email, for example name@mailbox.example.');
    if (typed === acc.contact_email) throw local('You have not changed the email address.');
    await write('merrowby.profile.update', {patch:{contact_email:email.value.trim()}}, version);
    return {message:'Your contact email was changed.'};
  });
  return {title:'Account and address', section:'after', current:'#/account', related:['#/applications', '#/notices', '#/documents'],
    lead:'The details we hold for your account. We use the mailing address on file for new applications and the contact email for notices.',
    body:[
      section('details', 'Your details', summary([['Name', acc.full_name], ['Date of birth', fmtDate(acc.date_of_birth)], ['Contact email', acc.contact_email],
        ['Mailing address', addressBlock(acc.mailing_address)], ['Times shown in', zoneName(acc.time_zone)]])),
      section('cards', 'Payment cards', table(['Card', 'Expires', 'Status'], acc.cards.map(c => [cardLabel(c), fmtMonth(c.expires), c.expired ? badge('Expired', 'neutral') : badge('Can be used', 'success')]),
        'You have no payment card on file.'), para('Card numbers are masked. Cards cannot be added or changed in this portal.')),
      section('address', 'Change your mailing address', alertBox('info', 'Open applications keep their own address',
        para('Changing the address on file does not change an application you already submitted. ', ...(open.length ? [listText(open.map(a => appLabel(a.id))) + ' keeps its own address; change it on the ',
          link('application\'s status page', '#/applications/' + encodeURIComponent(open[0].id)), '.'] : ['To change the address on an open application, use its status page.']))),
        can('merrowby.profile.update') ? addressForm : null),
      section('email', 'Change your contact email', can('merrowby.profile.update') ? emailForm : para(acc.contact_email))]};
}

// Offices, marked on a USGS National Map image served with the page (gui/public). Each office's
// position is stored in pixels on that 960 by 720 image, so no tiles or outside images are fetched.
const MAP = {src:'/usgs-central-us.jpg', width:960, height:720};
function officeMap(offices, focus) {
  const map = svg('svg', {viewBox:'0 0 ' + MAP.width + ' ' + MAP.height, class:'map', role:'group', 'aria-label':'Map of passport offices'});
  map.append(svg('image', {href:MAP.src, x:0, y:0, width:MAP.width, height:MAP.height}));
  for (const o of offices) {
    const marker = svg('a', {href:'#/offices/' + encodeURIComponent(o.id), class:'marker' + (o.id === focus ? ' focus' : ''), 'aria-label':o.name});
    marker.append(svg('title', {}, o.name), svg('circle', {cx:o.map.x, cy:o.map.y, r:11}), svg('text', {x:o.map.x + 16, y:o.map.y - 12}, o.town));
    map.append(marker);
  }
  return el('figure', {class:'map-figure'}, map, el('figcaption', {}, (focus ? 'Location of this office.' : 'Passport offices. Select an office for its hours and available times.') +
    ' Map: USGS The National Map.'));
}
const hoursList = hours => el('ul', {class:'hours'}, hours.map(h => el('li', {}, listText(h.days.map(d => WEEKDAYS[d - 1])) + ': ' + fmtClock(h.opens) + ' to ' + fmtClock(h.closes))));
const servicesText = list => listText(list.map(s => OFFICE_SERVICE[s] || plain(s)));
function urgentRules() {
  const u = ctx.rules.urgent;
  return bullets(['Your international departure is within ' + u.days + ' days, or within ' + u.visa_days + ' days if you must get a foreign visa before you travel.',
    'The appointment is before the day you leave.', 'You have no other open appointment, and no application taken at an office is still in process.',
    'You can reschedule or cancel up to ' + plural(u.change_cutoff_hours, 'hour') + ' before the appointment starts.',
    'At the visit the office takes an application for a new book with expedited service, and cancels your current book if it is still valid.']);
}
async function officesPage(params, m, rd) {
  const offices = (await rd('merrowby.offices.list')).offices.slice().sort((a, b) => a.town.localeCompare(b.town));
  return {title:'Passport offices', section:'urgent', current:'#/offices', related:['#/appointments/new', '#/appointments', '#/times'],
    lead:'Passport offices serve customers with urgent international travel. You need an appointment, and you must show that you travel soon.',
    body:[
      section('find', 'Find a passport office', officeMap(offices), table(['Office', 'Address', 'Services', 'Hours'], offices.map(o => [link(o.name, '#/offices/' + encodeURIComponent(o.id)),
        addressBlock({line1:o.street, line2:null, city:o.town, state:o.state, postal_code:o.postal_code, country:'US'}), servicesText(o.services), hoursList(o.hours)]), 'No offices are listed.', 'offices')),
      section('who', 'Who can get an urgent appointment', urgentRules()),
      section('book', 'Book an appointment', para('Tell us your travel plans, then choose an office and one of the times it has released.'), actions(linkButton('Book an urgent appointment', '#/appointments/new'))),
      section('bring', 'What to bring', accordion('Proof of travel', para('Bring an itinerary or ticket that shows your departure date. If you need a visa, bring proof of it.')),
        accordion('Your current passport', para('Bring the passport you have, even if it is expired. A valid book is cancelled at the visit.')))]};
}
async function officePage(params, m, rd) {
  const id = decodeURIComponent(m[1]), offices = (await rd('merrowby.offices.list')).offices, o = offices.find(x => x.id === id);
  if (!o) throw new AppError('not_found');
  const today = todayLocal(), from = isDate(params.get('from')) ? params.get('from') : today, to = isDate(params.get('to')) ? params.get('to') : shiftDate(today, 13);
  let slots = null, error = null;
  try { slots = (await rd('merrowby.slots.search', {office_id:id, from, to})).slots; } catch (e) { if (e.code === 'host') throw e; error = e; }
  const fromInput = el('input', {type:'date', value:from}), toInput = el('input', {type:'date', value:to});
  const rangeError = el('div', {class:'form-error'});
  const form = el('form', {class:'form inline-form', novalidate:true}, el('div', {class:'field-row'}, field('From', fromInput), field('To', toInput, 'Up to 31 days.')), rangeError,
    actions(submit('Show available times', 'secondary')));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const a = fromInput.value, b = toInput.value;
    const wrong = !a || !b ? 'Enter both dates.' : !isDate(a) || !isDate(b) ? BAD_DATE : b < a || b > shiftDate(a, 30) ? RANGE : null;
    rangeError.replaceChildren(wrong ? errorText(local(wrong)) : '');
    if (wrong) return;
    navigate('#/offices/' + encodeURIComponent(id) + '?' + new URLSearchParams({from:fromInput.value, to:toInput.value}).toString());
  });
  const days = new Map();
  for (const s of slots || []) { const d = localDate(s.starts_at, o.time_zone); if (!days.has(d)) days.set(d, []); days.get(d).push(s); }
  const results = error ? alertBox('error', 'We could not show times for these dates', el('p', {}, explain(error, 'merrowby.slots.search'))) :
    !days.size ? para('No times are available between ' + fmtDate(from) + ' and ' + fmtDate(to) + '. Offices release new times often; check again later.') :
      el('div', {class:'slot-days'}, [...days].map(([d, list]) => el('div', {class:'slot-day'}, el('h3', {}, fmtLongDate(d)), el('ul', {class:'slot-list'}, list.map(s =>
        el('li', {}, el('span', {class:'slot-time'}, fmtTime(s.starts_at, o.time_zone)), el('span', {class:'hint'}, plural(s.minutes, 'minute')),
          el('a', {href:'#/appointments/new?' + new URLSearchParams({office:id, slot:s.id}).toString(), class:'btn secondary small'}, 'Choose this time')))))));
  return {title:o.name, section:'urgent', side:false, current:'#/offices', crumbs:[['Passport offices', '#/offices']], related:['#/offices', '#/appointments/new', '#/appointments'],
    lead:'The ' + o.name + ' serves customers with urgent international travel by appointment only.',
    body:[
      section('about', 'Address and hours', el('div', {class:'two-col'}, el('div', {}, el('h3', {}, 'Address'), addressBlock({line1:o.street, line2:null, city:o.town, state:o.state,
        postal_code:o.postal_code, country:'US'}), el('h3', {}, 'Hours'), hoursList(o.hours), para('Closed on weekends and federal holidays. Times are ' + zoneName(o.time_zone) + '.')), officeMap(offices, o.id))),
      section('services', 'Services', bullets(o.services.map(s => OFFICE_SERVICE[s] || plain(s)))),
      section('slots', 'Available appointment times', form, results),
      section('visit', 'Before your visit', urgentRules(), accordion('What to bring', para('Bring proof of your travel, your current passport and a photo. A valid book is cancelled at the visit.')))]};
}

// Book an urgent appointment: travel plans, then an office and a time, then a review.
async function bookPage(params, m, rd) {
  const [officeList, appts] = await Promise.all([rd('merrowby.offices.list'), rd('merrowby.appointments.list')]);
  const offices = officeList.offices.slice().sort((a, b) => a.town.localeCompare(b.town)), p = key => params.get(key) || '';
  const step = ['office', 'review'].includes(p('step')) && isDate(p('departure')) && p('destination') ? p('step') : 'travel';
  const open = appts.appointments.find(a => a.appointment_status === 'booked');
  const keep = extra => '#/appointments/new?' + new URLSearchParams(Object.entries({departure:p('departure'), destination:p('destination'), visa:p('visa'),
    office:p('office'), slot:p('slot'), ...extra}).filter(([, v]) => v)).toString();
  const names = [['travel', 'Travel plans'], ['office', 'Office and time'], ['review', 'Review and confirm']];
  const index = names.findIndex(n => n[0] === step);
  const subnav = el('ol', {class:'step-list'}, names.map(([key, label], i) => el('li', {class:i === index ? 'current' : i < index ? 'done' : null},
    i <= index ? el('a', {href:keep({step:key === 'travel' ? '' : key}), 'aria-current':i === index ? 'step' : null}, el('span', {class:'step-number'}, String(i + 1)), el('span', {}, label)) :
      el('span', {class:'step-off'}, el('span', {class:'step-number'}, String(i + 1)), el('span', {}, label)))));
  const notice = open ? alertBox('info', 'You already have an appointment', para('Your appointment at the ' + open.office_name + ' is on ' + fmtLongDate(localDate(open.starts_at)) + ' at ' +
    fmtTime(open.starts_at) + '. To change it, go to ', link('My appointments', '#/appointments'), '.')) : null;
  const zoneOf = id => (offices.find(o => o.id === id) || {}).time_zone;
  // Slots are searched from today up to the day before departure, within the tool's 31-day limit.
  const searchWindow = () => { const t = todayLocal(), last = [shiftDate(p('departure'), -1), shiftDate(t, 30)].sort()[0]; return {from:t, to:last}; };
  let body;
  if (step === 'travel') {
    const departure = el('input', {type:'date', value:p('departure'), min:todayLocal()});
    const destination = textInput(p('destination'), {maxlength:60, autocomplete:'off'});
    const visa = yesNo(p('visa') || null, 'Must you get a foreign visa before you travel?', 'An appointment can be booked earlier when a visa is needed.');
    const form = el('form', {class:'form', novalidate:true}, field('Date of your international departure', departure), field('Country you are traveling to', destination), visa.node,
      actions(submit('Continue')));
    wire(form, 'merrowby.appointment.book', async () => {
      const d = departure.value, t = todayLocal(), u = ctx.rules.urgent;
      if (!d) throw local('Enter the date of your international departure.');
      if (!isDate(d)) throw local(BAD_DATE);
      if (d < t) throw local('That date has passed. Enter the date you leave.');
      if (d === t) throw local('An appointment must be before the day you leave, so none can be booked for a departure today.');
      if (!destination.value.trim()) throw local('Enter the country you are traveling to.');
      if (!visa.value) throw local('Answer the visa question.');
      const days = visa.value === 'yes' ? u.visa_days : u.days;
      if (d > shiftDate(t, days)) {
        throw local('Your departure is more than ' + days + ' days away, so it is too far for an urgent appointment. Booking for this trip opens on ' + fmtDate(shiftDate(d, -days)) + '.');
      }
      return {to:'#/appointments/new?' + new URLSearchParams(Object.entries({departure:d, destination:destination.value.trim(), visa:visa.value, office:p('office'),
        slot:p('slot'), step:'office'}).filter(([, v]) => v)).toString()};
    }, {keep:false});
    body = [notice, para('Tell us about your trip first. The next step shows the times each office has released before the day you leave.'), form];
  } else {
    const plans = summary([['Departure', fmtDate(p('departure'))], ['Destination', p('destination')], ['Visa needed', p('visa') === 'yes' ? 'Yes' : 'No']]);
    const officeId = offices.some(o => o.id === p('office')) ? p('office') : offices[0]?.id;
    const range = searchWindow();
    let slots = [], error = null;
    if (officeId && range.to >= range.from) {
      try { slots = (await rd('merrowby.slots.search', {office_id:officeId, from:range.from, to:range.to})).slots; } catch (e) { if (e.code === 'host') throw e; error = e; }
    }
    if (step === 'office') {
      const officeChoice = choices(offices.map(o => [o.id, o.name, o.street + ', ' + o.town + ', ' + o.state]), officeId, {legend:'Choose a passport office',
        onchange:event => location.replace(keep({office:event.target.value, slot:'', step:'office'}))});
      const slotChoice = choices(slots.map(s => [s.id, fmtLongDate(localDate(s.starts_at, zoneOf(officeId))) + ', ' + fmtTime(s.starts_at, zoneOf(officeId)), plural(s.minutes, 'minute')]),
        slots.some(s => s.id === p('slot')) ? p('slot') : null, {legend:'Choose a time'});
      const form = el('form', {class:'form', novalidate:true}, officeChoice.node,
        error ? alertBox('error', 'We could not show times', el('p', {}, explain(error))) : slots.length ? slotChoice.node :
          para('No times are available at this office before your departure. Choose another office, or check again later.'),
        actions(submit('Continue'), el('a', {href:keep({step:''}), class:'btn secondary'}, 'Back')));
      wire(form, 'merrowby.appointment.book', async () => {
        if (!slotChoice.value) throw local('Choose a time.');
        return {to:keep({office:officeId, slot:slotChoice.value, step:'review'})};
      }, {keep:false});
      body = [notice, el('h2', {class:'sub'}, 'Your travel plans'), plans, para(el('a', {href:keep({step:''})}, 'Change your travel plans')), form];
    } else {
      const slot = slots.find(s => s.id === p('slot')), o = offices.find(x => x.id === officeId);
      if (!slot) {
        body = [notice, alertBox('warning', 'That time is not available', para('It may have been booked, or it is after your departure. Choose another time.')),
          actions(linkButton('Choose another time', keep({step:'office', slot:''})))];
      } else {
        const deadline = new Date(Date.parse(slot.starts_at) - ctx.rules.urgent.change_cutoff_hours * 3600000).toISOString();
        const form = el('form', {class:'form', novalidate:true}, actions(submit('Confirm appointment'), el('a', {href:keep({step:'office'}), class:'btn secondary'}, 'Back')));
        wire(form, 'merrowby.appointment.book', async version => {
          const out = await write('merrowby.appointment.book', {slot_id:slot.id, departure_on:p('departure'), destination_country:p('destination'), visa_needed:p('visa') === 'yes'}, version);
          return {to:'#/appointments', message:'Your appointment is booked for ' + fmtLongDate(localDate(out.starts_at, o.time_zone)) + ' at ' + fmtTime(out.starts_at, o.time_zone) + ' at the ' + o.name + '.'};
        });
        body = [notice, el('h2', {class:'sub'}, 'Your appointment'), summary([['Office', el('span', {}, o.name, el('br'), o.street + ', ' + o.town + ', ' + o.state + ' ' + o.postal_code)],
          ['Date', fmtLongDate(localDate(slot.starts_at, o.time_zone))], ['Time', fmtTime(slot.starts_at, o.time_zone) + ', ' + plural(slot.minutes, 'minute')],
          ['Departure', fmtDate(p('departure'))], ['Destination', p('destination')], ['Visa needed', p('visa') === 'yes' ? 'Yes' : 'No']]),
        para('You can reschedule or cancel until ' + fmtWhen(deadline, o.time_zone) + '. Bring proof of your travel and the passport you have.'), form];
      }
    }
  }
  return {title:'Book an urgent appointment', section:'urgent', current:'#/appointments/new', subnav, related:['#/offices', '#/appointments', '#/times'],
    kicker:'Step ' + (index + 1) + ' of 3: ' + names[index][1], lead:'For international travel within ' + ctx.rules.urgent.days + ' days, or ' + ctx.rules.urgent.visa_days + ' days if you need a visa.', body, toc:false};
}

// My appointments.
async function appointmentsPage(params, m, rd) {
  const [appts, officeList] = await Promise.all([rd('merrowby.appointments.list'), rd('merrowby.offices.list')]);
  const offices = new Map(officeList.offices.map(o => [o.id, o]));
  const open = appts.appointments.find(a => a.appointment_status === 'booked');
  const past = appts.appointments.filter(a => a !== open).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const zone = a => (offices.get(a.office_id) || {}).time_zone;
  const ends = a => new Date(Date.parse(a.starts_at) + a.minutes * 60000).toISOString();
  let current;
  if (open) {
    const o = offices.get(open.office_id);
    current = el('article', {class:'doc-card appointment'}, el('header', {}, el('h3', {}, fmtLongDate(localDate(open.starts_at, zone(open))) + ', ' + fmtTime(open.starts_at, zone(open))),
      badge(APPOINTMENT[open.appointment_status], APPOINTMENT_TONE[open.appointment_status])),
    summary([['Office', el('span', {}, open.office_name, o ? el('br') : null, o ? o.street + ', ' + o.town + ', ' + o.state + ' ' + o.postal_code : null)],
      ['Time', fmtTime(open.starts_at, zone(open)) + ' to ' + fmtTime(ends(open), zone(open))], ['Departure', fmtDate(open.departure_on)], ['Destination', open.destination_country],
      ['Visa needed', open.visa_needed ? 'Yes' : 'No'], ['Booked', fmtWhen(open.booked_at)],
      ['Changes', open.change_open ? 'You can reschedule or cancel until ' + fmtWhen(open.change_deadline, zone(open)) + '.' :
        'The time to change this appointment online ended at ' + fmtWhen(open.change_deadline, zone(open)) + '.']]),
    actions(can('merrowby.appointment.reschedule') ? button('Reschedule', () => rescheduleDialog(open, o), 'secondary') : null,
      can('merrowby.appointment.cancel') ? button('Cancel appointment', () => cancelDialog(open), 'danger-outline') : null));
  } else current = [para('You have no open appointment.'), actions(linkButton('Book an urgent appointment', '#/appointments/new'))];
  const outcome = a => a.appointment_status === 'attended' && a.outcome ? 'Your application was taken (' + appLabel(a.outcome.office_application_id) + '). Your new book is ready on ' +
    fmtDate(a.outcome.ready_on) + '.' : a.appointment_status === 'no_show' ? 'You did not attend.' : a.appointment_status === 'cancelled' ? 'Cancelled on ' + fmtWhen(a.closed_at) + '.' : 'Not recorded yet.';
  return {title:'My appointments', section:'urgent', current:'#/appointments', related:['#/appointments/new', '#/offices', '#/notices'],
    lead:'Your urgent travel appointment at a passport office, and the appointments you had before.',
    body:[
      section('open', 'Your open appointment', current),
      section('past', 'Past appointments', table(['When', 'Office', 'Travel', 'Status', 'Outcome'], past.map(a => [fmtWhen(a.starts_at, zone(a)), a.office_name,
        'Departure ' + fmtDate(a.departure_on) + ' to ' + a.destination_country + (a.visa_needed ? ', visa needed' : ''), badge(APPOINTMENT[a.appointment_status], APPOINTMENT_TONE[a.appointment_status]),
        a.outcome?.office_application_id ? el('span', {}, outcome(a), ' ', link('View the application', '#/applications/' + encodeURIComponent(a.outcome.office_application_id))) : outcome(a)]),
      'You have no past appointments.')),
      section('rules', 'Changing an appointment', urgentRules())]};
}
async function rescheduleDialog(a, office) {
  const zone = office ? office.time_zone : ctx.zone, t = todayLocal(), last = [shiftDate(a.departure_on, -1), shiftDate(t, 30)].sort()[0];
  let slots = [], problemText = null;
  try { if (last >= t) slots = (await call('merrowby.slots.search', {office_id:a.office_id, from:t, to:last})).slots; } catch (e) { problemText = explain(e); }
  const choice = choices(slots.map(s => [s.id, fmtLongDate(localDate(s.starts_at, zone)) + ', ' + fmtTime(s.starts_at, zone), plural(s.minutes, 'minute')]), null, {legend:'Choose a new time'});
  openDialog({title:'Reschedule your appointment', intro:'Your appointment is now on ' + fmtLongDate(localDate(a.starts_at, zone)) + ' at ' + fmtTime(a.starts_at, zone) + ' at the ' + a.office_name +
    '. Choose another time at the same office before your departure.',
  body:[problemText ? alertBox('error', null, para(problemText)) : slots.length ? choice.node : para('No other times are available before your departure.')],
  submitLabel:'Move my appointment', dismiss:'Keep my time', tool:'merrowby.appointment.reschedule',
  onSubmit:async version => {
    if (!choice.value) throw local('Choose a new time.');
    const out = await write('merrowby.appointment.reschedule', {id:a.id, slot_id:choice.value}, version);
    return {message:'Your appointment was moved to ' + fmtLongDate(localDate(out.starts_at, zone)) + ' at ' + fmtTime(out.starts_at, zone) + '.'};
  }});
}
function cancelDialog(a) {
  openDialog({title:'Cancel your appointment?', intro:'Your appointment on ' + fmtLongDate(localDate(a.starts_at)) + ' at ' + fmtTime(a.starts_at) + ' at the ' + a.office_name +
    ' is cancelled, and the time is released. You can book again if a time is available.', submitLabel:'Cancel appointment', tone:'danger', dismiss:'Keep my appointment',
  tool:'merrowby.appointment.cancel',
  onSubmit:async version => {
    await write('merrowby.appointment.cancel', {id:a.id}, version);
    return {message:'Your appointment was cancelled.'};
  }});
}

// Report lost or stolen.
async function reportPage(params, m, rd) {
  const docs = sortDocs((await rd('merrowby.documents.list')).documents);
  const reportable = docs.filter(d => d.in_hand && !d.document_status.startsWith('reported_')), others = docs.filter(d => !reportable.includes(d));
  const preset = reportable.some(d => d.id === params.get('document')) ? params.get('document') : null;
  const which = choices(reportable.map(d => [d.id, docLabel(d), validityText(d) + '. Issued ' + fmtDate(d.issued_on) + ', expires ' + fmtDate(d.expires_on) + '.']), preset,
    {legend:'Which passport is lost or stolen?'});
  if (preset) which.node.dataset.fromAddress = '';
  const kind = choices([['lost', 'It is lost'], ['stolen', 'It was stolen']], null, {legend:'What happened?'});
  const date = el('input', {type:'date', max:todayLocal()});
  const place = textInput('', {maxlength:200});
  const confirm = el('input', {type:'checkbox', id:uid()});
  const form = el('form', {class:'form', novalidate:true}, which.node, kind.node, field('Date it went missing', date, 'Your best estimate.'),
    field('Where it went missing', place, 'For example, a town, a station or "at home".'),
    alertBox('warning', 'A report is permanent', para('As soon as you submit this report, the passport is no longer valid for travel. It stays invalid even if you find it later. You will need a new passport to travel.')),
    el('div', {class:'choice checkbox ack'}, confirm, el('label', {for:confirm.id}, 'I understand that this report is permanent and that the passport becomes invalid for travel at once.')),
    actions(submit('Submit report', 'danger')));
  wire(form, 'merrowby.document.report', async version => {
    if (!which.value) throw local('Choose the passport you are reporting.');
    if (!kind.value) throw local('Choose whether it is lost or stolen.');
    if (!date.value) throw local('Enter the date it went missing.');
    if (!isDate(date.value)) throw local(BAD_DATE);
    const doc = reportable.find(d => d.id === which.value);
    await write('merrowby.document.report', {document_id:doc.id, kind:kind.value, missing_on:date.value, place:place.value, confirm_permanent:confirm.checked}, version);
    return {to:'#/documents', message:'Your ' + docLabel(doc).toLowerCase() + ' was reported ' + kind.value + '. It is no longer valid for travel.'};
  });
  const why = d => d.document_status.startsWith('reported_') ? 'already reported' : d.shipment && !d.in_hand ? 'not delivered to you yet' : 'not in your hands';
  return {title:'Report a lost or stolen passport', section:'passports', current:'#/report', related:['#/documents', '#/appointments/new', '#/notices'],
    lead:'Report a passport book or card that you no longer have. We record the report at once, and the passport can never be used again.',
    body:[
      section('report', 'Your report', reportable.length && can('merrowby.document.report') ? form : para('You have no passport in your hands that can be reported.'),
        others.length ? para('Not listed: ' + listText(others.map(d => docLabel(d).toLowerCase() + ' (' + why(d) + ')')) + '.') : null),
      section('after', 'After you report',
        accordion('If you find your passport', para('You cannot use it. A passport reported lost or stolen stays invalid for travel even if you find it later.')),
        accordion('Getting a new passport', para('A passport reported lost or stolen cannot be renewed online. If you travel soon, book an urgent appointment at a passport office. ',
          link('Book an urgent appointment', '#/appointments/new'))))]};
}

// Notices, newest first.
async function noticesPage() {
  const list = ctx.notices.slice().reverse().sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  const target = n => {
    const o = n.data.source_object;
    return o.object_type === 'application' ? link('View ' + appLabel(o.object_id), '#/applications/' + encodeURIComponent(o.object_id)) :
      o.object_type === 'appointment' ? link('View my appointments', '#/appointments') : link('View my documents', '#/documents');
  };
  return {title:'Notices', section:'after', current:'#/notices', related:['#/applications', '#/appointments', '#/account'],
    lead:'The notices we sent you about your applications, deliveries, appointments and reports, newest first. We also send each one to ' + ctx.account.contact_email + '.',
    body:[section('list', 'Your notices', list.length ? el('ol', {class:'notices'}, list.map(n => el('li', {}, el('article', {class:'notice'},
      el('h3', {}, n.data.content.title), el('p', {class:'meta'}, fmtWhen(n.time)), el('p', {}, n.data.content.body.text), el('p', {}, target(n)))))) :
      para('You have no notices yet.'))]};
}

// Search: the portal's pages whose title or description contains the words, most matches first.
function searchPage(params) {
  const q = (params.get('q') || '').trim(), words = q.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const hits = Object.entries(PAGES).map(([href, [title, text]]) => [href, title, text, words.filter(w => (title + ' ' + text).toLowerCase().includes(w)).length])
    .filter(h => h[3] > 0).sort((x, y) => y[3] - x[3]);
  return {title:'Search results', toc:false, lead:q ? 'Pages of the Merrowby portal that match "' + q + '".' : 'Search the pages of the Merrowby portal.',
    body:[section('results', q ? plural(hits.length, 'page') + ' found' : 'Search', hits.length ? el('ul', {class:'results'}, hits.map(([href, title, text]) =>
      el('li', {}, el('a', {href, class:'result-title'}, title), el('p', {}, text)))) :
      para(q ? 'No page matches "' + q + '". Try another word, or use the menu above.' : 'Type what you are looking for in the search box at the top of the page.'))]};
}

// Start: exchange the one-time access link for a session, then show the page in the address.
async function start() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + '#/home');
      ({csrf} = await http('/session', {token}));
    } else ({csrf} = await http('/session'));
  } catch (error) {
    root().replaceChildren(el('div', {class:'problem standalone'}, alertBox('error', 'Merrowby is locked',
      // The Host's own refusal repeats this instruction, so only other errors are added.
      el('p', {}, 'Open the access link that the Merrowby host printed when it started.' + (error.message && !/access link/i.test(error.message) ? ' ' + error.message : '')))));
    root().setAttribute('aria-busy', 'false');
    return;
  }
  shell();
  if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', location.pathname + '#/home');
  window.addEventListener('hashchange', () => render());
  await render();
}
start();
