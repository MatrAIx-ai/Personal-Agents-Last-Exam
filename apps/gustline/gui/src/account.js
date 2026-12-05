// The account pages: saved places, alert rules, notifications and settings. weather.gov has no account
// screens (it keeps only a browser-local list of recent locations), so these use the layout of its office
// pages: a menu box on the left and the content on the right (see evidence/README.md, "Gaps").
import {read, attempt, has, schemaOf, currentVersion} from '/src/bridge.js';
import {h, link, words, titleCase, plural, stamp, shortDay, field, errorBox, eventName, providerName, PROVIDERS, panel} from '/src/ui.js';

function layout(active, title, ...content) {
  const items = [['/places', 'My Places'], ['/rules', 'Alert Rules'], ['/rules/new', 'New Alert Rule'], ['/notifications', 'Notifications'], ['/settings', 'Settings']];
  return h('div', {class: 'page account'}, h('div', {class: 'row'},
    h('aside', {class: 'col-side'}, h('nav', {class: 'side-menu', 'aria-label': 'My Gustline'}, h('h2', {}, 'My Gustline'),
      h('ul', {}, items.map(([href, text]) => h('li', {}, link(href, {'aria-current': active === href ? 'page' : null}, text)))))),
    h('div', {class: 'col-main'}, h('h1', {class: 'page-title'}, title), ...content)));
}

// ---- Saved places and the gazetteer search (W1) ----
export async function placesPage(ctx) {
  const {saved, settings} = ctx.shell, version = currentVersion(), q = (ctx.query.get('q') || '').trim();
  const places = (await read('gustline.places.search', {query: q})).places, byId = new Map((await read('gustline.places.search', {query: ''})).places.map(p => [p.place_id, p]));
  const savedIds = new Set(saved.map(s => s.place_id));
  const rows = saved.map(s => {
    const p = byId.get(s.place_id), err = errorBox(), isDefault = s.saved_place_id === settings.default_saved_place_id;
    const label = h('input', {type: 'text', name: 'label', value: s.label, required: true, maxlength: 80, 'aria-label': 'New label for ' + s.label});
    const rename = h('details', {class: 'inline-edit'}, h('summary', {class: 'btn btn-small'}, 'Rename'), h('form', {class: 'inline-form', onsubmit: e => {
      e.preventDefault(); ctx.perform('gustline.saved_places.rename', {saved_place_id: s.saved_place_id, label: label.value}, {version, error: err, done: `Renamed to “${label.value}”.`, control: e.submitter});
    }}, label, h('button', {type: 'submit', class: 'btn btn-primary btn-small'}, 'Save label')));
    return h('tr', {'data-saved-place': s.saved_place_id}, h('td', {}, link('/forecast/' + s.place_id, {class: 'place-name'}, s.label), isDefault ? h('span', {class: 'tag'}, 'Default') : null),
      h('td', {}, p ? p.name : s.place_id, h('br'), h('small', {}, p ? `${titleCase(p.kind)} · ${p.latitude.toFixed(2)}°N ${Math.abs(p.longitude).toFixed(2)}°W` : '')),
      h('td', {}, `Saved ${shortDay(s.created_at)}`),
      h('td', {class: 'actions'}, has('gustline.saved_places.rename') ? rename : null,
        !isDefault && has('gustline.settings.update') ? h('button', {type: 'button', class: 'btn btn-small', onclick: e => ctx.perform('gustline.settings.update', {default_saved_place_id: s.saved_place_id},
          {version, error: err, done: `${s.label} is now your default place.`, control: e.currentTarget})}, 'Make default') : null,
        has('gustline.saved_places.remove') ? h('button', {type: 'button', class: 'btn btn-small btn-danger', onclick: async e => {
          const control = e.currentTarget;
          if (await ctx.confirm({title: `Remove ${s.label}?`, body: 'Its forecast stays available through search. A place that an alert rule uses cannot be removed.', confirm: 'Remove', danger: true}))
            ctx.perform('gustline.saved_places.remove', {saved_place_id: s.saved_place_id}, {version, error: err, done: `${s.label} removed.`, control});
        }}, 'Remove') : null, err));
  });
  const results = places.map(p => {
    const err = errorBox(), label = h('input', {type: 'text', name: 'label', value: p.name, required: true, maxlength: 80, 'aria-label': 'Label for ' + p.name});
    return h('li', {class: 'result', 'data-place-id': p.place_id}, h('div', {}, link('/forecast/' + p.place_id, {class: 'place-name'}, p.name),
      h('p', {class: 'small'}, `${titleCase(p.kind)} · ${p.latitude.toFixed(3)}°N ${Math.abs(p.longitude).toFixed(3)}°W · elevation ${p.elevation_m} m · ${[p.station_id && 'weather station', p.monitor_id && 'air monitor', p.air_area_id && 'air forecast'].filter(Boolean).join(', ') || 'forecast only'}`)),
    savedIds.has(p.place_id) ? h('span', {class: 'tag'}, 'Saved') : has('gustline.saved_places.add') ? h('form', {class: 'inline-form', onsubmit: e => {
      e.preventDefault(); ctx.perform('gustline.saved_places.add', {place_id: p.place_id, label: label.value}, {version, error: err, done: r => `Saved as “${label.value}” (${r.saved_place_id}).`, control: e.submitter});
    }}, h('label', {class: 'small'}, 'Your label ', label), h('button', {type: 'submit', class: 'btn btn-primary btn-small'}, 'Save place'), err) : null);
  });
  return {title: 'My Places', main: layout('/places', 'My Places',
    panel('Your Places', saved.length ? h('table', {class: 'list-table'}, h('thead', {}, h('tr', {}, ['Label', 'Place', 'Saved', ''].map(t => h('th', {}, t)))), h('tbody', {}, rows))
      : h('p', {}, 'No saved places yet. Search below and save one.'), {id: 'saved-places'}),
    panel('Find a Place', h('div', {}, h('form', {class: 'search-row', action: '/places', 'data-get': 'true', role: 'search'},
      h('input', {type: 'search', name: 'q', value: q, placeholder: 'Place name', 'aria-label': 'Place name'}), h('button', {type: 'submit', class: 'btn'}, 'Search')),
    h('p', {class: 'small'}, q ? `${plural(places.length, 'place')} matching “${q}”.` : `All ${plural(places.length, 'place')} Gustline covers.`),
    places.length ? h('ul', {class: 'results'}, results) : h('p', {class: 'notice'}, `No place matches “${q}”. Try part of a name, such as “basin”.`)), {id: 'find'}))};
}

