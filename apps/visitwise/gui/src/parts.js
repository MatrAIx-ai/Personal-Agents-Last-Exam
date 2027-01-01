// Pieces shared by the pages: rating lines, availability day grids, network lines, clinician names and links, the save
// heart, rows that open, link tabs, breadcrumbs, and the catalogue reads every page needs.
import {h, icon, link, denied} from './dom.js';
import {read, readCatalog, allowed} from './bridge.js';
import {writer, inline, toast} from './dialog.js';
import {dowShort, monDay, rating, count, addDays, listComma, pageNumbers, fitsAges, age} from './format.js';
import {languageName, BRAND, UNCONFIRMED} from './meta.js';
import {signedIn, loginHref} from './session.js';
import {navigate} from './router.js';

// Specialties with visit reasons, carriers with plans, and the ten cities: package catalogue, re-read once per Core
// epoch. The counts of a specialty are for one city (`metro`; without it, the account's home city).
export async function catalog({metro = ''} = {}) {
  const lo = allowed('locations.list') ? await readCatalog('locations.list', {}) : {}, at = metro || lo.home_metro_id || '';
  const sp = await readCatalog('specialties.list', metro ? {metro} : {});
  // The plans someone in the city takes come first (provider_count says which those are).
  const pl = await readCatalog('plans.list', at ? {metro: at} : {});
  return {specialties: sp.specialties || [], visit_reasons: sp.visit_reasons || [], carriers: pl.carriers || [], plans: pl.plans || [], metros: lo.metros || [], homeMetro: lo.home_metro_id || ''};
}

// The star score and how many reviews it averages.
export function starsLine(r, n, {reviewsHref, cls = ''} = {}) {
  if (!n) return h('span', {class: 'stars muted ' + cls}, 'No reviews yet');
  return h('span', {class: 'stars ' + cls}, icon('star', 'icon-sm'), h('span', {class: 'rating-num'}, rating(r)),
    h('span', {class: 'dot-sep'}), reviewsHref ? link(reviewsHref, {class: 'ulink'}, count(n, 'review')) : h('span', {}, count(n, 'review')));
}
// "No reviews yet" is said only where the App's answer carries the count; a record without the field says nothing.
export const starsOf = (p, opts = {}) => p.review_count === undefined ? '' : starsLine(p.rating, p.review_count, opts);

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
  return loc.street + (loc.suite ? ', ' + loc.suite : '') + ', ' + loc.city + ', ' + loc.state + (zip ? ' ' + loc.zip : '');
}

// "In-network • Aetna", "Out-of-network • Aetna", or nothing without a plan. `confirmed` false: the link is our own.
export function networkLine(inNetwork, planLabel, confirmed) {
  if (inNetwork === null || inNetwork === undefined || !planLabel) return null;
  return h('div', {class: 'meta-line net-line'}, icon(inNetwork ? 'shield-ok' : 'shield-off', 'icon-sm'),
    h('span', {}, inNetwork ? 'In-network' : 'Out-of-network', h('span', {class: 'dot-sep'}), planLabel, inNetwork && confirmed === false ? h('span', {class: 'muted'}, ' (' + UNCONFIRMED + ')') : null));
}

// Facts about a clinician in one gray line, as the reference shows its highlights: our own wording, from the data.
// Whether a clinician takes new patients is a published fact only on the listings that came with a profile; for the rest it
// is how the site books, so the line does not claim it.
export function factLine(p, {accepting, status} = {}) {
  const xs = [];
  if (status === 'returning') xs.push('You have been seen here before');
  else if (accepting === true && p.source === 'zocdoc') xs.push('New patient appointments');
  else if (accepting === false) xs.push('Returning patients only');
  if (p.telehealth || (p.visit_types || []).includes('video')) xs.push('Video visits');
  if (p.sees_children) xs.push('Sees children');
  const langs = (p.languages || []).map(languageName);
  if (langs.some(l => !/^english$/i.test(l))) xs.push('Speaks ' + listComma(langs, 3));
  return xs;
}

