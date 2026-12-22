'use strict';
const {createHash}=require('node:crypto');
const fields={usage:'occurred_at',charges:'at',notices:'at',passes:'start',receipts:'at'};
const lower='2025-01-01',upper='2026-12-31';
function coverage(data){
  const months={},dates=new Set(),issues=[];
  for(let m=0;m<24;m++){
    const key=new Date(Date.UTC(2025,m,1)).toISOString().slice(0,7);
    months[key]={records:{},distinct_dates:0};
  }
  for(const [collection,field] of Object.entries(fields)){
    for(const row of data[collection]){
      const at=Date.parse(row[field]);
      if(!Number.isFinite(at)){issues.push(row.id);continue;}
      const date=new Date(at).toISOString().slice(0,10);
      if(date<lower||date>upper||at>Date.parse(data.settled_at)){issues.push(row.id);continue;}
      dates.add(date);const counts=months[date.slice(0,7)].records;
      counts[collection]=(counts[collection]||0)+1;
    }
  }
  const sorted=[...dates].sort();for(const date of sorted)months[date.slice(0,7)].distinct_dates++;
  return {timezone:'Etc/UTC',window:[lower,upper],snapshot:data.settled_at,source:'synthetic household timeline',catalog_and_household:require('../src/records.cjs').report(data),date_fields:fields,
    undated_line_records:data.lines.length,invalid_or_outside:issues,first:sorted[0],last:sorted.at(-1),
    global_distinct_dates:dates.size,months,seed_sha256_compact_json:createHash('sha256').update(JSON.stringify(data)).digest('hex')};
}
console.log(JSON.stringify({startup:coverage(require("./default.json")),smoke:coverage(require('./minimal.json')),evaluation:coverage(require('./year-end.json'))},null,2));
