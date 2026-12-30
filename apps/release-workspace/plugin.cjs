'use strict';
const model=require('./src/model.cjs'),ops=require('./src/operations.cjs'),events=require('./src/events.cjs');
// Core adds status, app_id and version; business results live under the declared result field.
function handleTool(...args){const out=ops.handleTool(...args);return {data:out.data,result:{result:out.result}};}
module.exports={...model,...events,handleTool};
