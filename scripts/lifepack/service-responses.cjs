'use strict';
const fs=require('node:fs'),path=require('node:path');
const {validateResponse}=require('./image/response-coordinator.cjs');
function validateServiceResponses(task,sessions,taskApps,repo){
 const rules=task.service_responses;
 if(!Array.isArray(rules)||rules.length>32)throw Error('service_responses must be an array of at most 32 rules');
 const registry=JSON.parse(fs.readFileSync(path.join(repo,'apps.registry.json'))),ids=new Set();
 const {compile}=require(path.join(repo,'runtime/core/schema.cjs'));
 for(const rule of rules){
  validateResponse(rule);
  if(Object.keys(rule).some(k=>!['id','session','app','tool','event','allow_rejections'].includes(k)))throw Error('Unknown service response field');
  if(ids.has(rule.id))throw Error('Duplicate service response id');ids.add(rule.id);
  const session=sessions.find(s=>s.id===rule.session);
  if(!session||!task.meta.apps.some(a=>a.app_id===rule.app))throw Error('Unknown service response session/App');
  const dir=taskApps.find(a=>a.app_id===rule.app)?.dir||path.join(repo,registry.apps.find(a=>a.app_id===rule.app).path);
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'app.json')));
  const tools=JSON.parse(fs.readFileSync(path.join(dir,manifest.tools)));
  if(!tools.some(t=>t.name===rule.tool&&t.read_only===false))throw Error('Service response trigger must be a business write of its App');
  const eventSchema=path.join(dir,manifest.schemas.events);
  const valid=compile(JSON.parse(fs.readFileSync(eventSchema)),path.dirname(eventSchema));
  if(!valid({event_id:'response-validation',at:session.at,...rule.event})||!manifest.event_types.includes(rule.event.operation))throw Error('Invalid service response event payload');
 }
 return rules;
}
module.exports={validateServiceResponses};
