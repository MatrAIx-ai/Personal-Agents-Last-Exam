'use strict';
// Private transport into the unmodified, pinned official Core. Never an agent command.
const fs = require('node:fs'), path = require('node:path');
const {createRuntime} = require('/opt/pale/runtime/core/runtime.cjs');
const runtime = createRuntime({registryFile:'/opt/pale/apps.registry.json'});
const input = JSON.parse(fs.readFileSync(0,'utf8'));
const dir = '/var/luggage/core'; fs.mkdirSync(dir,{recursive:true,mode:0o700});
function store(app,state){const target=path.join(dir,app+'.json');fs.writeFileSync(target+'.tmp',JSON.stringify(state));fs.renameSync(target+'.tmp',target);}
function read(app){return runtime.normalize(JSON.parse(fs.readFileSync(path.join(dir,app+'.json'),'utf8')));}
function execute(app,state,role,name,args){
  const version=runtime.version(state);
  if(role==='infra'||!runtime.get(app).tools.find(t=>t.name===name)?.read_only){
    if(name!=='env.snapshot') args={...args,expected_version:version};
    if(name!=='env.apply_event'&&name!=='env.snapshot')args.request_id=args.request_id||('bridge-'+state.epoch+'-'+state.revision+'-'+state.audit.length);
  }
  const output=runtime.execute(state,role,name,args); store(app,output.state);
  if(!['ok','ready','committed'].includes(output.result.status)) throw Error(JSON.stringify(output.result));
  return output;
}
let result;
if(input.op==='init'){
  result={};
  for(const [app,payload] of Object.entries(input.apps)){
    const state=runtime.create(app,'station-change-luggage','sandbox');
    result[app]=execute(app,state,'infra','env.load_seed',payload).result;
  }
}else if(input.op==='call'){
  result=execute(input.app,read(input.app),input.role||'agent',input.name,input.arguments||{}).result;
}else if(input.op==='snapshot'){
  result=Object.fromEntries(['mail','calendar','notes','tasks'].map(app=>[app,read(app)]));
}else throw Error('Unknown bridge operation');
process.stdout.write(JSON.stringify(result));
