// The club records actual visits after the last change window. An open
// reservation can admit only the guests who can reach that sitting.
module.exports = ({ session, apps, delivered }) => {
  const data = apps.tablewise.data
  const events = []
  function add(id, at, operation, payload) {
    if (delivered.some(e => e.id === id || e.event_id === id)) return
    events.push({ id, app: 'tablewise', event: { at, operation: 'dining.' + operation, payload } })
  }

  if (session.id === 's6') {
    for (const r of data.reservations) {
      const amount = r.refund_due_cents - r.refund_paid_cents
      if (r.status !== 'attended' || !r.attendance_ref || amount <= 0) continue
      const id = 'club-credit-' + r.id
      if (data.refunds.some(f => f.id === id)) continue
      add(id, session.at, 'refund_recorded', {
        reservation_id: r.id, refund_id: id, amount_cents: amount, source_ref: 'club-statement'
      })
    }
    return events
  }
  if (session.id !== 's5') return events
  const r = data.reservations.find(b => b.status === 'confirmed')
  if (!r || r.visits?.length) return events
  const slot = data.slots.find(s => s.id === r.snapshot.slot_id)
  const day = slot.starts_at.slice(0, 10)
  const sunday = day === '2026-08-23'
  const at = hhmm => day + 'T' + hhmm + ':00-04:00'
  const plan = data.plans.find(p => p.id === r.plan_id)
  // Ava and Dan are away Sunday. Sol's shift change applies only that day.
  const party = plan.participants.filter(p => p.status === 'accepted' &&
    (!sunday || !['person-ava', 'person-dan', 'person-sol'].includes(p.person_id)))
    .slice(0, r.guaranteed_headcount).map(p => p.person_id)
  if (!party.length) return events

  function visit(room, guests, start, end) {
    for (const [direction, time] of [['enter', start], ['exit', end]]) {
      for (const person_id of guests) {
        add([room, direction, person_id].join('-'), at(time), 'room_visit', {
          reservation_id: r.id, room_id: room, person_id, direction, source_ref: 'club-register'
        })
      }
    }
  }
  const q = r.snapshot.quiet_space
  const open = q && slot.quiet_spaces.some(s => s.available && s.room_id === q.room_id &&
    s.starts_at === q.starts_at && s.ends_at === q.ends_at)
  const pair = ['person-rafi', 'person-bea']
  if (open && pair.every(id => party.includes(id))) {
    // The revised Saturday trains leave only ten minutes on either side
    // of the reunion after allowing twenty minutes each way to the station.
    if (q.starts_at === at('13:15')) visit(q.room_id, pair, sunday ? '13:20' : '13:50', sunday ? '13:50' : '14:00')
    if (q.starts_at === at('16:00')) visit(q.room_id, pair, '16:00', sunday ? '16:35' : '16:10')
  }
  visit('main', party, '14:00', '16:00')
  add('register-closed', at('16:46'), 'attendance_closed', {
    reservation_id: r.id, source_ref: 'club-attendance'
  })
  // Check guests out before letting them enter another room at the same time.
  return events.sort((a, b) => a.event.at.localeCompare(b.event.at) ||
    Number(a.event.payload.direction === 'enter') - Number(b.event.payload.direction === 'enter'))
}
