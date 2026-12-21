'use strict';
// Coverage over records read back through the public list reads (month
// filter), per seed bundle: per-bundle and union tables. Requests are
// submitted no later than the clock 2026-11-15T09:00:00-08:00; late November
// and December 2026 hold visits only.
const fs=require('node:fs'),path=require('node:path');
const plugin=require('../plugin.cjs');
const dir=path.join(__dirname,'..','dataset','seeds');
const months=[];for(let y=2025;y<=2026;y++)for(let m=1;m<=12;m++)months.push(y+'-'+String(m).padStart(2,'0'));
const reads=[['requests','harborhome.requests.list','submitted_at'],
  ['visits','harborhome.visits.list','window_start'],
  ['credits','harborhome.credits.list','decided_at'],
  ['vendors','harborhome.vendors.list','joined_at']];
const union={},perBundle={},dates={};let total=0;const allDates=new Set();
for(const [src] of reads){union[src]={};dates[src]=new Set();}
for(const file of fs.readdirSync(dir).sort()){
  const seed=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
  const ctx={app_id:'harborhome',role:'infra',virtual_now:'2026-11-15T09:00:00-08:00',
    binding:{people:[{person_id:seed.owner_person_id}],
      accounts:[{app_id:'harborhome',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],objects:{}}};
  plugin.validateSeed(ctx,structuredClone(seed));
  perBundle[file]={};
  for(const [src,tool,field] of reads){
    perBundle[file][src]={};
    for(const month of months){
      let cursor,items=[];
      do{const r=plugin.handleTool(ctx,structuredClone(seed),tool,{month,cursor,limit:100}).result;
        items.push(...r.items);cursor=r.next_cursor;}while(cursor);
      perBundle[file][src][month]=items.length;
      union[src][month]=(union[src][month]||0)+items.length;total+=items.length;
      for(const it of items){const d=String(it[field]).slice(0,10);dates[src].add(d);allDates.add(d);}
    }
  }
}
const labels=JSON.parse(fs.readFileSync(path.join(__dirname,'..','evidence','data','labels.json'),'utf8'));
const labelCounts={};for(const v of Object.values(labels))labelCounts[v.label]=(labelCounts[v.label]||0)+1;
const report={timezone:'America/Los_Angeles',clock:'2026-11-15T09:00:00-08:00',months,
  total_records_read:total,
  union:Object.fromEntries(reads.map(([s])=>[s,{monthly:union[s],distinct_dates:dates[s].size,
    months_covered:Object.values(union[s]).filter(n=>n>0).length}])),
  per_bundle_requests:Object.fromEntries(Object.entries(perBundle).map(([f,t])=>[f,t.requests])),
  global_distinct_dates:allDates.size,earliest:[...allDates].sort()[0],latest:[...allDates].sort().at(-1),
  provenance:{labels:labelCounts,
    note:'properties/units mixed from public AppFolio-hosted listings collected 2026-12-14 (anonymised); requests/visits/credits/vendors/notifications synthetic. See evidence/data/record-kinds.md.'}};
console.log(JSON.stringify(report,null,2));
