// Count the actual importable records. A trip has one represented date.
// A receipt and a quote about that trip do not create extra dates.
'use strict';
const {cities}=require('../src/cities.cjs');
const {historyPackage}=require('../src/history-package.cjs');
const {sha}=require('../src/history.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const zone='America/Chicago';
const formatter=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:zone});
const first='2025-01-01',last='2026-12-31';
const result={scope:'Ten independent Lyft fixtures',zone,field:'trips[].created_at',first,last,cities:[],dates:{}};
for(const {id,timezone} of cities()){
  const base=path.join(__dirname,'../data',id==='chicago'?'':'cities/'+id,'history');
  const {data}=historyPackage(undefined,id);
  const local=JSON.parse(fs.readFileSync(path.join(base,'coverage.json')));
  const counted=new Set();
  for(const t of data.trips){
    const p=Object.fromEntries(formatter.formatToParts(new Date(t.created_at)).map(v=>[v.type,v.value]));
    const date=p.year+'-'+p.month+'-'+p.day;
    assert.ok(date>=first&&date<=last && t.provenance.kind==='synthetic');
    counted.add(date);
    result.dates[date]=(result.dates[date]||0)+1;
  }
  result.cities.push({city:id,local_zone:timezone,trips:data.trips.length,receipts:data.receipts.length,
    local_dates:local.dates.distinct,dates_in_common_zone:counted.size,
    seed_sha256:sha(fs.readFileSync(path.join(base,'seed.json')))});
}
result.dates=Object.fromEntries(Object.entries(result.dates).sort(([a],[b])=>a.localeCompare(b)));
const dates=Object.keys(result.dates);
result.total_trips=Object.values(result.dates).reduce((a,b)=>a+b,0);
result.total_receipts=result.cities.reduce((n,c)=>n+c.receipts,0);
result.distinct_dates=dates.length;
result.earliest=dates[0];result.latest=dates.at(-1);
result.missing_dates=[];
for(let time=Date.parse(first);time<=Date.parse(last);time+=86400000){
  const day=new Date(time).toISOString().slice(0,10);
  if(!result.dates[day]) result.missing_dates.push(day);
}
console.log(JSON.stringify(result,null,2));
