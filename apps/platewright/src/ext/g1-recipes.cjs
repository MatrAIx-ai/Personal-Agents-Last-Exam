'use strict';
// Group g1 (r3 DESIGN-F1 section 1): the recipe page fields (description, yield, original address,
// owner, created / updated, last made), ratings and favourites, comments, the order and the favourites
// filter of recipes.search, Random, "I made this" (and the made-it row a cooked meal writes), JSON
// editing and the recipe image.
// Every write acts as the account holder; refusals are decided before anything changes.
const crypto = require('node:crypto');
const c = require('../common.cjs');
const {UNIT_NAMES} = require('../units.cjs');
const {fail, copy} = c;
const R = () => require('../recipes.cjs');

const URL_PATTERN = /^https?:\/\/\S+$/;
const OFFSET_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const IMAGE_MAX_BYTES = 512 * 1024;
const ORDERS = ['name', 'created', 'updated', 'last_made', 'rating', 'total_time', 'random'];

// ---- Content fields (revisioned) -----------------------------------------------------------------
// description, yield_text and original_url of normalizeContent: trimmed, blank reads as none.
function contentFields(input) {
  const text = v => (v === undefined || v === null ? null : String(v).trim() || null);
  const out = {description: text(input.description), yield_text: text(input.yield_text), original_url: text(input.original_url)};
  if (out.original_url !== null && !URL_PATTERN.test(out.original_url)) {
    fail('invalid_arguments', 'The original address must be a web address starting with http:// or https://, with no spaces.');
  }
  return out;
}

// ---- Views -------------------------------------------------------------------------------------------
const memberName = (data, id) => (data.members.find(m => m.person_id === id) || {display_name: null}).display_name;
function ratingOf(r) {
  const rated = (r.ratings || []).filter(x => x.rating !== null);
  return {rating: rated.length ? Math.round(rated.reduce((a, x) => a + x.rating, 0) / rated.length * 100) / 100 : null, rating_count: rated.length};
}
const mine = (data, r) => (r.ratings || []).find(x => x.person_id === data.owner_person_id) || null;
const updatedAt = r => r.history.at(-1).at;
function commentView(data, x) {
  return {id: x.id, by: x.by, author_name: memberName(data, x.by), text: x.text, created_at: x.created_at, updated_at: x.updated_at,
    edited: x.updated_at !== x.created_at, own: x.by === data.owner_person_id};
}
const byTime = key => (a, b) => Date.parse(a[key]) - Date.parse(b[key]) || a.id.localeCompare(b.id);

// "Made" entries of cooked meals are read from the plan, not stored a second time: every cooked slot
// gives one entry per recipe dish (ID = the slot ID, by = who marked it cooked). A cooked slot cannot
// change, so the entries are as stable as stored ones, and a task seed's cooked meals count without a
// timeline written next to them. Stored rows are those of recipes.made ("I made this").
const cookedCache = new WeakMap();
function cookedEntries(data) {
  if (cookedCache.has(data.plan)) return cookedCache.get(data.plan);
  const out = new Map();
  for (const s of data.plan) {
    if (s.state !== 'cooked' || !s.cooked) continue;
    const row = s.history.slice().reverse().find(h => h.action === 'cooked');
    for (const id of new Set(s.dishes.filter(d => d.leftovers_of === undefined).map(d => d.recipe_id))) {
      if (!out.has(id)) out.set(id, []);
      out.get(id).push({id: s.id, at: s.cooked.at, by: row ? row.by : null, kind: 'made', subject: `Made for ${c.slotText(s.id)}`, message: null, slot_id: s.id});
    }
  }
  cookedCache.set(data.plan, out);
  return out;
}
const timelineOf = (data, r) => [...(r.timeline || []), ...(cookedEntries(data).get(r.id) || [])].sort(byTime('at'));
function lastMade(data, r) {
  let best = r.last_made ?? null;
  for (const x of cookedEntries(data).get(r.id) || []) if (best === null || Date.parse(x.at) > Date.parse(best)) best = x.at;
  return best;
}

