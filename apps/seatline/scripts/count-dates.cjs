'use strict';

const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {groups} = require('../src/model.cjs');

const zone = 'America/Los_Angeles';
const first = '2025-01-01';
const last = '2026-12-31';
const monthKeys = Array.from({length: 24}, (_, index) =>
  String(2025 + Math.floor(index / 12)) + '-' + String(index % 12 + 1).padStart(2, '0'));
const activityFields = {
  holds:'created_at', previews:'created_at', orders:'created_at', tickets:'created_at',
  credentials:'issued_at', transfers:'created_at', refunds:'created_at', transactions:'at',
  admissions:'at', notices:'at', history:'at', inventory:'at'
};
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit'
});

function dateInZone(value) {
  if (typeof value !== 'string') return null;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!day && !/(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const time = new Date(value);
  if (!Number.isFinite(+time)) return null;
  if (day) return time.toISOString().slice(0, 10) === value ? value : null;
  const parts = Object.fromEntries(calendar.formatToParts(time).map(part => [part.type, part.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}

function count(data, fields) {
  const byDate = new Map();
  const sources = {};
  const excluded = [];
  for (const [group, field] of Object.entries(fields)) {
    const days = new Map();
    for (const record of data[group]) {
      const date = group==='shows'?record.starts_at.slice(0,10):dateInZone(record[field]);
      if (!date || date < first || date > last) {
        excluded.push({group, id:record.id, field, value:record[field] ?? null,
          reason:date ? 'outside_window' : 'missing_or_invalid'});
        continue;
      }
      days.set(date, (days.get(date) ?? 0) + 1);
      byDate.set(date, (byDate.get(date) ?? 0) + 1);
    }
    sources[group] = {date_field:field, records:data[group].length, distinct_dates:days.size};
  }
  const dates = [...byDate.keys()].sort();
  const months = Object.fromEntries(monthKeys.map(month => [month, {records:0, distinct_dates:0}]));
  for (const date of dates) {
    const month = months[date.slice(0, 7)];
    month.records += byDate.get(date);
    month.distinct_dates++;
  }
  return {sources, distinct_dates:dates.length, first_date:dates[0] ?? null,
    last_date:dates.at(-1) ?? null, dates:Object.fromEntries(dates.map(date => [date,byDate.get(date)])), months, excluded};
}

const file = process.argv[2] || path.join(__dirname, '..', 'fixtures', 'minimal.json');
const bytes = fs.readFileSync(file);
const data = JSON.parse(bytes);
const totals = Object.fromEntries(groups.map(group => [group, data[group].length]));
const inventory = count(data, {shows:'starts_at'});
const history = count(data, activityFields);
const combined = new Set([...Object.keys(inventory.dates), ...Object.keys(history.dates)]);
// Count only base facts. Section, row and number are transcribed, while seat flags and availability are modeled.
function share(group,count) {
 const real=['venues','seats','shows'].includes(group)?count:0;
 return {count,real,share:count?real/count:null};
}
const byKind=Object.fromEntries(groups.map(k=>[k,share(k,totals[k])]));
const byMonth=Object.fromEntries(monthKeys.map(month=>{
 const values={shows:share('shows',inventory.months[month].records)};
 for(const [group,field] of Object.entries(activityFields)){
   values[group]=share(group,data[group].filter(x=>dateInZone(x[field])?.startsWith(month)).length);
 }
 const count=Object.values(values).reduce((n,x)=>n+x.count,0);
 return [month,{...values,total:{count,real:values.shows.count,share:count?values.shows.count/count:null}}];
}));
const report = {
  real_share_by_kind:byKind,real_share_by_month:byMonth,venue_charts:share('venues',2),
  denominator:'One per listing, venue or transcribed seat, excluding derived fields. Months omit undated records. Show dates are venue local. All activity is simulated.',
  scope:'Seatline programme and private activity', input:path.basename(file),
  sha256:createHash('sha256').update(bytes).digest('hex'), provenance:'mixed',
  timezone:zone, window:{first,last}, total_records:Object.values(totals).reduce((sum, total) => sum + total, 0),
  records_by_group:totals, scheduled_show_occurrences:inventory, recorded_activity:history,
  combined_distinct_dates:combined.size,
  excluded_groups:groups.filter(group => group !== 'shows' && !(group in activityFields))
};
console.log(JSON.stringify(report,null,2));
