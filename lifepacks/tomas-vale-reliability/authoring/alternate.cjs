'use strict';
// Modify a disposable copy only.
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const target=fs.realpathSync(process.argv[2]);
assert.notEqual(target,fs.realpathSync(path.resolve(__dirname,'..')));
const seed=path.join(target,'tasks/line-seven-spare/environment/workspace/mail/seed.json');
const before=fs.readFileSync(seed,'utf8');
const clause='borrowed drive physically returns to Stores';
assert.equal(before.split(clause).length,2);
const next=before.replace(clause,'stock reservation is cancelled');
const expected=JSON.parse(before);
const message=expected.messages.find(m=>m.id==='mar-six');
message.body=message.body.replace(clause,'stock reservation is cancelled');
assert.deepEqual(JSON.parse(next),expected);
fs.writeFileSync(seed,next);