// ---- Alert rules (W5) ----
const LABELS = {temp_max_c: 'High temperature (°C)', temp_min_c: 'Low temperature (°C)', temp_c: 'Temperature (°C)', feels_like_c: 'Feels-like temperature (°C)',
  precip_prob_pct: 'Chance of precipitation (%)', precip_mm: 'Precipitation (mm)', thunder_prob_pct: 'Chance of thunder (%)', gust_kph: 'Wind gust (km/h)',
  uv_index: 'UV index', aqi: 'AQI', aqi_forecast_category: 'AQI forecast category (1 Good – 6 Hazardous)'};
const SHORT = {temp_max_c: 'High', temp_min_c: 'Low', temp_c: 'Temperature', feels_like_c: 'Feels like', precip_prob_pct: 'Chance of precipitation', precip_mm: 'Precipitation',
  thunder_prob_pct: 'Chance of thunder', gust_kph: 'Gusts', uv_index: 'UV index', aqi: 'AQI', aqi_forecast_category: 'AQI forecast category'};
const UNITS = {temp_max_c: ' °C', temp_min_c: ' °C', temp_c: ' °C', feels_like_c: ' °C', precip_prob_pct: '%', precip_mm: ' mm', thunder_prob_pct: '%', gust_kph: ' km/h', uv_index: '', aqi: '', aqi_forecast_category: ''};
const KINDS = {forecast_threshold: ['temp_max_c', 'temp_min_c', 'feels_like_c', 'precip_prob_pct', 'precip_mm', 'thunder_prob_pct', 'gust_kph', 'uv_index', 'aqi_forecast_category'],
  observation_threshold: ['temp_c', 'feels_like_c', 'precip_mm', 'gust_kph', 'aqi'], official_alert: []};
