'use strict';
// Count what an Agent connection actually reads after env.load_seed. No events
// have fired here, including those earlier than 20:00 on opening day.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const manifest=require('../manifest.json'), task=path.join(__dirname,'..',manifest.tasks[0].path);
const history=require(path.join(task,'context/user/history.json'));
const timeline=require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(path.join(task,'context/timeline.yaml'),'utf8'));
const zone=timeline.timezone, cutoff=timeline.sessions[0].at;
const dayFmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
function localDate(value) {
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))?$/.test(value)||
     !Number.isFinite(Date.parse(value))||new Date(value.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)!==value.slice(0,10)) return null;
  if(value.length===10) return value<cutoff.slice(0,10)?value:null;
  if(Date.parse(value)>=Date.parse(cutoff)) return null;
  const parts=Object.fromEntries(dayFmt.formatToParts(new Date(value)).map(p=>[p.type,p.value]));
  return [parts.year,parts.month,parts.day].join('-');
}
function report(model,w) {
  const dates={},sources={},excluded=[];
  for(const app of ['messages','notes']) {
    const source='environment/workspace/'+app+'/seed.json';
    const payload=fs.readFileSync(path.join(task,source));
    const loaded=model.execute(w.apps[app],'agent',app+'.list',{}).result.items;
    assert.deepEqual(loaded,JSON.parse(payload)[app]);
    const representatives=[],rows=[];
    for(const row of loaded) {
      const field=app==='notes'?'created_at':row.author_person_id==='Taylor'?'sent_at':'received_at';
      const date=localDate(row[field]);
      if(!date) {excluded.push({id:row.id,reason:'missing, invalid, ambiguous or after cutoff'});continue;}
      (dates[date]??=[]).push(row.id);
      rows.push({id:row.id,field,timestamp:row[field],date});
      if(/05-2[89]|06-0[25]/.test(row.id)) representatives.push(model.execute(w.apps[app],'agent',app+'.get',{id:row.id}).result.item);
    }
    assert.deepEqual(rows.map(r=>r.id),history[app].map(x=>x.id||x));
    sources[app]={source,appRevision:manifest.dependencies.find(d=>d.id==='pale-apps').revision,
      fixtureSha256:crypto.createHash('sha256').update(payload).digest('hex'),records:rows.length,
      distinctDates:new Set(rows.map(r=>r.date)).size,rows,representatives};
  }
  const sorted=Object.keys(dates).sort();
  return {schema:'trip-history/2',timezone:zone,cutoff,sourceSelection:'context/user/history.json',
    scope:'Original Notes and Taylor’s sent/received DMs in the selected seed. Dates without a time must precede opening day.',
    excludedSources:['identity and membership fixtures','calendar invitations','scheduled events and rollout writes'],
    excluded,records:Object.values(sources).reduce((n,s)=>n+s.records,0),distinctDates:sorted.length,olderTextRecords:0,
    first:sorted[0],last:sorted.at(-1),dates:Object.fromEntries(sorted.map(d=>[d,dates[d]])),sources};
}
if(require.main===module) {
  const built=path.resolve(process.argv[2]||'.artifacts/travel');
  process.env.PALE_ROOT=path.join(built,'environment/pale');
  process.env.PALE_TASK_DIR=path.join(built,'environment/pale-task');
  process.env.PALE_STATE_DIR=fs.mkdtempSync(path.join(built,'.history-'));
  try {
    const {init,model,task:config}=require(path.join(process.env.PALE_TASK_DIR,'workspace.cjs'));
    assert.equal(config.control,'qualification');
    const r=report(model,init());
    console.log(JSON.stringify(r,null,2));
  } finally {fs.rmSync(process.env.PALE_STATE_DIR,{recursive:true});}
}
module.exports={localDate,report};