// Facts as separate items with dot separators, the way rows show them.
export function factItems(xs, cls = 'prow-tags') {
  return xs.length ? h('p', {class: cls}, xs.map((x, i) => h('span', {class: 'fact' + (i ? ' dot-sep' : '')}, x))) : null;
}

// A grid of day cells: each day with its count of open times ("4 appts"), and a last "More" cell.
// days: [{date, open_count, hidden_count}]. onPick(date) for a day with openings; more: {href} or {onclick}. A day whose times
// the filters leave out says how many it hides, so that it does not look like a day without any.
export function dayGrid(days, {onPick, more, picked, cls = '', hrefFor, limit} = {}) {
  const grid = h('div', {class: 'day-grid ' + cls, role: 'list'});
  const list = limit ? days.slice(0, limit) : days;
  for (const d of list) {
    const n = d.open_count || 0, hidden = n ? 0 : d.hidden_count || 0;
    const label = [h('span', {class: 'day-dow'}, dowShort(d.date)), h('span', {class: 'day-date'}, monDay(d.date))];
    const countNode = h('span', {class: 'day-count'}, n || hidden ? String(n || hidden) : 'No', h('br'), h('span', {class: 'day-word'}, hidden ? 'hidden' : n === 1 ? 'appt' : 'appts'));
    const top = h('span', {class: 'day-top'}, label[0], h('br'), label[1]);
    const aria = dowShort(d.date) + ' ' + monDay(d.date) + ': ' + (n ? count(n, 'open time') : hidden ? count(hidden, 'open time') + ' your filters leave out' : 'no open times');
    // Each cell keeps its native role (link, toggle button or plain text) inside a listitem wrapper.
    let cell;
    if (n && hrefFor) cell = link(hrefFor(d.date), {class: 'day-cell has-slots', 'aria-label': aria}, top, countNode);
    else if (n && onPick) cell = h('button', {type: 'button', class: 'day-cell has-slots' + (picked === d.date ? ' is-picked' : ''),
      'aria-label': aria, 'aria-pressed': String(picked === d.date), onclick: () => onPick(d.date)}, top, countNode);
    else cell = h('div', {class: 'day-cell' + (hidden ? ' is-hidden-by-filter' : ''), ...(hidden ? {role: 'img', 'aria-label': aria, title: count(hidden, 'open time') + ' your filters leave out'} : {})}, top, countNode);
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

// A row that scrolls sideways and its two arrows, each off at its end of the row.
export function sideScroll(track, by, {prevLabel, nextLabel, cls = ''}) {
  const arrow = (dir, label, ic) => h('button', {type: 'button', class: 'icon-btn ' + cls, 'aria-label': label, onclick: () => track.scrollBy({left: dir * by(), behavior: 'smooth'})}, icon(ic));
  const prev = arrow(-1, prevLabel, 'chevron-left'), next = arrow(1, nextLabel, 'chevron-right');
  const sync = () => { prev.disabled = track.scrollLeft <= 2; next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2; };
  track.addEventListener('scroll', sync, {passive: true});
  requestAnimationFrame(sync);
  return [prev, next];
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

// A clinician of care_team.get whom the family has visited or is about to; the others are only saved.
export const visited = c => c.visit_count > 0 || Boolean(c.next_visit);
// The save heart: visitwise.saved.add / saved.remove with the version observed when the page rendered. Someone who is
// logged out is asked to log in first, and comes back to this page.
export function saveButton(providerId, saved, {variant = 'icon', small = false, onChange, name = 'this clinician', household = null} = {}) {
  const inside = signedIn(household), on = inside && !!saved;
  const btn = variant === 'icon'
    ? h('button', {type: 'button', class: 'icon-btn save-btn', 'aria-pressed': String(on), 'aria-label': (on ? 'Remove ' : 'Save ') + name, title: on ? 'Saved: select to remove' : 'Save'}, icon(on ? 'heart-on' : 'heart', 'icon'))
    : h('button', {type: 'button', class: 'btn btn-outline' + (small ? ' btn-small' : '') + (on ? ' is-saved' : ''), 'aria-pressed': String(on)}, icon(on ? 'heart-on' : 'heart', 'icon-sm'), h('span', {}, on ? 'Saved' : 'Save'));
  const holder = h('span', {class: 'save-holder'}, btn);
  if (!inside) { btn.addEventListener('click', () => navigate(loginHref())); return holder; }
  if (!allowed(on ? 'saved.remove' : 'saved.add')) { denied(btn); return holder; }
  const ui = inline(holder);
  holder.append(ui.errorBox, ui.conflictBox);
  const w = writer(ui, {reload: async () => { if (onChange) await onChange(); }});
  btn.addEventListener('click', () => w.submit(on ? 'saved.remove' : 'saved.add', {provider_id: providerId}, async () => {
    toast(on ? 'No longer saved.' : 'Saved. You find it on My ' + BRAND + '.');
    if (onChange) await onChange();
  }));
  return holder;
}

// A row that opens to show its content (a city's links, a question's answer). `body` may be a function that builds it, or
// reads it, the first time the row opens.
export function accordion(label, body, {open = false, cls = '', id = null} = {}) {
  const lazy = typeof body === 'function';
  const box = h('div', {class: 'acc-body', hidden: !open}, lazy ? null : body);
  const btn = h('button', {type: 'button', class: 'acc-btn', 'aria-expanded': String(open), id}, h('span', {}, label), icon('chevron-down'));
  let filled = !lazy;
  const fill = async () => {
    if (filled) return;
    filled = true;
    box.replaceChildren(h('span', {class: 'muted small'}, 'Loading…'));
    try { box.replaceChildren(...[await body()].flat(Infinity).filter(Boolean)); } catch { filled = false; box.replaceChildren(h('span', {class: 'muted small'}, 'This list could not be loaded. Close and open it to try again.')); }
  };
  btn.addEventListener('click', () => { box.hidden = !box.hidden; btn.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) fill(); });
  if (open) fill();
  return h('div', {class: 'acc ' + cls}, btn, box);
}

// "Find doctors": tabs of links. tabs: [label, [[text, href], …]]; empty tabs are left out.
export function linkFarm(tabs, title = 'Find doctors') {
  const xs = tabs.filter(([, links]) => links && links.length);
  if (!xs.length) return null;
  const list = h('div', {class: 'farm-links'});
  const show = i => {
    list.replaceChildren(...xs[i][1].map(([text, href]) => link(href, {}, text)));
    for (const [k, b] of [...bar.children].entries()) { b.classList.toggle('is-on', k === i); b.setAttribute('aria-selected', String(k === i)); }
  };
  const bar = h('div', {class: 'tabs', role: 'tablist', 'aria-label': title}, xs.map(([label], i) => h('button', {type: 'button', class: 'tab', role: 'tab', onclick: () => show(i)}, label)));
  show(0);
  return h('section', {class: 'farm'}, h('h2', {}, title), bar, list);
}
export const crumbs = items => h('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, h('ol', {}, [[BRAND, '/'], ...items].map(([label, href]) => h('li', {}, href ? link(href, {}, label) : label))));

// A value a public record does not have.
export const orNotListed = x => (x === null || x === undefined || x === '' || (Array.isArray(x) && !x.length) ? h('span', {class: 'is-unknown'}, 'Not listed') : x);

// "Los Angeles, CA" for a city or a metro; its links and search arguments.
export const metroName = m => (m ? m.name + (m.state ? ', ' + m.state : '') : '');
export const metroOf = (cat, id) => (cat.metros || []).find(m => m.id === id) || null;

// A page that cannot be shown as its link asks (a plan, specialty, visit reason or patient Visitwise does not have,
// a place outside the ten cities, dates the App does not search), saying why, with ways to go on instead of a retry that
// would ask the same again. `actions`: [label, href or click handler]; the first is the main one.
export function refusalPage({code, title, line, actions}) {
  const cls = i => 'btn ' + (i ? 'btn-outline' : 'btn-primary');
  return {title, frame: 'app', route: 'refused', node: h('div', {class: 'page-plain', dataset: {code}},
    h('h1', {class: 'page-title'}, title), h('p', {class: 'page-desc'}, line),
    h('div', {class: 'btn-row'}, actions.map(([label, to], i) => typeof to === 'function'
      ? h('button', {type: 'button', class: cls(i), onclick: to}, label) : link(to, {class: cls(i)}, label))))};
}

// A visit reason's own page, under the directory it belongs to.
export const reasonHref = (r, metro) => '/' + ({condition: 'conditions', procedure: 'procedures', treatment: 'treatments'}[r.kind] || 'conditions') + '/' + encodeURIComponent(r.id) + (metro ? '?metro=' + encodeURIComponent(metro) : '');
export const specialtyHref = (id, {metro, plan, carrier, patient, page} = {}) => {
  const q = new URLSearchParams(Object.entries({metro, plan, carrier, patient, page: page > 1 ? page : ''}).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return '/specialties/' + encodeURIComponent(id) + (q ? '?' + q : '');
};
// The order visit reasons are offered in. For an adult: the visits people make most, then the other reasons, then those for one
// age only ("2 Month Well-Baby Checkup"). For a child, or a specialty for children when nobody is chosen yet: what fits just this
// age ("First visit for a newborn"), the visits children make most, then the rest, and last what is for adults or for older
// children. A reason the patient is too young or too old for always comes last. Equal ranks keep the App's order.
const COMMON = /new patient|annual|\bphysical\b|check ?up|consultation|sick |cleaning|\bexam\b|follow[- ]up/i;
const FOR_CHILDREN = new Set(['pediatricians', 'pediatric-dentists', 'pediatric-immediate-care-clinics']);
const CHILD_FIRST = ['annual-pediatric-checkup', 'sick-child-visit', 'well-child-checkup', 'new-pediatric-patient-visit', 'childhood-vaccines', 'childs-dental-checkup', 'childs-first-dental-visit', 'school-sports-physical', 'child-with-fever', 'pediatric-annual-physical', 'pediatric-sports-physical'];
const ADULT = /cholesterol|prenatal|fetal|menstrual|^periods$|prescription/i, SCHOOL_AGE = /sport|school|adolescent|teen|adhd|puberty|acne/i;
const months = b => (b ? (b.unit === 'day' ? b.value / 30.4 : b.value) : 0);
export function reasonRank(r, {specialty = '', birth = '', date = ''} = {}) {
  const fits = fitsAges(r.ages, birth, date), years = birth && date ? age(birth, date) : null, child = years === null ? FOR_CHILDREN.has(specialty) : years < 18;
  if (!fits) return 90;
  if (!child) return r.ages ? 30 : COMMON.test(r.label) ? 10 : 20;
  if (ADULT.test(r.label)) return 80;
  if (years !== null && years < 4 && SCHOOL_AGE.test(r.label)) return 70;
  if (r.ages && months(r.ages.to) - months(r.ages.from) < 12) return years === null ? 60 : 0;
  const at = CHILD_FIRST.indexOf(r.id);
  return at >= 0 ? 1 + at : COMMON.test(r.label) ? 20 : 30;
}
export const byReasonRank = ctx => (a, b) => reasonRank(a, ctx) - reasonRank(b, ctx);
export const reasonsFor = (cat, specialtyId) => cat.visit_reasons.filter(r => !specialtyId || (r.specialty_ids || []).includes(specialtyId));
export const specialtyById = (cat, id) => cat.specialties.find(s => s.id === id);
export {read};

// A long list opens a few rows at a time: `box` gets the first rows, and the button (null when that is all) adds up to
// twenty more, moves the focus to the first new one and goes once everything is shown.
export function showMore(box, items, draw, first, label) {
  let shown = 0;
  const add = n => { const next = items.slice(shown, shown + n).map(draw); box.append(...next); shown += next.length; return next; };
  add(first);
  if (shown >= items.length) return null;
  const more = h('button', {type: 'button', class: 'btn btn-outline btn-small list-more', onclick: () => {
    const next = add(20);
    if (shown >= items.length) more.remove();
    next[0].querySelector('a, button').focus();
  }}, label);
  return more;
}
