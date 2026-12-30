'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {Client}=require('../../../runtime/client.cjs');
const tools=require('../tools.json'),folder=path.resolve(__dirname,'../fixtures/scenarios');
const get=(value,route)=>route.split('.').reduce((v,k)=>v?.[k],value);
function resolve(value,results){if(typeof value==='string'&&value.startsWith('$')){const found=get(results,value.slice(1));assert.notEqual(found,undefined,'Unknown scenario reference '+value);return structuredClone(found);}if(Array.isArray(value))return value.map(v=>resolve(v,results));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,resolve(v,results)]));return value;}
async function run(file,stateDir){
 const scenario=JSON.parse(fs.readFileSync(file)),base=path.dirname(file),read=ref=>JSON.parse(fs.readFileSync(path.resolve(base,ref)));
 const registry=path.resolve(__dirname,'../tableplan.registry.json'),clients=[];
 const connect=async(role,run=scenario.id)=>{const c=new Client('tableplan',role,run,stateDir,'tableplan-scenario',{registry});clients.push(c);await c.initialize();return c;};
 const result={id:scenario.id,description:scenario.description,passed:false,steps:[]};
 try{
  const infra=await connect('infra'),agent=await connect('agent'),results={};
  const snapshot=async()=> (await infra.call('env.snapshot')).snapshot;
  let snap=await snapshot();assert.equal((await infra.call('env.load_seed',{data:read(scenario.seed),binding:read(scenario.binding),policies:read(scenario.policies),virtual_now:scenario.initial_time,expected_version:{epoch:snap.epoch,revision:snap.revision},request_id:'scenario-load'})).status,'ready');
  for(const [index,step]of scenario.steps.entries()){
   if(step.isolation_check){const otherInfra=await connect('infra',scenario.id+'-other'),other=await connect('agent',scenario.id+'-other');const seed=read(scenario.seed),binding=read(scenario.binding);seed.account_id='tableplan-other';seed.owner_person_id='person-other';binding.people=[{person_id:'person-other',name:'Other synthetic customer'}];binding.accounts=[{app_id:'tableplan',account_id:seed.account_id,owner_person_id:seed.owner_person_id}];snap=(await otherInfra.call('env.snapshot')).snapshot;assert.equal((await otherInfra.call('env.load_seed',{data:seed,binding,virtual_now:scenario.initial_time,expected_version:{epoch:snap.epoch,revision:snap.revision}})).status,'ready');assert.equal((await other.call('tableplan.orders.get',{order_id:resolve(step.isolation_check,results)})).status,'not_found');assert.equal((await other.call('tableplan.orders.list')).total,0);result.steps.push({index,isolation:'passed'});continue;}
   const before=await snapshot(),version={epoch:before.epoch,revision:before.revision};let args=resolve(step.args||{},results);const admin=step.call.startsWith('env.');
   if(step.event)args={event:{...resolve(step.event,results),event_id:scenario.id+'-'+index}};
   if(admin||!tools.find(t=>t.name===step.call).read_only)args={...args,expected_version:version,...(step.event?{}:{request_id:scenario.id+'-'+index})};
   const response=await (admin?infra:agent).call(step.call,args);assert.equal(response.status,step.expect,scenario.id+' step '+index+': '+JSON.stringify(response));if(step.save)results[step.save]=response;
   for(const rule of step.assertions||[])assert.deepEqual(get(response,rule.path),resolve(rule.equals,results),scenario.id+' step '+index+' '+rule.path);
   if(!['committed','ok','ready'].includes(response.status))assert.deepEqual((await snapshot()).data,before.data,'Denial partially mutated business state');
   result.steps.push({index,call:step.call,status:response.status,version:response.version,assertions:(step.assertions||[]).length});
  }
  result.passed=true;return result;
 }finally{await Promise.all(clients.map(c=>c.close()));}
}
async function main(){const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-scenarios-'));try{const reports=[];for(const file of require('../fixtures/scenarios/manifest.json').scenarios)reports.push(await run(path.join(folder,file),stateDir));const report={passed:reports.every(r=>r.passed),scenarios:reports};const output=path.resolve(process.argv[2]||'.artifacts/tableplan/scenarios.json');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,scenarios:reports.length,steps:reports.reduce((n,r)=>n+r.steps.length,0)}));}finally{fs.rmSync(stateDir,{recursive:true,force:true});}}
module.exports={run};if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
