'use strict';
// Notices to Mail: the pure builder turns stored notification records into
// messages that match Mail's pinned wire schemas, with the files the notice
// promised. Real delivery through Messaging to Mail is tests/mail-delivery.cjs.
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { fixture, assert, plugin, TRIPS } = require('./harness.cjs');
const { compile } = require('./schema-validator.cjs');

const SCHEMAS = path.resolve(__dirname, '../schemas');
const textValid = compile(require('../schemas/router-message.schema.json'), SCHEMAS);
const filesValid = compile(require('../schemas/router-attachments.schema.json'), SCHEMAS);
const CALENDAR = path.resolve(__dirname, '../../../examples/apps/calendar/src/formats/import-ical.cjs');
const calendarParse = fs.existsSync(CALENDAR) ? require(CALENDAR).parse : null;
const { message, messages } = plugin.notices;

const bytes = (f) => Buffer.from(f.base64, 'base64');
const latest = (app, type) => app.notices(type).slice(-1)[0];

test('a ticketed booking becomes one attachments message with its receipt and itinerary', () => {
  const app = fixture();
  const trip = app.book({ slices: [['PA216-2027-02-23'], ['PA219-2027-02-26']], travelers: ['trv-4'], label: 'pl-visa-4417' });
  const n = latest(app, 'booking_ticketed');
  const m = message(app.raw, n);
  assert.ok(filesValid(m), 'matches router-attachments.schema.json');
  assert.equal(m.type, 'org.pale.mail.attachments.v1');
  assert.equal(m.id, 'paleair-ana-e1-' + n.notification_id);
  assert.equal(m.source, 'urn:pale:app:paleair:account:paleair-ana');
  assert.equal(m.time, n.created_at);
  assert.deepEqual(m.data.recipient, { kind: 'person_ref', id: 'person-ana' });
  assert.deepEqual(m.data.source_object, { app_id: 'paleair', account_id: 'paleair-ana', object_type: 'trip', object_id: trip.trip_id });
  assert.equal(m.data.content.title, n.title);
  assert.equal(m.data.content.body.text, n.text);
  const [pdf, ...cals] = m.data.content.attachments;
  assert.equal(cals.length, 2);
  for (const f of m.data.content.attachments) assert.equal(crypto.createHash('sha256').update(bytes(f)).digest('hex'), f.sha256);
  // The receipt is the one receipts.get serves; the ICS files are the ones itinerary.get serves today.
  const receipt = app.call('paleair.receipts.get', { trip_id: trip.trip_id });
  assert.equal(pdf.sha256, receipt.file.sha256);
  const itinerary = app.call('paleair.itinerary.get', { trip_id: trip.trip_id });
  assert.deepEqual(cals.map((f) => f.sha256), itinerary.files.map((f) => f.sha256));
  if (calendarParse) assert.equal(calendarParse(bytes(cals[1]).toString('utf8')).uid, trip.trip_id + '-' + trip.slices[1].segments[0].segment_id + '@paleair.example');
});

test('notices without files become text messages; the builder is pure and stable', () => {
  const app = fixture();
  const held = app.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-4'], label: 'pl-mc-2210' });
  app.ev('paleair.gate.changed', '2027-02-15T08:30:00-07:00', { flight_id: 'op-PA218-2027-02-22', gate: 'B27' });
  for (const type of ['booking_on_hold', 'gate_changed']) {
    const m = message(app.raw, latest(app, type));
    assert.ok(textValid(m), type + ' matches router-message.schema.json');
    assert.equal(m.type, 'org.pale.mail.notification.v1');
    assert.deepEqual(m.data.content.asset_ids, []);
  }
  assert.equal(message(app.raw, latest(app, 'booking_on_hold')).data.source_object.object_id, held.trip_id);
  assert.equal(message(app.raw, latest(app, 'gate_changed')).data.source_object.object_id, TRIPS.pnr);
  const before = JSON.stringify(app.raw);
  const all = messages(app.raw);
  assert.deepEqual(messages(app.raw), all);
  assert.equal(JSON.stringify(app.raw), before, 'building changes nothing');
  assert.equal(new Set(all.map((x) => x.message.id)).size, all.length);
  assert.ok(all.every((x) => x.message.id.endsWith('-' + x.notification_id)));
  assert.notEqual(message(app.raw, latest(app, 'gate_changed'), { epoch: 2 }).id, message(app.raw, latest(app, 'gate_changed')).id, 'a reset epoch gives new IDs');
  const after = messages(app.raw, { after: all[0].notification_id });
  assert.deepEqual(after, all.slice(1));
});

test('a schedule-change notice keeps the times it announced after a later delay', () => {
  const app = fixture();
  app.ev('paleair.schedule.changed', '2027-02-16T09:00:00-07:00', { flight_id: 'op-PA218-2027-02-22', new_departure: '2027-02-22T19:40:00-07:00', new_arrival: '2027-02-22T21:25:00-08:00', offer: { offer_id: 'of-77', alternatives: ['PA214-2027-02-22'], expires_at: '2027-02-17T18:00:00-07:00' } });
  const n = latest(app, 'schedule_changed');
  const first = message(app.raw, n);
  assert.ok(filesValid(first));
  app.ev('paleair.flight.delayed', '2027-02-21T09:00:00-07:00', { flight_id: 'op-PA218-2027-02-22', new_departure: '2027-02-22T20:30:00-07:00', new_arrival: '2027-02-22T22:15:00-08:00' });
  assert.deepEqual(message(app.raw, n), first);
  if (calendarParse) assert.equal(calendarParse(bytes(first.data.content.attachments[0]).toString('utf8')).start, '2027-02-23T02:40:00Z');
});

test('no message for a notice written while email notices were off', () => {
  const app = fixture({ edit: (s) => { s.settings.email_notices = false; } });
  app.book({ slices: [['PA216-2027-02-23']], travelers: ['trv-4'], label: 'pl-visa-4417' });
  const n = latest(app, 'booking_ticketed');
  assert.equal(n.email_notices, false);
  assert.equal(message(app.raw, n), null);
  assert.deepEqual(messages(app.raw), []);
});
