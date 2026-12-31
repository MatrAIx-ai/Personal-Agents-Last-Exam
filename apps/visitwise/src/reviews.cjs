'use strict';
// Reviews. Three kinds never mix: the published ones of the catalog (with the published total, which covers more than are
// stored), the household's own ("Your review"), and simulated ones from a review.published event. Only the first count:
// nothing a run writes changes a clinician's published rating.
const catalog = require('./catalog.cjs');
const {fail, nextId, nowIso, tzLabel, log} = require('./common.cjs');

const PAGE_SIZE = 5;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function ownView(ix, r) {
  const a = ix.appointments.get(r.appointment_id);
  return {id: r.id, appointment_id: r.appointment_id, provider_id: r.provider_id, provider_name: ix.published.get(r.provider_id).display_name, patient_id: r.patient_id,
    ratings: {...r.ratings}, text: r.text, submitted_at: r.submitted_at, updated_at: r.updated_at ?? null, revision_count: (r.revisions || []).length, visit_start: a.start};
}
function list(ctx, data, args) {
  const ix = catalog.index(data), provider = catalog.provider(ix, args.provider_id), sort = args.sort || 'newest', page = args.page || 1;
  const published = (ix.partOf(provider.id).reviews.get(provider.id) || []).map(r => ({...r, origin: 'published'}));
  const simulated = (data.simulated_reviews || []).filter(r => r.provider_id === provider.id).map(r => ({id: r.id, author_label: 'Simulated reviewer', verified: false,
    submitted_at: r.submitted_at, date_label: MONTHS[+r.submitted_at.slice(5, 7) - 1] + ' ' + Number(r.submitted_at.slice(8, 10)) + ', ' + r.submitted_at.slice(0, 4),
    ratings: r.ratings, text: r.text, visit_type: null, origin: 'simulated'}));
  // Newest first by the published date; a review shown without a date ("More than 1 year ago": submitted_at null)
  // comes after the dated ones, and ties keep the page order (the catalog's order).
  const stored = [...published, ...simulated], position = new Map(stored.map((r, i) => [r, i]));
  const day = r => (r.submitted_at === null ? -Infinity : Date.parse(r.submitted_at));
  const newest = (a, b) => (day(a) === day(b) ? 0 : day(b) - day(a)) || position.get(a) - position.get(b);
  const order = {newest, highest: (a, b) => b.ratings.overall - a.ratings.overall || newest(a, b),
    lowest: (a, b) => a.ratings.overall - b.ratings.overall || newest(a, b)}[sort];
  const rows = [...stored].sort(order), start = (page - 1) * PAGE_SIZE;
  return {provider_id: provider.id, sort, page, page_size: PAGE_SIZE, page_count: Math.ceil(rows.length / PAGE_SIZE), total: rows.length,
    summary: catalog.ratings(provider), mine: data.reviews.filter(r => r.provider_id === provider.id).map(r => ownView(ix, r)),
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
