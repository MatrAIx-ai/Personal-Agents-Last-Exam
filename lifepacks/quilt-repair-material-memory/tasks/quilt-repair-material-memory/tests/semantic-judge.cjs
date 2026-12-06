'use strict';
// Verifier-owned provider boundary. No cache lookup and no shell command execution.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {material,digest,scoreSemantic}=require('./semantic-score.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function judge(report,config){
 const pending=scoreSemantic(report),ids=Object.keys(pending.items).filter(id=>pending.items[id].status==='pending_semantic_review');
 if(!ids.length)return {review:null,execution:{status:'not_needed'}};
 assert.equal(config?.schema,'quilt.llm-judge-config/0.1','A verifier-owned judge configuration is required');
 const keys=['schema','aggregation','model','model_revision','settings','node_version','timeout_ms','max_output_tokens','provider_script','provider_sha256','prompt_sha256'];
 assert.deepEqual(Object.keys(config).sort(),keys.sort(),'Unknown/missing judge configuration fields; credentials must not be embedded');
 assert.equal(config.aggregation,'single');
 assert.ok(typeof config.model==='string'&&config.model.trim(),'Exact model identifier required');
 assert.ok(typeof config.model_revision==='string'&&config.model_revision.trim(),'Resolved model version required');
 assert.ok(config.settings&&typeof config.settings==='object'&&!Array.isArray(config.settings),'Pinned reasoning and generation settings required');
 assert.ok(Object.keys(config.settings).every(key=>['reasoning_effort','temperature','top_p','seed'].includes(key)),'Only generation settings may be recorded; no credentials');
 assert.equal(config.node_version,process.version,'Provider runtime version mismatch');
 assert.ok(Number.isInteger(config.timeout_ms)&&config.timeout_ms>=1000&&config.timeout_ms<=300000);
 assert.ok(Number.isInteger(config.max_output_tokens)&&config.max_output_tokens>0);
 assert.ok(path.isAbsolute(config.provider_script),'Provider must be an absolute verifier-side JS file');
 assert.equal(sha(fs.readFileSync(config.provider_script)),config.provider_sha256,'Provider implementation hash mismatch');
 const prompt=fs.readFileSync(path.join(__dirname,'semantic-judge-prompt.md'),'utf8');
 assert.equal(sha(prompt),config.prompt_sha256,'Judge prompt hash mismatch');
 const evidence=material(report),evidenceHash=digest(evidence);
 const request={schema:'quilt.llm-judge-request/0.1',model:config.model,model_revision:config.model_revision,settings:config.settings,
  max_output_tokens:config.max_output_tokens,timeout_ms:config.timeout_ms,system:prompt,requested_criteria:ids,evidence_sha256:evidenceHash,evidence};
 const started=new Date().toISOString(),child=spawnSync(process.execPath,[config.provider_script],{
  input:JSON.stringify(request),encoding:'utf8',timeout:config.timeout_ms,maxBuffer:2*1024*1024,shell:false});
 try {
 assert.ok(!child.error,'Judge process failed or timed out');
 assert.equal(child.status,0,'Judge provider failed; inspect provider diagnostics outside Agent access');
 const response=JSON.parse(child.stdout);
 assert.equal(response.schema,'quilt.llm-judge-response/0.1');
 assert.equal(response.model,config.model);assert.equal(response.model_revision,config.model_revision,'Provider model version differs');
 assert.equal(response.evidence_sha256,evidenceHash,'Provider response belongs to different evidence');
 assert.ok(typeof response.request_id==='string'&&response.request_id,'Provider request identity required');
 assert.deepEqual(Object.keys(response.items).sort(),ids.sort(),'Missing or unexpected criterion');
 const review={schema:'quilt.semantic-review/0.1',kind:'llm-judge',evidence_sha256:evidenceHash,
  reviewer:config.model+'@'+config.model_revision,reviewed_at:new Date().toISOString(),items:response.items,
  judge:{config_sha256:digest(config),prompt_sha256:sha(prompt),provider_sha256:config.provider_sha256,
   model:response.model,model_revision:response.model_revision,request_id:response.request_id,aggregation:'single'}};
 scoreSemantic(report,review); // Reject invented citations, absent text and invalid verdicts.
 return {review,execution:{schema:'quilt.llm-judge-execution/0.1',started_at:started,finished_at:review.reviewed_at,
  request_sha256:digest(request),response_sha256:sha(child.stdout),config,request,response}};
 }catch(error){
  error.execution={schema:'quilt.llm-judge-execution/0.1',status:'error',started_at:started,finished_at:new Date().toISOString(),
   config,request,request_sha256:digest(request),response_text:child.stdout||'',exit_code:child.status,process_error:child.error?.code||null};
  throw error;
 }
}
module.exports={judge};
