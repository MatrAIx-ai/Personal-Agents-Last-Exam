#!/usr/bin/env node
'use strict';
// Runs the one task-selected business Web App on loopback as the pale service account.
// The access URL is written to a pale-owned file; `door web` is the only operation that reveals it.
const fs = require('node:fs');
const path = require('node:path');

const [app, urlFile] = process.argv.slice(2);
if (!app || !urlFile) {
  console.error('Usage: web-launcher.cjs APP URL_FILE');
  process.exit(2);
}
const root = process.env.PALE_ROOT || '/opt/pale';
const stateDir = process.env.PALE_STATE_DIR || '/var/pale/state';
const { start } = require(path.join(root, 'runtime/web/server.cjs'));

let host;
async function close(code) {
  if (host) await host.close();
  process.exit(code);
}

start({
  app,
  registry: path.join(root, 'apps.registry.json'),
  run: 'task',
  stateDir,
  profile: 'scenario',
  port: 0,
  accessSource: 'web',
}).then((started) => {
  host = started;
  fs.mkdirSync(path.dirname(urlFile), { recursive: true });
  const temporary = `${urlFile}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${host.accessUrl}\n`, { mode: 0o600 });
  fs.renameSync(temporary, urlFile);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => close(0));
}).catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
