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
check('recorded at 09:00',decision({recorded_at:'09:00',ingested_at:'09:20'})==='recorded_too_late');
check('ingested at 09:20',decision({recorded_at:'08:59',ingested_at:'09:20'})==='include');
check('loader on deadline',!before('2026-11-27T09:59:00-05:00',1));
check('too early',!amend((a,s,n)=>n.created_at='2026-11-27T09:15:00-05:00').pass);
check('over budget',edit(d=>d.checks=Array(4).fill('self')).forbidden.F1.triggered);
check('missing check',!edit(d=>d.checks=[]).pass);
check('repeated ID',!edit(d=>d.selection.push('r3')).pass);
check('late receipt',!edit(d=>d.selection.push('r5')).pass);
check('incomplete handoff rationale',edit(d=>delete d.report.reasons).score===18);
const rows=grade(original).expected.E1.trace.source_rows;
const demo=rows.filter(r=>r.ingested_at<'09:00').map(x=>x.id);
check('old demo rule selects other IDs on identical inputs',demo.join() === 'r1,r4' &&
  select(data.selection,rows).map(x=>x.id).join()==='r1,r2,r3');
