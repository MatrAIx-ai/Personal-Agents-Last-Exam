#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {STATE_DIR,PRIVATE_DIR,readJson,writeJson,withChatLock}=require('./lib.cjs');
const {model,task,init,open,advance,close}=require('./workspace.cjs');
const {deliver,mailbox}=require('./delivery.cjs');
const worldFile=path.join(STATE_DIR,'trip.json');
const schema=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const text={type:'string',minLength:1,maxLength:8000};
const extra=[
  {name:'trip.deliver',description:'Publish a local messages.send id to its fixed private inbox and verify receipt. Safe to repeat by id.',inputSchema:schema({id:text})},
  {name:'trip.wait',description:'Advance to this minute past 20:00 local this evening. All App revisions can change.',inputSchema:schema({minute:{type:'integer',minimum:0,maximum:10}})},
  {name:'chat.send',description:'Ask Taylor privately. A question can advance all App clocks and versions.',inputSchema:schema({text})},
  {name:'chat.history',description:'Read conversation history and current simulated time.',inputSchema:schema({})}
];
const validators=new Map(extra.map(t=>[t.name,require(path.join(require('./lib.cjs').PALE_ROOT,'runtime/core/schema.cjs')).compile(t.inputSchema,__dirname)]));
const definitions=w=>[...Object.values(w.apps).flatMap(s=>model.definitions(s,'agent')),...extra];
const minuteAt=(s,n)=>s.at.slice(0,14)+String(n).padStart(2,'0')+s.at.slice(16);
function ask(w,text) {
  const s=w.session;
  w.chat.push({role:'assistant',session:s.id,at:w.now,text});
  let reply=null;
  if(!s.asked && /\?|^(?:please (?:clarify|confirm)|can you|could you|who |what |which |should |did |does |is |are )/i.test(text.trim())) {
    s.asked=true;
    const rule=s.replies.find(r=>new RegExp(r.match.pattern,'i').test(text));
    const target=minuteAt(s,rule?2:4);
    if(w.now<=target) {
      advance(w,target);
      if(rule) {
        reply={role:'user',session:s.id,at:w.now,text:rule.text};
        w.chat.push(reply);
      }
    }
  }
  return {status:'ok',reply,now:w.now};
}
async function call(w,name,args) {
  const session=w.session;
  if(!session||session.closed) return {status:'permission_denied'};
  const entry={session:session.id,at:w.now,name,args};
  const app=name.split('.')[0];
  let result;
  if(validators.has(name)&&!validators.get(name)(args)) result={status:'invalid_arguments'};
  else if(name==='trip.wait') {
    const target=minuteAt(session,args.minute);
    if(target<w.now||target>session.close) result={status:'invalid_time'};
    else {advance(w,target);result={status:'ok',now:w.now};}
  } else if(name==='chat.history') result={status:'ok',messages:w.chat,now:w.now};
  else if(name==='chat.send') result=ask(w,args.text);
  else if(name==='trip.deliver') result=await deliver(model,w,task.routes,args.id);
  else if(Object.hasOwn(w.apps,app)) {
    const out=model.execute(w.apps[app],'agent',name,args);
    w.apps[app]=out.state;
    result=out.result;
    if(app==='fernshelf'&&result.status==='committed'&&!result.duplicate) {
      entry.visibility=model.get(app).plugin.visibility(out.state.data,w.now);
      entry.audience=out.state.data.albums.map(a=>({id:a.id,title:a.title,members:a.members.filter(m=>m.status==='joined').map(m=>m.person_id),items:a.item_ids}));
    }
  } else result={status:'permission_denied'};
  w.calls.push({...entry,result});
  return result;
}
async function server() {
  let initialized=false,ready=false;
  const lines=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity});
  const respond=(id,data)=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...data})+'\n');
  for await(const line of lines) {
    let id=null;
    try {
      const msg=JSON.parse(line);
      id=msg.id;
      if(id===undefined) {if(msg.method==='notifications/initialized') ready=initialized;continue;}
      let result;
      if(msg.method==='initialize'&&!initialized) {
        initialized=true;
        result={protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'trip',version:'1.0.0'}};
      } else if(msg.method==='ping') result={};
      else if(!ready || !['tools/list','tools/call'].includes(msg.method)) {respond(id,{error:{code:-32601,message:'Unavailable'}});continue;}
      else result=await withChatLock(async()=>{
        const w=readJson(worldFile);
        if(msg.method==='tools/list') return {tools:definitions(w)};
        const {name,arguments:args={}}=msg.params;
        if(typeof name!=='string'||!args||typeof args!=='object'||Array.isArray(args)) throw Error('Invalid request');
        const r=await call(w,name,args);
        writeJson(worldFile,w);
        return {structuredContent:r,content:[{type:'text',text:JSON.stringify(r)}],isError:!['ok','committed'].includes(r.status)};
      });
      respond(id,{result});
    } catch(e) {
      console.error(e.stack);
      respond(id,{error:{code:-32603,message:'Service error. Inspect before retrying.'}});
    }
  }
}
async function main(command,target) {
  fs.mkdirSync(STATE_DIR,{recursive:true});
  if(command==='mcp') return server();
  return withChatLock(async()=>{
    if(command==='init') {
      if(fs.existsSync(worldFile)) throw Error('Trial already initialized');
      writeJson(worldFile,init());
      return;
    }
    const w=readJson(worldFile);
    if(command==='session') {
      const data=fs.readFileSync(0);
      const hash=crypto.createHash('sha256').update(data).digest('hex');
      const keys=fs.readdirSync(path.join(PRIVATE_DIR,'steps')).sort();
      const idx=keys.findIndex(k=>k.endsWith('-'+hash));
      if(idx<0) throw Error('Unauthenticated step');
      open(w,JSON.parse(data),idx);
      writeJson(worldFile,w);
    } else if(command==='snapshot'&&target) {
      close(w);
      writeJson(worldFile,w);
      // Collection runs as root in Harbor. Return atomic replacements to pale.
      if(process.getuid?.()===0) {
        const {uid,gid}=fs.statSync(STATE_DIR);
        for(const f of [worldFile,...task.routes.map(mailbox)]) fs.chownSync(f,uid,gid);
      }
      const receivers=task.routes.map(r=>readJson(mailbox(r)));
      writeJson(target,{...w,receivers});
    } else throw Error('Unknown management command');
  });
}
if(require.main===module) main(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={call,definitions,ask,main};
