'use strict';
const plugin=require('../plugin.cjs'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {serviceById}=require('../domain.cjs');
function fixture(){
 let data=structuredClone(require('../fixtures/minimal.json'));const assets=new Map();
 const ctx={app_id:'permitsf',role:'agent',virtual_now:'2026-12-31T08:00:00-08:00',binding:structuredClone(require('../fixtures/binding.json'))};
 // App-only fake asset context; independent native Core/browser tests exercise real bytes/access.
 ctx.assets={add({object_id,files}){return files.map(f=>{const id='att-'+crypto.createHash('sha256').update(object_id+f.sha256+f.filename).digest('hex').slice(0,40);assets.set(id,f);return id;});},read(id){return assets.get(id);}};
 plugin.validateSeed(ctx,data);
 return {ctx,get data(){return structuredClone(data);},
  call(name,args={}){const out=plugin.handleTool(ctx,structuredClone(data),'permitsf.'+name,args);plugin.validateSeed(ctx,out.data);data=out.data;return structuredClone(out.result);},
  event(e){const next={...ctx,virtual_now:e.at??ctx.virtual_now,role:'infra'};const out=plugin.applyEvent(next,structuredClone(data),structuredClone(e));plugin.validateSeed(next,out);data=out;ctx.virtual_now=next.virtual_now;return structuredClone(data);}
 };
}
const sample=(id,extra={},address=null)=>{
 const svc=serviceById.get(id);
 const v={address:address??(svc.address?'12 Scenario Avenue':''),summary:'Local repair case',scope:'Complete the example repair within the scope indicated.',valuation_cents:630000,extra:{}};
 for(const f of svc.fields)v.extra[f.key]=f.type==='select'?f.options[0]:f.type==='date'?'2027-02-15':f.type==='integer'?Math.max(1,f.min):'Example information';
 return {...v,extra:{...v.extra,...extra}};
};
const event=(id,outcome,{invoice_cents,note='Synthetic review notice for this scenario.',at}={})=>({event_id:'event-'+id+'-'+outcome,at,operation:'permitsf.review.decision',payload:{application_id:id,outcome,note,...(invoice_cents===undefined?{}:{invoice_cents})}});
const file=()=>{const bytes=fs.readFileSync(path.join(__dirname,'fixture-docs/example-plan.pdf'));return {filename:'example-plan.pdf',mime_type:'application/pdf',base64:bytes.toString('base64'),sha256:crypto.createHash('sha256').update(bytes).digest('hex')};};
const credentials={email:'jordan.taylor@example.test',password:'PermitSF-Jordan-2026!'};
const start=(x,svc,detail=sample(svc))=>{
 const a=x.call('application.start',{service_id:svc}).application;
 x.call('application.update',{id:a.id,details:detail});
 if(['contractor-authorization','fire-alarm','fire-sprinkler'].includes(svc))x.call('application.files.add',{id:a.id,file:file()});
 return a;
};
const sign=x=>x.call('account.sign_in',credentials);
module.exports={fixture,sample,event,start,sign,credentials,file};
