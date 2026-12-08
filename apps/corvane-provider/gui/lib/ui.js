// Generic building blocks for every portal page.
//
// Rules the helpers enforce, so pages do not have to remember them:
// - Text is inserted as text nodes, never parsed as HTML.
// - No element gets a style attribute: the Host's CSP is `style-src 'self'`, so
//   all presentation lives in classes from style.css and the page style sheets.
// - Every value that comes from an operation result can carry `data-field` (its
//   dot path in the result, array indexes as numbers, e.g. `lines.3.answer`) and
//   `data-value` (the raw value: strings as they are, everything else as JSON).
//   The page parity test reads these attributes and compares them with the result.

let lastId = 0;
export function uniqueId(prefix = 'cv') {
  lastId += 1;
  return `${prefix}-${lastId}`;
}

// ---------------------------------------------------------------- elements

const BOOLEAN_ATTRIBUTES = new Set(['disabled', 'hidden', 'required', 'readonly', 'checked', 'selected', 'multiple', 'open', 'novalidate', 'autofocus']);

// h('a', {href: '/claims', class: ['link', active && 'is-active'], on: {click}}, 'Claims')
// Props: class (string or array), dataset (object), on (event handlers), value
// (set as a property after the children, so it also works for <select>), boolean
// attributes, and any other attribute. null, undefined and false props are skipped.
export function h(tag, props, ...children) {
  const element = document.createElement(tag);
  let value;
  for (const [key, raw] of Object.entries(props || {})) {
    if (raw === undefined || raw === null || raw === false) continue;
    if (key === 'style') throw new Error('Style attributes are blocked by the portal CSP; use a class.');
    if (key === 'class' || key === 'className') {
      const names = Array.isArray(raw) ? raw.filter(Boolean).join(' ') : String(raw);
      if (names) element.className = names;
    } else if (key === 'dataset') {
      for (const [name, item] of Object.entries(raw)) if (item !== undefined && item !== null) element.dataset[name] = String(item);
    } else if (key === 'on') {
      for (const [type, handler] of Object.entries(raw)) if (handler) element.addEventListener(type, handler);
    } else if (key === 'value') {
      value = raw;
    } else if (BOOLEAN_ATTRIBUTES.has(key)) {
      element.setAttribute(key, '');
    } else {
      element.setAttribute(key, raw === true ? '' : String(raw));
    }
  }
  append(element, children);
  if (value !== undefined) element.value = String(value);
  return element;
}

export function append(parent, children) {
  for (const child of [children].flat(Infinity)) {
    if (child === null || child === undefined || child === false || child === true) continue;
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return parent;
}

export function srOnly(text) {
  return h('span', { class: 'sr-only' }, text);
}

// ---------------------------------------------------------------- data-field

export function rawValue(value) {
  return typeof value === 'string' ? value : JSON.stringify(value === undefined ? null : value);
}

export function bind(element, field, value) {
  if (field) {
    element.dataset.field = field;
    element.dataset.value = rawValue(value);
  }
  return element;
}

// Resolves a data-field path such as `views.1.name` against a result object.
export function getPath(object, path) {
  if (!path) return object;
  return String(path).split('.').reduce((value, key) => (value === null || value === undefined ? undefined : value[key]), object);
}

// ---------------------------------------------------------------- formatting

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
// RFC 3339 date-time; a time without an offset is read as portal time.
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?([Zz]|[+-]\d{2}:\d{2})?$/;
const clocks = new Map();
let portalTimeZone = null;

function clockIn(timeZone) {
  if (!clocks.has(timeZone)) {
    clocks.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }));
  }
  return clocks.get(timeZone);
}

// The portal's IANA time zone, from practice.get; the shell sets it before it draws any
// page. Times are shown in it, never in the browser's zone. An unknown zone name throws
// a RangeError and changes nothing.
export function setTimeZone(timeZone) {
  if (timeZone) clockIn(timeZone);
  portalTimeZone = timeZone || null;
}

