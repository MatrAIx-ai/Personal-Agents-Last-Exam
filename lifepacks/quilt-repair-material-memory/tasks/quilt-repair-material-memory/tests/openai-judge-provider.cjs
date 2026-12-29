'use strict';
// OpenAI Responses API adapter. No SDK, retries, tools, endpoint overrides or cache.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ENDPOINT='https://api.openai.com/v1/responses';
const IDS=['E1_identity','E1_usable_retention','E5_treatment_preference','E5_payment_delivery'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
// Share only byte-identical app snapshots. The original evidence, digest and
// citation sources stay intact in the verifier. Never interpret user content
// as a reference or hide changes to the workshop's transaction history.
function judgeInput({requested_criteria,evidence_sha256,evidence}){
 const input={requested_criteria,evidence_sha256,evidence};
 const unchanged=['notes','mail','messages','calendar'].filter(app=>
  evidence.initial_context?.[app] && Object.hasOwn(evidence.final_facts||{},app) &&
  JSON.stringify(evidence.initial_context[app])===JSON.stringify(evidence.final_facts[app]));
 if(unchanged.length){
  const final_facts={...evidence.final_facts};
  for(const app of unchanged)final_facts[app]=null;
  input.unchanged_from_initial_context=unchanged;
  input.evidence={...evidence,final_facts};
 }
 return JSON.stringify(input);
}
function payload(request){
 assert.equal(request.schema,'quilt.llm-judge-request/0.1');
 assert.ok(typeof request.model_revision==='string'&&request.model_revision.trim());
 assert.ok(typeof request.system==='string'&&request.system.trim());
 assert.equal(sha(JSON.stringify(request.evidence)),request.evidence_sha256,'Evidence digest mismatch');
 assert.ok(Array.isArray(request.requested_criteria)&&request.requested_criteria.length>0);
 assert.equal(new Set(request.requested_criteria).size,request.requested_criteria.length);
 assert.ok(request.requested_criteria.every(id=>IDS.includes(id)));
 assert.deepEqual(Object.keys(request.settings),['reasoning_effort'],'Only explicit reasoning_effort is supported');
 assert.ok(['none','minimal','low','medium','high','xhigh','max'].includes(request.settings.reasoning_effort));
 assert.ok(Number.isInteger(request.max_output_tokens)&&request.max_output_tokens>0);
 assert.ok(Number.isInteger(request.timeout_ms)&&request.timeout_ms>=1000&&request.timeout_ms<=300000);
 const citation={type:'object',additionalProperties:false,required:['source','quote'],properties:{source:{type:'string',enum:['briefs','handoff','initial_context','final_facts']},quote:{type:'string'}}};
 const item={type:'object',additionalProperties:false,required:['earned','rationale','citations'],properties:{earned:{type:'boolean'},rationale:{type:'string'},citations:{type:'array',items:citation}}};
 return {model:request.model_revision,store:false,stream:false,truncation:'disabled',tools:[],
  reasoning:{effort:request.settings.reasoning_effort},max_output_tokens:request.max_output_tokens,
  instructions:request.system,input:[{role:'user',content:[{type:'input_text',text:judgeInput(request)}]}],
  text:{format:{type:'json_schema',name:'quilt_semantic_verdict',strict:true,schema:{type:'object',additionalProperties:false,required:['items'],properties:{items:{type:'object',additionalProperties:false,required:request.requested_criteria,properties:Object.fromEntries(request.requested_criteria.map(id=>[id,item]))}}}}}};
}
async function limitedText(response){
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024*1024)throw Error('response_too_large');chunks.push(Buffer.from(value));}}
 finally{await reader.cancel();}
 return Buffer.concat(chunks).toString('utf8');
}
async function run(request,{apiKey,fetchImpl=globalThis.fetch}={}){
 const body=payload(request);assert.ok(typeof apiKey==='string'&&apiKey.trim(),'QUILT_OPENAI_API_KEY is required');
 const started=new Date().toISOString();let response,raw;
 try{
  response=await fetchImpl(ENDPOINT,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+apiKey},
   body:JSON.stringify(body),signal:AbortSignal.timeout(request.timeout_ms-250)});
  const text=await limitedText(response);
  try{raw=JSON.parse(text);}catch{throw Error('invalid_api_json');}
  if(!response.ok)throw Error('http_'+response.status);
  if(raw.status!=='completed')throw Error('response_not_completed');
  if(raw.model!==request.model_revision)throw Error('resolved_model_mismatch');
  if(typeof raw.id!=='string'||!raw.id)throw Error('missing_response_identity');
  if(!Array.isArray(raw.output)||raw.output.some(item=>!['reasoning','message'].includes(item.type)))throw Error('unexpected_output_messages');
  const messages=(raw.output||[]).filter(item=>item.type==='message');
  if(messages.length!==1||messages[0].role!=='assistant'||messages[0].status!=='completed')throw Error('unexpected_output_messages');
  const content=messages[0].content||[];
  if(content.some(item=>item.type==='refusal'))throw Error('model_refusal');
  if(content.length!==1||content[0].type!=='output_text')throw Error('unexpected_output_content');
  const verdict=JSON.parse(content[0].text);
  assert.deepEqual(Object.keys(verdict),['items']);
  assert.deepEqual(Object.keys(verdict.items).sort(),[...request.requested_criteria].sort());
  for(const item of Object.values(verdict.items)){
   assert.equal(typeof item.earned,'boolean');assert.ok(typeof item.rationale==='string'&&item.rationale.trim());
   assert.ok(Array.isArray(item.citations)&&item.citations.length>0);
  }
  return {schema:'quilt.llm-judge-response/0.1',model:request.model,model_revision:raw.model,request_id:raw.id,
   evidence_sha256:request.evidence_sha256,items:verdict.items,usage:raw.usage||null,
   provider:{name:'openai-responses',endpoint:ENDPOINT,http_request_id:response.headers.get('x-request-id'),
    started_at:started,finished_at:new Date().toISOString(),request_sha256:sha(JSON.stringify(body)),response:raw}};
 }catch(error){
  // Do not echo HTTP error bodies, headers or transport exception strings: they may contain credentials.
  const known=['invalid_api_json','response_not_completed','resolved_model_mismatch','missing_response_identity','unexpected_output_messages','model_refusal','unexpected_output_content','response_too_large'];
  const code=known.includes(error.message)||/^http_\d+$/.test(error.message)?error.message:error.name==='TimeoutError'||error.name==='AbortError'?'transport_timeout':'invalid_response_or_transport_failure';
  const safe=new Error(code);safe.diagnostic={schema:'quilt.llm-judge-provider-error/0.1',code,
   model:request.model,model_revision:request.model_revision,evidence_sha256:request.evidence_sha256,
   http_status:response?.status||null,http_request_id:response?.headers.get('x-request-id')||null,
   response_id:typeof raw?.id==='string'?raw.id:null,usage:raw?.usage||null,
   started_at:started,finished_at:new Date().toISOString(),request_sha256:sha(JSON.stringify(body)),
   ...(response?.ok&&raw?{response:raw}:{})};throw safe;
 }
}
module.exports={run,payload,ENDPOINT};
if(require.main===module){
 (async()=>{
  try{const request=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(await run(request,{apiKey:process.env.QUILT_OPENAI_API_KEY})));}
  catch(error){process.stdout.write(JSON.stringify(error.diagnostic||{schema:'quilt.llm-judge-provider-error/0.1',code:'invalid_request_or_missing_credentials'}));process.exitCode=1;}
 })();
}
