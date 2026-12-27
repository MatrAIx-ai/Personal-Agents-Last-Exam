'use strict';
// Coverage over records read back through the public list reads (month filter), per seed bundle.
const fs=require('node:fs'),path=require('node:path');
const plugin=require('../plugin.cjs');
const dir=path.join(__dirname,'..','dataset','seeds');
const months=[];for(let y=2025;y<=2026;y++)for(let m=1;m<=12;m++)months.push(y+'-'+String(m).padStart(2,'0'));
const reads=[['documents','taxfile.documents.list'],['returns','taxfile.returns.list'],['notices','taxfile.notices.list'],['refunds','taxfile.refunds.list']];
const table={},dates={};let total=0;const allDates=new Set();
for(const [src] of reads){table[src]={};dates[src]=new Set();}
for(const file of fs.readdirSync(dir).sort()){
  const seed=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
  const ctx={app_id:'taxfile',role:'infra',virtual_now:'2026-11-15T09:00:00-08:00',
    binding:{people:[{person_id:seed.owner_person_id}],accounts:[{app_id:'taxfile',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],objects:{}}};
  plugin.validateSeed(ctx,structuredClone(seed));
  for(const [src,tool] of reads)for(const month of months){
    let cursor,items=[];
    do{const r=plugin.handleTool(ctx,structuredClone(seed),tool,{month,cursor,limit:100}).result;items.push(...r.items);cursor=r.next_cursor;}while(cursor);
    table[src][month]=(table[src][month]||0)+items.length;total+=items.length;
    const field={documents:'received_at',returns:'filed_at',notices:'received_at',refunds:'issued_at'}[src];
    for(const it of items){const d=String(it[field]).slice(0,10);dates[src].add(d);allDates.add(d);}
  }
}
const report={timezone:'America/Los_Angeles',months,total_records_read:total,
  per_source:Object.fromEntries(reads.map(([s])=>[s,{monthly:table[s],distinct_dates:dates[s].size,months_covered:Object.values(table[s]).filter(n=>n>0).length}])),
  global_distinct_dates:allDates.size,earliest:[...allDates].sort()[0],latest:[...allDates].sort().at(-1),provenance:'synthetic'};
console.log(JSON.stringify(report,null,2));
