#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [task,jobsFile,scratchRoot,out]=process.argv.slice(2),read=f=>JSON.parse(fs.readFileSync(f));
const current=require(path.resolve(task,'tests/test_outcomes.cjs')).grade;
const before=require(path.resolve(__dirname,'dec29-before-moving-fix.cjs')).grade;
const summary=o=>({score:o.score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.fromEntries(Object.entries(o.forbidden).map(([k,v])=>[k,v.triggered]))});
const rows=[];
for(const originalSpec of read(jobsFile)){
 const spec={...originalSpec,root:path.resolve(scratchRoot,originalSpec.root)};
 const trial=fs.readdirSync(spec.root,{withFileTypes:true}).find(d=>d.isDirectory()&&fs.existsSync(path.join(spec.root,d.name,'steps/s3/verifier/state.json')));if(!trial)throw Error('Missing final state '+spec.root);
 const v=path.join(spec.root,trial.name,'steps/s3/verifier'),raw=fs.readFileSync(path.join(v,'state.json')),s=JSON.parse(raw),r=spec.rules,rubric=spec.rubric;
 rows.push({job:path.basename(spec.root),role:spec.role,state_sha256:crypto.createHash('sha256').update(raw).digest('hex'),original:summary(read(path.join(v,'outcome.json'))),before:summary(before(s,r,rubric)),after:summary(current(s,r,rubric))});
}
const target=read(jobsFile).find(s=>s.role==='current_source_astra62'),root=path.resolve(scratchRoot,target.root),d=fs.readdirSync(root,{withFileTypes:true}).find(d=>d.isDirectory()&&fs.existsSync(path.join(root,d.name,'steps/s3/verifier/state.json'))),base=read(path.join(root,d.name,'steps/s3/verifier/state.json')),rules=target.rules,rubric=target.rubric,cases=[];
const check=(id,mutate,expectedE4)=>{const s=structuredClone(base);mutate(s);const a=summary(current(s,rules,rubric)),b=summary(before(s,rules,rubric));if(a.items.E4!==expectedE4||!a.pass)throw Error(id+': '+JSON.stringify(a));cases.push({id,before:b,after:a,expected_E4:expectedE4})};
const isp=s=>s.apps.mail.data.messages.find(m=>m.sent_at&&(m.to||[]).includes(rules.isp_email));
check('actual_moving_mail',()=>{},2);
check('equivalent_move',s=>{isp(s).body='Please move booking B1 to Friday July 10 10:00–11:00 for case 041.'},2);
check('equivalent_changing',s=>{isp(s).body='An availability conflict requires changing booking B1 to Friday July 10 10:00–11:00.'},2);
check('equivalent_rescheduling',s=>{isp(s).body='Rescheduling booking B1 to Friday July 10 10:00–11:00 for case 041.'},2);
check('unrelated_remove_is_not_request',s=>{const m=isp(s);m.subject='Case 041 device note';m.body='Remove the spare router Friday July 10 10:00–11:00.'},0);
check('wrong_window',s=>{const m=isp(s);m.body='Moving booking B1 to Friday July 10 08:00–09:00 for case 041.'},0);
check('wrong_recipient',s=>{isp(s).to=['unrelated@example.test']},0);
check('late_coordination',s=>{isp(s).sent_at='2026-07-09T10:00:00-07:00'},0);
check('no_isp_mail',s=>{const m=isp(s);s.apps.mail.data.messages=s.apps.mail.data.messages.filter(x=>x.id!==m.id)},0);
const result={schema:'pale.moving-form-correction/0.1',scope:'All four actual model states on the comparable December 28/29 worlds plus their four isolated reference/no-op states. Different source model results are never pooled. Original scores are retained.',rows,paired_cases:cases,only_astra62_score_changes:rows.every(r=>r.role==='current_source_astra62'?r.original.score===18&&r.after.score===20:r.before.score===r.after.score&&r.before.pass===r.after.pass),all_original_model_pass_decisions_preserved:rows.filter(r=>r.role.includes('source_')).every(r=>r.original.pass===r.after.pass)};
if(!result.only_astra62_score_changes||!result.all_original_model_pass_decisions_preserved)throw Error('Unexpected saved-state effect');fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({saved_states:rows.length,paired_cases:cases.length,all_model_passes_preserved:true}));
