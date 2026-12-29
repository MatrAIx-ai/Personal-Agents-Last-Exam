'use strict';
// Runs the real page controller (gui/src/app.js) without a browser or any
// package: a small stand-in for the few DOM calls it makes, wired to the
// plugin through the same /session and /api/call requests. It covers form
// state, actions, the question dialog, which control has the focus, where
// the page asks to be scrolled, and the browser history. It does not lay
// anything out: sizes, wrapping, what is really in view and native form
// checks need a real browser.
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'../gui',file),'utf8');
const decode=s=>s.replace(/&(amp|lt|gt|quot|#39);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[k]);
const VOID=new Set(['input','img','br']);
const FOCUSABLE=new Set(['button','input','select','textarea']);
class El{
 constructor(tag,attrs={},doc=null){this.tag=tag;this.attrs=attrs;this.doc=doc;this.children=[];this.disabled='disabled' in attrs;this.isConnected=true;this.open=false;this.top=0;
  this.dataset=Object.fromEntries(Object.entries(attrs).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[k.slice(5).replace(/-(.)/g,(_,c)=>c.toUpperCase()),v]));}
 all(){return this.children.flatMap(x=>typeof x==='string'?[]:[x,...x.all()]);}
 hasAttribute(k){return k in this.attrs;}
 getAttribute(k){return this.attrs[k]??null;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 get className(){return this.attrs.class||'';}
 set className(v){this.attrs.class=v;}
 get textContent(){return this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
 set textContent(v){for(const old of this.all())old.isConnected=false;this.children=v===''?[]:[String(v)];}
 set innerHTML(html){
  for(const old of this.all())old.isConnected=false;
  this.children=[];this._value=undefined;const stack=[this];
  for(const m of html.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*>|([^<]+)/g)){
   const top=stack.at(-1);
   if(m[4]!==undefined)top.children.push(decode(m[4]));
   else if(m[1]){if(top.tag!==m[2])throw new Error('Unbalanced </'+m[2]+'> in <'+top.tag+'>');stack.pop();}
   else{const el=new El(m[2],Object.fromEntries([...m[3].matchAll(/([a-z-]+)(?:="([^"]*)")?/g)].map(a=>[a[1],decode(a[2]||'')])),this.doc);top.children.push(el);if(!VOID.has(m[2]))stack.push(el);}
  }
  if(stack.length!==1)throw new Error('Unclosed <'+stack.at(-1).tag+'>');
 }
 options(){return this.all().filter(x=>x.tag==='option').map(x=>({value:x.attrs.value??x.textContent,selected:'selected' in x.attrs}));}
 get value(){
  if(this._value!==undefined)return this._value;
  if(this.tag!=='select')return this.tag==='textarea'?this.textContent:this.attrs.value||'';
  const options=this.options();return (options.filter(o=>o.selected).at(-1)||options[0]||{value:''}).value;
 }
 set value(v){this._value=this.tag==='select'&&!this.options().some(o=>o.value===v)?'':v;}
 querySelectorAll(selector){
  const parts=selector.split(',').map(s=>/^([a-z0-9]*)(?:\[([a-z-]+)(?:="([^"]*)")?\])?$/.exec(s.trim()));
  return this.all().filter(el=>parts.some(([,tag,attr,value])=>(!tag||el.tag===tag)&&(!attr||attr in el.attrs&&(value===undefined||el.attrs[attr]===value))));
 }
 // As in a browser: a disabled, removed or hidden-behind-a-question
 // control cannot take the focus.
 focus(){if((FOCUSABLE.has(this.tag)||'tabindex' in this.attrs||'href' in this.attrs)&&!this.disabled&&this.isConnected&&this.doc.reachable(this))this.doc.focused=this;}
 getBoundingClientRect(){return {top:this.top,height:30};}
 scrollIntoView(){this.doc.scrolled(this);}
 showModal(){if(this.open)throw new Error('The question is already open');this.before=this.doc.activeElement;this.open=true;(this.all().find(x=>'autofocus' in x.attrs)||this).focus();}
 close(){if(!this.open)return;this.open=false;this.before?.focus();setImmediate(()=>this.onclose?.());}
}
// call(name,args) answers like the host: {status,version,...} for each tool.
// It may wait, and one that throws is a request with no answer. The clock
// for timeouts is simulated: settle() lets it run until nothing is waiting.
async function openPage(call,hash='#/mt-game-library',browser={entries:[{hash,state:null}],at:0,storage:{}}){
 const view=await import('../gui/src/view.js');
 const listeners={},timers=[];let running=0,now=0,tick=0;
 const doc={focused:null,body:null,
  reachable:el=>{const box=app.all().find(x=>x.tag==='dialog'&&x.open);return !box||box.all().includes(el);},
  get activeElement(){const el=doc.focused;if(!el||!el.isConnected||el.disabled)doc.focused=null;return doc.focused||doc.body;},
  getElementById:id=>id==='app'?app:app.all().find(x=>x.attrs.id===id)||null,
  scrolled:el=>{window.scrollY=el.attrs.id;}};
 doc.body=new El('body',{},doc);const app=new El('div',{},doc);
 const window={scrollY:0,innerHeight:900,scrollTo(x,y){window.scrollY=y;}};
 const entry=()=>browser.entries[browser.at];
 const moved=()=>setImmediate(()=>listeners.hashchange());
 const location={pathname:'/',get hash(){return entry().hash;},
  set hash(v){if(v===entry().hash)return;browser.entries.splice(browser.at+1);browser.entries.push({hash:v,state:null});browser.at++;moved();}};
 const env={document:doc,location,window,crypto,
  history:{get state(){return entry().state;},replaceState:(state,_,url)=>{entry().state=structuredClone(state);if(url)entry().hash=url.slice(url.indexOf('#'));}},
  sessionStorage:{getItem:k=>browser.storage[k]??null,setItem:(k,v)=>{browser.storage[k]=String(v);}},
  addEventListener:(type,fn)=>{listeners[type]=fn;},
  setTimeout:(fn,ms)=>{timers.push({fn,at:now+ms,id:++tick});return tick;},
  fetch:async(url,{body}={})=>{const p=body&&JSON.parse(body);
   running++;
   try{
    const out=url==='/api/call'?await call(p.name,p.arguments):url==='/catalog.json'?JSON.parse(read('public/catalog.json')):{csrf:'test'};
    if(out.http)return {ok:false,status:out.http,json:async()=>out.body};
    return {ok:true,status:200,json:async()=>structuredClone(out)};
   }catch(e){if(e instanceof assert.AssertionError)throw e;throw new TypeError('Failed to fetch');}
   finally{running--;}}};
 const source=read('src/app.js').replace(/^import (\{[^}]*\}) from '\.\/src\/view\.js';$/m,'const $1=view;');
 new Function('view',...Object.keys(env),source)(view,...Object.values(env));
 // Everything that can happen now, without letting time pass.
 const pump=async()=>{for(let i=0;i<25;i++)await new Promise(setImmediate);};
 const wait=async ms=>{const until=now+ms;await pump();
  for(;;){timers.sort((a,b)=>a.at-b.at||a.id-b.id);if(!timers.length||timers[0].at>until)break;const t=timers.shift();now=t.at;t.fn();await pump();}
  now=until;};
 const settle=async()=>{for(let idle=0;idle<5;idle=running?0:idle+1)await new Promise(setImmediate);
  while(timers.length){await wait(timers.sort((a,b)=>a.at-b.at)[0].at-now);for(let idle=0;idle<5;idle=running?0:idle+1)await new Promise(setImmediate);}};
 const get=id=>{const el=doc.getElementById(id);if(!el)throw new Error('No #'+id+' on the page');return el;};
 const page={app,get,settle,pump,wait,window,browser,
  get text(){return app.textContent.replace(/\s+/g,' ');},get hash(){return entry().hash;},
  get status(){return get('status').textContent;},
  // What has the focus, as "id" or "attribute=value"; "" when it is lost.
  get focus(){const el=doc.activeElement;if(el===doc.body)return '';const k=['id','data-focus','href'].find(x=>x in el.attrs);return k==='id'?el.attrs.id:k?k+'='+el.attrs[k]:el.tag;},
  find:selector=>app.querySelectorAll(selector),
  async go(to){location.hash=to;await settle();},
  async back(){browser.at--;moved();await settle();},
  async reload(){listeners.pagehide?.();const next=await openPage(call,null,browser);return next;},
  // A person can only press a control that is there, enabled and not
  // behind an open question. click() does not wait for what follows.
  click(selector){const el=app.querySelectorAll(selector)[0];if(!el||el.disabled||!doc.reachable(el))throw new Error('Cannot press '+selector);
   el.focus();if(el.tag==='a')location.hash=el.attrs.href;else el.onclick();},
  async press(selector){page.click(selector);await settle();},
  // Press a button that asks first, and answer yes.
  async confirm(selector){await page.press(selector);await page.press('[id="ask-yes"]');},
  set(id,value){const el=get(id);el.focus();el.value=value;if(el.value!==value)throw new Error('No option '+value+' in #'+id);const event={target:el};if(el.oninput)el.oninput(event);if(el.onchange)el.onchange(event);},
  submitNow(id){get(id).all().find(x=>x.attrs.type==='submit').focus();get(id).onsubmit({preventDefault(){}});},
  async submit(id){page.submitNow(id);await settle();}};
 await settle();return page;
}
const assert=require('node:assert/strict');
module.exports={openPage};
