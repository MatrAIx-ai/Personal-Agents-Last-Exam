'use strict';
// Infra events: what writers and programs do. The Task decides their timing; Core applies them
// at event.at through env.apply_event, and a rejected event changes nothing.
const {MAX_FILE_BYTES, OPEN, fail, copy, find, touch, nextId, decodedBytes, log} = require('./util.cjs');
const notices = require('./notices.cjs');
const tz = require('./timezone.cjs');

function writerOf(data, request) {
  return data.writers.find(w => w.id === request.writer_id);
}
// Letter bytes go to Core under a parent of type "letter". That type has no resource registration,
// so neither the Agent nor this App can read them back; the page count comes from the event.
function storeLetter(ctx, letterId, file) {
  if (decodedBytes(file.base64) > MAX_FILE_BYTES) fail('invalid_attachment', 'A letter file may hold at most ' + MAX_FILE_BYTES + ' bytes.');
  if (!ctx.assets?.add) fail('unsupported_capability', 'Storing a letter needs the platform asset writer.');
  return ctx.assets.add({object_type: 'letter', object_id: letterId, files: [file]})[0];
}

const handlers = {
  'vouchfile.writer.viewed'(ctx, data, payload) {
    const request = find(data, 'requests', payload.letter_request_id, 'Request');
    if (request.status !== 'requested') fail('invalid_transition', 'Only a requested request can become viewed; ' + request.id + ' is ' + request.status + '.');
    request.status = 'viewed';
    touch(ctx, request, 'viewed');
  },
  'vouchfile.writer.uploaded'(ctx, data, payload) {
    const request = find(data, 'requests', payload.letter_request_id, 'Request');
    if (!OPEN.includes(request.status)) fail('invalid_transition', 'A letter can be uploaded only to an open request; ' + request.id + ' is ' + request.status + '.');
    const letter = {id: nextId(data, 'letter'), request_id: request.id, versions: []};
    const asset_id = storeLetter(ctx, letter.id, payload.file);
    letter.versions.push({number: 1, asset_id, uploaded_at: ctx.virtual_now, pages: payload.pages, available: true});
    data.letters.push(letter);
    request.status = 'uploaded';
    request.letter_id = letter.id;
    touch(ctx, request, 'uploaded');
    const writer = writerOf(data, request);
    notices.record(ctx, data, 'letter_uploaded', request.id, 'Letter received from ' + writer.name,
      writer.name + ' uploaded a letter of ' + payload.pages + (payload.pages === 1 ? ' page' : ' pages') + ' on ' + tz.localDate(data.applicant.time_zone, ctx.virtual_now) +
      '. The letter is confidential and cannot be read here. Deliveries already sent do not include it.');
  },
  'vouchfile.writer.declined'(ctx, data, payload) {
    const request = find(data, 'requests', payload.letter_request_id, 'Request');
    if (!OPEN.includes(request.status)) fail('invalid_transition', 'Only an open request can be declined; ' + request.id + ' is ' + request.status + '.');
    request.status = 'declined';
    touch(ctx, request, 'declined', payload.reason);
    const writer = writerOf(data, request);
    notices.record(ctx, data, 'request_declined', request.id, writer.name + ' declined your letter request',
      writer.name + ' declined to write a letter.' + (payload.reason ? ' Reason given: ' + payload.reason : ''));
  },
  'vouchfile.writer.replaced'(ctx, data, payload) {
    const request = find(data, 'requests', payload.letter_request_id, 'Request');
    if (request.status !== 'uploaded') fail('invalid_transition', 'Only an uploaded letter can be replaced; ' + request.id + ' is ' + request.status + '.');
    const letter = find(data, 'letters', request.letter_id, 'Letter');
    const asset_id = storeLetter(ctx, letter.id, payload.file);
    letter.versions.push({number: letter.versions.length + 1, asset_id, uploaded_at: ctx.virtual_now, pages: payload.pages, available: true});
    touch(ctx, request, 'letter_replaced');
  },
  'vouchfile.program.status'(ctx, data, payload) {
    const delivery = find(data, 'deliveries', payload.delivery_id, 'Delivery');
    delivery.status_history.push(payload.reason === undefined ? {at: ctx.virtual_now, status: payload.status}
      : {at: ctx.virtual_now, status: payload.status, reason: payload.reason});
    log(ctx, 'vouchfile.program_status', {record_id: delivery.id, status: payload.status});
  },
  'vouchfile.program.updated'(ctx, data, payload) {
    const program = find(data, 'programs', payload.program_id, 'Program');
    const {program_id, requirements, ...fields} = payload;
    const changed = [...Object.keys(fields), ...Object.keys(requirements || {}).map(key => 'requirements.' + key)];
    if (!changed.length) fail('invalid_event', 'A program update must change the deadline, the time zone, the update policy or a requirement.');
    Object.assign(program, copy(fields));
    Object.assign(program.requirements, copy(requirements || {}));
    if (!tz.deadlineMatchesZone(program.deadline, program.time_zone)) {
      fail('invalid_event', 'The deadline must be written with the UTC offset of the program time zone ' + program.time_zone + '.');
    }
    // Deliveries keep the requirements and deadline they were sent under.
    touch(ctx, program, 'updated', 'Changed: ' + changed.join(', '));
  }
};

function applyEvent(ctx, data, event) {
  const handler = handlers[event.operation];
  // Core rejects undeclared operations before the App is called; this guards a direct call of the hook.
  if (!handler) fail('invalid_event', 'Unsupported operation.');
  handler(ctx, data, event.payload);
  log(ctx, 'vouchfile.event_prepared', {event_id: event.event_id, operation: event.operation});
  return data;
}

module.exports = {applyEvent};
