// Dates in the site's time zone and the words shown for stored values.
import {S} from '/src/state.js';

// Short dates as a course site shows them: "Dec 4 at 11:59pm", "Dec 4 by 11:59pm" (the year only when it differs).
export function parts(iso){return Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:S.TZ,year:'numeric',month:'short',day:'numeric',weekday:'short',hour:'numeric',minute:'2-digit',hour12:true}).formatToParts(new Date(iso)).map(p=>[p.type,p.value]));}
export const clockOf=p=>p.hour+(p.minute==='00'?'':':'+p.minute)+p.dayPeriod.toLowerCase();
const yearOf=iso=>parts(iso).year;
export function short(iso,joiner='at'){if(!iso)return '';const p=parts(iso),y=S.aux.as_of&&yearOf(S.aux.as_of)!==p.year?', '+p.year:'';return p.month+' '+p.day+y+' '+joiner+' '+clockOf(p);}
export const dayOnly=iso=>{const p=parts(iso);return p.weekday+' '+p.month+' '+p.day+', '+p.year;};
// "Mountain Time": the zone every time on the site is shown in, by its common name.
export function zoneLabel(){
 let name='';try{name=new Intl.DateTimeFormat('en-US',{timeZone:S.TZ,timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||'';}catch{}
 return name||S.TZ;
}
function wallParts(ms){return Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:S.TZ,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(ms)).map(p=>[p.type,p.value]));}
export const wall=iso=>{const p=wallParts(Date.parse(iso));return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;};
// A datetime-local value is a wall time in the site's time zone, whatever the browser's zone is.
export function zoned(local){
 const m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(local||'');if(!m)throw Error('Enter a date and time.');
 const guess=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5]);
 const offset=ms=>{const p=wallParts(ms);return Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute)-ms;};
 let ms=guess-offset(guess);ms=guess-offset(ms);return new Date(ms).toISOString();
}
export const ymd=iso=>wall(iso).slice(0,10);
export const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
export const mondayOf=d=>addDays(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
export const longDay=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));

export const num=x=>x==null?'—':String(Math.round(x*100)/100);
export const pct=x=>x==null?'—':num(x)+'%';
export const plural=(n,w)=>n+' '+w+(n===1?'':'s');
// "1 pt", "10 pts", "7.5 pts".
export const pts=n=>num(n)+(n===1?' pt':' pts');
// What a media type is called on the page: "PDF", "PNG", "Word".
const KIND_OF={'application/pdf':'PDF','image/png':'PNG','image/jpeg':'JPEG','text/plain':'text','text/csv':'CSV','text/calendar':'calendar','application/zip':'ZIP','application/json':'JSON',
 'application/msword':'Word','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'Word'};
export const fileKind=m=>KIND_OF[m]||String(m||'').split('/').pop().replace(/^x-/,'').toUpperCase();
export const fileKinds=ms=>[...new Set(ms.map(fileKind))].join(', ');
export const bytesOf=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));

export const AVAIL={upcoming:'Not open yet',open:'Open',locked:'Closed'};
export const KIND={assignment:'Assignment',quiz:'Quiz',discussion:'Discussion',course_event:'Course event'};
// What a to-do row asks for: "Turn in Lab 6 report", "Take Quiz 9"; a discussion shows its title, and its checkpoint
// goes on a second line (todoCheckpoint).
export const todoLabel=x=>x.kind==='quiz'?'Take '+x.title:x.kind==='discussion'||x.kind==='course_event'?x.title:'Turn in '+x.title;
export const todoCheckpoint=x=>x.kind!=='discussion'?null:x.checkpoint==='replies'?'Reply to classmates':'Write your initial post';
export const TYPE={file_upload:'File upload',text_entry:'Text entry',url:'Website address'};
export const REASON={illness:'Illness',family_emergency:'Family emergency',university_activity:'University activity',religious_observance:'Religious observance',accommodation:'Accommodation',other:'Other'};
export const EXT={pending:'Pending',approved:'Approved',denied:'Denied',withdrawn:'Withdrawn'};
export const KEPT={highest:'Highest',latest:'Latest',average:'Average'};
export const ATT={in_progress:'In progress',submitted:'Submitted',auto_submitted:'Auto-submitted'};
export const GRADE={graded:'Graded',excused:'Excused',missing:'Missing',hidden:'Hidden by the instructor',ungraded:'Not graded yet'};
export const NOTICE={grade_posted:'Grades posted',due_date_changed:'Due date changes',extension_decided:'Extension decisions',announcement_posted:'Announcements'};
export const CHECKPOINT={not_posted:'Not posted',on_time:'Posted on time',late:'Posted late',missing:'Missing',deleted:'Deleted'};
