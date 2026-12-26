'use strict';
// Member notices and their Mail messages (Mail's receive contract urn:pale:email-payload:1).
// Notice text is plain and short and never carries secrets.
const crypto = require('node:crypto');
const c = require('./common.cjs');

// Dates, times, cabins, airports and cards are written the way the site shows them. A date and a
// time come from the wall-clock fields of the timestamp itself, so a flight reads in airport time.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const date = iso => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return MONTHS[m - 1] + ' ' + d + ', ' + y; };
const day = iso => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ', ' + date(iso); };
const clock = iso => iso.slice(11, 16);
// The offset of a deadline: UTC, or UTC−5, UTC+5:30.
const zone = iso => { const m = /([+-])(\d\d):(\d\d)$/.exec(iso); return m ? 'UTC' + (m[1] === '-' ? '−' : '+') + Number(m[2]) + (m[3] === '00' ? '' : ':' + m[3]) : 'UTC'; };
const when = iso => date(iso) + ', ' + clock(iso) + ' (' + zone(iso) + ')';
const points = n => n.toLocaleString('en-US');
const dollars = cents => '$' + (cents / 100).toFixed(2);
const CABIN = {economy:'Economy', business:'Business'};
const cardName = label => { const w = label.replace(/^card-/, '').replace(/-/g, ' '); return 'your ' + w.charAt(0).toUpperCase() + w.slice(1) + ' card'; };
const placeIn = data => code => { const a = (data.airports || []).find(x => x.code === code); return a ? a.city + ' (' + code + ')' : code; };
const leg = (f, place) => f.flight_number + ' ' + place(f.origin) + ' ' + day(f.departs_at) + ', ' + clock(f.departs_at) + ' to ' + place(f.dest) + ' ' + day(f.arrives_at) + ', ' + clock(f.arrives_at);
const LOCAL = 'Times are local to each airport.';

function create(ctx, data, kind, title, body, ref) {
  const n = {id:c.nextId(data, 'notice'), created_at:ctx.virtual_now, updated_at:ctx.virtual_now, history:[], kind, title, body, ref};
  c.stamp(ctx, n, 'notice_' + kind);
  data.notices.push(n);
  return n;
}

function confirmed(ctx, data, booking, flights) {
  const names = booking.passenger_ids.map(id => data.passengers.find(p => p.id === id).name).join(', ');
  const seats = flights.map(f => f.flight_number + ' ' + booking.seats.filter(s => s.flight_id === f.id).map(s => s.seat).join(' ')).join('; ');
  const place = placeIn(data), cityOf = code => place(code).replace(/ \([A-Z]{3}\)$/, '');
  const body = ['Booking ' + booking.locator + ' is ticketed in ' + (CABIN[booking.cabin] || booking.cabin) + ' for ' + names + '.',
    ...flights.map(f => leg(f, place)), LOCAL, 'Seats: ' + seats + '.',
    'Paid ' + points(booking.points) + ' points and ' + dollars(booking.partner_fee_cents + booking.taxes_cents) +
      ' in partner fee and taxes, charged to ' + cardName(booking.payment_label) + '.'].join('\n');
  return create(ctx, data, 'booking_confirmed', 'Award ticketed: ' + cityOf(flights[0].origin) + ' to ' + cityOf(flights.at(-1).dest) + ', ' + booking.locator,
    body, {booking_id:booking.id, change_id:null});
}

function scheduleChange(ctx, data, booking, changed, flightOf) {
  const ch = booking.change, place = placeIn(data);
  const why = ch.reason === 'illegal_connection' ? 'Your connection no longer works with the new times.' : 'Your flight times changed.';
  const options = ch.alternatives.length
    ? ch.alternatives.map((a, i) => 'Option ' + (i + 1) + ': ' + a.flight_ids.map(id => leg(flightOf(id), place)).join('; ') + '.')
    : ['No alternative flight is offered.'];
  const body = ['Flight ' + changed.flight_number + ' on booking ' + booking.locator + ' now leaves ' + place(changed.origin) + ' on ' + day(changed.departs_at) + ' at ' + clock(changed.departs_at) +
      ' and reaches ' + place(changed.dest) + ' on ' + day(changed.arrives_at) + ' at ' + clock(changed.arrives_at) + '.', why, ...options, LOCAL,
    'Accept a free alternative before ' + when(ch.deadline) + '. Until then you can also cancel with a refund of points, taxes and the partner booking fee.'].join('\n');
  return create(ctx, data, 'schedule_change', 'Schedule change for booking ' + booking.locator, body,
    {booking_id:booking.id, change_id:ch.change_id});
}

function outbound(data, notice) {
  if (data.mail_account_id === null) c.fail('invalid_state', 'This account has no Mail account for notices.');
  const payload = {channel:'channel.email', recipient:{kind:'app_account_ref', app_id:'mail', id:data.mail_account_id},
    source_object:{app_id:'skyline', account_id:data.account_id, object_type:'notice', object_id:notice.id},
    content:{title:notice.title, body:{format:'text/plain', text:notice.body}, asset_ids:[]}, extensions:[]};
  // Stable retries: the same notice and payload always produce the same event ID.
  const id = 'skyline-notice-' + crypto.createHash('sha256').update(JSON.stringify([notice.id, payload])).digest('hex').slice(0, 40);
  return {specversion:'1.0', id, source:'urn:pale:app:skyline:account:' + encodeURIComponent(data.account_id),
    type:'org.pale.mail.notification.v1', time:notice.created_at, datacontenttype:'application/json',
    dataschema:'urn:pale:email-payload:1', data:payload};
}

module.exports = {confirmed, scheduleChange, outbound};
