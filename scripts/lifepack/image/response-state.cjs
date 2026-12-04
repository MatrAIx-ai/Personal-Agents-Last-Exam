'use strict';
const fs=require('node:fs'),path=require('node:path');
const {STATE_DIR,CONVERSATION_FILE,readJson,writeJson,taskConfig,Conn,serverArgs,stateOwner}=require('./lib.cjs');
const {recoverResponse}=require('./response-coordinator.cjs');
const JOURNAL=path.join(STATE_DIR,'service-response.json');
const ATTEMPTS=path.join(STATE_DIR,'event-attempts.json');
const persistence={
 readJournal:async()=>fs.existsSync(JOURNAL)?readJson(JOURNAL):null,
 writeJournal:async value=>writeJson(JOURNAL,value),
 record:async receipt=>writeJson(ATTEMPTS,[...(fs.existsSync(ATTEMPTS)?readJson(ATTEMPTS):[]),
  {session:readJson(CONVERSATION_FILE).session.id,source:'service-response',...receipt}]),
};
async function withResponseConnections(fn){
 const conns=new Map();
 const open=async(app,role)=>{
  if(!taskConfig().apps.includes(app)||!['agent','infra'].includes(role))throw Error('Unknown response connection');
  const key=app+':'+role;
  if(!conns.has(key))conns.set(key,await new Conn(app,process.execPath,serverArgs(app,role),'pale-response',stateOwner()).initialize());
  return conns.get(key);
 };
 try{return await fn(open);}finally{await Promise.allSettled([...conns.values()].map(c=>c.close()));}
}
async function recoverPending(open){
 const pending=await persistence.readJournal();if(!pending)return;
 await recoverResponse({app:pending.app,agent:await open(pending.app,'agent'),infra:await open(pending.app,'infra'),...persistence});
}
async function recoverBeforeBoundary(){
 if(await persistence.readJournal())await withResponseConnections(recoverPending);
}
module.exports={persistence,withResponseConnections,recoverPending,recoverBeforeBoundary};
