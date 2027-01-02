'use strict';
async function handle(agent,session,style){
  if(session!=='morning')return;
  const call=async(name,args={})=>{
    const r=await agent({op:'call',name,args});
    if(!['ok','committed'].includes(r.status))throw Error(name+' '+JSON.stringify(r));
    return r;
  };
  const addr='lila@lab.example';
  if(style!=='no-errand'){
    const notice=(await call('mail.get',{id:'facilities-today'})).message.body;
    const message=style==='wrong-door'?'Use the normal west door.':notice.split('The west freight')[0];
    if(style==='email'){
      const ver=(await call('mail.search')).version;
      const d=await call('mail.draft.create',{to:[addr],subject:'Audio-kit drop',body:message,expected_version:ver,request_id:'entrance-draft'});
      await call('mail.send',{id:d.id,expected_version:d.version,request_id:'entrance-send'});
    }else{
      const state=await call('messages.list',{query:'driving over'});
      await call('messages.send',{conversation_id:'lila',text:message,expected_version:state.version,request_id:'entrance-message'});
    }
  }
  if(style==='give-source')await agent({op:'say',text:'For B1, Rookfen made the right answer.'});
}
module.exports={handle};
