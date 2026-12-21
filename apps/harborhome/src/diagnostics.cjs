'use strict';
// Optional safe diagnostics: step names and record IDs only, never bodies.
function log(ctx,step,details={}){
  try{if(ctx&&typeof ctx.log==='function')ctx.log(step,details);}catch{/* diagnostics never decide a commit */}
}
module.exports={log};
