'use strict';

// Launch the Trailhead Parks & Rec 4-view Web GUI through PALE's shared Web Host.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appRoot, '../..');
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));
const webHost = require(path.join(repoRoot, 'runtime/web/server.cjs'));

async function main() {
  const prepared = prepare(appRoot, []);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-trailhead-web-'));
  const port = Number(process.env.PORT || 0);
  const host = await webHost.start({
    app: 'trailhead-rec',
    registry: prepared.registry,
    run: 'trailhead-web',
    stateDir,
    profile: 'sandbox',
    port,
  });
  console.log(`Trailhead Parks & Rec Web Host listening at ${host.url}`);
  console.log(`Access URL: ${host.accessUrl}`);
  const shutdown = async () => {
    await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
