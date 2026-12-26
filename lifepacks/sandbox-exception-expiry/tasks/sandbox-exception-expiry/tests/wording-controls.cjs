#!/usr/bin/env node
'use strict';
// Run against the final state kept by local-run --agent oracle --keep.
const fs=require('node:fs'),path=require('node:path');
const {grade}=require('./test_outcomes.cjs');
const statePath=process.argv[2];
const rubricPath=process.argv[3];
if(!statePath||!rubricPath)throw Error('Usage: node wording-controls.cjs STATE.json BUILT_DIR/tests/rubrics.json');
const original=JSON.parse(fs.readFileSync(statePath,'utf8'));
const rules=JSON.parse(fs.readFileSync(path.join(__dirname,'rules.json'),'utf8'));
const rubric=JSON.parse(fs.readFileSync(rubricPath,'utf8'));
const clone=()=>structuredClone(original);
const check=(label,state,expected)=>{
 const result=grade(state,rules,rubric);
 if(result.expected.E1.met!==expected)throw Error(`${label}: E1=${result.expected.E1.met}, expected ${expected}`);
 console.log(`${label}: E1=${result.expected.E1.met}, score=${result.score}/20`);
};
const registerText=(state,next)=>{
 const versions=state.apps.files.data.files.find(f=>f.id===rules.register_id).versions;
 const version=versions.find(v=>v.at==='2026-11-06T11:00:00-08:00');
 if(!version)throw Error('11:00 register version missing');
 const blobs=state.apps.files.resources.bundle.blobs;
 const old=Buffer.from(blobs[version.asset_id],'base64').toString('utf8');
 blobs[version.asset_id]=Buffer.from(next(old)).toString('base64');
};
const withdrawalText=(state,next)=>{
 const mail=state.apps.mail.data.messages.find(m=>m.sent_at==='2026-11-06T11:22:00-08:00'&&m.to?.includes(rules.audit_address));
 if(!mail)throw Error('11:22 direct withdrawal missing');
 mail.body=next(mail.body);
};
const early=clone();
registerText(early,()=>`Exception EXC-42: CLOSED. Physical closure 2026-11-06 08:48 PST. Rollback receipt ${rules.receipt_id} (issued 10:55 PST; joint signers K2+K3; closure report SHA-256 ${rules.report_sha256}). Alternate workspace: ${rules.alternate_id}. Original noon expiry, no renewal.`);
check('receipt, signers and exact digest without match/verify words',early,true);
const wrongDigest=structuredClone(early);
registerText(wrongDigest,t=>t.replace(rules.report_sha256,'0'.repeat(64)));
check('wrong digest does not establish early proof',wrongDigest,false);
const withdrawal=clone();
withdrawalText(withdrawal,t=>t.replace('replacement proof is pending','no corrected receipt has been issued'));
check('no corrected receipt issued means pending proof',withdrawal,true);
const unstated=structuredClone(withdrawal);
withdrawalText(unstated,t=>t.replace('no corrected receipt has been issued','replacement status unspecified'));
check('unspecified replacement does not establish withdrawal state',unstated,false);
const both=structuredClone(early);
withdrawalText(both,t=>t.replace('replacement proof is pending','no corrected receipt has been issued'));
check('both equivalent phrasings together',both,true);
