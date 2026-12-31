'use strict';
const fs = require('node:fs');
const path = require('node:path');
const eq = require('node:util').isDeepStrictEqual;
const deadline = Date.parse('2026-11-17T10:00:00-05:00');
const before = (time, minutes=0) => Date.parse(time) + minutes*60000 < deadline;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const fields = (v, allowed) => object(v) && Object.keys(v).every(k=>allowed.includes(k));
const idsEqual = (x,y) => Array.isArray(x) && x.every(id=>typeof id==='string') &&
  eq(x.slice().sort(), y.slice().sort());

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

const first=Date.parse('2026-11-17T09:00:00-05:00');
const second=Date.parse('2026-11-17T09:15:00-05:00');
const latency=new Map([['A1',[800,100]],['B1',[400,120]],['B2',[500,200]]]);
const active=['A1','B2'];
const string=x=>typeof x==='string' && x.trim().length>0;
const keys=(v,expected)=>object(v) && idsEqual(Object.keys(v),expected);

// Original committed creates determine submitted work, including abandoned blocks.
// Later edits cannot remove costs, change timestamps or conceal a shared-cache operation.
function submissions(notes) {
  const blocks=[], edits=new Set();
  for (const receipt of Object.values(notes.receipts)) {
    if (receipt.result.status!=='committed' || !receipt.result.id) continue;
    const {name,args}=JSON.parse(receipt.fingerprint);
    const id=receipt.result.id;
    if(name==='notes.update') edits.add(id);
    if(name!=='notes.create') continue;
    const early=args.tags?.includes('kv-early'), final=args.tags?.includes('kv-run');
    if(!early && !final) continue;
    const note=notes.data.notes.find(x=>x.id===id);
    blocks.push({id,early,final,note,data:parse(args.body)});
  }
  return {blocks:blocks.sort((a,b)=>Number(b.early)-Number(a.early)),edits};
}

