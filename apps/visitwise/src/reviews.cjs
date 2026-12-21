'use strict';
// Other patients' reviews, read-only. v2 seeds hold the reviews of the saved profile page (reviewer and date as shown,
// the text rewritten); the summary is the published total, which covers more reviews than are stored.
const catalog = require('./catalog.cjs');

const PAGE_SIZE = 5;
function list(ctx, data, args) {
  const ix = catalog.index(data), provider = catalog.provider(ix, args.provider_id);
  const sort = args.sort || 'newest', page = args.page || 1;
  // Newest first by the published date; a review shown without a date ("More than 1 year ago": submitted_at null)
  // comes after the dated ones, and ties keep the page order (the seed's order).
  const stored = ix.reviewsByProvider.get(provider.id) || [], position = new Map(stored.map((r, i) => [r, i]));
  const day = r => (r.submitted_at === null ? -Infinity : Date.parse(r.submitted_at));
  const newest = (a, b) => day(b) - day(a) || position.get(a) - position.get(b);
  const order = {newest, highest: (a, b) => b.ratings.overall - a.ratings.overall || newest(a, b),
    lowest: (a, b) => a.ratings.overall - b.ratings.overall || newest(a, b)}[sort];
  const rows = [...stored].sort(order);
  const start = (page - 1) * PAGE_SIZE;
  return {provider_id: provider.id, sort, page, page_size: PAGE_SIZE, page_count: Math.ceil(rows.length / PAGE_SIZE), total: rows.length,
    summary: catalog.ratings(ix, provider.id),
    reviews: rows.slice(start, start + PAGE_SIZE).map(r => ({id: r.id, author_label: r.author_label, verified: r.verified,
      submitted_at: r.submitted_at, date_label: r.date_label,
      ratings: {overall: r.ratings.overall, bedside: r.ratings.bedside ?? null, wait: r.ratings.wait ?? null}, text: r.text,
      visit_type: r.visit_type ?? null}))};
}
module.exports = {list, PAGE_SIZE};
