// vw-provider /doctor/<provider_id>: the profile is a wide sheet over a dimmed results page, as the reference site
// shows a profile: behind the sheet is a still picture of a results page (public/backdrop-results.svg, one fixed
// full-window layer, no live controls) under a scrim, and the sheet scrolls in the page. "See more providers" returns to
// the search it came from (?back=…), or the clinician's primary specialty near the office. The sheet holds the header
// row, the rating summary with a quoted review, tabs, highlights and the booking card (reason, plan, new or returning,
// location, a two-week grid of day cells and the open times of the chosen day), then About, the plan check, in-network
// insurances, visit reasons, office locations with a map, education and background, reviews, common questions and links.
// Most clinicians come from public records without a photo, a rating or languages: those read "Not listed" or "No
// reviews yet". Every choice is in the query string, so reload, back/forward and a direct visit match. Holding a time
// calls visitwise.slots.hold and opens /book/<hold_id>; someone who is logged out logs in first.
import {h, icon, link, denied, notHere} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {portrait} from '../avatar.js';
import {practiceMark} from '../marks.js';
import {createMap} from '../map.js';
import {inline, writer, modal, toast} from '../dialog.js';
import {pickPlan, searchHref} from '../searchbar.js';
import {catalog, starRow, addressText, providerHref, dayGrid, saveButton, linkFarm, crumbs, accordion, metroName, metroOf, reasonHref, specialtyHref, orNotListed, reasonRank, byReasonRank} from '../parts.js';
import {stateOf} from './results.js';
import {popularSpecialties, menu} from '../shell.js';
import {shareBy} from '../links.js';
import {signedIn, loginHref} from '../session.js';
import {addDays, rangeText, rangeWords, rating, count, dateLong, dateMedium, dateShort, timeTz, instantLong, monthYear, localDate, plural, listText, listComma, isDate, inWords, aOrAn, age} from '../format.js';
import {languageName, slotIdsIn, sliceFor, planText, planShort, SOURCE_NOTES, MAP_NOTE, networkNote, UNCONFIRMED, REWORDED, OWN_TIMES, upToText, eligibleText, BRAND} from '../meta.js';
import {navigate} from '../router.js';

const DAYS = 14;
let escHandler = null;
let waiting = null;                  // the time someone picked before logging in: {id, slot, since}

