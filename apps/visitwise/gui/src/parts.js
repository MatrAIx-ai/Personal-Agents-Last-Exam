// Pieces shared by the pages: rating lines, availability day grids, network lines, provider names and links,
// the save heart, and the catalogue reads every page needs.
import {h, icon, link, denied} from './dom.js';
import {read, readCatalog, allowed} from './bridge.js';
import {writer, inline, toast} from './dialog.js';
import {dowShort, monDay, rating, count, addDays, listComma} from './format.js';
import {languageName, dataSource} from './meta.js';

// Specialties with visit reasons, and carriers with plans: package catalogue, re-read once per Core epoch.
export async function catalog() {
  const [sp, pl] = [await readCatalog('specialties.list', {}), await readCatalog('plans.list', {})];
  return {specialties: sp.specialties || [], visit_reasons: sp.visit_reasons || [], carriers: pl.carriers || [], plans: pl.plans || []};
}

// The star score and how many ratings it averages (review_count: every rating, with or without a written review).
// A listing's count is its published number of reviews (seed shape v2); the synthetic catalogue counts ratings.
export function starsLine(r, n, {reviewsHref, cls = '', word = 'rating'} = {}) {
  if (!n) return h('span', {class: 'stars muted ' + cls}, word === 'review' ? 'No reviews yet' : 'No ratings yet');
  return h('span', {class: 'stars ' + cls}, icon('star', 'icon-sm'), h('span', {class: 'rating-num'}, rating(r)),
    h('span', {class: 'dot-sep'}), reviewsHref ? link(reviewsHref, {class: 'ulink'}, count(n, word)) : h('span', {}, count(n, word)));
}
export const countWord = () => (dataSource() === 'listing' ? 'review' : 'rating');
export const starsOf = (p, opts = {}) => starsLine(p.rating, p.review_count, {...opts, word: countWord(p)});

// Five stars drawn for a score (whole and half stars).
export function starRow(score, cls = 'star-row') {
  const out = h('span', {class: cls, role: 'img', 'aria-label': 'Rated ' + rating(score) + ' of 5'});
  for (let i = 1; i <= 5; i++) {
    const name = score >= i - 0.25 ? 'star' : score >= i - 0.75 ? 'star-half' : 'star-empty';
    out.append(icon(name, 'icon-sm'));
  }
  return out;
}

export const providerHref = (id, extra) => {
  const q = new URLSearchParams(Object.entries(extra || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return '/doctor/' + encodeURIComponent(id) + (q ? '?' + q : '');
};

// "Venice, Los Angeles" for a location's neighborhood and mailing city; the city alone when they are the same.
export function placeText(loc) {
  if (!loc) return '';
  const hood = loc.neighborhood && String(loc.neighborhood).toLowerCase() !== String(loc.city).toLowerCase() ? loc.neighborhood : '';
  return (hood ? hood + ', ' : '') + loc.city;
}

export function addressText(loc, {zip = true} = {}) {
  if (!loc) return '';
  return loc.street + (loc.suite ? ', ' + loc.suite : '') + ', ' + loc.city + ', ' + (loc.state || 'CA') + (zip ? ' ' + loc.zip : '');
}

// "In network · Sunline Health PPO", "Not in network for …", or nothing without a plan.
export function networkLine(inNetwork, planLabel) {
  if (inNetwork === null || inNetwork === undefined || !planLabel) return null;
  return h('div', {class: 'meta-line'}, icon(inNetwork ? 'shield-ok' : 'shield-off', 'icon-sm'),
    h('span', {}, inNetwork ? 'In network' : 'Not in network', h('span', {class: 'dot-sep'}), planLabel));
}

// Facts about a provider in one gray line, as the reference shows its highlights: our own wording, from the data.
export function factLine(p, {accepting, status} = {}) {
  const xs = [];
  if (status === 'returning') xs.push('You have seen this practice before');
  else if (accepting === true) xs.push('Taking new patients');
  else if (accepting === false) xs.push('Returning patients only');
  if (p.telehealth || (p.visit_types || []).includes('video')) xs.push('Offers video visits');
  const langs = p.languages || [];
  if (langs.some(l => !/^(en|english)$/i.test(l))) xs.push('Languages: ' + listComma(langs.map(languageName), 3));
  return xs;
}

// Facts as separate items with dot separators, the way rows show them.
export function factItems(xs, cls = 'prow-tags') {
  return xs.length ? h('p', {class: cls}, xs.map((x, i) => h('span', {class: 'fact' + (i ? ' dot-sep' : '')}, x))) : null;
}

// A grid of day cells: each day with its count of open times ("4 openings"), and a last "More" cell.
// days: [{date, open_count}]. onPick(date) for a day with openings; more: {href} or {onclick}.
export function dayGrid(days, {onPick, more, picked, cls = '', hrefFor, limit} = {}) {
  const grid = h('div', {class: 'day-grid ' + cls, role: 'list'});
  const list = limit ? days.slice(0, limit) : days;
  for (const d of list) {
    const n = d.open_count || 0;
    const label = [h('span', {class: 'day-dow'}, dowShort(d.date)), h('span', {class: 'day-date'}, monDay(d.date))];
    const countNode = h('span', {class: 'day-count'}, n ? String(n) : 'No', h('br'), n ? (n === 1 ? 'slot' : 'slots') : 'slots');
    const top = h('span', {class: 'day-top'}, label[0], h('br'), label[1]);
    const aria = dowShort(d.date) + ' ' + monDay(d.date) + ': ' + (n ? count(n, 'open slot') : 'no open slots');
    // Each cell keeps its native role (link, toggle button or plain text) inside a listitem wrapper.
    let cell;
    if (n && hrefFor) cell = link(hrefFor(d.date), {class: 'day-cell has-slots', 'aria-label': aria}, top, countNode);
    else if (n && onPick) cell = h('button', {type: 'button', class: 'day-cell has-slots' + (picked === d.date ? ' is-picked' : ''),
      'aria-label': aria, 'aria-pressed': String(picked === d.date), onclick: () => onPick(d.date)}, top, countNode);
    else cell = h('div', {class: 'day-cell'}, top, countNode);
    cell.dataset.date = d.date;
    grid.append(h('div', {class: 'day-item', role: 'listitem'}, cell));
  }
  if (more) {
    const attrs = {class: 'day-cell day-cell-more', 'aria-label': more.aria || null};
    grid.append(h('div', {class: 'day-item', role: 'listitem'},
      more.href ? link(more.href, attrs, more.label || 'More') : h('button', {...attrs, type: 'button', onclick: more.onclick}, more.label || 'More')));
  }
  return grid;
}

// The dates from..to as day rows with no openings, for filling a grid's empty days.
export function dateRange(from, to) {
  const out = [];
  for (let d = from; d <= to && out.length < 31; d = addDays(d, 1)) out.push(d);
  return out;
}

// Page numbers with gap marks, the way long result lists number their pages: the first and last page, the current
// one and its neighbors, and the first (or last) three near either end: page 1 of 5 is "1 2 3 … 5".
export function pageNumbers(page, pages) {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 2) [2, 3].forEach(n => keep.add(n));
  if (page >= pages - 1) [pages - 1, pages - 2].forEach(n => keep.add(n));
  const nums = [...keep].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push('gap'); out.push(n); });
  return out;
}
// The pager under a list: previous, the numbers with gap marks, next. hrefOf(n) makes links; onGo(n) makes buttons.
export function pager(page, pages, {hrefOf, onGo, label = 'Result pages', cls = ''} = {}) {
  if (!(pages > 1)) return null;
  const control = (n, attrs, ...kids) => hrefOf ? link(hrefOf(n), attrs, ...kids) : h('button', {...attrs, type: 'button', onclick: () => onGo(n)}, ...kids);
  const step = (n, aria, ic, off) => off ? h('button', {type: 'button', class: 'icon-btn', 'aria-label': aria, disabled: true}, icon(ic))
    : control(n, {class: 'icon-btn', 'aria-label': aria}, icon(ic));
  return h('nav', {class: 'pager ' + cls, 'aria-label': label},
    step(page - 1, 'Previous page', 'chevron-left', page <= 1),
    pageNumbers(page, pages).map(n => n === 'gap' ? h('span', {class: 'pager-gap', 'aria-hidden': 'true'}, '…')
      : control(n, {class: 'pager-num' + (n === page ? ' is-on' : ''), 'aria-current': n === page ? 'page' : null, 'aria-label': 'Page ' + n}, String(n))),
    step(page + 1, 'Next page', 'chevron-right', page >= pages));
}

