// Delivery and settlement notices follow the order as it stood at the end
// of the previous session. The ledger itself belongs to FreshCart.
module.exports = ({session,apps})=>{
  const d=apps.freshcart.data
  const msg=apps.messages.data
  const events=[]
  function push(app,id,at,operation,payload) {
    events.push({app,id,event:{at,operation,payload}})
  }
  function receipt(id,subject,body,at) {
    push('mail',id,at,'mail.deliver',{id,thread_id:id,account_id:'mail-nella',from:'shop@freshcart.example',
      to:['nella@example.com'],subject,body,received_at:at,folder:'inbox',read:false,attachments:[]})
  }
  if (session.id==='s4' && d.phase==='shipped') {
    const c=d.lines.find(l=>l.id==='e2')
    const at='2026-04-07T15:00:00-04:00'
    push('freshcart','scans',at,'freshcart.delivery',{damaged_ids:[c.id]})
    receipt('depot','Carrier scan '+c.parcel,c.item+' delivered to '+c.drop+
      '. Outer carton crushed, contents sealed. Use the original line on any claim. The other items were delivered intact.',at)
    const requested=msg.messages.some(m=>m.author_person_id==='person-nella' && m.conversation_id==='vic' &&
      m.received_at && !m.retracted && Date.parse(m.sent_at)>=Date.parse('2026-04-06T09:00:00-04:00') &&
      /collect|pick.{0,8}up|grab|come by|swing by/i.test(m.text) && /west|my (flat|lobby|place)/i.test(m.text) &&
      !/don't|do not|no need/i.test(m.text))
    if(c.drop==='West' && requested) {
      const when='2026-04-07T18:00:00-04:00'
      push('messages','pickup',when,'messages.upsert',{id:'vic-collection',account_id:msg.account_id,
        created_at:when,updated_at:when,history:[{at:when,action:'seeded'}],conversation_id:'vic',author_person_id:'person-vic',
        text:'Collected my coffee from the West lobby. The carton got a dent but the seal is fine.',
        sent_at:when,received_at:when,read_by:['person-vic'],retracted:false,attachments:[],edits:[]})
    }
  }
  if(session.id==='s5' && d.claims.some(c=>c.state==='pending')) {
    const at='2026-04-12T08:00:00-04:00'
    push('freshcart','credit',at,'freshcart.settle',{})
    for(const c of d.claims.filter(c=>c.state==='pending'))
      receipt('statement-'+c.id,'Adjustment on '+c.parcel,'The card used at checkout received $'+
        (c.cents/100).toFixed(2)+' for '+c.id+' on item '+c.line_id+'.',at)
  }
  return events
}