// Fields of a recipes.search item.
function view(data, r) {
  const own = mine(data, r);
  return {description: r.description ?? null, created_at: r.origin.at, updated_at: updatedAt(r), last_made: lastMade(data, r),
    rating: ratingOf(r).rating, my_rating: own ? own.rating : null, favourite: !!(own && own.favourite), has_image: !!r.image};
}
// Fields of recipes.get (content = the revision shown).
function detail(data, r, content) {
  const own = mine(data, r), owner = r.origin.by && data.members.some(m => m.person_id === r.origin.by)
    ? {person_id: r.origin.by, display_name: memberName(data, r.origin.by)} : null;
  return {description: content.description ?? null, yield_text: content.yield_text ?? null, original_url: content.original_url ?? null,
    owner, created_at: r.origin.at, updated_at: updatedAt(r), last_made: lastMade(data, r), ...ratingOf(r),
    my_rating: own ? own.rating : null, favourite: !!(own && own.favourite), favourite_count: (r.ratings || []).filter(x => x.favourite).length,
    comments: (r.comments || []).slice().sort(byTime('created_at')).map(x => commentView(data, x)),
    timeline: copy(timelineOf(data, r)), image: r.image ? copy(r.image) : null};
}

// ---- recipes.search: favourites filter and order ----------------------------------------------------
function checkSearch(data, args) {
  if (args.seed !== undefined && args.order_by !== 'random') fail('invalid_arguments', 'A seed only applies to the random order.');
  if (args.favourites_of !== undefined) c.member(data, args.favourites_of, 'not_found');
}
function matches(data, r, args) {
  if (args.favourites_of !== undefined && !(r.ratings || []).some(x => x.person_id === args.favourites_of && x.favourite)) return false;
  return true;
}
const randomKey = (seed, id) => crypto.createHash('sha256').update(seed + '\0' + id).digest('hex');
// The comparator of recipes.search. Without order_by: title, then ID (the order before r3). With it:
// the key in order_direction (default desc; name asc), recipes without the value (never made, not
// rated, no total time) last, ties by title then ID; random sorts by SHA-256 of seed + NUL + recipe ID
// (seed default: the App's virtual time), so the same data, clock and seed give the same order.
function order(ctx, data, args) {
  const tie = (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
  if (!args.order_by) return tie;
  if (args.order_by === 'random') {
    const seed = args.seed ?? ctx.virtual_now, keys = new Map(data.recipes.map(r => [r.id, randomKey(seed, r.id)]));
    return (a, b) => (keys.get(a.id) < keys.get(b.id) ? -1 : keys.get(a.id) > keys.get(b.id) ? 1 : tie(a, b));
  }
  const dir = (args.order_direction || (args.order_by === 'name' ? 'asc' : 'desc')) === 'asc' ? 1 : -1;
  if (args.order_by === 'name') return (a, b) => dir * a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
  const ts = v => (v === null || v === undefined ? null : Date.parse(v));
  const key = {created: r => ts(r.origin.at), updated: r => ts(updatedAt(r)), last_made: r => ts(lastMade(data, r)), rating: r => ratingOf(r).rating,
    total_time: r => r.total_minutes}[args.order_by];
  return (a, b) => {
    const x = key(a), y = key(b);
    if (x === null && y === null) return tie(a, b);
    if (x === null) return 1;
    if (y === null) return -1;
    return dir * (x - y) || tie(a, b);
  };
}

// ---- Reads -----------------------------------------------------------------------------------------
// recipes.random is recipes.search with order_by random and limit 1, so the two always agree.
function random(ctx, data, args) {
  const seed = args.seed ?? ctx.virtual_now;
  // Organizer IDs are checked as recipes.search checks them (group g2), even when nothing else matches.
  require('./g2-organizers.cjs').validateFilter(data, {...args, favourites_of: null});
  const found = R().search(ctx, data, {...args, order_by: 'random', seed, limit: 1, offset: 0});
  if (!found.total) fail('no_match', 'No recipe matches these filters, so there is nothing to pick from.');
  return {recipe: found.items[0], seed, candidates: found.total};
}

const JSON_KEYS = ['title', 'description', 'yield_text', 'original_url', 'servings', 'lines', 'method_tags', 'steps', 'tags', 'active_minutes', 'total_minutes'];
const ORGANIZER_KEYS = ['category_ids', 'tag_ids', 'tool_ids'];
function jsonGet(ctx, data, args) {
  const r = c.recipe(data, args.id), content = R().contentOf(r);
  const value = Object.fromEntries(JSON_KEYS.map(k => [k, content[k]]));
  // Organizer links (group g2): each list on its own, empty when the recipe has none of that kind.
  for (const k of ORGANIZER_KEYS) value[k] = copy(r[k] || []);
  return {id: r.id, revision: r.revision, json: JSON.stringify(value, null, 2)};
}

// ---- Writes ------------------------------------------------------------------------------------------
const who = (ctx, data, args) => ({at: ctx.virtual_now, actor: 'agent', by: data.owner_person_id, request_id: args.request_id, event_id: null});

function rate(ctx, data, args) {
  const r = c.recipe(data, args.id);
  if (args.rating === undefined && args.favourite === undefined) fail('invalid_arguments', 'Give a rating, a favourite, or both.');
  const ratings = r.ratings || [], row = ratings.find(x => x.person_id === data.owner_person_id);
  const before = {rating: row ? row.rating : null, favourite: !!(row && row.favourite)};
  const next = {rating: args.rating === undefined ? before.rating : args.rating, favourite: args.favourite === undefined ? before.favourite : args.favourite};
  if (next.rating === before.rating && next.favourite === before.favourite) {
    const said = [];
    if (args.rating !== undefined) said.push(before.rating === null ? 'has no rating from you' : `is already rated ${before.rating} star${before.rating === 1 ? '' : 's'}`);
    if (args.favourite !== undefined) said.push(before.favourite ? 'is already one of your favourites' : 'is not one of your favourites');
    fail('invalid_state', `${r.title} ${said.join(' and ')}.`);
  }
  r.ratings = ratings.filter(x => x.person_id !== data.owner_person_id);
  if (next.rating !== null || next.favourite) r.ratings.push({person_id: data.owner_person_id, rating: next.rating, favourite: next.favourite, at: ctx.virtual_now});
  const avg = ratingOf(r);
  return {id: r.id, rating: next.rating, favourite: next.favourite, average: avg.rating, rating_count: avg.rating_count};
}

const commentText = text => {
  const t = text.trim();
  if (!t) fail('invalid_arguments', 'A comment needs some text.');
  return t;
};
function findComment(data, id) {
  for (const r of data.recipes) { const x = (r.comments || []).find(y => y.id === id); if (x) return {r, x}; }
  return fail('not_found', 'That comment does not exist; it may have been removed.');
}
function ownComment(data, found) {
  if (found.x.by !== data.owner_person_id) fail('not_author', `${memberName(data, found.x.by) || 'Someone else'} wrote that comment on ${found.r.title}; only your own comments can be changed.`);
}
function commentAdd(ctx, data, args) {
  const r = c.recipe(data, args.id), text = commentText(args.text);
  const id = c.nextId('cmt-', data.recipes.flatMap(x => (x.comments || []).map(y => y.id)));
  r.comments = r.comments || [];
  r.comments.push({id, by: data.owner_person_id, text, created_at: ctx.virtual_now, updated_at: ctx.virtual_now});
  return {id, recipe_id: r.id};
}
function commentUpdate(ctx, data, args) {
  const found = findComment(data, args.id);
  ownComment(data, found);
  const text = commentText(args.text);
  if (text === found.x.text) fail('invalid_state', `Your comment on ${found.r.title} already says that.`);
  Object.assign(found.x, {text, updated_at: ctx.virtual_now});
  return {id: found.x.id, recipe_id: found.r.id};
}
function commentRemove(ctx, data, args) {
  const found = findComment(data, args.id);
  ownComment(data, found);
  found.r.comments = found.r.comments.filter(x => x.id !== found.x.id);
  return {id: found.x.id, recipe_id: found.r.id, state: 'removed'};
}

// A "made" timeline row and last_made = the later of the old value and `at`.
function addMade(data, r, row) {
  const id = c.nextId('tl-', data.recipes.flatMap(x => (x.timeline || []).map(y => y.id)));
  r.timeline = r.timeline || [];
  r.timeline.push({id, ...row});
  if (!r.last_made || Date.parse(row.at) > Date.parse(r.last_made)) r.last_made = row.at;
  return id;
}
function made(ctx, data, args) {
  const r = c.recipe(data, args.id), at = args.at ?? ctx.virtual_now;
  if (!OFFSET_TS.test(at) || !Number.isFinite(Date.parse(at))) fail('invalid_arguments', 'The time it was made must be a date and time with its UTC offset.');
  if (Date.parse(at) > Date.parse(ctx.virtual_now)) fail('invalid_arguments', `That time is still to come; ${r.title} can only be marked made once it has been made.`);
  const message = args.message === undefined || args.message === null ? null : args.message.trim() || null;
  const id = addMade(data, r, {at, by: data.owner_person_id, kind: 'made', subject: `Made on ${c.dateText(c.localDate(at, data.household.time_zone))}`, message, slot_id: null});
  return {id, recipe_id: r.id, last_made: lastMade(data, r)};
}

// recipes.json.set: the JSON of recipes.json.get, checked key by key, then exactly recipes.update.
const isId = v => typeof v === 'string' && c.ID_PATTERN.test(v);
const isText = (v, max, min = 1) => typeof v === 'string' && v.length >= min && v.length <= max;
const nullOr = test => v => v === null || test(v);
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const uniqueList = (v, test, min, max) => Array.isArray(v) && v.length >= min && v.length <= max && v.every(test) && new Set(v).size === v.length;
const LINE_KEYS = {ingredient_id: isId, quantity: v => typeof v === 'number' && Number.isFinite(v), unit: v => UNIT_NAMES.includes(v),
  optional: v => typeof v === 'boolean', note: nullOr(v => isText(v, 200))};
const CHECKS = {
  title: [v => isText(v, 200), 'text of 1 to 200 characters'],
  description: [nullOr(v => isText(v, 2000)), 'null or text of 1 to 2,000 characters'],
  yield_text: [nullOr(v => isText(v, 120)), 'null or text of 1 to 120 characters'],
  original_url: [nullOr(v => isText(v, 500)), 'null or a web address of at most 500 characters'],
  servings: [v => typeof v === 'number' && Number.isFinite(v), 'a number'],
  lines: [v => Array.isArray(v) && v.length >= 1 && v.length <= 40 && v.every(l => l && typeof l === 'object' && !Array.isArray(l) &&
    ['ingredient_id', 'quantity', 'unit'].every(k => k in l) && Object.entries(l).every(([k, x]) => LINE_KEYS[k] && LINE_KEYS[k](x))),
  '1 to 40 lines, each with ingredient_id, quantity and unit (and optionally optional and note)'],
  method_tags: [v => uniqueList(v, x => c.METHODS.includes(x), 1, c.METHODS.length), 'a list of different methods from ' + c.METHODS.join(', ')],
  steps: [v => Array.isArray(v) && v.length >= 1 && v.length <= 40 && v.every(x => isText(x, 1000)), '1 to 40 steps of 1 to 1,000 characters'],
  tags: [v => uniqueList(v, x => isText(x, 40), 0, 20), 'at most 20 different keywords of 1 to 40 characters'],
  active_minutes: [nullOr(v => isInt(v, 0, 10000)), 'null or a whole number from 0 to 10,000'],
  total_minutes: [nullOr(v => isInt(v, 0, 10000)), 'null or a whole number from 0 to 10,000']
};
function parseJson(text) {
  let value;
  try { value = JSON.parse(text); } catch (e) { fail('invalid_json', `The text is not valid JSON (${e.message.replace(/^.*?JSON[^:]*:\s*/, '').slice(0, 120)}).`); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('invalid_json', 'The JSON must be one object with the recipe\'s fields.');
  const G2 = require('./g2-organizers.cjs'), organizers = typeof G2.assignOrganizers === 'function';
  for (const [k, v] of Object.entries(value)) {
    if (organizers && ORGANIZER_KEYS.includes(k)) {
      if (!Array.isArray(v) || v.length > 20 || v.some(id => typeof id !== 'string' || !c.ID_PATTERN.test(id)) || new Set(v).size !== v.length) {
        fail('invalid_json', `"${k}" must be a list of at most 20 different IDs.`);
      }
      continue;
    }
    if (!CHECKS[k]) fail('invalid_json', `"${k}" is not a recipe field that can be edited here; the fields are ${JSON_KEYS.join(', ')}.`);
    if (!CHECKS[k][0](v)) fail('invalid_json', `"${k}" must be ${CHECKS[k][1]}.`);
  }
  return value;
}
function jsonSetOn(ctx, data, args, value) {
  const patch = Object.fromEntries(Object.entries(value).filter(([k]) => CHECKS[k]));
  const org = Object.fromEntries(Object.entries(value).filter(([k]) => ORGANIZER_KEYS.includes(k)));
  if (!Object.keys(org).length) return R().update(ctx, data, {id: args.id, request_id: args.request_id, patch});
  // With organizer ids (group g2): the content goes through recipes.update when it changes it, the ids through g2.
  const r = c.recipe(data, args.id), next = R().normalizeContent(data, {...R().contentOf(r), ...patch});
  const contentChanges = JSON.stringify(next) !== JSON.stringify(R().contentOf(r));
  const out = contentChanges ? R().update(ctx, data, {id: args.id, request_id: args.request_id, patch}) : {id: r.id, state: r.archived ? 'archived' : 'active', revision: r.revision, new_revision: false};
  const changed = require('./g2-organizers.cjs').assignOrganizers(data, r, {...org, request_id: args.request_id, at: ctx.virtual_now});
  if (!contentChanges && changed === false) fail('invalid_arguments', 'The patch does not change the recipe.');
  // Changed links leave the same history row as recipes.organize.
  if (changed && r.history.length >= 1000) fail('invalid_state', `The history for ${r.title} is full.`);
  if (changed) r.history.push({...who(ctx, data, args), action: 'organized', revision: r.revision});
  return out;
}
function jsonSet(ctx, data, args) {
  c.recipe(data, args.id);
  const value = parseJson(args.json);
  // recipes.update decides its refusals before it writes; with organizer ids the change is tried on a copy first.
  if (ORGANIZER_KEYS.some(k => k in value)) jsonSetOn(ctx, structuredClone(data), args, value);
  return jsonSetOn(ctx, data, args, value);
}

// ---- Image ---------------------------------------------------------------------------------------------
// The bytes go to Core through ctx.assets.add (stored with the App state and reset with it). The App
// records which asset is the recipe's image; reading the bytes back needs a platform registration
// (runtime/registrations/platewright.json) that this package cannot add, so no tool returns them.
function acceptsFiles(ctx) {
  return !!(ctx.assets && typeof ctx.assets.add === 'function' && require('../../app.json').capabilities.resources === true);
}
function pngSize(b) { return {width: b.readUInt32BE(16), height: b.readUInt32BE(20)}; }
function jpegSize(b) {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return {width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5)};
    i += 2 + len;
  }
  return null;
}
function decodeImage(args) {
  const bad = message => fail('invalid_image', message);
  const v = args.base64;
  if (v.length % 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(v)) bad('The picture is not canonical base64.');
  const b = Buffer.from(v, 'base64');
  if (b.toString('base64') !== v) bad('The picture is not canonical base64.');
  if (b.length > IMAGE_MAX_BYTES) bad(`The picture is ${Math.ceil(b.length / 1024)} KiB; at most 512 KiB can be uploaded.`);
  if (crypto.createHash('sha256').update(b).digest('hex') !== args.sha256) bad('The picture\'s SHA-256 does not match its bytes.');
  const png = b.length >= 33 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && b.toString('ascii', 12, 16) === 'IHDR';
  const jpeg = b.length > 4 && b[0] === 255 && b[1] === 216 && b[2] === 255 && b[b.length - 2] === 255 && b[b.length - 1] === 217;
  if (args.mime_type === 'image/png' ? !png : !jpeg) bad(`The file is not a ${args.mime_type === 'image/png' ? 'PNG' : 'JPEG'} picture.`);
  const size = png ? pngSize(b) : jpegSize(b);
  if (!size || !size.width || !size.height) bad('The picture\'s width and height cannot be read.');
  return {bytes: b.length, size};
}
function imageSet(ctx, data, args) {
  const r = c.recipe(data, args.id);
  if (/[\\/\x00-\x1f\x7f]/.test(args.filename) || ['.', '..'].includes(args.filename)) fail('invalid_image', 'A file name cannot contain slashes or control characters.');
  if (!acceptsFiles(ctx)) fail('invalid_state', 'This environment does not accept image files.');
  const {bytes, size} = decodeImage(args);
  if (r.image && r.image.sha256 === args.sha256 && r.image.filename === args.filename) fail('invalid_state', `${r.title} already has this picture.`);
  let ids;
  try {
    ids = ctx.assets.add({object_type: 'recipe', object_id: r.id, files: [{filename: args.filename, mime_type: args.mime_type, base64: args.base64, sha256: args.sha256, media: {image: size}}]});
  } catch (e) {
    if (['invalid_attachment', 'invalid_arguments'].includes(e.code)) fail('invalid_image', `The picture was not accepted: ${e.message}.`);
    throw e;
  }
  r.image = {asset_id: ids[0], filename: args.filename, mime_type: args.mime_type, sha256: args.sha256, bytes, width: size.width, height: size.height, at: ctx.virtual_now, by: data.owner_person_id};
  const w = who(ctx, data, args);
  r.history.push({at: w.at, actor: 'agent', by: w.by, action: 'image_set', revision: r.revision, request_id: w.request_id, event_id: null});
  return {id: r.id, image: copy(r.image)};
}
function imageRemove(ctx, data, args) {
  const r = c.recipe(data, args.id);
  if (!r.image) fail('invalid_state', `${r.title} has no uploaded picture to remove.`);
  r.image = null;
  const w = who(ctx, data, args);
  r.history.push({at: w.at, actor: 'agent', by: w.by, action: 'image_removed', revision: r.revision, request_id: w.request_id, event_id: null});
  return {id: r.id, state: 'removed'};
}
// Core's assetReferences hook: each recipe's current image.
const assetReferences = data => data.recipes.filter(r => r.image).map(r => ({asset_id: r.image.asset_id, object_id: r.id, object_type: 'recipe'}));

