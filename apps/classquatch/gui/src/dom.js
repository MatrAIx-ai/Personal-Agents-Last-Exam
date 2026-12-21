// Small DOM and file helpers owned by Classquatch (they follow the public Web Host client's helpers of the same
// names, so the pages do not depend on that client's internals).
export const el=(tag,attrs={},...children)=>{
 const n=document.createElement(tag);
 for(const [k,v] of Object.entries(attrs)){if(k==='class'){if(v)n.className=v;}else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)n.setAttribute(k,v);}
 for(const c of children.flat(Infinity))if(c!=null&&c!==false)n.append(c instanceof Node?c:document.createTextNode(String(c)));
 return n;
};
export function download(filename,mime,bytes){
 const url=URL.createObjectURL(new Blob([bytes],{type:mime})),a=el('a',{href:url,download:filename});
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
// A chosen file as the transfer object the tools take: name, media type, base64 bytes and SHA-256.
export async function transfer(file){
 if(file.size>1048576)throw Error('File exceeds the local 1 MiB limit.');
 const mime=file.type||({txt:'text/plain',ics:'text/calendar',json:'application/json',pdf:'application/pdf'}[file.name.split('.').pop()]||'application/octet-stream');
 const buf=await file.arrayBuffer(),bytes=new Uint8Array(buf),sha=new Uint8Array(await crypto.subtle.digest('SHA-256',buf));
 let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {filename:file.name,mime_type:mime,base64:btoa(binary),sha256:Array.from(sha,b=>b.toString(16).padStart(2,'0')).join('')};
}
export const textBlock=text=>el('div',{class:'body-text'},text||'');