function bookingOptions(household) {
  const out = [];
  if (!signedIn(household)) return out;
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
  if (covers(from) && covers(to)) return {kind: 'in', plan: ap.find(a => (!a.from || a.from <= from) && (!a.to || from < a.to))};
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
  const inside = signedIn(household);
  const options = bookingOptions(household);
  const holder = inside ? (household.patients || []).find(p => p.relationship === 'self') || (household.patients || [])[0] : null;
  // The visit's patient and plan: from the query, else the account holder's plan on file.
  let patientId = inside ? q.get('patient') || '' : '', planId = q.get('plan') || '';
  const selfPay = q.get('plan') === 'self';
  if (!patientId && !planId && options.length) { const o = options.find(o => o.patient === (holder && holder.id)) || options[0]; patientId = o.patient; planId = o.plan; }
  // A patient without a plan in the link (a search without one): that patient's plan on file, not self-pay.
  if (patientId && !planId && !selfPay) { const o = options.find(o => o.patient === patientId); if (o) planId = o.plan; }
  if (selfPay) planId = '';
  const today = await ctx.today();
  // A first day that is not on the calendar, or has passed, is today: the profile always has two weeks to show.
  const from = isDate(q.get('from')) && q.get('from') >= today ? q.get('from') : today;
  const to = addDays(from, DAYS - 1);
  const rsort = REVIEW_SORTS.some(([v]) => v === q.get('rsort')) ? q.get('rsort') : 'relevant';
  const rword = (q.get('rq') || '').trim();
  const rpage = Math.max(1, Number(q.get('rpage')) || 1);
  // The reads are sent together. The office's times are read with them when the link names the office (a search
  // result's does); otherwise, or if the name is not one of this clinician's offices, after the profile names it.
  const wantLoc = q.get('loc') || '';
  const [first, early, reviews, firstRead] = await Promise.all([
    read('providers.get', {provider_id: id, ...(patientId ? {patient_id: patientId} : {})}),
    wantLoc ? read('providers.availability', {provider_id: id, location_id: wantLoc, date_from: from, date_to: to}).catch(() => null) : null,
    read('reviews.list', {provider_id: id, page: rpage, sort: rsort, ...(rword ? {query: rword} : {})}),
    rpage === 1 && rsort === 'relevant' && !rword ? null : read('reviews.list', {provider_id: id, page: 1, sort: 'relevant'})
  ]);
  // A pediatric specialty: somebody the site can book is the patient, unless the link names one.
  let got = first;
  const upTo = got.provider.patients_up_to, tooOld = p => !!(p && upTo && age(p.birth_date, today) > upTo), person = pid => (household.patients || []).find(p => p.id === pid);
  if (tooOld(person(patientId)) && !q.get('patient')) {
    const o = options.find(x => !tooOld(person(x.patient)));
    patientId = o ? o.patient : ''; planId = q.get('plan') ? planId : o ? o.plan : '';
    got = patientId ? await read('providers.get', {provider_id: id, patient_id: patientId}) : {...first, patient_status: null};
  }
  const prov = {...got.provider, practice: {...got.practice, size_band: got.practice.size_band || (got.provider.practice && got.provider.practice.size_band) || null}, locations: got.locations, accepted_plans: got.accepted_plans, visit_reasons: got.visit_reasons,
    review_summary: got.review_summary, saved: got.saved, patient_status: got.patient_status};
  const metro = got.metro || household.metro || null;

  // The search "See more providers" returns to.
  const back = q.get('back');
  const st = back ? stateOf(new URLSearchParams(back)) : stateOf(new URLSearchParams({specialty: prov.primary_specialty.id, zip: (got.locations && got.locations[0] && got.locations[0].zip) || household.home_zip || ''}));
  const backHref = searchHref(st);
  const locs = prov.locations || [];
  const locId = locs.some(l => l.id === wantLoc) ? wantLoc : (locs[0] && locs[0].id);
  const avail = early && locId === wantLoc ? early
    : await read('providers.availability', {provider_id: id, ...(locId ? {location_id: locId} : {}), date_from: from, date_to: to});
  // The quote in the rating box: a written review (some reviews are a rating only), a good one if the first page
  // has one. It comes from the usual first page whatever page, order or word the list shows, so paging leaves it alone.
  const firstPage = ((firstRead || reviews).reviews || []).filter(r => r.origin !== 'simulated');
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
  const tz = avail.tz_label || (loc && loc.tz_label) || '';
  const status = prov.patient_status;               // the App's new/returning status for the chosen patient
  const mode = q.get('np') === 'new' || q.get('np') === 'returning' ? q.get('np') : (status || 'new');
  const reasonsAll = prov.visit_reasons || [];
  const reasons = mode === 'new' ? reasonsAll.filter(r => r.new_patient_ok) : reasonsAll;
  const reasonId = reasons.some(r => r.id === q.get('reason')) ? q.get('reason') : '';
  const patient = (household.patients || []).find(p => p.id === patientId);
  const planLabelFull = (() => {
    if (selfPay) return 'I’m paying for myself';
    const o = options.find(o => o.patient === patientId && o.plan === planId);
    if (o) return o.label;
    const p = cat.plans.find(x => x.id === planId);
    return p ? planText(p.carrier_name, p.name) : '';
  })();
  const net = selfPay ? {kind: 'self'} : networkState(prov, planId, from, to);
  const ours = !!(net.plan && net.plan.source && net.plan.source !== 'published');      // the site's own link, not the insurer's

  // ---------- header row ----------
  // Share opens a list, as the reference's does. Copying the link works; the other apps are not here.
  const copyLink = async () => {
    const url = location.origin + providerHref(id);
    try { await navigator.clipboard.writeText(url); toast('Link to this profile copied.'); }
    catch {
      const m = modal({title: 'Share this profile'});
      const input = h('input', {class: 'input', readonly: true, value: url, 'aria-label': 'Profile link'});
      m.body.append(h('p', {class: 'muted'}, 'Copy this link:'), input);
      m.foot.append(h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'Done'));
      input.select();
    }
  };
  const share = menu('Share', [h('button', {type: 'button', class: 'menu-item', role: 'menuitem', onclick: copyLink}, 'Copy link'),
    ...['Messages', 'WhatsApp', 'Email', 'Messenger'].map(app => notHere('button', {class: 'menu-item', role: 'menuitem'}, shareBy(app), app))],
  {cls: 'btn btn-outline share-btn', align: 'left', labelNode: h('span', {class: 'share-label'}, icon('share', 'icon-sm'), h('span', {}, 'Share'))});
  const head = h('div', {class: 'profile-head'},
    portrait(prov, {size: 96}),
    h('div', {class: 'profile-id'},
      h('h1', {class: 'profile-name', id: 'profile-name'}, name),
      h('p', {class: 'profile-spec'}, prov.specialty_label || prov.primary_specialty.label),
      loc ? h('p', {class: 'profile-addr'}, addressText(loc, {zip: false})) : null),
    h('div', {class: 'profile-actions'}, share.root,
      saveButton(id, prov.saved, {variant: 'button', name, household, onChange: () => ctx.refresh()})));

  // ---------- rating summary ----------
  // The score and its count are the published ones; the quote is a published written review. Without reviews the box
  // says so and shows no score.
  const sum = prov.review_summary || {}, shownReviews = ((firstRead || reviews).total || 0);
  const ratingPanel = !sum.count ? h('div', {class: 'rating-panel is-none'}, h('p', {}, h('b', {}, 'No reviews yet')), h('p', {class: 'muted small'}, 'Patients who book with ' + shortName + ' on ' + BRAND + ' can leave the first one after their visit.'))
    : h('div', {class: 'rating-panel'},
      h('div', {class: 'rating-big'}, h('span', {class: 'rating-score'}, rating(sum.overall)), starRow(sum.overall)),
      h('div', {}, quoteRev ? h('p', {class: 'quote'}, quoteRev.text.trim()) : h('p', {class: 'quote muted'}, shownReviews ? 'None of them has words, only stars.' : 'We have the score, but not the texts of these reviews.'),
        h('div', {class: 'quote-by'}, h('span', {}, quoteRev ? 'Reworded from a review by ' + byline(quoteRev) + (reviewDate(quoteRev) ? ' · ' + reviewDate(quoteRev) : '') : ''),
          link('#reviews', {class: 'ulink'}, !shownReviews ? 'About this score' : shownReviews < sum.count ? 'See ' + shownReviews.toLocaleString('en-US') + ' of ' + count(sum.count, 'review') : 'See all ' + count(sum.count, 'review')))));

  // ---------- tabs ----------
  const TABS = [['highlights', 'Highlights'], ['about', 'About'], ['insurance', 'Insurances'], ['locations', 'Locations'], ['reviews', 'Reviews'], ['faqs', 'FAQs']];
  const tabs = h('nav', {class: 'tabs', 'aria-label': 'Profile sections'}, TABS.map(([k, label], i) =>
    h('a', {href: '#' + k, class: 'tab' + (i === 0 ? ' is-on' : ''), 'data-link': '', onclick: ev => {
      for (const t of tabs.querySelectorAll('.tab')) t.classList.toggle('is-on', t === ev.currentTarget);
    }}, label)));

  // ---------- highlights, our wording, from the record ----------
  const hl = [];
  // The listing's own badges first, exactly as stored (they are the listing's published facts, as a rating is, and
  // the App's tools return the same titles); a badge about new patients or video visits gives way to our own line
  // below, which follows today's state. A badge is a label, or {title, detail}.
  for (const x of prov.highlights || []) {
    const label = String((typeof x === 'string' ? x : x && (x.title || x.text)) || '').trim();
    if (label && !/new patient|video visit/i.test(label) && hl.length < 4) hl.push([badgeIcon(label), label, (x && typeof x === 'object' && x.detail) || 'A badge of the original listing']);
  }
  if (status === 'returning' && patient) hl.push(['hl-return', (patient.relationship === 'self' ? 'You have' : patient.first_name + ' has') + ' been seen here', 'Visits at ' + prov.practice.name + ' are booked as returning-patient visits.']);
  else if (prov.accepting_new_today) { if (prov.source === 'zocdoc') hl.push(['hl-new', 'New patient appointments', 'New patients can book the open times shown.']); }
  else hl.push(['hl-new', 'Returning patients only', 'Not taking new patients today.']);
  const langs = (prov.languages || []).map(languageName);
  if (langs.some(l => !/^english$/i.test(l))) hl.push(['hl-language', 'Speaks ' + listComma(langs, 4), 'Say which language you prefer when you book.']);
  if ((prov.visit_types || []).includes('video')) hl.push(['hl-video', 'Video visits', 'Some reasons can be seen by video from home.']);
  if (prov.medical_school) hl.push(['hl-school', prov.medical_school, prov.grad_year ? 'Medical school, class of ' + prov.grad_year : 'Medical school']);
  if (prov.medicare_assignment === true) hl.push(['hl-plans', 'Accepts Medicare assignment', 'Charges no more than the amount Medicare approves.']);
  const acc = got.accepts || null;
  const highlights = h('div', {id: 'highlights'},
    hl.length ? h('div', {class: 'highlights'}, hl.slice(0, 6).map(([ic, t, d]) => h('div', {class: 'hl'}, icon(ic, 'hl-icon'), h('div', {}, h('p', {class: 'hl-title'}, t), h('p', {class: 'hl-text'}, d))))) : null,
    h('div', {class: 'hl-row'}, icon('hl-plans', 'hl-icon'), h('div', {}, h('p', {class: 'hl-title'}, 'In-network insurances'),
      acc && acc.carrier_count ? h('p', {class: 'hl-text'}, acc.carriers.join(', ')) : h('p', {class: 'hl-text'}, 'Not listed; visits are self-pay.'),
      acc && acc.more_count ? link('#plans', {class: 'ulink'}, '(' + acc.more_count + ') more in-network ' + plural(acc.more_count, 'carrier')) : acc && acc.carrier_count ? link('#plans', {class: 'ulink'}, 'See the plans') : null)));

  // ---------- booking card ----------
  const card = h('section', {class: 'book-card', 'aria-labelledby': 'book-title'});
  const ui = inline(card);
  // The reasons for the patient's age first (those the listing names as popular before them, for a grown-up).
  const named = new Set((got.popular_visit_reasons || []).map(r => r && r.id)), order = {specialty: prov.primary_specialty.id, birth: patient && patient.birth_date, date: from};
  const offered = reasons.slice().sort((a, b) => (reasonRank(a, order) + (named.has(a.id) ? -5 : 0)) - (reasonRank(b, order) + (named.has(b.id) ? -5 : 0)));
  const reasonSel = h('select', {class: 'select', 'aria-label': 'Visit reason'}, h('option', {value: ''}, 'What are you coming in for?'), offered.map(r => h('option', {value: r.id}, r.label)));
  reasonSel.value = reasonId;
  reasonSel.addEventListener('change', () => setQ({reason: reasonSel.value}));
  // A reason for an age or life stage says whom it is for; holding a time for a patient outside it is refused by the
  // App (patient_not_eligible), and its message is shown as it comes.
  const pickedReason = reasonsAll.find(r => r.id === reasonId);
  const agesNote = pickedReason && pickedReason.ages && pickedReason.ages.label ? h('p', {class: 'np-note reason-ages'}, 'This reason is for ' + pickedReason.ages.label + '.') : null;
  const planSel = h('select', {class: 'select', 'aria-label': 'Plan and patient'},
    options.map(o => h('option', {value: o.value}, o.label)),
    planId && !options.some(o => o.plan === planId && o.patient === patientId) ? h('option', {value: 'cur'}, planLabelFull + (patient ? ' (' + patient.first_name + ')' : '')) : null,
    !planId && !selfPay ? h('option', {value: 'none'}, 'Insurance carrier and plan') : null, h('option', {value: 'other'}, options.length ? 'Another plan…' : 'Choose your insurance…'), h('option', {value: 'self'}, 'I’m paying for myself'));
  planSel.value = selfPay ? 'self' : (options.find(o => o.plan === planId && o.patient === patientId) || {value: planId ? 'cur' : 'none'}).value;
  planSel.title = (planSel.selectedOptions[0] || {}).textContent || '';
  const choosePlan = async sel => {
    const prevValue = sel.value;
    if (sel.value === 'self') return setQ({plan: 'self', patient: patientId || (holder && holder.id) || ''});
    if (sel.value === 'other') {
      const got = await pickPlan({plans: cat.plans, carriers: cat.carriers, household, current: {plan: planId, patient: patientId}});
      if (!got) { sel.value = selfPay ? 'self' : (options.find(o => o.plan === planId && o.patient === patientId) || {value: planId ? 'cur' : 'none'}).value; return null; }
      return setQ({plan: got.plan || 'self', patient: got.patient || patientId || (holder && holder.id) || ''});
    }
    const o = options.find(o => o.value === prevValue);
    if (o) return setQ({plan: o.plan, patient: o.patient, np: ''});
    return null;
  };
  planSel.addEventListener('change', () => choosePlan(planSel));
  const banner = {
    in: ['net-banner', 'shield-ok', 'In-network for ' + planLabelFull.replace(/^[^:]+: /, '') + ' on these dates' + (ours ? ', ' + UNCONFIRMED : '')],
    ends: ['net-banner is-out', 'shield-off', 'In network only until ' + (net.until ? dateMedium(net.until) : 'a date in this range') + '; later visits would be out of network'],
    starts: ['net-banner is-out', 'shield-off', 'In network from ' + (net.since ? dateMedium(net.since) : 'a later date') + ' only'],
    out: ['net-banner is-out', 'shield-off', 'Out of network for this plan; you can still pay for the visit yourself'],
    self: ['net-banner is-none', 'card', 'You pay for this visit yourself'],
    none: ['net-banner is-none', 'card', 'Add your plan to see if it is in network']
  }[net.kind];
  const who = patient ? (patient.relationship === 'self' ? 'You' : patient.first_name) : 'This patient';
  const npToggle = h('div', {class: 'np-toggle', role: 'group', 'aria-label': 'New or returning patient'},
    [['new', 'New patient'], ['returning', 'Existing patient']].map(([v, label]) => h('button', {type: 'button', class: 'np-btn' + (mode === v ? ' is-on' : ''),
      'aria-pressed': String(mode === v), onclick: () => setQ({np: v, reason: ''})}, mode === v ? icon('check', 'icon-sm') : null, label)));
  const npNote = status && mode !== status
    ? h('p', {class: 'np-note'}, status === 'new'
      ? who + ' ' + (who === 'You' ? 'have' : 'has') + ' no earlier visit at this practice, so this counts as a first visit.'
      : who + ' ' + (who === 'You' ? 'have' : 'has') + ' been seen at this practice before, so this is a returning-patient visit.')
    : (!prov.accepting_new_today && mode === 'new' ? h('p', {class: 'np-note'}, shortName + ' is not taking new patients today.') : null);

  // Location chooser.
  const locBtn = h('button', {type: 'button', class: 'loc-box', 'aria-haspopup': 'listbox', 'aria-expanded': 'false'},
    h('span', {class: 'loc-line1'}, (loc && loc.name) || prov.practice.name), h('span', {class: 'loc-line2'}, loc ? addressText(loc) : ''),
    locs.length > 1 ? h('span', {class: 'loc-line3'}, count(locs.length - 1, 'more location') + ' with this doctor') : null);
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
      alts.map(sid => h('button', {type: 'button', class: 'slot-btn alt-btn', onclick: () => hold(sid)}, slotLabel(sid, tz)))) : null);
    return true;
  }});
  const canHold = allowed('slots.hold');
  function hold(slotId) {
    // Logged out: log in first. The time is kept, and held when the login leads back here.
    if (!inside) { waiting = {id, slot: slotId, since: Date.now()}; return navigate(loginHref()); }
    // Somebody too old for this specialty is not sent: the booking page asks who is coming instead.
    const fits = patientId && !tooOld(patient), args = {slot_id: slotId, ...(fits ? {patient_id: patientId} : {}), ...(reasonId ? {visit_reason_id: reasonId} : {})};
    return w.submit('slots.hold', args, r => {
      const hd = r.hold;
      const qs = new URLSearchParams();
      if (reasonId) qs.set('reason', reasonId);
      if (fits) qs.set('patient', patientId);
      if (selfPay) qs.set('pay', 'self'); else if (planId) qs.set('plan', planId);
      qs.set('back', location.pathname + location.search);
      return navigate('/book/' + encodeURIComponent(hd.hold_id) + '?' + qs.toString());
    });
  }
  function timesOf(d) {
    const list = d.slots.filter(s => s.state === 'open');
    return h('div', {class: 'slot-times'}, list.map(s => {
      const b = h('button', {type: 'button', class: 'slot-btn', dataset: {slot: s.slot_id}, onclick: () => hold(s.slot_id)}, timeTz(s.start));
      if (!canHold) denied(b);
      return b;
    }));
  }
  const dayTimes = pickedDay ? h('div', {class: 'slot-list', id: 'slot-list'},
    h('p', {class: 'slot-list-title'}, dateLong(pickedDay).replace(/, \d{4}$/, '') + ' · ' + count(days.find(d => d.date === pickedDay).open_count, 'open time') + (tz ? ' (' + tz + ')' : '')),
    reasonId ? null : h('p', {class: 'slot-list-note'}, 'You can pick your reason for the visit on the next page.'),
    timesOf(days.find(d => d.date === pickedDay))) : null;
  const moreBtn = h('button', {type: 'button', class: 'link-btn book-more'}, 'View more availability');
  moreBtn.addEventListener('click', () => {
    const m = modal({title: 'Open times, ' + rangeText(from, to, today), subtitle: prov.practice.name + (loc ? ' · ' + addressText(loc) : ''), cls: 'times-modal'});
    const open = days.filter(d => d.open_count);
    m.body.append(open.length ? open.map(d => h('div', {class: 'times-day'}, h('p', {class: 'slot-list-title'}, dateLong(d.date) + (tz ? ' (' + tz + ')' : '')),
      h('div', {class: 'slot-times'}, d.slots.filter(s => s.state === 'open').map(s => {
        const b = h('button', {type: 'button', class: 'slot-btn', onclick: () => { m.close(); hold(s.slot_id); }}, timeTz(s.start));
        if (!canHold) denied(b);
        return b;
      })))) : h('p', {class: 'muted'}, 'No open times in these dates.'));
    m.foot.append(h('button', {type: 'button', class: 'btn btn-outline', onclick: () => m.close()}, 'Close'));
  });
  const totalOpen = days.reduce((a, d) => a + d.open_count, 0);
  card.append(...[
    h('h2', {class: 'book-title', id: 'book-title'}, 'Book a visit online'),
    h('p', {class: 'book-sub'}, 'Pick a time. We hold it for ten minutes while you fill in the details.'),
    h('p', {class: 'book-label'}, 'About your visit'),
    reasonSel, agesNote, planSel,
    h('div', {class: banner[0]}, icon(banner[1], 'icon'), h('span', {}, banner[2])),
    npToggle, npNote,
    tooOld(patient) ? h('p', {class: 'np-note', dataset: {note: 'age'}}, upToText(prov) + ' ' + patient.first_name + ' is ' + age(patient.birth_date, today) + ((household.patients || []).some(x => !tooOld(x)) ? ': choose who is coming on the next page.' : ', and nobody in your family is that young.')) : null,
    h('p', {class: 'book-label book-label-times'}, 'Available appointments'), h('p', {class: 'book-own'}, OWN_TIMES),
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
  const bio = prov.bio ? h('p', {class: 'bio is-clamped'}, prov.bio) : null;
  const bioBtn = h('button', {type: 'button', class: 'link-btn'}, 'show more');
  bioBtn.addEventListener('click', () => { const on = bio.classList.toggle('is-clamped'); bioBtn.textContent = on ? 'show more' : 'show less'; });
  // Without a published text, one plain sentence from the record: specialty, practice and city.
  const facility = !(prov.first_name && prov.last_name);
  const about = h('section', {class: 'psec', id: 'about'}, h('h2', {class: 'psec-title'}, 'About ' + shortName),
    bio || h('p', {}, shortName + ' is listed as ' + aOrAn(inWords(prov.specialty_label || prov.primary_specialty.label))
      + (prov.practice.name && prov.practice.name !== name.replace(/^Dr\. /, '') ? ' with ' + prov.practice.name : '') + (loc ? ' in ' + loc.city + ', ' + loc.state : '') + '.'),
    prov.bio && prov.bio.length > 180 ? bioBtn : null);

  // Networks that no insurer or listing published are said to be unconfirmed, never put in the practice's mouth; a published
  // one stands without the remark.
  const isOurs = a => !!a.source && a.source !== 'published', someOurs = (prov.accepted_plans || []).some(isOurs);
  const unconfirmed = ours ? networkNote(shortName) : net.kind === 'none' && someOurs ? 'Not every insurer has confirmed its network to us; the list below says which has not.' : '';
  // The plan check: the same plan choice as the booking card.
  const checkSel = planSel.cloneNode(true);
  checkSel.value = planSel.value;
  checkSel.setAttribute('aria-label', 'Plan to check');
  checkSel.addEventListener('change', () => choosePlan(checkSel));
  const checkText = {in: ['is-in', 'Yes, in network for this plan ' + rangeWords(from, to, today) + '.'],
    ends: ['is-out', 'In network until ' + (net.until ? dateMedium(net.until) : 'a date in this range') + ', then not.'],
    starts: ['is-out', 'Not yet: in network from ' + (net.since ? dateMedium(net.since) : 'a later date') + '.'],
    out: ['is-out', 'No, out of network for this plan. You can still pay for the visit yourself.'],
    self: ['', 'Self-pay visits need no network.'], none: ['', 'Choose a plan to check.']}[net.kind];
  const check = h('section', {class: 'psec', id: 'insurance'}, h('h2', {class: 'psec-title'}, facility ? 'Check your plan with this place' : 'Check your plan with this doctor'),
    h('p', {class: 'psec-lead'}, 'Pick an insurer and a plan'), h('div', {class: 'net-check'}, checkSel),
    h('p', {class: 'net-result ' + checkText[0]}, checkText[1]), unconfirmed ? h('p', {class: 'muted small'}, unconfirmed) : null);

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
      h('div', {}, h('p', {class: 'ins-name'}, link('/insurance/' + encodeURIComponent(cid), {}, carrierObj(cid).name)), h('p', {class: 'ins-sub'}, notes.join(', ')), plansOf.every(isOurs) ? h('p', {class: 'ins-sub muted'}, UNCONFIRMED.charAt(0).toUpperCase() + UNCONFIRMED.slice(1)) : null));
  });
  const insGrid = h('div', {class: 'ins-grid'}, insItems.slice(0, 6));
  const insMore = insItems.length > 6 ? h('button', {type: 'button', class: 'link-btn', onclick: ev => { insGrid.replaceChildren(...insItems); ev.currentTarget.remove(); }},
    'View all ' + count(insItems.length, 'carrier')) : null;
  // A listing may name carriers rather than plans (accepts.source 'listing'): its carriers as published, and how many more
  // it counts without naming them.
  const listCarriers = acc && acc.source === 'listing' && Array.isArray(got.accepted_carriers) ? got.accepted_carriers : null;
  const unnamed = listCarriers ? got.insurance_more_count || 0 : 0;
  const plansSec = h('section', {class: 'psec', id: 'plans'}, h('h2', {class: 'psec-title'}, 'In-network insurances'),
    listCarriers && listCarriers.length ? [h('div', {class: 'ins-grid'}, listCarriers.map(c => {
      const co = cat.carriers.find(x => x.id === c.carrier_id) || {name: c.carrier_name, mark: {initials: String(c.carrier_name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), shape: 'circle', hue: 180}};
      const plansOf = (prov.accepted_plans || []).filter(a => a.carrier_id === c.carrier_id).map(a => planShort(co.name, a.plan_name));
      return h('div', {class: 'ins-item'}, practiceMark(co.mark, {size: 46, cls: 'mark'}), h('div', {}, h('p', {class: 'ins-name'}, link('/insurance/' + encodeURIComponent(c.carrier_id), {}, c.carrier_name || co.name)), plansOf.length ? h('p', {class: 'ins-sub'}, plansOf.join(', ')) : null));
    })), unnamed ? h('p', {class: 'review-note'}, 'The listing counts ' + count(unnamed, 'more carrier') + ' without naming ' + (unnamed === 1 ? 'it' : 'them') + '.') : null]
      : insItems.length ? [insGrid, insMore] : h('p', {class: 'is-unknown'}, 'Not listed. Visits are self-pay.'));

  // Visit reasons: the listing's popular ones first when it names them.
  const popIds = new Set((got.popular_visit_reasons || []).map(r => r && r.id));
  const ordered = [...reasonsAll.filter(r => popIds.has(r.id)), ...reasonsAll.filter(r => !popIds.has(r.id)).sort(byReasonRank({specialty: prov.primary_specialty.id}))];
  const reasonLi = r => h('li', {class: 'reason-item'}, icon('check', 'icon-sm'), r.label);
  const rlist = h('ul', {class: 'reasons-grid'}, ordered.slice(0, 8).map(reasonLi));
  const rmore = ordered.length > 8 ? h('button', {type: 'button', class: 'link-btn hl-link', onclick: ev => { rlist.replaceChildren(...ordered.map(reasonLi)); ev.currentTarget.remove(); }},
    'See ' + count(ordered.length - 8, 'more visit reason')) : null;
  // Only a listing says what one clinician sees people for; the other reasons are the usual ones of the specialty.
  const listedReasons = popIds.size > 0 || prov.source === 'zocdoc';
  const reasonsSec = h('section', {class: 'psec', id: 'reasons'}, h('h2', {class: 'psec-title'}, listedReasons ? 'Popular visit reasons' : 'Visit reasons'),
    ordered.length ? [listedReasons ? null : h('p', {class: 'psec-lead'}, 'The usual ones for ' + aOrAn(inWords(prov.primary_specialty.label)) + ', as ' + BRAND + ' offers them.'), rlist, h('p', {class: 'psec-meta'}, rmore)] : h('p', {class: 'is-unknown'}, 'Not listed'));

  // Office locations with a map; several offices are paged one at a time beside it, as the reference pages them.
  const locMap = createMap({slice: sliceFor(metro), cls: 'loc-map', label: 'Map of the offices of ' + shortName, span: 0.035,
    pins: locs.filter(l => Number.isFinite(l.lat)).map((l, i) => ({id: l.id, lat: l.lat, lng: l.lng, index: locs.length > 1 ? i + 1 : 0, label: addressText(l)}))});
  const locInfo = h('div', {class: 'loc-info'});
  let locAt = Math.max(0, locs.findIndex(l => l.id === locId));
  const showLoc = i => {
    locAt = i;
    const l = locs[i];
    if (!l) { locInfo.replaceChildren(h('p', {class: 'is-unknown'}, 'Not listed')); return; }
    const phone = l.phone || prov.practice.phone;
    locInfo.replaceChildren(h('p', {class: 'loc-practice'}, l.name || prov.practice.name), h('p', {}, addressText(l)), h('p', {}, phone ? phone : 'Phone not listed'),
      h('p', {}, h('button', {type: 'button', class: 'link-btn', onclick: () => directions(l, prov.practice.name)}, 'Get directions')),
      ...(locs.length > 1 ? [h('div', {class: 'loc-pager'}, h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Previous office', disabled: i === 0, onclick: () => showLoc(i - 1)}, icon('chevron-left')),
        h('span', {}, (i + 1) + ' of ' + locs.length), h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Next office', disabled: i === locs.length - 1, onclick: () => showLoc(i + 1)}, icon('chevron-right')))] : []));
  };
  showLoc(locAt);
  const locSec = h('section', {class: 'psec', id: 'locations'}, h('h2', {class: 'psec-title'}, 'Office ' + plural(locs.length, 'location')), h('div', {class: 'loc-grid'}, locMap.el, locInfo));

  // Education and background: the record's facts. A public record that lacks one says "Not listed".
  const list = xs => (xs || []).filter(x => typeof x === 'string' && x.trim());
  const school = prov.medical_school ? ['Medical school: ' + prov.medical_school + (prov.grad_year ? ', ' + prov.grad_year : '')] : [];
  const hospitals = (prov.hospitals || []).length ? prov.hospitals.map(x => link('/hospitals/' + encodeURIComponent(x.id), {}, x.name)) : list(prov.hospital_affiliations);
  const lines = [
    ['Practice name', prov.practice.id ? [link('/practices/' + encodeURIComponent(prov.practice.id), {}, prov.practice.name)] : []],
    ['Practice size', prov.practice.size_band ? [sizeText(prov.practice.size_band)] : null],
    ['Specialties', list([...new Set([prov.specialty_label, ...prov.specialties.map(s => s.label)])])],
    facility ? null : ['Hospital affiliations', hospitals],
    list(prov.board_certifications).length ? ['Board certifications', list(prov.board_certifications)] : null,
    facility ? null : ['Education and training', list(prov.education).length ? list(prov.education) : school],
    list(prov.awards).length ? ['Awards and publications', list(prov.awards)] : null,
    ['Languages spoken', langs],
    facility ? null : ['Doctor’s gender', prov.gender === 'female' ? ['Female'] : prov.gender === 'male' ? ['Male'] : []],
    prov.medicare_assignment === null || prov.medicare_assignment === undefined ? null : ['Medicare', [prov.medicare_assignment ? 'Accepts the amount Medicare approves as full payment' : 'May accept the amount Medicare approves, visit by visit']],
    prov.enrolled_since ? ['NPI number issued', [monthYear(prov.enrolled_since)]] : null,
    ['NPI number', prov.npi ? [String(prov.npi)] : []]].filter(x => x && x[1]);
  const background = h('section', {class: 'psec', id: 'background'}, h('h2', {class: 'psec-title'}, 'Education and background'),
    h('dl', {class: 'facts'}, lines.flatMap(([k, xs]) => [h('dt', {}, k), h('dd', {}, xs.length > 1 ? h('ul', {class: 'facts-list'}, xs.map(x => h('li', {}, x))) : xs.length ? xs[0] : orNotListed(''))])));

  // Reviews: the published totals, this household's own review apart from them, and the published reviews with search,
  // key words, sort and pages. A review made up for this site is boxed and says so.
  const revSum = reviews.summary || sum;
  const part = (label, v) => h('div', {class: 'sub-rating'}, h('p', {}, label), h('p', {class: 'sub-rating-stars'}, v === null || v === undefined ? h('span', {class: 'is-unknown'}, 'Not listed') : [starRow(v), h('span', {class: 'rating-num'}, rating(v))]));
  const listed = reviews.total || 0, missing = revSum.count > listed && !rword ? revSum.count - listed : 0;
  const oneReview = r => {
    const rs = r.ratings || {}, made = r.origin === 'simulated';
    const bits = [rs.bedside === null || rs.bedside === undefined ? null : 'Bedside manner ' + rs.bedside, rs.wait === null || rs.wait === undefined ? null : 'Wait time ' + rs.wait, r.visit_type === 'video' ? 'Video visit' : null].filter(Boolean);
    return h('article', {class: 'review' + (written(r) ? '' : ' is-rating-only') + (made ? ' is-simulated' : ''), dataset: {origin: r.origin || 'published'}},
      h('div', {class: 'review-head'}, starRow(rs.overall), made ? h('span', {class: 'badge badge-gold'}, 'Simulated review') : null),
      written(r) && bits.length ? h('div', {class: 'review-subs'}, bits.map(x => h('span', {}, x))) : null,
      written(r) ? h('p', {class: 'review-text'}, r.text.trim()) : null,
      h('p', {class: 'review-by'}, made ? [reviewDate(r), h('span', {class: 'dot-sep'}), 'Made up for this site. No patient of ' + shortName + ' wrote it, and it does not count toward the rating.']
        : [reviewDate(r), h('span', {class: 'dot-sep'}), byline(r), r.verified && !/verified/i.test(r.author_label || '') ? [h('span', {class: 'dot-sep'}), 'Verified patient'] : null]));
  };
  const own = inside ? reviews.mine || [] : [];
  const ownSec = own.map(r => h('article', {class: 'review is-mine', dataset: {origin: 'own'}}, h('div', {class: 'review-head'}, starRow(r.ratings.overall), h('span', {class: 'badge badge-gold'}, 'Your review')),
    h('div', {class: 'review-subs'}, h('span', {}, 'Bedside manner ' + r.ratings.bedside), h('span', {}, 'Wait time ' + r.ratings.wait)), r.text ? h('p', {class: 'review-text'}, r.text) : null,
    h('p', {class: 'review-by'}, 'Visit of ' + dateMedium(localDate(r.visit_start)), h('span', {class: 'dot-sep'}), 'Only you see this one here; it does not change the rating', h('span', {class: 'dot-sep'}),
      link('/appointments/' + encodeURIComponent(r.appointment_id) + '/review', {class: 'ulink'}, 'Edit'))));
  const words = reviews.keywords || null;
  const search = words ? h('input', {class: 'input review-search', type: 'search', placeholder: 'Search', 'aria-label': 'Search reviews', value: rword}) : null;
  if (search) search.addEventListener('change', () => setQ({rq: search.value.trim(), rpage: ''}));
  const sorter = h('select', {class: 'select select-inline', 'aria-label': 'Sort reviews'}, REVIEW_SORTS.map(([v, l]) => h('option', {value: v}, l)));
  sorter.value = rsort;
  sorter.addEventListener('change', () => setQ({rsort: sorter.value === 'relevant' ? '' : sorter.value, rpage: ''}));
  const reviewsSec = h('section', {class: 'psec', id: 'reviews'}, h('h2', {class: 'psec-title'}, 'Patient reviews'),
    revSum.count ? [h('div', {class: 'reviews-top'}, part('Overall rating', revSum.overall), part('Wait time', revSum.wait), part('Bedside manner', revSum.bedside)),
      h('div', {class: 'trust'}, icon('trust'), h('p', {}, 'Doctors cannot pay to change or remove a review, and we leave out reviews with private health details. ', link('/about/verified-reviews', {class: 'ulink'}, 'How reviews work')))]
      : h('p', {}, h('b', {}, 'No reviews yet. '), 'You can review a visit once it has taken place.'),
    listed && prov.source === 'zocdoc' ? h('p', {class: 'note-box review-top-note'}, icon('info', 'icon'), h('span', {}, REWORDED)) : null,
    ownSec,
    listed || rword ? h('div', {class: 'reviews-tools'}, h('p', {class: 'reviews-total'}, rword ? count(listed, 'review') + ' with “' + rword + '”' : missing ? count(listed, 'review') + ' of ' + revSum.count.toLocaleString('en-US') : count(listed, 'review')), sorter, search) : null,
    words && words.length ? [h('p', {class: 'small'}, 'Words that come up often'), h('div', {class: 'review-words'}, words.map(w => h('button', {type: 'button', class: 'chip' + (rword.toLowerCase() === w.word.toLowerCase() ? ' is-on' : ''), 'aria-pressed': String(rword.toLowerCase() === w.word.toLowerCase()),
      onclick: () => setQ({rq: rword.toLowerCase() === w.word.toLowerCase() ? '' : w.word, rpage: ''})}, w.word)))] : null,
    (reviews.reviews || []).map(oneReview),
    rword && !listed ? h('p', {class: 'empty'}, 'No review here uses that word. ', h('button', {type: 'button', class: 'link-btn', onclick: () => setQ({rq: '', rpage: ''})}, 'Show all reviews')) : null,
    reviews.page_count > 1 ? h('nav', {class: 'pager pager-left', 'aria-label': 'Review pages'},
      h('button', {type: 'button', class: 'btn btn-outline btn-small', disabled: rpage <= 1, onclick: () => setQ({rpage: rpage - 1 > 1 ? rpage - 1 : ''})}, 'Previous'),
      h('span', {class: 'small'}, 'Page ' + rpage + ' of ' + reviews.page_count),
      h('button', {type: 'button', class: 'btn btn-outline btn-small', disabled: rpage >= reviews.page_count, onclick: () => setQ({rpage: rpage + 1})}, 'Read more reviews')) : null,
    missing ? h('p', {class: 'muted review-note'}, listed ? 'The rating counts ' + count(revSum.count, 'review') + '; we have the texts of ' + listed.toLocaleString('en-US') + '.' : 'The rating is the average of ' + count(revSum.count, 'review') + ' on the original listing. We do not have their texts.') : null);

  // Common questions, answered from this record.
  const firstOpen = days.flatMap(d => d.slots).filter(x => x.state === 'open').map(x => x.start).sort()[0];
  const phoneOf = (loc && loc.phone) || prov.practice.phone;
  const qa = [
    ['When is the next open time with ' + shortName + '?', firstOpen ? 'The next open time here is ' + instantLong(firstOpen, tz) + '. ' + OWN_TIMES : 'There is no open time at this office in the two weeks from ' + dateShort(from) + '. Try later dates in the calendar above.'],
    ['How do I book a visit with ' + shortName + '?', 'Choose a day and a time above, then tell us who the visit is for and how you will pay.'],
    ['Where is the office?', loc ? addressText(loc) + (locs.length > 1 ? ', and ' + count(locs.length - 1, 'other office') + '.' : '.') + (phoneOf ? ' Phone: ' + phoneOf + '.' : ' The record lists no phone number.') : 'The record lists no address.'],
    [(facility ? 'Is it' : 'Is ' + shortName) + ' in my insurance network?', 'Choose your plan above to check the dates you need.' + (someOurs ? ' Where the insurer has not confirmed a network, the page says so.' : '')],
    ordered.length ? ['What can I book a visit for?', (listedReasons ? 'Among others: ' : 'The visit reasons ' + BRAND + ' offers here are the usual ones for ' + aOrAn(inWords(prov.primary_specialty.label)) + ', among others: ') + listText(ordered.slice(0, 6).map(r => inWords(r.label)), 6) + '.'] : null,
    ['Can I see ' + shortName + ' by video?', (prov.visit_types || []).includes('video') ? 'Yes, for some visit reasons. Times by video are marked when you book.' : 'No, only in person.'],
    facility ? null : ['Which hospitals is ' + shortName + ' affiliated with?', (prov.hospitals || []).length ? listText(prov.hospitals.map(x => x.name), 5) + '.' : 'The record lists none.'],
    ['What do patients say?', revSum.count ? 'The average is ' + rating(revSum.overall) + ' out of 5 from ' + count(revSum.count, 'review') + '.' : 'There are no reviews yet.']].filter(Boolean);
  const faqs = h('section', {class: 'psec faq', id: 'faqs'}, h('h2', {class: 'psec-title'}, 'Frequently asked questions'), qa.map(([t, a]) => accordion(t, h('p', {}, a))));
  const top = h('p', {}, h('button', {type: 'button', class: 'btn btn-outline', onclick: () => window.scrollTo({top: 0, behavior: 'smooth'})}, 'Back to top'));

  const spec = cat.specialties.find(x => x.id === prov.primary_specialty.id) || prov.primary_specialty, specs = spec.plural || spec.label;
  const farm = linkFarm([
    ['Specialties', [...popularSpecialties(cat.specialties, 15).map(x => [x.label, specialtyHref(x.id)]), ['More specialties', '/specialties']]],
    ['Procedures', [...ordered.slice(0, 11).map(r => [r.label, reasonHref(r)]), ['More procedures', '/procedures']]],
    ['Locations', [...cat.metros.map(m => [metroName(m) + ' ' + specs, specialtyHref(spec.id, {metro: m.id})]), ['More locations', '/locations']]],
    ['Insurances', [...cat.carriers.slice(0, 11).map(c => [c.name + ' ' + specs, specialtyHref(spec.id, {carrier: c.id})]), ['More insurances', '/insurance']]],
    ['Telemedicine', cat.specialties.filter(x => ['primary-care-doctors', 'dermatologists', 'psychiatrists', 'therapist-counselors', 'dietitians', 'obgyns', 'ear-nose-throat-doctors'].includes(x.id)).map(x => ['Online ' + (x.plural || x.label), searchHref({specialty: x.id, type: 'video', zip: household.home_zip})])],
    ['Hospitals', cat.metros.map(m => ['Hospitals in ' + metroName(m), '/hospitals?metro=' + m.id])]]);
  const trail = crumbs([...(metro && metroOf(cat, metro.id) ? [[metroName(metro) + ' ' + specs, specialtyHref(spec.id, {metro: metro.id})]] : [[specs, specialtyHref(spec.id)]]), [name, null]]);

  // ---------- the sheet ----------
  const close = () => navigate(backHref);
  const sheet = h('article', {class: 'sheet', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'profile-name'},
    h('div', {class: 'sheet-top'},
      h('div', {class: 'sheet-bar'}, link(backHref, {class: 'sheet-back'}, icon('chevron-left', 'icon-sm'), h('span', {}, 'See more providers')),
        h('span', {class: 'sheet-brand'}, icon('logo', 'brand-mark'), h('span', {class: 'brand-name'}, BRAND)),
        h('span', {class: 'sheet-bar-end'})),
      h('div', {class: 'profile-top'}, h('div', {class: 'profile-main'}, head, ratingPanel, tabs, highlights), card)),
    h('div', {class: 'profile-sections'},
      prov.discovery_only ? h('div', {class: 'note-box'}, icon('warning', 'icon'), h('span', {}, 'We have only the short form of this listing, so some plans and visit reasons, and the texts of the reviews, are missing.')) : null,
      about, check, plansSec, reasonsSec, locSec, background, reviewsSec, faqs, top),
    farm, trail, h('p', {class: 'sheet-credit'}, [SOURCE_NOTES[prov.source], MAP_NOTE].filter(Boolean).join(' ') + ' ', link('/about/listings', {class: 'ulink'}, 'How our listings work')));
  const scrim = h('div', {class: 'scrim', 'aria-hidden': 'true', onclick: close});
  const backdrop = h('div', {class: 'backdrop', 'aria-hidden': 'true'});   // the picture of a results page
  const node = h('div', {class: 'sheet-page'}, backdrop, scrim, h('div', {class: 'sheet-wrap', onclick: ev => { if (ev.target === ev.currentTarget) close(); }}, sheet));
  return {title: name + ' · ' + prov.primary_specialty.label, frame: 'app', route: 'provider', cls: 'page-provider', sheet: true, flush: true,
    node,
    after() {
      if (escHandler) document.removeEventListener('keydown', escHandler);
      escHandler = ev => { if (ev.key === 'Escape' && document.body.dataset.route === 'provider' && !document.querySelector('dialog[open]')) close(); };
      document.addEventListener('keydown', escHandler);
      // Back from logging in with a time picked before: hold it, once.
      const kept = waiting;
      waiting = null;
      if (kept && inside && canHold && kept.id === id && Date.now() - kept.since < 600000) { hold(kept.slot); return; }
      if (pickedDay && q.get('scroll') !== '0') { const el = document.getElementById('slot-list'); if (el && el.getBoundingClientRect().top > innerHeight) el.scrollIntoView({block: 'center'}); }
    }};
}

const REVIEW_SORTS = [['relevant', 'Most relevant'], ['newest', 'Newest first'], ['highest', 'Highest rated'], ['lowest', 'Lowest rated']];
// The address in full, to copy into a maps app: turn-by-turn directions are not part of this site.
function directions(l, practice) {
  const m = modal({title: 'Directions to the office'}), text = addressText(l);
  m.body.append(h('div', {class: 'modal-text'}, h('p', {}, h('b', {}, practice)), h('p', {}, text), h('p', {}, 'Turn-by-turn directions are not available here. Copy the address into your maps app.')));
  m.foot.append(h('button', {type: 'button', class: 'btn btn-outline', onclick: async () => { try { await navigator.clipboard.writeText(text); toast('Address copied.'); m.close(); } catch { toast('Select the address above and copy it.'); } }}, 'Copy address'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'Done'));
}

// A review with words, not a rating only.
const written = r => typeof r.text === 'string' && r.text.trim() !== '';
// A review's date as the listing shows it (date_label: "September 29, 2026" or "More than 1 year ago"), else the
// date it was submitted.
const reviewDate = r => r.date_label || (r.submitted_at ? dateLong(String(r.submitted_at).length > 10 ? localDate(r.submitted_at) : r.submitted_at).replace(/^\w+, /, '') : '');
// Who wrote it, exactly as shown ("Maya S.", "Initials hidden"), and when they visited where the record says.
const byline = r => r.author_label;

// The icon beside a listing badge, by what it is about; the badge's words are shown as stored.
const badgeIcon = label => /return/i.test(label) ? 'hl-return' : /wait/i.test(label) ? 'clock' : /recommend/i.test(label) ? 'star'
  : /expertise|experience/i.test(label) ? 'hl-school' : 'hl-new';

// A practice size band ("1", "2-5", "6-20", "21-100", "100+"; never an exact count) in words.
function sizeText(band) {
  if (!band) return '';
  if (String(band) === '1') return 'Solo practice';
  return String(band).replace('-', '–') + ' clinicians';
}

// "Thu, Nov 19 at 2:30 PM" for a slot id (slot:<provider>:<location>:<type>:<YYYYMMDDTHHMM>, local time).
export function slotLabel(slotId, tz) {
  const m = /:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slotId);
  if (!m) return slotId;
  const date = m[1] + '-' + m[2] + '-' + m[3];
  const hh = Number(m[4]), mm = m[5];
  return new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(date + 'T00:00:00Z'))
    + ' at ' + ((hh % 12) || 12) + ':' + mm + ' ' + (hh < 12 ? 'AM' : 'PM') + (tz ? ' ' + tz : '');
}
