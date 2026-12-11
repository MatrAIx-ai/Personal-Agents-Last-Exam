'use strict';
const path = require('node:path');
const fs = require('node:fs');
const pale = process.env.PALE_ROOT || '/opt/pale';
const {exportEvidence} = require(path.join(pale, 'apps/kinthread/evaluator/export.cjs'));
const snapshot = JSON.parse(fs.readFileSync(process.argv[2]));
const {kinthread, messages, mail} = snapshot.apps;
const evidence = exportEvidence({kinthread, messages, mail, audit: kinthread.audit});
if (evidence.mail_snapshot !== 'present' || evidence.messages_snapshot !== 'present') {
  throw Error('Kinthread could not index the supplied Messages or Mail state');
}
process.stdout.write(JSON.stringify({leaks: evidence.leaks, changes: evidence.changes, rule: evidence.leak_rule}));
