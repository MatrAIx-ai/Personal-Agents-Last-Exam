// W1 forms: file a report (airport form like SEA's Odin page; airline form like Delta's Lost Report), amend, transfer.
// Every write is reports.preview, a review of the server's terms, then reports.confirm with the preview ID.
import {h, link, img, field, notice, when, day, clock, localDateInput, localTimeInput, deskInstant, itemTitle, placeText, titleCase} from '/src/ui.js';
import {review as reviewDialog} from '/src/pages/review.js';
const review = (ctx, app, options) => reviewDialog(app, options);

const drafts = new Map();
const ONBOARD = 'On Board the Aircraft';

function draftFor(key, initial) {
  if (!drafts.has(key)) drafts.set(key, {values: structuredClone(initial), initial: structuredClone(initial), errors: {}, banner: null});
  return drafts.get(key);
}
const changed = draft => JSON.stringify(draft.values) !== JSON.stringify(draft.initial);

function input(draft, name, attrs = {}) {
  const control = h('input', {id: 'f-' + name, name, value: draft.values[name] ?? '', 'aria-invalid': draft.errors[name] ? 'true' : null,
    'aria-describedby': 'f-' + name + '-error', ...attrs,
    oninput: event => { draft.values[name] = event.target.value; clearError(draft, name, event.target); }});
  return control;
}
function textarea(draft, name, attrs = {}) {
  return h('textarea', {id: 'f-' + name, name, rows: 3, 'aria-invalid': draft.errors[name] ? 'true' : null, 'aria-describedby': 'f-' + name + '-error', ...attrs,
    oninput: event => { draft.values[name] = event.target.value; clearError(draft, name, event.target); }}, draft.values[name] ?? '');
}
function select(draft, name, options, attrs = {}, onchange) {
  return h('select', {id: 'f-' + name, name, 'aria-invalid': draft.errors[name] ? 'true' : null, 'aria-describedby': 'f-' + name + '-error', ...attrs,
    onchange: event => { draft.values[name] = event.target.value; clearError(draft, name, event.target); onchange?.(event.target.value); }},
  ...options.map(([value, label, extra = {}]) => h('option', {value, selected: String(draft.values[name] ?? '') === value, ...extra}, label)));
}
function clearError(draft, name, control) {
  if (!draft.errors[name]) return;
  delete draft.errors[name];
  control.removeAttribute('aria-invalid');
  const wrapper = control.closest('.field');
  wrapper?.classList.remove('has-error');
  const message = wrapper?.querySelector('.error');
  if (message) { message.textContent = ''; message.removeAttribute('role'); }
}
const F = (draft, label, name, control, options = {}) => field(label, control, {id: 'f-' + name, error: draft.errors[name], ...options});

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

function validate(ctx, draft, {ack = true, needReturn = true} = {}) {
  const v = draft.values;
  const errors = {};
  const need = (name, message) => { if (!String(v[name] ?? '').trim()) errors[name] = message; };
  need('item_name', 'Enter what you lost, for example "Black Sony WH-1000XM5 headphones".');
  need('category', 'Choose a category.');
  need('description', 'Describe the item so the desk can recognize it.');
  need('date', 'Enter the date you lost it.');
  need('start', 'Enter when you last had it.');
  need('end', 'Enter when you noticed it was missing.');
  need('place', 'Choose where you lost it.');
  if (needReturn) need('preferred_return', 'Choose how you would like it returned.');
  if (ack && !v.ack) errors.ack = 'Please acknowledge the privacy policy and terms.';
  if (!errors.date && !errors.start && !errors.end) {
    const start = Date.parse(deskInstant(v.date, v.start));
    const end = Date.parse(deskInstant(v.date, v.end));
    if (!(start < end)) errors.end = 'This must be later than the time you last had it.';
    else if (end > Date.parse(ctx.now)) errors.end = 'This cannot be in the future (desk time is ' + when(ctx.now) + ').';
  }
  draft.errors = errors;
  return !Object.keys(errors).length;
}

