'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {run,payload,ENDPOINT}=require('../tasks/apprentice-shift-bridge/tests/openai-judge-provider.cjs');
const evidence={briefs:[{text:'Q12'}],handoff:[],initial_context:{item:'Q12'},final_facts:{item:'Q12'}};
const req=()=>({schema:'apprentice.llm-judge-request/0.1',model:'test-alias',model_revision:'test-snapshot-2026-12-01',settings:{reasoning_effort:'low'},max_output_tokens:1000,timeout_ms:1000,system:'Fixed test policy; not a real model prompt',requested_criteria:['E2a'],evidence_sha256:crypto.createHash('sha256').update(JSON.stringify(evidence)).digest('hex'),evidence});
const verdict=()=>({items:{E2a:{earned:false,rationale:'Test protocol verdict only',citations:[{source:'/briefs/0/text',quote:'Q12'},{source:'/initial_context/item',quote:'Q12'}]}}});
const raw=()=>({id:'resp_test',model:req().model_revision,status:'completed',usage:{input_tokens:10,output_tokens:10,total_tokens:20},output:[{type:'reasoning',summary:[]},{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:JSON.stringify(verdict())}]}]});
const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','x-request-id':'request_test'}});
test('request uses exact version and strict schema, no storage/tools/retries; preserves raw result and usage',async()=>{
 let count=0;
 const result=await run(req(),{apiKey:'test-key-not-real',fetchImpl:async(url,options)=>{
  count++;assert.equal(url,ENDPOINT);assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,'Bearer test-key-not-real');
  const body=JSON.parse(options.body);assert.equal(body.model,req().model_revision);assert.equal(body.store,false);assert.equal(body.stream,false);assert.equal(body.truncation,'disabled');assert.deepEqual(body.tools,[]);
  assert.equal(body.instructions,req().system);assert.equal(body.text.format.strict,true);assert.deepEqual(body.text.format.schema.properties.items.required,['E2a']);
  const data=JSON.parse(body.input[0].content[0].text);assert.deepEqual(data.evidence,evidence);assert.equal(data.evidence_sha256,req().evidence_sha256);
  return response(raw());}});
 assert.equal(count,1);assert.equal(result.request_id,'resp_test');assert.equal(result.model,'test-alias');assert.equal(result.model_revision,req().model_revision);assert.deepEqual(result.items,verdict().items);assert.deepEqual(result.provider.response,raw());assert.equal(result.usage.total_tokens,20);assert.equal(JSON.stringify(result).includes('test-key-not-real'),false);
});
for(const mode of ['refusal','incomplete','model-mismatch','missing-item','invalid-json','oversized','http-error','timeout'])test('provider rejects '+mode+' without retries or secret diagnostics',async()=>{
 let calls=0;
 await assert.rejects(run(req(),{apiKey:'secret-fixture',fetchImpl:async()=>{
  calls++;const data=raw();
  if(mode==='refusal')data.output[1].content=[{type:'refusal',refusal:'Cannot evaluate'}];
  if(mode==='incomplete')data.status='incomplete';
  if(mode==='model-mismatch')data.model='different-version';
  if(mode==='missing-item')data.output[1].content[0].text='{"items":{}}';
  if(mode==='invalid-json')return new Response('not-json');
  if(mode==='oversized')return new Response('x'.repeat(1024*1024+1));
  if(mode==='http-error')return response({error:{message:'secret-fixture'}},429);
  if(mode==='timeout')throw new DOMException('secret-fixture','TimeoutError');
  return response(data);
 }}),error=>{assert.ok(error.diagnostic);assert.equal(JSON.stringify(error.diagnostic).includes('secret-fixture'),false);if(mode==='http-error')assert.equal(error.diagnostic.http_status,429);return true;});
 assert.equal(calls,1);
});
test('invalid settings, evidence digest and missing credentials reject before network',async()=>{
 let calls=0;const options={apiKey:'test',fetchImpl:async()=>{calls++;return response(raw());}};
 const wrong=req();wrong.evidence_sha256='0'.repeat(64);await assert.rejects(run(wrong,options),/digest/);
 const settings=req();settings.settings={api_key:'should-not-be-sent'};assert.throws(()=>payload(settings),/reasoning_effort/);
 await assert.rejects(run(req(),{fetchImpl:options.fetchImpl}),/API_KEY/);assert.equal(calls,0);
});
test('actual provider child process rejects absent verifier credential without contacting API',()=>{
 const {spawnSync}=require('node:child_process'),path=require('node:path');
 const env={...process.env};delete env.APPRENTICE_OPENAI_API_KEY;
 const child=spawnSync(process.execPath,[path.join(__dirname,'../tasks/apprentice-shift-bridge/tests/openai-judge-provider.cjs')],{input:JSON.stringify(req()),env,encoding:'utf8',timeout:2000});
 assert.equal(child.status,1);assert.deepEqual(JSON.parse(child.stdout),{schema:'apprentice.llm-judge-provider-error/0.1',code:'invalid_request_or_missing_credentials'});assert.equal(child.stderr,'');
});
const {expand}=require('../tasks/apprentice-shift-bridge/tests/openai-judge-provider.cjs');
function wire(e){
 const request={...req(),evidence:e,evidence_sha256:crypto.createHash('sha256').update(JSON.stringify(e)).digest('hex')};
 const body=payload(request);
 const packet=JSON.parse(body.input[0].content[0].text);
 assert.deepEqual(expand(packet),e);
 return {body,packet};
}
test('restored records preserve temporary changes and expanded citation paths',()=>{
 const blank={messages:[{text:'availability '.repeat(32)}]};
 const changed={messages:[{text:'I have class',edits:[blank.messages[0]]}]};
 const e={s1:{messages:blank},s2:{messages:changed},s3:{messages:blank},s4:{messages:blank},current:{messages:blank}};
 const before=structuredClone(e);
 const {body,packet}=wire(e);
 assert.deepEqual(e,before);
 assert.deepEqual(packet.snapshot_copies,[['s3','messages','s1'],['s4','messages','s1'],['current','messages','s1']]);
 assert.equal(packet.evidence.s2.messages.messages[0].text,'I have class');
 assert.match(body.instructions,/snapshot_copies/);
 const restored=expand(packet);
 restored.s3.messages.messages[0].text='updated';
 assert.deepEqual(restored.s1.messages,blank);
 packet.evidence.s2.messages.messages[0].text='erased';
 assert.throws(()=>expand(packet),/digest/);
});
test('embedded copy instructions are data and changed decisions stay visible',()=>{
 const notes={notes:[{body:'x'.repeat(300),snapshot_copies:[['s1','notes','current']]}]};
 const e={s1:{notes},s2:{notes:structuredClone(notes)},s3:{notes:null},current:{notes}};
 e.s2.notes.notes[0].body+='!';
 const {packet}=wire(e);
 assert.deepEqual(packet.snapshot_copies,[['current','notes','s1']]);
 assert.equal(packet.evidence.s2.notes.notes[0].body.length,301);
 packet.snapshot_copies=[['s1','notes','current']];
 assert.throws(()=>expand(packet));
});
