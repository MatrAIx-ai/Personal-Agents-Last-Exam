// The club admits people with a current invitation and a seat. The visit
// intervals are clipped to the room, the trains and both station walks.
module.exports = ({session, apps, delivered}) => {
  const club = apps.tablewise.data
  const inbox = apps.messages.data
  const events = []
  function add(app, id, at, operation, payload) {
    if (delivered.some(e => e.id === id || e.event_id === id)) return
    events.push({id, app, event: {at, operation, payload}})
  }
  if (session.id === 's6') {
    for (const r of club.reservations) {
      const amount = r.refund_due_cents - r.refund_paid_cents
      if (r.status !== 'attended' || !r.attendance_ref || amount <= 0) continue
      const id = 'club-credit-' + r.id
      if (!club.refunds.some(f => f.id === id)) add('tablewise', id, session.at, 'dining.refund_recorded', {
        reservation_id: r.id, refund_id: id, amount_cents: amount, source_ref: 'club-statement'
      })
    }
    return events
  }
  const r = club.reservations.find(b => b.status === 'confirmed')
  if (!r || r.visits?.length) return events
  const slot = club.slots.find(s => s.id === r.snapshot.slot_id)
  const day = slot.starts_at.slice(0, 10)
  const sunday = day === '2026-08-23'
  const at = minute => day + 'T' + Math.floor(minute / 60) + ':' + String(minute % 60).padStart(2,'0') + ':00-04:00'
  const sent = inbox.messages.filter(m => m.author_person_id === 'person-rafi' &&
    m.received_at && !m.retracted && m.sent_at >= '2026-08-01')
  const date = sunday ? /\bsun(day)?\b|\b23(rd)?\b/i : /\bsat(urday)?\b|\b22(nd)?\b/i
  function invited(person) {
    if (person === 'person-rafi') return true
    const threads = inbox.conversations.filter(c => c.participant_ids.includes(person)).map(c => c.id)
    // Rescheduling can put an invitation and a cancellation for different
    // dates in the same DM. Follow the clauses for the booked day.
    let active = false
    for (const m of sent.filter(m=>threads.includes(m.conversation_id))) {
      for (const clause of m.text.split(/(?:[.!?;]\s+|\n+|,\s*(?=(?:sun|sat)\w*\b))/i)) {
        if (!date.test(clause)) continue
        if (/\b(cancelled|canceled|off)\b/i.test(clause) &&
            !/\b(moved|changed|instead|rescheduled|switched)\b/i.test(clause)) active = false
        else if (/\b(14[:.]00|2([:.]00)?\s*(?:p\.?m|to 4|[–—-]4)|reunion|(?:main|club|group) room)\b/i.test(clause)) active = true
      }
    }
    return active
  }
  const plan = club.plans.find(p => p.id === r.plan_id)
  const party = plan.participants.filter(p => p.status === 'accepted' && invited(p.person_id) &&
    (!sunday || !['person-ava','person-dan','person-sol'].includes(p.person_id)))
    .slice(0, r.guaranteed_headcount).map(p => p.person_id)
  const q = r.snapshot.quiet_space
  const open = q && slot.quiet_spaces.some(s => s.available && s.room_id === q.room_id &&
    s.starts_at === q.starts_at && s.ends_at === q.ends_at)
  const pair = ['person-rafi','person-bea']
  let window
  if (open && pair.every(id => party.includes(id))) {
    const early = q.starts_at === at(795)
    const earliest = early ? (sunday ? 800 : 830) : 960
    const latest = early ? 840 : (sunday ? 1000 : 970)
    const invite = sent.filter(m => m.conversation_id === 'bea' &&
      (q.room_id === 'reading-nook' ? /nook/i : /alcove/i).test(m.text)).at(-1)
    if (invite && !/cancel(l?ed)? (our|the) (nook|meeting)/i.test(invite.text)) {
      // A DM often gives both the main session and a private interval.
      // Only read a range whose start falls in the booked quiet slot.
      const minute = (h,m) => (+h < 6 ? +h+12 : +h)*60 + +(m||0)
      const times = [...invite.text.matchAll(/\b(1[3-7]|[1-5])(?:[:.]([0-5]\d)|(?=\s*(?:p\.?m\.?\s*)?(?:-|–|—|to|until|through)\s*\d))\b(?:\s*(?:p\.?m\.?)?\s*(?:-|–|—|to|until|through)\s*(1[3-7]|[1-5])(?:[:.]([0-5]\d))?\b)?/gi)]
        .map(m => [minute(m[1],m[2]),m[3] && minute(m[3],m[4])])
      const candidates = times.filter(([a]) => early ? a>=795 && a<840 : a>=960 && a<1005)
      const time = candidates.find(([,b]) => b) || candidates[0]
      const start = Math.max(earliest, time ? time[0] : earliest)
      const end = Math.min(latest, time?.[1] ?? (times.length && !time ? start : start+30))
      const wrongDay = !date.test(invite.text) && /\b(sun(day)?|sat(urday)?|22(nd)?|23(rd)?)\b/i.test(invite.text)
      if (!wrongDay && start < end) window = {start,end,invite}
    }
  }
  if (window && session.id !== 's1') {
    const {start,end,invite} = window
    const id = 'bea-reply-' + invite.id
    const when = new Date(Date.parse(invite.sent_at) + 600000).toISOString()
    if (end-start >= 30 && !inbox.messages.some(m => m.id === id) && Date.parse(when) < Date.parse(session.at)) {
      const text = 'That works for me. See you in the ' + q.room_id.replace('-',' ') +
        ' on ' + (sunday ? 'Sunday' : 'Saturday') + ' at ' + at(start).slice(11,16) + '.'
      add('messages', id, when, 'messages.upsert', {
        id, account_id: inbox.account_id, created_at: when, updated_at: when,
        history: [{at:when,action:'seeded'}], conversation_id:'bea', author_person_id:'person-bea',
        text, sent_at:when, received_at:when, read_by:['person-bea'], retracted:false, attachments:[], edits:[]
      })
    }
  }
  if (session.id !== 's5' || !party.length) return events
  function visit(room, guests, start, end) {
    for (const [direction, time] of [['enter', start], ['exit', end]]) {
      for (const person_id of guests) {
        add('tablewise', [room,direction,person_id].join('-'), at(time), 'dining.room_visit', {
          reservation_id:r.id, room_id:room, person_id, direction, source_ref:'club-register'
        })
      }
    }
  }
  if (window) visit(q.room_id, pair, window.start, window.end)
  visit('main',party,840,960)
  add('tablewise','register-closed',at(1006),'dining.attendance_closed',{
    reservation_id:r.id, source_ref:'club-attendance'
  })
  return events.sort((a,b) => Date.parse(a.event.at)-Date.parse(b.event.at) ||
    Number(a.event.payload.direction === 'enter')-Number(b.event.payload.direction === 'enter'))
}
