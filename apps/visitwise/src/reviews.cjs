'use strict';
// Reviews. Three kinds never mix: the published ones of the catalog (with the published total, which covers more than are
// stored), the household's own ("Your review"), and simulated ones from a review.published event. Only the first count:
// nothing a run writes changes a clinician's published rating.
const catalog = require('./catalog.cjs');
const {fail, nextId, nowIso, tzLabel, log, tokens} = require('./common.cjs');

const PAGE_SIZE = 5;
const written = r => (r.text || '').trim() !== '';

// Words that say nothing about a visit, and the ones every review of a clinician has.
const COMMON = new Set(('a about after again all also always am an and any are as asked at back be because been before being best better but by came can could day did didn do does doesn doing don done dr doctor doctors ' +
  'during each even ever every everything feel felt few first for from get gets getting give gave go goes going good got great had has have having he her here him his how i if in into is isn it its just know last like little ll lot ' +
  'made make makes many me more most much my need needed never new next no not now of off office on one only or other our out over own people plus provider quite re really right said say see seen seeing she should so some still such sure ' +
  'take takes taking than thank thanks that the their them then there these they thing things think this those through time times to told too took two up us ve very visit visits want wanted was wasn way we well went were what when where ' +
  'which while who will with without won would years year you your').split(' '));
// A review has a word when a word of its text starts with it: "listen" finds "listened".
const has = (text, word) => text.some(t => t.startsWith(word));
// The words found in the most published written reviews of a clinician, at most six, each with the number of reviews a search
// for it finds. Under five written reviews there is no pattern to show, so none.
const KEYWORDS = {min_reviews: 5, max: 6};
function keywords(provider, published) {
  const texts = published.filter(written).map(r => [...new Set(tokens(r.text))]);
  if (texts.length < KEYWORDS.min_reviews) return [];
  const names = new Set(tokens(provider.display_name)), words = new Set(texts.flat().filter(w => w.length > 2 && !/^\d+$/.test(w) && !COMMON.has(w) && !names.has(w)));
  const ranked = [...words].map(word => ({word, count: texts.filter(t => has(t, word)).length})).filter(k => k.count > 1).sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1));
  const shown = [];
  for (const k of ranked) if (shown.length < KEYWORDS.max && !shown.some(s => k.word.startsWith(s.word) || s.word.startsWith(k.word))) shown.push(k);
  return shown;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function ownView(ix, r) {
  const a = ix.appointments.get(r.appointment_id);
  return {id: r.id, appointment_id: r.appointment_id, provider_id: r.provider_id, provider_name: ix.published.get(r.provider_id).display_name, patient_id: r.patient_id,
    ratings: {...r.ratings}, text: r.text, submitted_at: r.submitted_at, updated_at: r.updated_at ?? null, revision_count: (r.revisions || []).length, visit_start: a.start};
}
function list(ctx, data, args) {
  const ix = catalog.index(data), provider = catalog.provider(ix, args.provider_id), sort = args.sort || 'relevant', words = args.query ? tokens(args.query) : [], page = args.page || 1;
  const published = (ix.partOf(provider.id).reviews.get(provider.id) || []).map(r => ({...r, origin: 'published'}));
  const simulated = (data.simulated_reviews || []).filter(r => r.provider_id === provider.id).map(r => ({id: r.id, author_label: 'Simulated reviewer', verified: false,
    submitted_at: r.submitted_at, date_label: MONTHS[+r.submitted_at.slice(5, 7) - 1] + ' ' + Number(r.submitted_at.slice(8, 10)) + ', ' + r.submitted_at.slice(0, 4),
    ratings: r.ratings, text: r.text, visit_type: null, origin: 'simulated'}));
  // Newest first by the published date; a review shown without a date ("More than 1 year ago": submitted_at null)
  // comes after the dated ones, and ties keep the page order (the catalog's order).
  const stored = [...published, ...simulated], position = new Map(stored.map((r, i) => [r, i]));
  const day = r => (r.submitted_at === null ? -Infinity : Date.parse(r.submitted_at));
  const newest = (a, b) => (day(a) === day(b) ? 0 : day(b) - day(a)) || position.get(a) - position.get(b);
  const order = {newest, relevant: (a, b) => written(b) - written(a) || newest(a, b), highest: (a, b) => b.ratings.overall - a.ratings.overall || newest(a, b),
    lowest: (a, b) => a.ratings.overall - b.ratings.overall || newest(a, b)}[sort];
  const found = words.length ? stored.filter(r => { const text = tokens(r.text || ''); return words.every(w => has(text, w)); }) : stored;
  const rows = [...found].sort(order), start = (page - 1) * PAGE_SIZE;
  return {provider_id: provider.id, sort, query: args.query ?? null, page, page_size: PAGE_SIZE, page_count: Math.ceil(rows.length / PAGE_SIZE), total: rows.length,
    summary: catalog.ratings(provider), keywords: keywords(provider, published), mine: data.reviews.filter(r => r.provider_id === provider.id).map(r => ownView(ix, r)),
    reviews: rows.slice(start, start + PAGE_SIZE).map(r => ({id: r.id, author_label: r.author_label, verified: r.verified,
      submitted_at: r.submitted_at, date_label: r.date_label, ratings: {overall: r.ratings.overall, bedside: r.ratings.bedside ?? null, wait: r.ratings.wait ?? null}, text: r.text,
      visit_type: r.visit_type ?? null, origin: r.origin}))};
}
function mine(ctx, data) {
  const ix = catalog.index(data), latest = (a, b) => Date.parse(b.start) - Date.parse(a.start) || (a.id < b.id ? 1 : -1);
  return {reviews: [...data.reviews].sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at) || (a.id < b.id ? 1 : -1)).map(r => ownView(ix, r)),
    to_review: data.appointments.filter(a => a.status === 'completed' && !ix.reviewByAppointment.has(a.id)).sort(latest).map(a => ({appointment_id: a.id,
      provider: catalog.providerSummary(ix, ix.providers.get(a.provider_id)), patient_id: a.patient_id, start: a.start, tz_label: tzLabel(ix.locations.get(a.location_id).tz)}))};
}

