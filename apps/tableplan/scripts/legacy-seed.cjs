'use strict';
// Frozen input for regression and prior trial replay only.
module.exports=()=>({
 data:structuredClone(require('../fixtures/legacy/catalogue.json')),
 binding:require('../fixtures/binding.json'),policies:require('../fixtures/policies.json'),
 virtual_now:'2026-12-15T02:00:00Z'
});
