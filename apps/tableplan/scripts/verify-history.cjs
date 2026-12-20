'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {Client}=require('../../../runtime/client.cjs');
const folder=path.resolve(__dirname,'../fixtures/history'),manifest=require('../fixtures/history/manifest.json');
const zone=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
function dates(data){
 const values=[];const add=(type,id,at)=>{const day=zone.format(new Date(at));if(day>='2025-01-01'&&day<='2026-12-31')values.push({type,id,at,day});};
 for(const p of data.packages)for(const v of p.versions)add('catalog',p.id+':'+v.revision,v.at);
 for(const w of data.windows)if(!w.id.startsWith('service-'))for(const t of w.terms)add('terms',w.id+':'+t.revision,t.at);
 for(const c of data.candidates)for(const v of c.revisions)add('candidate',c.id+':'+v.revision,v.at);
 for(const o of data.occasions)add('occasion',o.id,o.created_at);
 for(const q of data.quotes)add('quote',q.id,q.issued_at);
 for(const o of data.orders){for(const v of o.revisions)add('commitment',o.id+':'+v.revision,v.at);for(const f of o.fulfillment)add('fulfillment',o.id+':'+f.revision,f.at);if(o.cancelled_at)add('cancellation',o.id,o.cancelled_at);}
 for(const n of data.notices)add('notice',n.id,n.created_at);
 for(const i of data.invoices)add('invoice',i.id,i.issued_at);
 return values;
}
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-coverage-')),registry=path.resolve(__dirname,'../tableplan.registry.json');
 const report={passed:false,timezone:'America/New_York',source_partition:'mixed',real_source_partition:'Observed merchant catalogue and demo sample records and service controls. Simulated event counts include reconstructed offer revisions.',seeds:[],monthly:{},distinct_dates:0,invalid_dates:[],out_of_window_records:0,synthetic:{records:0,by_type:{},monthly:{}},real:{records:0,monthly:{},facts:[]}};const allDates=new Set(),realFacts=new Map(),syntheticDates=new Set();
 try{
 for(const entry of manifest.seeds){
  const bytes=fs.readFileSync(path.join(folder,entry.file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);const seed=JSON.parse(bytes);
  const infra=new Client('tableplan','infra',entry.file.replace('.json',''),dir,'coverage',{registry}),agent=new Client('tableplan','agent',entry.file.replace('.json',''),dir,'coverage',{registry});
  try{
   await infra.initialize();await agent.initialize();const initial=await infra.call('env.snapshot');
   const args={...seed,policies:require('../fixtures/policies.json'),expected_version:initial.version,request_id:'coverage-load'};
   assert(Buffer.byteLength(JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'env.load_seed',arguments:args}}))<=512*1024);
   const load=await infra.call('env.load_seed',args);assert.equal(load.status,'ready',JSON.stringify(load));
   const list=async name=>{let offset=0,items=[];do{const r=await agent.call(name,{offset,limit:3});assert.equal(r.status,'ok');items.push(...r.items);offset=r.next_offset;}while(offset!==null);return items;};
   const catalog=await agent.call('tableplan.catalog.get');
   assert.deepEqual(catalog.source_facts,seed.data.source_facts);
   assert.deepEqual(catalog.observations,seed.data.observations);
   for(const [kind,rows] of Object.entries(catalog.observations))for(const row of rows){
    assert(!realFacts.has(row.id));realFacts.set(row.id,{...row,kind});
   }
   for(const f of seed.data.source_facts){if(realFacts.has(f.id))assert.deepEqual(realFacts.get(f.id),f);else realFacts.set(f.id,f);}
   const occasions=await list('tableplan.occasions.list'),orders=await list('tableplan.orders.list'),notices=await list('tableplan.notices.list');
   assert.deepEqual(occasions.map(o=>o.id),seed.data.occasions.map(o=>o.id));
   assert.deepEqual(orders.map(o=>o.id),seed.data.orders.map(o=>o.id));assert.deepEqual(notices,seed.data.notices);
   for(const o of occasions){const {status,candidates,...raw}=o;assert.deepEqual(raw,seed.data.occasions.find(x=>x.id===o.id));for(const c of candidates){const {quote_ids,...candidate}=c;assert.deepEqual(candidate,seed.data.candidates.find(x=>x.id===c.id));}}
   for(const order of orders){const {allowed_actions,denial_reason,remaining_obligation_cents,...raw}=order;assert.equal(remaining_obligation_cents,order.status==='cancelled'?0:order.revisions.at(-1).amounts.total_cents);assert.deepEqual(raw,seed.data.orders.find(o=>o.id===order.id));const invoice=await agent.call('tableplan.invoices.get',{order_id:order.id});assert.equal(invoice.invoice_status,order.status==='cancelled'?'not_applicable':'issued');assert.deepEqual(invoice.invoice,seed.data.invoices.find(i=>i.order_id===order.id)||null);}
   for(const q of seed.data.quotes)assert.deepEqual((await agent.call('tableplan.quotes.get',{quote_id:q.id})).quote,q);
   for(const p of seed.data.packages)for(const v of p.versions)assert.deepEqual((await agent.call('tableplan.catalog.get',{package_id:p.id,package_revision:v.revision})).packages[0],{id:p.id,...v});
   for(const w of seed.data.windows)for(const t of w.terms)assert.deepEqual((await agent.call('tableplan.catalog.get',{window_id:w.id,terms_revision:t.revision})).windows[0].terms,t);
   const records=dates(seed.data);for(const record of records){allDates.add(record.day);syntheticDates.add(record.day);const month=record.day.slice(0,7);report.monthly[month]=(report.monthly[month]||0)+1;report.synthetic.records++;report.synthetic.monthly[month]=(report.synthetic.monthly[month]||0)+1;report.synthetic.by_type[record.type]=(report.synthetic.by_type[record.type]||0)+1;}
   // Independently load the task export with all public rows visible at its clock.
   const customer=Number(entry.file.match(/customer-(\d+)/)[1]);
   const {staged_events,expected_after_events,...full}=require('./generate-history.cjs').generate(customer,seed.virtual_now);
   assert.deepEqual(full.data,{...seed.data,observations:require('../data/catalogue.json')});
   const fullArgs={...args,...full,expected_version:(await infra.call('env.snapshot')).version,request_id:'full-task-load'};
   const fullBytes=Buffer.byteLength(JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'env.load_seed',arguments:fullArgs}}));
   assert(fullBytes<512*1024);
   assert.equal((await infra.call('env.load_seed',fullArgs)).status,'ready');
   assert.deepEqual((await agent.call('tableplan.catalog.get')).observations,full.data.observations);
   assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,full.data);
   report.seeds.push({...entry,readback:'passed',task_export:{request_bytes:fullBytes,observations:Object.values(full.data.observations).flat().length,readback:'passed'},represented_records:records.length,distinct_dates:new Set(records.map(r=>r.day)).size});
  }finally{await infra.close();await agent.close();}
 }
 const expected=require('../data/catalogue.json'),labels=require('../evidence/data/public-labels.json');
 for(const [kind,rows] of Object.entries(expected))for(const row of rows)assert.deepEqual(realFacts.get(row.id),{...row,kind});
 assert.equal(realFacts.size,Object.values(expected).flat().length);
 for(const f of realFacts.values()){const day=zone.format(new Date(f.observed_at));assert(day>='2025-01-01'&&day<='2026-12-31');allDates.add(day);const month=day.slice(0,7);report.real.monthly[month]=(report.real.monthly[month]||0)+1;report.monthly[month]=(report.monthly[month]||0)+1;report.real.facts.push({id:f.id,kind:f.kind,date:day,...labels[f.id]});}
 report.real.records=realFacts.size;report.real.distinct_dates=new Set(report.real.facts.map(f=>f.date)).size;report.synthetic.distinct_dates=syntheticDates.size;report.total_represented_records=report.synthetic.records+report.real.records;report.source_fact_file_sha256=crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'../data/catalogue.json'))).digest('hex');
 report.gaps={synthetic_empty_months:[],real_fact_months:Object.keys(report.real.monthly),note:'Demo records were observed December 13 and merchant records December 15, 2026 UTC; no real customer activity or historical menu prices are claimed. Earlier offer revisions are reconstructed from both catalogues. USD pricing and service rules are simulated.'};
 assert.equal(Object.keys(report.monthly).length,24);assert(allDates.has('2025-01-01'));assert(allDates.has('2026-12-31'));report.distinct_dates=allDates.size;report.earliest=[...allDates].sort()[0];report.latest=[...allDates].sort().at(-1);report.passed=true;
 const output=path.resolve(process.argv[2]||'.artifacts/tableplan/history.json');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,seeds:report.seeds.length,months:24,distinct_dates:report.distinct_dates}));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
