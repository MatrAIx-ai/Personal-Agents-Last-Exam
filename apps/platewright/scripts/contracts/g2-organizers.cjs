'use strict';
// Organizer links belong to the recipe, not to a content revision. The original tags field
// holds keywords, so the resolved records for tag_ids have their own name on recipe reads.
function recipeFields({arr, obj, str, ID, BOOL}) {
  const links = arr(ID, {maxItems: 20, uniqueItems: true});
  const ids = {category_ids: links, tag_ids: links, tool_ids: links};
  const names = arr(obj({id: ID, name: str(80)}), {maxItems: 20});
  return {
    ids,
    filters: {...ids, require_all_categories: BOOL, require_all_tags: BOOL, require_all_tools: BOOL},
    view: {...ids, categories: names, organizer_tags: names, tools: names}
  };
}

// Empty and partial filters are valid inputs and seed values. Reads return all eight fields.
function cookbookFilter(h) {
  const fields = {...recipeFields(h).filters, query: h.nul(h.str(200)), favourites_of: h.nul(h.ID)};
  return h.obj(fields, Object.keys(fields));
}

function seed(h) {
  const {defs, obj, ID, str, BOOL, TS, INT, nul, list, ref} = h;
  const organizer = {id: ID, name: str(80), slug: str(60), created_at: TS};
  defs.organizer = obj(organizer);
  defs.kitchen_tool = obj({...organizer, on_hand: BOOL});
  defs.cookbook_filter = cookbookFilter(h);
  defs.cookbook = obj({id: ID, name: str(80), description: nul(str(500)), position: INT(1), filter: ref('cookbook_filter'),
    created_at: TS, updated_at: TS});
  const properties = {categories: list('organizer'), tags: list('organizer'), kitchen_tools: list('kitchen_tool'), cookbooks: list('cookbook')};
  return {properties, optional: Object.keys(properties)};
}

function tools(h) {
  const {tool, obj, arr, en, str, nul, ID, BOOL, INT, defs, ref, PAGE, PAGE_OUT, RECIPE_SUMMARY} = h;
  const {ids} = recipeFields(h);
  const kind = en(['category', 'tag', 'tool']);
  const counted = shape => obj({...shape.properties, recipe_count: INT(0)});
  const organizer = counted(defs.organizer);
  const cookbook = obj({...defs.cookbook.properties, filter: obj(defs.cookbook_filter.properties)});
  const state = en(['created', 'updated']);
  const order = {order_by: en(['name', 'created', 'updated', 'last_made', 'rating', 'total_time', 'random']),
    order_direction: en(['asc', 'desc']), seed: str(100), ...PAGE};
  const finder = {ingredient_ids: arr(ID, {maxItems: 100}), tool_ids: arr(ID, {maxItems: 50}), use_pantry: BOOL, use_tools_on_hand: BOOL,
    max_missing_ingredients: INT(0, 50), max_missing_tools: INT(0, 50), include_archived: BOOL, limit: INT(1, 100)};

  tool('organizers.list', 'List categories, tags and kitchen tools by name, with linked recipe counts including archived recipes. Optionally show just one kind. Tools say whether they are on hand.',
    {kind}, {categories: arr(organizer), tags: arr(organizer), tools: arr(counted(defs.kitchen_tool))}, {read: true, optional: ['kind']});
  tool('cookbooks.list', 'List cookbooks by position then name, with each saved filter and its current count of active recipes.',
    {}, {cookbooks: arr(counted(cookbook))}, {read: true});
  tool('cookbooks.get', 'Read a cookbook and a page of recipes matching its saved search. The default order is by title. Use seed only for random order, which otherwise uses the current virtual time.',
    {id: ID, ...order}, {cookbook, items: arr(RECIPE_SUMMARY), ...PAGE_OUT}, {read: true, optional: Object.keys(order)});
  tool('recipes.finder', 'Find recipes by available ingredients and kitchen tools. In-stock pantry items within their use-by date and tools on hand count by default. Ignore quantities and optional lines. Allow up to five missing ingredients and five missing tools by default. Show the ten closest recipes unless a limit is given.',
    finder, {have: obj({ingredient_ids: arr(ID, {uniqueItems: true}), tool_ids: arr(ID, {uniqueItems: true})}),
      items: arr(obj({recipe: RECIPE_SUMMARY, missing_ingredients: arr(obj({ingredient_id: ID, name: str(120)})),
        missing_tools: arr(obj({id: ID, name: str(80)}))}), {maxItems: 100})}, {read: true, optional: Object.keys(finder)});

  tool('organizers.set', 'Create or rename a category, tag or kitchen tool. Names must be unique within a kind, ignoring case. Only kitchen tools take on_hand. Omit id to generate one.',
    {kind, id: ID, name: str(80), on_hand: BOOL}, {id: ID, kind, state}, {optional: ['id', 'on_hand']});
  tool('organizers.remove', 'Remove a category, tag or kitchen tool and unlink it from every recipe. Change any cookbook or meal plan rule that uses it first.',
    {kind, id: ID}, {id: ID, kind, state: {const: 'removed'}});
  tool('recipes.organize', 'Replace the supplied sets of categories, tags or kitchen tools on a recipe, including a variant or archived recipe. An empty set clears the links. Keywords and revisions stay unchanged.',
    {id: ID, ...ids}, {id: ID, ...ids}, {optional: Object.keys(ids)});
  tool('cookbooks.set', 'Create or update a named cookbook. Omit id to generate one. A filter replaces the saved search, with an empty filter matching every active recipe. Match any selected value in each kind unless its require_all option is set.',
    {id: ID, name: str(80), description: nul(str(500)), position: INT(1), filter: ref('cookbook_filter')},
    {id: ID, state}, {optional: ['id', 'description', 'position', 'filter']});
  tool('cookbooks.remove', 'Remove a cookbook. Its recipes and their organizer links stay in the recipe box.',
    {id: ID}, {id: ID, state: {const: 'removed'}});
}

module.exports = {recipeFields, cookbookFilter, seed, tools, events: () => []};
