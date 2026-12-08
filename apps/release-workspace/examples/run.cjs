'use strict';
const assert=require('node:assert/strict'),plugin=require('../plugin.cjs');
const seed=structuredClone(require('../fixtures/minimal.json')),event=require('./scenario.json');
const ctx={role:'infra',virtual_now:event.at,binding:require('../fixtures/binding.json')};
plugin.validateSeed(ctx,seed);const before=structuredClone(seed);const after=plugin.applyEvent(ctx,seed,event);plugin.validateSeed(ctx,after);assert.notDeepEqual(after,before);assert.equal(after.records.merge.status,'merged');assert.equal(after.records.event_log.length,1);console.log(JSON.stringify({app:'release-workspace',event:event.event_id,status:'passed'}));
