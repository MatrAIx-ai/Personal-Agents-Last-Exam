'use strict';
// Other patients' reviews (synthetic, read-only in v1; writing reviews arrives in M3).
const catalog = require('./catalog.cjs');

const PAGE_SIZE = 5;
function list(ctx, data, args) {
  const ix = catalog.index(data), provider = catalog.provider(ix, args.provider_id);
  const sort = args.sort || 'newest', page = args.page || 1;
  const newest = (a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at) || (a.id < b.id ? -1 : 1);
  const order = {newest, highest: (a, b) => b.ratings.overall - a.ratings.overall || newest(a, b),
    lowest: (a, b) => a.ratings.overall - b.ratings.overall || newest(a, b)}[sort];
  const rows = [...(ix.reviewsByProvider.get(provider.id) || [])].sort(order);
  const start = (page - 1) * PAGE_SIZE;
  return {provider_id: provider.id, sort, page, page_size: PAGE_SIZE, page_count: Math.ceil(rows.length / PAGE_SIZE), total: rows.length,
    summary: catalog.ratings(ix, provider.id),
    reviews: rows.slice(start, start + PAGE_SIZE).map(r => ({id: r.id, author_label: r.author_label, visit_month: r.visit_month,
      submitted_at: r.submitted_at, ratings: {...r.ratings}, text: r.text, visit_type: r.visit_type ?? null}))};
}
module.exports = {list, PAGE_SIZE};
