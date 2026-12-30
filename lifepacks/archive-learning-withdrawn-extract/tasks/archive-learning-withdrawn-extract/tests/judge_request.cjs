'use strict';
const MAX_REQUEST_BYTES=180000,MAX_COMPLETION_TOKENS=4096;
function prepare(config,e,g){const request={model:config.model,messages:g.judgeMessages(e),response_format:{type:'json_schema',json_schema:{name:'archive_rubric_verdict',strict:true,schema:g.verdictSchema()}},max_completion_tokens:MAX_COMPLETION_TOKENS,reasoning_effort:'medium',request_source:'override_params',store:false};const requestBytes=Buffer.byteLength(JSON.stringify(request));return{request,requestBytes,withinBound:requestBytes<=MAX_REQUEST_BYTES};}
module.exports={prepare,MAX_REQUEST_BYTES,MAX_COMPLETION_TOKENS};
