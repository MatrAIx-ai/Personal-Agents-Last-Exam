'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const zone = 'America/Los_Angeles';
const localDay = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit'});
const fields = {transactions:'at', market_history:'as_of', announcements:'published_at', quotes:'as_of'};
const months = Array.from({length:24}, (_,i) => (2025+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'));
function summarize(rows, field) {
  const days = rows.map(row => {
    assert.match(row[field], /(?:Z|[+-]\d\d:\d\d)$/);
    return localDay.format(new Date(row[field]));
  });
  const inWindow = days.filter(day => months.includes(day.slice(0,7)));
  const dates = [...new Set(inWindow)].sort();
  return {field, records:inWindow.length, outside_window:days.length-inWindow.length, distinct_dates:dates.length,
    first:dates[0], last:dates.at(-1), monthly:Object.fromEntries(months.map(month => [month,inWindow.filter(d=>d.startsWith(month)).length])),
    dates, example:rows[0]};
}
async function run() {
  const app = path.join(root, 'apps/finance');
  const prepared = prepare(app);
  const clients = ['agent','infra'].map(role=>new Client('finance',role,'coverage',path.join(prepared.root,'state'),'coverage',{registry:prepared.registry}));
  const [agent,infra] = clients;
  const files = {};
  const records = Object.fromEntries(Object.keys(fields).map(group=>[group,new Map()]));
  try {
    for (const client of clients) await client.initialize();
    for (const file of ['minimal.json',...['1','2','3'].map(i=>'scenes/scene-'+i+'.json')]) {
      const bytes=fs.readFileSync(path.join(app,'fixtures',file)), seed=JSON.parse(bytes);
      const {snapshot,version}=await infra.call('env.snapshot');
      const bundle=snapshot.resources.bundle;
      bundle.dataset.expected_counts.records=prepared.model.get('finance').plugin.records(seed).length;
      const loaded=await infra.call('env.load_seed',{request_id:'coverage-'+file, expected_version:version,
        data:seed,binding:snapshot.binding,bundle,policies:snapshot.policies,virtual_now:snapshot.virtual_now});
      assert.equal(loaded.status,'ready',loaded.message);
      const {accounts}=await agent.call('finance.accounts.list');
      const transactions=new Map();
      for(const account of accounts) {
        const result=await agent.call('finance.transactions.list',{account_id:account.id});
        for(const row of result.transactions) transactions.set(row.id,row);
      }
      const market=await agent.call('finance.market.get');
      const groups={transactions:[...transactions.values()],market_history:market.history,announcements:market.announcements,quotes:market.quotes};
      files[file]={sha256:createHash('sha256').update(bytes).digest('hex'),read_back:{}};
      for (const [group,rows] of Object.entries(groups)) {
        const byId=new Map(rows.map(row=>[row.id,row]));
        assert.equal(byId.size,seed[group].length);
        for(const row of seed[group]) {
          const actual=byId.get(row.id);
          for(const key of Object.keys(row)) assert.deepEqual(actual[key],row[key]);
          if(records[group].has(row.id)) assert.deepEqual(records[group].get(row.id),row);
          records[group].set(row.id,row);
        }
        files[file].read_back[group]=rows.length;
      }
    }
    const sources=Object.fromEntries(Object.entries(fields).map(([group,field])=>[group,summarize([...records[group].values()],field)]));
    const dates=[...new Set(Object.values(sources).flatMap(source=>source.dates))].sort();
    return {window:[months[0]+'-01',months.at(-1)+'-31'],time_zone:zone,provenance:'authored synthetic',files,sources,
      total_records:Object.values(sources).reduce((sum,s)=>sum+s.records,0),global_distinct_dates:dates.length,dates};
  } finally {
    await Promise.allSettled(clients.map(client=>client.close()));
    prepared.cleanup();
  }
}
run().then(result=>console.log(JSON.stringify(result,null,2))).catch(error=>{console.error(error);process.exitCode=1;});
