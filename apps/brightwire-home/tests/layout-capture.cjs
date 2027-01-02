'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {start} = require('../../../runtime/web/server.cjs');
const {Client} = require('../../../runtime/client.cjs');
const {credentials} = require('../scripts/accounts.cjs');

async function main() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brightwire-layout-'));
  let host;
  let stop;
  const stopped = new Promise(resolve => { stop = resolve; });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    host = await start({
      app: 'brightwire-home',
      registry: path.resolve(__dirname, '../../../apps.registry.json'),
      run: 'bw-layout',
      profile: 'sandbox',
      stateDir
    });
    // The reference capture shows the front door sensor open.
    const infra = new Client('brightwire-home', 'infra', 'bw-layout', stateDir, 'bw-layout-setup', {registry: host.registry});
    await infra.initialize();
    const opened = await infra.call('env.snapshot');
    const door = await infra.call('env.apply_event', {expected_version: opened.version, event: {event_id: 'layout-door', at: opened.snapshot.virtual_now, operation: 'sensor.change', payload: {device_id: 'contact-front', state: 'open'}}});
    await infra.close();
    if (door.status !== 'committed') throw new Error('Could not open the front door: ' + JSON.stringify(door));
    const session = await host.client.call('brightwire-home.account.sign_in', {...credentials('morales', 'Hana Morales'), expected_version: door.version, request_id: 'layout-sign-in'});
    if (!session.signed_in) throw new Error('Could not sign in: ' + JSON.stringify(session));
    const {devices} = await host.client.call('brightwire-home.devices.list', {});
    const lamp = devices.find(device => device.type === 'light' && device.room_id === 'living');
    if (!lamp) throw new Error('The default household has no living room lamp.');
    console.log('access=' + host.accessUrl);
    for (const name of ['home', 'rooms', 'devices', 'device', 'scenes', 'activity']) {
      const route = name === 'device' ? 'devices/' + encodeURIComponent(lamp.device_id) : name;
      console.log(name + '=' + host.url + '/' + route);
    }
    await stopped;
  } finally {
    try {
      await host?.close();
    } finally {
      fs.rmSync(stateDir, {recursive: true, force: true});
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
