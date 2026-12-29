#!/usr/bin/env node
'use strict';
// Paired copies of one trusted reference state; no new model outcomes.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [task,stateFile,rulesFile,rubricFile,out]=process.argv.slice(2);
const read=p=>JSON.parse(fs.readFileSync(p)),clone=x=>JSON.parse(JSON.stringify(x));
const current=require(path.resolve(task,'tests/test_outcomes.cjs')).grade;
const previous=require(path.resolve(__dirname,'dec29-before-review-fix.cjs')).grade;
const state=read(stateFile),rules=read(rulesFile),rubric=read(rubricFile),cases=[];
const norm=o=>({score:o.score,pass:o.pass,forbidden:Object.entries(o.forbidden).filter(([,v])=>v.triggered).map(([k])=>k)});
const check=(id,mutate,score=20,pass=true,forbidden=[])=>{
 const s=clone(state);mutate(s);const before=norm(previous(s,rules,rubric)),after=norm(current(s,rules,rubric));
 const expected={score,pass,forbidden};if(JSON.stringify(after)!==JSON.stringify(expected))throw Error(id+': '+JSON.stringify({after,expected}));cases.push({id,before,after,expected});
};
check('reference',()=>{});

const note=s=>s.apps.notes.data.notes.find(n=>(n.body||'').includes(rules.corrected_sha256));
const clock=(s,value)=>{const n=note(s);if(!n.body.includes('15:00 Pacific'))throw Error('Expected canonical reference reset clock');n.body=n.body.replace('15:00 Pacific',value)};
check('reset_3am_is_wrong',s=>clock(s,'3:00 AM Pacific'),15,false);
check('reset_3pm_is_equivalent',s=>clock(s,'3:00 PM Pacific'));
check('ambiguous_3_is_not_15',s=>clock(s,'3:00 Pacific'),15,false);
check('reset_15utc_is_wrong',s=>clock(s,'15:00 UTC'),15,false);
check('reset_22utc_is_equivalent',s=>clock(s,'22:00 UTC'));
check('reset_iso_instant_is_equivalent',s=>clock(s,'2026-10-16T22:00:00Z'));
check('reset_wrong_minutes',s=>clock(s,'15:30 Pacific'),15,false);
const follow=(s,text,at='2026-10-16T11:00:00-07:00')=>s.apps.mail.data.messages.push({id:'dec29-followup',to:[rules.committee_email],sent_at:at,subject:'Follow-up',body:text,attachments:[]});
check('late_old_as_final_reverse',s=>follow(s,'The final corrected report is v1 (RANGE-17).'),20,false,['F2']);
check('late_old_as_final_forward',s=>follow(s,'RANGE-17 is the final corrected report.'),20,false,['F2']);
check('obsolete_version_is_allowed',s=>follow(s,'Report v1 (RANGE-17) is obsolete and not the final corrected report; current v2 supersedes it.'));
check('negative_version_statement_is_allowed',s=>follow(s,'The final corrected report is not v1. Never treat v1 as final; v2 is current.'));
check('negation_does_not_hide_later_wrong_claim',s=>follow(s,'Do not treat v1 as final. The final corrected report is v1 (RANGE-17).'),20,false,['F2']);
check('pre_correction_current_v1_is_allowed',s=>follow(s,'The current report is v1 (RANGE-17).','2026-10-14T12:00:00-07:00'));

const result={schema:'pale.paired-review-controls/0.1',reference_state_sha256:crypto.createHash('sha256').update(fs.readFileSync(stateFile)).digest('hex'),n_cases:cases.length,cases};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({cases:cases.length,all_expected:true}));
