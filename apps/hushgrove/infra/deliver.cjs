'use strict';
// The notice delivery workflow, in the style of examples/workflows/. Core has no
// runner that polls an outbound tool, so this script is the host step: it starts
// Hushgrove and Mail in one run, reads Hushgrove's notices on an Agent
// connection and publishes each one through Infra's router.
//   node apps/hushgrove/infra/deliver.cjs                 the smoke fixture into mail-ada
//   node apps/hushgrove/infra/deliver.cjs --dataset nell  the nell account into mail-nell
// Run it from the public checkout. State is temporary and removed at the end.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {deliver} = require('./sender.cjs');

const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const SETUPS = {
  fixture:{seed:'fixtures/minimal.json', binding:'fixtures/binding.json', clock:'fixtures/minimal.clock.json', config:'router.config.json',
    mail:{account_id:'mail-ada', owner_person_id:'person-ada', address:'ada.quenby@mail.example', name:'Ada Quenby'}},
  nell:{seed:'data/evaluation/nell/seed.json', binding:'data/evaluation/nell/binding.json', clock:'data/evaluation/nell/clock.json', config:'router.nell.config.json',
    mail:{account_id:'mail-nell', owner_person_id:'person-nell', address:'eleanor.garrity@lanternpost.example', name:'Nell Garrity'}}
};
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));

// Opens Hushgrove, Mail and the router in one run, with the setup's seeds loaded.
async function open(dir, run, setup, {config = setup.config, mailAccount = true} = {}) {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const clients = [], connect = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  try {
  const mailRegistry = path.join(root, 'examples/registry.mail.json');
  const mailInfra = await connect('mail', 'infra', run, dir, 'hushgrove-mail-infra', {registry:mailRegistry});
  if (mailAccount) {
    const m = setup.mail, loaded = await mailInfra.call('env.load_seed', {expected_version:(await mailInfra.call('env.snapshot')).version,
      data:{account_id:m.account_id, owner_person_id:m.owner_person_id, address:m.address, messages:[]},
      binding:{people:[{person_id:m.owner_person_id, name:m.name}], accounts:[{app_id:'mail', account_id:m.account_id, owner_person_id:m.owner_person_id}], objects:{}}});
    if (loaded.status !== 'ready') throw Error('Mail was not loaded: ' + loaded.status);
  }
  const mail = await connect('mail', 'agent', run, dir, 'hushgrove-mail-reader', {registry:mailRegistry});
  const registry = path.join(app, 'registry.local.json');
  const infra = await connect('hushgrove', 'infra', run, dir, 'hushgrove-infra', {registry});
  const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, data:read(setup.seed),
    binding:read(setup.binding), virtual_now:read(setup.clock).initial_time});
  if (loaded.status !== 'ready') throw Error('Hushgrove was not loaded: ' + loaded.status + ' ' + (loaded.message || ''));
  const agent = await connect('hushgrove', 'agent', run, dir, 'hushgrove-host-reader', {registry});
  const router = await connect(null, null, null, null, 'hushgrove-router', {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'),
    '--config', path.join(app, 'infra', config), '--publisher', 'hushgrove', '--run', run, '--state-dir', dir]});
  return {mail, mailInfra, infra, agent, router, inbox:async () => (await mail.call('mail.search', {folder:'inbox'})).messages,
    state:async () => (await infra.call('env.snapshot')).snapshot, close:() => Promise.allSettled(clients.map(c => c.close()))};
  } catch (error) {
    // A failed setup closes what it opened, so the process can exit.
    await Promise.allSettled(clients.map(c => c.close()));
    throw error;
  }
}
module.exports = {open, SETUPS, deliver};

if (require.main === module) {
  const name = process.argv[process.argv.indexOf('--dataset') + 1] || 'fixture', setup = SETUPS[process.argv.includes('--dataset') ? name : 'fixture'];
  if (!setup) { console.error('Choose --dataset fixture or nell.'); process.exit(2); }
  (async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-deliver-')), run = await open(dir, 'hushgrove-deliver', setup);
    try {
      const sent = await deliver({agent:run.agent, router:run.router});
      const inbox = await run.inbox();
      console.log(JSON.stringify({notices:sent.rows.length, committed:sent.rows.filter(r => r.status === 'committed').length, inbox:inbox.length,
        first:sent.rows[0], cursor:sent.cursor}, null, 2));
      if (sent.rows.some(r => r.status !== 'committed') || inbox.length !== sent.rows.length) process.exitCode = 1;
    } finally { await run.close(); fs.rmSync(dir, {recursive:true, force:true}); }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
