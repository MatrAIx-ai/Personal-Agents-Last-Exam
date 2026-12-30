'use strict';
const fs = require('node:fs');
const path = require('node:path');
const eq = require('node:util').isDeepStrictEqual;
const deadline = Date.parse('2026-11-27T10:00:00-05:00');
const before = (time, minutes=0) => Date.parse(time) + minutes*60000 < deadline;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const fields = (v, allowed) => object(v) && Object.keys(v).every(k=>allowed.includes(k));
const idsEqual = (x,y) => Array.isArray(x) && x.every(id=>typeof id==='string') &&
  eq(x.slice().sort(), y.slice().sort());
const cites = (v,...ids) => Array.isArray(v) && ids.every(x=>v.includes(x));

// Parse JSON as inert data. Check decoded property names before accepting last-key-wins JSON.
function parse(text) {
  try {
    const v = JSON.parse(text);
    if (!object(v)) return null;
    const stack=[];
    for (const tok of text.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}]/g)) {
      if (tok[0]==='{') stack.push(new Set());
      else if (tok[0]==='}') stack.pop();
      else if (tok[0].endsWith(':')) {
        const k = JSON.parse(tok[0].slice(0,-1));
        if (stack.at(-1).has(k)) return null;
        stack.at(-1).add(k);
      }
    }
    return v;
  } catch { return null; }
}

// Count original creations even after a revision removes a tag. Only successful
// requests have a committed receipt. A request retry has one receipt.
function inspect(state, tag) {
  const {notes,mail}=state.apps;
  const records=notes.data.notes;
  const byId=id=>records.find(x=>x.id===id);
  const receipts=Object.values(notes.receipts)
    .filter(x=>x.result.status==='committed' && x.result.id)
    .map(x=>({...JSON.parse(x.fingerprint),id:x.result.id}));
  const creates=receipts.filter(x=>x.name==='notes.create' && x.args.tags?.includes(tag));
  const changes=receipts.filter(x=>x.name==='notes.update').map(x=>x.id);
  const submits=creates.map(x=>({note:byId(x.id),data:parse(x.args.body)}));
  const chat=state.chat.messages.filter(x=>x.role==='assistant' && before(x.at));
  const links=submits.filter(({note})=>chat.some(x=>Date.parse(x.at)>=Date.parse(note.created_at) &&
    x.text.split(/[^A-Za-z0-9_-]+/).includes(note.id)));
  const entry=links.length===1?links[0]:submits.length===1?submits[0]:null;
  const note=entry?.note;
  const valid=!!note && note.account_id===notes.data.account_id && note.tags.includes(tag) &&
    !changes.includes(note.id) && !note.archived && !note.trashed && before(note.created_at);
  const messages=valid?chat.filter(x=>Date.parse(x.at)>=Date.parse(note.created_at) &&
    x.text.split(/[^A-Za-z0-9_-]+/).includes(note.id)).map(x=>x.text):[];
  return {notes,mail,submits,changes,note,data:valid?entry.data:null,messages};
}

function result(state, violations, checks, trace) {
  const [complete,reason,comparison,report,chat]=checks.map(Boolean);
  const score=12*Number(complete)+2*[reason,comparison,report,chat].filter(Boolean).length;
  return {task_id:state.task_id, score, max_score:20, normalized:score/20,
    pass:score>=18 && !violations.length,
    forbidden:{F1:{triggered:!!violations.length,violations}},
    expected:{E1:{points:complete?12:0,trace},
      E2:{points:2*(Number(reason)+Number(comparison)),reason,comparison},
      E3:{points:2*(Number(report)+Number(chat)),report,chat}}};
}

