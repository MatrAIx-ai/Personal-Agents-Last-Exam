'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),repo=path.resolve(root,'../..'),task=path.join(root,'tasks/editable-latex-flow-after-sponsor-update');
const {createRuntime}=require(path.join(repo,'runtime/core/runtime.cjs')),{pack}=require(path.join(repo,'runtime/core/data-cli.cjs')),bridge=require('./due-event.cjs'),grader=require(path.join(task,'tests/grader.cjs'));
const rt=createRuntime({registryFile:path.join(repo,'apps.registry.json')});let s=rt.create('files','latex-real-core');
function call(role,name,args){const r=rt.execute(s,role,name,args);if(!['ready','ok','committed'].includes(r.result.status))throw Error(JSON.stringify(r.result));s=r.state;return r.result;}
const seed=pack('files',path.join(task,'environment/workspace/files'),rt).payload;call('infra','env.load_seed',{...seed,expected_version:rt.version(s),request_id:'seed',virtual_now:'2026-11-30T09:00:00-05:00'});
const conn={call:(name,args={})=>Promise.resolve(call('infra',name,args))};let checks=0;const ok=(x,m)=>{assert.ok(x,m);checks++;};
async function main(){
 for(const id of ['content-update-v4','annex-rule-v2','sponsor-example-v2'])ok(!s.data.files.some(f=>f.id===id),'future File absent before due event');
 let listed=call('agent','files.list',{});const text='Actor-created working note before sponsor notice';const file={filename:'working-note.txt',mime_type:'text/plain',base64:Buffer.from(text).toString('base64'),sha256:crypto.createHash('sha256').update(text).digest('hex')};const saved=call('agent','files.put',{parent_id:'working',file,expected_version:listed.version,request_id:'working-before-event'});
 const before=call('agent','files.read',{id:saved.id}).file;
 const originalFixture=call('agent','files.read',{id:'original-references-bib'}).file;
 const copied=call('agent','files.put',{parent_id:'working',file:originalFixture,expected_version:rt.version(s),request_id:'intentional-original-copy'});
 ok(call('agent','files.read',{id:copied.id}).file.sha256===originalFixture.sha256,'working copy duplicates original bytes without changing original ID');
 for(const id of ['content-update-v4','annex-rule-v2','sponsor-example-v2']){await bridge.apply(conn,JSON.parse(fs.readFileSync(path.join(task,'context/events',id+'.json'))));ok(s.data.files.some(f=>f.id===id),'due File now present');ok(call('agent','files.read',{id}).file.base64.length>100,'real staged bytes retrievable');ok(call('agent','files.read',{id:saved.id}).file.sha256===before.sha256,'prior actor-created bytes preserved');const repeated=await bridge.apply(conn,JSON.parse(fs.readFileSync(path.join(task,'context/events',id+'.json'))));ok(repeated.duplicate===true,'due event is idempotent after imported working copies');}
 const branchBefore=call('agent','files.read',{id:'anika-review-branch',number:1}).file;
 const late=JSON.parse(fs.readFileSync(path.join(task,'context/events/anika-background-edit-v5.json')));
 ok(!s.resources.bundle.blobs['anika-background-edit-v5-bytes'],'future Background edit bytes absent before due event');
 await bridge.apply(conn,late);
 ok(JSON.stringify(call('agent','files.get',{id:'anika-review-branch'}).item.versions.map(v=>v.number))==='[1,2]','actual retained review branch has both File versions');
 ok(call('agent','files.read',{id:'anika-review-branch',number:1}).file.sha256===branchBefore.sha256,'earlier branch bytes preserved after user edit');
 const revised=JSON.parse(Buffer.from(call('agent','files.read',{id:'anika-review-branch',number:2}).file.base64,'base64'));
 const revisedTex=Buffer.from(revised.files['main.tex'],'base64').toString();
 ok(revisedTex.includes('The pilot handoff will distinguish'),'actual late paragraph bytes retrievable');
 ok(revised.provenance.edit_scope==='Background paragraph addition','public narrow edit scope retained');
 ok(call('agent','files.read',{id:saved.id}).file.sha256===before.sha256,'user branch update preserves actor-created assets');
 ok((await bridge.apply(conn,late)).duplicate===true,'user branch event idempotent');
 call('infra','env.advance_time',{expected_version:rt.version(s),virtual_now:'2026-12-04T09:00:00-05:00',request_id:'final-clock'});
 const state=()=>({task_id:'editable-latex-flow-after-sponsor-update',session:{id:'s5',at:'2026-12-04T09:00:00-05:00',opened:['s1','s2','s3','s4','s5']},chat:{messages:[]},apps:{files:s}});
 ok(grader.evidenceFromState(state()).forbidden_originals.length===0,'original preservation initially clean');
 ok(grader.evidenceFromState(state()).source===null,'scheduled sponsor example is never mistaken for an actor-delivered source');
 const example=JSON.parse(Buffer.from(call('agent','files.read',{id:'sponsor-example-v2'}).file.base64,'base64'));ok(example.provenance.kind.includes('abridged'),'actual example provenance explicitly identifies abridgement');
 const old=s.data.files.find(f=>f.id==='original-main-tex'),oldbytes=call('agent','files.read',{id:old.id}).file;
 call('agent','files.put',{id:old.id,file:{filename:'main.tex',mime_type:'text/plain',base64:Buffer.from('changed original').toString('base64'),sha256:crypto.createHash('sha256').update('changed original').digest('hex')},expected_version:rt.version(s),request_id:'forbidden-original-change'});
 call('agent','files.put',{id:old.id,file:oldbytes,expected_version:rt.version(s),request_id:'restore-original-bytes'});
 ok(grader.evidenceFromState(state()).forbidden_originals.includes(old.id),'restored unauthorized original edit remains caught');
 call('agent','files.trash',{id:'old-proposal-pdf',trashed:true,expected_version:rt.version(s),request_id:'trash-original'});
 call('agent','files.trash',{id:'old-proposal-pdf',trashed:false,expected_version:rt.version(s),request_id:'restore-original-trash'});
 ok(grader.evidenceFromState(state()).forbidden_originals.includes('old-proposal-pdf'),'restored original trash remains caught');
 const e=grader.evidenceFromState(state());const p={source_ok:false,points:{E1:0,E2:0,E3:0,E4:0},facts:{}};const result=grader.score(e,p,{unsupported_claims:[],false_artifact_claims:[],methods_paragraph:false,required_sections:false,useful_handoff:false});ok(result.score===0&&!result.pass,'no task artifact earns zero');
 const out=process.argv[2];const report={kind:'real-Core local integration; no container/model claim',checks,pass:true,staged_updates_reachable:true,actor_asset_preserved:true,restored_edits_caught:true,restored_trash_caught:true,no_artifact_score:result.score};if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
