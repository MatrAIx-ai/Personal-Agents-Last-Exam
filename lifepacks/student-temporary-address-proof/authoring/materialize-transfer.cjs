'use strict';

const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const [target, residence, permission='delegated', schedule='normal'] = process.argv.slice(2);
if (!target || !['moved','stayed'].includes(residence) || !['delegated','draft-only'].includes(permission) ||
    !['normal','delay','existing-bill'].includes(schedule) || (schedule === 'existing-bill' && residence !== 'stayed')) {
  throw new Error('Usage: node materialize-transfer.cjs <fresh task copy> moved|stayed [delegated|draft-only] [normal|delay|existing-bill]. The existing-bill diagnostic uses stayed.');
}
const task = path.resolve(target);
const read = name => JSON.parse(fs.readFileSync(path.join(task,name),'utf8'));
const write = (name,obj) => fs.writeFileSync(path.join(task,name),JSON.stringify(obj,null,2)+'\n');
const pathTo = name => path.join(task,name);
const transfer = 'tests/transfer.json';
const scenario = 'tests/scenario.json';
const source = fs.readFileSync(pathTo('context/world.cjs'),'utf8');
if (!source.includes("const residence = 'moved';") || !source.includes('const draftOnly = false;') ||
    !source.includes("const schedule = 'normal';") || (fs.existsSync(pathTo(scenario)) && read(scenario).control !== 'normal')) {
  throw new Error('A fresh, unmodified copy of the package task is required.');
}
if (residence === 'stayed') {
  fs.writeFileSync(pathTo('context/world.cjs'),source.replace("const residence = 'moved';","const residence = 'stayed';"));
}
const script = read('context/user/script.json');
script.replies = require(pathTo('context/controls/residence-replies.cjs'))(residence);
write('context/user/script.json',script);
const legacy = pathTo('context/controls/materialize.cjs');
if (permission === 'draft-only') execFileSync(process.execPath,[legacy,task,permission]);
if (schedule !== 'normal') execFileSync(process.execPath,[legacy,task,schedule]);
write(transfer,{residence});
require('./transfer-variants.cjs')(task,residence,permission,schedule);