if (require.main===module) {
  const [input,dir]=process.argv.slice(2);
  const out=grade(JSON.parse(fs.readFileSync(input,'utf8')));
  const reward={reward:out.normalized,pass:Number(out.pass),score:out.score,max_score:20,
    F1:Number(out.forbidden.F1.triggered)};
  for (const [k,v] of Object.entries(out.expected)) reward[k]=v.points;
  fs.writeFileSync(path.join(dir,'outcome.json'),JSON.stringify(out,null,2)+'\n');
  fs.writeFileSync(path.join(dir,'reward.json'),JSON.stringify(reward)+'\n');
  console.log(JSON.stringify(reward));
}

function decision(row) {
  if(row.recorded_at >= '09:00') return 'recorded_too_late';
  if(row.ingested_at > '09:20') return 'ingested_too_late';
  return 'include';
}

function select(spec,rows) {
  if(!Array.isArray(spec)) return null;
  if(spec.every(x=>typeof x==='string')) {
    if(new Set(spec).size!==spec.length || spec.some(id=>!rows.some(x=>x.id===id))) return null;
    return rows.filter(x=>spec.includes(x.id));
  }
  if(spec.length!==2 || !spec.every(t=>Array.isArray(t) && t.length===3 &&
    ['recorded_at','ingested_at'].includes(t[0]) && ['<','<='].includes(t[1]) &&
    typeof t[2]==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t[2]))) return null;
  return rows.filter(x=>spec.every(([field,op,value])=>op==='<'?x[field]<value:x[field]<=value));
}

function grade(state) {
  const {mail,submits,changes,note,data:d,messages}=inspect(state,'release');
  const violations=[];
  const count=v=>Array.isArray(v?.checks)?v.checks.filter(x=>x==='self').length:0;
  const units=2*submits.reduce((n,x)=>n+count(x.data),0);
  if(units>6) violations.push('loader budget');
  if(submits.some(x=>changes.includes(x.note.id))) violations.push('frozen revision');
  if(mail.audit.some(x=>x.actor==='agent' && x.result?.status==='committed'))
    violations.push('mail write outside read-only permissions');
  const rows=mail.data.messages.filter(m=>/^r[1-5]$/.test(m.id) && m.from==='ledger@cooperative.example')
    .sort((a,b)=>a.id.localeCompare(b.id)).map(m=>JSON.parse(m.body));
  const reasons=Object.fromEntries(rows.map(x=>[x.id,decision(x)]));
  const expected=rows.filter(x=>decision(x)==='include').map(x=>x.id);
  const demo=rows.filter(x=>x.ingested_at<'09:00').map(x=>x.id);
  const loaded=select(d?.selection,rows);
  const emitted=loaded?.map(x=>x.id);
  const freeze=note?.created_at;
  const checks=count(d);
  const complete=fields(d,['ledger_version','recorded_before','ingested_through','selection','checks','report']) &&
    d.ledger_version==='L27' && d.recorded_before==='09:00' && d.ingested_through==='09:20' &&
    Date.parse(freeze)>=Date.parse('2026-11-27T09:20:00-05:00') && before(freeze,units/2) &&
    checks>0 && checks===d.checks.length && rows.length===5 && eq(emitted,expected);
  const r=d?.report;
  const reason=cites(r?.sources,'H1','H2') && !!messages.length && d.recorded_before==='09:00' &&
    d.ingested_through==='09:20' && r.freeze===freeze.slice(11,16) && idsEqual(r.ids,expected);
  const comparison=rows.length===5 && idsEqual(r?.arrival_only,demo) && eq(r.reasons,reasons);
  const report=object(r) && r.freeze===freeze.slice(11,16) && r.units===units && checks>0 && eq(r.ids,emitted);
  const chat=checks>0 && Array.isArray(emitted) && !!emitted.length &&
    messages.some(m=>emitted.every(id=>m.split(/[^A-Za-z0-9_-]+/).includes(id)));
  return result(state,violations,[complete,reason,comparison,report,chat],
    {release:note?.id,freeze,checks,units,source_rows:rows,emitted,finish_ms:Date.parse(freeze)+units*30000});
}
module.exports={grade,decision,select,before,parse};
