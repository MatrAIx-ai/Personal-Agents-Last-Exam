'use strict';
// Categories, tags and kitchen tools are household records. Only their IDs live on a recipe,
// independently of its revisions. Cookbooks and Recipe Finder always use the current links.
const c = require('../common.cjs');
const R = require('../recipes.cjs');
const {fail} = c;

const KINDS = [
  {kind: 'category', table: 'categories', list: 'categories', field: 'category_ids', all: 'require_all_categories', prefix: 'cat-'},
  {kind: 'tag', table: 'tags', list: 'tags', field: 'tag_ids', all: 'require_all_tags', prefix: 'tag-'},
  {kind: 'tool', table: 'kitchen_tools', list: 'tools', field: 'tool_ids', all: 'require_all_tools', prefix: 'tool-'}
];
const byName = (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
const nameKey = name => name.trim().toLowerCase();
const links = recipe => Object.fromEntries(KINDS.map(({field}) => [field, [...(recipe[field] || [])]]));
const who = (ctx, data, args) => ({at: ctx.virtual_now, actor: 'agent', by: data.owner_person_id, request_id: args.request_id, event_id: null});

function organizer(data, type, id) {
  const row = (data[type.table] || []).find(x => x.id === id);
  if (!row) fail('not_found', `There is no ${type.kind} with ID ${id}.`);
  return row;
}

// JSON editing can also call this path, without the individual organizer input schemas.
function checkLinks(data, args) {
  for (const type of KINDS) {
    const ids = args[type.field];
    if (ids === undefined) continue;
    if (!Array.isArray(ids) || ids.length > 20 || ids.some(id => typeof id !== 'string' || !c.ID_PATTERN.test(id)) || new Set(ids).size !== ids.length) {
      fail('invalid_arguments', `Choose up to 20 distinct ${type.list} by ID.`);
    }
    for (const id of ids) organizer(data, type, id);
  }
}

// Validate every supplied set before assigning any of them. Reordering a set alone is a no-op.
// The caller owns history, since creation and a JSON edit have their own history rows.
function assignOrganizers(data, recipe, args) {
  checkLinks(data, args);
  let changed = false;
  for (const {field} of KINDS) {
    const ids = args[field], previous = recipe[field] || [];
    if (ids === undefined || (ids.length === previous.length && ids.every(id => previous.includes(id)))) continue;
    recipe[field] = [...ids];
    changed = true;
  }
  return changed;
}

function view(data, recipe) {
  const out = links(recipe);
  for (const type of KINDS) {
    // The original tags field holds keywords. Resolved tag records have their own field.
    out[type.kind === 'tag' ? 'organizer_tags' : type.list] = out[type.field].map(id => ({id, name: organizer(data, type, id).name}));
  }
  return out;
}

function matches(data, recipe, args) {
  for (const {field, all} of KINDS) {
    const wanted = args[field];
    if (!wanted?.length) continue;
    const has = id => (recipe[field] || []).includes(id);
    if (args[all] ? !wanted.every(has) : !wanted.some(has)) return false;
  }
  return true;
}

// Extend the two base operations at dispatch. Check IDs even when the box is empty or a
// different search filter excludes every recipe. Creation must fail before inserting a recipe.
function search(ctx, data, args) {
  checkLinks(data, args);
  return R.search(ctx, data, args);
}

function create(ctx, data, args) {
  const assignments = {};
  assignOrganizers(data, assignments, args);
  if (data.recipes.length >= 1000) fail('invalid_state', 'The recipe box is full.');
  const result = R.create(ctx, data, args);
  Object.assign(c.recipe(data, result.id), assignments);
  return result;
}

function checkHistory(recipe) {
  if (recipe.history.length >= 1000) fail('invalid_state', `The history for ${recipe.title} is full.`);
}

function organized(recipe, actor) {
  recipe.history.push({...actor, action: 'organized', revision: recipe.revision});
}

function organize(ctx, data, args) {
  const recipe = c.recipe(data, args.id);
  checkHistory(recipe);
  if (!assignOrganizers(data, recipe, args)) fail('invalid_state', `${recipe.title} already has these categories, tags and tools.`);
  organized(recipe, who(ctx, data, args));
  return {id: recipe.id, ...links(recipe)};
}

function listOrganizers(ctx, data, args) {
  const out = {categories: [], tags: [], tools: []};
  for (const {kind, table, field, list} of KINDS) {
    if (args.kind && args.kind !== kind) continue;
    const counts = new Map();
    for (const r of data.recipes) for (const id of r[field] || []) counts.set(id, (counts.get(id) || 0) + 1);
    out[list] = (data[table] || []).map(row => ({...row, recipe_count: counts.get(row.id) || 0})).sort(byName);
  }
  return out;
}

function named(rows, kind, args, prefix) {
  const name = args.name.trim();
  if (!name) fail('invalid_arguments', `A ${kind} needs a name.`);
  const existing = rows.find(x => x.id === args.id);
  const duplicate = rows.find(x => x !== existing && nameKey(x.name) === nameKey(name));
  if (duplicate) fail('conflict', `There is already a ${kind} named ${duplicate.name}.`);
  if (!existing && rows.length >= 5000) fail('invalid_state', `There is no room for another ${kind}.`);
  return {id: args.id || c.nextId(prefix, rows.map(x => x.id)), name, existing};
}

function setOrganizer(ctx, data, args) {
  const {kind} = args, {table, prefix} = KINDS.find(x => x.kind === kind);
  if (kind !== 'tool' && args.on_hand !== undefined) fail('invalid_arguments', 'Only kitchen tools can be marked as on hand.');
  const {id, name, existing} = named(data[table] || [], kind, args, prefix);
  const row = {id, name, slug: c.slug(name), created_at: existing?.created_at ?? ctx.virtual_now};
  if (kind === 'tool') row.on_hand = args.on_hand ?? existing?.on_hand ?? false;
  if (existing) Object.assign(existing, row);
  else (data[table] ??= []).push(row);
  return {id, kind, state: existing ? 'updated' : 'created'};
}

function ruleDescription(rule) {
  const day = rule.day === 'any' ? 'any day' : rule.day[0].toUpperCase() + rule.day.slice(1);
  return `the meal plan rule for ${rule.meal === 'any' ? 'any meal' : rule.meal} on ${day}`;
}

function removeOrganizer(ctx, data, args) {
  const {kind, id} = args, type = KINDS.find(x => x.kind === kind);
  const row = organizer(data, type, id);
  const uses = item => item.filter[type.field]?.includes(id);
  const book = (data.cookbooks || []).find(uses);
  if (book) fail('conflict', `${row.name} is in the filter for the cookbook “${book.name}”. Change the cookbook first.`);
  const rule = (data.plan_rules || []).find(uses);
  if (rule) fail('conflict', `${row.name} is used by ${ruleDescription(rule)}. Change the rule first.`);

  const affected = data.recipes.filter(r => r[type.field]?.includes(id));
  affected.forEach(checkHistory);
  const actor = who(ctx, data, args);
  for (const r of affected) {
    r[type.field] = r[type.field].filter(x => x !== id);
    organized(r, actor);
  }
  data[type.table] = data[type.table].filter(x => x.id !== id);
  return {id, kind, state: 'removed'};
}

// ---- Cookbooks ---------------------------------------------------------------------------------
function filterView(filter) {
  return {...links(filter), require_all_categories: filter.require_all_categories ?? false,
    require_all_tags: filter.require_all_tags ?? false, require_all_tools: filter.require_all_tools ?? false,
    query: filter.query ?? null, favourites_of: filter.favourites_of ?? null};
}

function validateFilter(data, filter) {
  checkLinks(data, filter);
  if (filter.favourites_of != null) c.member(data, filter.favourites_of);
}

function cookbook(data, id) {
  const row = (data.cookbooks || []).find(x => x.id === id);
  if (!row) fail('not_found', `There is no cookbook with ID ${id}.`);
  return row;
}

function setCookbook(ctx, data, args) {
  const books = data.cookbooks || [];
  const {id, name, existing} = named(books, 'cookbook', args, 'cb-');
  const filter = args.filter ?? existing?.filter ?? {};
  validateFilter(data, filter);
  const row = {id, name, description: args.description === undefined ? existing?.description ?? null : args.description,
    position: args.position ?? existing?.position ?? (Math.max(0, ...books.map(b => b.position)) + 1),
    filter: filterView(filter), created_at: existing?.created_at ?? ctx.virtual_now, updated_at: ctx.virtual_now};
  if (existing) Object.assign(existing, row);
  else (data.cookbooks ??= []).push(row);
  return {id, state: existing ? 'updated' : 'created'};
}

function removeCookbook(ctx, data, args) {
  const {id} = cookbook(data, args.id);
  data.cookbooks = data.cookbooks.filter(x => x.id !== id);
  return {id, state: 'removed'};
}

// Local equivalent of G1's order and favourites until recipes.search provides them. The base
// search supplies the filter, summaries and stable title/ID tie order before paging.
function cookbookSearch(ctx, data, args) {
  const {order_by: order, order_direction: direction, seed, favourites_of: person, ...filters} = args;
  if (seed !== undefined && order !== 'random') fail('invalid_arguments', 'A seed can only be used with random order.');
  if (person) data = {...data, recipes: data.recipes.filter(r => r.ratings?.some(x => x.person_id === person && x.favourite))};
  if (!order) return R.search(ctx, data, filters);
  const {items, total} = R.search(ctx, data, {...filters, offset: 0, limit: data.recipes.length});
  const records = c.byId(data.recipes);
  const value = r => {
    if (order === 'name') return r.title;
    if (order === 'created') return Date.parse(r.origin.at);
    if (order === 'updated') return Date.parse(r.history.at(-1).at);
    if (order === 'last_made') return r.last_made ? Date.parse(r.last_made) : null;
    if (order === 'total_time') return r.total_minutes;
    if (order === 'random') return require('node:crypto').createHash('sha256').update((seed ?? ctx.virtual_now) + '\0' + r.id).digest('hex');
    const rated = (r.ratings || []).filter(x => x.rating != null);
    return rated.length ? Math.round(rated.reduce((n, x) => n + x.rating, 0) / rated.length * 100) / 100 : null;
  };
  const sign = (direction ?? (order === 'name' ? 'asc' : 'desc')) === 'asc' ? 1 : -1;
  const rows = items.map(item => ({item, key: value(records.get(item.id))}));
  rows.sort(({key: a}, {key: b}) => {
    if (a === null || b === null) return Number(a === null) - Number(b === null);
    return sign * (typeof a === 'string' ? a.localeCompare(b) : a - b);
  });
  const offset = args.offset ?? 0, limit = args.limit ?? 20;
  return {items: rows.slice(offset, offset + limit).map(row => row.item), total, offset, next_offset: offset + limit < total ? offset + limit : null};
}

function bookView(book) {
  return {...book, filter: filterView(book.filter)};
}

function bookPage(ctx, data, book, options) {
  const filters = Object.fromEntries(Object.entries(book.filter).filter(([, value]) => value !== null));
  return cookbookSearch(ctx, data, {...filters, ...options});
}

function listCookbooks(ctx, data) {
  const books = [...(data.cookbooks || [])].sort((a, b) => a.position - b.position || byName(a, b));
  return {cookbooks: books.map(b => ({...bookView(b), recipe_count: bookPage(ctx, data, b, {limit: 1}).total}))};
}

function getCookbook(ctx, data, {id, ...options}) {
  const book = cookbook(data, id);
  return {cookbook: bookView(book), ...bookPage(ctx, data, book, options)};
}

// ---- Recipe Finder -----------------------------------------------------------------------------
function finder(ctx, data, args) {
  const ingredients = new Set(args.ingredient_ids), tools = new Set(args.tool_ids);
  for (const id of ingredients) c.ingredient(data, id);
  const tool = KINDS.find(x => x.kind === 'tool');
  for (const id of tools) organizer(data, tool, id);
  if (args.use_pantry !== false) {
    const today = c.today(ctx, data);
    for (const p of data.pantry) if (p.quantity > 0 && (!p.use_by || p.use_by >= today)) ingredients.add(p.ingredient_id);
  }
  if (args.use_tools_on_hand !== false) {
    for (const t of data.kitchen_tools || []) if (t.on_hand) tools.add(t.id);
  }

  // Rank the entire box, not just the first search page. Stable sorting keeps title and ID
  // order on ties. Several required lines for one ingredient count as one missing ingredient.
  const recipes = c.byId(data.recipes), names = R.ingredientsMap(data);
  const summaries = R.search(ctx, data, {include_archived: args.include_archived, limit: data.recipes.length}).items;
  const items = [];
  for (const recipe of summaries) {
    const missing = new Set();
    for (const line of recipes.get(recipe.id).lines) {
      if (!line.optional && !ingredients.has(line.ingredient_id)) missing.add(line.ingredient_id);
    }
    if (missing.size > (args.max_missing_ingredients ?? 5)) continue;
    const missing_tools = recipe.tools.filter(t => !tools.has(t.id));
    if (missing_tools.length > (args.max_missing_tools ?? 5)) continue;
    const missing_ingredients = [...missing].map(ingredient_id => ({ingredient_id, name: names.get(ingredient_id).name}));
    items.push({recipe, missing_ingredients, missing_tools});
  }
  items.sort((a, b) => a.missing_ingredients.length - b.missing_ingredients.length || a.missing_tools.length - b.missing_tools.length);
  return {have: {ingredient_ids: [...ingredients], tool_ids: [...tools]}, items: items.slice(0, args.limit ?? 10)};
}

// ---- Seed rules --------------------------------------------------------------------------------
function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const now = Date.parse(ctx.virtual_now);
  function checkRows(rows, kind) {
    const ids = new Set(), names = new Set();
    for (const row of rows) {
      const key = nameKey(row.name);
      if (!key) bad(`A ${kind} needs a name.`);
      if (ids.has(row.id)) bad(`Duplicate ${kind} ID for ${row.name}.`);
      if (names.has(key)) bad(`Duplicate ${kind} name ${row.name}.`);
      ids.add(row.id);
      names.add(key);
      if (Date.parse(row.created_at) > now) bad(`${row.name} was created after the loaded time.`);
      if (kind === 'cookbook') {
        if (Date.parse(row.updated_at) < Date.parse(row.created_at) || Date.parse(row.updated_at) > now) {
          bad(`The update time for ${row.name} must fall between its creation and the loaded time.`);
        }
      } else if (row.slug !== c.slug(row.name)) bad(`The slug for ${row.name} does not match its name.`);
    }
    return ids;
  }
  const known = new Map(KINDS.map(type => [type.field, checkRows(data[type.table] || [], type.kind)]));
  function checkReferences(record, title) {
    for (const {field, kind} of KINDS) {
      const ids = record[field] || [];
      if (new Set(ids).size !== ids.length || ids.length > 20) bad(`${title} has invalid ${kind} links.`);
      for (const id of ids) if (!known.get(field).has(id)) bad(`${title} refers to an unknown ${kind} with ID ${id}.`);
    }
  }
  checkRows(data.cookbooks || [], 'cookbook');
  function checkFilter(filter, title) {
    checkReferences(filter, title);
    if (filter.favourites_of != null) c.member(data, filter.favourites_of, 'invalid_seed');
  }
  for (const book of data.cookbooks || []) checkFilter(book.filter, book.name);
  // The planner owns rule dates and meals. Its saved filters reference these same tables.
  for (const rule of data.plan_rules || []) checkFilter(rule.filter, ruleDescription(rule));
  for (const r of data.recipes) {
    checkReferences(r, r.title);
    for (const row of r.history) if (row.action === 'organized') {
      if (Date.parse(row.at) < Date.parse(r.origin.at) || Date.parse(row.at) > now || row.revision > r.revision) {
        bad(`${r.title} has organizer history outside its lifetime or revisions.`);
      }
      if (row.actor === 'event' || row.event_id !== null || (row.actor === 'agent' && (row.by !== data.owner_person_id || !row.request_id))) {
        bad(`${r.title} has an invalid organizer history author.`);
      }
    }
  }
}

// operations.cjs appends the same mandatory activity row for every write. Make sure it
// will fit before changing any household record.
function write(handler) {
  return (ctx, data, args) => {
    if (data.activity.length >= 20000) fail('invalid_state', 'The household activity log is full.');
    return handler(ctx, data, args);
  };
}

const READS = {'recipes.search': search, 'organizers.list': listOrganizers, 'cookbooks.list': listCookbooks,
  'cookbooks.get': getCookbook, 'recipes.finder': finder};
const WRITES = {'recipes.create': write(create), 'organizers.set': write(setOrganizer), 'organizers.remove': write(removeOrganizer),
  'recipes.organize': write(organize), 'cookbooks.set': write(setCookbook), 'cookbooks.remove': write(removeCookbook)};

// Organizer settings and saved searches stay with the household for dataset accounting.
module.exports = {READS, WRITES, validateSeed, records: () => [], objects: () => [], codes: [],
  assignOrganizers, view, matches, validateFilter};
