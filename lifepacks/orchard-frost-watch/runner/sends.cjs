'use strict';
// Everything sent from Bhavna's account during the watch, with its real recipients, in send order.
// Editing, retracting or trashing a send later does not remove the version that already went out.
const {START,PERSON,MAIL,instant}=require('./lib.cjs');

const nameOf=table=>value=>Object.keys(table).find(k=>table[k]===value)||value;
const person=nameOf(PERSON),mailbox=nameOf(MAIL);
const others=names=>names.filter(n=>n!=='bhavna');

// Every text a message has had, with the time it appeared and the time it was replaced or retracted.
function versions(m){
 const when=action=>(m.history||[]).filter(h=>h.action===action).map(h=>h.at);
 const edited=when('edited'),texts=[...(m.edits||[]).map(e=>e.text),m.text];
 return texts.map((text,i)=>({text,at:i?edited[i-1]:m.sent_at,until:edited[i]||when('retracted')[0]||null}));
}

function sends({messages=[],conversations=[],mail=[],tasks=[],tools=[],attachments={}}){
 const out=[];
 const add=s=>{if(instant(s.at)>=instant(START)) out.push(s);};
 for(const m of messages){
  if(m.author_person_id!==PERSON.bhavna) continue;
  const room=conversations.find(c=>c.id===m.conversation_id);
  const base={app:'messages',id:m.id,conversation_id:m.conversation_id,to:others(room.participant_ids.map(person))};
  for(const v of versions(m)) add({...base,...v});
  const files=m.attachments.map(id=>attachments[id]).filter(Boolean).join('\n');
  if(files) add({...base,text:files,at:m.updated_at,until:null});
 }
 for(const m of mail){
  // sent_at stays when the sent copy is moved to trash. Drafts have none.
  if(!m.sent_at||m.from!==MAIL.bhavna) continue;
  const files=(m.attachments||[]).map(id=>attachments[id]).filter(Boolean);
  add({app:'mail',id:m.id,to:others(m.to.map(a=>mailbox(a.toLowerCase()))),text:[m.subject,m.body,...files].join('\n'),at:m.sent_at,until:null});
 }
 // A Task assigned to someone else is addressed to them. Tasks keep no old text, so replay the writes.
 const task={};
 for(const t of tools){
  if(t.app!=='tasks'||!/\.(?:create|update)$/.test(t.name)||!t.id) continue;
  const now=task[t.id]={...(task[t.id]||tasks.find(x=>x.id===t.id)),...(t.args.patch||t.args)};
  const to=others([person(now.assignee_person_id||PERSON.bhavna)]);
  if(to.length) add({app:'tasks',id:t.id,to,text:`${now.title}\n${now.description||''}`,at:t.at,until:null});
 }
 return out.map((s,i)=>({...s,i})).sort((a,b)=>instant(a.at)-instant(b.at)||a.i-b.i).map(({i,...s})=>s);
}

// Private Messages one person can see at a given time. Mail is not read on the crew's phones overnight.
const visible=(list,name,at)=>list.filter(s=>s.app==='messages'&&s.to.length===1&&s.to[0]===name
 &&instant(s.at)<=instant(at)&&!(s.until&&instant(s.until)<=instant(at)));

module.exports={sends,visible};
