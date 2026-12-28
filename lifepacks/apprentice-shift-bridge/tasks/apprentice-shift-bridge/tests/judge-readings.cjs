'use strict';
// Only the trusted verifier bundle can supply readings. Never search the
// workspace, the snapshot, the environment or an Agent-provided path.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {payload,ENDPOINT}=require('./openai-judge-provider.cjs');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const hash=x=>sha(JSON.stringify(x));
const file=path.join(__dirname,'judge-readings.json');
const adapter=path.join(__dirname,'openai-judge-provider.cjs');
const schema='apprentice.openai-readings/1';
function portable(config){
 return {...config,provider_script:path.basename(adapter)};
}
function load(){
 if(!fs.existsSync(file))return null;
 const book=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.equal(book.schema,schema);
 return book;
}
function validate(request,response){
 const p=response.provider,raw=p.response;
 assert.equal(p.name,'openai-responses');
 assert.equal(p.endpoint,ENDPOINT);
 assert.ok(typeof p.http_request_id==='string'&&p.http_request_id.trim());
 assert.equal(p.request_sha256,hash(payload(request)));
 assert.equal(raw.status,'completed');
 assert.equal(raw.model,request.model_revision);
 assert.equal(raw.id,response.request_id);
 assert.ok(raw.id.startsWith('resp_'));
 assert.deepEqual(raw.usage,response.usage);
 assert.ok(raw.usage.input_tokens>0&&raw.usage.output_tokens>0);
 assert.ok(raw.output.every(o=>['reasoning','message'].includes(o.type)));
 const messages=raw.output.filter(o=>o.type==='message');
 assert.equal(messages.length,1);
 const [m]=messages;
 assert.equal(m.role,'assistant');
 assert.equal(m.status,'completed');
 assert.equal(m.content.length,1);
 assert.equal(m.content[0].type,'output_text');
 assert.deepEqual(JSON.parse(m.content[0].text),{items:response.items});
}
function lookup(book,config,request){
 if(!book||!require('node:util').isDeepStrictEqual(book.config,portable(config)))return null;
 const hit=book.readings[hash(request)];
 if(!hit)return null;
 assert.equal(hash(hit.response),hit.response_sha256,'Stored response digest mismatch');
 validate(request,hit.response);
 return hit.response;
}
function collect(executions){
 assert.ok(executions.length);
 const book={schema,config:portable(executions[0].config),readings:{}};
 for(const e of executions){
  assert.equal(e.schema,'apprentice.llm-judge-execution/0.1');
  assert.equal(e.source,'live');
  assert.deepEqual(portable(e.config),book.config);
  assert.equal(book.config.provider_sha256,sha(fs.readFileSync(adapter)));
  assert.equal(book.config.prompt_sha256,sha(fs.readFileSync(path.join(__dirname,'semantic-judge-prompt.md'))));
  assert.equal(hash(e.request),e.request_sha256);
  assert.equal(hash(e.response),e.response_sha256);
  assert.ok(!Object.hasOwn(book.readings,e.request_sha256),'Duplicate reading');
  validate(e.request,e.response);
  book.readings[e.request_sha256]={response:e.response,response_sha256:e.response_sha256};
 }
 return book;
}
module.exports={collect,load,lookup,adapter};
if(require.main===module){
 const book=collect(process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8'))));
 fs.writeFileSync(file,JSON.stringify(book,null,2)+'\n',{flag:'wx',mode:0o600});
}
