'use strict';
const seed=require('../dataset/seeds/cafe-001.json');
const fields={games:'acquired_at',reservations:'starts_at',sessions:'checked_in_at',waitlist:'joined_at',incidents:'reported_at'};
const out={counts:{},monthly:{}};
for(const coll of ['games','copies','tables','groups','reservations','sessions','waitlist','incidents'])out.counts[coll]=seed[coll].length;
for(const [coll,f] of Object.entries(fields)){out.monthly[coll]={};for(let i=0;i<24;i++){const k=`${2025+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`;out.monthly[coll][k]=seed[coll].filter(r=>String(r[f]).startsWith(k)).length;}}
console.log(JSON.stringify(out,null,2));
