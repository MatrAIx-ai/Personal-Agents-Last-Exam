'use strict';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
const COLLECTIONS=['memberships','certifications','guest_passes','walls','routes','sends','competitions','registrations','notifications'];
function find(data,coll,id){const x=data[coll].find(r=>r.id===id);if(!x)fail('not_found','Record does not exist.');return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+n))n++;return prefix+'-'+n;}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('chalkline.'+action,{record_id:item.id});}catch{}}
function create(ctx,data,coll,prefix,fields){const item={id:fields.id||nextId(data,prefix),account_id:fields.account_id||data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',...fields};stamp(ctx,item,'created');data[coll].push(item);return item;}
function monthKey(iso){if(!iso)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
function list(data,coll,dateField,args={}){
 let items=data[coll].filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&(!args.member_id||r.member_id===args.member_id||r.id===args.member_id)&&(!args.status||r.status===args.status)&&(!args.wall_id||r.wall_id===args.wall_id));
 items=[...items].sort((a,b)=>String(a[dateField]||a.created_at).localeCompare(String(b[dateField]||b.created_at))||a.id.localeCompare(b.id));
 const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
 if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
 const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
 return {items:copy(page),next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null};
}
function personFor(data,memberId){const m=data.memberships.find(x=>x.id===memberId||x.member_id===memberId);return m?m.person_id:('person-'+memberId);}
function notify(ctx,data,{kind,target,resulting_status,title,text,recipient_person_id,dedup_key}){
 const key=dedup_key||(target.id+':'+resulting_status+':'+recipient_person_id);
 if(data.notifications.some(n=>n.dedup_key===key))return null;
 const message={specversion:'1.0',id:'chalkline-'+key.replace(/[^A-Za-z0-9_.-]/g,'-'),source:'urn:pale:app:chalkline:account:'+data.account_id,type:'org.pale.mail.notification.v1',time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:recipient_person_id},source_object:{app_id:'chalkline',account_id:data.account_id,object_type:kind,object_id:target.id},content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
 return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,recipient_person_id,dedup_key:key,message});
}
function certStatusAt(cert,now){if(cert.status!=='passed')return cert.status;const t=Date.parse(now),exp=Date.parse(cert.expires_at);if(exp<=t)return 'expired';if(exp-t<=30*864e5)return 'expiring';return 'passed';}
function hasValidCert(data,memberId,now,kind='belay'){return data.certifications.some(c=>c.member_id===memberId&&c.kind===kind&&['passed','expiring'].includes(certStatusAt(c,now)));}
function sweepExpiring(ctx,data){for(const cert of data.certifications){if(certStatusAt(cert,ctx.virtual_now)==='expiring')notify(ctx,data,{kind:'certification',target:cert,resulting_status:'expiring',recipient_person_id:personFor(data,cert.member_id),title:'Your Chalkline certification is expiring',text:'Your '+cert.kind+' certification ('+cert.id+') expires on '+String(cert.expires_at).slice(0,10)+'. Book a retest in Chalkline to keep climbing access.'});}}
module.exports={COLLECTIONS,fail,copy,find,nextId,stamp,create,monthKey,list,notify,personFor,certStatusAt,hasValidCert,sweepExpiring};
