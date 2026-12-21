// vw-provider /doctor/<provider_id>: the profile is a wide sheet over a dimmed results page, as the reference site
// shows a profile: behind the sheet is a still picture of a results page (public/backdrop-results.svg, one fixed
// full-window layer, no live controls) under a scrim, and the sheet scrolls in the page. "Back to results" returns to
// the search it came from (?back=…), or the provider's primary specialty near the home ZIP. The sheet holds the
// header row, the rating summary with a quoted review, tabs, highlights and the booking card (reason, plan, new or
// returning, location, a two-week grid of day cells and the open times of the chosen day), then About, the plan
// check, accepted plans, visit reasons, office locations with a map, and reviews. Every choice is in the query
// string, so reload, back/forward and a direct visit match. Holding a time calls visitwise.slots.hold and opens
// /book/<hold_id>.
import {h, icon, link, later, denied, unavailable} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {portrait} from '../avatar.js';
import {practiceMark} from '../marks.js';
import {createMap} from '../map.js';
import {inline, writer, modal, toast} from '../dialog.js';
import {pickPlan, searchHref} from '../searchbar.js';
import {catalog, starRow, addressText, providerHref, dayGrid, saveButton, countWord} from '../parts.js';
import {stateOf} from './results.js';
import {acceptsLine} from './specialties.js';
import {addDays, rangeText, rangeWords, rating, count, dateLong, dateMedium, time, localDate, monthYear, plural, listText, listComma, isDate} from '../format.js';
import {languageName, slotIdsIn, SLICE_FOR_METRO, planText, planShort, dataSource, DATA_NOTES, eligibleText} from '../meta.js';
import {navigate} from '../router.js';

const DAYS = 14;
let escHandler = null;

// The graduation band in words: a decade ("1990-1999", a five-year band widened for privacy) reads "in the 1990s",
// a five-year band "between 1990 and 1994".
export function schoolText(band) {
  const m = /^(\d{4})-(\d{4})$/.exec(String(band || ''));
  if (!m) return '';
  return 'Graduated from medical school ' + (m[1].endsWith('0') && m[2] === m[1].slice(0, 3) + '9' ? 'in the ' + m[1] + 's' : 'between ' + m[1] + ' and ' + m[2]);
}

function bookingOptions(household) {
  const out = [];
  for (const p of household.patients || []) {
    const cov = (p.coverages || []).find(c => c.id === p.current_coverage_id) || (p.coverages || []).find(c => c.active_today);
    if (cov) out.push({value: 'p:' + p.id + ':' + cov.plan_id, patient: p.id, plan: cov.plan_id, label: p.first_name + (p.relationship === 'self' ? ' (you)' : '') + ': ' + planText(cov.carrier_name, cov.plan_name)});
  }
  return out;
}

// In network for the plan on the dates shown? accepted_plans carry from/to dates (null: open-ended, as a listing
// publishes no dates).
function networkState(prov, planId, from, to) {
  if (!planId) return {kind: 'none'};
  const ap = (prov.accepted_plans || []).filter(a => a.plan_id === planId);
  const covers = d => ap.some(a => (!a.from || a.from <= d) && (!a.to || d < a.to));
  if (covers(from) && covers(to)) return {kind: 'in', plan: ap[0]};
  if (covers(from)) { const end = ap.find(a => (!a.from || a.from <= from) && a.to); return {kind: 'ends', plan: ap[0], until: end && end.to}; }
  const next = ap.find(a => a.from && a.from > from && a.from <= to);
  if (next) return {kind: 'starts', plan: next, since: next.from};
  return {kind: 'out'};
}

