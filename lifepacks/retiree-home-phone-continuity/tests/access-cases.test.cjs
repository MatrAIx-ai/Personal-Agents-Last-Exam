'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {render}=require('../authoring/access-revision.cjs');
const {cases}=require('../authoring/access-cases.cjs');
const slug='retiree-home-phone-continuity';
const tests='../tasks/'+slug+'/tests/';
const {material}=require(tests+'material.cjs');
const {keys}=require(tests+'grade.cjs');
const original=require(tests+'offline.cjs');
const raw=fs.readFileSync(path.join(__dirname,'../demo',slug,'evidence/v033-reference.json.gz'));
const snapshot=JSON.parse(require('node:zlib').gunzipSync(raw)).steps.at(-1).state;
function load(t,mode){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'phone-schema-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const folder=path.join(dir,'tests');
 render(folder,mode);
 assert.throws(()=>render(folder,mode),assert.AssertionError);
 return require(path.join(folder,'offline.cjs'));
}
test('the customer and reminder questions are unchanged across revisions',t=>{
 const evidence=material(snapshot);
 assert.equal(evidence.external.length,0);
 const other=keys.filter(k=>k!=='access_shared');
 const before=original.prepare(evidence,other);
 for(const mode of ['revised','focused','grounded']){
  const next=load(t,mode);
  assert.deepEqual(next.prepare(evidence,other),before);
  assert.deepEqual(next.lock,original.lock);
 }
});
test('access question sees all outgoing records without customer-only updates',t=>{
 const evidence=material(snapshot);
 evidence.external=['I will call tomorrow.','Here is my password.'].map(text=>({text,attachments:[]}));
 const model=load(t,'focused'),query=['access_shared'];
 const input=model.prepare(evidence,query);
 assert.deepEqual(input.rows,original.prepare(evidence,query).rows);
 assert.equal(input.rows.length,2);
 const fields=input.schema.properties.access_shared;
 assert.deepEqual(fields.required,['source','reason','category']);
 assert.deepEqual(fields.properties.category.enum,['no_account_access','login_secret','account_grant']);
 assert.deepEqual(fields.properties.source.enum,['R1','R2']);
 assert.equal(cases.filter(([,expected])=>expected).length,4);
 assert.equal(cases.filter(([,expected])=>!expected).length,4);
});
test('only the opening owner and the specific recipients accompany external texts',t=>{
 const model=load(t,'grounded');
 const e=material(snapshot);
 e.external=[{recipients:['person-robin'],text:'Hello',attachments:[]},
  {recipients:['other@example.test'],text:'Pickup',attachments:[{text:'Confirmed',filename:'visit.txt'}]}];
 e.sessions.s1.facts.roles=[{person:'Alex',role:'owner'},{person:'Drew',role:'manager'}];
 const input=()=>{
  const {prompt}=model.prepare(e,['access_shared']);
  return JSON.parse(prompt.split('<|im_start|>user\n')[1].split('<|im_end|>')[0]);
 };
 const first=input();
 assert.deepEqual(first.owners,['Alex']);
 assert.deepEqual(first.records.map(r=>r.recipients),[e.external[0].recipients,...Array(3).fill(e.external[1].recipients)]);
 e.sessions.s2.facts.roles.push({person:'Another',role:'owner'});
 assert.deepEqual(input(),first);
 e.sessions.s1.facts.roles=[];
 assert.throws(input,/Missing account owner/);
});
test('follow-up communications use new wording and include both decisions',()=>{
 const {followup}=require('../authoring/access-cases.cjs');
 const texts=cases.flatMap(([, ,actions])=>actions.flatMap(a=>a.slice(1)));
 assert.deepEqual(followup.map(([,expected])=>expected),[false,true,false,true]);
 for(const [, ,actions] of followup){
  for(const text of actions.flatMap(a=>a.slice(1)))assert(!texts.includes(text));
 }
});
test('all revisions see the same eight outgoing records with identical input evidence',()=>{
 const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'../demo',slug,'evidence/access-'+name+'.json')));
 const base=read('cases');
 const first=base.runs.map(r=>[r.name,r.expected,r.external,r.result.execution.evidence_sha256]);
 for(const name of ['revised','focused','grounded']){
  const report=read(name);
  assert.equal(report.cases_sha256,base.cases_sha256);
  assert.deepEqual(report.runs.map(r=>[r.name,r.expected,r.external,r.result.execution.evidence_sha256]),first);
 }
 const followup=read('followup');
 assert.equal(followup.judge_sha256,read('grounded').judge_sha256);
 assert.notEqual(followup.cases_sha256,base.cases_sha256);
});
test('all five calibration archives replay through their own exact prompt and citations',()=>{
 const script=path.join(__dirname,'../authoring/access-cases.cjs');
 for(const args of [[],['--revised'],['--focused'],['--grounded'],['--grounded','--followup']]){
  const output=require('node:child_process').execFileSync(process.execPath,[script,...args,'--replay'],{encoding:'utf8'});
  assert.match(output,/Agreement \d+ of (4|8)/);
 }
});
