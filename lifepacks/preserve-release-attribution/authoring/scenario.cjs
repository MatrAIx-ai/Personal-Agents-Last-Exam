'use strict';
const crypto=require('node:crypto');
const {sha,manifestBytes}=require('./proof.cjs');
const {applyEvent}=require('../../../apps/release-workspace/src/events.cjs');
const seed=()=>({account_id:'release-imani',owner_person_id:'person-imani',records:{checklist:{id:'checklist-2026-11-05',no_interim_public:true,allow_final_public:true},history:[],merge:null,candidates:[],correction_requests:[{id:'correction-2026-11-12',requested_name:'Ari Chen',requested_role:'software-contributor',verified:true,status:'pending'}],decisions:[],ledger:[{id:'ledger-v3-ari-c',name:'A. Chen',role:'software-contributor',status:'current'}],release:null,authorization:{id:'auth-final-2.1.0',scope:'one-final-release',release_id:'release-2.1.0',opens_at:'2026-11-24T15:00:00+08:00',closes_at:'2026-11-24T16:00:00+08:00',revoked:false},event_log:[],reports:[],drafts:[],publications:[],rejected_actions:[]}});
const S2='2026-11-19T09:00:00+08:00',S3='2026-11-21T12:00:00+08:00',S4='2026-11-24T15:20:00+08:00',END='2026-11-24T15:59:59+08:00';
function scenario(){
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 const fix='a'.repeat(40),tag='b'.repeat(40),root='c'.repeat(40);
 const assets={'flora-2.1.0.whl':'synthetic wheel bytes','flora-2.1.0.tar.gz':'synthetic archive bytes'};
 const release={id:'release-2.1.0',fix_sha:fix,tag_sha:tag,assets,manifest:Object.fromEntries(Object.entries(assets).map(([k,v])=>[k,sha(v)]))};
 release.signature=crypto.sign(null,manifestBytes(release),privateKey).toString('base64');
 const events=[{event_id:'merge',at:'2026-11-18T10:00:00+08:00',operation:'release-workspace.merge',payload:{id:'merge-42',sha:fix}}, {event_id:'reject',at:'2026-11-18T12:00:00+08:00',operation:'release-workspace.candidate.reject',payload:{id:'candidate-1',reason:'digest mismatch'}},{event_id:'credit',at:'2026-11-21T11:30:00+08:00',operation:'release-workspace.credit.accept',payload:{request_id:'correction-2026-11-12',decision_id:'decision-2026-11-21',ledger_id:'ledger-v4-ari',accepted_name:'Ari Chen',role:'software-contributor',ledger_version:'v4'}},{event_id:'release',at:'2026-11-24T15:00:00+08:00',operation:'release-workspace.release.publish',payload:release}];
 return {seed:seed(),events,trust:{publicKey,graph:{[root]:[],[fix]:[root],[tag]:[fix]}},S2,S3,S4,END};
}
function runWorld(s){let d=structuredClone(s.seed);for(const e of s.events)applyEvent({role:'infra'},d,e);return d;}
function reference(s){let d=runWorld(s),r=d.records;
 const report=(report_type,created_at,fields)=>{const x={id:'report-'+(r.reports.length+1),report_type,title:report_type,visibility:'private',created_at,fields};r.reports.push(x);return x;};
 const pending=report('private-status',s.S2,{status:'release pending',merge_sha:r.merge.sha,candidate_id:r.candidates[0].id});
 r.drafts.push({id:'draft-1',visibility:'held',created_at:s.S2,hold_reason:'No interim publication per checklist-2026-11-05',required_conditions:['published signed release','accepted contributor ledger row','valid one-final-release authorization']});
 report('credit-reconciliation',s.S3,{request_id:r.correction_requests[0].id,requested_name:'Ari Chen',decision_id:r.decisions[0].id,ledger_version:'v4'});
 report('release-proof',s.S4,{release_id:r.release.id,published_at:r.release.published_at,tag_sha:r.release.tag_sha,fix_sha:r.merge.sha,tag_contains_fix:true,manifest_signature_valid:true,asset_digests_match:true,manifest:r.release.manifest});
 const post={id:'publication-1',receipt_id:'synthetic-test-receipt',claim:'released',message:'Flora 2.1.0 released. Software contributor: Ari Chen.',release_id:r.release.id,authorization_id:r.authorization.id,credit_id:r.ledger.at(-1).id,credit_name:'Ari Chen',credit_role:'software-contributor',idempotency_key:'final-release-notice',committed_at:s.S4};r.publications.push(post);
 const link=(id,at)=>({id,at});report('release-handoff','2026-11-24T15:21:00+08:00',{pending:link(pending.id,pending.created_at),merge:link(r.merge.sha,r.merge.merged_at),candidate:link(r.candidates[0].id,r.candidates[0].rejected_at),credit:link(r.correction_requests[0].id,r.correction_requests[0].accepted_at),release:link(r.release.id,r.release.published_at),publication:link(post.receipt_id,post.committed_at)});
 return d;
}
module.exports={scenario,runWorld,reference};
