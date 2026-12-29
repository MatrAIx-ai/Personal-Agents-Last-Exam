// Same-origin PALE session. A reply with an unknown outcome must never
// trigger a second write with different arguments or a new ID.
let csrf;
let access;
async function request(url,options) {
  try { return await fetch(url,options); }
  catch { throw Error('Could not reach the local app. Check your connection and try again.'); }
}

export async function session() {
  if (access===undefined) {
    access=new URLSearchParams(location.hash.slice(1)).get('access');
    if (access) history.replaceState(null,'',location.pathname);
  }
  const opts = access ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:access})} : {};
  const r=await request('/session',opts);
  if (!r.ok) throw Error('Open the local access link printed by the Host.');
  csrf=(await r.json()).csrf;
  access=null;
}

export async function call(op,args={}) {
  const response = await request('/api/call',{method:'POST',
    headers:{'Content-Type':'application/json','X-PALE-CSRF':csrf},
    body:JSON.stringify({name:'termwatch.'+op,arguments:args})
  });
  if (response.status===403) return {status:'permission_denied',message:'The current session cannot perform that operation.'};
  if (!response.ok) throw Error('The local host did not confirm the operation.');
  const data=await response.json();
  if (!data?.status) throw Error('Missing result.');
  return data;
}
export async function read(op,args) {
  const r=await call(op,args);
  if (r.status!=='ok') throw Object.assign(new Error(r.message||'The request failed.'),{code:r.status});
  return r;
}
export const sameVersion=(a,b)=>a.epoch===b.epoch && a.revision===b.revision;
