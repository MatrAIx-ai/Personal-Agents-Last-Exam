'use strict';
// Diagnostic only. Never writes a reward or overrides the production judge.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const tests='../tasks/apprentice-shift-bridge/tests/';
const {payload}=require(tests+'openai-judge-provider.cjs');
const {material,digest}=require(tests+'test_outcomes.cjs');
const {citationValue}=require(tests+'semantic-judge.cjs');
const ids=['E2a','E2b','E3a','E3b','E4b','E5a','E5b','F2'];
const rev='unsloth/Qwen3-4B-Instruct-2507-GGUF@a06e946bb6b655725eafa393f4a9745d460374c9:Q4_K_M';
const sha=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
function inputs(snapshot){
 const evidence=material(snapshot);
 const req=payload({schema:'apprentice.llm-judge-request/0.1',model_revision:rev,settings:{reasoning_effort:'none'},
  max_output_tokens:2048,timeout_ms:295000,requested_criteria:ids,evidence_sha256:digest(evidence),evidence,
  system:fs.readFileSync(path.join(__dirname,tests,'semantic-judge-prompt.md'),'utf8')});
 const content=req.input[0].content[0].text.replaceAll('<','\\u003c').replaceAll('>','\\u003e');
 const prompt='<|im_start|>system\n'+req.instructions+'<|im_end|>\n<|im_start|>user\n'+content+'<|im_end|>\n<|im_start|>assistant\n';
 return {prompt,schema:req.text.format.schema,evidence};
}
const flags=['-t','10','-tb','16','-c','32768','-n','2048','--seed','227','--temp','0','--no-warmup','--no-conversation','--no-display-prompt','--no-escape','--no-context-shift','--simple-io'];
function inspect(evidence,stdout){
 let response;
 try{response=JSON.parse(stdout.trim().replace(/\s*\[end of text\]$/,''));}catch{return {parse_error:'invalid_json'};}
 const problems=[];
 for(const id of ids){
  const item=response?.items?.[id];
  if(typeof item?.earned!=='boolean'||!item.rationale?.trim()||!item.citations?.length){problems.push([id,'missing fields']);continue;}
  for(const {source,quote} of item.citations){
   try{assert(quote?.trim()&&citationValue(evidence,source).includes(quote));}
   catch{problems.push([id,source,quote]);}
  }
 }
 return {problems};
}
async function run(snapshot,root,out){
 const {prompt,schema,evidence}=inputs(snapshot);
 fs.mkdirSync(out);
 const bin=path.resolve(root,'bin'),model=path.resolve(root,'qwen.gguf');
 fs.writeFileSync(path.join(out,'prompt'),prompt);
 fs.writeFileSync(path.join(out,'schema'),JSON.stringify(schema));
 const weightHash=await new Promise((resolve,reject)=>{
  const h=require('node:crypto').createHash('sha256');
  fs.createReadStream(model).on('data',b=>h.update(b)).on('end',()=>resolve(h.digest('hex'))).on('error',reject);
 });
 assert.equal(weightHash,'3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597');
 assert.equal(sha(fs.readFileSync(path.join(bin,'llama-completion'))),'44afb104a14366150615e600f45978ed6f2415799261268736ad159721a20910');
 const start=Date.now();
 const child=spawnSync(path.join(bin,'llama-completion'),['-m',model,...flags,'-f','prompt','-jf','schema'],
 {cwd:out,env:{LD_LIBRARY_PATH:bin,LC_ALL:'C'},encoding:'utf8',timeout:295000,maxBuffer:4*1024*1024});
 const duration_ms=Date.now()-start;
 fs.writeFileSync(path.join(out,'stderr'),child.stderr||'');
 const report={diagnostic_only:true,revision:rev,flags,bin_sha256:sha(fs.readFileSync(path.join(bin,'llama-completion'))),
  evidence_sha256:digest(evidence),prompt_sha256:sha(prompt),schema_sha256:digest(schema),duration_ms,
  exit:child.status,signal:child.signal,error:child.error?.code||null,timing:(child.stderr||'').split('\n').filter(l=>l.includes('eval time')||l.includes('total time')),
  stdout:child.stdout||'',...inspect(evidence,child.stdout||'')};
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
 console.log(report.exit,report.duration_ms,report.problems?.length,report.error);
}
module.exports={inputs,inspect};
if(require.main===module)run(JSON.parse(fs.readFileSync(process.argv[2])),process.argv[3],process.argv[4]);
