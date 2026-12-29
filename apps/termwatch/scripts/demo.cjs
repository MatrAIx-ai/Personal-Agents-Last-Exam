'use strict';
// A fresh temporary run. The access URL goes only to the local terminal.
const {launch,seed} = require('./host.cjs');
(async()=>{
  const host = await launch('termwatch-demo',{profile:process.argv.includes('--restricted')?'scenario':'sandbox'});
  let stop;
  const done = new Promise(resolve=>{stop=resolve;});
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
  try {
    const result = await host.load(seed({full:!process.argv.includes('--smoke')}));
    if (result.status !== 'ready') throw Error(JSON.stringify(result));
    const web = await host.web();
    console.log('Open '+web.accessUrl);
    console.log('Temporary local simulation. Ctrl+C ends this run.');
    await done;
  } finally { await host.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
