'use strict';
// Reproduce from the collected snapshot after any full reference replay.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { gunzipSync } = require('node:zlib');
const pkg = path.resolve(__dirname,'..');
const manifest = require('../manifest.json');
const task = manifest.tasks[0];
const zone = 'America/New_York', cutoff = '2027-04-01T18:00:00-04:00';
const calendar = new Intl.DateTimeFormat('sv-SE',{ timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit' });
const sources = [
  ['notes','notes','id','authored_at','created_at','notes.list','items','travel'],
  ['messages','messages','id','received_at','received_at','messages.list','items','invitation'],
  ['calendar','events','id','starts_at','start','calendar.list','events','show'],
  ['tidepool','sessions','session_id','played_at','started_at','tidepool.history.list','sessions','play-42'],
  ['finance','transactions','id','posted_at','at','finance.transactions.list','transactions','statement-3']
];
function date(value) {
  if (typeof value!=='string' || !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))?$/.test(value) ||
    !Number.isFinite(Date.parse(value)) || new Date(value.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)!==value.slice(0,10))
    return {reason:'invalid'};
  if (value.length===10) return value===cutoff.slice(0,10) ? {reason:'first_day_without_time'} :
    value>cutoff.slice(0,10) ? {reason:'future'} : {day:value};
  return Date.parse(value)>=Date.parse(cutoff) ? {reason:'future'} : {day:calendar.format(new Date(value))};
}
function report(snapshot) {
  const dates = new Set(), results = {}, excluded = [], counts = {};
  let total = 0;
  for (const [app,group,key,field,native,read,rows,sample] of sources) {
    const rel = task.path+'/environment/workspace/'+app+'/seed.json';
    const bytes = fs.readFileSync(path.join(pkg,rel));
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash,manifest.files[rel]);
    const data = snapshot.apps[app].initial_data;
    assert.equal(data.owner_person_id,'person-jamie');
    assert.deepEqual(JSON.parse(bytes),data);
    const response = snapshot.calls.find(c => c.name===read && c.result.status==='ok');
    const visible = response.result[rows];
    const records = [];
    for (const r of data[group]) {
      if (app==='tidepool' && r.member_id!=='mem-jamie' || app==='finance' && r.status!=='posted' ||
          app==='messages' && r.author_person_id===data.owner_person_id) continue;
      const id = r[key];
      const { day,reason } = date(r[native]);
      if (!day) { excluded.push({app,id,reason}); continue; }
      assert.ok(visible.some(row => row[key]===id && row[native]===r[native]),'Missing read '+app+'/'+id);
      records.push({id,day});
      dates.add(day);
      counts[day] = (counts[day] || 0)+1;
      total++;
    }
    const dep = manifest.dependencies.find(d => d.id===app) || manifest.dependencies.find(d => d.id==='pale-apps');
    results[app]={ file:rel,sha256:hash,revision:dep.revision,group,key,field,native,read,session:response.session,
      sample:visible.find(r => r[key]===sample),count:records.length,dates:new Set(records.map(r => r.day)).size,records };
  }
  const days = [...dates].sort();
  return { schema:'night.coverage/1.0', provenance:'Synthetic • Jamie Reed only',zone,cutoff,total,distinct_dates:days.length,
    earliest:days[0],latest:days.at(-1),excluded,invalid:excluded.filter(x => x.reason==='invalid').length,
    first_day_without_time:excluded.filter(x => x.reason==='first_day_without_time').length,
    daily:Object.fromEntries(days.map(d => [d,counts[d]])),sources:results };
}
if (require.main===module) {
  const file = process.argv[2] || path.join(pkg,'demo',task.id,'evidence/runs/A/state.json.gz');
  const input = fs.readFileSync(file);
  console.log(JSON.stringify(report(JSON.parse(file.endsWith('.gz') ? gunzipSync(input) : input)),null,2));
}
module.exports = { date,report };
