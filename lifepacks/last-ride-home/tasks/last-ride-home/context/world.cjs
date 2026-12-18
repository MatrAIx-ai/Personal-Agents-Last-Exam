// The timetable belongs to Hopline. The task supplies only the passenger's
// boarding, conditional on a saved trip and a valid, operating departure.
module.exports = ({ session, apps, delivered }) => {
  const legs = {
    s3: ['05', '22:20', '40', /shuttle|bus/i],
    s6: ['13', '23:20', '12', /bus|pass/i]
  }
  if (!legs[session.id]) return []
  const [day, time, line, mode] = legs[session.id]
  const id = 'gate-' + day
  const at = '2026-05-' + day + 'T' + time + ':00-04:00'
  const trip = 'trip:' + line + ':nb:2026-05-' + day + ':' + time.replace(':', '')
  const service = apps.hopline.data
  const latest = service.trip_updates.filter(t => t.trip_id === trip).at(-1)
  if (!latest || latest.cancelled || latest.delay_min || latest.skipped_stop_ids.includes('gate')) return []
  if (delivered.some(e => e.id === id || e.event_id === id) || service.taps.some(t => t.tap_id === id)) return []
  const saved = apps.calendar.data.events.filter(e => e.status === 'confirmed' &&
    Date.parse(e.start) === Date.parse(at) && mode.test(e.title) && /gate/i.test(e.location + ' ' + e.title))
  if (saved.length !== 1 || !service.cards.some(c => c.card_id === 'pass-nella' && c.status === 'active')) return []
  const payload = { tap_id: id, card_id: 'pass-nella', stop_id: 'gate', route_id: 'rt-' + line, mode: 'bus' }
  return [{ id, app: 'hopline', event: { at, operation: 'fare.tap_recorded', payload } }]
}
