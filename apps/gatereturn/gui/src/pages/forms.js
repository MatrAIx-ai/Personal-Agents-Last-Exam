// W1 forms: file a report (airport form like SEA's Odin page; airline form like Delta's Lost Report), amend, transfer.
// Every write is reports.preview, a review of the server's terms, then reports.confirm with the preview ID.
import {h, link, img, field, notice, when, day, clock, localDateInput, localTimeInput, deskInstant, itemTitle, placeText, titleCase, countryName, money} from '/src/ui.js';
import {review as reviewDialog, conflictBanner} from '/src/pages/review.js';
const review = (ctx, app, options) => reviewDialog(app, options);

const ONBOARD = 'On Board the Aircraft';
const DAY = 24 * 3600 * 1000;

// --- Drafts (shared by every form, here and in mine.js) -----------------------------------------------------
// A draft holds what the traveler entered, the values the form started from and the Core version those values were
// read at. A form with nothing entered and no message pending just shows the current state, so each visit (and each
// automatic refresh) reads it again at the current version: only real input keeps its first version, and only then is
// a write refused as stale when GateReturn changed meanwhile. After "Refresh now" (observed cleared) the form takes
// the current values for the fields the traveler did not touch and keeps the ones they changed.
const drafts = new Map();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const changed = draft => !same(draft.values, draft.initial);
export function draftFor(key, initial, version) {
  let draft = drafts.get(key);
  if (!draft) drafts.set(key, draft = {values: structuredClone(initial), initial: structuredClone(initial), errors: {}, banner: null, observed: version});
  else if (!changed(draft) && !draft.banner) Object.assign(draft, {values: structuredClone(initial), initial: structuredClone(initial), errors: {}, observed: version});
  else if (!draft.observed) {
    for (const name of Object.keys(initial)) if (same(draft.values[name], draft.initial[name])) draft.values[name] = structuredClone(initial[name]);
    Object.assign(draft, {initial: structuredClone(initial), observed: version});
  }
  return draft;
}
export const dropDraft = key => drafts.delete(key);
// When the form behind a draft is gone (the report closed, the referral or match was replaced), what was typed for it
// is dropped too.
export function dropDrafts(prefix) { for (const key of [...drafts.keys()]) if (key.startsWith(prefix)) drafts.delete(key); }

// Field errors and the summary above a form follow draft.errors in place: correcting a field clears its message, and
// the summary lists what is still wrong and disappears with the last error, including when the form passes and the
// review opens.
function syncErrors(draft) {
  for (const wrapper of document.querySelectorAll('[data-field]')) {
    const name = wrapper.dataset.field;
    const message = draft.errors[name] || '';
    wrapper.classList.toggle('has-error', Boolean(message));
    const control = document.getElementById('f-' + name);
    if (control) { if (message) control.setAttribute('aria-invalid', 'true'); else control.removeAttribute('aria-invalid'); }
    const text = wrapper.querySelector('.error');
    if (text) { text.textContent = message; if (message) text.setAttribute('role', 'alert'); else text.removeAttribute('role'); }
  }
  draft.showSummary?.();
}
function summaryBox(draft, title, {list = true} = {}) {
  const box = h('div', {class: 'form-summary', tabindex: '-1'});
  draft.showSummary = () => {
    const messages = Object.values(draft.errors);
    box.replaceChildren(...(messages.length ? [notice('error', title, ...(list ? [messages.join(' ')] : []))] : []));
  };
  draft.showSummary();
  return box;
}
// Messages about the last attempt (refused write, nothing to save). They go as soon as the form is sent again.
function bannerBox(draft, app, kept) {
  return h('div', {class: 'form-banner', tabindex: '-1'}, draft.banner ? conflictBanner(draft, draft.banner, () => app.refresh(), kept) : null);
}
async function showRefusal(app, draft, error) {
  draft.banner = error;
  await app.refresh();
  document.querySelector('.form-banner')?.focus();
}

function input(draft, name, attrs = {}) {
  return h('input', {id: 'f-' + name, name, value: draft.values[name] ?? '', 'aria-invalid': draft.errors[name] ? 'true' : null,
    'aria-describedby': 'f-' + name + '-error', ...attrs,
    oninput: event => { draft.values[name] = event.target.value; clearError(draft, name); }});
}
function textarea(draft, name, attrs = {}) {
  return h('textarea', {id: 'f-' + name, name, rows: 3, 'aria-invalid': draft.errors[name] ? 'true' : null, 'aria-describedby': 'f-' + name + '-error', ...attrs,
    oninput: event => { draft.values[name] = event.target.value; clearError(draft, name); }}, draft.values[name] ?? '');
}
function select(draft, name, options, attrs = {}, onchange) {
  return h('select', {id: 'f-' + name, name, 'aria-invalid': draft.errors[name] ? 'true' : null, 'aria-describedby': 'f-' + name + '-error', ...attrs,
    onchange: event => { draft.values[name] = event.target.value; clearError(draft, name); onchange?.(event.target.value); }},
  ...options.map(([value, label, extra = {}]) => h('option', {value, selected: String(draft.values[name] ?? '') === value, ...extra}, label)));
}
function clearError(draft, name) {
  if (!draft.errors[name]) return;
  delete draft.errors[name];
  syncErrors(draft);
}
function F(draft, label, name, control, options = {}) {
  const wrapper = field(label, control, {id: 'f-' + name, error: draft.errors[name], ...options});
  wrapper.dataset.field = name;
  return wrapper;
}