// ---- Seed validation -------------------------------------------------------------------------------
function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const members = new Set(data.members.map(m => m.person_id)), slots = new Set(data.plan.map(s => s.id));
  const late = at => Date.parse(at) > Date.parse(ctx.virtual_now);
  const comments = new Set(), timeline = new Set();
  for (const r of data.recipes) {
    const where = `Recipe ${r.id}`;
    const people = new Set();
    for (const x of r.ratings || []) {
      if (!members.has(x.person_id)) bad(`${where}: rated by ${x.person_id}, who is not a member.`);
      if (people.has(x.person_id)) bad(`${where}: ${x.person_id} rates it twice.`);
      people.add(x.person_id);
      if (x.rating === null && !x.favourite) bad(`${where}: a rating row by ${x.person_id} carries neither a rating nor a favourite.`);
      if (late(x.at)) bad(`${where}: rated after the loaded time.`);
    }
    for (const x of r.comments || []) {
      if (comments.has(x.id)) bad(`Duplicate comment ${x.id}.`);
      comments.add(x.id);
      if (!members.has(x.by)) bad(`Comment ${x.id} is by ${x.by}, who is not a member.`);
      if (!x.text.trim() || x.text !== x.text.trim()) bad(`Comment ${x.id} must have trimmed, non-blank text.`);
      if (Date.parse(x.updated_at) < Date.parse(x.created_at) || late(x.updated_at)) bad(`Comment ${x.id}: updated before it was written or after the loaded time.`);
    }
    let lastMade = null;
    for (const x of r.timeline || []) {
      if (timeline.has(x.id)) bad(`Duplicate timeline entry ${x.id}.`);
      timeline.add(x.id);
      if (x.by !== null && !members.has(x.by)) bad(`Timeline entry ${x.id} is by ${x.by}, who is not a member.`);
      if (x.slot_id !== null && !slots.has(x.slot_id)) bad(`Timeline entry ${x.id} names unknown slot ${x.slot_id}.`);
      if (late(x.at)) bad(`Timeline entry ${x.id} is dated after the loaded time.`);
      if (x.kind === 'made' && (lastMade === null || Date.parse(x.at) > lastMade)) lastMade = Date.parse(x.at);
    }
    if (r.last_made !== undefined && r.last_made !== null && late(r.last_made)) bad(`${where} was last made after the loaded time.`);
    if (lastMade !== null && (!r.last_made || Date.parse(r.last_made) < lastMade)) bad(`${where}: last_made is earlier than its latest made entry.`);
    if (r.image) {
      if (!members.has(r.image.by)) bad(`${where}: image uploaded by ${r.image.by}, who is not a member.`);
      if (late(r.image.at)) bad(`${where}: image uploaded after the loaded time.`);
    }
  }
}

module.exports = {
  READS: {'recipes.random': random, 'recipes.json.get': jsonGet},
  WRITES: {'recipes.rate': rate, 'recipes.comment.add': commentAdd, 'recipes.comment.update': commentUpdate, 'recipes.comment.remove': commentRemove,
    'recipes.made': made, 'recipes.json.set': jsonSet, 'recipes.image.set': imageSet, 'recipes.image.remove': imageRemove},
  validateSeed, records: () => [], objects: () => [], codes: ['not_author', 'invalid_json', 'invalid_image', 'no_match'],
  ORDERS, contentFields, view, detail, checkSearch, matches, order, lastMade, timelineOf, assetReferences, randomKey
};
