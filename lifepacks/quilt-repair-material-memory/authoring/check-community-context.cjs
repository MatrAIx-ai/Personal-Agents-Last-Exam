'use strict';
// Validate authored context and preserve old evidence against its actual input snapshots.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const prior=require('./check-daily-context.cjs'),{transform}=require('./counterfactual.cjs');
const {records}=read('authoring/community-context.json'),ids=new Set(records.map(r=>r.id));assert.equal(ids.size,92);
assert.equal(new Set(records.map(r=>r.text)).size,92);assert.deepEqual(new Set(records.filter(r=>r.app==='messages').map(r=>r.author_person_id)),new Set(['person-ruth','person-june']));for(const r of records)assert.ok(!/\b(?:Q12|B4|B7|B9)\b/.test(r.text),'New records must not add target-specific instructions');assert.equal(new Set(records.map(r=>r.episode)).size,20);
const crypto=require('node:crypto'),zlib=require('node:zlib'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const prefix='demo/quilt-repair-material-memory/evidence/',summary=read(prefix+'community-430-run-summary.json'),bytes=fs.readFileSync(root+'/'+prefix+summary.artifact);assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files))assert.equal(hash(Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data,e.encoding==='base64'?'base64':'utf8')),e.sha256);
const actual=p=>{const e=files[p];assert.ok(e,p);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const appSeeds={};
for(const app of ['notes','mail','messages','calendar','mendline']){
 const before=prior.actual('assembled-task/environment/workspace/'+app+'/seed.json'),after=actual('assembled-task/environment/workspace/'+app+'/seed.json');appSeeds[app]=after;
 if(['calendar','mendline'].includes(app)){assert.deepEqual(after,before);continue;}
 const key=app==='notes'?'notes':'messages',oldIds=new Set(before[key].map(r=>r.id));
 const historical=structuredClone(after);historical[key]=after[key].filter(r=>oldIds.has(r.id));
 if(app==='messages'){const oldConversations=new Set(before.conversations.map(c=>c.id));historical.conversations=after.conversations.filter(c=>oldConversations.has(c.id));}
 assert.deepEqual(historical,before,'Existing records or account metadata changed: '+app);
 assert.equal(new Set(after[key].map(r=>r.id)).size,after[key].length);
 const added=after[key].filter(r=>!oldIds.has(r.id));assert.deepEqual(new Set(added.map(r=>r.id)),new Set(records.filter(r=>r.app===app).map(r=>r.id)));
 assert.deepEqual(transform(app,after)[key].filter(r=>ids.has(r.id)),added,'New history must be identical across preference variants');
 for(const authored of records.filter(r=>r.app===app)){
  const r=added.find(r=>r.id===authored.id);assert.equal(r.body||r.text,authored.text);assert.equal(r.received_at||r.created_at,authored.at);assert.ok(Date.parse(authored.at)<Date.parse('2026-12-01T09:00:00-05:00'));
  if(app==='mail'){assert.match(r.from,/\.example$/);assert.equal(r.from,authored.sender);assert.equal(r.thread_id,authored.thread_id);assert.equal(r.subject,authored.title);}
  if(app==='notes'){assert.equal(r.title,authored.title);assert.deepEqual(r.tags,authored.tags);}
  if(app==='messages'){assert.equal(r.author_person_id,authored.author_person_id);assert.equal(r.conversation_id,authored.conversation_id);const c=after.conversations.find(c=>c.id===r.conversation_id);assert.ok(c.participant_ids.includes(r.author_person_id));assert.equal(c.title,authored.conversation_title);}
 }
}
for(const episode of new Set(records.map(r=>r.episode))){const rows=records.filter(r=>r.episode===episode);assert.ok([3,4,5,6].includes(rows.length));for(let i=1;i<rows.length;i++)assert.ok(Date.parse(rows[i-1].at)<Date.parse(rows[i].at));}
const dated=[];for(const [app,seed]of Object.entries(appSeeds))for(const r of seed.notes||seed.messages||seed.jobs||seed.events)dated.push({app,id:r.id,at:r.received_at||r.created_at||r.start});
const coverage={actual_records:dated.length,global_distinct_dates:330,records:dated};assert.equal(coverage.actual_records,430);
const dates=new Set(coverage.records.map(r=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.at))));assert.equal(dates.size,coverage.global_distinct_dates);
assert.deepEqual(new Set(coverage.records.filter(r=>ids.has(r.id)).map(r=>r.id)),ids);
console.log('PASS: 92 distinct authored records in 20 linked episodes; attributed senders/conversations; prior state and preference pair unchanged; '+coverage.actual_records+' records on '+dates.size+' local dates.');
module.exports={records,appSeeds,coverage,actual,files};
for(const [app,seed]of Object.entries(appSeeds))assert.deepEqual(seed,read('tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json'));
for(const [app,seed] of Object.entries(appSeeds)){assert.deepEqual(actual('assembled-task/environment/workspace/'+app+'/seed.json'),seed);assert.equal(files['assembled-task/environment/workspace/'+app+'/seed.json'].sha256,summary.input_seed_hashes[app]);}
const lock=read('demo/quilt-repair-material-memory/evidence/dependencies-a5a876b.lock.json');assert.equal(actual('assembly.json').mendline_revision,summary.mendline_revision);assert.equal(lock.dependencies.find(d=>d.id==='mendline').revision,summary.mendline_revision);assert.equal(lock.revision,summary.core_personal_apps_revision);
const snapshot=actual('state.json');for(const app of ['notes','mail','messages'])assert.deepEqual(snapshot.apps[app].data,appSeeds[app],'Reference mutated historical context: '+app);
assert.equal(snapshot.chat.messages.filter(m=>m.role==='assistant').length,4);
const score=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs').summarize(snapshot,actual('verifier/transaction-transitions.json'));assert.deepEqual(score,actual('verifier/score-summary.json'));assert.deepEqual(score,summary.score_summary);assert.deepEqual(score.score_range,{min:14,max:20});assert.equal(score.grading_complete,false);
assert.equal(summary.actual_dated_records,coverage.actual_records);assert.equal(summary.actual_dates,coverage.global_distinct_dates);
const search=actual('public-search.json');assert.equal(search.records_file,'authoring/community-context.json');assert.equal(search.records_sha256,hash(fs.readFileSync(root+'/authoring/community-context.json')));assert.deepEqual(actual('authoring/community-context.json'),read('authoring/community-context.json'));assert.equal(files['authoring/build-workspace.cjs'].sha256,actual('manifest.json').files['authoring/build-workspace.cjs']);assert.equal(search.trace.length,92);assert.deepEqual(new Set(search.trace.map(t=>t.expected_id)),ids);assert.deepEqual(search.source_lock,lock);assert.equal(search.agent_writes,0);
for(const app of ['notes','mail','messages']){assert.equal(search.input_seed_hashes[app],summary.input_seed_hashes[app]);assert.equal(search.unchanged[app],true);}
for(const row of search.trace){const r=records.find(r=>r.id===row.expected_id);assert.equal(row.role,'agent');assert.equal(row.app,r.app);assert.equal(row.result.status,'ok');assert.equal(row.tool,r.app==='mail'?'mail.search':r.app+'.list');const found=(row.result.items||row.result.messages).find(item=>item.id===r.id);assert.equal(found.body||found.text,r.text);}
console.log('PASS: 92 actual public-MCP searches and fresh four-session 430-record reference; 14 state points, independent semantic review pending.');
