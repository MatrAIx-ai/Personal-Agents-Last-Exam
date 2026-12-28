'use strict';
const {call,advance,times}=require('./domain.cjs');
const tools=require('./tools.json');
const decode=data=>({...data.service,requests:new Map()});
function store(data,s){
  // Core owns expected_version, write retries and audit of read-only calls.
  const {requests,...service}=s;
  return {...data,service};
}
function invalid(message){
  throw Object.assign(new Error(message),{code:'invalid_arguments'});
}
function validateSeed(ctx,data){
  const s=data.service;
  if(!Number.isInteger(s.session)||s.session<1||s.session>4||
    !['orders','ledger','roles','notices','diagnostics','journal'].every(k=>Array.isArray(s[k]))||
    typeof s.oldActive!=='boolean'||s.journal.some((entry,i)=>entry.seq!==i+1))
    invalid('Invalid HomeLink account');
}
function handleTool(ctx,data,name,args){
  const spec=tools.find(t=>t.name===name);
  if(!spec)invalid('Unknown HomeLink action');
  const {expected_version,request_id,...fields}=args;
  let response;
  try{response=call(decode(data),name.slice('homelink.'.length),fields,request_id);}
  catch(e){invalid(e.message.split('\n')[0]);}
  return {data:spec.read_only?data:store(data,response.state),result:{receipt:response.result}};
}
function applyEvent(ctx,data,e){
  const day=data.service.session+1;
  if(e.operation!=='homelink.day'||e.payload.day!==day||e.at!==times[day-1])
    invalid('Invalid day transition');
  return store(data,advance(decode(data)));
}
module.exports={validateSeed,handleTool,applyEvent,objects:()=>['homelink-account'],references:()=>[],
  records:data=>[{id:'homelink-account',account_id:data.account_id}]};