function categoryOptions(ctx) {
  return [['', 'Select category'], ...ctx.categories.map(row => row.supported
    ? [row.id, row.reference_category + ' — ' + row.label.toLowerCase()]
    : ['unsupported:' + row.reference_category, row.reference_category + ' (call the desk)', {disabled: true}])];
}

// Values shared by every report form.
function blankReport(ctx, place = '') {
  return {item_name: '', category: '', brand: '', model: '', color: '', material: '', description: '', date: '', start: '', end: '',
    flight: '', place, details: '', preferred_return: '', ack: false};
}
function fromReport(report) {
  return {item_name: report.item?.name || '', category: report.category, brand: report.item?.brand || '', model: report.item?.model || '',
    color: report.item?.color || '', material: report.item?.material || '', description: report.description,
    date: localDateInput(report.loss_window.start), start: localTimeInput(report.loss_window.start), end: localTimeInput(report.loss_window.end),
    flight: report.flight || '', place: report.location.area, details: report.location.details || '', preferred_return: report.preferred_return || ''};
}

// Desks hold found items for the category's hold (30 days on the SEA page), so a report covers a loss on one of the
// hold's days up to the day it is filed; an update is measured from the day the report was filed. The server applies
// the same rule (src/operations.cjs).
function oldestLoss(ctx, category, filedAt) {
  const supported = ctx.categories.filter(row => row.supported);
  const days = supported.find(row => row.id === category)?.hold_days || Math.min(...supported.map(row => row.hold_days));
  const iso = new Date(Date.parse(filedAt || ctx.now) - days * DAY).toISOString();
  return {days, date: localDateInput(iso), text: day(iso, {year: true, weekday: false})};
}
const lossFieldOf = (ctx, draft, filedAt) => () => draft.values.date && draft.values.date < oldestLoss(ctx, draft.values.category, filedAt).date ? 'date' : 'end';
// A flight is an airline code and flight number as flights are listed: two characters or a three-letter ICAO code, one
// to four digits and an optional suffix ("AS 1187", "B6 57", "DAL2047"). The server applies the same rule.
const FLIGHT = /^(?:[A-Z][A-Z0-9]|[0-9][A-Z]|[A-Z]{3})[ -]?\d{1,4}[A-Z]?$/;
const flightCode = text => String(text).trim().toUpperCase().replace(/\s+/g, ' ');

// sameWindow: an update that leaves the stored loss time alone keeps it as it is, so it is not checked again.
function validate(ctx, draft, {ack = true, needReturn = true, needFlight = false, filedAt = null, sameWindow = false} = {}) {
  const v = draft.values;
  const errors = {};
  const need = (name, message) => { if (!String(v[name] ?? '').trim()) errors[name] = message; };
  need('item_name', 'Enter what you lost, for example "Black JBL Tour One M2 headphones".');
  need('category', 'Choose a category.');
  need('description', 'Describe the item so the desk can recognize it.');
  need('date', 'Enter the date you lost it.');
  need('start', 'Enter when you last had it.');
  need('end', 'Enter when you noticed it was missing.');
  need('place', 'Choose where you lost it.');
  if (needFlight) need('flight', 'Enter the flight number, for example AS 1187.');
  if (needReturn) need('preferred_return', 'Choose how you would like it returned.');
  if (ack && !v.ack) errors.ack = 'Please acknowledge the privacy policy and terms.';
  // Checked in the order the fields appear (Date Lost, then the flight), so the summary reads in the same order.
  const oldest = oldestLoss(ctx, v.category, filedAt);
  if (!sameWindow && !errors.date && v.date < oldest.date) {
    errors.date = 'Enter a date on or after ' + oldest.text + '. Desks hold found items for ' + oldest.days + ' days, so a report covers a loss in the ' +
      oldest.days + ' days before it is filed. For an older loss, call the desk.';
  }
  if (!errors.flight && v.flight?.trim() && !FLIGHT.test(flightCode(v.flight))) errors.flight = 'Enter the airline code and flight number, for example AS 1187.';
  if (!sameWindow && !errors.date && !errors.start && !errors.end) {
    const start = Date.parse(deskInstant(v.date, v.start));
    const end = Date.parse(deskInstant(v.date, v.end));
    if (!(start < end)) errors.end = 'This must be later than the time you last had it.';
    else if (end > Date.parse(ctx.now)) errors.end = 'This cannot be in the future (desk time is ' + when(ctx.now) + ').';
  }
  draft.errors = errors;
  return !Object.keys(errors).length;
}
// A refused validation shows every message in place and moves focus to the summary, which lists them.
function refuse(draft, summary) {
  syncErrors(draft);
  (summary.firstChild ? summary : document.querySelector('[aria-invalid="true"]'))?.focus();
}

