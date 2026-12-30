'use strict';
// Host-side pure envelope builder. Business handlers never invoke the router.
function message({source,notice,run_id,epoch}){
  if(!Number.isSafeInteger(epoch)||epoch<1||!/^[-a-zA-Z0-9_]{1,80}$/.test(run_id))throw Error('Trusted run and epoch are required.');
  return {specversion:'1.0',id:`${run_id}-e${epoch}-${notice.id}`,
    source:`urn:pale:app:mendline:account:${source.account_id}`,
    type:'org.pale.mail.notification.v1',time:notice.at,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email',recipient:{kind:'person_ref',id:source.person_id},
      source_object:{app_id:'mendline',account_id:source.account_id,object_type:'repair_job',object_id:notice.job_id},
      content:{title:notice.title,body:{format:'text/plain',text:notice.body},asset_ids:[]},
      subscription_ref:`${source.account_id}-repair-updates`,extensions:[]}};
}
module.exports={message};
