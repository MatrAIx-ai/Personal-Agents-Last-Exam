'use strict';
// Test registry of group g1: the number of tools it adds and one valid call of each of its reads
// (tests/package.test.cjs sends them to check that reads leave data byte-identical).
module.exports = {tools: 10, reads: {'recipes.random': {seed: 'test'}, 'recipes.json.get': {id: 'rec-green-curry'}}};