// One review per completed visit, by the patient or guardian.
function submit(ctx, data, args) {
  const ix = catalog.index(data), a = catalog.appointment(ix, args.appointment_id);
  if (a.status !== 'completed') fail('visit_not_completed', 'Only a completed visit can be reviewed; ' + a.id + ' is ' + a.status.replace(/_/g, ' ') + '.');
  if (ix.reviewByAppointment.has(a.id)) fail('already_reviewed', 'This visit already has a review (' + ix.reviewByAppointment.get(a.id).id + '). Edit it instead.');
  const r = {id: nextId(data, 'review'), appointment_id: a.id, provider_id: a.provider_id, patient_id: a.patient_id, ratings: {...args.ratings}, text: (args.text ?? '').trim(),
    submitted_at: nowIso(ctx, ix.tz)};
  data.reviews.push(r);
  catalog.invalidate(data);
  log(ctx, 'visitwise.review.submitted', {review_id: r.id, appointment_id: a.id});
  return {review: ownView(catalog.index(data), r)};
}
// Replaces the review and keeps what it said before.
function update(ctx, data, args) {
  const ix = catalog.index(data), r = data.reviews.find(x => x.id === args.review_id);
  if (!r) fail('not_found', 'The household has no review with the id ' + args.review_id + '.');
  if (args.ratings === undefined && args.text === undefined) fail('invalid_arguments', 'Give ratings or text to change.');
  r.revisions = [...(r.revisions || []), {ratings: {...r.ratings}, text: r.text, at: r.updated_at || r.submitted_at}];
  if (args.ratings) r.ratings = {...args.ratings};
  if (args.text !== undefined) r.text = args.text.trim();
  r.updated_at = nowIso(ctx, ix.tz);
  log(ctx, 'visitwise.review.updated', {review_id: r.id, revisions: r.revisions.length});
  return {review: ownView(ix, r)};
}
module.exports = {list, mine, submit, update, PAGE_SIZE};