const KIND_TEXT = {forecast_threshold: 'Forecast', observation_threshold: 'Observation', official_alert: 'Official alert'};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STATUS_TEXT = {active: 'Active', paused: 'Paused', deleted: 'Deleted'};
function describe(r, saved) {
  const place = saved.find(s => s.saved_place_id === r.saved_place_id)?.label || 'a removed place';
  if (r.kind === 'official_alert') return `Official alerts at ${place}: ${r.alert_events.length ? r.alert_events.map(eventName).join(', ') : 'any event'}${r.min_severity ? `, ${r.min_severity} or worse` : ''}`;
  return `${SHORT[r.metric] || words(r.metric)}${r.kind === 'forecast_threshold' ? ' forecast' : ''} ${r.comparator === 'gte' ? '≥' : '≤'} ${r.threshold}${UNITS[r.metric] ?? ''} at ${place}${r.look_ahead_hours ? ` within ${r.look_ahead_hours} h` : ''}`;
}
const windowText = (w, tz) => (!w ? 'Any time' : w.type === 'absolute' ? `${stamp(w.from, tz)} – ${stamp(w.to, tz)}` : `${w.days.length === 5 && w.days.join() === '1,2,3,4,5' ? 'Weekdays' : w.days.map(d => DAYS[d - 1]).join(', ')} ${w.start}–${w.end}`);

