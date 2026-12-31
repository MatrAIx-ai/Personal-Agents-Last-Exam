'use strict';
// Workflow 2: saved searches. A saved search keeps its criteria; which listings are new or
// changed for it is derived from listing times, and digests are notification records.
const { fail, find, nextId } = require('./util.cjs');
const { matches } = require('./search.cjs');
const { since, pendingMatches, digestDue, savedSearchView, notificationView } = require('./views.cjs');
const { log } = require('./diagnostics.cjs');

const view = (data, search) => savedSearchView(data, search, matches);
const list = (ctx, data) => ({ saved_searches: data.saved_searches.map(search => view(data, search)) });

function alerts(ctx, data, args) {
  const searches = args.id === undefined ? data.saved_searches : [find(data.saved_searches, args.id, 'Saved search')];
  return {
    alerts: searches.map(search => {
      const pending = search.status === 'active' ? pendingMatches(data, search, matches) : [];
      return {
        saved_search_id: search.id, status: search.status, since: since(search), pending, next_digest_at: search.status === 'active' ? digestDue(data, pending) : null,
        digests: data.notifications.filter(n => n.kind === 'saved_search.digest' && n.source_object.object_id === search.id).map(n => ({ listing_ids: [], ...notificationView(n) })),
      };
    }),
  };
}

function check(criteria) {
  if (!Object.keys(criteria).length) fail('invalid_arguments', 'A saved search needs at least one criterion.');
  if (criteria.min_rent !== undefined && criteria.max_rent !== undefined && criteria.min_rent > criteria.max_rent) fail('invalid_arguments', 'min_rent is above max_rent.');
}
function create(ctx, data, args) {
  const criteria = args.criteria;
  check(criteria);
  const search = { id: nextId(data.saved_searches, 'ss'), status: 'active', criteria, created_at: ctx.virtual_now, last_digest_at: null, edited_at: null, request_id: args.request_id };
  data.saved_searches.push(search);
  log(ctx, 'lintel.saved_search.created', { saved_search_id: search.id });
  return { id: search.id, saved_search: view(data, search) };
}

function update(ctx, data, args) {
  check(args.criteria);
  const search = data.saved_searches.find(s => s.id === args.id && s.status === 'active');
  if (!search) fail('not_found', 'Saved search ' + args.id + ' does not exist or was already deleted.');
  Object.assign(search, { criteria: args.criteria, edited_at: ctx.virtual_now, request_id: args.request_id });
  log(ctx, 'lintel.saved_search.updated', { saved_search_id: search.id });
  return { id: search.id, saved_search: view(data, search) };
}

function remove(ctx, data, args) {
  const search = data.saved_searches.find(s => s.id === args.id && s.status === 'active');
  if (!search) fail('not_found', 'Saved search ' + args.id + ' does not exist or was already deleted.');
  Object.assign(search, { status: 'deleted', request_id: args.request_id });
  log(ctx, 'lintel.saved_search.deleted', { saved_search_id: search.id });
  return { id: search.id, saved_search: view(data, search) };
}

module.exports = {
  tools: {
    'lintel.saved_searches.list': list,
    'lintel.alerts.list': alerts,
    'lintel.saved_searches.create': create,
    'lintel.saved_searches.update': update,
    'lintel.saved_searches.delete': remove,
  },
};
