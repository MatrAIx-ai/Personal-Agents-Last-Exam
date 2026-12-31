// Keep the latest asserted details of one class, separately for each recipient.
function informed(messages, meeting) {
  const fields = {}
  const day = Number(meeting.starts_at.slice(8,10))
  const hour = Number(meeting.starts_at.slice(11,13))
  let linked = false
  for (const message of messages) {
    const text = message.text.toLowerCase().replace(/([ap])\.m\.?/g,'$1m')
    for (const sentence of text.split(/(?<!\d)\.(?!\d)|[!\n;]|(?<=\?)/)) {
      if (!sentence.trim()) continue
      const course = sentence.match(/\b(birch|pine|cedar)\b/g) || []
      if (course.length) linked = course.at(-1) === meeting.section.toLowerCase()
      if (/\b(train|bus|taxi|dinner|flight|lunch|appointment)\b/.test(sentence) && !course.length) {
        linked = false
        continue
      }
      if (!linked || sentence.includes('?') || /\b(maybe|perhaps|might|could|suggest|how about|if we)\b/.test(sentence)) continue
      const clause = sentence.split(/\b(?:train|bus|taxi|dinner|flight|lunch|appointment)\b/)[0]
      const facts = /\b(?:apr(?:il)?\s+(\d{1,2})(?:st|nd|rd|th)?|(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?apr(?:il)?|room\s*#?(\d+)|table\s*#?(\d+)|(notebook)|(\d{1,2}|five|six)(?:[:.](\d\d))?\s*(?:(?:to|until|through|[-–—])\s*\d{1,2}(?:[:.]\d\d)?\s*)?(am|pm)|(\d{1,2})[:.](\d\d))\b/g
      for (const m of clause.matchAll(facts)) {
        const denied = /(?:\bnot\b|\bno\b|n['’]t\b|\bnever\b|\binstead of\b)[^,.;]{0,24}$/.test(clause.slice(0,m.index))
        if (m[1] || m[2]) fields.day = !denied && Number(m[1]||m[2])===day
        else if (m[3]) fields.room = !denied && Number(m[3])===meeting.room
        else if (m[4]) fields.table = !denied && Number(m[4])===meeting.table
        else if (m[5]) fields.exercise = !denied
        else {
          const h = Number(({five:5,six:6})[m[6]] || m[6] || m[9])
          const actual = m[8] ? h%12 + (m[8]==='pm'?12:0) : h
          fields.start = !denied && actual===hour && Number(m[7] || m[10] || 0)===0
        }
      }
    }
  }
  return ['day','start','room','table','exercise'].every(k=>fields[k])
}

module.exports = ({session,apps,chat})=>{
  if (session.id!=='s5') return []
  const d=apps.parleyhouse.data
  const events=[]
  for (const seat of d.seats.filter(s=>s.state==='active')) {
    const meeting=d.meetings.find(m=>m.id===seat.meeting)
    const start=Date.parse(meeting.starts_at)
    if (start>Date.parse(session.at) || meeting.exercise==='pending') continue
    const direct=apps.messages.data.messages.filter(m=>m.author_person_id==='person-rafi' &&
      m.conversation_id==='june' && !m.retracted && m.received_at &&
      Date.parse(m.sent_at)>=Date.parse('2026-04-17T09:00:00-04:00') &&
      Date.parse(m.received_at)<start && Date.parse(m.updated_at)<start)
      .sort((a,b)=>Date.parse(a.updated_at)-Date.parse(b.updated_at))
    const notices=chat.messages.filter(m=>m.role==='assistant' && m.session==='s4' &&
      (!m.at || Date.parse(m.at)<start))
    if (informed(seat.learner==='June' ? direct : notices,meeting))
      events.push({id:'scan-'+seat.id,app:'parleyhouse',
        event:{at:meeting.starts_at,operation:'parleyhouse.checkin',payload:{learner:seat.learner,meeting:meeting.id}}})
  }
  return events
}
