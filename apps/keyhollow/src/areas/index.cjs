'use strict';
// Every area of the App. Each module may export READS and WRITES (tool handlers),
// EVENTS (Infra event handlers) and validate (record checks for its part of the
// state). A later stage adds an area by adding its module here.
module.exports = ['session', 'account', 'settings', 'billing', 'folders', 'items', 'generator', 'transfer', 'sends', 'emergency',
  'organizations', 'signup', 'reference', 'reports', 'notices'].map(name => ({name, ...require('./' + name + '.cjs')}));
