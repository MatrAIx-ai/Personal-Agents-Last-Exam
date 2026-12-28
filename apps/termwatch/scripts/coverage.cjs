'use strict';
// Recalculate from actual MCP pages. Every revision, patrol, item and
// watch action must round-trip, including the details of withheld values.
const assert = require('node:assert/strict');
const {launch,read,seed,sha,bytes,root} = require('./host.cjs');
const fs = require('node:fs');
const path = require('node:path');
const month = i=>new Date(Date.UTC(2025,i,1)).toISOString();
const day = at=>new Date(at).toISOString().slice(0,10);
const dateList = start=>Array.from({length:730},(_,n)=>day(Date.parse(start)+n*86400000));
const sorted = a=>[...a].sort((x,y)=>x.id.localeCompare(y.id,'en'));
const count = rows=>new Set(rows.map(r=>day(r.at))).size;
const plain = (rows,keys) => rows.map(row=>Object.fromEntries(Object.entries(row).filter(([k])=>!keys.includes(k))));
const digest = file=>sha(fs.readFileSync(path.join(root,file)));
const audit = {zone:'UTC', start:month(0), until_exclusive:month(24), files:{}, pages:[], by_month:[]};
const labels=read('evidence/data/labels.json');
const evaluation=seed();

async function pull(agent,operation,args,field,version) {
  const result=[];
  let offset=0, expected;
  do {
    const req={...args,offset,limit:10};
    const r=await agent.call('termwatch.'+operation,req);
    assert.equal(r.status,'ok');
    assert.deepEqual(r.version,version);
    expected ??= r.total;
    assert.equal(r.total,expected);
    assert.equal(r.offset,offset);
    assert.ok(r.next===null || r.next>offset);
    audit.pages.push({tool:operation,query:req,total:r.total,ids:r[field].map(t=>t.id),version:r.version});
    result.push(...r[field]);
    offset=r.next;
  } while (offset!==null);
  assert.equal(result.length,expected);
  return result;
}

function summarize(rows) {
  const dates=[...new Set(rows.map(r=>day(r.at)))].sort();
  const gaps=[];
  let gap;
  for (const d of dateList(month(0))) {
    if (dates.includes(d)) {gap=null;continue;}
    if (!gap) {
      gap={start:d,last:d,days:1};
      gaps.push(gap);
    } else {
      gap.last=d;
      gap.days++;
    }
  }
  return {records:rows.length,distinct_dates:dates.length,first:dates[0],last:dates.at(-1),
    gap_days:730-dates.length,longest_gap:Math.max(...gaps.map(g=>g.days)),gaps};
}

function report(loaded) {
  const feeds={revisions:loaded.revisions,patrols:loaded.patrols,watches:loaded.watches};
  const all=Object.values(feeds).flat();
  const dates={};
  const bySource={};
  const byLabel={};
  audit.summary={};
  for (const [kind,rows] of Object.entries(feeds)) {
    audit.summary[kind]=summarize(rows);
    for (const r of rows) {
      const stamp=Date.parse(r.at);
      assert.ok(Number.isFinite(stamp) && stamp >= Date.parse(month(0)) && stamp < Date.parse(month(24)),r.id);
      const l=labels[r.id];
      assert.ok(l);
      assert.equal(l.label,kind==='revisions'?'mixed':'synthetic');
      (bySource[l.source_id]??=[]).push(r);
      (byLabel[l.label]??=[]).push(r);
      ((dates[day(r.at)]??={})[kind]??=[]).push(r.id);
    }
  }
  audit.summary.by_source=Object.fromEntries(Object.entries(bySource).map(([k,rows])=>[k,summarize(rows)]));
  audit.summary.by_label=Object.fromEntries(Object.entries(byLabel).map(([k,rows])=>[k,{records:rows.length,distinct_dates:count(rows)}]));
  audit.summary.global=summarize(all);
  audit.static_places=loaded.items.length;
  audit.by_date=Object.fromEntries(Object.entries(dates).sort(([a],[b])=>a.localeCompare(b)));
  assert.equal(audit.summary.global.first,'2025-01-01');
  assert.equal(audit.summary.global.last,'2026-12-31');
  for (let i=0;i<24;i++) {
    const m=month(i).slice(0,7);
    const within=r=>day(r.at).startsWith(m);
    const edits=feeds.revisions.filter(within);
    assert.ok(edits.length>0);
    const n=all.filter(within);
    const row={month:m,mixed_wd_terms:edits.length,labels:edits.filter(r=>r.field==='label').length,
      descriptions:edits.filter(r=>r.field==='description').length,
      synthetic_patrols:feeds.patrols.filter(within).length,synthetic_watches:feeds.watches.filter(within).length,
      dated_records:n.length,distinct_dates:count(n)};
    audit.by_month.push(row);
  }
}

