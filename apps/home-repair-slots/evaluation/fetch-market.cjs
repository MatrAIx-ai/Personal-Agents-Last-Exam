'use strict';
// Retrieve date/count groups only, then publish monthly aggregates, never source identities.
const fs=require('node:fs'), crypto=require('node:crypto'), assert=require('node:assert/strict');
const uri='https://data.sf.gov/resource/g8m3-pdis.json';
const query={
 '$select':'self_reported_naics_code,location_start_date,location_end_date,count(*) as locations',
 '$where':"upper(city)='SAN FRANCISCO' AND state='CA' AND self_reported_naics_code IN ('238350','236118') AND location_start_date < '2026-12-01T00:00:00' AND (location_end_date IS NULL OR location_end_date >= '2025-01-01T00:00:00')",
 '$group':'self_reported_naics_code,location_start_date,location_end_date',
 '$order':'self_reported_naics_code,location_start_date,location_end_date',
 '$limit':'50000'
};
const categories=['236118','238350'];
const sourceUrl=uri+'?'+new URLSearchParams(query);
function aggregate(raw,collectedAt){
 assert.ok(Number.isFinite(Date.parse(collectedAt)),'Pass the actual UTC collection time.');
 const groups=JSON.parse(raw);
 assert.ok(Array.isArray(groups)&&groups.length>0&&groups.length<Number(query.$limit),'Empty or truncated source result');
 for(const x of groups){
  assert.ok(categories.includes(x.self_reported_naics_code));
  assert.match(x.location_start_date,/^\d{4}-\d{2}-\d{2}T/);
  if(x.location_end_date)assert.match(x.location_end_date,/^\d{4}-\d{2}-\d{2}T/);
  assert.ok(Number.isSafeInteger(+x.locations)&&+x.locations>0);
 }
 const records=Array.from({length:23},(_,i)=>{
  const through=new Date(Date.UTC(2025,i+1,0)).toISOString().slice(0,10),month=through.slice(0,7);
  return categories.map(naics=>{
   const active=groups.filter(x=>x.self_reported_naics_code===naics&&x.location_start_date.slice(0,10)<=through&&(!x.location_end_date||x.location_end_date.slice(0,10)>=through));
   return {month,naics,active_locations:active.reduce((s,x)=>s+Number(x.locations),0)};
  });
 }).flat();
 return {source_url:sourceUrl,license:'PDDL-1.0',collected_at:collectedAt,source_sha256:crypto.createHash('sha256').update(raw).digest('hex'),group_count:groups.length,location_count:groups.reduce((sum,g)=>sum+Number(g.locations),0),records};
}
if(require.main===module){
 const [command,file,date]=process.argv.slice(2);
 if(command==='--url')process.stdout.write(sourceUrl+'\n');
 else if(command==='--from'&&file&&date)process.stdout.write(JSON.stringify(aggregate(fs.readFileSync(file),date),null,2)+'\n');
 else throw new Error('Use --url or --from RAW_JSON COLLECTED_AT_UTC');
}
module.exports={aggregate};
