'use strict';
// The small household has two hand-written lists even before it generates a list from its plan.
// The reference household exercises the older seed format without either optional collection.
function minimal(data) {
  const at = time => '2026-11-06T' + time + '-05:00';
  const label = (id, name, color, position, ingredient_ids) => ({id, name, color, position, ingredient_ids,
    created_at: at('16:05:27'), updated_at: at('16:05:27')});
  data.labels = [
    label('lbl-0001', 'Produce', '#558b2f', 1, ['ing-lime', 'ing-lemon', 'ing-onion', 'ing-cilantro', 'ing-berries']),
    label('lbl-0002', 'Dairy', '#3478b9', 2, ['ing-milk', 'ing-yogurt-lf', 'ing-butter']),
    label('lbl-0003', 'Pantry', '#b77926', 3, ['ing-lentils-red', 'ing-tomato-canned', 'ing-veg-stock']),
    label('lbl-0004', 'Meat & fish', '#b44443', 4, ['ing-chicken-thigh']),
    label('lbl-0005', 'Household', '#7a609f', 5, [])
  ];
  const by = time => ({at: at(time), actor: 'seed', by: data.owner_person_id, request_id: null, event_id: null});
  function line(id, time, text, label_id, quantity = null, ingredient_id = null, tick = null) {
    const origin = by(time), history = [{...origin, action: 'added'}];
    if (tick) history.push({...by(tick), action: 'ticked'});
    return {id, ingredient_id, text, quantity, unit: quantity === null ? null : 'each',
      state: tick ? 'ticked' : 'needed', label_id, origin, history};
  }
  data.shopping_lists = [
    {id: 'list-0001', name: 'Hardware store', created_at: at('16:16:33'), updated_at: at('16:19:21'), lines: [
      line('li-0001', '16:17:12', 'Picture hooks', 'lbl-0005', 4),
      line('li-0002', '16:19:21', 'Painter’s tape', 'lbl-0005')
    ]},
    {id: 'list-0002', name: 'Party', created_at: at('18:45:02'), updated_at: at('19:27:36'), lines: [
      line('li-0003', '18:46:34', 'Paper napkins', 'lbl-0005', null, null, '19:27:36'),
      line('li-0004', '18:47:57', 'For the punch', 'lbl-0001', 6, 'ing-lime'),
      line('li-0005', '18:49:10', 'Ice', null)
    ]}
  ];
}

module.exports = {minimal, referenceBase() {}, steps: () => []};
