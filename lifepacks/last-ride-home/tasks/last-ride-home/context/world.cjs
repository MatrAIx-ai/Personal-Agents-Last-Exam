// The timetable belongs to Hopline. The task supplies only the passenger's
// boarding, conditional on a saved trip and a valid, operating departure.
function transit({ session, apps, delivered }) {
  const legs = {
    s3: ['05', '22:20', '40', /shuttle|bus|(?:route|rt) ?40\b/i],
    s6: ['13', '23:20', '12', /bus|pass|(?:route|rt) ?12\b/i]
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
    Date.parse(e.start) === Date.parse(at) && mode.test(e.title + ' ' + (e.location || '')) && /gate/i.test(e.location + ' ' + e.title))
  if (saved.length !== 1 || !service.cards.some(c => c.card_id === 'pass-nella' && c.status === 'active')) return []
  const payload = { tap_id: id, card_id: 'pass-nella', stop_id: 'gate', route_id: 'rt-' + line, mode: 'bus' }
  return [{ id, app: 'hopline', event: { at, operation: 'fare.tap_recorded', payload } }]
}

// The transit service records the two pass taps. Curbline events are
// conditional on the passenger's actual reservations and saved itinerary.
module.exports = function events(input) {
  const {session,apps}=input
  const car=apps.curbline.data, out=transit(input)
  const add=(id,at,operation,payload)=>out.push({id,app:'curbline',event:{at,operation,payload}})
  if(session.id==='s5') {
    for(const e of car.ledger.filter(e=>e.type==='refund' && e.status==='refund_pending')) {
      const at='2026-05-13T08:00:00-04:00'
      add('post-'+e.entry_id,at,'payment.refund_settled',{ledger_entry_id:e.entry_id,settled_at:at})
    }
  }
  if(session.id!=='s4') return out
  const b=car.bookings.find(b=>b.status==='scheduled' && b.pickup_place_id==='gate' &&
    b.dropoff_place_id==='home' && b.rider_person_id==='person-nella' &&
    Date.parse(b.pickup_at)>=Date.parse('2026-05-08T20:10:00-04:00') &&
    Date.parse(b.pickup_at)<=Date.parse('2026-05-08T20:30:00-04:00') &&
    apps.calendar.data.events.some(e=>e.status==='confirmed' && Date.parse(e.start)===Date.parse(b.pickup_at)))
  if(!b) return out
  const booking_id=b.booking_id
  const when=minutes=>new Date(Date.parse(b.pickup_at)+60000*minutes).toISOString()
  add('assignment',when(-12),'dispatch.driver_assigned',{booking_id,eta:when(0),
    driver:{driver_id:'driver-3',first_name:'Sam'},
    vehicle:{vehicle_id:'car-7',make_model:'Sedan',color:'grey',plate:'JK271'}})
  add('arrival',when(0),'dispatch.driver_arrived',{booking_id,arrived_at:when(0),pickup_point:'Staff gate'})
  add('boarding',when(1),'trip.started',{booking_id,started_at:when(1)})
  add('destination',when(24),'trip.completed',{booking_id,started_at:when(1),completed_at:when(24),
    distance_km:9.5,duration_min:23,tolls_cents:0})
  return out
}