function reportArgs(ctx, v) {
  const place = ctx.places.find(row => row.value === v.place);
  const item = Object.fromEntries(Object.entries({name: v.item_name, brand: v.brand, model: v.model, color: v.color, material: v.material})
    .map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value));
  return {
    category: v.category, description: v.description.trim(),
    location: {kind: place.kind, area: place.value, ...(v.details.trim() ? {details: v.details.trim()} : {})},
    loss_window: {start: deskInstant(v.date, v.start), end: deskInstant(v.date, v.end)},
    item, ...(v.flight.trim() ? {flight: flightCode(v.flight)} : {}), ...(v.preferred_return ? {preferred_return: v.preferred_return} : {})
  };
}

async function previewReport(app, args, observed) {
  const result = await app.write('reports.preview', args, observed);
  return {...result, kind: 'reports'};
}

// Sends a preview with the form's Submit disabled, and enables it again before the review opens, so focus can return
// to it after Back or Escape. Returns null when the preview was refused (the refusal is then shown on the form).
// lossField names the field a refused loss date or time belongs to.
async function sendPreview(app, draft, button, enabled, args, lossField = () => 'end') {
  button.disabled = true;
  try {
    return await previewReport(app, args, draft.observed);
  } catch (error) {
    if (error.code === 'invalid_loss_window') draft.errors[lossField()] = error.message;
    await showRefusal(app, draft, error);
    return null;
  } finally {
    button.disabled = !enabled();
  }
}

function contactFields(ctx) {
  const account = ctx.account;
  const [first, ...rest] = account.name.split(' ');
  const home = account.home_address || {};
  const ro = (id, label, value, wide) => field(label, h('input', {id, value: value || '', readonly: true, class: 'readonly'}), {id, wide});
  return [ro('c-first', 'First Name', first), ro('c-last', 'Last Name', rest.join(' ')), ro('c-phone', 'Phone', account.phone),
    ro('c-updates', 'Updates', 'Posted to Notices in your account'), ro('c-street', 'Street Address', home.line1, true),
    ro('c-city', 'City', home.city), ro('c-country', 'Country', countryName(home.country)),
    ro('c-region', 'State / Region', home.region), ro('c-postal', 'Postal Code', home.postal_code)];
}

// Suggestions for Brand and Model: the makes and models from real product pages that desks.list returns.
function modelLists(ctx) {
  const models = ctx.categories.flatMap(row => row.models || []);
  return [h('datalist', {id: 'dl-brand'}, ...[...new Set(models.map(row => row.brand))].map(brand => h('option', {value: brand}))),
    h('datalist', {id: 'dl-model'}, ...models.map(row => h('option', {value: row.model}, row.brand)))];
}

function placeOptions(ctx) {
  return [['', 'Select place'], ...ctx.places.map(row => [row.value, row.value])];
}

// --- Airport report (SEA / Odin layout) -------------------------------------------------------------