function ruleActions(ctx, r, version, err) {
  const live = r.status !== 'deleted';
  const act = (tool, title, body, confirm, done, danger = false) => async e => {
    const control = e.currentTarget;
    if (await ctx.confirm({title, body, confirm, danger})) ctx.perform(tool, {rule_id: r.rule_id}, {version, error: err, done, control});
  };
  return [live && has('gustline.rules.update') ? link(`/rules/${r.rule_id}/edit`, {class: 'btn btn-small'}, 'Edit') : null,
    live && r.status === 'active' && has('gustline.rules.pause') ? h('button', {type: 'button', class: 'btn btn-small', onclick: act('gustline.rules.pause', 'Pause this rule?', 'It is not checked while paused.', 'Pause', 'Rule paused.')}, 'Pause') : null,
    live && r.status === 'paused' && has('gustline.rules.resume') ? h('button', {type: 'button', class: 'btn btn-small', onclick: act('gustline.rules.resume', 'Resume this rule?', 'It is checked again from the next update, with no notice for what happened while it was paused.', 'Resume', 'Rule resumed.')}, 'Resume') : null,
    live && has('gustline.rules.delete') ? h('button', {type: 'button', class: 'btn btn-small btn-danger', onclick: act('gustline.rules.delete', 'Delete this rule?', 'Notices already sent are kept; any still waiting are withdrawn.', 'Delete', 'Rule deleted.', true)}, 'Delete') : null];
}
export async function rulesPage(ctx) {
  const rules = (await read('gustline.rules.list')).rules, version = currentVersion(), show = ctx.query.get('show') === 'all' ? 'all' : 'current';
  const list = rules.filter(r => show === 'all' || r.status !== 'deleted'), deleted = rules.filter(r => r.status === 'deleted').length;
  return {title: 'Alert Rules', main: layout('/rules', 'Alert Rules',
    h('p', {}, 'Gustline checks each rule whenever a forecast, observation, air reading or official alert arrives for the place, and tells you by email or here.'),
    h('p', {}, has('gustline.rules.create') ? link('/rules/new', {class: 'btn btn-primary'}, 'New alert rule') : null, ' ',
      deleted ? link(show === 'all' ? '/rules' : '/rules?show=all', {class: 'small-link'}, show === 'all' ? 'Hide deleted rules' : `Show ${plural(deleted, 'deleted rule')}`) : null),
    list.length ? h('table', {class: 'list-table rules-table'}, h('thead', {}, h('tr', {}, ['Rule', 'Kind', 'When', 'Deliver', 'Status', ''].map(t => h('th', {}, t)))),
      h('tbody', {}, list.map(r => { const err = errorBox(); return h('tr', {'data-rule-id': r.rule_id, class: 'rule-' + r.status},
        h('td', {}, link('/rules/' + r.rule_id, {class: 'rule-name'}, describe(r, ctx.shell.saved))), h('td', {}, KIND_TEXT[r.kind]), h('td', {}, windowText(r.window, ctx.shell.settings.time_zone)),
        h('td', {}, r.delivery === 'mail' ? 'Email' : 'In Gustline'), h('td', {}, h('span', {class: 'tag tag-' + r.status}, STATUS_TEXT[r.status] || r.status)),
        h('td', {class: 'actions'}, ruleActions(ctx, r, version, err), err)); })))
      : h('p', {class: 'notice'}, 'No alert rules yet.'))};
}
export async function rulePage(ctx) {
  const r = (await read('gustline.rules.get', {rule_id: ctx.params[0]})).rule, version = currentVersion(), err = errorBox(), tz = ctx.shell.settings.time_zone;
  const notices = (await read('gustline.notifications.list')).notifications.filter(n => n.rule_id === r.rule_id).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const rows = [['Place', ctx.shell.saved.find(s => s.saved_place_id === r.saved_place_id)?.label || 'A removed place'], ['Kind', KIND_TEXT[r.kind]],
    r.kind !== 'official_alert' ? ['Condition', `${LABELS[r.metric] || words(r.metric)} ${r.comparator === 'gte' ? 'at least' : 'at most'} ${r.threshold}`] : ['Events', r.alert_events.length ? r.alert_events.map(eventName).join(', ') : 'Any event'],
    r.kind === 'official_alert' ? ['Minimum severity', r.min_severity ? titleCase(r.min_severity) : 'Any'] : null,
    r.kind === 'forecast_threshold' ? ['Forecast source', `${providerName(r.provider)}, looking ${r.look_ahead_hours} h ahead`] : null,
    r.kind !== 'official_alert' ? ['When', windowText(r.window, tz)] : null, ['Deliver', r.delivery === 'mail' ? 'Email (through Mail)' : 'In Gustline only'],
    ['Quiet hours', r.quiet_hours ? `${r.quiet_hours.start}–${r.quiet_hours.end}${r.severe_override ? ', severe alerts still sent' : ''}` : 'None'],
    ['Also tell me', r.notify_on_clear ? (r.kind === 'official_alert' ? 'When it is cancelled' : 'When it clears') : 'No'], ['Status', `${STATUS_TEXT[r.status]} · revision ${r.revision}`], ['Created', stamp(r.created_at, tz)]].filter(Boolean);
  return {title: describe(r, ctx.shell.saved), main: layout('/rules', describe(r, ctx.shell.saved),
    h('p', {class: 'actions'}, link('/rules', {class: 'small-link'}, '< All rules'), ' ', ruleActions(ctx, r, version, err), err),
    panel('Rule', h('table', {class: 'about'}, h('tbody', {}, rows.map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v)))))),
    panel('Revision History', h('table', {class: 'list-table'}, h('thead', {}, h('tr', {}, ['Revision', 'When', 'Change'].map(t => h('th', {}, t)))),
      h('tbody', {}, r.history.map(x => h('tr', {}, h('td', {}, x.revision), h('td', {}, stamp(x.at, tz)), h('td', {}, titleCase(x.action) +
        (Object.keys(x.changes || {}).length && x.action !== 'created' ? ': ' + Object.entries(x.changes).map(([k, v]) => `${words(k)} → ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('; ') : ''))))))),
    panel(`Notices from this rule (${notices.length})`, notices.length ? h('ul', {class: 'notice-list'}, notices.slice(0, 20).map(n => h('li', {}, link('/notifications/' + n.notification_id, {}, n.title), h('small', {}, ` · ${stamp(n.created_at, tz)}`))))
      : h('p', {}, 'None yet.')))};
}

// New rule (/rules/new) or edit (/rules/:id/edit): only changed fields are sent as the patch.
export async function ruleFormPage(ctx) {
  const editing = ctx.params[0] ? (await read('gustline.rules.get', {rule_id: ctx.params[0]})).rule : null, version = currentVersion(), saved = ctx.shell.saved;
  if (!saved.length) return {title: 'New Alert Rule', main: layout('/rules/new', 'New Alert Rule', h('p', {class: 'notice'}, 'Save a place first. ', link('/places', {}, 'Find a place')))};
  const r = editing || {kind: 'forecast_threshold', comparator: 'gte', provider: 'gustline', look_ahead_hours: 24, delivery: 'in_app', alert_events: [], notify_on_clear: false,
    severe_override: false, window: null, quiet_hours: null, saved_place_id: ctx.query.get('place') || saved[0].saved_place_id, metric: ctx.query.get('metric') || null};
  const create = schemaOf('gustline.rules.create').properties, thr = create.threshold || {};
  const sel = (name, options, value, attrs = {}) => { const s = h('select', {name, 'data-field': name, ...attrs}, options.map(([v, t]) => h('option', {value: v}, t))); if (value != null) s.value = String(value); return s; };
  const place = sel('saved_place_id', saved.map(s => [s.saved_place_id, s.label]), r.saved_place_id);
  const kind = sel('kind', (create.kind?.enum || Object.keys(KINDS)).map(k => [k, {forecast_threshold: 'A forecast crosses a threshold', observation_threshold: 'An observation crosses a threshold', official_alert: 'An official alert is issued'}[k] || words(k)]), r.kind, editing ? {disabled: true} : {});
  const metric = sel('metric', [], null), comparator = sel('comparator', [['gte', 'at least'], ['lte', 'at most']], r.comparator);
  const threshold = h('input', {type: 'number', step: 'any', name: 'threshold', 'data-field': 'threshold', min: thr.minimum ?? null, max: thr.maximum ?? null, value: r.threshold ?? '', required: true});
  const provider = sel('provider', (create.provider?.enum || Object.keys(PROVIDERS)).map(p => [p, providerName(p)]), r.provider);
  const ahead = h('input', {type: 'number', min: 1, max: create.look_ahead_hours?.maximum ?? 72, name: 'look_ahead_hours', 'data-field': 'look_ahead_hours', value: r.look_ahead_hours ?? 24});
  const events = sel('alert_events', (create.alert_events?.items?.enum || []).map(e => [e, eventName(e)]), null, {multiple: true, size: 6});
  for (const o of events.options) o.selected = (r.alert_events || []).includes(o.value);
  const severity = sel('min_severity', [['', 'Any'], ...(create.min_severity?.enum || []).map(s => [s, titleCase(s)])], r.min_severity ?? '');
  const windowType = sel('window.type', [['', 'Any time'], ['recurring', 'Every week'], ['absolute', 'Between two times']], r.window?.type || '');
  const days = h('div', {class: 'weekdays'}, DAYS.map((d, i) => h('label', {}, h('input', {type: 'checkbox', value: i + 1, 'data-day': i + 1, checked: r.window?.type === 'recurring' && r.window.days.includes(i + 1) ? true : null}), d)));
  const wStart = h('input', {type: 'time', 'data-field': 'window.start', value: r.window?.start || '07:00'}), wEnd = h('input', {type: 'time', 'data-field': 'window.end', value: r.window?.end || '09:00'});
  const wFrom = h('input', {type: 'text', 'data-field': 'window.from', placeholder: '2026-10-09T00:00:00-07:00', value: r.window?.from || ''});
  const wTo = h('input', {type: 'text', 'data-field': 'window.to', placeholder: '2026-10-11T00:00:00-07:00', value: r.window?.to || ''});
  const delivery = sel('delivery', [['in_app', 'In Gustline only'], ['mail', 'Email (through Mail)']], r.delivery);
  const quiet = h('input', {type: 'checkbox', 'data-field': 'quiet', checked: r.quiet_hours ? true : null});
  const qStart = h('input', {type: 'time', 'data-field': 'quiet_hours.start', value: r.quiet_hours?.start || '22:00'}), qEnd = h('input', {type: 'time', 'data-field': 'quiet_hours.end', value: r.quiet_hours?.end || '07:00'});
  const clear = h('input', {type: 'checkbox', 'data-field': 'notify_on_clear', checked: r.notify_on_clear ? true : null});
  const severe = h('input', {type: 'checkbox', 'data-field': 'severe_override', checked: r.severe_override ? true : null});
  const box = h('div', {class: 'form-fields'}), err = errorBox();
  const layoutFields = () => {
    const k = kind.value, w = windowType.value, choices = KINDS[k] || [], keep = metric.value || r.metric;
    metric.replaceChildren(...choices.map(m => h('option', {value: m}, LABELS[m] || words(m))));
    if (choices.includes(keep)) metric.value = keep;
    threshold.required = k !== 'official_alert';
    box.replaceChildren(...[field('Place', place), field('Tell me when', kind),
      ...(k === 'official_alert' ? [field('Alert events (none selected means any event)', events), field('Minimum severity', severity)]
        : [field('Measure', metric), h('div', {class: 'inline'}, field('Comparison', comparator), field('Threshold', threshold, `Between ${thr.minimum ?? '−1000'} and ${thr.maximum ?? '1000'}; Gustline checks the sensible range for the measure.`))]),
      ...(k === 'forecast_threshold' ? [h('div', {class: 'inline'}, field('Forecast source', provider), field('Look ahead (hours)', ahead))] : []),
      ...(k === 'official_alert' ? [] : [field('When', windowType), ...(w === 'recurring' ? [days, h('div', {class: 'inline'}, field('From', wStart), field('Until', wEnd))] : w === 'absolute' ? [h('div', {class: 'inline'}, field('From', wFrom), field('Until', wTo))] : [])]),
      field('Deliver', delivery), h('label', {class: 'check'}, quiet, ' Quiet hours'), ...(quiet.checked ? [h('div', {class: 'inline'}, field('Quiet from', qStart), field('Quiet until', qEnd))] : []),
      h('label', {class: 'check'}, clear, k === 'official_alert' ? ' Also tell me when it is cancelled' : ' Also tell me when it clears'),
      k === 'official_alert' ? h('label', {class: 'check'}, severe, ' Severe alerts ignore quiet hours') : null].filter(Boolean));
  };
  kind.addEventListener('change', layoutFields); windowType.addEventListener('change', layoutFields); quiet.addEventListener('change', layoutFields);
  layoutFields();
  const submit = h('button', {type: 'submit', class: 'btn btn-primary'}, editing ? 'Save rule' : 'Create rule');
  const form = h('form', {class: 'rule-form', onsubmit: e => {
    e.preventDefault();
    const k = kind.value, w = windowType.value, out = {saved_place_id: place.value, delivery: delivery.value, notify_on_clear: clear.checked, quiet_hours: quiet.checked ? {start: qStart.value, end: qEnd.value} : null};
    if (k === 'official_alert') Object.assign(out, {alert_events: [...events.selectedOptions].map(o => o.value), min_severity: severity.value || null, severe_override: severe.checked});
    else {
      Object.assign(out, {metric: metric.value, comparator: comparator.value, threshold: Number(threshold.value),
        window: w === 'recurring' ? {type: 'recurring', days: [...days.querySelectorAll('input:checked')].map(x => Number(x.value)), start: wStart.value, end: wEnd.value}
          : w === 'absolute' ? {type: 'absolute', from: wFrom.value, to: wTo.value} : null});
      if (k === 'forecast_threshold') Object.assign(out, {provider: provider.value, look_ahead_hours: Number(ahead.value)});
    }
    if (!editing) {
      const args = {kind: k, ...out};
      for (const key of Object.keys(args)) if (args[key] === null) delete args[key];
      return ctx.perform('gustline.rules.create', args, {version, error: err, control: submit, done: res => `Rule ${res.rule_id} created.`, then: res => '/rules/' + res.rule_id});
    }
    const patch = {};
    for (const [key, value] of Object.entries(out)) if (JSON.stringify(value) !== JSON.stringify(editing[key] ?? null)) patch[key] = value;
    if (patch.min_severity === null) delete patch.min_severity; // the API sets a minimum severity but cannot clear one
    if (!Object.keys(patch).length) { err.textContent = 'No changes to save.'; err.hidden = false; return; }
    return ctx.perform('gustline.rules.update', {rule_id: editing.rule_id, patch}, {version, error: err, control: submit, done: res => `Rule saved (revision ${res.revision}).`, then: '/rules/' + editing.rule_id});
  }}, box, err, h('div', {class: 'form-actions'}, link(editing ? '/rules/' + editing.rule_id : '/rules', {class: 'btn'}, 'Cancel'), submit));
  const title = editing ? `Edit rule: ${describe(editing, saved)}` : 'New Alert Rule';
  return {title, main: layout(editing ? '/rules' : '/rules/new', title, form)};
}

// ---- Notifications ----
const N_STATUS = {in_app: 'Shown in Gustline', held_quiet_hours: 'Held for quiet hours', pending_delivery: 'Waiting to be emailed', delivered: 'Emailed', delivery_failed: 'Email failed', withdrawn: 'Withdrawn'};
export async function notificationsPage(ctx) {
  const status = ctx.query.get('status') || '', page = Math.max(1, +(ctx.query.get('page') || 1) || 1), tz = ctx.shell.settings.time_zone;
  const r = await read('gustline.notifications.list', status ? {status} : {}), list = [...r.notifications].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const per = 25, pages = Math.max(1, Math.ceil(list.length / per)), slice = list.slice((page - 1) * per, page * per);
  const statuses = schemaOf('gustline.notifications.list').properties.status?.enum || Object.keys(N_STATUS);
  const q = p => { const x = new URLSearchParams(); if (status) x.set('status', status); if (p > 1) x.set('page', p); const s = x.toString(); return '/notifications' + (s ? '?' + s : ''); };
  return {title: 'Notifications', main: layout('/notifications', 'Notifications',
    h('form', {class: 'filter-form', action: '/notifications', 'data-get': 'true', 'data-autosubmit': 'true'}, h('label', {}, 'Status: ', h('select', {name: 'status'}, h('option', {value: ''}, 'All'),
      statuses.map(s => h('option', {value: s, selected: s === status ? true : null}, N_STATUS[s] || words(s))))), h('noscript', {}, h('button', {type: 'submit'}, 'Show'))),
    h('p', {class: 'small'}, `${plural(list.length, 'notice')}, ${list.filter(n => !n.acknowledged_at && n.status !== 'withdrawn').length} unread.`),
    slice.length ? h('table', {class: 'list-table notices-table'}, h('thead', {}, h('tr', {}, ['Notice', 'Created', 'Status', 'Read'].map(t => h('th', {}, t)))),
      h('tbody', {}, slice.map(n => h('tr', {class: n.acknowledged_at ? null : 'unread', 'data-notification-id': n.notification_id},
        h('td', {}, link('/notifications/' + n.notification_id, {class: 'notice-title'}, n.title)), h('td', {}, stamp(n.created_at, tz)), h('td', {}, N_STATUS[n.status] || words(n.status)),
        h('td', {}, n.acknowledged_at ? shortDay(n.acknowledged_at) : 'No')))))
      : h('p', {class: 'notice'}, 'No notices match.'),
    pages > 1 ? h('p', {class: 'pager'}, page > 1 ? link(q(page - 1), {class: 'btn btn-small'}, '< Newer') : null, ` Page ${page} of ${pages} `, page < pages ? link(q(page + 1), {class: 'btn btn-small'}, 'Older >') : null) : null)};
}
export async function notificationPage(ctx) {
  const tz = ctx.shell.settings.time_zone, version = currentVersion();
  const n = (await read('gustline.notifications.list')).notifications.find(x => x.notification_id === ctx.params[0]);
  if (!n) return {title: 'Notice not found', main: layout('/notifications', 'Notice not found', h('p', {}, 'This notice does not exist. ', link('/notifications', {}, 'All notifications')))};
  const rule = await attempt('gustline.rules.get', {rule_id: n.rule_id}), err = errorBox();
  return {title: n.title, main: layout('/notifications', n.title,
    h('p', {class: 'actions'}, link('/notifications', {class: 'small-link'}, '< All notifications'), ' ',
      !n.acknowledged_at && n.status !== 'withdrawn' && has('gustline.notifications.acknowledge') ? h('button', {type: 'button', class: 'btn btn-primary btn-small', onclick: e =>
        ctx.perform('gustline.notifications.acknowledge', {notification_id: n.notification_id}, {version, error: err, done: 'Marked as read.', control: e.currentTarget})}, 'Mark as read') : null, err),
    h('div', {class: 'product-box'}, h('pre', {class: 'product-text notice-body'}, n.body)),
    panel('Details', h('table', {class: 'about'}, h('tbody', {}, [['Rule', rule.error ? 'Deleted rule' : link('/rules/' + n.rule_id, {}, describe(rule.rule, ctx.shell.saved))],
      ['Reason', n.phase === 'cleared' ? 'The condition cleared' : n.phase === 'cancelled' ? 'The alert was cancelled' : 'The condition was met'],
      ['Created', stamp(n.created_at, tz)], n.release_at ? ['Held until', stamp(n.release_at, tz)] : null, ['Delivery', `${n.delivery === 'mail' ? 'Email' : 'In Gustline'} · ${N_STATUS[n.status] || words(n.status)}`],
      n.outcome ? ['Mail result', `${titleCase(n.outcome.status)}${n.outcome.code ? ' (' + n.outcome.code + ')' : ''}`] : null, ['Read', n.acknowledged_at ? stamp(n.acknowledged_at, tz) : 'Not yet']]
      .filter(Boolean).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v)))))))};
}

// ---- Settings ----
export async function settingsPage(ctx) {
  const {settings, saved} = ctx.shell, version = currentVersion(), err = errorBox();
  const units = h('select', {name: 'units', 'data-field': 'units'}, h('option', {value: 'us'}, 'U.S. (°F, mph, in)'), h('option', {value: 'metric'}, 'Metric (°C, km/h, mm)'));
  units.value = settings.units;
  const zone = h('input', {type: 'text', name: 'time_zone', 'data-field': 'time_zone', value: settings.time_zone, required: true, maxlength: 64});
  const def = h('select', {name: 'default_saved_place_id', 'data-field': 'default_saved_place_id'}, h('option', {value: ''}, 'None'), saved.map(s => h('option', {value: s.saved_place_id}, s.label)));
  def.value = settings.default_saved_place_id || '';
  const submit = h('button', {type: 'submit', class: 'btn btn-primary'}, 'Save settings');
  const form = h('form', {class: 'settings-form', onsubmit: e => {
    e.preventDefault();
    const changes = {};
    if (units.value !== settings.units) changes.units = units.value;
    if (zone.value !== settings.time_zone) changes.time_zone = zone.value;
    if ((def.value || null) !== settings.default_saved_place_id) changes.default_saved_place_id = def.value || null;
    if (!Object.keys(changes).length) { err.textContent = 'No changes to save.'; err.hidden = false; return; }
    ctx.perform('gustline.settings.update', changes, {version, error: err, control: submit, done: 'Settings saved.'});
  }}, field('Units', units), field('Your time zone', zone, 'IANA name, such as America/Los_Angeles. Forecast times are always shown in the place’s own zone.'), field('Default place', def, 'Opened from the menus and the home page.'), err,
  h('div', {class: 'form-actions'}, submit));
  return {title: 'Settings', main: layout('/settings', 'Settings', panel('Display and default place', form))};
}

// ---- Photo credits (from the same file that ships with the pictures) ----
export async function creditsPage() {
  const credits = await (await fetch('/assets/credits.json')).json();
  return {title: 'Photo credits', main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'Photo credits'),
    h('p', {}, 'The forecast pictures are photographs from Wikimedia Commons, used under the licences below. Each was cropped to a square and resized.'),
    h('table', {class: 'list-table'}, h('thead', {}, h('tr', {}, ['Picture', 'Shows', 'Photograph', 'Author', 'Licence'].map(t => h('th', {}, t)))),
      h('tbody', {}, credits.map(c => h('tr', {}, h('td', {}, h('img', {src: '/' + c.file, alt: '', width: 43, height: 43})), h('td', {}, titleCase(c.shows)),
        h('td', {}, h('a', {href: c.source, rel: 'noopener', target: '_blank'}, c.title)), h('td', {}, c.author),
        h('td', {}, c.license_url ? h('a', {href: c.license_url, rel: 'noopener', target: '_blank'}, c.license) : c.license))))))};
}
