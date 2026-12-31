#!/usr/bin/env node
'use strict';
// Writes fixtures/minimal.json (+ binding and clock) and the three evaluation accounts in examples/evaluation/.
// Deterministic: no clock, network or unseeded randomness. node scripts/build-data.cjs [--check]
const fs=require('node:fs'),path=require('node:path'),{simulate}=require('./simulate.cjs'),u=require('../src/util.cjs'),cat=require('./catalogue/build.cjs');
const root=path.resolve(__dirname,'..'),check=process.argv.includes('--check');
const promo=(promo_id,label,scope,percent_off,starts_at,ends_at)=>({promo_id,label,...scope,percent_off,starts_at,ends_at});
const promotions=[promo('promo-black-friday-2025','Black Friday: 15% off tools',{department:'tools'},15,'2025-11-26T00:00:00-05:00','2025-12-01T00:00:00-05:00'),promo('promo-black-friday-2026','Black Friday: 15% off tools',{department:'tools'},15,'2026-11-25T00:00:00-05:00','2026-11-30T00:00:00-05:00'),promo('promo-new-year-storage','New Year storage event: 10% off',{department:'storage'},10,'2026-12-26T00:00:00-05:00','2027-01-11T00:00:00-05:00')];
const booked=(day,tz)=>(id,store,r)=>{const out=[];let d=u.addDays(day,1+Math.floor(r()*6));for(let i=0;i<2;i++){const len=1+Math.floor(r()*2);if(r()>.45)out.push({from:u.zoned(d,'09:00',tz),to:u.zoned(u.addDays(d,len),'09:00',tz),reason:'reserved'});d=u.addDays(d,len+3+Math.floor(r()*9));}return out;};
const write=(file,value)=>{const keys=Object.entries(value).map(([k,v])=>JSON.stringify(k)+':'+(Array.isArray(v)&&v.length&&typeof v[0]==='object'?'[\n'+v.map(x=>JSON.stringify(x)).join(',\n')+'\n]':JSON.stringify(v))),text='{\n'+keys.join(',\n')+'\n}\n',f=path.join(root,file);
  if(check){if(fs.readFileSync(f,'utf8')!==text)throw Error('Generated file is out of date: '+file);}else{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,text);}return Math.round(text.length/1024)+' KiB';};
const HOMES=['okafor','raman','kowalski'],report=[];
HOMES.forEach((name,i)=>{
  const home=require(`./households/${name}.cjs`),tz=home.home==='S-07'?'America/Chicago':'America/New_York';
  const out=simulate(home,u.zoned('2027-01-01','09:00',tz),{seedOffset:i,promotions,blocks:booked('2027-01-01',tz)});
  const dir='examples/evaluation/'+home.account_id;
  report.push(`${home.account_id}: ${write(dir+'/seed.json',out.data)}, ${out.data.orders.length} orders and receipts, ${out.data.returns.length} returns, ${out.data.rentals.length} rentals, ${out.data.lists.length} lists, ${out.data.products.length} products`);
  write(dir+'/binding.json',out.binding);write(dir+'/clock.json',out.clock);
});
const SKUS='LD-HW-04417 LD-HW-04418 LD-HW-04419 LD-HW-04420 LD-TL-11802 LD-TL-11805 LD-TL-11810 LD-TL-21410 LD-TL-11930 LD-TL-11944 LD-TL-11960 LD-PT-20114 LD-PT-20300 LD-PT-20301 LD-PT-20711 LD-EL-30551 LD-EL-30612 LD-EL-30615 LD-PL-40227 LD-PL-41102 LD-AP-50380 LD-AP-50601 LD-AP-50602 LD-AP-51010 LD-AP-51111 LD-EC-34110 LD-OD-70010 LD-ST-80110'.split(' ');
const okafor=require('./households/okafor.cjs'),from='2026-08-01',recent=s=>s.trim().split('\n').filter(l=>l.trim()>=from||/R-S01-5521|LD-O-0734/.test(l)).join('\n');
const small=simulate({...okafor,buys:recent(okafor.buys),returns:'',rentals:recent(okafor.rentals),lists:okafor.lists.slice(0,1)},'2026-11-18T12:00:00-05:00',{skus:SKUS,promotions:promotions.slice(1,2),blocks:booked('2026-11-18','America/New_York'),saleEnds:'2026-12-31T23:59:59-05:00'});
report.push('minimal: '+write('fixtures/minimal.json',small.data)+`, ${small.data.orders.length} orders, ${small.data.products.length} products`);
write('fixtures/binding.json',small.binding);write('fixtures/clock.json',{initial_time:'2026-11-18T09:00:00-08:00'});
console.log(report.join('\n'));
