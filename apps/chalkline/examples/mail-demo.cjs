'use strict';
// The demonstration lives in evidence/dependencies/; this is a convenience entry.
const { run } = require('../evidence/dependencies/mail-demo.cjs');
module.exports = { run };
if (require.main === module) run().then((r) => {
  console.log(JSON.stringify(r, null, 2));
  console.log('PASS: Chalkline-to-Mail delivery, duplicate retry and denied case.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
