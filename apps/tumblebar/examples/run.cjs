'use strict';
const game = require('../plugin.cjs');
const data = structuredClone(require('../fixtures/minimal.json'));
const event = require('./scenario.json');
const ctx = {binding:require('../fixtures/binding.json'),virtual_now:event.at,role:'infra'};
game.validateSeed(ctx,data);
game.applyEvent(ctx,data,event);
game.validateSeed(ctx,data);
console.log(JSON.stringify(data.accounts[0].event_log.at(-1),null,2));
