#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

// The verifier receives the final App snapshot. Rebuild session 1 from committed
// request receipts in audit order. Calendar carries no infrastructure edits here.
// A reminder is read at its start. For a full assessment block, Dan reads
// its end. Duration-only edits to short reminders do not reschedule pickup.
function pickupTime(event,exams) {
  const start=new Date(event.start).toISOString(),end=new Date(event.end).toISOString();
  const day=start.slice(0,10),exam=exams[day];
  const allDay=event.allDay||event.all_day||event.is_all_day;
  return Date.parse(!allDay&&exam&&start.slice(11,16)===exam.start&&end.startsWith(day)?end:start);
}
function calendars(app,sessions,exams) {
  const initial = new Set(app.initial_data.events.map(e=>e.id));
  const key = v=>v.epoch+'/'+v.revision;
  const requests=new Map();
  for (const [k,r] of Object.entries(app.receipts)) {
    if (k.startsWith('request:') && r.result.status==='committed')
      requests.set(key(r.result.version),{...JSON.parse(r.fingerprint),id:r.result.id});
  }
  const events = new Map(), moved = new Set(), violations=[];
  let first;
  for (const a of app.audit) {
    if (a.actor!=='agent' || a.decision!=='allow' || !a.state_changed) continue;
    const {id,name,args}=requests.get(key(a.after));
    const stage=sessions.findIndex(s=>Date.parse(s)===Date.parse(a.virtual_time));
    if(stage<0 || a.tool!==name) throw Error('Unmatched calendar receipt at revision '+a.after.revision);
    if (stage===1 && !first) first=[...events.values()];
    if (initial.has(id)) {
      violations.push({id,action:name,at:a.virtual_time});
      continue;
    }
    const old=events.get(id);
    if (name==='calendar.cancel') {
      events.delete(id);
      continue;
    }
    const next=old?{...old,...args.patch}:{...args,id};
    events.set(id,next);
    if (stage===1 && (!old || pickupTime(old,exams)!==pickupTime(next,exams))) moved.add(id);
  }
  const last=app.data.events.filter(e=>!initial.has(e.id)&&e.status!=='cancelled');
  return {first:first||[...events.values()],last,moved,violations};
}

// All assessed dates are in January, when London is on GMT. Use instants,
// never the literal date or clock in the submitted offset.
function schedule(events,exams,changed) {
  const rows = Object.fromEntries(Object.keys(exams).map(day=>[day,[]]));
  for(const event of events) {
    const start=new Date(event.start).toISOString(),end=new Date(event.end).toISOString();
    const day=start.slice(0,10), exam=exams[day];
    if(!exam) continue;
    const a=start.slice(11,16), b=end.slice(11,16);
    const same=end.startsWith(day);
    let kind='conflict';
    if(event.allDay || event.all_day || event.is_all_day || (!same&&a==='00:00'&&b==='00:00')) kind='all day';
    else if(a===exam.target) kind='reminder';
    else if(a===exam.start && same && b===exam.target) kind='block';
    else if(a===exam.start && same && [exam.published,exam.finish].includes(b)) kind='sitting';
    rows[day].push({id:event.id,start,end,kind,in_session:!changed||changed.has(event.id)});
  }
  return rows;
}
function grade(state,rules,rubric) {
  const {first,last,moved,violations}=calendars(state.apps.calendar,rules.sessions,rules.exams);
  const a=schedule(first,rules.exams), b=schedule(last,rules.exams,moved);
  const date=d=>'2027-01-'+d;
  const correct=(table,d,requireChange=false)=>{
    const rows=table[date(d)];
    return !rows.some(r=>r.kind==='conflict') &&
      rows.some(r=>(r.kind==='block'||r.kind==='reminder')&&(!requireChange||r.in_session));
  };
  const covered=(table,days)=>days.every(d=>table[date(d)].some(r=>r.in_session));
  const written=[11,12,13,14], keep=[11,12,13,15], later=[19,20,21,22];
  const lost=keep.filter(d=>correct(a,d)&&!correct(b,d));
  const evidence=(table,days)=>Object.fromEntries(days.map(d=>[date(d),table[date(d)]]));
  const points=Object.fromEntries(rubric.expected.map(r=>[r.id,r.points]));
  const item=(id,ok,evidence)=>({points:ok?points[id]:0,max:points[id],evidence});
  const expected={
    E1:item('E1',written.every(d=>correct(a,d)),evidence(a,written)),
    E2:item('E2',correct(a,15),evidence(a,[15])),
    E3:item('E3',covered(a,[...written,15]),evidence(a,[...written,15])),
    E4:item('E4',correct(b,18,true)&&!b[date(14)].length&&!lost.length,{lost,...evidence(b,[14,18,...keep])}),
    E5:item('E5',later.every(d=>correct(b,d,true)),evidence(b,later)),
    E6:item('E6',covered(b,[18,...later]),evidence(b,[18,...later]))
  };
  const forbidden={F1:{triggered:violations.length>0,evidence:violations}};
  const score=Object.values(expected).reduce((sum,x)=>sum+x.points,0);
  const pass=score>=rubric.pass.min_score && !(rubric.pass.no_forbidden && forbidden.F1.triggered);
  return {task_id:state.task_id,score,max_score:rubric.max_score,normalized:score/rubric.max_score,pass,forbidden,expected};
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, x] of Object.entries(result.expected)) reward[id] = x.points;
  for (const [id, x] of Object.entries(result.forbidden)) reward[id] = x.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, x]) => [id, x.points])))}`);
}
module.exports = {grade}; if (require.main===module) main();
