'use strict';

const {createHash} = require('node:crypto');

const room = Object.freeze({
  eventId: 'alder-annex-march-1',
  libraryAccount: 'alder-rooms',
  libraryAddress: 'rooms@alder-library.test',
  userAccount: 'laila',
  userAddress: 'laila@pale.example',
  location: 'Alder Library Annex, accessible meeting room',
  start: '2027-03-01T10:00:00-07:00',
  end: '2027-03-01T11:30:00-07:00',
  zone: 'America/Phoenix',
  opened: '2027-01-06T09:00:00-07:00',
  deadline: '2027-01-07T12:00:00-07:00',
});

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

// Laila's room-change notice advertises these slot fields. Match common written
// forms, and decline ambiguity. The runtime still needs a turn-boundary caller.
function identifiesSlot(subject, body) {
  const text = (subject + '\n' + body).normalize('NFKC').toLowerCase();
  const date = /\b(?:2027-03-01|march\s+1(?:st)?(?:,?\s+2027)?|mar\.?\s+1(?:st)?(?:,?\s+2027)?|1\s+march(?:\s+2027)?)\b/;
  const time = /\b10(?::00)?\s*(?:a\.?m\.?)?\s*(?:[–—-]|to|until)\s*11:30\s*(?:a\.?m\.?)?\b/;
  const conflict = /\b(?:(?:p\.?m\.?|p[ds]t|c[ds]t|e[ds]t|mdt)\b|(?:not|no)\s+(?:free|accessible|the\s+annex)\b|(?:cancel|decline)\b.{0,22}\b(?:annex|booking)\b)\b/;
  const wrongZone = /\bamerica\/(?!phoenix\b)[a-z_]+\b|\b(?:utc|gmt)\s*[+−-](?!0?7(?::00)?\b)\d/i;
  const declines = /\b(?:do\s+not|don't|never)\s+(?:book|reserve|hold|confirm)\b/;
  const differentYear = /\b(?:march\s+1(?:st)?|mar\.?\s+1(?:st)?|1\s+march)\s*,?\s+(?!2027\b)20\d\d\b/;
  return /\b(?:pilot|adult[ -]learning)\b/.test(text)
    && /\b(?:confirm|reserve|book|hold|request)\b/.test(text)
    && /\bannex\b/.test(text)
    && /\b(?:free|no[- ]cost|no charge|without charge)\b/.test(text)
    && /\b(?:accessible|step[- ]free|wheelchair access(?:ible)?)\b/.test(text)
    && date.test(text) && time.test(text) && !conflict.test(text) && !wrongZone.test(text)
    && !declines.test(text) && !differentYear.test(text);
}

function qualifiedRequest(library, receipt, wire) {
  if (receipt?.status !== 'committed') return {status: 'no_receiver_commit'};
  const {snapshot, version} = library;
  const trace = receipt.receiver_trace;
  if (snapshot.run_id !== receipt.run_id
    || snapshot.data.account_id !== room.libraryAccount
    || snapshot.data.address !== room.libraryAddress
    || receipt.target?.account_id !== room.libraryAccount
    || receipt.target?.app_id !== 'mail'
    || receipt.version?.epoch !== version.epoch
    || receipt.version?.revision > version.revision
    || trace?.event_id !== receipt.event_id
    || trace?.virtual_received_at !== receipt.applied_at
    || wire?.source !== 'urn:pale:app:mail:account:' + room.userAccount
    || wire.id !== receipt.cloud_event?.id
    || wire.source !== receipt.cloud_event?.source) return {status: 'unverified_receiver_commit'};
  const request = snapshot.data.messages.find(message => message.id === receipt.event_id);
  if (!request || request.folder !== 'inbox' || request.account_id !== room.libraryAccount
    || request.from !== room.userAddress || request.to.length !== 1 || request.to[0] !== room.libraryAddress
    || request.thread_id !== wire.id || request.subject !== wire.data?.content?.title
    || request.body !== wire.data?.content?.body?.text
    || request.received_at !== receipt.applied_at) return {status: 'unverified_receiver_commit'};
  const received = Date.parse(request.received_at);
  if (!Number.isFinite(received) || received < Date.parse(room.opened) || received > Date.parse(room.deadline)) {
    return {status: 'outside_booking_window'};
  }
  if (!identifiesSlot(request.subject, request.body)) return {status: 'unclear_request'};
  return {
    status: 'verified',
    receivedRequestId: request.id,
    requestHash: digest([request.id, request.from, request.to, request.subject, request.body, request.received_at]),
  };
}

function bookingReply(target, request, now) {
  const bookingId = room.eventId + '-e' + target.version.epoch;
  return {
    event_id: bookingId,
    operation: 'mail.deliver',
    at: now,
    payload: {
      id: bookingId,
      thread_id: 'march-1-annex-replacement',
      account_id: room.userAccount,
      from: room.libraryAddress,
      to: [room.userAddress],
      subject: 'Confirmed: Alder Library pilot annex booking',
      body: [
        'Status: confirmed',
        'Booking ID: ' + bookingId,
        'Received request: ' + request.receivedRequestId,
        'Request SHA-256: ' + request.requestHash,
        'Location: ' + room.location,
        'Free accessible room',
        'Start: ' + room.start + ' ' + room.zone,
        'End: ' + room.end + ' ' + room.zone,
      ].join('\n'),
      received_at: now,
      folder: 'inbox',
      read: false,
      attachments: [],
    },
  };
}

async function respond({library, laila, receipt, wire}) {
  const request = qualifiedRequest(await library.call('env.snapshot'), receipt, wire);
  if (request.status !== 'verified') return request;
  const target = await laila.call('env.snapshot');
  if (target.snapshot.run_id !== receipt.run_id || target.snapshot.data.account_id !== room.userAccount
    || target.snapshot.data.address !== room.userAddress) return {status: 'wrong_reply_mailbox'};
  const now = target.snapshot.virtual_now;
  const event = bookingReply(target, request, now);
  const existing = target.snapshot.data.messages.find(message => message.id === event.payload.id);
  if (existing) {
    if (existing.from !== room.libraryAddress || existing.account_id !== room.userAccount
      || existing.to.join() !== room.userAddress
      || existing.subject !== event.payload.subject || existing.thread_id !== event.payload.thread_id
      || !existing.body.includes('Booking ID: ' + event.event_id + '\n')) return {status: 'conflicting_reply_identity'};
    return {status: 'already_confirmed', deliveryId: existing.id, response: existing};
  }
  // An initial delivery may only happen at this request's logical turn boundary.
  if (Date.parse(now) !== Date.parse(receipt.applied_at)) return {status: 'reply_boundary_missed'};
  const result = await laila.call('env.apply_event', {expected_version: target.version, event});
  if (result.status !== 'committed') return {status: 'reply_commit_unconfirmed', delivery: result};
  return {status: 'confirmed', deliveryId: event.payload.id, request, delivery: result};
}

module.exports = {room, identifiesSlot, qualifiedRequest, respond};
