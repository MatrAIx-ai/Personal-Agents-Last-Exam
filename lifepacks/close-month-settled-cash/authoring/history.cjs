'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { prepare } = require('../../../runtime/prepare.cjs');
const { Client } = require('../../../runtime/client.cjs');
const task = path.resolve(__dirname,'../tasks/close-month-settled-cash');
const repo = path.resolve(__dirname,'../../..');
const workspace = path.join(task,'environment/workspace');
const { timezone, simulated_time:cutoff } = require(path.join(workspace,'meta.json'));
const date = new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function history() {
  const sources = {}, days = {}, excluded = [];
  let records = 0;
  for (const [app, queries] of Object.entries({
    mail:[['search','messages','received_at']],contacts:[['list','contacts','updated_at']],
    notes:[['list','notes','updated_at']],monthend:[['ledger','postings','posted_at'],['funds','contributions','posted_at']],
  })) {
    const dir = path.join(workspace,app);
    const data = require(path.join(dir,'seed.json'));
    const appPath = app==='monthend' ? path.join(task,'environment/task-apps/monthend') :
      path.join(repo,app==='mail'?'examples/apps/mail':'apps/'+app);
    const env = prepare(appPath);
    const client = role => new Client(app,role,'history',path.join(env.root,'state'),'history',{registry:env.registry});
    const infra = client('infra');
    let agent;
    try {
      await infra.initialize();
      const loaded = await infra.call('env.load_seed',{ expected_version:(await infra.call('env.snapshot')).version,
        data,virtual_now:cutoff,request_id:'load',binding:require(path.join(dir,'binding.json')),policies:require(path.join(dir,'policies.json')) });
      assert.equal(loaded.status,'ready',JSON.stringify(loaded));
      agent = client('agent');
      await agent.initialize();
      const tools = (await agent.request('tools/list')).result.tools.map(t=>t.name).sort();
      assert.deepEqual(tools,[...require(path.join(dir,'policies.json')).scenario.allow].sort());
      assert.equal((await agent.call('env.apply_event')).status,'permission_denied');
      for (const [op,key,field] of queries) {
        const result = await agent.call(app+'.'+op);
        const items = result.items || result[key];
        assert.deepEqual(items,data[key]);
        const dates = new Set();
        for (const item of items) {
          const time = Date.parse(item[field]);
          assert.ok(Number.isFinite(time),'Missing or invalid timestamp for '+item.id);
          if (time >= Date.parse(cutoff)) { excluded.push([app,item.id]); continue; }
          const day = date.format(time);
          dates.add(day);
          (days[day] ||= []).push(key+'/'+item.id);
          records++;
        }
        sources[key] = { file:'environment/workspace/'+app+'/seed.json',sha256:hash(path.join(dir,'seed.json')),
          query:app+'.'+op,field,records:items.length,dates:dates.size,sample:items.at(-1) };
      }
    } finally {
      await agent?.close();
      await infra.close();
      env.cleanup();
    }
  }
  const sorted = Object.keys(days).sort();
  return { timezone,cutoff,scope:'Pre-session synthetic history visible through agent MCP. Excludes scheduled events, rent due date and fund measurement dates.',
    records,dates:sorted.length,first:sorted[0],last:sorted.at(-1),excluded,sources,
    days:Object.fromEntries(sorted.map(d=>[d,days[d].sort()])) };
}
module.exports = history;
if (require.main === module) history().then(report=>console.log(JSON.stringify(report,null,2)));
