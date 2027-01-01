'use strict';
// Workflow 1, writes: saving and removing a frame color.
const c = require('./common.cjs');
const catalog = require('./catalog.cjs');

// Shared by the customer's own action (an Agent write) and the user.favorite_added event.
function save(ctx, data, frameId, colorId) {
  const f = c.frame(data, frameId), x = c.color(f, colorId);
  const existing = catalog.favoriteOf(data, f.frame_id, x.color_id);
  if (existing) return {favorite:existing, outcome:'already_saved'};
  const favorite = {favorite_id:c.nextId(data, 'fav', data.favorites, 'favorite_id'), frame_id:f.frame_id, color_id:x.color_id, added_at:ctx.virtual_now};
  data.favorites.push(favorite);
  c.log(ctx, c.PREFIX + 'favorite_saved', {record_id:favorite.favorite_id});
  return {favorite, outcome:'saved'};
}
function add(ctx, data, args) {
  const {favorite, outcome} = save(ctx, data, args.frame_id, args.color_id);
  return {id:favorite.favorite_id, outcome, favorite:catalog.favoriteView(data, favorite)};
}
function remove(ctx, data, args) {
  const v = c.favorite(data, args.id);
  data.favorites = data.favorites.filter(x => x.favorite_id !== v.favorite_id);
  c.log(ctx, c.PREFIX + 'favorite_removed', {record_id:v.favorite_id});
  return {id:v.favorite_id, outcome:'removed'};
}
module.exports = {save, add, remove};
