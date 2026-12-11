'use strict';
const fs=require('node:fs'),path=require('node:path');
const fields={venues:'booked_at',vendors:'booked_at',guests:'rsvp_at',budget_items:'recorded_at',timeline_items:'due_date'};
const months=Array.from({length:24},(_,i)=>`${2025+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`);
const perBundle={},union={};for(const c of Object.keys(fields)){union[c]=Object.fromEntries(months.map(m=>[m,0]));}
let guests=0,rsvps=0;
for(let b=1;b<=20;b++){const id='wedding-'+String(b).padStart(3,'0');
 const seed=require(path.join(__dirname,'../dataset/seeds',id+'.json'));perBundle[id]={};
 guests+=seed.guests.length;rsvps+=seed.guests.filter(g=>g.rsvp_at).length;
 for(const [coll,f] of Object.entries(fields)){perBundle[id][coll]=Object.fromEntries(months.map(m=>[m,0]));
  for(const r of seed[coll]){const m=String(r[f]||'').slice(0,7);if(m in perBundle[id][coll]){perBundle[id][coll][m]++;union[coll][m]++;}}}}
console.log(JSON.stringify({bundles:20,guests_total:guests,rsvps_total:rsvps,per_bundle:perBundle,union},null,2));
