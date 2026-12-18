// What every page shares: the last reads, the route, versioned writes and the path of each page.
import {el,call as hostCall,has,discover,writer} from '/src/shell.js';
import {messageOf} from '/src/messages.js';

export const T='classquatch.';
export const enc=encodeURIComponent;
export const store={get:k=>{try{return sessionStorage.getItem('classquatch-'+k);}catch{return null;}},set:(k,v)=>{try{v==null?sessionStorage.removeItem('classquatch-'+k):sessionStorage.setItem('classquatch-'+k,v);}catch{}}};
// records: items.list; aux: account, to-do, notices, courses and extensions; version: the version writes carry.
export const S={TZ:'America/Denver',records:[],aux:{errors:[]},version:null,route:{page:'dashboard'},flash:null,rank:new Map(),
 whatIf:null,miniMonth:null,focusAfter:null,saved:false};

const hooks={render:async()=>{}};
export const setRenderer=fn=>{hooks.render=fn;};
export const render=()=>hooks.render();

export const app=document.querySelector('#app');
export const busy=v=>app.setAttribute('aria-busy',String(v));
export const status=el('p',{id:'status',role:'status','aria-live':'polite',class:'cq-status'},'Connecting…');
export function statusError(e){status.textContent=messageOf(e);status.dataset.error='true';status.dataset.code=e.code||'request_failed';}

const write=writer(()=>S.version);
export async function perform(name,args,{refreshAfter=true}={}){
 busy(true);
 try{const r=await write(name,args);S.saved=true;if(refreshAfter)await render();return r;}finally{busy(false);}
}

export async function load(){
 const next={errors:[]};
 const take=async(key,name,args,pick)=>{if(!has(T+name)){next[key]=null;return;}try{next[key]=pick(await hostCall(T+name,args));}catch(e){next[key]=null;next.errors.push(messageOf(e));}};
 await discover();
 const list=await hostCall(T+'items.list',{});
 await take('account','account.get',{},r=>{next.as_of=r.as_of;return r.account;});
 if(next.account)S.TZ=next.account.site.timezone;
 await Promise.all([take('todo','todo.list',{days:7},r=>r),take('notices','notices.list',{},r=>r.notices),
  take('courses','courses.list',{course_status:'all'},r=>r.courses),take('extensions','extensions.list',{extension_status:'all'},r=>r.extensions)]);
 const terms=[...(next.account?.terms||[])].sort((x,y)=>String(y.starts_on).localeCompare(String(x.starts_on)));
 S.rank=new Map((next.courses||[]).map(c=>[c.course_id,c.course_status==='concluded'?2+terms.findIndex(t=>t.term_id===c.term_id):0]));
 S.records=list.items;S.version=list.version;S.aux=next;
}

// ---- Paths: each page has its own address, so reload, back/forward and direct visits work ----
const SEGMENT={assignment:'assignments',quiz:'quizzes',discussion:'discussion_topics'};
export const itemPath=i=>i?'/courses/'+enc(i.course_id)+'/'+SEGMENT[i.kind]+'/'+enc(i.id):'/';
export const firstCourse=()=>(S.aux.courses||[]).find(c=>c.course_status!=='concluded')?.course_id||(S.aux.courses||[])[0]?.course_id||'';
export function pathFor(page){
 const c='/courses/'+enc(store.get('course')||S.route.cid||firstCourse());
 switch(page){
  case 'dashboard':return '/';
  case 'calendar':return '/calendar';
  case 'course':return c;
  case 'assignments':return c+'/assignments';
  case 'quiz':return c+'/quizzes';
  case 'discussions':return c+'/discussion_topics';
  case 'announcements':return c+'/announcements';
  case 'grades':return c+'/grades';
 }
 return '/';
}

// The object the page renderers use: reads, versioned writes and navigation.
export const ui={el,get records(){return S.records;},get aux(){return S.aux;},
 has,call:(name,args)=>hostCall(name,args),refresh:()=>render(),error:e=>statusError(e),perform};
