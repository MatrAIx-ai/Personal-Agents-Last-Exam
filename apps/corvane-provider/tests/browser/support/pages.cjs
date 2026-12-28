'use strict';
// Helpers for the tests of Patient search and the six patient pages. Not a test file: it
// lives in a subfolder, which tests/browser.cjs does not load.
//
// The pages mark the element that holds a read's values with data-call, the read as JSON
// {"name", "arguments"}, and each value with data-field (its path in that read's result)
// and data-value (the raw value). bound() collects them; mismatches() compares them with
// the scene's result for the same call.

const APP = 'corvane-provider';
const fullName = (name) => (name.startsWith(`${APP}.`) ? name : `${APP}.${name}`);

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value === undefined ? null : value);
}

const valueAt = (result, field) => String(field).split('.').reduce((value, key) => (value === null || value === undefined ? undefined : value[key]), result);
// data-value holds strings as they are and anything else as JSON.
const encoded = (value) => (typeof value === 'string' ? value : JSON.stringify(value === undefined ? null : value));

// Every value shown from a read: {call: {name, arguments} | null, field, value, text}.
function bound(page, scope = '#page') {
  return page.locator(`${scope} [data-field]`).evaluateAll((elements) => elements.map((element) => {
    const region = element.closest('[data-call]');
    return {
      call: region ? JSON.parse(region.dataset.call) : null,
      field: element.dataset.field,
      value: element.dataset.value,
      text: element.matches('input, select, textarea') ? element.value : element.textContent.trim(),
    };
  }));
}

const sameCall = (a, b) => fullName(a.name) === fullName(b.name) && canonical(a.arguments || {}) === canonical(b.arguments || {});

// The scene's result for a call, or undefined.
function resultOf(t, call) {
  const found = t.calls(call.name).find((entry) => sameCall(entry, call));
  return found ? found.result : undefined;
}

// Shown values whose call is not in the scene, or whose raw value is not the one at their path.
function mismatches(t, shown) {
  return shown.filter((item) => {
    const result = item.call ? resultOf(t, item.call) : undefined;
    return result === undefined || item.value !== encoded(valueAt(result, item.field));
  });
}

// Shown values of one call (by default any call), as a map field -> text.
function texts(shown, call) {
  const map = new Map();
  for (const item of shown) if (!call || (item.call && sameCall(item.call, call))) map.set(item.field, item.text);
  return map;
}

// The business calls the page sent with this name, {name, arguments}.
const sent = (t, name) => t.requests.filter((request) => request.name === fullName(name));

// "2026-11-18" -> "11/18/2026", the way the pages print dates.
const printed = (date) => (date ? `${date.slice(5, 7)}/${date.slice(8, 10)}/${date.slice(0, 4)}` : '');

// Cents as the pages print them: 123456 -> "$1,234.56".
function money(cents) {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  return `${sign}$${Math.floor(absolute / 100).toLocaleString('en-US')}.${String(absolute % 100).padStart(2, '0')}`;
}

// The page's address as {pathname, query: {key: value | [values]}}.
function address(page) {
  const url = new URL(page.url());
  const query = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    query[key] = values.length > 1 ? values : values[0];
  }
  return { pathname: url.pathname, query };
}

// Clicks a portal link or button that changes the address and waits for the new page.
async function follow(t, locator, urlPattern) {
  await locator.click();
  if (urlPattern) await t.page.waitForURL(urlPattern);
  await t.ready();
}

// Visible texts that look like a value (a date, an amount or a percentage) but are not
// inside an element with data-field.
function unbound(page, scope = '#page') {
  return page.locator(scope).evaluate((root) => {
    const looksLikeValue = /\d{2}\/\d{2}\/\d{4}|\$\d[\d,]*\.\d{2}|\d%/;
    const found = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!looksLikeValue.test(node.textContent) || element.closest('[data-field]') || !element.checkVisibility()) continue;
      found.push(node.textContent.trim());
    }
    return found;
  });
}

// The fields shown from one call.
const fieldsOf = (shown, call) => new Set(shown.filter((item) => item.call && sameCall(item.call, call)).map((item) => item.field));

// The text of the "This page answers for" line.
const answersFor = (page) => page.getByRole('group', { name: 'This page answers for' }).innerText();

const SECTIONS = [
  ['eligibility', 'Eligibility'],
  ['benefits', 'Benefits summary'],
  ['limitations', 'Limitations and exclusions'],
  ['lookup', 'Procedure lookup'],
  ['totals', 'Totals'],
  ['history', 'Service history'],
];

// Checks shared by the six patient pages, for a page drawn from `call` (a scene call whose
// result echoes the member): the heading, the patient header, the date answered for, the
// sub-navigation (which keeps `kept`, the address's date and network), and that every value
// shown is the value at its path in its read and no value is shown unbound.
async function patientPage(t, { route, call, kept = {} }) {
  const { page } = t;
  const { member } = call.result;
  const title = SECTIONS.find(([id]) => id === route)[1];
  t.check(`${title}: the page heading is ${title}`, (await page.getByRole('heading', { level: 1 }).innerText()) === title);
  t.check(`${title}: the patient header names the member as the plan registers them`,
    (await page.locator('#patient-name').innerText()) === fullNameOf(member)
    && (await page.locator('#page .patient-header').innerText()).includes(member.member_id));
  t.check(`${title}: the page prints the date it answers for`, (await answersFor(page)).includes(printed(call.result.date)));
  const links = await page.getByRole('navigation', { name: 'Patient pages' }).getByRole('link').evaluateAll((anchors) => anchors.map((anchor) => ({
    label: anchor.textContent.trim(), href: anchor.getAttribute('href'), current: anchor.getAttribute('aria-current'),
  })));
  const query = new URLSearchParams(kept).toString();
  t.check(`${title}: the sub-navigation links the six pages, marks this one and keeps the date and network`,
    JSON.stringify(links) === JSON.stringify(SECTIONS.map(([id, label]) => ({
      label, href: `/patients/${member.member_id}/${id}${query ? `?${query}` : ''}`, current: id === route ? 'page' : null,
    }))));
  const shown = await bound(page);
  t.check(`${title}: every value shown is the value at its path in its read`, shown.length > 0 && mismatches(t, shown).length === 0);
  t.check(`${title}: no date, amount or percentage is shown without data-field`, (await unbound(page)).length === 0);
  return shown;
}

const fullNameOf = (person) => `${person.first_name} ${person.last_name}`;

module.exports = {
  fullName, canonical, valueAt, encoded, bound, resultOf, mismatches, texts, sent, printed, money, address, follow, sameCall,
  unbound, fieldsOf, answersFor, patientPage, fullNameOf, SECTIONS,
};
