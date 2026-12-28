'use strict';
// Standalone domain example. Run the MCP and browser suites for persistence evidence.
const assert = require('node:assert/strict');
const app = require('../plugin.cjs');
const data = structuredClone(require('../fixtures/minimal.json'));
const ctx = {
  binding:require('../fixtures/binding.json'), policy:require('../fixtures/policies.json').sandbox,
  role:'agent', virtual_now:require('../fixtures/clock.json').initial_time
};
const term = id => app.handleTool(ctx,data,'termwatch.history',{id}).result.terms;
app.validateSeed(ctx,data);
console.log('Original terms',term('Q90'));
for (const event of [require('./scenario.json'),require('./patrol.json')]) {
  ctx.virtual_now=event.at;
  app.applyEvent({...ctx,role:'infra'},data,event);
}
const {inverse} = app.handleTool(ctx,data,'termwatch.preview_undo',{id:'demo1'}).result;
const {change} = app.handleTool(ctx,data,'termwatch.undo',{
  id:'demo1',inverse,reason:'Correct the extra s in the French label',confirm:true,
  request_id:'example',expected_version:{epoch:1,revision:2}
}).result;
app.validateSeed(ctx,data);
const fr = term('Q90').filter(t=>t.language==='fr');
assert.equal(fr.find(t=>t.field==='description').value,'capitale');
assert.equal(fr.find(t=>t.field==='label').value,'Paris');
assert.equal(data.patrols.at(-1).actor,'peer1');
assert.equal(change.target,'demo1');
assert.equal(change.patrol,null);
console.log('After correcting the label',fr);
