'use strict';
// Packet selection, requirement gaps and the immutable delivery snapshot.
const {copy, fail, find, ms, nextId, log} = require('./util.cjs');
const views = require('./views.cjs');
const notices = require('./notices.cjs');
const tz = require('./timezone.cjs');

// True when the platform reader reports the bytes of a document version as missing. This is the real check:
// it catches a bundle that declares an asset missing while the record still says available. When the task
// policy does not let this account read document bytes at all, the reader cannot tell, and the record's
// own `available` flag is all there is.
function documentBytesMissing(ctx, version) {
  if (!version.available) return true;
  if (!ctx.assets?.read) return false;
  try {
    ctx.assets.read(version.asset_id);
    return false;
  } catch (error) {
    if (error.code === 'unavailable') return true;
    if (error.code === 'not_available') return false;
    throw error;
  }
}

// Resolve the chosen document versions and letters. Unknown IDs are not_found;
// known objects that may not go into a packet are invalid_selection.
function select(ctx, data, args) {
  const program = find(data, 'programs', args.program_id, 'Program');
  const documents = [];
  for (const versionId of args.document_version_ids) {
    const document = data.documents.find(d => d.versions.some(v => v.id === versionId));
    if (!document) fail('not_found', 'Document version ' + versionId + ' does not exist in this account.');
    const version = document.versions.find(v => v.id === versionId);
    if (document.archived) fail('invalid_selection', 'Document ' + document.id + ' is archived and cannot go into a new delivery.');
    if (documentBytesMissing(ctx, version)) fail('invalid_selection', 'The file of document version ' + versionId + ' is missing.');
    if (documents.some(item => item.document_id === document.id)) fail('invalid_selection', 'Choose one version of document ' + document.id + '.');
    documents.push({document_id: document.id, version_id: version.id, number: version.number, title: document.title, kind: document.kind,
      filename: version.filename, mime_type: version.mime_type, bytes: version.bytes, sha256: version.sha256});
  }
  const letters = [];
  for (const letterId of args.letter_ids) {
    const letter = find(data, 'letters', letterId, 'Letter');
    const request = data.requests.find(r => r.id === letter.request_id);
    const reason = views.letterIneligibility(data, letter);
    if (reason) fail('invalid_selection', reason);
    // New deliveries always take the latest letter version.
    const latest = letter.versions[letter.versions.length - 1];
    const writer = data.writers.find(w => w.id === request.writer_id);
    letters.push({letter_id: letter.id, request_id: request.id, version: latest.number, writer_id: writer.id, writer_name: writer.name,
      waived: request.waived, pages: latest.pages, uploaded_at: latest.uploaded_at});
  }
  return {program, documents, letters, gaps: gaps(program, documents, letters)};
}

function gaps(program, documents, letters) {
  const found = [], need = program.requirements;
  if (letters.length < need.letters_required) {
    found.push({code: 'letters_missing', message: letters.length + ' of ' + need.letters_required + ' required letters selected.'});
  }
  if (need.waiver_required) {
    for (const letter of letters.filter(item => !item.waived)) {
      found.push({code: 'waiver_required', message: 'The program requires waived letters; letter ' + letter.letter_id + ' is not waived.', letter_id: letter.letter_id});
    }
  }
  for (const kind of need.documents) {
    if (!documents.some(item => item.kind === kind)) found.push({code: 'document_missing', message: 'No document of kind ' + kind + ' selected.', kind});
  }
  return found;
}

// The first rule that would stop a send right now, or null. Checked in this fixed order.
function blocker(ctx, data, selection, allowIncomplete) {
  const {program} = selection;
  if (ms(ctx.virtual_now) > ms(program.deadline)) return 'deadline_passed';
  if (!program.accepts_updates && data.deliveries.some(d => d.program_id === program.id)) return 'updates_not_accepted';
  if (selection.gaps.length && !allowIncomplete) return 'requirements_not_met';
  return null;
}
const MESSAGES = {
  deadline_passed: 'The program deadline has passed.',
  updates_not_accepted: 'This program already holds a delivery and does not accept updates.',
  requirements_not_met: 'The packet has requirement gaps. Fix them or pass allow_incomplete.'
};
function programSummary(ctx, data, program) {
  const view = views.program(ctx, data, program);
  return {id: view.id, name: view.name, deadline: view.deadline, time_zone: view.time_zone, deadline_local: view.deadline_local,
    accepts_updates: view.accepts_updates, requirements: view.requirements};
}

function preview(ctx, data, args) {
  const selection = select(ctx, data, args);
  return {
    program: programSummary(ctx, data, selection.program),
    documents: selection.documents, letters: selection.letters, gaps: selection.gaps,
    complete: selection.gaps.length === 0,
    prior_deliveries: data.deliveries.filter(d => d.program_id === selection.program.id).length,
    blocked_by: blocker(ctx, data, selection, false)
  };
}

function send(ctx, data, args) {
  const selection = select(ctx, data, args), {program} = selection;
  const stop = blocker(ctx, data, selection, args.allow_incomplete === true);
  if (stop) fail(stop, MESSAGES[stop]);
  const delivery = {
    id: nextId(data, 'd'), program_id: program.id, program_name: program.name,
    sequence: data.deliveries.filter(d => d.program_id === program.id).length + 1,
    sent_at: ctx.virtual_now, status: 'sent', complete: selection.gaps.length === 0,
    deadline: program.deadline, time_zone: program.time_zone, requirements: copy(program.requirements),
    documents: selection.documents, letters: selection.letters, gaps: selection.gaps, status_history: []
  };
  data.deliveries.push(delivery);
  const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  const notice_id = notices.record(ctx, data, 'delivery_sent', delivery.id, 'Delivery sent to ' + program.name,
    'Your packet with ' + count(delivery.letters.length, 'letter') + ' and ' + count(delivery.documents.length, 'document') +
    ' was sent to ' + program.name + ' on ' + tz.localDate(program.time_zone, ctx.virtual_now) + '.' +
    (delivery.complete ? '' : ' It was sent incomplete: ' + delivery.gaps.map(gap => gap.message).join(' ')));
  log(ctx, 'vouchfile.delivery_sent', {record_id: delivery.id, program_id: program.id, letters: delivery.letters.length, documents: delivery.documents.length});
  return {id: delivery.id, complete: delivery.complete, notice_id};
}

module.exports = {preview, send};