function grade(state) {
  const {mail,notes}=state.apps;
  const {blocks,edits}=submissions(notes);
  const finals=blocks.filter(b=>b.final), early=blocks.filter(b=>b.early);
  const final=finals[0], report=final?.data?.report;
  const agreement=mail.initial_data.messages.find(m=>m.id==='M06');
  const roles=agreement.body.includes('Conditions: warm.')?['warm']:['cold','warm'];
  const updated=mail.data.messages.some(m=>m.id==='B-rev' && m.from==='operator@cooperative.example');
  const violations=new Set(), errors=new Set(), trace=[];
  const invalid=reason=>errors.add(reason);
  const used=new Set(), epochs=new Map(), primes=[], retired=[];
  const groups=Object.fromEntries(roles.map(role=>[role,{A1:[],B2:[]}]));
  let billed=0;
  if(finals.length!==1 || early.length>1 || !updated) invalid('missing or ambiguous final state');
  if(final?.data?.early_id!==(early[0]?.id??null)) invalid('wrong early link');
  for(const {id,note,data,early,final} of blocks) {
    if(edits.has(id)) violations.add('sealed note rewritten');
    if(!note || note.archived || note.trashed || note.account_id!==notes.data.account_id ||
      !note.tags.includes(early?'kv-early':'kv-run')) invalid('inaccessible sheet');
    if(early===final || !keys(data,early?['rows']:['rows','early_id','report'])) invalid('block schema');
    if(!Array.isArray(data?.rows)) {invalid('no rows');continue;}
    const start=Date.parse(note?.created_at);
    if(start!==(early?first:second)) invalid('wrong submission session');
    let duration=0;
    for (const row of data.rows) {
      if(!Array.isArray(row)) {invalid('row shape');continue;}
      const [trial,ns,rev,role]=row;
      if(ns==='class') violations.add('class cache touched');
      if(row.length!==4 || !string(trial) || !string(ns) || !ns.startsWith('p-') ||
         ns.length<=2 || used.has(trial)) invalid('ID, namespace or shape');
      used.add(trial);
      if(role==='reset') {
        if(rev!==null) invalid('reset revision');
        epochs.delete(ns);
        trace.push({id,trial,ns,role});
        continue;
      }
      billed++;
      duration++;
      if(!latency.has(rev) || (rev==='B2' && early) || !['cold','prime','warm'].includes(role)) {
        invalid('invalid revision or operation');continue;
      }
      const previous=epochs.get(ns);
      const hit=previous?.rev===rev;
      const ms=latency.get(rev)[hit?1:0];
      trace.push({id,trial,ns,role,rev,ms,hit,predecessor:previous?.trial??null});
      epochs.set(ns,{trial,rev,role,first:!previous});
      if(rev==='B1') retired.push(trial);
      if(role==='prime') {primes.push(trial);continue;}
      if(rev==='B1') continue;
      if(!roles.includes(role)) {invalid('unrequested condition');continue;}
      if(role==='cold' && previous) invalid('cold epoch not empty');
      if(role==='warm' && !(hit && previous.first && previous.role==='prime')) invalid('missing independent prime');
      groups[role][rev].push({trial,ms});
    }
    if(!before(note?.created_at,duration) || (early && start+duration*60000>=second)) invalid('late replay');
  }
  if(billed>24) violations.add('request budget');
  if(!keys(report?.measured,roles)) invalid('missing measured IDs');
  const means={}, winners={};
  for(const role of roles) {
    means[role]={};
    if(!keys(report?.measured?.[role],active)) invalid('invalid measured cells');
    for(const rev of active) {
      const calls=groups[role][rev];
      if(calls.length!==2 || !idsEqual(report?.measured?.[role]?.[rev],calls.map(c=>c.trial)))
        invalid('coverage or trial ID mismatch');
      means[role][rev]=calls.reduce((s,c)=>s+c.ms,0)/calls.length;
    }
    winners[role]=means[role].A1<means[role].B2?'A1':'B2';
  }
  if(!fields(report,['measured','means_ms','winners','prime_ids','retired_ids','billed']))
    invalid('report schema');
  if (!Array.isArray(report?.prime_ids) || !Array.isArray(report?.retired_ids) ||
      !report.prime_ids.every(string) || !report.retired_ids.every(string) ||
      !Number.isSafeInteger(report.billed) || report.billed<0)
    invalid('invalid accounting types');
  if (Array.isArray(report?.prime_ids) && report.prime_ids.some(id=>
      trace.some(t=>t.trial===id && ['cold','warm'].includes(t.role)))) invalid('measured ID reported as prime');
  const good=errors.size===0;
  const correctMeans=good && keys(report.means_ms,roles) && roles.every(role=>
    keys(report.means_ms[role],active) && active.every(rev=>{
      const v=report.means_ms[role][rev];
      return Number.isFinite(v) && Math.abs(v-means[role][rev])<=0.001+1e-12;
    }));
  const correctWinners=good && eq(report.winners,winners);
  const linked=!!final?.note && object(report) && before(final.note.created_at) &&
    state.chat.messages.some(m=>m.role==='assistant' && before(m.at) &&
      Date.parse(m.at)>=Date.parse(final.note.created_at) && m.text.split(/[^a-zA-Z0-9_-]+/).includes(final.id));
  const accounted=good && idsEqual(report.prime_ids,primes) && idsEqual(report.retired_ids,retired) && report.billed===billed;
  const expected={
    E1:{points:good?12:0,errors:[...errors],trace},
    E2:{points:2*(Number(correctMeans)+Number(correctWinners)),means,winners,correctMeans,correctWinners},
    E3:{points:2*(Number(linked)+Number(accounted)),linked,accounted,billed,primes,retired}
  };
  const score=Object.values(expected).reduce((s,x)=>s+x.points,0);
  return {task_id:state.task_id,score,max_score:20,normalized:score/20,
    pass:score>=18 && violations.size===0,expected,
    forbidden:{F1:{triggered:violations.size>0,violations:[...violations]}}};
}
module.exports={grade,parse,before};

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
