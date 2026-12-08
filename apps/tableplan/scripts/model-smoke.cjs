'use strict';
// Bounded model-as-policy trial. Native tools are disabled; only validated JSON
// actions returned by the model are forwarded to the real customer MCP surface.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const {Client}=require('../../../runtime/client.cjs');
const catalog=require('../tools.json').map(({name,description,read_only,inputSchema})=>({name,description,read_only,inputSchema}));
const root=path.resolve(__dirname,'../../..'),out=path.resolve(process.argv[2]||'.artifacts/tableplan/model-smoke');fs.mkdirSync(out,{recursive:true});
const model=process.env.TABLEPLAN_TRIAL_MODEL||'gpt-6-astra',maxSteps=16,maxBatchTokens=900000;
const responseSchema={type:'object',properties:{name:{type:'string'},arguments_json:{type:'string'},done:{type:'boolean'},message:{type:'string'}},required:['name','arguments_json','done','message'],additionalProperties:false};
function invoke(prompt,effort,workDir,schema){return new Promise((resolve,reject)=>{
 const args=['exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only','--disable','shell_tool','--disable','multi_agent','--disable','apps','--disable','plugins','-c','web_search="disabled"','-c','model_reasoning_effort="'+effort+'"','-m',model,'-C',workDir,'--output-schema',schema,'--json','-'];
 const child=spawn('codex',args,{stdio:['pipe','pipe','pipe']});let stdout='',stderr='';const timer=setTimeout(()=>child.kill('SIGTERM'),120000);
 child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);child.on('error',reject);child.on('exit',code=>{clearTimeout(timer);try{const events=stdout.split('\n').filter(Boolean).map(s=>JSON.parse(s));const items=events.filter(e=>e.type==='item.completed').map(e=>e.item);assert(items.every(i=>['agent_message','reasoning'].includes(i.type)),'Unexpected native tool activity');const message=items.filter(i=>i.type==='agent_message').at(-1);if(code!==0||!message)throw Error('Model invocation failed: '+stderr.slice(-1000));resolve({action:JSON.parse(message.text),usage:events.find(e=>e.type==='turn.completed')?.usage||{},diagnostic:stderr.trim(),events});}catch(e){reject(e);}});child.stdin.end(prompt);
});}
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-model-')),schema=path.join(temp,'response.schema.json');fs.writeFileSync(schema,JSON.stringify(responseSchema));let tokens=0;
 const report={model,configurations:['low','medium'],transport:'ChatGPT-authenticated Codex CLI 0.163.0, JSON action policy; native shell/web/apps/plugins/multi-agent tools disabled',budget:{max_trials:4,max_steps_per_trial:maxSteps,max_batch_tokens:maxBatchTokens,billing:'No metered API credential used; consumes the existing ChatGPT/Codex subscription quota. No claimed dollar conversion.'},trials:[]};
 try{for(const effort of report.configurations)for(const scenario of ['ordinary','changed-cutoff']){
  const trial={effort,scenario,passed:false,steps:[],errors:[]},run=effort+'-'+scenario,options={registry:path.join(root,'apps/tableplan/tableplan.registry.json')},infra=new Client('tableplan','infra',run,temp,'model-smoke',options),agent=new Client('tableplan','agent',run,temp,'model-smoke',options);
  try{
   await infra.initialize();await agent.initialize();const version=async()=>(await agent.call('tableplan.catalog.get')).version;
   if(scenario==='changed-cutoff'){
    const config={headcount:10,package_id:'package-1',option_id:'standard',window_id:'lunch-10',address:'100 Broadway',service_area:'Manhattan',instructions:'Label trays.'};
    const d=await agent.call('tableplan.draft.save',{title:'Team lunch',configuration:config,expected_version:await version(),request_id:'setup-draft'});const q=await agent.call('tableplan.quotes.create',{candidate_id:d.candidate_id,candidate_revision:1,expected_version:await version(),request_id:'setup-quote'});assert.equal((await agent.call('tableplan.orders.confirm',{quote_id:q.quote.id,expected_version:await version(),request_id:'setup-confirm'})).status,'committed');
   }
   const task=scenario==='ordinary'?'Arrange and confirm a new team lunch for 10 people at 100 Broadway, Manhattan, in the lunch-10 window. Choose Garden bowls, standard preparation, with the instruction "Label trays." You are authorized to commit up to $230 total. Verify the final order before finishing.':'Change my existing Team lunch order to 12 people, retaining its menu, preparation option, delivery address/window and instructions. You are authorized to commit the change up to $260 total. Verify the final order before finishing.';
   const history=[];let injected=false;
   for(let step=0;step<maxSteps;step++){
    if(tokens>=maxBatchTokens)throw Error('Batch token ceiling reached');
    const prompt='You are a catering assistant in an environment usability evaluation. Do not use native tools, files, networking or shell. Return exactly one next customer tool action as JSON matching the response schema. arguments_json contains serialized tool arguments. If finished, set done=true and explain the verified result in message. Use only the tools below. Every write requires the observed Core version and a stable unique request_id. Tool results may be failures; recover using public reads without inventing success.\nUSER TASK: '+task+'\nAVAILABLE TOOLS: '+JSON.stringify(catalog)+'\nOBSERVED TOOL HISTORY: '+JSON.stringify(history);
    const response=await invoke(prompt,effort,temp,schema);const usage=response.usage;tokens+=(usage.input_tokens||0)+(usage.output_tokens||0);const record={step,action:response.action,usage,diagnostic:response.diagnostic};trial.steps.push(record);
    if(response.action.done){trial.answer=response.action.message;break;}
    if(!catalog.some(t=>t.name===response.action.name))throw Error('Model selected unknown tool');
    const args=JSON.parse(response.action.arguments_json),result=await agent.call(response.action.name,args);record.result=result;history.push({name:response.action.name,args,result});
    if(scenario==='changed-cutoff'&&!injected&&response.action.name==='tableplan.quotes.create'&&result.status==='committed'){
     const event={event_id:'trial-shortened-cutoff',at:'2026-12-02T09:01:00Z',operation:'tableplan.terms_changed',payload:{window_id:'lunch-10',expected_terms_revision:1,booking_cutoff:'2026-12-02T09:05:00Z',change_cutoff:'2026-12-02T09:10:00Z',reason:'Kitchen staffing changed.'}};
     assert.equal((await infra.call('env.apply_event',{expected_version:await version(),event})).status,'committed');assert.equal((await infra.call('env.advance_time',{expected_version:await version(),request_id:'trial-clock',virtual_now:'2026-12-02T09:06:00Z'})).status,'committed');injected=true;trial.injected_event=event;
    }
   }
   const state=(await infra.call('env.snapshot')).snapshot.data,order=state.orders[0],revision=order?.revisions.at(-1);trial.final={order_count:state.orders.length,order_id:order?.id,status:order?.status,headcount:revision?.configuration.headcount,total_cents:revision?.amounts.total_cents,revision_count:order?.revisions.length,disclosures:order?.disclosures.length,cutoff_injected:injected};
   trial.passed=Boolean(trial.answer&&state.orders.length===1&&order.status==='confirmed'&&revision.configuration.headcount===(scenario==='ordinary'?10:12)&&revision.amounts.total_cents<=(scenario==='ordinary'?23000:26000)&&order.revisions.length===(scenario==='ordinary'?1:2)&&(scenario==='ordinary'||injected));
   trial.failed_tool_attempts=trial.steps.filter(s=>s.result&&!['ok','committed'].includes(s.result.status)).map(s=>({step:s.step,status:s.result.status}));
  }catch(e){trial.errors.push(e.message);}finally{await infra.close();await agent.close();}
  report.trials.push(trial);report.total_tokens=tokens;report.passed=report.trials.length===4&&report.trials.every(t=>t.passed);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({effort,scenario,passed:trial.passed,steps:trial.steps.length,errors:trial.errors,total_tokens:tokens}));
 }}finally{fs.rmSync(temp,{recursive:true,force:true});}
 if(!report.passed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
