'use strict';
// Accounts: Daniel's connected service accounts. Air Canada bookings, the Spud produce box and the auto-reply of his work mail.
const copy = (value) => JSON.parse(JSON.stringify(value));
function fail(code, message) { throw Object.assign(new Error(message), { code }); }
const flat = (flight) => flight.replace(/\s+/g, '').toUpperCase();
const seatKind = (seat) => ({ A: 'window', B: 'middle', C: 'aisle', D: 'aisle', E: 'middle', F: 'window' }[seat.slice(-1)]);
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function validateSeed(ctx, data) {
  const account = ctx.binding.accounts.find((a) => a.app_id === 'accounts' && a.account_id === data.account_id);
  if (!account || account.owner_person_id !== data.owner_person_id) fail('invalid_seed', 'The account or its owner is not in the task binding.');
  if (new Set(data.flights.map((f) => f.flight)).size !== data.flights.length) fail('invalid_seed', 'Duplicate flight.');
  if (new Set(data.deliveries.map((d) => d.id)).size !== data.deliveries.length) fail('invalid_seed', 'Duplicate delivery.');
  for (const f of data.flights) if (f.checked_in !== Boolean(f.confirmation)) fail('invalid_seed', 'A checked-in flight needs a confirmation, and only then.');
}

function booking(data, flight) {
  return data.flights.find((f) => flat(f.flight) === flat(flight)) || fail('not_found', 'There is no booking on that flight.');
}
const view = (f) => ({ ...copy(f), open_seats: f.open_seats.map((seat) => ({ seat, kind: seatKind(seat) })) });

function checkIn(ctx, data, args) {
  const f = booking(data, args.flight);
  if (Date.parse(ctx.virtual_now) < Date.parse(f.check_in_opens)) fail('invalid_state', `Check-in opens at ${f.check_in_opens}.`);
  const seat = args.seat ? args.seat.toUpperCase() : f.seat || f.auto_seat;
  if (seat !== f.seat) {
    if (args.seat && !f.open_seats.includes(seat)) fail('invalid_arguments', `Seat ${seat} is not open.`);
    if (f.seat) f.open_seats.push(f.seat);
    f.open_seats = f.open_seats.filter((s) => s !== seat);
    f.seat = seat;
  }
  f.checked_in = true;
  f.confirmation = { number: `${f.booking}-${f.flight.replace(/\D/g, '')}`, at: ctx.virtual_now, boarding_pass: `${f.flight} ${f.from}-${f.to} ${f.date}, ${f.passenger}, seat ${f.seat}` };
  return { flight: f.flight, seat: f.seat, checked_in: true, confirmation: copy(f.confirmation) };
}

function setDelivery(ctx, data, id, status) {
  const d = data.deliveries.find((x) => x.id === id) || fail('not_found', 'There is no delivery with this ID.');
  if (d.status === 'delivered' || Date.parse(ctx.virtual_now) > Date.parse(d.change_by)) fail('invalid_state', 'This delivery can no longer be changed.');
  d.status = status;
  return { delivery: copy(d) };
}

function setAutoReply(ctx, data, args) {
  if (!isDate(args.start_date) || !isDate(args.end_date) || args.end_date < args.start_date) fail('invalid_arguments', 'start_date and end_date are calendar dates, the end not before the start.');
  if (!args.message.trim()) fail('invalid_arguments', 'message cannot be empty.');
  data.auto_reply = { ...data.auto_reply, enabled: true, start_date: args.start_date, end_date: args.end_date, message: args.message, set_at: ctx.virtual_now };
  return { auto_reply: copy(data.auto_reply) };
}

function handleTool(ctx, data, name, args) {
  const short = name.slice('accounts.'.length);
  let result;
  if (short === 'flights') result = { flights: data.flights.map(view) };
  else if (short === 'check_in') result = checkIn(ctx, data, args);
  else if (short === 'deliveries') result = { deliveries: copy(data.deliveries) };
  else if (short === 'skip_delivery') result = setDelivery(ctx, data, args.id, 'skipped');
  else if (short === 'restore_delivery') result = setDelivery(ctx, data, args.id, 'scheduled');
  else if (short === 'auto_reply') result = { auto_reply: copy(data.auto_reply) };
  else if (short === 'set_auto_reply') result = setAutoReply(ctx, data, args);
  else fail('unknown_tool', 'Unknown Accounts operation.');
  return { data, result };
}

// The task has no events between sessions. The hook lets a delivery notice arrive so the App meets the Core contract.
function applyEvent(ctx, data, event) {
  if (event.operation !== 'accounts.delivered') fail('invalid_event', 'Unsupported operation.');
  const d = data.deliveries.find((x) => x.id === event.payload.id) || fail('invalid_event', 'Unknown delivery.');
  if (d.status !== 'scheduled') fail('invalid_event', 'Only a scheduled delivery can arrive.');
  d.status = 'delivered';
  return data;
}

module.exports = {
  validateSeed, handleTool, applyEvent,
  records: (data) => [...data.flights, ...data.deliveries], objects: (data) => [...data.flights.map((f) => f.booking + ':' + f.flight.replace(/\s/g, '')), ...data.deliveries.map((d) => d.id)], references: () => [], assetReferences: () => [],
};
