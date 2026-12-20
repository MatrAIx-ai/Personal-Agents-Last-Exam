#!/usr/bin/env node
'use strict';
// Trusted local operator CLI: import/reset are Infra operations, never rider tools.
const fs = require('node:fs'), path = require('node:path');
const {Client} = require('../../../runtime/client.cjs');
const {config} = require('../src/history.cjs');
const {importHistory} = require('../src/history-package.cjs');
async function main() {
  const command = process.argv[2], options = {city: 'chicago', run: 'uber-history-v1', 'state-dir': path.resolve(__dirname,'../../../.artifacts/uber/web'), 'as-of': undefined};
  let replace = false;
  for (let i=3; i<process.argv.length; i++) {
    if (process.argv[i] === '--replace') { replace = true; continue; }
    const name = process.argv[i].slice(2), value = process.argv[++i];
    if (!Object.hasOwn(options,name) || !value) throw new Error('Use import|reset --city CITY --run ID --state-dir PATH --as-of UTC_ISO [--replace]');
    options[name] = value;
  }
  if (!['import','reset'].includes(command) || !/^[-a-zA-Z0-9_]{1,80}$/.test(options.run)) throw new Error('Use import|reset with a valid run ID.');
  const stateDir = path.resolve(options['state-dir']);
  if (command === 'reset' && !fs.existsSync(path.join(stateDir,options.run,'uber.json'))) throw new Error('Cannot reset a run that does not exist.');
  const infra = new Client('uber','infra',options.run,stateDir,'uber-history-operator',{registry:path.resolve(__dirname,'../registry.json'),initialProfile:'sandbox'});
  try {
    await infra.initialize();
    if (command === 'import') console.log(JSON.stringify(await importHistory(infra,{asOf:options['as-of'],city:options.city,replace}),null,2));
    else {
      const snapshot = await infra.call('env.snapshot');
      const result = await infra.call('env.reset',{expected_version:snapshot.version});
      if (result.status !== 'ready') throw new Error(JSON.stringify(result));
      const reset = await infra.call('env.snapshot');
      console.log(JSON.stringify({status:result.status,run:options.run,trips:reset.snapshot.data.trips.length,receipts:reset.snapshot.data.receipts.length,virtual_now:reset.snapshot.virtual_now},null,2));
    }
  } finally { await infra.close(); }
}
main().catch(error => {console.error(error.message);process.exitCode=1;});