// The save heart: visitwise.saved.add / saved.remove with the version observed when the page rendered.
export function saveButton(providerId, saved, {variant = 'icon', onChange, name = 'this provider'} = {}) {
  const label = on => on ? 'Saved' : 'Save';
  const btn = variant === 'icon'
    ? h('button', {type: 'button', class: 'icon-btn save-btn', 'aria-pressed': String(!!saved), 'aria-label': (saved ? 'Remove ' : 'Save ') + name, title: saved ? 'Saved: select to remove' : 'Save'}, icon(saved ? 'heart-on' : 'heart', 'icon'))
    : h('button', {type: 'button', class: 'btn btn-outline' + (saved ? ' is-saved' : ''), 'aria-pressed': String(!!saved)}, icon(saved ? 'heart-on' : 'heart', 'icon-sm'), h('span', {}, label(saved)));
  const holder = h('span', {class: 'save-holder'}, btn);
  if (!allowed(saved ? 'saved.remove' : 'saved.add')) { denied(btn); return holder; }
  const ui = inline(holder);
  holder.append(ui.errorBox, ui.conflictBox);
  const w = writer(ui, {reload: async () => { if (onChange) await onChange(); }});
  btn.addEventListener('click', () => w.submit(saved ? 'saved.remove' : 'saved.add', {provider_id: providerId}, async () => {
    toast(saved ? 'Removed from your saved providers.' : 'Saved to your providers.');
    if (onChange) await onChange();
  }));
  return holder;
}

// A page that cannot be shown as its link asks (a plan, specialty, visit reason or patient Visitwise does not have,
// a ZIP outside the county, dates the App does not search), saying why, with ways to go on instead of a retry that
// would ask the same again. `actions`: [label, href or click handler]; the first is the main one.
export function refusalPage({code, title, line, actions}) {
  const cls = i => 'btn ' + (i ? 'btn-outline' : 'btn-primary');
  return {title, frame: 'app', route: 'refused', node: h('div', {class: 'page-plain', dataset: {code}},
    h('h1', {class: 'page-title'}, title), h('p', {class: 'page-desc'}, line),
    h('div', {class: 'btn-row'}, actions.map(([label, to], i) => typeof to === 'function'
      ? h('button', {type: 'button', class: cls(i), onclick: to}, label) : link(to, {class: cls(i)}, label))))};
}

export const reasonsFor = (cat, specialtyId) => cat.visit_reasons.filter(r => !specialtyId || (r.specialty_ids || []).includes(specialtyId));
export const specialtyById = (cat, id) => cat.specialties.find(s => s.id === id);
export {read};
