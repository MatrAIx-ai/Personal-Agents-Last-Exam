'use strict';
// Replay low-value field visits with real submission, approval and payment handlers.
const fs = require('node:fs'), crypto = require('node:crypto'), path = require('node:path');
const f = require('../tests/support.cjs').fixture();
const zone = 'America/Los_Angeles';
const visits = [
 ['2025-01-13','Oakland','Transit accessibility workshop',1175,1690],
 ['2025-02-19','Fremont','Production line walkthrough',1550,2025],
 ['2025-04-07','Palo Alto','Design partner interviews',825,1375],
 ['2025-05-15','San Jose','Prototype handover',1025,1940],
 ['2025-06-10','Sacramento','Regional planning retreat',2125,1590],
 ['2025-08-20','Berkeley','Graduate recruiting',1250,1425],
 ['2025-09-18','San Francisco','Autumn launch briefing',1480,1640],
 ['2025-11-04','Oakland','Station field research',1135,1220],
 ['2025-12-11','Fremont','Inventory review',1240,1860],
 ['2026-01-22','San Jose','Research planning',1875,1370],
 ['2026-03-09','Sacramento','Partner onboarding',2180,2325],
 ['2026-04-14','Palo Alto','Prototype trials',1220,1740],
 ['2026-06-04','San Francisco','Design fair',1620,2095],
 ['2026-07-16','Berkeley','Lab demonstration',1120,1380],
 ['2026-09-02','Oakland','Station usability retest',1390,1525],
 ['2026-10-06','Fremont','Production sign-off',1560,1630],
 ['2026-12-14','San Jose','Supplier year-end review',1850,1780]
];
const scene = structuredClone(f.data);
const groups = ['trips','reports','lines','charges','receipts','receipt_sources'];
for (const group of groups) f.data[group] = [];
f.data.policies.pop();
f.data.policies[0].effective_from = '2025-01-01';
f.data.policies[0].published_at = '2025-01-01T08:00:00-08:00';
for (const [day, city, purpose, fare, lunch] of visits) {
  if (day >= '2026-11-08') f.data.policies.push(scene.policies[1]);
  const at = n => new Date(Date.parse(day+'T18:00:00Z')+86400000*n).toISOString();
  const source_ref = 'visit-'+day;
  f.ctx.virtual_now = at(1);
  const trip = f.tool('trips.create',{name:city+' · '+purpose,purpose,start_date:day,end_date:day,cost_center:'ATLAS-240',source_ref}).trip;
  const report = f.tool('reports.create',{trip_id:trip.id,name:city+' · '+day}).report;
  const ref = {report_id:report.id,report_revision:1};
  for (const [category,amount_cents,merchant] of [['rail',fare,'Bay commuter rail'],['meals',lunch,city+' Market Café']]) {
    f.tool('lines.create',{report_id:report.id,merchant,category,date:day,amount_cents,
      payment_type:category==='rail'?'personal_card':'cash',purpose,purpose_source_ref:source_ref,attendees:category==='meals'?[scene.employee_name]:[]});
  }
  f.tool('reports.submit',{id:report.id});
  f.event('review_recorded',{...ref,decision:'approved',reason:purpose+' expenses verified against the visit brief.',source_ref:'approval-'+day},at(3));
  f.event('payment_recorded',{...ref,payment_id:'reimbursement-'+day,status:'paid',amount_cents:fare+lunch,source_ref:'payroll-'+day},at(7));
}
const d = f.data;
for (const group of groups) d[group].unshift(...scene[group]);
const json = value => JSON.stringify(value,null,2)+'\n';
const output = name => path.resolve(__dirname,'../fixtures/'+name+'.json');
fs.writeFileSync(output('evaluation'),json(d));
const key = value => value.length===10 ? value : new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date(value));
const dates = new Set();
const months = Array.from({length:24},(_,i)=>new Date(Date.UTC(2025,i,1)).toISOString().slice(0,7));
const sources = {};
for (const [kind,rows,field] of [['expenses',d.lines,'date'],['reviews',d.reviews,'at'],['reimbursements',d.payments,'history.at']]) {
  const daily = {};
  for (const row of rows) {
    const day = key(kind==='reimbursements'?row.history.at(-1).at:row[field]);
    if(!months.includes(day.slice(0,7))) throw Error(day);
    (daily[day]??=[]).push(row.id); dates.add(day);
  }
  sources[kind]={field,count:rows.length,dates:Object.keys(daily).length,daily};
}
const monthly = months.map(month=>({month,...Object.fromEntries(Object.entries(sources).map(([kind,{daily}])=>
  [kind,Object.entries(daily).filter(([day])=>day.startsWith(month)).reduce((n,[,ids])=>n+ids.length,0)]))}));
fs.writeFileSync(output('history'),json({zone,clock:'2027-01-01T00:00:00-08:00',source:'evaluation.json',
  sha256:crypto.createHash('sha256').update(json(d)).digest('hex'),synthetic_fraction:1,
  distinct_dates:dates.size,first:[...dates].sort()[0],last:[...dates].sort().at(-1),
  gaps:monthly.filter(m=>!m.expenses&&!m.reviews&&!m.reimbursements).map(m=>m.month),monthly,sources}));