export async function reportForm(ctx, app) {
  document.title = 'Report Lost Items · GateReturn';
  const key = '/report';
  const preset = ctx.query.get('where') === 'onboard' ? ONBOARD : '';
  const draft = draftFor(key, blankReport(ctx, preset), app.currentVersion());
  app.setGuard(() => changed(draft));
  const routing = h('p', {class: 'hint routing', id: 'routing'});
  const showRouting = value => {
    const place = ctx.places.find(row => row.value === value);
    routing.replaceChildren(place ? h('span', {}, 'Handled by ', h('strong', {}, ctx.desks.find(row => row.id === place.desk_id).name),
      place.desk_id === 'airline' ? h('span', {}, ' — or use the ', link('/airline/report', {}, 'airline desk form'), '.') : '.') : 'The desk that handles this place replies to your report.');
  };
  showRouting(draft.values.place);
  const submit = h('button', {type: 'submit', class: 'button button-block', disabled: !draft.values.ack}, 'Submit Report');
  const ack = h('input', {type: 'checkbox', id: 'f-ack', name: 'ack', checked: draft.values.ack, onchange: event => {
    draft.values.ack = event.target.checked; submit.disabled = !event.target.checked; clearError(draft, 'ack');
  }});
  const summary = summaryBox(draft, 'Please fix the highlighted fields.');
  const banner = bannerBox(draft, app);
  const serialHelp = h('details', {class: 'serial-help', id: 'serial-help'}, h('summary', {}, h('span', {}, 'How to find the serial number'), h('span', {class: 'show'}, 'Show')),
    h('p', {}, 'Headphones: inside the headband or under an ear cushion, and on the box. Apple products: Settings › General › About on a paired iPhone. Keep it for the proof step; do not type it here.'));

  const form = h('form', {class: 'portal-card', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    const opener = event.submitter || submit;
    draft.banner = null;
    banner.replaceChildren();
    if (!validate(ctx, draft)) return refuse(draft, summary);
    syncErrors(draft);
    const args = {action: 'file', ...reportArgs(ctx, draft.values)};
    const preview = await sendPreview(app, draft, submit, () => draft.values.ack, args, lossFieldOf(ctx, draft));
    if (!preview) return;
    const desk = ctx.desks.find(row => row.id === preview.terms.desk_id);
    // The preview itself commits (it stores the review) and moves GateReturn to a new version. If the traveler goes
    // Back, the form adopts that version, so submitting again does not report a change made by someone else.
    if (!await review(ctx, app, {
      title: 'Review your report', preview, confirmLabel: 'Submit report', opener,
      rows: [['Handled by', desk.name + ', ' + desk.office], ['Item', args.item.name], ['Category', titleCase(args.category)],
        ['Where', placeText(args.location)], ['When', day(args.loss_window.start, {year: true}) + ', ' + clock(args.loss_window.start) + '–' + clock(args.loss_window.end)],
        ['Flight', args.flight], ...returnRows(desk, args.preferred_return)],
      onConfirmed: result => { dropDraft(key); app.setGuard(null); app.navigate('/reports/' + result.report.reference, {flash: 'filed'}); }
    })) draft.observed = preview.version;
  }},
  banner,
  summary,
  ...modelLists(ctx),
  h('section', {class: 'form-section'}, h('h2', {class: 'section-label'}, 'Your contact information'),
    h('div', {class: 'grid2'}, ...contactFields(ctx))),
  h('section', {class: 'form-section'}, h('h2', {class: 'section-label'}, 'About the item'),
    h('div', {class: 'grid2'},
      F(draft, 'Item Name', 'item_name', input(draft, 'item_name', {placeholder: 'Black JBL Tour One M2 headphones', maxlength: 120}), {required: true, wide: true}),
      F(draft, 'Category', 'category', select(draft, 'category', categoryOptions(ctx)), {required: true}),
      F(draft, 'Brand', 'brand', input(draft, 'brand', {placeholder: 'Sony, Bose, Totes, Osprey…', maxlength: 80, list: 'dl-brand'})),
      F(draft, 'Model', 'model', input(draft, 'model', {placeholder: 'Tour One M2, Daylite Plus…', maxlength: 80, list: 'dl-model'})),
      F(draft, 'Color', 'color', input(draft, 'color', {placeholder: 'Black, navy, olive…', maxlength: 60})),
      F(draft, 'Material', 'material', input(draft, 'material', {placeholder: 'Leather, nylon, plastic…', maxlength: 60})),
      field('Serial Number', h('input', {id: 'f-serial', disabled: true, placeholder: 'Asked privately later'}),
        {id: 'f-serial', hint: 'Not needed now: if a desk finds a possible match, it asks for the serial number or receipt privately.'}),
      h('div', {class: 'field wide'}, serialHelp),
      F(draft, 'Description', 'description', textarea(draft, 'description', {placeholder: 'Any distinguishing details: case, stickers, scratches…', maxlength: 1500}), {required: true, wide: true}))),
  h('section', {class: 'form-section'}, h('h2', {class: 'section-label'}, 'Where you lost it'),
    h('div', {class: 'grid2'},
      F(draft, 'Date Lost', 'date', input(draft, 'date', {type: 'date', min: oldestLoss(ctx, draft.values.category).date, max: localDateInput(ctx.now)}), {required: true}),
      F(draft, 'Flight Number / Airline', 'flight', input(draft, 'flight', {placeholder: 'AS 1187', maxlength: 40})),
      F(draft, 'Last had it', 'start', input(draft, 'start', {type: 'time'}), {required: true, hint: 'Desk time (UTC−08:00)'}),
      F(draft, 'Noticed it was missing', 'end', input(draft, 'end', {type: 'time'}), {required: true}),
      F(draft, 'Where Lost', 'place', select(draft, 'place', placeOptions(ctx), {}, showRouting), {required: true}),
      h('div', {class: 'field'}, h('span', {class: 'label-spacer', 'aria-hidden': 'true'}), routing),
      F(draft, 'Location Details', 'details', input(draft, 'details', {placeholder: 'Anything else about where you lost it', maxlength: 240}), {wide: true}),
      h('div', {class: 'field wide' + (draft.errors.preferred_return ? ' has-error' : ''), dataset: {field: 'preferred_return'}}, h('span', {class: 'label', id: 'return-label'}, 'Preferred return method', h('span', {class: 'req'}, ' *')),
        returnChoice(draft),
        h('p', {class: 'hint'}, 'If we find your item, how would you like to receive it?'),
        h('p', {class: 'error', role: draft.errors.preferred_return ? 'alert' : null}, draft.errors.preferred_return || '')))),
  h('section', {class: 'form-section'},
    h('h2', {class: 'section-label'}, 'Photos (optional)'),
    h('div', {class: 'section-body'},
      h('p', {class: 'hint'}, 'Add photos of the item or where you lost it.'),
      h('div', {class: 'photo-drop'}, h('button', {type: 'button', class: 'photo-button', disabled: true, 'aria-describedby': 'photo-why'}, img('/media/upload.svg', '', {width: 18, height: 18}), ' Add photo'),
        h('p', {id: 'photo-why', class: 'hint'}, 'Photo upload is not available in GateReturn. Describe distinctive marks in the description instead.')))),
  h('div', {class: 'ack' + (draft.errors.ack ? ' has-error' : ''), dataset: {field: 'ack'}}, ack, h('label', {for: 'f-ack'}, 'I have read and acknowledge the ',
    link('/help#privacy', {}, 'Privacy Policy'), ' and ', link('/help#terms', {}, 'Terms of Service'), '.'),
  h('p', {class: 'error', role: draft.errors.ack ? 'alert' : null}, draft.errors.ack || '')),
  submit);

  return h('div', {class: 'portal'},
    h('header', {class: 'portal-band'}, h('div', {class: 'portal-band-inner'},
      link('/', {class: 'portal-logo', 'aria-label': 'GateReturn Lost and Found home'}, img('/media/logo-circle.svg', 'GateReturn airport lost property', {width: 320, height: 320, loading: 'eager'})),
      h('div', {class: 'portal-intro'},
        h('div', {class: 'lang'}, h('label', {class: 'sr-only', for: 'lang'}, 'Language'),
          h('select', {id: 'lang', disabled: true, 'aria-describedby': 'lang-why'}, h('option', {}, 'English')),
          h('p', {id: 'lang-why', class: 'lang-note'}, 'GateReturn is offered in English only.')),
        h('h1', {}, 'Report Lost Items'),
        h('p', {class: 'portal-lead'}, 'Please provide information on the lost item so we can contact you once your item is found.'),
        h('p', {}, 'This is the official lost property service for the GateReturn terminal and airline desks.'),
        h('p', {}, 'If you lost your item on the plane, please use the ', link('/airline/report', {}, 'airline desk form'), ': Airline Cabin Property runs its own lost and found service.'),
        h('p', {class: 'powered'}, link('/', {}, '← Back to Lost and Found'))))),
    h('main', {id: 'main', class: 'portal-body'}, form));
}

