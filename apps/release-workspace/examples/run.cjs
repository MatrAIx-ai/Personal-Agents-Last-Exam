'use strict';
const assert=require('node:assert/strict'),plugin=require('../plugin.cjs');
const data=structuredClone(require('../fixtures/minimal.json')),e=require('./scenario.json');
const before=plugin.records(data).length;
plugin.applyEvent({role:'infra',virtual_now:e.at},data,e);
plugin.validateSeed({},data);
assert.equal(data.records.merge.sha,e.payload.sha);assert.equal(plugin.records(data).length,before+1);assert.equal(data.records.event_log.length,1);
console.log(JSON.stringify({app:'release-workspace',before,after:plugin.records(data).length,event_id:e.event_id,hash:data.records.event_log[0].event_hash}));
