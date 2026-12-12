'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const packages = require('../scripts/package-paths.cjs');
const {localRegistry} = require('../scripts/local-registry.cjs');
const {Client} = require(path.join(packages.runtime, 'client.cjs'));
const { start } = require(path.join(packages.runtime, 'web/server.cjs'));

function fixture(folder, file) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures', folder, file + '.json')));
}

async function startDemo() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinthread-web-'));
  const installation = localRegistry();
  const {registry} = installation;
  const options = { app: 'kinthread', run: 'group-demo', profile: 'sandbox', stateDir, registry };
  const infra = new Client(options.app, 'infra', options.run, stateDir, 'kinthread-demo', {
    registry,
    initialProfile: 'sandbox'
  });
  try {
    const family = 'a-family-care';
    const data = fixture(family, 'seed');
    const binding = fixture(family, 'binding');
    const owner = data.groups[0].members.find((m) => m.person_id === data.owner_person_id);
    let now = fixture(family, 'clock').initial_time;
    for (const folder of ['b-school-parents', 'c-friends']) {
      const group = fixture(folder, 'seed').groups[0];
      const clock = fixture(folder, 'clock').initial_time;
      if (Date.parse(clock) > Date.parse(now)) now = clock;
      // Give Daniel ordinary membership in the two additional groups in this demo.
      const founder = group.members.find((m) => m.role === 'owner').person_id;
      const at = group.created_at;
      group.members.push({
        ...owner,
        avatar_asset_id: null,
        role: 'member',
        joined_at: at,
        added_by: founder,
        profile_history: [{ at, display_name: owner.display_name, avatar_asset_id: null }],
        role_history: [{ at, role: 'member', changed_by: founder, acting_via: null }]
      });
      data.groups.push(group);
      binding.objects.kinthread.push(group.group_id);
      for (const person of fixture(folder, 'binding').people) {
        if (!binding.people.some((p) => p.person_id === person.person_id)) binding.people.push(person);
      }
    }
    await infra.initialize();
    const { version } = await infra.call('env.snapshot');
    const bundle = fixture(family, 'bundle');
    bundle.dataset.expected_counts.records = require('../plugin.cjs').records(data).length;
    const loaded = await infra.call('env.load_seed', {
      expected_version: version,
      request_id: randomUUID(),
      data,
      binding,
      policies: fixture(family, 'policies'),
      bundle,
      virtual_now: now
    });
    if (loaded.status !== 'ready') throw Error(loaded.message || loaded.status);
    await infra.close();
    const host = await start(options);
    return {
      ...host,
      async close() {
        await host.close();
        installation.cleanup();
        fs.rmSync(stateDir, { recursive: true, force: true });
      }
    };
  } catch (error) {
    await infra.close();
    installation.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
    throw error;
  }
}

module.exports = { startDemo };
if (require.main === module)
  startDemo()
    .then((host) => {
      console.log('Open ' + host.accessUrl);
      for (const signal of ['SIGINT', 'SIGTERM'])
        process.once(signal, () => host.close().then(() => process.exit()));
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
