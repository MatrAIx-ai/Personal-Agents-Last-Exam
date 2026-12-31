'use strict';
// Manual lists store only the fields a person can set. Both kinds of line use the same history.
const COLOR = {type: 'string', pattern: '^#[0-9a-f]{6}$'};
function seed({defs, obj, arr, str, nul, en, ref, list, ID, TS, INT, POS, UNIT}) {
  defs.label = obj({id: ID, name: str(80), color: COLOR, position: INT(1),
    ingredient_ids: arr(ID, {uniqueItems: true, maxItems: 1000}), created_at: TS, updated_at: TS});
  defs.shopping_group = obj({label_id: nul(ID), name: str(80), color: COLOR, line_ids: arr(ID)});
  defs.list_line = obj({id: {type: 'string', pattern: '^li-[0-9]{4}$'}, ingredient_id: nul(ID), text: nul(str(200)),
    quantity: nul(POS), unit: nul(UNIT), state: en(['needed', 'ticked']), label_id: nul(ID),
    origin: ref('origin'), history: defs.shopping_line.properties.history}, ['label_id']);
  defs.shopping_list = obj({id: {type: 'string', pattern: '^list-[0-9]{4}$'}, name: str(80), created_at: TS, updated_at: TS,
    lines: list('list_line', 1000)});
  return {properties: {shopping_lists: list('shopping_list'), labels: list('label')}, optional: ['shopping_lists', 'labels']};
}

function tools({tool, defs, obj, str, arr, nul, en, ref, ID, TS, INT, BOOL, LINE_VIEW}) {
  const summary = {id: ID, name: str(80), main: BOOL, line_count: INT(), needed_count: INT()};
  const manual = obj({...defs.list_line.properties, kind: {const: 'manual'}, name: str(200)});
  const detail = obj({...summary, lines: arr({anyOf: [LINE_VIEW, manual]}), groups: arr(ref('shopping_group')),
    created_at: TS, updated_at: TS}, ['created_at', 'updated_at']);
  const saved = {id: ID, state: en(['created', 'updated'])}, removed = {id: ID, state: {const: 'removed'}};

  tool('shopping.lists.get', 'Without id, read all list summaries in lists, main first. With id, read one list with its lines and label groups in list. The main list starts empty until shopping.generate.',
    {id: ID}, {lists: arr(obj(summary)), list: nul(detail)}, {read: true, optional: ['id']});
  tool('labels.list', 'Read shopping labels in position order with their colors and the ingredients that default to each label on new plan lines.',
    {}, {labels: arr(ref('label'))}, {read: true});
  tool('shopping.lists.set', 'Create a manual shopping list or rename one by id. Names are unique and the main Shopping list has a fixed name.',
    {id: ID, name: str(80)}, saved, {optional: ['id']});
  tool('shopping.lists.remove', 'Remove a manual shopping list and all its lines. The main Shopping list cannot be removed.',
    {id: ID}, removed);
  tool('shopping.item.move', 'Move a needed line from list_id (default main) to to_list_id. A plan line becomes a manual copy and is excluded on the main list. Returns the destination line id.',
    {id: ID, list_id: ID, to_list_id: ID}, {id: ID, list_id: ID, kind: {const: 'manual'}, state: {const: 'needed'}}, {optional: ['list_id']});
  tool('labels.set', 'Create a shopping label (optional id, color defaults to #959595) or update one by id. Supplied ingredient_ids replace its defaults. Each ingredient can have only one default label.',
    {id: ID, name: str(80), color: COLOR, position: INT(1), ingredient_ids: defs.label.properties.ingredient_ids},
    saved, {optional: ['id', 'color', 'position', 'ingredient_ids']});
  tool('labels.remove', 'Remove a shopping label and its defaults. Every line with that label becomes unlabelled on every list.',
    {id: ID}, removed);
}

module.exports = {seed, tools, events: () => []};
