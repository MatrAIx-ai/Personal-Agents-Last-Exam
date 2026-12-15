'use strict';
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const { Client } = require('../../../runtime/client.cjs'),
  { start } = require('../../../runtime/web/server.cjs');
const { load } = require('./seed.cjs');
const registry = path.resolve(__dirname, '../registry.json'),
  app = 'edgardesk',
  run = 'research';
async function main() {
  const stateDir = fs.mkdtempSync(path.resolve('.artifacts/desk-'));
  const host = await start({ app, registry, run, stateDir });
  async function session(role, fn) {
    const c = new Client(app, role, run, stateDir, 'desk-demo', { registry });
    try {
      await c.initialize();
      return await fn(c);
    } finally {
      await c.close();
    }
  }
  let mailbox;
  const report = (x) => console.log(JSON.stringify(x));
  try {
    const loaded = await session('infra', (c) =>
      c.call('env.load_seed', {
        ...load('analyst', process.argv[2] || undefined),
        expected_version: { epoch: 1, revision: 0 },
      }),
    );
    assert.equal(loaded.status, 'ready');
    report({ access: host.accessUrl, version: loaded.version });
    for await (const line of require('node:readline').createInterface({ input: process.stdin })) {
      const { name, args } = JSON.parse(line);
      if (name === 'close') break;
      if (name === 'deliver') {
        const registry = path.resolve('examples/registry.mail.json');
        const mail = new Client('mail', 'infra', run, stateDir, 'mail-loader', {
          registry,
          initialProfile: 'sandbox',
        });
        const config = path.join(stateDir, 'route.json');
        let router;
        const launch = () =>
          new Client(null, null, null, null, 'desk-router', {
            commandArgs: [
              path.resolve('runtime/messaging/service.cjs'),
              '--publisher',
              app,
              '--config',
              config,
              '--state-dir',
              stateDir,
              '--run',
              run,
            ],
          });
        try {
          await mail.initialize();
          const data = {
            owner_person_id: 'person-priya',
            account_id: 'mail-priya',
            address: 'priya@example.test',
            messages: [],
          };
          const binding = {
            people: [{ person_id: 'person-priya', name: 'Priya Sen' }],
            accounts: [
              { app_id: 'mail', account_id: data.account_id, owner_person_id: data.owner_person_id },
            ],
            objects: {},
          };
          const loaded = await mail.call('env.load_seed', {
            data,
            binding,
            virtual_now: '2026-12-03T17:06:00-05:00',
            expected_version: { epoch: 1, revision: 0 },
          });
          assert.equal(loaded.status, 'ready');
          fs.writeFileSync(
            config,
            JSON.stringify({
              schema_version: 2,
              registry: 'examples/registry.mail.json',
              publishers: [
                {
                  app_id: app,
                  account_id: 'edgardesk-priya',
                  owner_person_id: 'person-priya',
                  package_root: 'apps/edgardesk',
                  contribution_ref: 'contribution/contribution.json',
                  allowed_recipients: [
                    { app_id: 'mail', account_id: data.account_id, channel: 'channel.email' },
                  ],
                },
              ],
              authentication: { mode: 'trusted-stdio' },
            }),
          );
          router = launch();
          await router.initialize();
          const {
            notices: [message],
          } = await session('agent', (c) => c.call('edgardesk.outbound'));
          const receipt = await router.call('router.publish', { request_id: 'browser-watch', message });
          assert.equal(receipt.status, 'committed');
          mailbox = await start({ app: 'mail', registry, run, stateDir });
          report({ message, receipt, access: mailbox.accessUrl });
        } finally {
          await router?.close();
          await mail.close();
        }
        continue;
      }
      const x = await session(name.startsWith('env.') ? 'infra' : 'agent', (c) => c.call(name, args));
      if (name === 'env.snapshot') report({ audit: x.snapshot.audit, version: x.version });
      else report(x);
    }
  } finally {
    await mailbox?.close();
    await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
