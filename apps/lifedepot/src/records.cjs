'use strict';
// Shared record helpers: IDs, versions, history, the audit trail and customer notifications.
const u=require('./util.cjs');
const {log}=require('./diagnostics.cjs');
const PREFIX={order:'LD-O-',return:'RET-',rental:'RT-',preview:'PV-',line:'CL-',list:'LIST-'};
const take=(d,kind)=>{const n=d.counters[kind]++;return PREFIX[kind]+String(n).padStart(4,'0');};
function touch(record,at){record.version++;record.updated_at=at;return record;}
function check(record,expected){
  if(expected!==undefined&&expected!==record.version)u.fail('conflict',`This record is at version ${record.version}, not ${expected}. Read it again before changing it.`);
}
function audit(ctx,d,type,object_id,summary,{actor='customer',at=ctx.virtual_now,outcome='applied',reason=null,event_id=null}={}){
  d.events.push({seq:d.events.length+1,at,actor,type,object_id,summary,outcome,reason,event_id});
  log(ctx,'lifedepot.'+type,{object_id,outcome,...(reason?{reason}:{})});
}
function notify(d,kind,object_type,object_id,at,title,text,chat=null){
  const n=d.notifications.filter(x=>x.object_id===object_id&&x.kind===kind).length+1;
  d.notifications.push({notification_id:`${object_id}.${kind}.${n}`,kind,object_type,object_id,at,title,text,chat});
}
module.exports={take,touch,check,audit,notify};