export async function providerPage(ctx) {
  const id = ctx.params.id;
  const q = ctx.query;
  const household = await ctx.household();
  const cat = await catalog();
  const options = bookingOptions(household);
  const holder = (household.patients || []).find(p => p.relationship === 'self') || (household.patients || [])[0];
  // The visit's patient and plan: from the query, else the account holder's plan on file.
  let patientId = q.get('patient') || '', planId = q.get('plan') || '';
  const selfPay = q.get('plan') === 'self';
  if (!patientId && !planId && options.length) { const o = options.find(o => o.patient === (holder && holder.id)) || options[0]; patientId = o.patient; planId = o.plan; }
  // A patient without a plan in the link (a search without one): that patient's plan on file, not self-pay.
  if (patientId && !planId && !selfPay) { const o = options.find(o => o.patient === patientId); if (o) planId = o.plan; }
  if (selfPay) planId = '';
  const today = await ctx.today();
  // A first day that is not on the calendar, or has passed, is today: the profile always has two weeks to show.
  const from = isDate(q.get('from')) && q.get('from') >= today ? q.get('from') : today;
  const to = addDays(from, DAYS - 1);
  const rsort = ['newest', 'highest', 'lowest'].includes(q.get('rsort')) ? q.get('rsort') : 'newest';
  const rpage = Math.max(1, Number(q.get('rpage')) || 1);
  // The reads are sent together. The office's times are read with them when the link names the office (a search
  // result's does); otherwise, or if the name is not one of this clinician's offices, after the profile names it.
  const wantLoc = q.get('loc') || '';
  const [got, early, reviews, newestRead] = await Promise.all([
    read('providers.get', {provider_id: id, ...(patientId ? {patient_id: patientId} : {})}),
    wantLoc ? read('providers.availability', {provider_id: id, location_id: wantLoc, date_from: from, date_to: to}).catch(() => null) : null,
    read('reviews.list', {provider_id: id, page: rpage, sort: rsort}),
    rpage === 1 && rsort === 'newest' ? null : read('reviews.list', {provider_id: id, page: 1, sort: 'newest'})
  ]);
  const prov = {...got.provider, practice: {...got.practice, size_band: got.practice.size_band || (got.provider.practice && got.provider.practice.size_band) || null}, locations: got.locations, accepted_plans: got.accepted_plans, visit_reasons: got.visit_reasons,
    review_summary: got.review_summary, saved: got.saved, patient_status: got.patient_status};
  const listing = dataSource() === 'listing';   // a seed of published listings (seed shape v2), not a synthetic one
  const word = countWord();

  // The search "Back to results" returns to.
  const back = q.get('back');
  const st = back ? stateOf(new URLSearchParams(back)) : stateOf(new URLSearchParams({specialty: prov.primary_specialty.id, zip: household.home_zip || ''}));
  const backHref = searchHref(st);
  const locs = prov.locations || [];
  const locId = locs.some(l => l.id === wantLoc) ? wantLoc : (locs[0] && locs[0].id);
  const avail = early && locId === wantLoc ? early
    : await read('providers.availability', {provider_id: id, ...(locId ? {location_id: locId} : {}), date_from: from, date_to: to});
  // The quote in the rating box: a written review (some reviews are a rating only), a good one if the newest page
  // has one. It comes from the newest first page whatever page of the list is shown, so paging leaves it alone.
  const newest = newestRead || reviews;
  const firstPage = newest.reviews || [];
  const quoteRev = firstPage.find(r => r.ratings.overall >= 4 && written(r)) || firstPage.find(written) || null;

  // State in the URL: every control below rewrites one key and re-renders.
  const setQ = (patch, {push = false} = {}) => {
    const u = new URLSearchParams(q);
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === undefined || v === '') u.delete(k); else u.set(k, String(v)); }
    const href = '/doctor/' + encodeURIComponent(id) + (u.toString() ? '?' + u.toString() : '');
    if (push) return ctx.navigate(href);
    ctx.replace(href);
    return ctx.refresh();
  };

  const name = prov.display_name;
  // "Dr. Lena Ortiz" (an invented example) for a person; a facility (no first or last name) goes by its listed name.
  const shortName = prov.first_name && prov.last_name
    ? (prov.credential && /^(MD|DO)$/i.test(prov.credential) ? 'Dr. ' : '') + prov.first_name + ' ' + prov.last_name : prov.display_name;
  const loc = locs.find(l => l.id === locId) || locs[0];
  const status = prov.patient_status;               // the App's new/returning status for the chosen patient
  const mode = q.get('np') === 'new' || q.get('np') === 'returning' ? q.get('np') : (status || 'new');
  const reasonsAll = prov.visit_reasons || [];
  const reasons = mode === 'new' ? reasonsAll.filter(r => r.new_patient_ok) : reasonsAll;
  const reasonId = reasons.some(r => r.id === q.get('reason')) ? q.get('reason') : '';
  const patient = (household.patients || []).find(p => p.id === patientId);
  const planLabelFull = (() => {
    if (selfPay) return 'Paying for myself';
    const o = options.find(o => o.patient === patientId && o.plan === planId);
    if (o) return o.label;
    const p = cat.plans.find(x => x.id === planId);
    return p ? planText(p.carrier_name, p.name) : '';
  })();
  const net = selfPay ? {kind: 'self'} : networkState(prov, planId, from, to);

  // ---------- header row ----------
  const shareBtn = h('button', {type: 'button', class: 'btn btn-outline'}, icon('share', 'icon-sm'), h('span', {}, 'Share'));
  shareBtn.addEventListener('click', async () => {
    const url = location.origin + providerHref(id);
    try { await navigator.clipboard.writeText(url); toast('Link to this profile copied.'); }
    catch {
      const m = modal({title: 'Share this profile'});
      const input = h('input', {class: 'input', readonly: true, value: url, 'aria-label': 'Profile link'});
      m.body.append(h('p', {class: 'muted'}, 'Copy this link:'), input);
      m.foot.append(h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'Done'));
      input.select();
    }
  });
  const head = h('div', {class: 'profile-head'},
    portrait(prov, {size: 96}),
    h('div', {class: 'profile-id'},
      h('h1', {class: 'profile-name', id: 'profile-name'}, name),
      h('p', {class: 'profile-spec'}, (prov.specialty_label || prov.primary_specialty.label) + (prov.specialties.length > 1 ? ' · ' + prov.specialties.filter(s => s.id !== prov.primary_specialty.id).map(s => s.label).join(', ') : '')),
      loc ? h('p', {class: 'profile-addr'}, addressText(loc, {zip: false})) : null),
    h('div', {class: 'profile-actions'}, shareBtn,
      saveButton(id, prov.saved, {variant: 'button', name, onChange: () => ctx.refresh()})));

  // ---------- rating summary ----------
  // Two counts, each named for what it counts: the ratings the score averages (review_summary.count) and the reviews
  // in the list below (reviews.total; a review is a rating, with or without text). The link opens that list.
  const sum = prov.review_summary || {};
  const listed = reviews.total || 0;
  const readAll = () => link('#reviews', {class: 'ulink'}, listed === 1 ? 'Read the review' : (listing && sum.count > listed ? 'Read ' : 'Read all ') + count(listed, 'review'));
  const ratingPanel = h('div', {class: 'rating-panel'},
    h('div', {class: 'rating-big'}, h('span', {class: 'rating-score'}, sum.count ? rating(sum.overall) : '–'), sum.count ? starRow(sum.overall) : null,
      sum.count ? h('span', {class: 'rating-count'}, count(sum.count, word)) : null),
    quoteRev ? h('div', {},
      h('p', {class: 'quote'}, '“' + quoteRev.text.trim() + '”'),
      // The quote's byline reads as the review list's does (author, then the month of the visit), in text, so it is
      // read as said and is not run together with the author's initial.
      h('div', {class: 'quote-by'}, h('span', {}, byline(quoteRev) + (!quoteRev.visit_month && reviewDate(quoteRev) ? ' · ' + reviewDate(quoteRev) : '')),
        listed ? readAll() : null))
      : listed ? h('div', {class: 'quote-by'}, h('span', {}, 'No written review yet'), readAll())
      : h('div', {}, h('p', {class: 'quote muted'}, (sum.count ? 'No reviews to read yet for ' : 'No reviews yet for ') + shortName + '.')));

  // ---------- tabs ----------
  const TABS = [['highlights', 'Highlights'], ['about', 'About'], ['insurance', 'Insurance'], ['locations', 'Locations'], ['reviews', 'Reviews']];
  const tabs = h('nav', {class: 'tabs', 'aria-label': 'Profile sections'}, TABS.map(([k, label], i) =>
    h('a', {href: '#' + k, class: 'tab' + (i === 0 ? ' is-on' : ''), 'data-link': '', onclick: ev => {
      for (const t of tabs.querySelectorAll('.tab')) t.classList.toggle('is-on', t === ev.currentTarget);
    }}, label)));

  // ---------- highlights, our wording, from the record ----------
  const hl = [];
  // The listing's own badges first, exactly as stored (they are the listing's published facts, as a rating is, and
  // the App's tools return the same titles); a badge about new patients or video visits gives way to the App's own
  // line below, which follows today's state. A badge is a label, or {title, detail}.
  const badges = [];
  for (const x of prov.highlights || []) {
    const label = String((typeof x === 'string' ? x : x && (x.title || x.text)) || '').trim();
    if (label && !/new patient|video visit/i.test(label)) badges.push([badgeIcon(label), label, (x && typeof x === 'object' && x.detail) || 'From the clinician’s listing']);
  }
  hl.push(...badges.slice(0, 4));
  if (status === 'returning' && patient) hl.push(['hl-return', (patient.relationship === 'self' ? 'You have' : patient.first_name + ' has') + ' been seen here', 'Visits at ' + prov.practice.name + ' are booked as returning-patient visits.']);
  else if (prov.accepting_new_today) hl.push(['hl-new', 'Taking new patients', 'New patients can book the open times shown.']);
  else hl.push(['hl-new', 'Returning patients only', 'Not taking new patients today.']);
  const langs = (prov.languages || []);
  if (langs.length > 1 || (langs[0] && !/^(en|english)$/i.test(langs[0]))) hl.push(['hl-language', 'Languages: ' + listComma(langs.map(languageName), 4), 'Visits can be held in ' + (langs.length > 1 ? 'any of these languages' : 'this language') + '.']);
  if ((prov.visit_types || []).includes('video')) hl.push(['hl-video', 'Video visits', 'Some reasons can be seen by video from home.']);
  if (prov.grad_year_band) hl.push(['hl-school', schoolText(prov.grad_year_band), 'Listed on Visitwise since ' + monthYear(prov.listed_since)]);
  const carriers = [...new Map((prov.accepted_plans || []).filter(a => a.active_today).map(a => [a.carrier_id, a.carrier_name])).values()];
  // The insurers line: the App's accepts summary (the first carriers and how many more), linked to the plans below.
  const acc = got.accepts || null;
  const highlights = h('div', {id: 'highlights'},
    h('div', {class: 'highlights'}, hl.slice(0, 6).map(([ic, t, d]) => h('div', {class: 'hl'}, icon(ic, 'hl-icon'), h('div', {}, h('p', {class: 'hl-title'}, t), h('p', {class: 'hl-text'}, d))))),
    h('div', {class: 'hl-row'}, icon('hl-plans', 'hl-icon'), h('div', {},
      h('p', {class: 'hl-title'}, 'Plans accepted'),
      acc ? acceptsLine(acc, '#plans')
        : h('p', {class: 'hl-text'}, carriers.length ? listText(carriers, 5).replace(/ \+ \d+ more$/, '') : 'No plans on file; visits are self-pay.'),
      !acc && carriers.length ? link('#insurance', {class: 'ulink hl-link'}, count((prov.accepted_plans || []).filter(a => a.active_today).length, 'plan') + ' in all') : null)));

  // ---------- booking card ----------
  const card = h('section', {class: 'book-card', 'aria-labelledby': 'book-title'});
  const ui = inline(card);
  const reasonSel = h('select', {class: 'select', 'aria-label': 'Visit reason'}, h('option', {value: ''}, 'What is the visit for?'), reasons.map(r => h('option', {value: r.id}, r.label)));
  reasonSel.value = reasonId;
  reasonSel.addEventListener('change', () => setQ({reason: reasonSel.value}));
  // A reason for an age or life stage says whom it is for; holding a time for a patient outside it is refused by the
  // App (patient_not_eligible), and its message is shown as it comes.
  const pickedReason = reasonsAll.find(r => r.id === reasonId);
  const agesNote = pickedReason && pickedReason.ages && pickedReason.ages.label ? h('p', {class: 'np-note reason-ages'}, 'This reason is for ' + pickedReason.ages.label + '.') : null;
  const planSel = h('select', {class: 'select', 'aria-label': 'Plan and patient'},
    options.map(o => h('option', {value: o.value}, o.label)),
    planId && !options.some(o => o.plan === planId && o.patient === patientId) ? h('option', {value: 'cur'}, planLabelFull + (patient ? ' (' + patient.first_name + ')' : '')) : null,
    h('option', {value: 'other'}, 'Another plan…'), h('option', {value: 'self'}, 'Paying for myself'));
  planSel.value = selfPay ? 'self' : (options.find(o => o.plan === planId && o.patient === patientId) || {value: planId ? 'cur' : 'self'}).value;
  planSel.title = (planSel.selectedOptions[0] || {}).textContent || '';
  const choosePlan = async sel => {
    const prevValue = sel.value;
    if (sel.value === 'self') return setQ({plan: 'self', patient: patientId || (holder && holder.id) || ''});
    if (sel.value === 'other') {
      const got = await pickPlan({plans: cat.plans, carriers: cat.carriers, household, current: {plan: planId, patient: patientId}});
      if (!got) { sel.value = selfPay ? 'self' : (options.find(o => o.plan === planId && o.patient === patientId) || {value: 'cur'}).value; return null; }
      return setQ({plan: got.plan || 'self', patient: got.patient || patientId || (holder && holder.id) || ''});
    }
    const o = options.find(o => o.value === prevValue);
    if (o) return setQ({plan: o.plan, patient: o.patient, np: ''});
    return null;
  };
  planSel.addEventListener('change', () => choosePlan(planSel));
  const banner = {
    in: ['net-banner', 'shield-ok', 'In network for ' + planLabelFull.replace(/^[^:]+: /, '') + ' on these dates'],
    ends: ['net-banner is-out', 'shield-off', 'In network only until ' + (net.until ? dateMedium(net.until) : 'a date in this range') + '; later visits would be out of network'],
    starts: ['net-banner is-out', 'shield-off', 'In network from ' + (net.since ? dateMedium(net.since) : 'a later date') + ' only'],
    out: ['net-banner is-out', 'shield-off', 'Not in network for this plan; you can still book as self-pay'],
    self: ['net-banner is-none', 'card', 'Self-pay: the practice bills you for the visit'],
    none: ['net-banner is-none', 'card', 'Add a plan to check the network']
  }[net.kind];
  const who = patient ? (patient.relationship === 'self' ? 'You' : patient.first_name) : 'This patient';
  const npToggle = h('div', {class: 'np-toggle', role: 'group', 'aria-label': 'New or returning patient'},
    [['new', 'New patient'], ['returning', 'Returning patient']].map(([v, label]) => h('button', {type: 'button', class: 'np-btn' + (mode === v ? ' is-on' : ''),
      'aria-pressed': String(mode === v), onclick: () => setQ({np: v, reason: ''})}, mode === v ? icon('check', 'icon-sm') : null, label)));
  const npNote = status && mode !== status
    ? h('p', {class: 'np-note'}, status === 'new'
      ? who + ' ' + (who === 'You' ? 'have' : 'has') + ' no earlier visit at this practice, so the booking counts as a first visit.'
      : who + ' ' + (who === 'You' ? 'have' : 'has') + ' been seen at this practice before, so Visitwise books a returning-patient visit.')
    : (!prov.accepting_new_today && mode === 'new' ? h('p', {class: 'np-note'}, 'Not taking new patients today: new-patient bookings are refused.') : null);

  // Location chooser.
  const locBtn = h('button', {type: 'button', class: 'loc-box', 'aria-haspopup': 'listbox', 'aria-expanded': 'false'},
    h('span', {class: 'loc-line1'}, (loc && loc.name) || prov.practice.name), h('span', {class: 'loc-line2'}, loc ? addressText(loc) : ''),
    locs.length > 1 ? h('span', {class: 'loc-line3'}, count(locs.length - 1, 'more location')) : null);
  const locList = h('div', {class: 'menu-list loc-menu', role: 'listbox', hidden: true}, locs.map(l => h('button', {type: 'button', class: 'menu-item loc-item' + (l.id === locId ? ' is-on' : ''), role: 'option',
    'aria-selected': String(l.id === locId), onclick: () => { locList.hidden = true; setQ({loc: l.id, day: ''}); }}, h('span', {class: 'loc-line1'}, l.neighborhood || l.city), h('span', {class: 'loc-line2'}, addressText(l)))));
  locBtn.addEventListener('click', ev => { ev.stopPropagation(); locList.hidden = !locList.hidden; locBtn.setAttribute('aria-expanded', String(!locList.hidden)); });
  document.addEventListener('click', function shut() {
    if (!locList.isConnected) { document.removeEventListener('click', shut); return; }
    locList.hidden = true; locBtn.setAttribute('aria-expanded', 'false');
  });

  // Day cells and the open times of the chosen day.
  const days = (avail.days || []).map(d => ({date: d.date, open_count: (d.slots || []).filter(s => s.state === 'open').length, slots: d.slots || []}));
  const pickedDay = days.some(d => d.date === q.get('day') && d.open_count) ? q.get('day') : '';
  const grid = dayGrid(days, {onPick: d => setQ({day: d === pickedDay ? '' : d}), picked: pickedDay});
  const w = writer(ui, {reload: () => ctx.refresh(), onError: (e, u) => {
    if (e.code === 'patient_not_eligible') { u.error(e, null, null, eligibleText(e.message, dateMedium)); return true; }
    if (e.code !== 'slot_unavailable') return false;
    const alts = slotIdsIn(e.message).slice(0, 3);
    u.error(e, null, alts.length ? h('div', {class: 'alt-list'}, h('span', {class: 'muted'}, 'Next open times:'),
      alts.map(sid => h('button', {type: 'button', class: 'slot-btn alt-btn', onclick: () => hold(sid)}, slotLabel(sid)))) : null);
    return true;
  }});
  const canHold = allowed('slots.hold');
  function hold(slotId) {
    const args = {slot_id: slotId, ...(patientId ? {patient_id: patientId} : {}), ...(reasonId ? {visit_reason_id: reasonId} : {})};
    return w.submit('slots.hold', args, r => {
      const hd = r.hold;
      const qs = new URLSearchParams();
      if (reasonId) qs.set('reason', reasonId);
      if (patientId) qs.set('patient', patientId);
      if (selfPay) qs.set('pay', 'self'); else if (planId) qs.set('plan', planId);
      qs.set('back', location.pathname + location.search);
      return navigate('/book/' + encodeURIComponent(hd.hold_id) + '?' + qs.toString());
    });
  }
  function timesOf(d) {
    const list = d.slots.filter(s => s.state === 'open');
    return h('div', {class: 'slot-times'}, list.map(s => {
      const b = h('button', {type: 'button', class: 'slot-btn', dataset: {slot: s.slot_id}, onclick: () => hold(s.slot_id)}, time(s.start));
      if (!canHold) denied(b);
      return b;
    }));
  }
  const dayTimes = pickedDay ? h('div', {class: 'slot-list', id: 'slot-list'},
    h('p', {class: 'slot-list-title'}, dateLong(pickedDay).replace(/, \d{4}$/, '') + ' · ' + count(days.find(d => d.date === pickedDay).open_count, 'open time')),
    reasonId ? null : h('p', {class: 'slot-list-note'}, 'No visit reason chosen yet: you can pick it on the next page.'),
    timesOf(days.find(d => d.date === pickedDay))) : null;
  const moreBtn = h('button', {type: 'button', class: 'link-btn book-more'}, 'See every open time');
  moreBtn.addEventListener('click', () => {
    const m = modal({title: 'Open times, ' + rangeText(from, to, today), subtitle: prov.practice.name + (loc ? ' · ' + addressText(loc) : ''), cls: 'times-modal'});
    const open = days.filter(d => d.open_count);
    m.body.append(open.length ? open.map(d => h('div', {class: 'times-day'}, h('p', {class: 'slot-list-title'}, dateLong(d.date)),
      h('div', {class: 'slot-times'}, d.slots.filter(s => s.state === 'open').map(s => {
        const b = h('button', {type: 'button', class: 'slot-btn', onclick: () => { m.close(); hold(s.slot_id); }}, time(s.start));
        if (!canHold) denied(b);
        return b;
      })))) : h('p', {class: 'muted'}, 'No open times in these dates.'));
    m.foot.append(h('button', {type: 'button', class: 'btn btn-outline', onclick: () => m.close()}, 'Close'));
  });
  const totalOpen = days.reduce((a, d) => a + d.open_count, 0);
  card.append(...[
    h('h2', {class: 'book-title', id: 'book-title'}, 'Schedule a visit'),
    h('p', {class: 'book-sub'}, 'Hold a time below; you confirm the details on the next page.'),
    h('p', {class: 'book-label'}, 'Visit details'),
    reasonSel, agesNote, planSel,
    h('div', {class: banner[0]}, icon(banner[1], 'icon'), h('span', {}, banner[2])),
    npToggle, npNote,
    h('p', {class: 'book-label book-label-times'}, 'Open times'),
    h('div', {class: 'loc-holder'}, locBtn, locList),
    h('div', {class: 'grid-head'}, h('span', {}, rangeText(from, to, today)),
      h('span', {class: 'range-nav'},
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Earlier dates', disabled: from <= today, onclick: () => setQ({from: addDays(from, -DAYS) <= today ? '' : addDays(from, -DAYS), day: ''})}, icon('chevron-left')),
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Later dates', onclick: () => setQ({from: addDays(from, DAYS), day: ''})}, icon('chevron-right')))),
    grid,
    totalOpen ? null : h('p', {class: 'day-grid-note'}, 'No open times in these two weeks. Try later dates.'),
    ui.conflictBox, ui.errorBox,
    dayTimes,
    totalOpen ? moreBtn : null].filter(x => x !== null && x !== undefined && x !== false));

  // ---------- sections below ----------
  const bio = prov.bio ? h('p', {class: 'psec-text bio is-clamped'}, prov.bio) : null;
  const bioBtn = h('button', {type: 'button', class: 'link-btn'}, 'Show more');
  bioBtn.addEventListener('click', () => { const on = bio.classList.toggle('is-clamped'); bioBtn.textContent = on ? 'Show more' : 'Show less'; });
  // The listing's facts (seed shape v2 has no biography): each line only when the listing shows it.
  const list = xs => (xs || []).filter(x => typeof x === 'string' && x.trim());
  const facts = [
    ['Specialties', list([prov.specialty_label, ...prov.specialties.map(s => s.label)].filter((x, i, a) => x && a.indexOf(x) === i))],
    ['Credentials', list(prov.credentials && prov.credentials.length ? [prov.credentials.join(', ')] : prov.credential ? [prov.credential] : [])],
    ['Board certifications', list(prov.board_certifications)],
    ['Education and training', list(prov.education)],
    ['Hospital affiliations', list(prov.hospital_affiliations)],
    ['Awards and recognition', list(prov.awards)],
    ['Languages spoken', list(langs.map(languageName))],
    ['Gender', list(prov.gender === 'female' || prov.gender === 'F' ? ['Female'] : prov.gender === 'male' || prov.gender === 'M' ? ['Male'] : [])],
    ['Practice', list([prov.practice && prov.practice.name])],
    ['NPI number', list(prov.npi ? [String(prov.npi)] : [])]].filter(([, xs]) => xs.length);
  const about = h('section', {class: 'psec', id: 'about'}, h('h2', {class: 'psec-title'}, 'About ' + shortName), bio, prov.bio && prov.bio.length > 180 ? bioBtn : null,
    prov.grad_year_band ? h('p', {class: 'psec-meta muted'}, schoolText(prov.grad_year_band)) : null,
    h('dl', {class: 'facts'}, facts.flatMap(([k, xs]) => [h('dt', {}, k), h('dd', {}, xs.length > 1 ? h('ul', {class: 'facts-list'}, xs.map(x => h('li', {}, x))) : xs[0])])));

  // The plan check: the same plan choice as the booking card.
  const checkSel = planSel.cloneNode(true);
  checkSel.value = planSel.value;
  checkSel.setAttribute('aria-label', 'Plan to check');
  checkSel.addEventListener('change', () => choosePlan(checkSel));
  const checkText = {in: ['is-in', 'Yes: in network for this plan ' + rangeWords(from, to, today) + '.'],
    ends: ['is-out', 'In network until ' + (net.until ? dateMedium(net.until) : 'a date in this range') + ', then not.'],
    starts: ['is-out', 'Not yet: in network from ' + (net.since ? dateMedium(net.since) : 'a later date') + '.'],
    out: ['is-out', 'Not in network for this plan. Self-pay is still possible.'],
    self: ['', 'Self-pay visits need no network.'], none: ['', 'Choose a plan to check.']}[net.kind];
  const check = h('section', {class: 'psec', id: 'insurance'}, h('h2', {class: 'psec-title'}, 'Does ' + shortName + ' take your plan?'),
    h('p', {class: 'psec-lead'}, 'Pick the plan you will use'), h('div', {class: 'net-check'}, checkSel),
    h('p', {class: 'net-result ' + checkText[0]}, checkText[1]));

  // Accepted plans, by carrier, in two columns of carrier marks.
  const byCarrier = new Map();
  for (const a of prov.accepted_plans || []) {
    if (a.to && a.to <= today) continue;
    if (!byCarrier.has(a.carrier_id)) byCarrier.set(a.carrier_id, []);
    byCarrier.get(a.carrier_id).push(a);
  }
  const carrierObj = cid => cat.carriers.find(c => c.id === cid) || {id: cid, name: (byCarrier.get(cid)[0] || {}).carrier_name, mark: {initials: '?', shape: 'circle', hue: 180}};
  const insItems = [...byCarrier.keys()].map(cid => {
    const plansOf = byCarrier.get(cid);
    const notes = plansOf.map(a => planShort(a.carrier_name || carrierObj(cid).name, a.plan_name) + (a.from > today ? ' (from ' + dateMedium(a.from) + ')' : a.to ? ' (until ' + dateMedium(a.to) + ')' : ''));
    return h('div', {class: 'ins-item'}, practiceMark(carrierObj(cid).mark, {size: 46, cls: 'mark'}),
      h('div', {}, h('p', {class: 'ins-name'}, carrierObj(cid).name), h('p', {class: 'ins-sub'}, notes.join(', '))));
  });
  const insGrid = h('div', {class: 'ins-grid'}, insItems.slice(0, 6));
  const insMore = insItems.length > 6 ? h('button', {type: 'button', class: 'link-btn', onclick: ev => { insGrid.replaceChildren(...insItems); ev.currentTarget.remove(); }},
    'Show all ' + count(insItems.length, 'carrier')) : null;
  // A listing names insurers, not plans (accepts.source 'listing'): its carriers as collected (accepted_carriers), and
  // the rest it counts (insurance_more_count) behind a disabled control with the reason.
  const listCarriers = acc && acc.source === 'listing' && Array.isArray(got.accepted_carriers) ? got.accepted_carriers : null;
  const notListed = listCarriers && got.insurance_more_count ? 'Visitwise has the ' + count(listCarriers.length, 'insurer') + ' saved with this listing, not the other ' + got.insurance_more_count.toLocaleString('en-US') : '';
  const plansSec = listCarriers ? h('section', {class: 'psec', id: 'plans'}, h('h2', {class: 'psec-title'}, 'Insurers accepted'),
    h('p', {class: 'psec-lead'}, listCarriers.length ? count(acc.carrier_count || listCarriers.length, 'insurer') + ' on the listing' + (notListed ? ', ' + listCarriers.length.toLocaleString('en-US') + ' of them on Visitwise' : '') : 'No insurers listed; visits are self-pay.'),
    h('div', {class: 'ins-grid'}, listCarriers.map(c => {
      const co = cat.carriers.find(x => x.id === c.carrier_id) || {name: c.carrier_name, mark: {initials: String(c.carrier_name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), shape: 'circle', hue: 180}};
      const plansOf = (prov.accepted_plans || []).filter(a => a.carrier_id === c.carrier_id).map(a => a.plan_name);
      return h('div', {class: 'ins-item'}, practiceMark(co.mark, {size: 46, cls: 'mark'}),
        h('div', {}, h('p', {class: 'ins-name'}, c.carrier_name || co.name), plansOf.length ? h('p', {class: 'ins-sub'}, plansOf.join(', ')) : null));
    })),
    notListed ? unavailable('button', notListed, {class: 'btn btn-outline btn-small'}, 'Show all ' + count(acc.carrier_count, 'insurer')) : null,
    notListed ? h('p', {class: 'muted review-note'}, notListed + '.') : null)
  : h('section', {class: 'psec', id: 'plans'}, h('h2', {class: 'psec-title'}, 'Plans accepted'),
    h('p', {class: 'psec-lead'}, insItems.length ? count((prov.accepted_plans || []).filter(a => !a.to || a.to > today).length, 'plan') + ' from ' + count(insItems.length, 'carrier') + ((prov.accepted_plans || []).some(a => a.from || a.to) ? ', with the dates each one applies' : '') : 'No plans on file; visits are self-pay.'),
    insGrid, insMore);

  // Visit reasons.
  const rlist = h('ul', {class: 'reasons-grid'}, reasonsAll.slice(0, 8).map(r => h('li', {class: 'reason-item'}, icon('check', 'icon-sm'), r.label)));
  const rmore = reasonsAll.length > 8 ? h('button', {type: 'button', class: 'link-btn', onclick: ev => {
    rlist.replaceChildren(...reasonsAll.map(r => h('li', {class: 'reason-item'}, icon('check', 'icon-sm'), r.label))); ev.currentTarget.remove(); }},
  'Show all ' + reasonsAll.length + ' visit reasons') : null;
  // The listing's "popular" reasons, when it names them, come first.
  const popularReasons = (got.popular_visit_reasons || prov.popular_visit_reasons || []).map(r => typeof r === 'string' ? r : r && r.label).filter(Boolean);
  const reasonsSec = h('section', {class: 'psec', id: 'reasons'}, h('h2', {class: 'psec-title'}, 'Common visit reasons'),
    popularReasons.length ? h('p', {class: 'psec-lead'}, 'Most booked: ' + listComma(popularReasons, 4)) : null,
    reasonsAll.length ? rlist : h('p', {class: 'muted'}, 'No visit reasons are listed for ' + shortName + '.'), rmore);

  // Office locations with a map.
  const slice = SLICE_FOR_METRO[household.metro && household.metro.id] || SLICE_FOR_METRO.default;
  const locMap = createMap({slice, cls: 'loc-map', label: 'Map of ' + prov.practice.name + ' locations', span: 0.035,
    pins: locs.map((l, i) => ({id: l.id, lat: l.lat, lng: l.lng, index: locs.length > 1 ? i + 1 : 0, label: addressText(l)}))});
  const locSec = h('section', {class: 'psec', id: 'locations'}, h('h2', {class: 'psec-title'}, 'Practice ' + plural(locs.length, 'location')),
    h('div', {class: 'loc-grid'}, locMap.el, h('div', {class: 'loc-info'},
      h('p', {class: 'loc-practice'}, practiceMark(prov.practice.mark, {size: 36}), prov.practice.name),
      sizeText(prov.practice.size_band) ? h('p', {class: 'loc-size muted'}, sizeText(prov.practice.size_band)) : null,
      locs.map((l, i) => h('div', {class: 'loc-alt'}, locs.length > 1 ? h('span', {class: 'prow-index'}, String(i + 1)) : icon('pin', 'icon-sm'),
        h('div', {}, l.name && l.name !== prov.practice.name ? h('p', {class: 'loc-name'}, l.name) : null, h('p', {}, l.street + (l.suite ? ', ' + l.suite : '')), h('p', {}, l.city + ', ' + (l.state || 'CA') + ' ' + l.zip), l.phone || prov.practice.phone ? h('p', {class: 'muted'}, l.phone || prov.practice.phone) : null))),
      later('span', {class: 'ulink'}, 'Directions'))));

  // Reviews with sub-ratings and paging. The summary is the published one (count: every review the listing counts);
  // the list holds the reviews collected with it. Paging beyond them is shown disabled with the reason.
  const bar = v => h('span', {class: 'bar'}, h('span', {class: 'bar-fill bar-' + Math.round(Math.max(0, Math.min(5, v || 0)) * 4) * 5}));
  const revSum = reviews.summary || sum;
  const subs = [['Overall', revSum.overall], ['Bedside manner', revSum.bedside], ['Wait time', revSum.wait]].filter(([, v]) => v !== null && v !== undefined);
  const missing = listing && sum.count > (reviews.total || 0) ? sum.count - (reviews.total || 0) : 0;
  const notCollected = 'Visitwise has the ' + count(reviews.total || 0, 'review') + ' saved with this listing, not the other ' + missing.toLocaleString('en-US');
  const reviewsSec = h('section', {class: 'psec', id: 'reviews'}, h('h2', {class: 'psec-title'}, 'Patient reviews'),
    revSum.count ? h('div', {class: 'reviews-top'},
      h('div', {}, h('p', {class: 'rating-score'}, rating(revSum.overall)), starRow(revSum.overall), h('p', {class: 'muted'}, count(revSum.count, word))),
      h('div', {class: 'sub-ratings'}, subs.map(([l, v]) =>
        h('div', {class: 'sub-rating'}, h('span', {}, l), bar(v), h('span', {class: 'rating-num'}, rating(v)))))) : h('p', {class: 'muted'}, 'No reviews yet.'),
    reviews.total ? h('div', {class: 'reviews-tools'}, h('span', {class: 'muted'}, 'Showing ' + ((rpage - 1) * reviews.page_size + 1) + '–' + Math.min(reviews.total, rpage * reviews.page_size) + ' of '
      + (missing ? count(reviews.total, 'collected review') + ' (' + sum.count.toLocaleString('en-US') + ' on the listing)' : count(reviews.total, 'review'))),
      (() => { const s = h('select', {class: 'select select-inline', 'aria-label': 'Sort reviews'}, [['newest', 'Newest first'], ['highest', 'Highest rated'], ['lowest', 'Lowest rated']].map(([v, l]) => h('option', {value: v}, l)));
        s.value = rsort; s.addEventListener('change', () => setQ({rsort: s.value === 'newest' ? '' : s.value, rpage: ''})); return s; })()) : null,
    // A review that is a rating only shows its stars, date and author: no sub-ratings, quotes or empty paragraph.
    (reviews.reviews || []).map(r => {
      const rs = r.ratings || {}, sub = [rs.bedside !== null && rs.bedside !== undefined ? 'Bedside manner ' + rs.bedside : null, rs.wait !== null && rs.wait !== undefined ? 'Wait time ' + rs.wait : null,
        r.visit_type === 'video' ? 'Video visit' : null].filter(Boolean);
      return h('article', {class: 'review' + (written(r) ? '' : ' is-rating-only')},
        h('div', {class: 'review-head'}, starRow(rs.overall), h('span', {class: 'rating-num'}, String(rs.overall)), h('span', {class: 'muted'}, reviewDate(r)),
          r.verified && !/verified/i.test(r.author_label || '') ? h('span', {class: 'badge badge-done'}, icon('check', 'icon-sm'), 'Confirmed patient') : null),
        written(r) && sub.length ? h('div', {class: 'review-subs'}, sub.map(x => h('span', {}, x))) : null,
        written(r) ? h('p', {class: 'review-text'}, r.text.trim()) : null,
        h('p', {class: 'review-by'}, byline(r)));
    }),
    reviews.page_count > 1 || missing ? h('nav', {class: 'pager pager-left', 'aria-label': 'Review pages'},
      reviews.page_count > 1 ? [h('button', {type: 'button', class: 'btn btn-outline btn-small', disabled: rpage <= 1, onclick: () => setQ({rpage: rpage - 1 > 1 ? rpage - 1 : ''})}, 'Newer'),
        h('span', {class: 'muted'}, 'Page ' + rpage + ' of ' + reviews.page_count),
        h('button', {type: 'button', class: 'btn btn-outline btn-small', disabled: rpage >= reviews.page_count, onclick: () => setQ({rpage: rpage + 1})}, 'Older')] : null,
      missing && rpage >= (reviews.page_count || 1) ? unavailable('button', notCollected, {class: 'btn btn-outline btn-small'}, 'Show all ' + sum.count.toLocaleString('en-US') + ' reviews') : null) : null,
    missing ? h('p', {class: 'muted review-note'}, notCollected + '.') : null);

  // ---------- the sheet ----------
  const close = () => navigate(backHref);
  const sheet = h('article', {class: 'sheet', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'profile-name'},
    h('div', {class: 'sheet-top'},
      h('div', {class: 'sheet-bar'}, link(backHref, {class: 'sheet-back'}, icon('chevron-left', 'icon-sm'), h('span', {}, 'Back to results')),
        h('span', {class: 'sheet-brand'}, icon('logo', 'brand-mark'), h('span', {class: 'brand-name'}, 'Visitwise')),
        h('span', {class: 'sheet-bar-end'})),
      h('div', {class: 'profile-top'}, h('div', {class: 'profile-main'}, head, ratingPanel, tabs, highlights), card)),
    h('div', {class: 'profile-sections'},
      prov.discovery_only ? h('div', {class: 'note-box'}, icon('warning', 'icon'), h('span', {}, 'Only what a search page showed about ' + shortName + ' is on Visitwise: the full listing (visit reasons, every plan and the reviews) was not collected.')) : null,
      about, check, plansSec, reasonsSec, locSec, reviewsSec),
    h('p', {class: 'sheet-credit'}, DATA_NOTES[listing ? 'listing' : 'synthetic'].credit));
  const scrim = h('div', {class: 'scrim', 'aria-hidden': 'true', onclick: close});
  const backdrop = h('div', {class: 'backdrop', 'aria-hidden': 'true'});   // the picture of a results page
  const node = h('div', {class: 'sheet-page'}, backdrop, scrim, h('div', {class: 'sheet-wrap', onclick: ev => { if (ev.target === ev.currentTarget) close(); }}, sheet));
  return {title: name + ' · ' + prov.primary_specialty.label, frame: 'app', route: 'provider', cls: 'page-provider', sheet: true,
    node,
    after() {
      if (escHandler) document.removeEventListener('keydown', escHandler);
      escHandler = ev => { if (ev.key === 'Escape' && document.body.dataset.route === 'provider' && !document.querySelector('dialog[open]')) close(); };
      document.addEventListener('keydown', escHandler);
      if (pickedDay && q.get('scroll') !== '0') { const el = document.getElementById('slot-list'); if (el && el.getBoundingClientRect().top > innerHeight) el.scrollIntoView({block: 'center'}); }
    }};
}

// A review with words, not a rating only.
const written = r => typeof r.text === 'string' && r.text.trim() !== '';
// A review's date as the listing shows it (date_label: "September 29, 2026" or "More than 1 year ago"), else the
// date it was submitted.
const reviewDate = r => r.date_label || (r.submitted_at ? dateLong(String(r.submitted_at).length > 10 ? localDate(r.submitted_at) : r.submitted_at).replace(/^\w+, /, '') : '');
// Who wrote it, exactly as shown ("Maya S.", "Initials hidden"), and when they visited where the record says.
const byline = r => r.author_label + (r.visit_month ? ' · visited ' + monthYear(r.visit_month + '-01') : '');

// The icon beside a listing badge, by what it is about; the badge's words are shown as stored.
const badgeIcon = label => /return/i.test(label) ? 'hl-return' : /wait/i.test(label) ? 'clock' : /recommend/i.test(label) ? 'star'
  : /expertise|experience/i.test(label) ? 'hl-school' : 'hl-new';

// A practice size band ("1", "2-5", "6-20", "21-100", "100+"; never an exact count) in words.
function sizeText(band) {
  if (!band) return '';
  if (String(band) === '1') return 'Solo practice';
  return 'Practice of ' + String(band).replace('-', '–') + ' clinicians';
}

// "Thu, Nov 19 at 2:30 PM" for a slot id (slot:<provider>:<location>:<type>:<YYYYMMDDTHHMM>, local time).
export function slotLabel(slotId) {
  const m = /:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slotId);
  if (!m) return slotId;
  const date = m[1] + '-' + m[2] + '-' + m[3];
  const hh = Number(m[4]), mm = m[5];
  return new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(date + 'T00:00:00Z'))
    + ' at ' + ((hh % 12) || 12) + ':' + mm + ' ' + (hh < 12 ? 'AM' : 'PM');
}
