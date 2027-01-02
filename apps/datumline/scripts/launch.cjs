// Example disposable registry entry, so the root registry stays unchanged.
const path = require('node:path'),
  fs = require('node:fs');
const repo = path.resolve(__dirname, '../../..');
const run = process.argv[2] || 'datumline-demo';
const stateDir = path.join(repo, '.artifacts/datumline-web');
fs.mkdirSync(stateDir, { recursive: true });
process.env.TMPDIR = stateDir;
const pkg = require('../../../runtime/prepare.cjs').prepare(path.resolve(__dirname, '..'));
require('../../../runtime/web/server.cjs')
  .start({ app: 'datumline', registry: pkg.registry, stateDir, run, profile: 'sandbox' })
  .then(
    (host) => {
      console.log('Open ' + host.accessUrl);
      async function close() {
        await host.close();
        pkg.cleanup();
      }
      process.once('SIGINT', close);
      process.once('SIGTERM', close);
    },
    (err) => {
      pkg.cleanup();
      throw err;
    },
  );
