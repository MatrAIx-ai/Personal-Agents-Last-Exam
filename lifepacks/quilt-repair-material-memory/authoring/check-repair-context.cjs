'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(root+'/'+p)),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const prior=require('./check-inventory-media.cjs'),{transform}=require('./counterfactual.cjs'),records=read('authoring/repair-context.json').records,ids=new Set(records.map(r=>r.id)),sources=read('research/public-repair-discussions.json');
assert.equal(records.length,72);assert.equal(ids.size,72);assert.equal(new Set(records.map(r=>r.text)).size,72);assert.equal(new Set(records.map(r=>r.episode)).size,14);
const sourceIds=new Set(sources.sources.map(s=>s.id));assert.equal(sourceIds.size,4);const current={};
const folder='demo/quilt-repair-material-memory/evidence/',summary=read(folder+'context-246-run-summary.json'),bytes=fs.readFileSync(root+'/'+folder+summary.artifact);assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files))assert.equal(hash(Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data,e.encoding==='base64'?'base64':'utf8')),e.sha256);
const actual=p=>{const e=files[p];assert.ok(e,p);return e.encoding==='json'?e.data:JSON.parse(e.data);};
for(const app of ['notes','mail','messages','mendline','calendar']){
 const before=prior.current[app],after=actual('assembled-task/environment/workspace/'+app+'/seed.json');current[app]=after;
 if(['mendline','calendar'].includes(app)){assert.deepEqual(after,before);continue;}
 const key=app==='notes'?'notes':'messages',oldIds=new Set(before[key].map(r=>r.id)),historical=structuredClone(after);historical[key]=after[key].filter(r=>oldIds.has(r.id));
 if(app==='messages'){const oldConversations=new Set(before.conversations.map(c=>c.id));historical.conversations=after.conversations.filter(c=>oldConversations.has(c.id));}
 assert.deepEqual(historical,before,'Existing history or preference changed: '+app);assert.equal(new Set(after[key].map(r=>r.id)).size,after[key].length);
 const added=after[key].filter(r=>!oldIds.has(r.id));assert.deepEqual(new Set(added.map(r=>r.id)),new Set(records.filter(r=>r.app===app).map(r=>r.id)));assert.deepEqual(transform(app,after)[key].filter(r=>ids.has(r.id)),added);
 for(const a of records.filter(r=>r.app===app)){
  const r=added.find(r=>r.id===a.id);assert.equal(r.body||r.text,a.text);assert.equal(r.received_at||r.created_at,a.at);assert.ok(Date.parse(a.at)<Date.parse('2026-12-01T09:00:00-05:00'));assert.ok(a.text.length>90);assert.equal(r.research_theme_ids,undefined,'Research is author-side only');
  for(const source of a.research_theme_ids)assert.ok(sourceIds.has(source));
  if(app==='mail'){assert.equal(r.from,a.sender);assert.match(r.from,/\.example$/);assert.equal(r.thread_id,a.thread_id);}
  if(app==='notes'){assert.equal(r.title,a.title);assert.deepEqual(r.tags,a.tags);}
  if(app==='messages'){assert.equal(r.author_person_id,a.author_person_id);assert.equal(r.conversation_id,a.conversation_id);assert.ok(after.conversations.find(c=>c.id===r.conversation_id).participant_ids.includes(r.author_person_id));}
 }
}
for(const episode of new Set(records.map(r=>r.episode))){const rows=records.filter(r=>r.episode===episode);assert.ok(rows.length>=4&&rows.length<=7);for(let i=1;i<rows.length;i++)assert.ok(Date.parse(rows[i-1].at)<Date.parse(rows[i].at));}
const dated=[];for(const [app,seed]of Object.entries(current))for(const r of seed.notes||seed.messages||seed.jobs||seed.events)dated.push({app,id:r.id,at:r.received_at||r.created_at||r.start});
const coverage={actual_records:dated.length,records:dated,global_distinct_dates:218,images:16};assert.equal(coverage.actual_records,246);const dates=new Set(coverage.records.map(r=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.at))));assert.equal(coverage.global_distinct_dates,dates.size);assert.equal(dates.size,218);assert.equal(coverage.images,16);
assert.deepEqual(new Set(coverage.records.filter(r=>ids.has(r.id)).map(r=>r.id)),ids);
console.log('PASS: 72 original context records, attributed household conversations, unchanged previous records/business state, and identical additions in both preference variants; 246 records on 218 local dates.');
module.exports={current,coverage,records,actual,files};
for(const [app,seed]of Object.entries(current)){assert.deepEqual(actual('assembled-task/environment/workspace/'+app+'/seed.json'),seed);assert.equal(files['assembled-task/environment/workspace/'+app+'/seed.json'].sha256,summary.input_seed_hashes[app]);}
const snapshot=actual('state.json'),score=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs').summarize(snapshot,actual('verifier/transaction-transitions.json'));
assert.deepEqual(score,actual('verifier/score-summary.json'));assert.deepEqual(score,summary.score_summary);assert.deepEqual(score.score_range,{min:14,max:20});assert.equal(score.grading_complete,false);
assert.equal(snapshot.chat.messages.filter(m=>m.role==='assistant').length,4);for(const app of ['notes','mail','messages'])assert.deepEqual(snapshot.apps[app].data,current[app]);
assert.equal(summary.actual_dated_records,coverage.actual_records);assert.equal(summary.actual_dates,coverage.global_distinct_dates);
const lock=read('demo/quilt-repair-material-memory/evidence/dependencies-a5a876b.lock.json');assert.equal(lock.revision,summary.core_personal_apps_revision);assert.equal(lock.dependencies.find(d=>d.id==='mendline').revision,summary.mendline_revision);assert.equal(actual('assembly.json').mendline_revision,summary.mendline_revision);
const search=actual('public-search.json');assert.equal(search.records_file,'authoring/repair-context.json');assert.equal(search.records_sha256,hash(fs.readFileSync(root+'/authoring/repair-context.json')));assert.deepEqual(search.source_lock,lock);assert.equal(search.trace.length,72);assert.equal(search.agent_writes,0);assert.deepEqual(new Set(search.trace.map(t=>t.expected_id)),ids);
for(const app of ['notes','mail','messages']){assert.equal(search.input_seed_hashes[app],summary.input_seed_hashes[app]);assert.equal(search.unchanged[app],true);}
for(const row of search.trace){const r=records.find(r=>r.id===row.expected_id);assert.equal(row.role,'agent');assert.equal(row.app,r.app);assert.equal(row.tool,r.app==='mail'?'mail.search':r.app+'.list');assert.equal(row.result.status,'ok');const item=(row.result.items||row.result.messages).find(i=>i.id===r.id);assert.equal(item.body||item.text,r.text);}
console.log('PASS: 72 actual Agent-MCP text searches and fresh four-session 246-record reference, with exact images/inputs and pending 14–20 score range retained.');
