#!/usr/bin/env node
'use strict';
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {startDriver} = require('./demo-driver.cjs');
const {importHistory} = require('../src/history-package.cjs');
const {getCity, citySeed} = require('../src/cities.cjs');
const scenarios = ['completed', 'free-cancellation', 'paid-cancellation', 'unavailable-retry', 'driver-cancellation', 'manual'];
async function main() {
  const options = {city: 'chicago', run: '', locations: 'pilot', history: 'none', 'as-of': undefined, scenario: 'completed', port: 0, 'step-ms': 3000, 'state-dir': path.join(root, '.artifacts/uber/web')};
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i].slice(2), value = process.argv[i + 1];
    if (!Object.hasOwn(options, key) || !value) throw new Error('Use --city CITY --run ID --locations pilot|smoke --scenario ' + scenarios.join('|') + ' --port PORT --step-ms N --state-dir PATH --history none|builtin --as-of UTC_ISO');
    options[key] = ['port', 'step-ms'].includes(key) ? Number(value) : value;
  }
  const city = getCity(options.city);
  options.run ||= 'uber-' + city.id + '-v8';
  if (city.status !== 'ready' || city.id !== 'chicago' && options.locations === 'smoke') throw Error('City dataset is not available for this location mode.');
  if (!['none','builtin'].includes(options.history) || options.history === 'builtin' && options.locations !== 'pilot' || !/^[-a-zA-Z0-9_]{1,80}$/.test(options.run) || !scenarios.includes(options.scenario) || !['pilot', 'smoke'].includes(options.locations) || !Number.isInteger(options.port) || options.port < 0 || options.port > 65535 || !Number.isInteger(options['step-ms']) || options['step-ms'] < 250) throw new Error('Invalid launcher options.');
  const registry = path.resolve(__dirname, '../registry.json'), stateDir = path.resolve(options['state-dir']);
  const existing = fs.existsSync(path.join(stateDir, options.run, 'uber.json'));
  const infra = new Client('uber', 'infra', options.run, stateDir, 'uber-demo-driver', {registry, initialProfile: 'sandbox'});
  let host, stopDriver = async () => {};
  try {
    await infra.initialize();
    if (!existing && options.history === 'builtin') {
      await importHistory(infra, {asOf: options['as-of'], city: city.id});
    } else if (!existing && options.locations === 'pilot') {
      const data = citySeed(city.id);
      const snapshot = await infra.call('env.snapshot');
      const r = await infra.call('env.load_seed', {expected_version: snapshot.version, request_id: 'initialize-pilot', data, virtual_now: require('../fixtures/clock.json').initial_time});
      if (r.status !== 'ready') throw new Error(JSON.stringify(r));
    }
    const loaded = (await infra.call('env.snapshot')).snapshot;
    if ((loaded.data.city_id || 'chicago') !== city.id) throw Error('Existing run belongs to another city. Use a different --run.');
    host = await start({app: 'uber', registry, stateDir, run: options.run, port: options.port});
    if (options.scenario !== 'manual') stopDriver = startDriver(infra, options.scenario, options['step-ms']);
    const actual = (await infra.call('env.snapshot')).snapshot;
    console.log('Open ' + host.accessUrl);
    console.log('City: ' + city.name + '; locations: ' + actual.data.locations.length + '; scenario: ' + options.scenario + '; run: ' + options.run + '.');
    console.log('Trips: ' + actual.data.trips.length + '; virtual time: ' + actual.virtual_now + '. Historical records are synthetic.');
    console.log('Synthetic dispatch and payments. Existing runs retain their data. Use a new --run for a fresh scenario.');
    let closing = false;
    async function close() { if (closing) return; closing = true; await stopDriver(); await host.close(); await infra.close(); process.exit(0); }
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, close);
  } catch (error) { await stopDriver(); await host?.close(); await infra.close(); throw error; }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
