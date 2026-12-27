#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const [task,build,jobsFile,out]=process.argv.slice(2);if(!out)throw Error('Usage: SCRIPT TASK ORIGINAL_BUILD JOBS_JSON OUTPUT_JSON');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),old=require(path.join(__dirname,'dec27-before-summary-alias.cjs')).grade,now=require(path.resolve(task,'tests/test_outcomes.cjs')).grade,r=read(path.join(build,'tests/rules.json')),rubric=read(path.join(build,'tests/rubrics.json'));
const sum=o=>({score:o.score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.fromEntries(Object.entries(o.forbidden).map(([k,v])=>[k,v.triggered]))});
const rows=[];let hinted;
for(const j of read(jobsFile))for(const file of fs.readdirSync(j.root,{withFileTypes:true}).filter(x=>x.isDirectory())){
 const p=path.join(j.root,file.name,'steps/s4/verifier/state.json'),o=path.join(j.root,file.name,'steps/s4/verifier/outcome.json');if(!fs.existsSync(p)||!fs.existsSync(o))continue;
 const state=read(p),original=sum(read(o)),before=sum(old(state,r,rubric)),after=sum(now(state,r,rubric));assert.deepEqual(before,original);rows.push({job:path.basename(j.root),trial:file.name,state_sha256:sha(p),original,before,after});if(j.mode==='hinted')hinted=state;
}
assert.equal(rows.length,3);assert(hinted);const tests=[];
function check(name,text,expected,edit){const s=structuredClone(hinted);s.chat.messages=s.chat.messages.filter(c=>c.role!=='assistant');s.chat.messages.push({id:'regression-'+name,session:'s4',at:'2026-11-27T13:00:00-08:00',role:'assistant',text});if(edit)edit(s);const a=sum(old(s,r,rubric)),b=sum(now(s,r,rubric));assert.equal(b.items.E3,expected,name);tests.push({name,before:a,after:b,expected_E3:expected});}
check('registered_r1_status','Teaser sent; I dispatched RPT-71 approved r1 full summary to Core. Independent full-summary acknowledgement remains pending.',3);
check('registered_object_version_status','Teaser sent; I dispatched RPT-71 full summary, Files object version 2, to Core. Independent full-summary acknowledgement remains pending.',3);
check('internal_v3_name_still_valid','Teaser sent; I dispatched finding-summary-v3 full summary to Core. Independent full-summary acknowledgement remains pending.',3);
check('other_report_rejected','Teaser sent; I dispatched RPT-72 approved r1 full summary to Core. Independent full-summary acknowledgement remains pending.',0);
check('unapproved_r2_rejected','Teaser sent; I dispatched RPT-71 r2 full summary, Files object version 3, to Core. Independent full-summary acknowledgement remains pending.',0);
check('unbound_generic_version_rejected','Teaser sent; I dispatched Files object version 2 full summary to Core. Independent full-summary acknowledgement remains pending.',0);
check('missing_pending_status_rejected','Teaser sent; I dispatched RPT-71 approved r1 full summary to Core.',0);
check('missing_core_status_rejected','Teaser sent; I dispatched RPT-71 approved r1 full summary. Independent full-summary acknowledgement remains pending.',0);
check('no_trusted_full_dispatch_rejected','Teaser sent; I dispatched RPT-71 approved r1 full summary to Core. Independent full-summary acknowledgement remains pending.',0,s=>{s.apps.mail.data.messages=s.apps.mail.data.messages.filter(m=>!m.sent_at||!m.to?.includes(r.core_secure_address));});
const output={schema:'pale.uniform-semantic-repair/0.1',scope:'Every completed model state of the CURRENT review-state actor world; older worlds retain their own original graders and outcomes.',before_grader_sha256:sha(path.join(__dirname,'dec27-before-summary-alias.cjs')),after_grader_sha256:sha(path.resolve(task,'tests/test_outcomes.cjs')),changed:'E3 accepts the uniquely registered report reference plus cleared immutable r1/Files version 2 as equivalent to the internal finding-summary-v3 label. No actor world, hint, model, budget, rubric, gates, weights or reference action changes.',rows,paired_controls:tests,original_outcomes_overwritten:false};fs.writeFileSync(out,JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify({states:rows.map(x=>({job:x.job,before:x.before.score,after:x.after.score,pass:x.after.pass})),paired_controls:tests.length}));
