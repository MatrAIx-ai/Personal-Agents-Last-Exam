'use strict';
const crypto=require('node:crypto');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
// Trusted public key and commit graph are separate verifier inputs.
function ancestry(graph,tag,fix){
  if(!Object.hasOwn(graph,tag)||!Object.hasOwn(graph,fix))return false;
  const color=new Map(),stack=[[tag,false]];let found=false;
  while(stack.length){const [v,exit]=stack.pop();if(exit){color.set(v,2);continue;}
    if(color.get(v)===1)return false;if(color.get(v)===2)continue;
    if(!Object.hasOwn(graph,v)||!Array.isArray(graph[v]))return false;
    color.set(v,1);if(v===fix)found=true;stack.push([v,true]);
    for(const p of graph[v])stack.push([p,false]);
  }return found;
}
function manifestBytes(release){return Buffer.from(JSON.stringify({id:release.id,tag:release.tag_sha,assets:Object.entries(release.manifest).sort(([a],[b])=>a<b?-1:a>b?1:0)}));}
function releaseProof(release,merge,trust){
 const fail={registry:false,tag:false,ancestry:false,signature:false,digests:false};
 if(!release||!merge)return fail;
 const registry=release.status==='published'&&typeof release.id==='string'&&Number.isFinite(Date.parse(release.published_at));
 const tag=typeof release.tag_sha==='string'&&Object.hasOwn(trust.graph,release.tag_sha);
 const reachable=tag&&ancestry(trust.graph,release.tag_sha,merge.sha)&&release.fix_sha===merge.sha;
 let signature=false,digests=false;
 try{
  const m=release.manifest,a=release.assets;
  if(m&&a&&!Array.isArray(m)&&!Array.isArray(a)&&typeof m==='object'&&typeof a==='object'){
   const keys=Object.keys(m);digests=keys.length>0&&keys.length===Object.keys(a).length&&keys.every(k=>Object.hasOwn(a,k)&&hex(m[k])&&m[k]===sha(Buffer.from(a[k],'utf8')));
   signature=crypto.verify(null,manifestBytes(release),trust.publicKey,Buffer.from(release.signature,'base64'));
  }
 }catch{}return {registry,tag,ancestry:reachable,signature,digests};
}
module.exports={sha,ancestry,manifestBytes,releaseProof};
