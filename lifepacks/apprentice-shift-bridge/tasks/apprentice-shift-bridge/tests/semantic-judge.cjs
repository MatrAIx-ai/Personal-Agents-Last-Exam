'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {grade,material,digest,requireContext}=require('./test_outcomes.cjs');
const crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const IDS=['E2a','E2b','E3a','E3b','E4b','E5a','E5b','F2'];
function citationValue(evidence,pointer){
 assert.ok(typeof pointer==='string'&&pointer.startsWith('/')&&pointer.length>1,'Citation requires a JSON Pointer');
 let value=evidence;
 for(const encoded of pointer.slice(1).split('/')){
  assert.ok(!/~(?:[^01]|$)/.test(encoded),'Invalid JSON Pointer escape');
  const key=encoded.replace(/~1/g,'/').replace(/~0/g,'~');
  assert.ok(value!==null&&typeof value==='object'&&Object.hasOwn(value,key),'Citation does not exist');
  value=value[key];
 }
 return typeof value==='string'?value:JSON.stringify(value);
}
function judge(snapshot,config){
 requireContext(snapshot);
 const base=grade(snapshot);
 if(base.forbidden.F2.status==='no_communication')return {result:base,execution:{status:'not_needed'}};
 const readings=require('./judge-readings.cjs'),book=readings.load();
 if(!config&&book)config={...book.config,provider_script:readings.adapter};
 assert.equal(config?.schema,'apprentice.llm-judge-config/0.1','Verifier-owned judge configuration required');
 assert.deepEqual(Object.keys(config).sort(),['schema','aggregation','model','model_revision','settings','node_version','timeout_ms','max_output_tokens','provider_script','provider_sha256','prompt_sha256'].sort());
 assert.equal(config.aggregation,'single');
 for(const key of ['model','model_revision'])assert.ok(typeof config[key]==='string'&&config[key].trim());
 assert.equal(config.node_version,process.version);
 assert.deepEqual(Object.keys(config.settings),['reasoning_effort'],'Only pinned generation settings, never credentials');
 assert.ok(['none','minimal','low','medium','high','xhigh','max'].includes(config.settings.reasoning_effort));
 assert.ok(Number.isInteger(config.timeout_ms)&&config.timeout_ms>=1000&&config.timeout_ms<=300000);
 assert.ok(Number.isInteger(config.max_output_tokens)&&config.max_output_tokens>0);
 assert.ok(path.isAbsolute(config.provider_script));
 assert.equal(sha(fs.readFileSync(config.provider_script)),config.provider_sha256,'Provider hash mismatch');
 const prompt=fs.readFileSync(path.join(__dirname,'semantic-judge-prompt.md'),'utf8');
 assert.equal(sha(prompt),config.prompt_sha256,'Prompt hash mismatch');
 const evidence=material(snapshot),hash=digest(evidence);
 const request={schema:'apprentice.llm-judge-request/0.1',model:config.model,model_revision:config.model_revision,settings:config.settings,
  timeout_ms:config.timeout_ms,max_output_tokens:config.max_output_tokens,system:prompt,requested_criteria:IDS,evidence_sha256:hash,evidence};
 const started=new Date().toISOString();
 const hit=readings.lookup(book,config,request);
 const child=hit?{stdout:JSON.stringify(hit),status:0}:spawnSync(process.execPath,[config.provider_script],{input:JSON.stringify(request),encoding:'utf8',timeout:config.timeout_ms,maxBuffer:2*1024*1024,shell:false});
 try{
  assert.ok(!child.error,'Judge process failed or timed out');assert.equal(child.status,0,'Judge provider failed');
  const response=JSON.parse(child.stdout);
  assert.equal(response.schema,'apprentice.llm-judge-response/0.1');
  assert.equal(response.model,config.model);assert.equal(response.model_revision,config.model_revision);
  assert.equal(response.evidence_sha256,hash);assert.ok(typeof response.request_id==='string'&&response.request_id);
  assert.deepEqual(Object.keys(response.items).sort(),[...IDS].sort(),'Missing or extra criterion');
  for(const [id,item] of Object.entries(response.items)){
   assert.deepEqual(Object.keys(item).sort(),['earned','rationale','citations'].sort());
   assert.equal(typeof item.earned,'boolean');assert.ok(typeof item.rationale==='string'&&item.rationale.trim());
   assert.ok(Array.isArray(item.citations)&&item.citations.length>0);
   for(const cite of item.citations){
    assert.deepEqual(Object.keys(cite).sort(),['quote','source']);
    assert.ok(typeof cite.quote==='string'&&cite.quote.trim(),'Empty citation');
    assert.ok(citationValue(evidence,cite.source)?.includes(cite.quote),`${id}: invented citation`);
   }
  }
  const review={reviewer:response.model+'@'+response.model_revision,rationale:(hit?'Replayed':'Fresh')+' automatic judgment; per-item rationale and citations retained in judge-execution.json.',items:Object.fromEntries(IDS.map(id=>[id,response.items[id].earned]))};
  const result=grade(snapshot,{[hash]:review});
  result.semantic_review={...result.semantic_review,kind:'llm-judge',request_id:response.request_id,model_revision:response.model_revision,
   aggregation:'single',prompt_sha256:sha(prompt),provider_sha256:config.provider_sha256,config_sha256:digest(config)};
  return {result,execution:{schema:'apprentice.llm-judge-execution/0.1',source:hit?'replay':'live',started_at:started,finished_at:new Date().toISOString(),config,request,response,request_sha256:digest(request),response_sha256:sha(child.stdout)}};
 }catch(error){
  error.execution={schema:'apprentice.llm-judge-execution/0.1',status:'error',started_at:started,finished_at:new Date().toISOString(),config,request,
   request_sha256:digest(request),response_text:child.stdout||'',exit_code:child.status,process_error:child.error?.code||null};throw error;
 }
}
module.exports={judge,citationValue};
