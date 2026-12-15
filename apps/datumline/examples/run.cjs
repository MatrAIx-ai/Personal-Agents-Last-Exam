const app = require('../plugin.cjs'),
  event = require('./scenario.json'),
  ctx = { virtual_now: event.at };
const d = app.applyEvent(ctx, structuredClone(require('../fixtures/minimal.json')), event);
const station = app.handleTool(ctx, d, 'datumline.station.get', { station_id: event.payload.station_id })
  .result.station;
require('assert/strict').equal(station.sensor_status, 'degraded_harmonic_only');
console.log(station.name, station.sensor_status);
