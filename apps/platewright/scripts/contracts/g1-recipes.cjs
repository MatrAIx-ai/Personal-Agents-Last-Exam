'use strict';
// Contract fragment of group g1 (r3 DESIGN-F1 section 1), called by scripts/build-contracts.cjs with its helpers (h).
// seed(h): the record shapes kept on a recipe (ratings, comments, timeline, image); no new top-level key.
// tools(h): the ten g1 tools. detailProps(h): the fields recipes.get adds.
const ORDER_BY = ['name', 'created', 'updated', 'last_made', 'rating', 'total_time', 'random'];

function shapes(h) {
  const {ID, SLOT, TS, BOOL, INT, str, nul, obj, en} = h;
  return {
    rating: obj({person_id: ID, rating: nul(INT(1, 5)), favourite: BOOL, at: TS}),
    comment: obj({id: ID, by: ID, text: str(2000), created_at: TS, updated_at: TS}),
    timeline: obj({id: ID, at: TS, by: nul(ID), kind: en(['made', 'note']), subject: str(200), message: nul(str(2000)), slot_id: nul(SLOT)}),
    image: obj({asset_id: str(100), filename: str(160), mime_type: en(['image/png', 'image/jpeg']), sha256: str(64, 64), bytes: INT(1),
      width: INT(1), height: INT(1), at: TS, by: ID}),
    commentView: obj({id: ID, by: ID, author_name: nul(str(120)), text: str(2000), created_at: TS, updated_at: TS, edited: BOOL, own: BOOL})
  };
}

function seed(h) {
  const s = shapes(h);
  Object.assign(h.defs, {g1_rating: s.rating, g1_comment: s.comment, g1_timeline: s.timeline, g1_image: s.image});
  return {properties: {}, optional: []};
}

function detailProps(h) {
  const {ID, TS, NUM, BOOL, INT, str, nul, arr, obj} = h, s = shapes(h);
  return {description: nul(str(2000)), yield_text: nul(str(120)), original_url: nul(str(500)), owner: nul(obj({person_id: ID, display_name: str(120)})),
    created_at: TS, updated_at: TS, last_made: nul(TS), rating: nul(NUM), rating_count: INT(0), my_rating: nul(INT(1, 5)), favourite: BOOL, favourite_count: INT(0),
    comments: arr(s.commentView), timeline: arr(s.timeline), image: nul(s.image)};
}

function tools(h) {
  const {tool, ID, TS, NUM, BOOL, INT, str, nul, arr, en, RECIPE_SUMMARY} = h, s = shapes(h);
  const FILTERS = {query: str(200, 0), ingredient_id: ID, tags: arr(str(40), {maxItems: 10}), max_total_minutes: INT(0), allergen_free: arr(str(60), {maxItems: 9}),
    strict: BOOL, diet: arr(str(60), {maxItems: 7}), include_archived: BOOL, favourites_of: ID,
    ...require('./g2-organizers.cjs').recipeFields(h).filters};
  // Reads (2)
  tool('recipes.random', 'Pick one recipe at random among those matching the recipes.search filters (archived only with include_archived). It is recipes.search with order_by random and limit 1: the same data, clock and seed (default the current virtual time) give the same recipe. Returns the seed used and how many recipes matched; none matching is no_match.',
    {...FILTERS, seed: str(100)}, {recipe: RECIPE_SUMMARY, seed: str(100), candidates: INT(1)}, {read: true, optional: [...Object.keys(FILTERS), 'seed']});
  tool('recipes.json.get', 'Read a recipe\'s editable fields as one JSON text (title, description, yield_text, original_url, servings, lines, method_tags, steps, tags, active_minutes, total_minutes), as the editor\'s JSON view shows it, with its current revision.',
    {id: ID}, {id: ID, revision: INT(1), json: str(200000)}, {read: true});
  // Writes (8)
  tool('recipes.rate', 'Rate a recipe from 1 to 5 whole stars (null removes your rating) and/or mark it a favourite (false removes it), as the account holder. Each member has one rating; the recipe\'s rating is the average of the members\' ratings. Archived recipes and variants can be rated. Setting what is already set is invalid_state.',
    {id: ID, rating: nul(INT(1, 5)), favourite: BOOL}, {id: ID, rating: nul(INT(1, 5)), favourite: BOOL, average: nul(NUM), rating_count: INT(0)}, {optional: ['rating', 'favourite']});
  tool('recipes.comment.add', 'Add a comment to a recipe as the account holder (text trimmed, 1 to 2,000 characters). Returns the comment ID.',
    {id: ID, text: str(2000)}, {id: ID, recipe_id: ID});
  tool('recipes.comment.update', 'Change the text of one of your own comments (id = the comment ID); another member\'s comment is not_author, the same text invalid_state.',
    {id: ID, text: str(2000)}, {id: ID, recipe_id: ID});
  tool('recipes.comment.remove', 'Delete one of your own comments (id = the comment ID); another member\'s comment is not_author.',
    {id: ID}, {id: ID, recipe_id: ID, state: {const: 'removed'}});
  tool('recipes.made', 'Record that you made a recipe ("I made this"): adds a made entry to its timeline at `at` (default now; a time still to come is invalid_arguments) with an optional message, and sets last made to the later of the old value and `at`. Marking a planned meal cooked (plan.slot.mark) adds the same entry for each recipe of the meal.',
    {id: ID, at: TS, message: nul(str(2000))}, {id: ID, recipe_id: ID, last_made: TS}, {optional: ['at', 'message']});
  tool('recipes.json.set', 'Save a recipe from the JSON of recipes.json.get: text that is not one JSON object, an unknown field or a field of the wrong type is invalid_json (the message names the field); otherwise it is exactly recipes.update with those fields as the patch (same checks, a new revision, the same refusals for archived recipes and variants and for a JSON that changes nothing).',
    {id: ID, json: str(100000)}, {id: ID, state: en(['active', 'archived']), revision: INT(1), new_revision: BOOL});
  tool('recipes.image.set', 'Upload the recipe\'s picture (PNG or JPEG, canonical base64 of at most 512 KiB with its SHA-256); it replaces the previous one. The bytes are stored by Core with the App state; the recipe records the file\'s name, type, size, dimensions and asset ID. Bad bytes are invalid_image; where the environment does not accept files the call is invalid_state.',
    {id: ID, filename: str(160), mime_type: en(['image/png', 'image/jpeg']), base64: str(1400000), sha256: str(64, 64)}, {id: ID, image: s.image});
  tool('recipes.image.remove', 'Remove the recipe\'s uploaded picture (none is invalid_state); the page shows its own picture or the drawing again.',
    {id: ID}, {id: ID, state: {const: 'removed'}});
}

module.exports = {seed, tools, events: () => [], detailProps, ORDER_BY};
