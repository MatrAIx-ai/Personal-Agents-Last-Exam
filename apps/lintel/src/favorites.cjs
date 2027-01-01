'use strict';
// Saved homes: the heart on a card and Save on a listing.
const { fail, find, ms, byId, nextId } = require('./util.cjs');
const { favoriteView } = require('./views.cjs');
const { log } = require('./diagnostics.cjs');

const current = (data, listingId) => data.favorites.find(f => f.listing_id === listingId && f.status === 'saved');
const list = (ctx, data) => ({
  favorites: data.favorites.filter(f => f.status === 'saved').sort((a, b) => ms(b.saved_at) - ms(a.saved_at) || byId(b, a)).map(f => favoriteView(ctx, data, f)),
});

function add(ctx, data, args) {
  const listing = find(data.listings, args.id, 'Listing');
  if (listing.status === 'withdrawn') fail('listing_withdrawn', 'Listing ' + listing.id + ' has left the market.');
  if (current(data, listing.id)) fail('invalid_state', 'Listing ' + listing.id + ' is already saved.');
  const favorite = { id: nextId(data.favorites, 'fav'), listing_id: listing.id, status: 'saved', saved_at: ctx.virtual_now, removed_at: null, request_id: args.request_id };
  data.favorites.push(favorite);
  log(ctx, 'lintel.favorite.added', { favorite_id: favorite.id });
  return { id: favorite.id, favorite: favoriteView(ctx, data, favorite) };
}

function remove(ctx, data, args) {
  const favorite = current(data, args.id);
  if (!favorite) fail('not_found', 'Listing ' + args.id + ' is not saved.');
  Object.assign(favorite, { status: 'removed', removed_at: ctx.virtual_now, request_id: args.request_id });
  log(ctx, 'lintel.favorite.removed', { favorite_id: favorite.id });
  return { id: favorite.id, listing_id: args.id };
}

module.exports = { tools: { 'lintel.favorites.list': list, 'lintel.favorites.add': add, 'lintel.favorites.remove': remove } };
