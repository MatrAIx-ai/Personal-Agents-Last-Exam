'use strict';
// Trusted test companion for Playwright workflow & layout capture scripts.
// Launches the public PALE Web Host and executes independent Agent/Infra MCP calls over fresh stdio connections.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const assert = require('node:assert/strict');
const { Client } = require('../../../runtime/client.cjs');
const { start } = require('../../../runtime/web/server.cjs');

const repoRoot = path.resolve(__dirname, '../../..');
const appDir = path.resolve(__dirname, '..');

async function main() {
  const initialClock = process.argv[2] || '2026-11-18T10:00:00-05:00';
  fs.mkdirSync(path.join(repoRoot, '.artifacts'), { recursive: true });
  const tempRoot = fs.mkdtempSync(path.join(repoRoot, '.artifacts/foildesk-web-'));
  const stateDir = path.join(tempRoot, 'state');
  const run = 'foia-browser';

  // Stage isolated copies of foildesk + mail so optional Mail GUI verification works in the same disposable run.
  fs.cpSync(appDir, path.join(tempRoot, 'foildesk'), { recursive: true });
  fs.cpSync(path.join(repoRoot, 'examples/apps/mail'), path.join(tempRoot, 'mail'), { recursive: true });
  const registry = path.join(tempRoot, 'registry.json');
  fs.writeFileSync(
    registry,
    JSON.stringify(
      {
        schema_version: 1,
        initial_time: initialClock,
        apps: [
          { app_id: 'foildesk', version: '1.0.0', path: 'foildesk' },
          { app_id: 'mail', version: '1.3.0', path: 'mail' },
        ],
      },
      null,
      2,
    ),
  );

  async function withClient(appId, role, fn) {
    const c = new Client(appId, role, run, stateDir, 'foildesk-browser-companion', {
      registry,
      initialProfile: role === 'infra' ? 'sandbox' : undefined,
    });
    try {
      await c.initialize();
      return await fn(c);
    } finally {
      await c.close();
    }
  }

  const host = await start({
    app: 'foildesk',
    registry,
    run,
    stateDir,
    profile: 'sandbox',
  });
  let mailHost = null;

  const emit = (obj) => console.log(JSON.stringify(obj));

  try {
    // Load full 24-month evaluation dataset into the browser run.
    const evalSeed = JSON.parse(
      fs.readFileSync(path.join(appDir, 'fixtures/evaluation.json'), 'utf8'),
    );
    const catalog = JSON.parse(
      fs.readFileSync(path.join(appDir, 'contribution/assets.catalog.json'), 'utf8'),
    );
    const baseDataset = JSON.parse(
      fs.readFileSync(path.join(appDir, 'contribution/dataset.json'), 'utf8'),
    );
    const plugin = require('../plugin.cjs');
    const blobs = {};
    for (const a of catalog.assets) {
      blobs[a.asset_id] = fs.readFileSync(path.join(appDir, a.storage.path)).toString('base64');
    }
    const evalDataset = {
      ...structuredClone(baseDataset),
      dataset_id: 'foildesk-evaluation-v1',
      expected_counts: {
        records: plugin.records(evalSeed).length,
        assets: catalog.assets.length,
      },
    };
    const evalCatalog = structuredClone(catalog);
    for (const a of evalCatalog.assets) a.provenance.dataset_id = 'foildesk-evaluation-v1';

    const loaded = await withClient('foildesk', 'infra', async (c) => {
      const snap0 = await c.call('env.snapshot');
      return c.call('env.load_seed', {
        expected_version: snap0.version,
        request_id: 'browser-eval-seed',
        data: evalSeed,
        bundle: { dataset: evalDataset, catalog: evalCatalog, blobs },
        virtual_now: initialClock,
      });
    });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    emit({ access: host.accessUrl, url: host.url, version: loaded.version, run });

    const rl = readline.createInterface({ input: process.stdin });
    for await (const line of rl) {
      if (!line.trim()) continue;
      const cmd = JSON.parse(line);
      if (cmd.name === 'close') break;

      if (cmd.name === 'deliver_latest_to_mail') {
        const out = await withClient('foildesk', 'agent', (c) =>
          c.call('foildesk.outbound', cmd.args || {}),
        );
        const message = out.notices.at(-1);
        assert.ok(message, 'Expected at least one outbound notice');

        await withClient('mail', 'infra', async (c) => {
          const s0 = await c.call('env.snapshot');
          const res = await c.call('env.load_seed', {
            expected_version: s0.version,
            request_id: 'browser-mail-seed',
            data: {
              account_id: 'mail-elena',
              owner_person_id: 'person-elena',
              address: 'elena@example.test',
              messages: [],
            },
            binding: require('../fixtures/binding.json'),
            virtual_now: message.time,
          });
          assert.equal(res.status, 'ready');
        });

        const routerCfg = path.join(tempRoot, 'router.json');
        fs.writeFileSync(
          routerCfg,
          JSON.stringify(
            {
              schema_version: 2,
              registry: 'examples/registry.mail.json',
              publishers: [
                {
                  app_id: 'foildesk',
                  account_id: 'foildesk-elena',
                  owner_person_id: 'person-elena',
                  package_root: 'apps/foildesk',
                  contribution_ref: 'contribution/contribution.json',
                  allowed_recipients: [
                    { app_id: 'mail', account_id: 'mail-elena', channel: 'channel.email' },
                  ],
                },
              ],
              authentication: { mode: 'trusted-stdio' },
            },
            null,
            2,
          ),
        );
        const rc = new Client(null, null, null, null, 'browser-router', {
          commandArgs: [
            path.join(repoRoot, 'runtime/messaging/service.cjs'),
            '--publisher',
            'foildesk',
            '--config',
            routerCfg,
            '--state-dir',
            stateDir,
            '--run',
            run,
          ],
        });
        let receipt;
        try {
          await rc.initialize();
          receipt = await rc.call('router.publish', { request_id: 'browser-mail-1', message });
          assert.equal(receipt.status, 'committed', JSON.stringify(receipt));
        } finally {
          await rc.close();
        }
        if (!mailHost) {
          mailHost = await start({ app: 'mail', registry, run, stateDir, profile: 'sandbox' });
        }
        emit({ status: 'committed', message, receipt, mail_access: mailHost.accessUrl });
        continue;
      }

      const role = cmd.name.startsWith('env.') ? 'infra' : 'agent';
      const res = await withClient('foildesk', role, async (c) => {
        if (cmd.name === 'env.apply_event' || cmd.name === 'env.advance_time' || cmd.name === 'env.reset') {
          const s = await c.call('env.snapshot');
          return c.call(cmd.name, { expected_version: s.version, ...cmd.args });
        }
        return c.call(cmd.name, cmd.args || {});
      });
      if (cmd.name === 'env.snapshot') {
        emit({
          status: 'ok',
          version: res.version,
          virtual_now: res.snapshot.virtual_now,
          audit_tail: res.snapshot.audit.slice(-5),
          audit_count: res.snapshot.audit.length,
        });
      } else {
        emit(res);
      }
    }
  } finally {
    await mailHost?.close();
    await host.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
