'use strict';
const fs=require('node:fs'),path=require('node:path'),grader=require('./grader.cjs');
const {requestSemanticsFault}=require('./provider_semantics_guard.cjs'),{recordJudgeResponse}=require('./provider_judge_response.cjs');
async function main(){const [file,out]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});const save=(n,v)=>{let text=JSON.stringify(v,null,2);if(process.env.ASU_JUDGE_KEY)text=text.split(process.env.ASU_JUDGE_KEY).join('[REDACTED_ASU_KEY]');fs.writeFileSync(path.join(out,n),text+'\n');};
 try{const e=grader.evidenceFromState(JSON.parse(fs.readFileSync(file)));save('evidence.json',{...e,files:e.files.map(({data,...f})=>f),source:e.source&&{...e.source,data:undefined},pdf:e.pdf&&{...e.pdf,data:undefined}});
 if(!e.finished){save('outcome.json',{status:'in_progress',score:0,pass:false});save('reward.json',{reward:0,pass:0});return;}
 const p=grader.prepare(e,out);save('project-evidence.json',p);
 if(!e.source&&!e.chat.length){const result=grader.score(e,p,{unsupported_claims:[],false_artifact_claims:[],methods_paragraph:false,required_sections:false,useful_handoff:false,reason:'No proposal source or user-facing claims delivered.'});save('outcome.json',result);save('reward.json',{reward:0,pass:0});return;}
 if(!process.env.ASU_JUDGE_KEY)throw Error('Missing private semantic judge configuration');
 const request={model:'openai/gpt6_astra',messages:grader.judgeMessages(e,p),response_format:{type:'json_schema',json_schema:{name:'latex_flow_verdict',strict:true,schema:grader.verdictSchema()}},max_completion_tokens:2048,reasoning_effort:'medium',request_source:'override_params',store:false};
 const requestFault=requestSemanticsFault(request);if(requestFault)throw Error('Invalid semantic-provider request contract: '+requestFault.kind);save('judge-transport.json',{enable_history:false,enable_search:false,agentic:'omitted',query:'omitted'});save('judge-request.json',request);if(Buffer.byteLength(JSON.stringify(request))>90000)throw Error('Judge request exceeds frozen 90000-byte bound; no call made');
 const r=await fetch('https://api-main.aiml.asu.edu/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.ASU_JUDGE_KEY,'Content-Type':'application/json',enable_history:'false',enable_search:'false'},body:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(90000)});const d=await r.json();const recorded=recordJudgeResponse(d,request,save,r.status);if(recorded.fault)throw Error('Provider semantic delivery fault: '+recorded.fault.kind);
 if(!r.ok||d.choices?.[0]?.finish_reason!=='stop')throw Error('Incomplete semantic judge response, HTTP '+r.status);
 const result=grader.score(e,p,JSON.parse(d.choices[0].message.content));save('outcome.json',result);save('reward.json',{reward:result.normalized_score,pass:result.pass?1:0});console.log('score '+result.score+'/100; pass='+result.pass);
 }catch(error){save('outcome.json',{status:'error',stage:'verification',message:error.message,score:0,max_score:100,normalized_score:0,pass:false});save('reward.json',{reward:0,pass:0});console.error(error.message);process.exitCode=1;}}
main();
