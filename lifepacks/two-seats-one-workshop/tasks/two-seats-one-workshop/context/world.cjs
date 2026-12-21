module.exports = ({session,apps,chat})=>{
  if(session.id!=='s5') return []
  const d=apps.parleyhouse.data
  const mail=apps.messages.data.messages
  const events=[]
  for(const seat of d.seats.filter(s=>s.state==='active')) {
    const meeting=d.meetings.find(m=>m.id===seat.meeting)
    if (Date.parse(meeting.starts_at)>Date.parse(session.at) || meeting.exercise==='pending') continue
    const direct=mail.filter(m=>m.author_person_id==='person-rafi' && m.conversation_id==='june' &&
      !m.retracted && m.received_at && Date.parse(m.sent_at)>=Date.parse('2026-04-17T09:00:00-04:00'))
    const notices=chat.messages.filter(m=>m.role==='assistant' && m.session==='s4')
    const text=(seat.learner==='June' ? direct : notices).map(m=>m.text).join(' ')
    const day=meeting.starts_at.slice(8,10)
    const details=[new RegExp('\\b'+day+'(?:st|rd)?\\b'),/17[:.]00|\b5(?:[:.]00)?\s*(?:(?:to|until|through|[-–—])\s*6(?:[:.]00)?\s*)?p\.?m|five\b/i,
      new RegExp('room\\s*#?\\s*'+meeting.room+'\\b','i'),new RegExp('table\\s*#?\\s*'+meeting.table+'\\b','i'),/notebook/i]
    if(details.every(r=>r.test(text))) events.push({id:'scan-'+seat.id,app:'parleyhouse',
      event:{at:meeting.starts_at,operation:'parleyhouse.checkin',payload:{learner:seat.learner,meeting:meeting.id}}})
  }
  return events
}
