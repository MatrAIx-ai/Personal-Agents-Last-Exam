'use strict';
// Test registry of group g4: the number of tools it adds and one valid call of each of its reads
// (tests/package.test.cjs sends them to check that reads leave data byte-identical).
// For write-back on a household with no optional records, make the missing records through
// their public tools first, as the main-list rows do before the first generation.
function labels(f) {
  if (!f.call('platewright.labels.list').labels.length) f.call('platewright.labels.set', {name: 'Bakery', ingredient_ids: ['ing-flour-ap']});
  return f.call('platewright.labels.list').labels;
}
function manualLists(f) {
  const read = () => f.call('platewright.shopping.lists.get').lists.filter(l => !l.main);
  if (!read().length) {
    const {id} = f.call('platewright.shopping.lists.set', {name: 'Picnic'});
    f.call('platewright.shopping.item.set', {list_id: id, text: 'Baguette', label_id: labels(f)[0].id});
  }
  return read();
}
function manualLines(f) {
  return manualLists(f).flatMap(({id}) => f.call('platewright.shopping.lists.get', {id}).list.lines.map(l => ({...l, list_id: id})));
}

module.exports = {tools: 7, reads: {'shopping.lists.get': {}, 'labels.list': {}}, labels, manualLists, manualLines};
