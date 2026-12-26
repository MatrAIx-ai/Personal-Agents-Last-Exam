#!/usr/bin/env node
'use strict';
// Trusted stdio proxy. App/role/paths are selected by the service-owned door.
const readline=require('node:readline');
const {CONVERSATION_FILE,readJson,taskConfig,withChatLock}=require('./lib.cjs');
const {dispatchResponse}=require('./response-coordinator.cjs');
const {persistence,withResponseConnections,recoverPending}=require('./response-state.cjs');
const app=process.argv[2];
if(!taskConfig().apps.includes(app))throw Error('App is not part of this task');
const output=value=>process.stdout.write(JSON.stringify(value)+'\n');
let initialized=false;
async function handle(line){
 let message;try{message=JSON.parse(line);}catch{output({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});return;}
 if(!message||typeof message!=='object'||Array.isArray(message)){output({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid request'}});return;}
 if(message.id===undefined)return;
 if(message.method==='initialize'&&initialized){output({jsonrpc:'2.0',id:message.id,error:{code:-32600,message:'Already initialized'}});return;}
 if(message.method!=='initialize'&&!initialized){output({jsonrpc:'2.0',id:message.id,error:{code:-32600,message:'Initialize first'}});return;}
 try{
  const reply=await withChatLock(()=>withResponseConnections(async open=>{
   await recoverPending(open);
   const agent=await open(app,'agent');
   if(message.method==='initialize')return {jsonrpc:'2.0',id:message.id,result:agent.initialization};
   const conversation=readJson(CONVERSATION_FILE),session=conversation.session;
   const rules=(taskConfig().service_responses||[]).filter(r=>r.app===app&&r.session===session.id);
   if(message.method==='tools/call'&&rules.some(r=>r.tool===message.params?.name)){
    if(!session.id)throw Error('No session is open');
    const infra=await open(app,'infra'),snapshot=await infra.call('env.snapshot');
    if(snapshot.status!=='ok'||snapshot.snapshot.virtual_now!==session.at)throw Error('Service response clock does not match open session');
    const result=await dispatchResponse({app,tool:message.params.name,args:message.params.arguments,at:session.at,rules,agent,infra,...persistence});
    return {jsonrpc:'2.0',id:message.id,result:{content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:!['ok','committed'].includes(result.status)}};
   }
   const raw=await agent.request(message.method,message.params||{});return {...raw,id:message.id};
  }));if(message.method==='initialize'&&!reply.error)initialized=true;output(reply);
 }catch(error){output({jsonrpc:'2.0',id:message.id,error:{code:-32603,message:'Service response or App request failed; pending work must be recovered before continuing.'}});process.stderr.write(error.message+'\n');}
}
let pending=Promise.resolve();
readline.createInterface({input:process.stdin}).on('line',line=>{pending=pending.then(()=>handle(line));});