// {year, month, day, hour, minute} of a date-time in portal time, or null. A time with an
// offset is an instant: without the portal zone its day is unknown, so formatting throws.
function portalClock(text) {
  const parts = DATE_TIME.exec(text);
  if (!parts) return null;
  const [, year, month, day, hour, minute, offset] = parts;
  const instant = new Date(text.toUpperCase().replace(' ', 'T'));
  if (!offset || Number.isNaN(instant.getTime())) return { year, month, day, hour: Number(hour), minute };
  if (!portalTimeZone) throw new Error('A time was formatted before the portal time zone was set.');
  const pieces = Object.fromEntries(clockIn(portalTimeZone).formatToParts(instant).map((part) => [part.type, part.value]));
  return { year: pieces.year, month: pieces.month, day: pieces.day, hour: Number(pieces.hour), minute: pieces.minute };
}

// 123456 -> "$1,234.56"; -500 -> "-$5.00". Integer cents only, no floating point.
export function formatMoney(cents) {
  if (cents === null || cents === undefined || cents === '') return '';
  const number = Number(cents);
  if (!Number.isInteger(number)) return String(cents);
  const sign = number < 0 ? '-' : '';
  const absolute = Math.abs(number);
  const dollars = Math.floor(absolute / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(absolute % 100).padStart(2, '0')}`;
}

// "2026-11-18" -> "11/18/2026". A timestamp shows its date in portal time.
export function formatDate(value) {
  if (!value) return '';
  const text = String(value);
  const match = DATE.exec(text);
  if (match) return `${match[2]}/${match[3]}/${match[1]}`;
  const clock = portalClock(text);
  return clock ? `${clock.month}/${clock.day}/${clock.year}` : text;
}

// "2026-11-18T14:05:00-07:00" -> "11/18/2026 2:05 PM" in portal time.
export function formatDateTime(value) {
  if (!value) return '';
  const text = String(value);
  const clock = portalClock(text);
  if (!clock) return formatDate(text);
  return `${clock.month}/${clock.day}/${clock.year} ${clock.hour % 12 || 12}:${clock.minute} ${clock.hour < 12 ? 'AM' : 'PM'}`;
}

// 80 -> "80%".
export function formatPercent(value) {
  if (value === null || value === undefined || value === '') return '';
  return `${value}%`;
}

// "not_yet_effective" -> "Not yet effective". Only for codes a page has no label for:
// answers, reasons, notes and coverage statuses come as ready-to-print text in results.
export function humanize(value) {
  if (value === null || value === undefined) return '';
  const text = String(value).replace(/[_-]+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const FORMATS = {
  money: formatMoney,
  date: formatDate,
  datetime: formatDateTime,
  percent: formatPercent,
  text: (value) => (value === null || value === undefined ? '' : String(value)),
};

export function format(kind, value) {
  const formatter = FORMATS[kind || 'text'];
  if (!formatter) throw new Error(`Unknown format: ${kind}`);
  return formatter(value);
}

// "$1,234.50" or "1234.5" -> 123450; null when the text is not an amount.
export function parseMoney(text) {
  const typed = String(text ?? '').trim().replace(/^\$/, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(typed)) return null;
  const [dollars, fraction = ''] = typed.replace(/,/g, '').split('.');
  return Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
}

// ---------------------------------------------------------------- bound values

// A formatted value in a <span>. Empty values show `empty` (an em dash by default).
export function output(kind, value, { field, empty = '—', className } = {}) {
  const shown = format(kind, value);
  return bind(h('span', { class: [kind === 'text' ? null : kind, className] }, shown === '' ? empty : shown), field, value);
}
export const money = (cents, options) => output('money', cents, options);
export const date = (value, options) => output('date', value, options);
export const dateTime = (value, options) => output('datetime', value, options);
export const percent = (value, options) => output('percent', value, options);
export const text = (value, options) => output('text', value, options);

// ---------------------------------------------------------------- page structure

export function section({ title, level = 2, actions, children, className, id = uniqueId('section') } = {}) {
  const headingId = `${id}-title`;
  return h('section', { class: ['section', className], 'aria-labelledby': headingId },
    h('div', { class: 'section-head' },
      h(`h${level}`, { id: headingId, class: 'section-title' }, title),
      actions ? h('div', { class: 'section-actions' }, actions) : null),
    children);
}

// A group of facts, e.g. a member banner: [{label, value, field?, raw?}].
// `value` may be a node (such as money(...)); `field`/`raw` bind the <dd> itself.
// With `label` the list is wrapped in a named group.
export function facts(items, { className, label } = {}) {
  const list = h('dl', { class: ['facts', className] },
    items.filter(Boolean).map((item) => h('div', { class: 'fact' },
      h('dt', null, item.label),
      bind(h('dd', null, item.value === null || item.value === undefined || item.value === '' ? '—' : item.value), item.field, item.raw))));
  return label ? h('div', { role: 'group', 'aria-label': label }, list) : list;
}

// A secondary navigation: [{href, label, current}]. The current item gets aria-current.
export function subnav({ label, items, className }) {
  return h('nav', { class: ['subnav', className], 'aria-label': label },
    h('ul', null, items.map((item) => h('li', null,
      h('a', { href: item.href, 'aria-current': item.current ? 'page' : null, class: item.current ? 'is-current' : null }, item.label)))));
}

export function link(href, label, { className, field, raw } = {}) {
  return bind(h('a', { href, class: className }, label), field, raw);
}

export function badge(label, { tone = 'neutral', field, raw } = {}) {
  return bind(h('span', { class: ['badge', `badge-${tone}`] }, label), field, raw);
}

export function loading(label = 'Loading…') {
  return h('p', { class: 'loading', role: 'status' }, label);
}

export function empty(message) {
  return h('p', { class: 'empty' }, message);
}

// Plain text with blank-line paragraphs. Never HTML.
export function prose(value, { field, className } = {}) {
  const paragraphs = String(value ?? '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  return bind(h('div', { class: ['prose', className] },
    paragraphs.map((paragraph) => h('p', null, paragraph.split('\n').flatMap((line, index) => (index ? [h('br'), line] : [line]))))), field, value);
}

// ---------------------------------------------------------------- notices and errors

// kind: error | warning (role="alert", announced at once) or success | info (role="status").
// `code` is kept in data-code so tests and people can tell conflicts from other errors.
export function notice({ kind = 'info', title, text: message, code, children, className } = {}) {
  const role = kind === 'error' || kind === 'warning' ? 'alert' : 'status';
  return h('div', { class: ['notice', `notice-${kind}`, className], role, dataset: { code } },
    title ? h('p', { class: 'notice-title' }, title) : null,
    message ? h('p', { class: 'notice-text' }, message) : null,
    children);
}

const ERROR_TEXT = {
  stale_version: 'This information changed after the page was loaded, so nothing was saved. The page now shows the current information. Review it and try again.',
  permission_denied: 'Your portal access does not include this action.',
  forbidden: 'Your portal access does not include this action.',
  invalid_arguments: 'The portal could not accept this request. Check the entries and try again.',
  idempotency_conflict: 'The portal could not match this request with the earlier attempt. Refresh the page and try again.',
  network: 'The portal did not respond. Check the connection and try again.',
  unconfirmed: 'The portal did not confirm this change. Refresh the page to see whether it was saved before trying again.',
  session: 'Open the access link printed by the Host to start a portal session.',
  host_error: 'The portal could not complete this request. Try again.',
  internal_error: 'The portal could not complete this request. Try again.',
  invalid_plugin_result: 'The portal could not complete this request. Try again.',
};

// The App's own codes, whose message is a sentence written for the person.
const APP_CODES = new Set(['invalid_input', 'not_found', 'invalid_state']);
// Outcomes a page expects and explains. Anything else is a defect in a page, the App
// or the Host.
const EXPECTED = new Set([...APP_CODES, 'stale_version', 'permission_denied', 'forbidden', 'network', 'unconfirmed', 'session']);

// App codes keep the operation's sentence; Core and Host codes get a sentence of ours;
// any other code gets the generic sentence, so internal texts never reach the screen.
export function errorText(error) {
  const code = error && error.code;
  if (ERROR_TEXT[code]) return ERROR_TEXT[code];
  if (APP_CODES.has(code) && error.message) return error.message;
  return ERROR_TEXT.internal_error;
}

// Logs a defect to the console, where the browser tests look; expected outcomes are not logged.
export function report(error) {
  if (error && EXPECTED.has(error.code)) return;
  if (error && error.name === 'CallError') console.error(`Portal call failed: ${error.code}: ${error.message}`);
  else console.error(error);
}

// The error as an alert; a defect is also reported.
export function errorNotice(error, options = {}) {
  report(error);
  return notice({ kind: 'error', text: errorText(error), code: error && error.code ? error.code : 'error', ...options });
}

// ---------------------------------------------------------------- buttons

// Returns the <button>. With `deniedReason` (a write the current access does not
// allow) it returns <span class="action"> holding the disabled button and the reason,
// linked by aria-describedby. Either way `.button` is the <button> itself.
export function button({ label, type = 'button', variant = 'primary', onClick, disabled, deniedReason, className, name, value, id } = {}) {
  const element = h('button', { type, class: ['button', `button-${variant}`, className], disabled: Boolean(disabled || deniedReason), name, value, id }, label);
  if (onClick) element.addEventListener('click', onClick);
  element.button = element;
  if (!deniedReason) return element;
  const reasonId = uniqueId('reason');
  element.setAttribute('aria-describedby', reasonId);
  const wrapper = h('span', { class: 'action is-denied' }, element, h('span', { class: 'action-reason', id: reasonId }, deniedReason));
  wrapper.button = element;
  return wrapper;
}

// A link styled as a button, e.g. "New claim". When the action is not allowed it
// becomes a disabled button with the reason, because a link cannot be disabled.
export function linkButton({ href, label, variant = 'primary', deniedReason, className } = {}) {
  if (deniedReason) return button({ label, variant, deniedReason, className });
  return h('a', { href, class: ['button', `button-${variant}`, className] }, label);
}

// Disables the control while `task` runs, so a slow write cannot be sent twice.
export async function withBusy(control, task) {
  const element = control && control.button ? control.button : control;
  const wasDisabled = element ? element.disabled : false;
  if (element) {
    element.disabled = true;
    element.setAttribute('aria-busy', 'true');
  }
  try {
    return await task();
  } finally {
    if (element) {
      element.disabled = wasDisabled;
      element.removeAttribute('aria-busy');
    }
  }
}

// ---------------------------------------------------------------- forms

function options(list) {
  return (list || []).map((item) => (item.options
    ? h('optgroup', { label: item.group }, options(item.options))
    : h('option', { value: item.value, disabled: item.disabled }, item.label)));
}

// A labelled control: type text, date, tel, number, select, textarea, etc.
// Select options: [{value, label}] or [{group, options: [...]}]; `placeholder`
// adds an empty first option. Other props (inputmode, autocomplete, maxlength,
// min, max, step, rows) go to the control. The wrapper exposes `.control`.
export function field({ label, name, type = 'text', value, hint, required, readonly, disabled, placeholder, options: choices, id = uniqueId('field'), field: dataField, raw, className, hideLabel, ...rest } = {}) {
  const hintId = hint ? `${id}-hint` : null;
  const common = { id, name, required, readonly, disabled, 'aria-describedby': hintId, ...rest };
  let control;
  if (type === 'select') {
    control = h('select', { ...common, value: value ?? '' },
      placeholder !== undefined ? h('option', { value: '' }, placeholder) : null, options(choices));
  } else if (type === 'textarea') {
    control = h('textarea', { ...common, placeholder, value: value ?? '' });
  } else {
    control = h('input', { ...common, type, placeholder, value: value ?? '' });
  }
  if (dataField) bind(control, dataField, raw === undefined ? value : raw);
  const wrapper = h('div', { class: ['field', className] },
    h('label', { for: id, class: hideLabel ? 'sr-only' : 'field-label' }, label),
    control,
    hint ? h('p', { class: 'field-hint', id: hintId }, hint) : null,
    h('p', { class: 'field-error', id: `${id}-error`, hidden: true }));
  wrapper.control = control;
  return wrapper;
}

// Shows (or with null clears) a message under one field as an alert and marks the
// control invalid.
export function setFieldError(wrapper, message) {
  const control = wrapper.control;
  const error = wrapper.querySelector('.field-error');
  const ids = (control.getAttribute('aria-describedby') || '').split(' ').filter((item) => item && item !== error.id);
  if (message) {
    error.textContent = message;
    error.hidden = false;
    error.setAttribute('role', 'alert');
    control.setAttribute('aria-invalid', 'true');
    ids.push(error.id);
  } else {
    error.textContent = '';
    error.hidden = true;
    error.removeAttribute('role');
    control.removeAttribute('aria-invalid');
  }
  if (ids.length) control.setAttribute('aria-describedby', ids.join(' '));
  else control.removeAttribute('aria-describedby');
}

export function radios({ legend, name, options: choices, value, onChange, className, hideLegend } = {}) {
  const set = h('fieldset', { class: ['radios', className] },
    h('legend', { class: hideLegend ? 'sr-only' : 'radios-legend' }, legend),
    choices.map((choice) => h('label', { class: 'radio' },
      h('input', { type: 'radio', name, value: choice.value, checked: choice.value === value }),
      h('span', null, choice.label))));
  if (onChange) set.addEventListener('change', (event) => onChange(event.target.value));
  return set;
}

export function checkbox({ label, name, checked, value, onChange, className } = {}) {
  const input = h('input', { type: 'checkbox', name, value, checked });
  if (onChange) input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: ['checkbox', className] }, input, h('span', null, label));
}

// Named, enabled controls as {name: value}. A name used more than once gives an
// array in document order. Unchecked radios and checkboxes are left out.
export function formValues(form) {
  const values = {};
  for (const element of form.elements) {
    if (!element.name || element.disabled) continue;
    if ((element.type === 'radio' || element.type === 'checkbox') && !element.checked) continue;
    if (!('value' in element) || element.tagName === 'BUTTON' || element.tagName === 'FIELDSET') continue;
    if (element.name in values) values[element.name] = [values[element.name]].flat().concat(element.value);
    else values[element.name] = element.value;
  }
  return values;
}

// ---------------------------------------------------------------- tables

// columns: [{key, label, field?, format?, align?, header?, render?, value?, className?}]
//   label   text or node for the <th scope="col">
//   value   (row, i) -> raw value; defaults to the row's `field` or `key`
//   format  money | date | datetime | percent | text, used when there is no render
//   render  (row, i) -> node or text for the cell
//   field   path inside the row; the cell is bound to `${rowsField}.${offset + i}.${field}`,
//           or a function (row, i) -> absolute path
//   header  the cell is a <th scope="row">
//   align   'end' for amounts and other numbers
// Returns <div class="table-wrap"> around the <table>; `.table` is the table.
export function table({ caption, captionHidden = false, columns, rows, rowsField, indexOffset = 0, empty: emptyText = 'There is nothing to show.', className, rowAttrs } = {}) {
  const cellClass = (column) => [column.align === 'end' ? 'num' : null, column.className];
  const head = h('thead', null, h('tr', null, columns.map((column) => h('th', { scope: 'col', class: cellClass(column) }, column.label))));
  const body = h('tbody');
  (rows || []).forEach((row, index) => {
    const tr = h('tr', rowAttrs ? rowAttrs(row, index) : null);
    for (const column of columns) {
      const path = typeof column.field === 'string' ? column.field : column.key;
      const raw = column.value ? column.value(row, index) : getPath(row, path);
      const content = column.render ? column.render(row, index) : (format(column.format, raw) || (column.format ? '—' : ''));
      const cell = h(column.header ? 'th' : 'td', { scope: column.header ? 'row' : null, class: cellClass(column) }, content);
      if (typeof column.field === 'function') bind(cell, column.field(row, index), raw);
      else if (column.field && rowsField) bind(cell, `${rowsField}.${indexOffset + index}.${column.field}`, raw);
      tr.append(cell);
    }
    body.append(tr);
  });
  if (!rows || !rows.length) body.append(h('tr', { class: 'empty-row' }, h('td', { colspan: String(columns.length) }, emptyText)));
  const element = h('table', { class: ['table', className] },
    caption ? h('caption', { class: captionHidden ? 'sr-only' : null }, caption) : null, head, body);
  const wrapper = h('div', { class: 'table-wrap' }, element);
  wrapper.table = element;
  return wrapper;
}

// Slices a list for one page of a table: {rows, page, pageCount, offset}.
export function paginate(rows, page = 1, size = 25) {
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, Number(page) || 1), pageCount);
  const offset = (current - 1) * size;
  return { rows: rows.slice(offset, offset + size), page: current, pageCount, offset };
}

// Previous / "Page 2 of 5" / Next. Returns null when there is a single page.
export function pager({ page, pageCount, onPage, label = 'Pages' } = {}) {
  if (!pageCount || pageCount <= 1) return null;
  return h('nav', { class: 'pager', 'aria-label': label },
    button({ label: 'Previous', variant: 'secondary', disabled: page <= 1, onClick: () => onPage(page - 1) }),
    h('span', { class: 'pager-status' }, `Page ${page} of ${pageCount}`),
    button({ label: 'Next', variant: 'secondary', disabled: page >= pageCount, onClick: () => onPage(page + 1) }));
}

// ---------------------------------------------------------------- tabs

// items: [{id, label, field?}]. One shared tab panel; `onSelect(id, panel)` runs when
// a tab is activated by click, Enter or Space. Arrow keys, Home and End move focus.
// Returns {element, tablist, panel, select(id)}.
export function tabs({ label, items, selected, onSelect, className, id = uniqueId('tabs') } = {}) {
  const panel = h('div', { role: 'tabpanel', id: `${id}-panel`, class: 'tabpanel', tabindex: '0' });
  const tablist = h('div', { role: 'tablist', 'aria-label': label, class: 'tablist' });
  const buttons = items.map((item, index) => {
    const tab = bind(h('button', {
      type: 'button', role: 'tab', id: `${id}-tab-${index}`, class: 'tab', 'aria-controls': panel.id, dataset: { tab: item.id },
    }, item.label), item.field, item.label);
    tab.addEventListener('click', () => {
      select(item.id);
      if (onSelect) onSelect(item.id, panel);
    });
    return tab;
  });
  tablist.append(...buttons);
  tablist.addEventListener('keydown', (event) => {
    const current = buttons.indexOf(document.activeElement);
    if (current < 0) return;
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons[(next + buttons.length) % buttons.length].focus();
  });
  function select(tabId) {
    const index = Math.max(0, items.findIndex((item) => item.id === tabId));
    buttons.forEach((tab, position) => {
      tab.setAttribute('aria-selected', String(position === index));
      tab.tabIndex = position === index ? 0 : -1;
    });
    if (buttons[index]) panel.setAttribute('aria-labelledby', buttons[index].id);
  }
  select(selected);
  return { element: h('div', { class: ['tabs', className] }, tablist, panel), tablist, panel, select };
}

// ---------------------------------------------------------------- collapsible panel

// A heading button with aria-expanded and a region it controls. With `load`, the
// region's content is fetched on the first expand only: load() returns nodes or text;
// a failure shows the error inside the panel (a defect is also reported) and the next
// expand tries again.
// `onToggle(expanded)` runs on user toggles (e.g. to keep the state in the URL).
// Returns the wrapper with .button, .region and .setExpanded(open).
export function collapsible({ title, expanded = false, level = 3, load, onToggle, children, className, id = uniqueId('panel') } = {}) {
  const button = h('button', { type: 'button', id: `${id}-button`, class: 'collapsible-toggle', 'aria-expanded': 'false', 'aria-controls': `${id}-region` },
    h('span', { class: 'collapsible-title' }, title));
  const region = h('div', { id: `${id}-region`, role: 'region', 'aria-labelledby': button.id, class: 'collapsible-region', hidden: true }, children);
  let loaded = !load;
  let pending = null;
  async function setExpanded(open) {
    button.setAttribute('aria-expanded', String(open));
    region.hidden = !open;
    if (!open || loaded) return;
    if (!pending) {
      region.replaceChildren(loading());
      pending = Promise.resolve()
        .then(() => load())
        .then((content) => {
          loaded = true;
          region.replaceChildren();
          append(region, content);
        }, (error) => {
          region.replaceChildren(errorNotice(error));
        })
        .finally(() => { pending = null; });
    }
    await pending;
  }
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    if (onToggle) onToggle(open);
    setExpanded(open);
  });
  const element = h('div', { class: ['collapsible', className] }, h(`h${level}`, { class: 'collapsible-heading' }, button), region);
  element.button = button;
  element.region = region;
  element.setExpanded = setExpanded;
  if (expanded) setExpanded(true);
  return element;
}
