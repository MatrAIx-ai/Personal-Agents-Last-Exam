'use strict';
const instance = require('./host.cjs').launch();
instance
  .web(process.argv[2] || 'sandbox')
  .then((host) => {
    console.log('Open ' + host.accessUrl);
    console.log('Temporary buyer instance. Press Ctrl+C to discard this run.');
    for (const signal of ['SIGINT', 'SIGTERM'])
      process.once(signal, async () => {
        await instance.close();
        process.exit(0);
      });
  })
  .catch(async (error) => {
    await instance.close();
    console.error(error);
    process.exitCode = 1;
  });