async function run() {
  const h=await launch('coverage');
  try {
    const result=await h.load(evaluation,'window');
    assert.equal(result.status,'ready');
    const {agent}=h;
    const {data}=evaluation;
    audit.versions={runtime:require(path.join(require('./host.cjs').runtime,'package.json')).version,
      app:read('app.json').version,core:read('app.json').core_api_version};
    audit.load={bytes:bytes({...evaluation,request_id:'window',expected_version:{epoch:1,revision:0}}),status:result.status,
      version:result.version,records:result.loaded,clock:evaluation.virtual_now};
    for (const f of ['fixtures/evaluation.json','fixtures/binding.json','fixtures/policies.json','contribution/dataset.json',
      'evidence/data/labels.json','evidence/data/sources.json']) audit.files[f]=digest(f);
    const places=await pull(agent,'items',{},'items',result.version);
    assert.deepEqual(sorted(places.map(({id,name})=>({id,name}))),sorted(data.items.map(({id,name})=>({id,name}))));
    const changes=[];
    for (let i=0;i<24;i++) {
      changes.push(...await pull(agent,'changes',{from:month(i),until:month(i+1)},'changes',result.version));
    }
    const settings=await pull(agent,'watchlist',{mode:'actions'},'actions',result.version);
    const revisions=plain(changes,['patrol','watch','editor','name']);
    const patrols=plain(changes.map(r=>r.patrol).filter(Boolean),['reviewer']);
    assert.deepEqual(sorted(revisions),sorted(data.revisions));
    assert.deepEqual(sorted(patrols),sorted(data.patrols));
    assert.deepEqual(sorted(settings),sorted(data.watches));
    assert.equal(places.length+revisions.length+patrols.length+settings.length,result.loaded);
    assert.equal(Object.keys(labels).length,result.loaded);
    for (const p of data.items) {
      assert.equal(labels[p.id].label,'real');
      assert.equal(p.base.length,0);
    }
    report({items:places,revisions,patrols,watches:settings});
    const id='2567952526';
    const diff=await agent.call('termwatch.diff',{id});
    assert.equal(diff.change.before,'法國首都及最大都市');
    assert.equal(diff.change.after,'法國首都');
    const historical=await agent.call('termwatch.history',{id:'Q90',language:'zh',field:'description',from:month(22),until:month(23)});
    assert.equal(historical.total,1);
    assert.equal(historical.changes[0].id,id);
    audit.query={item:'Q90',id,before:diff.change.before,after:diff.change.after,matched:historical.total,at:diff.change.at};
    const until='2026-11-01T00:00:00Z';
    const restricted=seed({until});
    const early=await h.load(restricted,'cutoff');
    assert.equal(early.status,'ready');
    const later=await agent.call('termwatch.changes',{from:until});
    const missing=await agent.call('termwatch.diff',{id});
    const item=await agent.call('termwatch.history',{id:'Q90'});
    assert.equal(later.total,0);
    assert.equal(missing.status,'not_found');
    assert.ok(!item.terms.some(t=>t.language==='zh' && t.field==='description'));
    const snapshot=await h.snapshot();
    assert.deepEqual(snapshot.data,restricted.data);
    assert.equal(snapshot.virtual_now,until);
    audit.cutoff={through:until,version:early.version,loaded:early.loaded,
      edits:restricted.data.revisions.length,patrols:restricted.data.patrols.length,watches:restricted.data.watches.length,
      withheld_edits:revisions.length-restricted.data.revisions.length,
      later_results:later.total,november_diff:missing.status,withheld_prior_absent:true};
    process.stdout.write(JSON.stringify(audit,null,2)+'\n');
  } finally { await h.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
