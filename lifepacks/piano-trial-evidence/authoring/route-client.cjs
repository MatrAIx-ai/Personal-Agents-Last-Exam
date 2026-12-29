'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const commands=require('./commands.json');
async function withConns(role,run,act){
 assert.equal(role,'agent');
 const children=[],clients=new Map(),counts={},calls=[];
 async function start([app,config]){
  const p=spawn(config.command,config.args,{stdio:['pipe','pipe','inherit']});
  children.push(p);
  const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]();
  let seq=0;
  async function send(method,params={},notify=false){
   const id=notify?undefined:++seq;
   p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
   if(notify)return;
   const next=await lines.next();
   assert(!next.done,app+' closed during '+method);
   const reply=JSON.parse(next.value);
   assert.equal(reply.id,id);
   assert(!reply.error&&reply.result&&!reply.result.isError,app+' failed '+method);
   return reply.result;
  }
  await send('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:run,version:'1'}});
  await send('notifications/initialized',{},true);
  const tools=(await send('tools/list')).tools;
  counts[app]=tools.length;
  clients.set(app,{async call(name,args={}){
   assert(tools.some(t=>t.name===name),name);
   const r=(await send('tools/call',{name,arguments:args})).structuredContent;
   calls.push([name,r.status]);
   return r;
  }});
 }
 try{
  await Promise.all(Object.entries(commands).map(start));
  await act(app=>clients.get(app));
  console.log(JSON.stringify({session:process.argv[2],counts,calls}));
 }finally{
  for(const p of children)p.stdin.end();
 }
}
module.exports={withConns};
