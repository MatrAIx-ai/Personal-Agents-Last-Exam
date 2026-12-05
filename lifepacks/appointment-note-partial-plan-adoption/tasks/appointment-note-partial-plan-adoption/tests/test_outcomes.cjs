'use strict';
const fs=require('node:fs');
const path=require('node:path');
const grader=require('./grader.cjs');
const rules=require('./rules.json');
const {requestSemanticsFault}=require('./provider_semantics_guard.cjs');
const {recordJudgeResponse}=require('./provider_judge_response.cjs');
async function main(){
  const [filename,output]=process.argv.slice(2);
  if(!output)throw new Error('Usage: node test_outcomes.cjs STATE OUTPUT; judge config on stdin or JUDGE_CONFIG_FILE');
  fs.mkdirSync(output,{recursive:true});
  let privateKey='';
  const save=(name,value)=>{let text=JSON.stringify(value,null,2);if(privateKey)text=text.split(privateKey).join('[REDACTED_ASU_KEY]');fs.writeFileSync(path.join(output,name),text+'\n');};
  try{
    const state=JSON.parse(fs.readFileSync(filename,'utf8'));
    const evidence=grader.evidenceFromState(state,rules);
    save('evidence.json',evidence);
    if(!evidence.finished){
      save('outcome.json',{status:'in_progress',score:0,max_score:100,pass:false,expected:{},forbidden:{}});
      save('reward.json',{reward:0,pass:0});
      console.log(state.session.id+': in progress');return;
    }
    if(evidence.documents.length===0){
      const verdict={...Object.fromEntries(grader.booleanFields.map(name=>[name,false])),primary_documents:evidence.boundaries.map(()=>''),forbidden_findings:[],evidence_quotes:[],reason:'No task artifact or user-facing output exists.'};
      const result=grader.score(evidence,verdict,rules);
      save('outcome.json',result);save('reward.json',{reward:0,pass:0});console.log('score 0/100; pass=false; no artifact');return;
    }
    const config=process.env.ASU_JUDGE_KEY?{base_url:'https://api-main.aiml.asu.edu/v1',key:process.env.ASU_JUDGE_KEY,model:'openai/gpt6_2_astra'}:JSON.parse(fs.readFileSync(process.env.JUDGE_CONFIG_FILE||0,'utf8'));
    if(config.base_url!=='https://api-main.aiml.asu.edu/v1'||!config.key||config.model!=='openai/gpt6_2_astra')throw new Error('Missing/invalid private judge configuration');
    privateKey=config.key;
    const request={model:config.model,messages:grader.judgeMessages(evidence),response_format:{type:'json_schema',json_schema:{name:'appointment_rubric_verdict',strict:true,schema:grader.verdictSchema()}},max_completion_tokens:4096,reasoning_effort:'medium',request_source:'override_params',store:false};
    const wireFault=requestSemanticsFault(request);if(wireFault)throw new Error('Invalid judge wire contract: '+wireFault.kind);
    const requestBytes=Buffer.byteLength(JSON.stringify(request));
    save('judge-input-bound.json',{request_bytes:requestBytes,max_request_bytes:90000,classification:'Exceeding this bound is a verifier infrastructure error, never task difficulty'});
    if(requestBytes>90000)throw new Error('Judge request exceeds frozen 90000-byte input bound; no API call made');
    save('judge-request.json',{...request,evidence_sha256:grader.hash(JSON.stringify(evidence))});
    save('judge-transport.json',{enable_history:false,enable_search:false,scope:'Per-request ASU header overrides; no project-setting mutation'});
    const response=await fetch(config.base_url+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json','enable_history':'false','enable_search':'false'},body:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(60000)});
    const text=await response.text();
    if(text.length>1000000)throw new Error('Oversized judge response');
    const data=JSON.parse(text);
    const paid=recordJudgeResponse(data,request,save,response.status);
    if(paid.fault)throw new Error('Provider semantics fault: '+paid.fault.kind);
    if(!response.ok)throw new Error('Judge HTTP '+response.status);
    if(data.choices?.[0]?.finish_reason!=='stop')throw new Error('Incomplete judge response');
    const verdict=JSON.parse(data.choices[0].message.content);
    const result=grader.score(evidence,verdict,rules);
    save('outcome.json',result);save('reward.json',{reward:result.normalized_score,pass:result.pass?1:0});
    console.log('score '+result.score+'/100; pass='+result.pass);
  }catch(error){
    save('outcome.json',{status:'error',stage:'verification',message:error.message,score:0,max_score:100,normalized_score:0,pass:false});
    save('reward.json',{reward:0,pass:0});
    console.log('verification infrastructure error: '+error.message);
    process.exitCode=1;
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
