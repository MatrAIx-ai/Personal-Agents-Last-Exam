#!/usr/bin/env node
'use strict';
// Checks the evaluation accounts and writes evidence/data/coverage.json. Exits 1 on any problem.
const fs=require('node:fs'),path=require('node:path'),{compile}=require('../tests/schema-validator.cjs'),plugin=require('../plugin.cjs'),u=require('../src/util.cjs'),p=require('../src/pricing.cjs');
const root=path.resolve(__dirname,'..'),load=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8')),valid=compile(load('schemas/seed.schema.json'),path.join(root,'schemas'));
const problems=[],report={window:['2025-01-01','2026-12-31'],counted_dates:'orders and receipts by placed_at, returns by started_at, rentals by start (rentals that start after the cut-off are left out); the calendar date in the store time zone; a date with several records counts once',accounts:{}},need=(ok,m)=>{if(!ok)problems.push(m);};
const photos=new Set(fs.existsSync(path.join(root,'gui/img/products'))?fs.readdirSync(path.join(root,'gui/img/products')):[]);
let catalogue;
for(const name of fs.readdirSync(path.join(root,'examples/evaluation')).sort()){
  if(!name.startsWith('ld-acct'))continue;
  const dir='examples/evaluation/'+name,d=load(dir+'/seed.json'),binding=load(dir+'/binding.json'),{initial_time}=load(dir+'/clock.json');
  need(valid(d),name+': seed schema');
  try{plugin.validateSeed({app_id:'lifedepot',binding,virtual_now:initial_time},structuredClone(d));}catch(e){problems.push(name+': '+e.message);}
  need(fs.statSync(path.join(root,dir,'seed.json')).size<2*1024*1024,name+': larger than one MCP message');
  const dates=new Set(),months={},month=at=>at.slice(0,7),mark=(at,k)=>{dates.add(at.slice(0,10));const m=months[month(at)]??={orders:0,receipts:0,returns:0,rentals:0};m[k]++;};
  for(const o of d.orders){mark(o.placed_at,o.kind==='online'?'orders':'receipts');
    need(o.placed_at>='2025-01-01'&&o.placed_at<'2027-01-01',`${o.order_id} is outside the window`);
    need(o.provenance==='synthetic',`${o.order_id} is not labelled synthetic`);
    for(const h of o.history)need(u.ms(h.at)<u.ms(initial_time),`${o.order_id} history is not before the cut-off`);
    for(const l of o.lines){const x=d.products.find(y=>y.sku===l.sku),m=x.price_history_cents[(o.placed_at.slice(0,4)-2025)*12+Number(o.placed_at.slice(5,7))-1];need([m,x.sale?.price_cents].includes(l.unit_price_cents),`${o.order_id} ${l.sku} was not sold at the price of its month`);}
    const back=o.adjustments.filter(a=>a.type==='refund'&&a.reason.startsWith('return ')).reduce((n,a)=>n+a.amount_cents,0);need(back<=p.totals(d,p.active(o),{shipping_cents:o.totals.shipping_cents}).total_cents,`${o.order_id} refunds exceed what was paid`);}
  for(const x of d.returns)mark(x.started_at,'returns');for(const x of d.rentals)if(u.ms(x.start)<u.ms(initial_time))mark(x.start,'rentals');
  for(let y=2025;y<=2026;y++)for(let m=1;m<=12;m++){const k=`${y}-${String(m).padStart(2,'0')}`;need(months[k]&&months[k].orders+months[k].receipts>0,`${name} has no purchase in ${k}`);}
  for(const x of [...d.products,...d.rental_units])if(photos.size)need(photos.has(x.photo.split('/').pop()),`No photo ${x.photo}`);
  const cat=JSON.stringify(d.products.map(({stock,...x})=>x));catalogue??=cat;need(cat===catalogue,name+': catalogue differs from the other accounts');
  const tally=(rows,k)=>rows.reduce((m,x)=>({...m,[x[k]]:(m[x[k]]||0)+1}),{});
  report.accounts[name]={cut_off:initial_time,purchases:d.orders.length,line_statuses:tally(d.orders.flatMap(o=>o.lines),'status'),returns:tally(d.returns,'status'),rentals:tally(d.rentals,'status'),lists:d.lists.length,earliest:[...dates].sort()[0],latest:[...dates].sort().at(-1),distinct_dates:dates.size,months:Object.fromEntries(Object.entries(months).sort())};
  report.catalogue??={products:d.products.length,families:new Set(d.products.map(x=>x.family)).size,departments:tally(d.products,'department'),provenance:tally(d.products,'provenance'),rental_units:d.rental_units.length};
}
if(photos.size){const seen=new Map(),crypto=require('node:crypto');for(const f of photos){const h=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'gui/img/products',f))).digest('hex');need(!seen.has(h),`${f} and ${seen.get(h)} are the same photo`);seen.set(h,f);}}
fs.mkdirSync(path.join(root,'evidence/data'),{recursive:true});fs.writeFileSync(path.join(root,'evidence/data/coverage.json'),JSON.stringify(report,null,2)+'\n');
if(problems.length){console.error(problems.slice(0,40).join('\n'));process.exit(1);}
console.log('Evaluation data: no problems.',JSON.stringify(report.catalogue));
