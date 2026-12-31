'use strict';
const assert = require('node:assert/strict');
const app = require('../plugin.cjs'),
  event = require('./scenario.json'),
  ctx = { virtual_now: event.at };
const d = app.applyEvent(ctx, structuredClone(require('../fixtures/minimal.json')), event);
const station = app.handleTool(ctx, d, 'datumline.station.get', { station_id: event.payload.station_id })
  .result.station;
assert.equal(station.sensor_status, 'degraded');
console.log(station.station_id, station.name, station.sensor_status);
