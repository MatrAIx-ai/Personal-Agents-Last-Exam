'use strict';
// Lossless string interning keeps repeated embedded attachment bytes out of Git history.
const crypto=require('node:crypto');
const TAG='$quilt_shared_string';
function encode(value){
 const strings={};
 function visit(v){
  if(typeof v==='string'&&v.length>256){const id=crypto.createHash('sha256').update(v).digest('hex');strings[id]=v;return {[TAG]:id};}
  if(Array.isArray(v))return v.map(visit);
  if(v&&typeof v==='object'){
   if(Object.hasOwn(v,TAG))throw Error('Reserved archive field');
   return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x)]));
  }
  return v;
 }
 const data=visit(value);return {schema:'quilt.shared-strings/0.1',strings,data};
}
function decode(archive){
 if(archive.schema!=='quilt.shared-strings/0.1')throw Error('Unknown archive format');
 for(const [id,value]of Object.entries(archive.strings))if(typeof value!=='string'||crypto.createHash('sha256').update(value).digest('hex')!==id)throw Error('Invalid shared-string hash');
 function visit(v){
  if(Array.isArray(v))return v.map(visit);
  if(v&&typeof v==='object'){
   if(Object.hasOwn(v,TAG)){
    if(Object.keys(v).length!==1||!Object.hasOwn(archive.strings,v[TAG]))throw Error('Invalid shared-string reference');
    return archive.strings[v[TAG]];
   }
   return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x)]));
  }
  return v;
 }
 return visit(archive.data);
}
module.exports={encode,decode};