// The last rows of both report reviews. Filing is free; shipping is the fee of the desk that handles the report
// (desks.list), paid only if a return is booked and charged when it ships. A pickup shows no shipping row.
function returnRows(desk, preferred) {
  const shipping = preferred === 'shipping';
  return [['If found', shipping ? 'Ship it to me' : 'Pick it up in person'], ['Filing this report', 'Free'],
    ['Shipping', shipping ? money(desk.fee_cents) + ' per item when you book it, charged when it ships' : null]];
}

function returnChoice(draft) {
  const choose = value => event => {
    draft.values.preferred_return = value;
    for (const button of event.target.closest('.choice').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.value === value));
    clearError(draft, 'preferred_return');
  };
  return h('div', {class: 'choice', role: 'group', 'aria-labelledby': 'return-label'},
    h('button', {type: 'button', value: 'shipping', 'aria-pressed': String(draft.values.preferred_return === 'shipping'), onclick: choose('shipping')}, 'Ship it to me'),
    h('button', {type: 'button', value: 'pickup', 'aria-pressed': String(draft.values.preferred_return === 'pickup'), onclick: choose('pickup')}, 'Pick it up in person'));
}

// --- Airline desk report (Delta / NetTracer layout) ----------------------------------------------------

function lfCard(title, done, ...body) {
  return h('section', {class: 'lf-card'}, h('div', {class: 'lf-card-head'}, h('h2', {}, title), h('span', {class: 'lf-check' + (done ? ' is-done' : ''), 'aria-hidden': 'true'})),
    h('div', {class: 'lf-card-body'}, ...body));
}

