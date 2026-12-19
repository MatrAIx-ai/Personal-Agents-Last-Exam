'use strict';
// Small record factories shared by the task scenarios.
const {textAsset}=require('./world.cjs');
function factory(slug,me,address,timezone){
 const A=Object.fromEntries(['mail','calendar','messages','contacts','notes','tasks','files'].map(a=>[a,`${a}-${slug}`]));
 const base=(id,app,at)=>({id,account_id:A[app],created_at:at,updated_at:at,history:[{at,action:'seeded'}]});
 const mail=(id,thread_id,from,to,subject,body,at,extra={})=>({id,thread_id,account_id:A.mail,from,to,subject,body,received_at:at,folder:'inbox',read:true,attachments:[],...extra});
 const sent=(id,thread_id,to,subject,body,at)=>mail(id,thread_id,address,to,subject,body,at,{folder:'sent',sent_at:at});
 const msg=(id,c,who,text,at)=>({...base(id,'messages',at),conversation_id:c,author_person_id:who,text,sent_at:at,received_at:at,read_by:[...new Set([who,me])],retracted:false,attachments:[],edits:[]});
 const conv=(id,title,others)=>({id,title,participant_ids:[me,...others],archived:false});
 const event=(id,title,start,end,attendees=[me],location='')=>({id,uid:`${id}@${slug}.example`,account_id:A.calendar,calendar_id:`cal-${slug}`,title,start,end,timezone,organizer_person_id:me,attendees,location,status:'confirmed',sequence:0,attachments:[]});
 const note=(id,title,body,at,tags=[])=>({...base(id,'notes',at),title,body,tags,pinned:false,archived:false,trashed:false,attachments:[],revisions:[]});
 const task=(id,title,due,at,list='Personal')=>({...base(id,'tasks',at),title,description:'',list,assignee_person_id:me,due_at:due,priority:2,status:'todo',completed_at:null,tags:[],blocked_by:[]});
 const contact=(id,display_name,person_id,email,organization,groups,notes='',at='2026-01-05T09:00:00-08:00')=>({...base(id,'contacts',at),display_name,person_id,emails:[email],phones:[],organization,groups,notes,archived:false});
 const folder=(id,name,at,parent=null)=>({...base(id,'files',at),name,parent_id:parent,kind:'folder',trashed:false,versions:[]});
 const file=(id,name,parent,at,asset_id)=>({...base(id,'files',at),name,parent_id:parent,kind:'file',trashed:false,versions:[{number:1,asset_id,at,source:'Personal files'}]});
 const asset=(asset_id,text,object_id)=>textAsset(asset_id,text,object_id,A.files);
 function seeds({mails,events,msgs,conversations,contacts,notes,tasks,files}){const o={owner_person_id:me};return {mail:{account_id:A.mail,...o,address,messages:mails},calendar:{account_id:A.calendar,...o,calendar_id:`cal-${slug}`,timezone,events},messages:{account_id:A.messages,...o,messages:msgs,conversations},contacts:{account_id:A.contacts,...o,contacts},notes:{account_id:A.notes,...o,notes},tasks:{account_id:A.tasks,...o,tasks},files:{account_id:A.files,...o,files}};}
 const objects=(s,future={})=>({calendar:s.calendar.events.map(x=>x.id),messages:[...s.messages.messages.map(x=>x.id),...(future.messages||[])],contacts:s.contacts.contacts.map(x=>x.id),notes:s.notes.notes.map(x=>x.id),tasks:s.tasks.tasks.map(x=>x.id),files:s.files.files.map(x=>x.id)});
 return {A,base,mail,sent,msg,conv,event,note,task,contact,folder,file,asset,seeds,objects};
}
const sendMail=async(w,to,subject,body)=>{const d=await w.call('mail.draft.create',{to,subject,body});if(d.status!=='committed')throw new Error('draft '+JSON.stringify(d));const s=await w.call('mail.send',{id:d.id});if(s.status!=='committed')throw new Error('send '+JSON.stringify(s));};
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
// Matches a month/day in the common written and numeric forms.
function dateRe(m,d,y){const n=MONTHS[m-1],s=n.slice(0,3),mm=String(m).padStart(2,'0'),dd=String(d).padStart(2,'0');
 return new RegExp(`(?<![0-9])(?:(?:${n}|${s})\\.?\\s+${d}(?:st|nd|rd|th)?(?![0-9])|${d}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${n}|${s})\\b|${y}-${mm}-${dd}|0?${m}/0?${d}(?:/(?:${y}|${String(y).slice(2)}))?(?![0-9]))`,'i');}
const localDay=(iso,tz)=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
const offers=t=>/\?\s*$/.test(t.trim())||/\b(?:if you(?:['’]d like| want)|want me to|would you like|should i|shall i|i can (?:send|text|ask|update|draft|email|message|move|request))\b/i.test(t);
module.exports={offers,factory,sendMail,dateRe,localDay};