function reportArgs(ctx, v) {
  const place = ctx.places.find(row => row.value === v.place);
  const item = Object.fromEntries(Object.entries({name: v.item_name, brand: v.brand, model: v.model, color: v.color, material: v.material})
    .map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value));
  return {
    category: v.category, description: v.description.trim(),
    location: {kind: place.kind, area: place.value, ...(v.details.trim() ? {details: v.details.trim()} : {})},
    loss_window: {start: deskInstant(v.date, v.start), end: deskInstant(v.date, v.end)},
    item, ...(v.flight.trim() ? {flight: v.flight.trim().toUpperCase()} : {}), ...(v.preferred_return ? {preferred_return: v.preferred_return} : {})
  };
}

async function previewReport(app, args, observed) {
  const result = await app.write('reports.preview', args, observed);
  return {...result, kind: 'reports'};
}

function conflictBanner(app, draft, error) {
  return notice('error', error.code === 'stale_version' ? 'GateReturn changed while you were filling this in.' : 'This could not be sent.', error.message,
    h('p', {}, h('button', {type: 'button', class: 'button button-quiet', onclick: () => { draft.banner = null; draft.observed = null; app.refresh(); }}, 'Refresh now'),
      ' Your answers stay in the form.'));
}

function contactFields(ctx, compact = false) {
  const account = ctx.account;
  const [first, ...rest] = account.name.split(' ');
  const home = account.home_address || {};
  const ro = (id, label, value, wide) => field(label, h('input', {id, value: value || '', readonly: true, class: 'readonly'}), {id, wide});
  const rows = [ro('c-first', 'First Name', first), ro('c-last', 'Last Name', rest.join(' ')), ro('c-phone', 'Phone', account.phone),
    ro('c-updates', 'Updates', 'Posted to Notices in your account'), ro('c-street', 'Street Address', home.line1, true),
    ro('c-city', 'City', home.city), ro('c-country', 'Country', home.country === 'US' ? 'United States' : home.country),
    ro('c-region', 'State / Region', home.region), ro('c-postal', 'Postal Code', home.postal_code)];
  return compact ? rows : rows;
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
  const draft = draftFor(key, blankReport(ctx, preset));
  draft.observed ||= app.currentVersion();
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
    draft.values.ack = event.target.checked; submit.disabled = !event.target.checked; clearError(draft, 'ack', event.target);
  }});
  const summary = h('div', {class: 'form-summary', tabindex: '-1'});
  if (Object.keys(draft.errors).length) summary.append(notice('error', 'Please fix the highlighted fields.', Object.values(draft.errors).join(' ')));
  const serialHelp = h('details', {class: 'serial-help'}, h('summary', {}, h('span', {}, 'How to find the serial number'), h('span', {class: 'show'}, 'Show')),
    h('p', {}, 'Headphones: inside the headband or under an ear cushion, and on the box. Apple products: Settings › General › About on a paired iPhone. Keep it for the proof step; do not type it here.'));

  const form = h('form', {class: 'portal-card', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    draft.banner = null;
    if (!validate(ctx, draft)) { drafts.set(key, draft); app.refresh(); return; }
    submit.disabled = true;
    try {
      const args = {action: 'file', ...reportArgs(ctx, draft.values)};
      const preview = await previewReport(app, args, draft.observed);
      const desk = ctx.desks.find(row => row.id === preview.terms.desk_id);
      // The preview itself commits (it stores the review) and moves GateReturn to a new version. If the traveler goes
      // Back, the form adopts that version, so submitting again does not report a change made by someone else.
      if (!await review(ctx, app, {
        title: 'Review your report', preview, confirmLabel: 'Submit report',
        rows: [['Handled by', desk.name + ', ' + desk.office], ['Item', args.item.name], ['Category', titleCase(args.category)],
          ['Where', placeText(args.location)], ['When', day(args.loss_window.start, {year: true}) + ', ' + clock(args.loss_window.start) + '–' + clock(args.loss_window.end)],
          ['Flight', args.flight], ['If found', args.preferred_return === 'shipping' ? 'Ship it to me' : 'Pick it up in person'], ['Cost', 'Free']],
        onConfirmed: result => { drafts.delete(key); app.setGuard(null); app.navigate('/reports/' + result.report.reference + '?filed=1'); }
      })) draft.observed = preview.version;
      submit.disabled = false;
    } catch (error) {
      draft.banner = error;
      if (error.code === 'invalid_loss_window') draft.errors.end = error.message;
      app.refresh();
    }
  }},
  draft.banner ? conflictBanner(app, draft, draft.banner) : null,
  summary,
  ...modelLists(ctx),
  h('section', {class: 'form-section'}, h('h2', {class: 'section-label'}, 'Your contact information'),
    h('div', {class: 'grid2'}, ...contactFields(ctx))),
  h('section', {class: 'form-section'}, h('h2', {class: 'section-label'}, 'About the item'),
    h('div', {class: 'grid2'},
      F(draft, 'Item Name', 'item_name', input(draft, 'item_name', {placeholder: 'Black Sony WH-1000XM5 headphones', maxlength: 120}), {required: true, wide: true}),
      F(draft, 'Category', 'category', select(draft, 'category', categoryOptions(ctx)), {required: true}),
      F(draft, 'Brand', 'brand', input(draft, 'brand', {placeholder: 'Sony, Bose, Totes, Osprey…', maxlength: 80, list: 'dl-brand'})),
      F(draft, 'Model', 'model', input(draft, 'model', {placeholder: 'WH-1000XM5, Daylite Plus…', maxlength: 80, list: 'dl-model'})),
      F(draft, 'Color', 'color', input(draft, 'color', {placeholder: 'Black, navy, olive…', maxlength: 60})),
      F(draft, 'Material', 'material', input(draft, 'material', {placeholder: 'Leather, nylon, plastic…', maxlength: 60})),
      field('Serial Number', h('input', {id: 'f-serial', disabled: true, placeholder: 'Asked privately later'}),
        {id: 'f-serial', hint: 'Not needed now: if a desk finds a possible match, it asks for the serial number or receipt privately.'}),
      h('div', {class: 'field wide'}, serialHelp),
      F(draft, 'Description', 'description', textarea(draft, 'description', {placeholder: 'Any distinguishing details: case, stickers, scratches…', maxlength: 1500}), {required: true, wide: true}))),
  h('section', {class: 'form-section'}, h('h2', {class: 'section-label'}, 'Where you lost it'),
    h('div', {class: 'grid2'},
      F(draft, 'Date Lost', 'date', input(draft, 'date', {type: 'date', max: localDateInput(ctx.now)}), {required: true}),
      F(draft, 'Flight Number / Airline', 'flight', input(draft, 'flight', {placeholder: 'AS 1187', maxlength: 40})),
      F(draft, 'Last had it', 'start', input(draft, 'start', {type: 'time'}), {required: true, hint: 'Desk time (UTC−08:00)'}),
      F(draft, 'Noticed it was missing', 'end', input(draft, 'end', {type: 'time'}), {required: true}),
      F(draft, 'Where Lost', 'place', select(draft, 'place', placeOptions(ctx), {}, showRouting), {required: true}),
      h('div', {class: 'field'}, h('span', {class: 'label-spacer', 'aria-hidden': 'true'}), routing),
      F(draft, 'Location Details', 'details', input(draft, 'details', {placeholder: 'Anything else about where you lost it', maxlength: 240}), {wide: true}),
      h('div', {class: 'field wide' + (draft.errors.preferred_return ? ' has-error' : '')}, h('span', {class: 'label', id: 'return-label'}, 'Preferred return method', h('span', {class: 'req'}, ' *')),
        returnChoice(draft),
        h('p', {class: 'hint'}, 'If we find your item, how would you like to receive it?'),
        h('p', {class: 'error', role: draft.errors.preferred_return ? 'alert' : null}, draft.errors.preferred_return || '')))),
  h('section', {class: 'form-section'},
    h('h2', {class: 'section-label'}, 'Photos (optional)'),
    h('div', {class: 'section-body'},
      h('p', {class: 'hint'}, 'Add photos of the item or where you lost it.'),
      h('div', {class: 'photo-drop'}, h('button', {type: 'button', class: 'photo-button', disabled: true, 'aria-describedby': 'photo-why'}, img('/media/upload.svg', '', {width: 18, height: 18}), ' Add photo'),
        h('p', {id: 'photo-why', class: 'hint'}, 'Photo upload is not available in GateReturn. Describe distinctive marks in the description instead.')))),
  h('div', {class: 'ack' + (draft.errors.ack ? ' has-error' : '')}, ack, h('label', {for: 'f-ack'}, 'I have read and acknowledge the ',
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

function returnChoice(draft) {
  const choose = value => event => {
    draft.values.preferred_return = value;
    for (const button of event.target.closest('.choice').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.value === value));
    clearError(draft, 'preferred_return', event.target);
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
  const draft = draftFor(key, {...blankReport(ctx, ONBOARD), seat: ''});
  draft.values.place = ONBOARD;
  draft.observed ||= app.currentVersion();
  app.setGuard(() => changed(draft));
  const v = draft.values;
  const submit = h('button', {type: 'submit', class: 'lf-submit', disabled: !v.ack}, 'Submit');
  const errors = Object.values(draft.errors);
  const form = h('form', {class: 'lf-form', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    draft.banner = null;
    v.details = v.seat;
    if (!v.flight.trim()) draft.errors.flight = 'Enter the flight number.';
    const ok = validate(ctx, draft) && v.flight.trim();
    if (!v.flight.trim()) draft.errors.flight = 'Enter the flight number, for example AS 1187.';
    if (!ok) { app.refresh(); return; }
    submit.disabled = true;
    try {
      const args = {action: 'file', ...reportArgs(ctx, v)};
      const preview = await previewReport(app, args, draft.observed);
      if (!await review(ctx, app, {title: 'Review your lost report', preview, confirmLabel: 'Submit report',
        rows: [['Handled by', 'Airline Cabin Property'], ['Item', args.item.name], ['Flight', args.flight], ['Where on board', args.location.details],
          ['When', day(args.loss_window.start, {year: true}) + ', ' + clock(args.loss_window.start) + '–' + clock(args.loss_window.end)],
          ['If found', args.preferred_return === 'shipping' ? 'Ship it to me' : 'Pick it up in person']],
        onConfirmed: result => { drafts.delete(key); app.setGuard(null); app.navigate('/reports/' + result.report.reference + '?filed=1'); }})) draft.observed = preview.version;
      submit.disabled = false;
    } catch (error) {
      draft.banner = error;
      app.refresh();
    }
  }},
  draft.banner ? conflictBanner(app, draft, draft.banner) : null,
  errors.length ? notice('error', 'Please complete the required fields.', errors.join(' ')) : null,
  lfCard('Item Information', v.item_name && v.category && v.description,
    h('h3', {}, 'Item'),
    F(draft, 'Item Type', 'category', select(draft, 'category', categoryOptions(ctx)), {required: true}),
    F(draft, 'Color/Pattern', 'color', input(draft, 'color', {placeholder: 'Black, navy, striped…', maxlength: 60})),
    F(draft, 'Item name', 'item_name', input(draft, 'item_name', {placeholder: 'Bose QuietComfort Ultra headphones', maxlength: 120}), {required: true}),
    F(draft, 'Brand', 'brand', input(draft, 'brand', {placeholder: 'Bose', maxlength: 80, list: 'dl-brand'})),
    F(draft, 'Model', 'model', input(draft, 'model', {placeholder: 'QuietComfort Ultra', maxlength: 80, list: 'dl-model'})),
    ...modelLists(ctx),
    F(draft, 'Anything else we should know?', 'description', textarea(draft, 'description', {placeholder: 'Share what makes your item unique', maxlength: 1500}), {required: true})),
  lfCard('Contact Information', true, ...contactFields(ctx).slice(0, 4).map(row => { row.classList.add('lf-ro'); return row; }),
    h('p', {class: 'hint'}, 'From your GateReturn account. ', link('/help#contact', {}, 'Need to change it?'))),
  lfCard('Additional Information', v.date && v.flight,
    F(draft, 'Date Lost', 'date', input(draft, 'date', {type: 'date', max: localDateInput(ctx.now)}), {required: true}),
    F(draft, 'Boarded with it at', 'start', input(draft, 'start', {type: 'time'}), {required: true, hint: 'Desk time (UTC−08:00)'}),
    F(draft, 'Noticed it was missing', 'end', input(draft, 'end', {type: 'time'}), {required: true}),
    h('h3', {}, 'Flight'),
    F(draft, 'Flight Number', 'flight', input(draft, 'flight', {placeholder: 'AS 1187', maxlength: 40}), {required: true}),
    F(draft, 'Seat', 'seat', input(draft, 'seat', {placeholder: 'Seat 23A, seat-back pocket', maxlength: 240})),
    F(draft, 'Preferred return', 'preferred_return', select(draft, 'preferred_return', [['', 'Select'], ['shipping', 'Ship it to me'], ['pickup', 'Pick it up in person']]), {required: true})),
  lfCard('Submit', v.ack,
    h('div', {class: 'ack' + (draft.errors.ack ? ' has-error' : '')}, h('input', {type: 'checkbox', id: 'f-ack', checked: v.ack, onchange: event => { v.ack = event.target.checked; submit.disabled = !v.ack; clearError(draft, 'ack', event.target); }}),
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
  const summary = reports.find(row => row.reference === reference);
  if (!summary) throw Object.assign(new Error('Report not found'), {code: 'not_found'});
  return (await app.read('reports.get', {report_id: summary.report_id})).report;
}

export async function editForm(ctx, app, reference) {
  const report = await ownReport(app, reference);
  document.title = 'Update ' + reference + ' · GateReturn';
  if (report.status !== 'open') {
    return h('div', {class: 'wrap page narrow'}, h('h1', {class: 'page-title'}, 'Update report ' + reference),
      notice('info', 'This report can no longer be changed.', 'Only reports the desk is still working on can be updated.'), link('/reports/' + reference, {class: 'button'}, 'Back to the report'));
  }
  const key = '/reports/' + reference + '/edit';
  const fresh = {...fromReport(report), ack: true};
  const draft = draftFor(key, fresh);
  draft.revision ??= report.revision;
  if (draft.revision !== report.revision && !draft.observed) {
    // After "Refresh now": take the server's new values for fields the traveler did not touch, keep the ones they changed.
    for (const name of Object.keys(fresh)) if (draft.values[name] === draft.initial[name]) draft.values[name] = fresh[name];
    draft.initial = structuredClone(fresh);
    draft.revision = report.revision;
  }
  draft.observed ||= app.currentVersion();
  app.setGuard(() => changed(draft));
  const desk = ctx.desks.find(row => row.id === report.desk_id);
  const save = h('button', {type: 'submit', class: 'button'}, 'Review changes');
  const form = h('form', {class: 'card form-card', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    draft.banner = null;
    if (!changed(draft)) { draft.banner = {code: 'no_change', message: 'You have not changed anything yet.'}; app.refresh(); return; }
    if (!validate(ctx, draft, {ack: false, needReturn: false})) { app.refresh(); return; }
    save.disabled = true;
    try {
      const all = reportArgs(ctx, draft.values);
      const args = {action: 'amend', report_id: report.report_id, ...all};
      const preview = await previewReport(app, args, draft.observed);
      const referral = preview.terms.referral_needed;
      if (!await review(ctx, app, {title: 'Review your changes', preview, confirmLabel: 'Save changes',
        warning: referral ? 'The place you chose is handled by ' + ctx.desks.find(row => row.id === referral).name + '. ' + desk.name + ' keeps the report until it refers it; you will then confirm the transfer.' : null,
        rows: [['Report', reference], ['Item', all.item.name], ['Where', placeText(all.location)],
          ['When', day(all.loss_window.start, {year: true}) + ', ' + clock(all.loss_window.start) + '–' + clock(all.loss_window.end)],
          ['Flight', all.flight], ['Description', all.description], ['Handled by', desk.name]],
        onConfirmed: () => { drafts.delete(key); app.setGuard(null); app.navigate('/reports/' + reference + '?updated=1'); }})) draft.observed = preview.version;
      save.disabled = false;
    } catch (error) {
      draft.banner = error;
      app.refresh();
    }
  }},
  draft.banner ? (draft.banner.code === 'no_change' ? notice('info', 'Nothing to save.', draft.banner.message) : conflictBanner(app, draft, draft.banner)) : null,
  Object.keys(draft.errors).length ? notice('error', 'Please fix the highlighted fields.') : null,
  h('div', {class: 'grid2'},
    F(draft, 'Item Name', 'item_name', input(draft, 'item_name', {maxlength: 120}), {required: true, wide: true}),
    F(draft, 'Category', 'category', select(draft, 'category', categoryOptions(ctx)), {required: true}),
    F(draft, 'Color', 'color', input(draft, 'color', {maxlength: 60})),
    F(draft, 'Brand', 'brand', input(draft, 'brand', {maxlength: 80})),
    F(draft, 'Model', 'model', input(draft, 'model', {maxlength: 80})),
    F(draft, 'Description', 'description', textarea(draft, 'description', {maxlength: 1500}), {required: true, wide: true}),
    F(draft, 'Date Lost', 'date', input(draft, 'date', {type: 'date', max: localDateInput(ctx.now)}), {required: true}),
    F(draft, 'Flight Number / Airline', 'flight', input(draft, 'flight', {maxlength: 40})),
    F(draft, 'Last had it', 'start', input(draft, 'start', {type: 'time'}), {required: true}),
    F(draft, 'Noticed it was missing', 'end', input(draft, 'end', {type: 'time'}), {required: true}),
    F(draft, 'Where Lost', 'place', select(draft, 'place', placeOptions(ctx)), {required: true}),
    F(draft, 'Location Details', 'details', input(draft, 'details', {maxlength: 240})),
    F(draft, 'Preferred return', 'preferred_return', select(draft, 'preferred_return', [['', 'Not specified'], ['shipping', 'Ship it to me'], ['pickup', 'Pick it up in person']]))),
  h('div', {class: 'form-actions'}, link('/reports/' + reference, {class: 'button button-quiet', onclick: () => { drafts.delete(key); app.setGuard(null); }}, 'Cancel'), save));
  return h('div', {class: 'wrap page narrow'},
    h('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, h('ol', {}, h('li', {}, link('/reports', {}, 'My reports')), h('li', {}, link('/reports/' + reference, {}, reference)), h('li', {}, h('span', {'aria-current': 'page'}, 'Update')))),
    h('h1', {class: 'page-title'}, 'Update report ' + reference),
    h('p', {}, desk.name + ' uses the updated details from the moment you save. ' + (report.revision > 1 ? 'Last updated ' : 'Filed ') + when(report.revisions.at(-1).at) + '.'),
    form);
}

// --- Transfer after a referral (W1, airline layout) ------------------------------------------------------

export async function transferForm(ctx, app, reference) {
  const report = await ownReport(app, reference);
  document.title = 'Transfer ' + reference + ' · GateReturn';
  const reply = report.latest_response;
  if (report.status !== 'open' || reply?.outcome !== 'referral') {
    return h('div', {class: 'lf-page'}, h('h1', {}, 'Transfer report'),
      notice('info', 'There is no referral to act on.', 'A report moves to another desk only after its current desk refers it.'), link('/reports/' + reference, {class: 'lf-submit'}, 'Back to the report'));
  }
  const from = ctx.desks.find(row => row.id === report.desk_id);
  const to = ctx.desks.find(row => row.id === reply.destination_desk_id);
  const key = '/reports/' + reference + '/transfer@' + report.revision;
  const toOnboard = reply.destination_desk_id === 'airline';
  const draft = draftFor(key, {place: toOnboard ? ONBOARD : '', details: '', flight: report.flight || ''});
  draft.observed ||= app.currentVersion();
  app.setGuard(() => changed(draft));
  const go = h('button', {type: 'submit', class: 'lf-submit'}, 'Review transfer');
  const placeChoices = ctx.places.filter(row => row.desk_id === reply.destination_desk_id);
  const form = h('form', {class: 'lf-form', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    draft.errors = {};
    draft.banner = null;
    if (!draft.values.place) draft.errors.place = 'Choose where you lost it.';
    if (Object.keys(draft.errors).length) { app.refresh(); return; }
    go.disabled = true;
    try {
      const place = ctx.places.find(row => row.value === draft.values.place);
      const location = {kind: place.kind, area: place.value, ...(draft.values.details.trim() ? {details: draft.values.details.trim()} : {})};
      const args = {action: 'transfer', report_id: report.report_id, location, ...(draft.values.flight.trim() ? {flight: draft.values.flight.trim().toUpperCase()} : {})};
      const preview = await previewReport(app, args, draft.observed);
      if (!await review(ctx, app, {title: 'Transfer to ' + to.name, preview, confirmLabel: 'Transfer report',
        rows: [['Report', reference + ' (the reference stays the same)'], ['From', from.name], ['To', to.name + ', ' + to.office], ['Where', placeText(location)], ['Flight', args.flight]],
        onConfirmed: () => { drafts.delete(key); app.setGuard(null); app.navigate('/reports/' + reference + '?transferred=1'); }})) draft.observed = preview.version;
      go.disabled = false;
    } catch (error) {
      draft.banner = error;
      app.refresh();
    }
  }},
  draft.banner ? conflictBanner(app, draft, draft.banner) : null,
  lfCard('Referral', true, h('p', {}, from.name + ' referred report ' + reference + ' to ' + to.name + ' on ' + when(reply.at) + '.'),
    h('p', {}, 'Your item: ' + itemTitle(report) + '. Lost ' + day(report.loss_window.start, {year: true}) + '.'),
    report.claims.some(row => row.status === 'pending') ? notice('warn', null, 'Proof you sent to ' + from.name + ' is not passed on. You can send it to ' + to.name + ' if it finds a match.') : null),
  lfCard('Where you lost it', draft.values.place,
    h('div', {class: 'lf-row'}, F(draft, 'Where Lost', 'place', select(draft, 'place', [['', 'Select place'], ...placeChoices.map(row => [row.value, row.value])]), {required: true}),
      F(draft, 'Flight Number', 'flight', input(draft, 'flight', {placeholder: 'AS 1187', maxlength: 40}))),
    h('div', {class: 'lf-row'}, F(draft, 'Where exactly', 'details', input(draft, 'details', {placeholder: toOnboard ? 'Seat 23A, seat-back pocket' : 'Gate C11 seating', maxlength: 240}), {wide: true}))),
  lfCard('Confirm', false, h('p', {}, to.name + ' takes over the report. You keep the same reference and history.'),
    h('div', {class: 'form-actions'}, link('/reports/' + reference, {class: 'button button-quiet'}, 'Not now'), go)));
  return h('div', {class: 'lf-page'}, h('h1', {}, 'Transfer your report'),
    h('p', {class: 'lf-intro'}, 'Tell ' + to.name + ' where you lost the item, in the places it serves.'), form);
}
