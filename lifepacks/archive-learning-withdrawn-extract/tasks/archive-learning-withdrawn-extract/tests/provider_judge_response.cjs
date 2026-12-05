'use strict';
const {providerSemanticsFault}=require('./provider_semantics_guard.cjs');
// NEW verifier integration only. The caller supplies a private save callback
// which redacts its credential if a provider echoes it. Save paid evidence and
// cost BEFORE returning a fault; then abort before invoking the semantic grader.
function recordJudgeResponse(data,request,save,httpStatus){
  save('judge-upstream-response.json',data);
  const receipt={id:data.id,model:data.model,choices:data.choices,usage:data.usage,
    cost_usd:data.metadata&&data.metadata.usage_metric&&data.metadata.usage_metric.total_token_cost,
    http_status:httpStatus};
  save('judge-response.json',receipt);
  const fault=providerSemanticsFault(data,request);
  if(fault)save('judge-provider-semantics-fault.json',fault);
  return {receipt,fault};
}
module.exports={recordJudgeResponse};
