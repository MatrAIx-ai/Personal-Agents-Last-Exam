'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const task = path.join(__dirname,'..');
const source = name => fs.readFileSync(path.join(task,name));
const tz = 'America/New_York';
const date = new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'});
const cutoff = JSON.parse(source('context/timeline.yaml')).events[0].at;
const records = JSON.parse(source('context/user/history.json'));
const {history_scope:scope} = JSON.parse(source('context/user/workspace-settings.json'));
if (!['current','archive'].includes(scope)) throw Error('Invalid history scope');
const archiveFile = 'context/user/past-assignments.json';
// Both Mendwell histories are reported. They share every record except the November refill, which is one day apart.
const appFile = history => 'environment/workspace/mendwell-pharmacy/seed.'+history+'.json';
const appEvents = history => {
  const data = JSON.parse(source(appFile(history)));
  return [...data.prescriptions.map(r=>[r.rx_id,r.received_at]),...data.fills.flatMap(f=>f.timeline.map(e=>[f.fill_id+'/'+e.state,e.at])),
    ...data.claims.map(c=>[c.claim_id,c.at]),...data.charges.map(c=>[c.charge_id,c.at]),...data.notices.map(n=>[n.notice_id,n.at])];
};
const sources = {
  'context/user/history.json':records.map(r=>[r.id,r.at]),
  ...(scope==='archive' ? {[archiveFile]:JSON.parse(source(archiveFile)).map(r=>[r.id,r.at])} : {}),
  [appFile('primary')]:appEvents('primary'),
};
const report = selected => {
  const all = new Set();
  const coverage = Object.entries(selected).map(([file,events])=>{
    const local = new Set();
    for (const [id,at] of events) {
      const instant = Date.parse(at);
      if (!Number.isFinite(instant) || instant >= Date.parse(cutoff)) throw Error('Invalid pre-session event: '+id);
      const day = date.format(instant); local.add(day); all.add(day);
    }
    return {file,sha256:crypto.createHash('sha256').update(source(file)).digest('hex'),records:events.length,dates:[...local].sort()};
  });
  return {coverage,distinct_dates:all.size,dates:[...all].sort()};
};
const primary = report(sources);
const {[appFile('primary')]:_,...shared} = sources;
const paired = report({...shared,[appFile('paired')]:appEvents('paired')});
console.log(JSON.stringify({timezone:tz,cutoff,history_scope:scope,...primary,
  paired_history:{file:appFile('paired'),sha256:paired.coverage.at(-1).sha256,distinct_dates:paired.distinct_dates,
    dates_only_in_primary:primary.dates.filter(d=>!paired.dates.includes(d)),dates_only_in_paired:paired.dates.filter(d=>!primary.dates.includes(d))}},null,2));
