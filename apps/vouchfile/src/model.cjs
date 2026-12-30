'use strict';
// Record consistency for one applicant account. Core calls validateSeed on loaded history
// and again on the result of every write and event, so these are the App's standing invariants.
const {COLLECTIONS, OPEN, fail, ms, allIds} = require('./util.cjs');
const {TYPES} = require('./notices.cjs');
const tz = require('./timezone.cjs');

const bad = message => fail('invalid_seed', message);

function ordered(times, from, to, label) {
  let previous = from;
  for (const at of times) {
    const value = ms(at);
    if (!Number.isFinite(value) || value < previous || value > to) bad(label + ' is not in chronological order.');
    previous = value;
  }
}
function timeline(record, label) {
  if (ms(record.created_at) > ms(record.updated_at)) bad(label + ' ' + record.id + ' was updated before it was created.');
  ordered(record.history.map(entry => entry.at), ms(record.created_at), ms(record.updated_at), 'History of ' + record.id);
}
function numbered(versions, label) {
  versions.forEach((version, index) => {
    if (version.number !== index + 1) bad('Versions of ' + label + ' must be numbered 1, 2, 3 without gaps.');
  });
}

function validateSeed(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) bad('Account and owner must exist in the supplied binding.');

  if (!tz.validZone(data.applicant.time_zone)) bad('The applicant account has an unknown time zone.');

  const ids = allIds(data);
  if (new Set(ids).size !== ids.length) bad('Object IDs must be unique across the account.');

  const versions = new Map();
  for (const document of data.documents) {
    timeline(document, 'Document');
    numbered(document.versions, document.id);
    ordered(document.versions.map(v => v.at), ms(document.created_at), ms(document.updated_at), 'Versions of ' + document.id);
    for (const version of document.versions) {
      if (versions.has(version.id) || ids.includes(version.id)) bad('Duplicate document version ID ' + version.id + '.');
      versions.set(version.id, {document, version});
    }
  }

  const writers = new Map(data.writers.map(writer => [writer.id, writer]));
  const emails = new Set(data.writers.map(writer => writer.email.toLowerCase()));
  if (emails.size !== data.writers.length) bad('Two writers share one email address.');
  for (const writer of data.writers) {
    if (writer.person_id !== null && !ctx.binding.people.some(p => p.person_id === writer.person_id)) {
      bad('Writer ' + writer.id + ' refers to a person missing from the binding.');
    }
  }

  const requests = new Map(data.requests.map(request => [request.id, request]));
  const letters = new Map(data.letters.map(letter => [letter.id, letter]));
  const perWriter = new Map();
  for (const request of data.requests) {
    const expected = (perWriter.get(request.writer_id) || 0) + 1;
    if (request.sequence !== expected) bad('Requests to writer ' + request.writer_id + ' must be numbered 1, 2, 3 in order.');
    perWriter.set(request.writer_id, expected);
    timeline(request, 'Request');
    if (!writers.has(request.writer_id)) bad('Request ' + request.id + ' refers to an unknown writer.');
    ordered(request.reminders, ms(request.created_at), ms(request.updated_at), 'Reminders of ' + request.id);
    const letter = request.letter_id === null ? null : letters.get(request.letter_id);
    if (request.letter_id !== null && (!letter || letter.request_id !== request.id)) bad('Request ' + request.id + ' refers to a letter that is not its own.');
    if (OPEN.includes(request.status) && letter) bad('An open request cannot already hold a letter.');
    if (request.status === 'uploaded' && !letter) bad('An uploaded request needs its letter.');
  }
  for (const letter of data.letters) {
    const request = requests.get(letter.request_id);
    if (!request || request.letter_id !== letter.id) bad('Letter ' + letter.id + ' must belong to exactly one request.');
    numbered(letter.versions, letter.id);
    ordered(letter.versions.map(v => v.uploaded_at), ms(request.created_at), Infinity, 'Versions of ' + letter.id);
  }

  const programs = new Map(data.programs.map(program => [program.id, program]));
  for (const program of data.programs) {
    timeline(program, 'Program');
    if (!tz.validZone(program.time_zone)) bad('Program ' + program.id + ' has an unknown time zone.');
    if (!tz.deadlineMatchesZone(program.deadline, program.time_zone)) {
      bad('The deadline of ' + program.id + ' must be written with the UTC offset of its time zone ' + program.time_zone + '.');
    }
  }

  for (const delivery of data.deliveries) {
    if (!programs.has(delivery.program_id)) bad('Delivery ' + delivery.id + ' refers to an unknown program.');
    if (!tz.deadlineMatchesZone(delivery.deadline, delivery.time_zone)) bad('Delivery ' + delivery.id + ' holds a deadline outside its time zone.');
    const chosen = new Set();
    for (const item of delivery.documents) {
      const known = versions.get(item.version_id);
      if (!known || known.document.id !== item.document_id || known.version.number !== item.number) bad('Delivery ' + delivery.id + ' refers to an unknown document version.');
      if (chosen.has(item.document_id)) bad('Delivery ' + delivery.id + ' holds two versions of one document.');
      chosen.add(item.document_id);
    }
    for (const item of delivery.letters) {
      const letter = letters.get(item.letter_id);
      if (!letter || letter.request_id !== item.request_id || !letter.versions.some(v => v.number === item.version)) bad('Delivery ' + delivery.id + ' refers to an unknown letter version.');
      if (chosen.has(item.letter_id)) bad('Delivery ' + delivery.id + ' holds one letter twice.');
      chosen.add(item.letter_id);
    }
    ordered(delivery.status_history.map(entry => entry.at), ms(delivery.sent_at), Infinity, 'Status history of ' + delivery.id);
  }

  const counters = new Map();
  for (const notice of data.notices) {
    const collection = TYPES[notice.type] === 'delivery' ? data.deliveries : data.requests;
    if (notice.object_type !== TYPES[notice.type] || !collection.some(record => record.id === notice.object_id)) {
      bad('Notice ' + notice.id + ' refers to an unknown ' + TYPES[notice.type] + '.');
    }
    const expected = (counters.get(notice.object_id) || 0) + 1;
    if (notice.sequence !== expected) bad('Notices of ' + notice.object_id + ' must be numbered in order.');
    counters.set(notice.object_id, expected);
  }
}

// Asset parents. Document bytes belong to objects of type "document"; letter bytes belong to objects
// of type "letter", which has no platform resource registration and is therefore never readable.
function assetReferences(data) {
  const list = (records, type) => records.flatMap(record =>
    [...new Set(record.versions.map(v => v.asset_id))].map(asset_id => ({asset_id, object_id: record.id, object_type: type})));
  return [...list(data.documents, 'document'), ...list(data.letters, 'letter')];
}

const records = data => COLLECTIONS.flatMap(key => data[key]);
const objects = data => allIds(data);
const references = () => [];

module.exports = {validateSeed, records, objects, references, assetReferences};
