'use strict';
const app = require('../plugin.cjs');
const event = require('./scenario.json');
const ctx = { virtual_now:event.at, app_id:'monthend', binding:require('../fixtures/binding.json') };
const data = app.applyEvent(ctx, structuredClone(require('../fixtures/minimal.json')), event);
app.validateSeed(ctx, data);
console.log(app.handleTool(ctx, data, 'monthend.bills', {}).result);
