'use strict';
// How much the tests go over. The business tests look at a few people, words and foods, because the verifier stops them after a
// minute, and a slow machine needs several times as long as ours; tests/long.test.cjs (npm run test:long) sets `all` and runs
// the same tests over all of them.
module.exports = {all: false, few(list, pick) { return module.exports.all ? list : typeof pick === 'number' ? list.filter((_, i) => i % pick === 0) : list.filter(pick); }};
