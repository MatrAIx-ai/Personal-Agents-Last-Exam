#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
function summarize(dataset){
 if(dataset.schema!=='pale.namegrove.evaluation-history.v1'||!Array.isArray(dataset.records))throw Error('Expected a Namegrove evaluation-history dataset.');
 const monthly={},sources={},dates=new Set(),ids=new Set();
 for(const row of dataset.records){
  if(ids.has(row.id))throw Error(`Duplicate history record: ${row.id}`);ids.add(row.id);
  const month=row.occurred_at.slice(0,7),date=row.occurred_at.slice(0,10);dates.add(date);sources[row.source_id]=(sources[row.source_id]||0)+1;
  const bucket=monthly[month]||(monthly[month]={registration:0,renewal:0,transfer:0,total:0});
  if(!Object.hasOwn(bucket,row.action_category))throw Error(`Unsupported action category: ${row.action_category}`);
  bucket[row.action_category]++;bucket.total++;
 }
 const records=dataset.records.slice().sort((a,b)=>a.occurred_at.localeCompare(b.occurred_at));
 return {schema:'pale.namegrove.dataset-coverage.v1',dataset_id:dataset.dataset_id,version:dataset.version,declared_window:dataset.window,record_count:records.length,distinct_date_count:dates.size,observed_range:{first:records[0]?.occurred_at||null,last:records.at(-1)?.occurred_at||null},source_counts:Object.fromEntries(Object.entries(sources).sort()),monthly_counts:Object.fromEntries(Object.entries(monthly).sort())};
}
if(require.main===module){const file=path.resolve(process.argv[2]||path.join(__dirname,'../fixtures/evaluation-history.json'));process.stdout.write(JSON.stringify(summarize(JSON.parse(fs.readFileSync(file,'utf8'))),null,2)+'\n');}
module.exports={summarize};
