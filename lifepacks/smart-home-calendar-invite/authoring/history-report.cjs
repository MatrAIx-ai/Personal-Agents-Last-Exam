'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname,'../tasks/smart-home-calendar-invite/environment/workspace');
const cutoff = '2026-11-17T19:42:00-06:00';
const timezone = 'America/Chicago';
const date = new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const sources = {};
const by_date = {};
for (const [app,collection,field,id] of [
  ['brightwire-home','activity','at','activity_id'],['calendar','events','start','id'],
  ['mail','messages','received_at','id'],['messages','messages','sent_at','id'],['notes','notes','created_at','id']
]) {
  const bytes = fs.readFileSync(path.join(root,app,'seed.json'));
  const records = JSON.parse(bytes)[collection];
  const ids = new Set();
  const dates = new Set();
  let count = 0;
  for (const row of records) {
    if (!row[id] || ids.has(row[id])) throw new Error('Missing or duplicate '+app+' record ID');
    ids.add(row[id]);
    const time = Date.parse(row[field]);
    if (!Number.isFinite(time)) throw new Error(app+' '+row[id]+' has an invalid date');
    if (time >= Date.parse(cutoff)) continue;
    const day = date.format(time);
    dates.add(day);
    by_date[day] = (by_date[day] || 0) + 1;
    count++;
  }
  sources[app] = {collection,id,field,sha256:createHash('sha256').update(bytes).digest('hex'),count,distinct_dates:dates.size,excluded_at_or_after_cutoff:records.length-count};
}
const days = Object.keys(by_date).sort();
console.log(JSON.stringify({timezone,cutoff,sources,records:Object.values(sources).reduce((n,s)=>n+s.count,0),
  distinct_dates:days.length,first:days[0],last:days.at(-1),by_date:Object.fromEntries(days.map(day=>[day,by_date[day]]))},null,2));