export async function airlineForm(ctx, app) {
  document.title = 'Lost Report · Airline Cabin Property · GateReturn';
  const key = '/airline/report';
  const draft = draftFor(key, {...blankReport(ctx, ONBOARD), seat: ''}, app.currentVersion());
  app.setGuard(() => changed(draft));
  const v = draft.values;
  const submit = h('button', {type: 'submit', class: 'lf-submit', disabled: !v.ack}, 'Submit');
  const summary = summaryBox(draft, 'Please complete the required fields.');
  const banner = bannerBox(draft, app);
  const form = h('form', {class: 'lf-form', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    const opener = event.submitter || submit;
    draft.banner = null;
    banner.replaceChildren();
    v.details = v.seat;
    if (!validate(ctx, draft, {needFlight: true})) return refuse(draft, summary);
    syncErrors(draft);
    const args = {action: 'file', ...reportArgs(ctx, v)};
    const preview = await sendPreview(app, draft, submit, () => v.ack, args, lossFieldOf(ctx, draft));
    if (!preview) return;
    const desk = ctx.desks.find(row => row.id === preview.terms.desk_id);
    if (!await review(ctx, app, {title: 'Review your lost report', preview, confirmLabel: 'Submit report', opener,
      rows: [['Handled by', 'Airline Cabin Property'], ['Item', args.item.name], ['Flight', args.flight], ['Where on board', args.location.details],
        ['When', day(args.loss_window.start, {year: true}) + ', ' + clock(args.loss_window.start) + '–' + clock(args.loss_window.end)],
        ...returnRows(desk, args.preferred_return)],
      onConfirmed: result => { dropDraft(key); app.setGuard(null); app.navigate('/reports/' + result.report.reference, {flash: 'filed'}); }})) draft.observed = preview.version;
  }},
  banner,
  summary,
  lfCard('Item Information', v.item_name && v.category && v.description,
    h('h3', {}, 'Item'),
    F(draft, 'Item Type', 'category', select(draft, 'category', categoryOptions(ctx)), {required: true}),
    F(draft, 'Color/Pattern', 'color', input(draft, 'color', {placeholder: 'Black, navy, striped…', maxlength: 60})),
    F(draft, 'Item name', 'item_name', input(draft, 'item_name', {placeholder: 'Apple AirPods Max headphones', maxlength: 120}), {required: true}),
    F(draft, 'Brand', 'brand', input(draft, 'brand', {placeholder: 'Apple', maxlength: 80, list: 'dl-brand'})),
    F(draft, 'Model', 'model', input(draft, 'model', {placeholder: 'AirPods Max', maxlength: 80, list: 'dl-model'})),
    ...modelLists(ctx),
    F(draft, 'Anything else we should know?', 'description', textarea(draft, 'description', {placeholder: 'Share what makes your item unique', maxlength: 1500}), {required: true})),
  lfCard('Contact Information', true, ...contactFields(ctx).slice(0, 4).map(row => { row.classList.add('lf-ro'); return row; }),
    h('p', {class: 'hint'}, 'From your GateReturn account. ', link('/help#contact', {}, 'Need to change it?'))),
  lfCard('Additional Information', v.date && v.flight,
    F(draft, 'Date Lost', 'date', input(draft, 'date', {type: 'date', min: oldestLoss(ctx, v.category).date, max: localDateInput(ctx.now)}), {required: true}),
    F(draft, 'Boarded with it at', 'start', input(draft, 'start', {type: 'time'}), {required: true, hint: 'Desk time (UTC−08:00)'}),
    F(draft, 'Noticed it was missing', 'end', input(draft, 'end', {type: 'time'}), {required: true}),
    h('h3', {}, 'Flight'),
    F(draft, 'Flight Number', 'flight', input(draft, 'flight', {placeholder: 'AS 1187', maxlength: 40}), {required: true}),
    F(draft, 'Seat', 'seat', input(draft, 'seat', {placeholder: 'Seat 31F, under the seat in front', maxlength: 240})),
    F(draft, 'Preferred return', 'preferred_return', select(draft, 'preferred_return', [['', 'Select'], ['shipping', 'Ship it to me'], ['pickup', 'Pick it up in person']]), {required: true})),
  lfCard('Submit', v.ack,
    h('div', {class: 'ack' + (draft.errors.ack ? ' has-error' : ''), dataset: {field: 'ack'}}, h('input', {type: 'checkbox', id: 'f-ack', checked: v.ack, onchange: event => { v.ack = event.target.checked; submit.disabled = !v.ack; clearError(draft, 'ack'); }}),
      h('label', {for: 'f-ack'}, 'I have read and acknowledge the ', link('/help#privacy', {}, 'Privacy Policy'), ' and ', link('/help#terms', {}, 'Terms of Service'), '.'),
      h('p', {class: 'error'}, draft.errors.ack || '')),
    submit));
  return h('div', {class: 'lf-page'},
    h('h1', {}, 'Lost Report'),
    h('p', {class: 'lf-intro'}, 'Please fill in this form as accurately as possible: it helps us find your item and reunite it with you. To learn how we find lost items, see our ', link('/desks#faq', {}, 'FAQs'), '.'),
    form);
}

// --- Amend (W1) -----------------------------------------------------------------------------------------

async function ownReport(app, reference) {
  const {reports} = await app.readAll('reports.list', {}, 'reports');
  const summary = reports.find(row => row.reference === reference.toUpperCase());
  if (!summary) throw Object.assign(new Error('Report not found'), {code: 'not_found'});
  return (await app.read('reports.get', {report_id: summary.report_id})).report;
}

// What an update leaves in force of the desk's last reply, or null (the terms' current_reply).
function keptText(ctx, reply) {
  if (!reply?.kept) return null;
  if (reply.outcome === 'referral') return 'The referral to ' + ctx.desks.find(row => row.id === reply.destination_desk_id).name;
  const count = reply.possible_matches;
  return [count ? count === 1 ? 'The possible match' : 'The ' + count + ' possible matches' : null, reply.proof_pending ? count ? 'the proof under review' : 'The proof under review' : null].filter(Boolean).join(' and ');
}

