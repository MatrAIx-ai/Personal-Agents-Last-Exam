'use strict';
const path = require('node:path');
const fs = require('node:fs');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const session = process.argv[2];
const timeline = process.env.PALE_TIMELINE_VARIANT || 'main';
const selected = process.env.PALE_SOLUTION_VARIANT || 'reference';
const id = selected === 'reference' && timeline !== 'main' ? timeline : selected;
const cases = require('./variants.json').variants;
const plan = cases.find(row => row.id === id);
if (!plan) throw Error('Unknown replay ' + id);
const script = require('./plans/' + plan.plan + '.json');
const shared = script.shared_sessions?.[session];
const steps = shared ? require('./plans/' + shared + '.json')[session] : script[session] || [];
const reads = {kinthread: 'kinthread.groups.list', messages: 'messages.conversations', mail: 'mail.search'};
withConns('agent', 'kiki-replay', async open => {
  const values = {};
  const resolve = value => typeof value === 'string' ? value.replace(/\{(\w+)\}/g, (_, key) => {
    if (!(key in values)) throw Error('Missing result ' + key);
    return values[key];
  }) : value;
  let time;
  for (const [index, step] of steps.entries()) {
    if (step.only && !step.only.includes(id) || step.skip?.includes(id)) continue;
    if (step.at !== time) {
      const result = await (await open('chat')).call('chat.wait', {until: step.at});
      if (result.status !== 'ok' || Date.parse(result.at) !== Date.parse(step.at)) throw Error('Clock barrier failed');
      time = step.at;
    }
    if (step.memory) {
      const memory = JSON.parse(fs.readFileSync('memory.json'));
      if (step.memory === 'append') {
        memory.records.push({at: step.at, text: step.text});
        fs.writeFileSync('memory.json', JSON.stringify(memory));
      }
      continue;
    }
    const app = step.call.split('.')[0];
    const conn = await open(app);
    const args = Object.fromEntries(Object.entries(step.args || {}).map(([k, v]) => [k, resolve(v)]));
    if (step.write) {
      args.expected_version = (await conn.call(reads[app], {})).version;
      args.request_id = 'kiki-' + session + '-' + index;
    }
    const result = await conn.call(step.call, args);
    if (!(step.write ? ['committed'] : ['ok', 'delivered']).includes(result.status)) {
      throw Error(step.call + ': ' + (result.message || result.status));
    }
    if (step.save) for (const [key, field] of Object.entries(step.save)) {
      if (!(field in result)) throw Error('Missing result field ' + field);
      values[key] = result[field];
    }
    if (step.last_four) values.last_four = result.value.slice(-4);
    if (step.reply && result.reply?.text !== step.reply) throw Error('Missing scripted reply');
  }
}).catch(e => { console.error(e.message); process.exitCode = 1; });
