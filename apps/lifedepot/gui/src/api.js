// The page's only data source: the App's Agent tools, through the shared Web Host.
let csrf='',version=null,queue=Promise.resolve();
const MESSAGE={stale_version:'Something on this account changed while you were looking at it. The page now shows the latest state; please check it and try again.',permission_denied:'This account is not allowed to do that.'};
async function send(url,method='GET',value){
  let r;try{r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(value?{body:JSON.stringify(value)}:{})});}
  catch{throw Object.assign(Error('The store cannot be reached. Check the connection and try again.'),{code:'offline'});}
  const out=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(r.status===401?'Open the store with the access link printed by the Host.':out.error||'The request failed.'),{code:'http_'+r.status});return out;
}
async function call(name,args){
  const r=await send('/api/call','POST',{name:'lifedepot.'+name,arguments:args});
  if(r.version)version=r.version;
  if(!['ok','committed'].includes(r.status))throw Object.assign(Error(MESSAGE[r.status]||r.message||'The store could not do that.'),{code:r.status});
  return r;
}
export async function connect(){
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  if(token){history.replaceState(null,'',location.pathname+location.search);({csrf}=await send('/session','POST',{token}));}
  else ({csrf}=await send('/session'));
}
export const read=(name,args={})=>call(name,args);
// Writes run one at a time against the version of the latest read. Losing the connection keeps the
// request ID, so pressing the button again cannot place a second order.
const pending=new Map();
export function write(name,args={}){
  const run=async()=>{
    if(!version)await call('cart.get',{});
    const key=name+JSON.stringify(args),kept=pending.get(key)||{expected_version:version,request_id:'web-'+crypto.randomUUID()};pending.set(key,kept);
    try{const out=await call(name,{...args,...kept});pending.delete(key);return out;}
    catch(e){if(e.code!=='offline')pending.delete(key);if(e.code==='stale_version')await call('cart.get',{}).catch(()=>{});throw e;}
  };
  const next=queue.then(run,run);queue=next.catch(()=>{});return next;
}
