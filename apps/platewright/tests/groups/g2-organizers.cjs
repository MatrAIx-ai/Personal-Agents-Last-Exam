'use strict';
// Test registry of group g2: the number of tools it adds and one valid call of each of its reads
// (tests/package.test.cjs sends them to check that reads leave data byte-identical).
module.exports = {tools: 9, reads: {
  'organizers.list': {},
  'cookbooks.list': {},
  'cookbooks.get': {id: 'cb-0001'},
  'recipes.finder': {}
}};
