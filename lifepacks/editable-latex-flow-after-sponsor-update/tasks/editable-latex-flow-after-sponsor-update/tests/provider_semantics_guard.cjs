'use strict';
// Same pure contract as provider_semantics_guard.py; shared fixture conformance
// is required before copying this helper into a NEW task verifier/image.
function hasClientHistory(request){
  if(!request||typeof request!=='object'||Array.isArray(request))return false;
  if(Array.isArray(request.conversation_history)&&request.conversation_history.length)return true;
  const roles=(Array.isArray(request.messages)?request.messages:[]).filter(x=>x&&typeof x==='object').map(x=>x.role);
  return roles.some(r=>['assistant','tool','function'].includes(r))||roles.filter(r=>r==='user').length>1;
}
function requestSemanticsFault(request){
  if(!request||typeof request!=='object'||Array.isArray(request))return {kind:'invalid_request_object'};
  for(const key of ['agentic','query','enable_history','enable_search'])if(Object.hasOwn(request,key))return {kind:'unexpected_body_route_option',option:key};
  if(request.store!==false)return {kind:'missing_explicit_false_option',option:'store'};
  if(request.request_source!=='override_params')return {kind:'invalid_request_source'};
  if(request.tools&&request.tools.length&&request.parallel_tool_calls!==false)return {kind:'native_parallel_mode_not_false'};
  return null;
}
function providerSemanticsFault(response,request){
  const metadata=response&&response.metadata;
  if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))return null;
  const trace=metadata.tool_trace;
  const nonempty=Array.isArray(trace)?trace.length>0:trace&&typeof trace==='object'?Object.keys(trace).length>0:!!trace;
  if(nonempty)return {kind:'provider_side_tool_execution',trace_entries:typeof trace==='string'||Array.isArray(trace)?trace.length:typeof trace==='object'?Object.keys(trace).length:1};
  const details=metadata.usage_metric&&metadata.usage_metric.input_token_details;
  if(details&&typeof details==='object'&&Object.hasOwn(details,'conversation_history')){
    const count=details.conversation_history;
    if(count!==null){
      if(typeof count!=='number'||!Number.isFinite(count)||count<0)return {kind:'invalid_history_token_telemetry'};
      if(count>0&&!hasClientHistory(request))return {kind:'unexpected_server_history',history_tokens:count,client_history_provided:false};
    }
  }
  return null;
}
module.exports={hasClientHistory,requestSemanticsFault,providerSemanticsFault};