export async function editForm(ctx, app, reference) {
  const report = await ownReport(app, reference);
  reference = report.reference;
  document.title = 'Update ' + reference + ' · GateReturn';
  const key = '/reports/' + reference + '/edit';
  if (report.status !== 'open') {
    dropDraft(key);
    return h('div', {class: 'wrap page narrow'}, h('h1', {class: 'page-title'}, 'Update report ' + reference),
      notice('info', 'This report can no longer be changed.', 'Only reports the desk is still working on can be updated.'), link('/reports/' + reference, {class: 'button'}, 'Back to the report'));
  }
  const draft = draftFor(key, {...fromReport(report), ack: true}, app.currentVersion());
  app.setGuard(() => changed(draft));
  const desk = ctx.desks.find(row => row.id === report.desk_id);
  const save = h('button', {type: 'submit', class: 'button'}, 'Review changes');
  const summary = summaryBox(draft, 'Please fix the highlighted fields.', {list: false});
  const banner = bannerBox(draft, app);
  const form = h('form', {class: 'card form-card', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    const opener = event.submitter || save;
    draft.banner = null;
    banner.replaceChildren();
    // Only what the traveler changed is sent, so saving one field never rewrites another (a loss time kept to the second,
    // or past midnight, stays as it was stored). An emptied flight or preferred return is removed.
    const edited = (...names) => names.some(name => String(draft.values[name]).trim() !== String(draft.initial[name]).trim());
    const sameWindow = !edited('date', 'start', 'end');
    if (!validate(ctx, draft, {ack: false, needReturn: false, filedAt: report.filed_at, sameWindow})) return refuse(draft, summary);
    syncErrors(draft);
    const all = reportArgs(ctx, draft.values);
    const changes = {
      ...(edited('item_name', 'brand', 'model', 'color', 'material') ? {item: all.item} : {}), ...(edited('category') ? {category: all.category} : {}),
      ...(edited('description') ? {description: all.description} : {}), ...(edited('place', 'details') ? {location: all.location} : {}), ...(sameWindow ? {} : {loss_window: all.loss_window}),
      ...(edited('flight') ? {flight: all.flight || null} : {}), ...(edited('preferred_return') ? {preferred_return: all.preferred_return || null} : {})
    };
    if (!Object.keys(changes).length) { banner.replaceChildren(notice('info', 'Nothing to save.', 'You have not changed anything yet.')); banner.focus(); return; }
    const args = {action: 'amend', report_id: report.report_id, ...changes};
    const preview = await sendPreview(app, draft, save, () => true, args, lossFieldOf(ctx, draft, report.filed_at));
    if (!preview) return;
    // The report as it will be stored, and what the update does to the desk's referral or possible matches.
    const {terms} = preview;
    if (!await review(ctx, app, {title: 'Review your changes', preview, confirmLabel: 'Save changes', opener, warning: terms.warning || null,
      rows: [['Report', reference], ['Item', terms.item?.name || itemTitle(report)], ['Brand and model', [terms.item?.brand, terms.item?.model].filter(Boolean).join(' ')], ['Color', terms.item?.color], ['Category', titleCase(terms.category)], ['Where', placeText(terms.location)],
        ['When', day(terms.loss_window.start, {year: true}) + ', ' + clock(terms.loss_window.start) + '–' + clock(terms.loss_window.end)],
        ['Flight', terms.flight || (report.flight ? 'Removed' : null)], ['Description', terms.description],
        ['If found', terms.preferred_return ? terms.preferred_return === 'shipping' ? 'Ship it to me' : 'Pick it up in person' : report.preferred_return ? 'Not specified' : null],
        ['Handled by', desk.name], ['Stays in force', keptText(ctx, terms.current_reply)]],
      onConfirmed: () => { dropDraft(key); app.setGuard(null); app.navigate('/reports/' + reference, {flash: 'updated'}); }})) draft.observed = preview.version;
  }},
  banner,
  summary,
  h('div', {class: 'grid2'},
    F(draft, 'Item Name', 'item_name', input(draft, 'item_name', {maxlength: 120}), {required: true, wide: true}),
    F(draft, 'Category', 'category', select(draft, 'category', categoryOptions(ctx)), {required: true}),
    F(draft, 'Color', 'color', input(draft, 'color', {maxlength: 60})),
    F(draft, 'Brand', 'brand', input(draft, 'brand', {maxlength: 80})),
    F(draft, 'Model', 'model', input(draft, 'model', {maxlength: 80})),
    F(draft, 'Description', 'description', textarea(draft, 'description', {maxlength: 1500}), {required: true, wide: true}),
    F(draft, 'Date Lost', 'date', input(draft, 'date', {type: 'date', min: oldestLoss(ctx, draft.values.category, report.filed_at).date, max: localDateInput(ctx.now)}), {required: true}),
    F(draft, 'Flight Number / Airline', 'flight', input(draft, 'flight', {maxlength: 40})),
    F(draft, 'Last had it', 'start', input(draft, 'start', {type: 'time'}), {required: true}),
    F(draft, 'Noticed it was missing', 'end', input(draft, 'end', {type: 'time'}), {required: true}),
    F(draft, 'Where Lost', 'place', select(draft, 'place', placeOptions(ctx)), {required: true}),
    F(draft, 'Location Details', 'details', input(draft, 'details', {maxlength: 240})),
    F(draft, 'Preferred return', 'preferred_return', select(draft, 'preferred_return', [['', 'Not specified'], ['shipping', 'Ship it to me'], ['pickup', 'Pick it up in person']]))),
  h('div', {class: 'form-actions'}, link('/reports/' + reference, {class: 'button button-quiet', onclick: () => { dropDraft(key); app.setGuard(null); }}, 'Cancel'), save));
  return h('div', {class: 'wrap page narrow'},
    h('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, h('ol', {}, h('li', {}, link('/reports', {}, 'My reports')), h('li', {}, link('/reports/' + reference, {}, reference)), h('li', {}, h('span', {'aria-current': 'page'}, 'Update')))),
    h('h1', {class: 'page-title'}, 'Update report ' + reference),
    h('p', {}, (report.desk_reply === 'referral' ? desk.name + ' referred this report to ' + ctx.desks.find(row => row.id === report.latest_response.destination_desk_id).name + '. Your changes go with it when you transfer it. '
      : desk.name + ' uses the updated details from the moment you save. ') + (report.revision > 1 ? 'Details last changed ' : 'Filed ') + when(report.revisions.at(-1).at) + '.'),
    form);
}

