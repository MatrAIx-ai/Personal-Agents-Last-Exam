'use strict';
// The image registration is a platform file that an Infra maintainer adds under
// runtime/registrations/. The package keeps the proposed registration at
// contribution/resource-registration.json. When the checkout does not have the
// platform file yet, the host suite puts the proposed copy in place while it runs
// and removes it afterwards, so the resource checks exercise the registered Host.
const fs = require('node:fs');
const path = require('node:path');
const target = path.resolve(__dirname, '../../../runtime/registrations/postyard.json');
const proposed = path.resolve(__dirname, '../contribution/resource-registration.json');
if (!fs.existsSync(target)) {
  fs.copyFileSync(proposed, target);
  const remove = () => { try { fs.rmSync(target, {force: true}); } catch {} };
  process.on('exit', remove);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { remove(); process.exit(1); });
}
