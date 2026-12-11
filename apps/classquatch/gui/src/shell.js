// Classquatch page shell: the Host session, versioned tool calls, path routing and the drawn icon set.
// The pages use the public Web Host only through /session, /api/tools and /api/call.
import {el,transfer,download,textBlock} from '/src/dom.js';
export {el,transfer,download,textBlock};

let csrf='',tools=[];
async function request(url,method='GET',value){
 const failed=()=>Object.assign(Error('The course site did not respond.'),{code:'request_failed'});
 const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(value)}:{})}).catch(()=>{throw failed();});
 const out=await r.json().catch(()=>({}));if(!r.ok)throw failed();return out;
}
// The page's Host requests go one at a time: a new page can start loading while the last one is still reading, and
// overlapping calls on the one MCP connection have been seen to fail. A read that fails to arrive is tried once more;
// a write (it carries expected_version) never is.
let queue=Promise.resolve();
const queued=fn=>{const p=queue.then(fn,fn);queue=p.catch(()=>{});return p;};
// A refusal keeps its code; the sentence shown for it is written in messages.js, never taken from the tool's text.
export function call(name,args={}){
 const once=async()=>{
  const r=await request('/api/call','POST',{name,arguments:args});
  if(!['ok','committed','ready'].includes(r.status))throw Object.assign(Error('The course site did not accept this.'),{code:r.status||'request_failed'});
  return r;
 };
 return queued(()=>once().catch(e=>{if(e.code!=='request_failed'||'expected_version' in args)throw e;return once();}));
}
export const has=name=>tools.some(t=>t.name===name);
export const schemaOf=name=>tools.find(t=>t.name===name)?.inputSchema;
export async function connect(){
 const token=new URLSearchParams(location.hash.slice(1)).get('access');
 if(token){history.replaceState(history.state,'',location.pathname+location.search);({csrf}=await request('/session','POST',{token}));}
 else ({csrf}=await request('/session'));
}
export async function discover(){tools=(await queued(()=>request('/api/tools'))).tools;}

// A write carries the version the page last read and keeps its request id until it is confirmed, so a lost
// response is retried as the same request and a change made meanwhile is reported as stale_version.
const pendingWrites=new Map();
export function writer(getVersion){
 let busy=false;
 return async function write(name,args){
  if(busy)throw Error('An operation is already in progress.');
  if(!has(name))throw Error('This action is not available to your account.');
  const payload=structuredClone(args);let key;
  if(schemaOf(name).properties.expected_version){payload.expected_version=structuredClone(getVersion());key=name+JSON.stringify(payload);if(!pendingWrites.has(key))pendingWrites.set(key,'web-'+crypto.randomUUID());payload.request_id=pendingWrites.get(key);}
  busy=true;
  try{const r=await call(name,payload);if(key)pendingWrites.delete(key);return r;}finally{busy=false;}
 };
}

// Routes are real paths; the Host serves the page for any extension-less path (pale.web spa).
export function link(href,attrs,...children){return el('a',{href,'data-link':'',...attrs},...children);}
// The handler learns how the address changed: 'push' (a link or go()), 'replace' or 'pop' (back/forward).
export function onNavigate(handler){
 document.addEventListener('click',e=>{
  const a=e.target.closest&&e.target.closest('a[data-link]');
  if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();go(a.getAttribute('href'));
 });
 window.addEventListener('popstate',()=>handler(location.pathname+location.search,'pop'));
 go=(href,{replace=false}={})=>{const same=href===location.pathname+location.search;if(!same)history[replace?'replaceState':'pushState'](null,'',href);return handler(href,replace||same?'replace':'push');};
}
export let go=()=>{};

