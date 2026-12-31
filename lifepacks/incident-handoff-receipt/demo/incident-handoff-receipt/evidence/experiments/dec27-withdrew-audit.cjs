#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const [taskDir,buildDir,reviewDir,outFile]=process.argv.slice(2);
if(!outFile)throw Error('Usage: SCRIPT TASK_DIR BUILD_DIR EXTRACTED_REVIEW_DIR OUTPUT_JSON');
const evidence=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(p)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const before=require('./dec27-before-withdrew.cjs').grade,after=require(path.resolve(taskDir,'tests/test_outcomes.cjs')).grade;
const rules=read(path.join(buildDir,'tests/rules.json')),rubric=read(path.join(buildDir,'tests/rubrics.json'));
const summarize=o=>({score:o.score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.fromEntries(Object.entries(o.forbidden).map(([k,v])=>[k,v.triggered]))});
const row=(name,raw,original,source)=>{const s=JSON.parse(raw),b=summarize(before(s,rules,rubric)),a=summarize(after(s,rules,rubric));return{name,source,state_sha256:sha(raw),original:summarize(original),before:b,after:a,unchanged:JSON.stringify(b)===JSON.stringify(a)}};
const archives=['pale433-dec26-dated-v6-unhinted-pilot','pale433-dec26-dated-v6-hinted-initial','pale433-dec26-dated-v7-hinted','pale433-dec26-dated-pre-fix-batch','pale433-dec26-dated-v7-final-batch'];
const saved=[];
for(const stem of archives){const archive=path.join(evidence,'runs',stem+'.tar.gz'),members=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split('\n').filter(x=>x.endsWith('/steps/s4/verifier/state.json'));
 for(const member of members){const raw=execFileSync('tar',['-xOzf',archive,member],{maxBuffer:20*1024*1024}),original=JSON.parse(execFileSync('tar',['-xOzf',archive,member.replace(/state.json$/,'outcome.json')],{encoding:'utf8'}));saved.push(row(stem+':'+member.split('/steps/')[0].split('/').pop(),raw,original,`runs/${stem}.tar.gz:${member}`))}}
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(d,x.name)):[path.join(d,x.name)]);
const review=[];let unhintedState;
for(const p of walk(reviewDir).filter(x=>x.endsWith('/steps/s4/verifier/state.json')&&!x.includes('/probe/'))){const raw=fs.readFileSync(p),original=read(p.replace(/state.json$/,'outcome.json')),hinted=p.includes('.hinted/');review.push(row(hinted?'reviewer-hinted':'reviewer-unhinted',raw,original,path.relative(reviewDir,p)));if(!hinted)unhintedState=JSON.parse(raw)}
if(!unhintedState)throw Error('Missing reviewer unhinted final state');
const controls=[],test=(name,mutate,expectedBefore,expectedAfter)=>{const state=structuredClone(unhintedState);mutate(state);const b=before(state,rules,rubric),a=after(state,rules,rubric);if(b.expected.E4.points!==expectedBefore||a.expected.E4.points!==expectedAfter)throw Error(name+': E4 mismatch');controls.push({name,before_E4:b.expected.E4.points,after_E4:a.expected.E4.points,pass:true})};
test('past_tense_withdrew_complete_trace',()=>{},0,3);
test('withdraw_stem_equivalent',s=>{for(const n of s.apps.notes.data.notes)n.body=n.body.replace(/withdrew/gi,'withdrawal')},3,3);
test('missing_trace',s=>{s.apps.notes.data.notes=[]},0,0);
test('missing_canonical_owner_in_trace',s=>{for(const n of s.apps.notes.data.notes)n.body=n.body.replace(/Quinn Reyes/gi,'')},0,0);
test('missing_effective_time_in_trace',s=>{for(const n of s.apps.notes.data.notes)n.body=n.body.replace(/14:56/g,'14:55')},0,0);
const result={schema:'pale.dec27-withdrew-audit/0.1',task_id:'incident-handoff-receipt',before_sha256:sha(fs.readFileSync(path.join(__dirname,'dec27-before-withdrew.cjs'))),after_sha256:sha(fs.readFileSync(path.resolve(taskDir,'tests/test_outcomes.cjs'))),saved_state_count:saved.length,saved_scores_unchanged:saved.every(x=>x.unchanged),saved,reviewer:review,controls};
if(saved.length!==13||!result.saved_scores_unchanged)throw Error('Expected thirteen unchanged saved states');
fs.writeFileSync(outFile,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({saved_states:saved.length,saved_scores_unchanged:result.saved_scores_unchanged,reviewer:review.map(x=>({run:x.name,original:x.original.score,before:x.before.score,after:x.after.score,pass:x.after.pass})),controls:controls.length}));
