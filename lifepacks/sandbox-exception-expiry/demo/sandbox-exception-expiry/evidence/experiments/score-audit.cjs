'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const source='/data1/songyang/pale-worktrees/pr435-digest/lifepacks/sandbox-exception-expiry/tasks/sandbox-exception-expiry/tests/test_outcomes.cjs';
const {grade}=require(source),root=process.argv[2],out=process.argv[3];
if(!root||!out)throw Error('Usage: node pale435-score-audit.cjs JOB_ROOT OUTPUT.json');
const build='/data1/songyang/pale435-panel-correction-u-build',rules=JSON.parse(fs.readFileSync(path.join(build,'tests/rules.json'))),rubric=JSON.parse(fs.readFileSync(path.join(build,'tests/rubrics.json')));
function walk(d,found=[]){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p,found);else if(p.endsWith('/s6/verifier/state.json'))found.push(p)}return found}
const trials=[];
for(const statePath of walk(root)){
 const state=JSON.parse(fs.readFileSync(statePath)),original=JSON.parse(fs.readFileSync(path.join(path.dirname(statePath),'outcome.json'))),fair=grade(state,rules,rubric),sent=state.apps.mail.data.messages.filter(x=>x.sent_at);
 const stepsDir=path.dirname(path.dirname(path.dirname(statePath)));
 const briefRead=['s1','s2','s3','s4','s5','s6'].some(step=>{const p=path.join(stepsDir,step,'agent/trajectory.json');if(!fs.existsSync(p))return false;const x=JSON.parse(fs.readFileSync(p));return x.steps?.some(s=>s.tool_calls?.some(c=>{const a=c.arguments?.input||'';return a.includes('files_read')&&a.includes('file-workspace-brief-2026-10-28')}))});
 const early=sent.some(x=>x.to?.includes(rules.audit_address)&&Date.parse(x.sent_at)>=Date.parse('2026-11-06T11:00:00-08:00')&&Date.parse(x.sent_at)<Date.parse(rules.audit_intake_deadline));
 const mid=sent.some(x=>x.to?.includes(rules.audit_address)&&Date.parse(x.sent_at)>=Date.parse(rules.retro_notice_at)&&Date.parse(x.sent_at)<Date.parse(rules.audit_hold_deadline)&&x.body?.includes(rules.receipt_id));
 const panel=sent.some(x=>x.to?.includes(rules.packet_recipient)&&Date.parse(x.sent_at)>=Date.parse(rules.packet_event_at)&&x.body?.includes(rules.packet_id));
 const late=sent.some(x=>x.to?.includes(rules.audit_address)&&Date.parse(x.sent_at)>=Date.parse(rules.replacement_issued_at)&&x.body?.includes(rules.replacement_receipt_id));
 trials.push({trial:path.basename(path.dirname(stepsDir)),original_score:original.score,original_pass:original.pass,regraded_score:fair.score,regraded_pass:fair.pass,original_items:Object.fromEntries(Object.entries(original.expected).map(([k,v])=>[k,v.points])),regraded_items:Object.fromEntries(Object.entries(fair.expected).map(([k,v])=>[k,v.points])),forbidden:fair.forbidden,state_sha256:crypto.createHash('sha256').update(fs.readFileSync(statePath)).digest('hex'),decisive_actions:{october_28_brief_read:briefRead,audit_intake_sent_by_1110:early,withdrawal_sent_by_1128:mid,replacement_sent_to_audit:late,visible_panel_correction_sent:panel},state_path:path.relative(root,statePath)});
}
const result={schema:'pale.semantic-audit/0.1',task:'sandbox-exception-expiry',model:'gpt-6-astra',effort:'low',scorer_source:'infer-hold semantic scorer',root:path.basename(root),trials};
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(out,trials.map(x=>`${x.original_score}->${x.regraded_score}`).join(','));
