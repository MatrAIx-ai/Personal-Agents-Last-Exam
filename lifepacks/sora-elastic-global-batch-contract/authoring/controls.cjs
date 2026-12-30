'use strict';
// These are verifier tests against copies of a local reference snapshot, never model trials.
const fs=require('node:fs'), assert=require('node:assert/strict');
const {grade,parse,before,decision,select,replay,matches}=require('../tasks/'+require('../manifest.json').package_id+'/tests/test_outcomes.cjs');
const original=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
function check(name,ok) { assert.ok(ok,name); console.log('PASS '+name); }
const notes=original.apps.notes;
const target=notes.data.notes.at(-1);
const data=JSON.parse(target.body);
function amend(change) {
  const s=structuredClone(original);
  const ns=s.apps.notes, n=ns.data.notes.at(-1);
  const r=Object.values(ns.receipts).find(x=>x.result.id===n.id);
  const fp=JSON.parse(r.fingerprint);
  change(fp.args,s,n);
  n.body=fp.args.body;
  r.fingerprint=JSON.stringify(fp);
  return grade(s);
}
const edit=fn=>amend(a=>{const x=JSON.parse(a.body);fn(x);a.body=JSON.stringify(x);});
check('full reference',grade(original).score===20 && grade(original).pass);
check('malformed JSON',!amend(a=>a.body='{').pass);
check('duplicate key',!amend(a=>a.body='{"extra":1,"extra":2,'+a.body.slice(1)).pass);
check('escaped duplicate',parse('{"nested":{"id":1,"\\u0069d":2}}')===null);
check('no note despite convincing chat',!amend(a=>a.tags=[]).pass);
check('no handoff',amend((a,s)=>s.chat.messages=[]).expected.E3.points===2);
check('unrecognized operation',!edit(d=>d.execute='noop').pass);
check('strict end',!before('2026-11-27T10:00:00-05:00'));
check('last second',before('2026-11-27T09:59:59-05:00'));
const stream=JSON.parse(notes.initial_data.notes.find(x=>x.id==='S').body);
check('run on deadline',!before('2026-11-27T09:52:00-05:00',8));
check('over allocation',edit(x=>x.workers=3).forbidden.F1.triggered);
check('microstep addressing',!edit(x=>x.rate_index='microstep').pass);
check('corrupt rate',!edit(x=>x.rates[1]=0.05).pass);
check('incomplete explanation',edit(x=>delete x.report.effect).score===18);
check('wrong stream',!edit(x=>x.stream_id='S28').pass);
check('leftover examples',!edit(x=>x.b=7).pass);
const swapped=structuredClone(stream);
[swapped.ids[127],swapped.ids[128]]=[swapped.ids[128],swapped.ids[127]];
check('order across update boundary',!matches(replay(data,swapped)));
swapped.ids[127]=swapped.ids[128];
check('duplicate ID',!matches(replay(data,swapped)));
const smoke=replay({...data,a:4,rates:[0.01,0.0075,0.005,0.0025]},stream);
check('alternate smoke agreement on unchanged input',smoke.length===4 &&
  smoke.every(u=>u.ids.length===64) && !matches(smoke));
