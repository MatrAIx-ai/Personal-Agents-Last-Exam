'use strict';
const {spawn}=require('node:child_process'),path=require('node:path'),readline=require('node:readline');
// Local copy of the runtime Client with a longer MCP timeout for large seeds.
class Client{
 constructor(app,role,run,stateDir,clientName='choir-dues-carried-members',options={}){
  this.clientName=clientName;this.closed=false;
  this.seq=0;this.pending=new Map();this.errors='';
  this.timeout=options.timeout||180000;
  const runtimeDir=options.runtimeDir;
  this.child=spawn(process.execPath,[options.service||path.join(runtimeDir,'mcp-server.cjs'),'--app',app,'--role',role,'--run',run,'--state-dir',stateDir,...(options.registry?['--registry',options.registry]:[])],{stdio:['pipe','pipe','pipe']});
  this.child.stderr.on('data',b=>{this.errors+=b;});
  readline.createInterface({input:this.child.stdout}).on('line',line=>{
   let m;try{m=JSON.parse(line);}catch{return;}
   const p=this.pending.get(m.id);
   if(!p&&m.id===null&&m.error){for(const item of this.pending.values()){clearTimeout(item.timer);item.reject(new Error('MCP transport error: '+m.error.message));}this.pending.clear();return;}
   if(p){clearTimeout(p.timer);this.pending.delete(m.id);p.resolve(m);}
  });
  const fail=()=>{this.closed=true;for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(new Error('Server exited: '+this.errors));}this.pending.clear();};
  this.child.on('exit',fail);this.child.on('error',e=>{this.errors+=e.message;fail();});
 }
 request(method,params={}){return new Promise((resolve,reject)=>{if(this.closed)return reject(new Error('MCP process is unavailable'));const id=++this.seq;const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('MCP request timed out: '+method));},this.timeout);this.pending.set(id,{resolve,reject,timer});this.child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n',e=>{if(e){clearTimeout(timer);this.pending.delete(id);reject(e);}});});}
 notify(method,params={}){this.child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params})+'\n');}
 async initialize(){const r=await this.request('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:this.clientName,version:'0.1.0'}});if(r.error)throw new Error(JSON.stringify(r.error));this.notify('notifications/initialized');return r.result;}
 async call(name,args={}){const r=await this.request('tools/call',{name,arguments:args});if(r.error)throw new Error(JSON.stringify(r.error));return r.result.structuredContent;}
 async close(){if(this.closed||this.child.exitCode!==null)return;const done=new Promise(resolve=>this.child.once('exit',resolve));this.child.stdin.end();const timer=setTimeout(()=>this.child.kill('SIGTERM'),1000);await done;clearTimeout(timer);}
}
module.exports={Client};