// Icons drawn for Classquatch on a 24-unit grid, built as SVG nodes (no markup strings, no external files).
const NS='http://www.w3.org/2000/svg';
const P=(d)=>['path',{d}],C=(cx,cy,r)=>['circle',{cx,cy,r}],R=(x,y,w,h,rx=1.5)=>['rect',{x,y,width:w,height:h,rx}];
const ICONS={
 mark:[['path',{d:'M12 2.5 21.5 12 12 21.5 2.5 12Z',fill:'currentColor',stroke:'none'}],['path',{d:'M12 7.5 16.5 12 12 16.5 7.5 12Z',class:'mark-hole',stroke:'none'}]],
 account:[C(12,8.5,3.6),P('M4.5 20c.9-3.8 3.9-5.6 7.5-5.6s6.6 1.8 7.5 5.6')],
 dashboard:[P('M4 16.5a8 8 0 1 1 16 0'),P('M12 16.5 15.5 10'),C(12,16.5,1.2),P('M7 12.2 6 11.6M17 12.2l1-.6M12 8.5V7.4')],
 courses:[P('M4.5 5.5c2.6-1 5-.8 7.5.8 2.5-1.6 4.9-1.8 7.5-.8v13c-2.6-1-5-.8-7.5.8-2.5-1.6-4.9-1.8-7.5-.8Z'),P('M12 6.3v13')],
 calendar:[R(3.5,5,17,15),P('M3.5 9.5h17M8 3v4M16 3v4'),P('M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2')],
 grades:[P('M5 20V12M10 20V6M15 20v-9M20 20V9'),P('M3.5 20.5h18')],
 home:[P('M4 11 12 4l8 7'),P('M6 9.5V20h4.5v-5h3v5H18V9.5')],
 syllabus:[R(5,3.5,14,17),P('M8.5 8h7M8.5 11.5h7M8.5 15h4.5')],
 assignment:[P('M6 3.5h8l4 4V20.5H6Z'),P('M14 3.5v4h4'),P('M9 12.5h6M9 15.5h4')],
 quiz:[C(12,13,7.5),P('M12 9v4l2.5 2'),P('M10 3h4')],
 discussion:[P('M3.5 5.5h11v8h-6l-3.5 3v-3H3.5Z'),P('M14.5 9.5h6v8h-1.5v2.5L16 17.5h-5v-4')],
 announcement:[P('M4 10v4h3l7 4.5v-13L7 10Z'),P('M17 9.5a3.5 3.5 0 0 1 0 5'),P('M7 14l1.2 5h2.3l-1-5')],
 hamburger:[P('M4 7h16M4 12h16M4 17h16')],
 search:[C(10.5,10.5,6),P('M15 15l5 5')],
 refresh:[P('M19.5 12a7.5 7.5 0 1 1-2.2-5.3'),P('M19.5 4v4h-4')],
 caret:[['path',{d:'M7 9.5h10L12 15.5Z',fill:'currentColor',stroke:'none'}]],
 chevron:[P('M9.5 6l6 6-6 6')],
 back:[P('M14.5 6l-6 6 6 6')],
 close:[P('M6 6l12 12M18 6 6 18')],
 todo:[R(4,4,16,16,2),P('M8 12.5l2.7 2.7L16.5 9')],
 event:[R(4,5.5,16,14.5),P('M4 10h16M9 3.5v4M15 3.5v4')],
 clock:[C(12,12,8.5),P('M12 7.5V12l3 2')],
 reply:[P('M9.5 7 4.5 12l5 5'),P('M4.5 12H14a5.5 5.5 0 0 1 5.5 5.5V19')],
 edit:[P('M4 20h4L19 9l-4-4L4 16Z'),P('M13.5 6.5l4 4')],
 trash:[P('M4.5 7h15'),P('M9.5 7V4.5h5V7'),P('M6.5 7l1 13h9l1-13'),P('M10.5 11v5.5M13.5 11v5.5')],
 download:[P('M12 4v11'),P('M7.5 10.5 12 15l4.5-4.5'),P('M5 19.5h14')]
};
export function svg(tag,attrs={},...children){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));n.append(...children);return n;}
export function icon(name,size=24,cls=''){
 const s=document.createElementNS(NS,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:size,height:size,'aria-hidden':'true',focusable:'false',class:('icon '+cls).trim(),fill:'none',stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'round','stroke-linejoin':'round'}))s.setAttribute(k,String(v));
 for(const [tag,attrs] of ICONS[name]||[]){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));s.append(n);}
 return s;
}
