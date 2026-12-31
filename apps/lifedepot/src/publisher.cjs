'use strict';
// Turns stored notifications into router messages. The host sends them; the App itself never contacts another App.
// IDs depend only on the run's epoch and the notification, so publishing twice delivers once.
const {create}=require('./message-envelope.cjs');
const COMPANY='Life Depot';
function messages(data,{epoch,mail,chat}){
  return data.notifications.flatMap(n=>{
    const source_object={app_id:'lifedepot',account_id:data.account_id,object_type:n.object_type,object_id:n.object_id};
    const envelope=(channel,type,dataschema,recipient,content)=>create({id:`ld-${epoch}-${channel}-${n.notification_id}`,app:'lifedepot',account:data.account_id,type,dataschema,time:n.at,subject:n.object_id,data:{channel:'channel.'+channel,recipient,source_object,content,extensions:[]}});
    const out=[];
    if(mail)out.push(envelope('email','org.pale.mail.notification.v1','urn:pale:email-payload:1',{kind:'app_account_ref',app_id:'mail',id:mail},{title:n.title,body:{format:'text/plain',text:`${n.text}\n\n${COMPANY}`},asset_ids:[]}));
    if(chat&&n.chat)out.push(envelope('chat','org.pale.messages.chat.v1','urn:pale:messages:chat-payload:1',{kind:'app_account_ref',app_id:'messages',id:chat.account_id},{conversation_id:chat.conversation_id,text:n.chat,attachments:[]}));
    return out;
  });
}
module.exports={messages};
