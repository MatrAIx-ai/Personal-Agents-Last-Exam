'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {start} = require('../../../runtime/web/server.cjs');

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
    const {devices} = await host.client.call('brightwire-home.devices.list', {});
    const lamp = devices.find(device => device.type === 'light' && device.room_id === 'living');
    if (!lamp) throw new Error('The default household has no living room lamp.');
    console.log('access=' + host.accessUrl);
    for (const name of ['home', 'rooms', 'devices', 'device', 'scenes', 'activity', 'confirmations']) {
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