// --- Transfer after a referral (W1, airline layout) ------------------------------------------------------

export async function transferForm(ctx, app, reference) {
  const report = await ownReport(app, reference);
  reference = report.reference;
  document.title = 'Transfer ' + reference + ' · GateReturn';
  const reply = report.latest_response;
  const base = '/reports/' + reference + '/transfer';
  if (report.status !== 'open' || reply?.outcome !== 'referral') {
    dropDrafts(base);
    return h('div', {class: 'lf-page'}, h('h1', {}, 'Transfer report'),
      notice('info', 'There is no referral to act on.', 'A report moves to another desk only after its current desk refers it.'), link('/reports/' + reference, {class: 'lf-submit'}, 'Back to the report'));
  }
  const from = ctx.desks.find(row => row.id === report.desk_id);
  const to = ctx.desks.find(row => row.id === reply.destination_desk_id);
  const key = base + '@' + report.revision;
  const toOnboard = reply.destination_desk_id === 'airline';
  // An update may already name a place the new desk serves: the form starts from it.
  const known = ctx.places.find(row => row.value === report.location.area)?.desk_id === reply.destination_desk_id ? report.location : null;
  const draft = draftFor(key, {place: known?.area || (toOnboard ? ONBOARD : ''), details: known?.details || '', flight: report.flight || ''}, app.currentVersion());
  app.setGuard(() => changed(draft));
  const go = h('button', {type: 'submit', class: 'lf-submit'}, 'Review transfer');
  const banner = bannerBox(draft, app);
  const placeChoices = ctx.places.filter(row => row.desk_id === reply.destination_desk_id);
  const form = h('form', {class: 'lf-form', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    const opener = event.submitter || go;
    draft.banner = null;
    banner.replaceChildren();
    draft.errors = {};
    if (!draft.values.place) draft.errors.place = 'Choose where you lost it.';
    if (!draft.errors.place && draft.values.flight.trim() && !FLIGHT.test(flightCode(draft.values.flight))) draft.errors.flight = 'Enter the airline code and flight number, for example AS 1187.';
    syncErrors(draft);
    if (Object.keys(draft.errors).length) { document.querySelector('[aria-invalid="true"]')?.focus(); return; }
    const place = ctx.places.find(row => row.value === draft.values.place);
    const location = {kind: place.kind, area: place.value, ...(draft.values.details.trim() ? {details: draft.values.details.trim()} : {})};
    const args = {action: 'transfer', report_id: report.report_id, location, ...(draft.values.flight.trim() ? {flight: flightCode(draft.values.flight)} : {})};
    const preview = await sendPreview(app, draft, go, () => true, args);
    if (!preview) return;
    if (!await review(ctx, app, {title: 'Transfer to ' + to.name, preview, confirmLabel: 'Transfer report', opener,
      rows: [['Report', reference + ' (the reference stays the same)'], ['From', from.name], ['To', to.name + ', ' + to.office], ['Where', placeText(location)], ['Flight', args.flight]],
      onConfirmed: () => { dropDrafts(base); app.setGuard(null); app.navigate('/reports/' + reference, {flash: 'transferred'}); }})) draft.observed = preview.version;
  }},
  banner,
  lfCard('Referral', true, h('p', {}, from.name + ' referred report ' + reference + ' to ' + to.name + ' on ' + when(reply.at) + '.'),
    h('p', {}, 'Your item: ' + itemTitle(report) + '. Lost ' + day(report.loss_window.start, {year: true}) + '.'),
    report.claims.some(row => row.status === 'pending') ? notice('warn', null, 'Proof you sent to ' + from.name + ' is not passed on. You can send it to ' + to.name + ' if it finds a match.') : null),
  lfCard('Where you lost it', draft.values.place,
    h('div', {class: 'lf-row'}, F(draft, 'Where Lost', 'place', select(draft, 'place', [['', 'Select place'], ...placeChoices.map(row => [row.value, row.value])]), {required: true}),
      F(draft, 'Flight Number', 'flight', input(draft, 'flight', {placeholder: 'AS 1187', maxlength: 40}))),
    h('div', {class: 'lf-row'}, F(draft, 'Where exactly', 'details', input(draft, 'details', {placeholder: toOnboard ? 'Seat 31F, under the seat in front' : 'Seats by the gate counter', maxlength: 240}), {wide: true}))),
  lfCard('Confirm', false, h('p', {}, to.name + ' takes over the report. You keep the same reference and history.'),
    h('div', {class: 'form-actions'}, link('/reports/' + reference, {class: 'button button-quiet'}, 'Not now'), go)));
  return h('div', {class: 'lf-page'}, h('h1', {}, 'Transfer your report'),
    h('p', {class: 'lf-intro'}, 'Tell ' + to.name + ' where you lost the item, in the places it serves.'), form);
}
