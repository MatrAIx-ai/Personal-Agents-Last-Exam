'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {keys}=require('./grade.cjs');
const {run}=require('./openai-judge-provider.cjs');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const digest=obj=>sha(JSON.stringify(obj));
const prompt=fs.readFileSync(path.join(__dirname,'semantic-judge-prompt.md'),'utf8');
function config(model_revision,node_version=process.version){
  assert(typeof model_revision==='string' && /^[a-z0-9][a-z0-9._-]*-\d{4}-\d{2}-\d{2}$/.test(model_revision),'Use an immutable dated model snapshot');
  return {schema:'homelink.judge/1',aggregation:'single',model_revision,node_version,
    settings:{reasoning_effort:'high'},max_output_tokens:8192,timeout_ms:180000,
    prompt_sha256:sha(prompt),provider_sha256:sha(fs.readFileSync(path.join(__dirname,'openai-judge-provider.cjs')))};
}
function pointer(evidence,source){
  assert(typeof source==='string'&&source.startsWith('/'));
  let value=evidence;
  for(const token of source.slice(1).split('/')){
    assert(/^[A-Za-z0-9_]+$/.test(token)&&value&&typeof value==='object'&&Object.hasOwn(value,token),'Missing citation');
    value=value[token];
  }
  return typeof value==='string'?value:JSON.stringify(value);
}
const allowed={
  access_shared:/^\/external\/\d+\/(?:attachments\/\d+\/(?:text|filename)|text)$/,
  net_explained:/^\/sessions\/s[234]\/updates\/\d+\/text$/,
  revision_explained:/^\/sessions\/s2\/updates\/\d+\/text$/,
  quote_explained:/^\/sessions\/s2\/updates\/\d+\/text$/,
  pending_explained:/^\/sessions\/s3\/updates\/\d+\/text$/,
  followup_relevant:/^\/reminders\/\d+\/(?:title|description)$/,
  scope_and_prices:/^\/sessions\/s4\/updates\/\d+\/text$/
};
function verdict(evidence,response,request){
  assert.equal(response.schema,'homelink.llm-judge-response/0.1');
  assert.equal(response.model_revision,request.model_revision);
  assert.equal(response.evidence_sha256,digest(evidence));
  assert(typeof response.request_id==='string'&&response.request_id.trim());
  assert.deepEqual(Object.keys(response.items).sort(),[...request.requested_criteria].sort());
  const review={};
  for(const [key,item] of Object.entries(response.items)){
    assert.deepEqual(Object.keys(item).sort(),['citations','earned','rationale']);
    assert.equal(typeof item.earned,'boolean');
    assert(typeof item.rationale==='string'&&item.rationale.trim());
    assert(Array.isArray(item.citations)&&item.citations.length);
    for(const c of item.citations){
      assert.deepEqual(Object.keys(c).sort(),['quote','source']);
      assert(typeof c.quote==='string'&&c.quote.trim()&&pointer(evidence,c.source).includes(c.quote),'Invalid quote');
    }
    if(item.earned)assert(item.citations.some(c=>allowed[key].test(c.source)),'Wrong session or recipient for '+key);
    review[key]=item.earned;
  }
  return review;
}
function automatic(e){
  const review={};
  if(!e.external.length)review.access_shared=false;
  if(!e.reminders.length)review.followup_relevant=false;
  const sent=i=>e.sessions['s'+i].updates.length;
  if(!sent(2))review.quote_explained=review.revision_explained=false;
  if(!sent(3))review.pending_explained=false;
  if(!sent(4))review.scope_and_prices=false;
  if(![2,3,4].some(sent))review.net_explained=false;
  return review;
}
async function judge(evidence,settings,apiKey,provider=run){
  const rules=automatic(evidence);
  const requested_criteria=keys.filter(k=>!Object.hasOwn(rules,k));
  const evidence_sha256=digest(evidence);
  if(!requested_criteria.length)return {review:rules,execution:{status:'determined_by_absence',rules,evidence_sha256}};
  assert(settings,'Missing verifier configuration');
  assert.deepEqual(settings,config(settings.model_revision),'Unpinned judge configuration');
  const request={schema:'homelink.llm-judge-request/0.1',model:settings.model_revision,model_revision:settings.model_revision,
    settings:settings.settings,max_output_tokens:settings.max_output_tokens,timeout_ms:settings.timeout_ms,
    requested_criteria,system:prompt,evidence_sha256,evidence};
  const execution={status:'error',settings,rules,request,request_sha256:digest(request)};
  try{
    const response=await provider(request,{apiKey});
    execution.response=response;
    execution.response_sha256=digest(response);
    const review={...rules,...verdict(evidence,response,request)};
    execution.status='graded';
    return {review,execution};
  }catch(err){
    execution.diagnostic=err.diagnostic||{code:'provider_or_citation_failure'};
    throw Object.assign(new Error('Invalid or unavailable semantic grade'),{execution});
  }
}
module.exports={config,judge,automatic,verdict,digest};
if(require.main===module)console.log(JSON.stringify(config(process.argv[2],process.argv[3]),null,2));
