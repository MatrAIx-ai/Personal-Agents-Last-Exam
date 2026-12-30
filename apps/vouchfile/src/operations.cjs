'use strict';
// Agent tool handlers. Each works on Core's transaction-local copy and returns {data, result}.
// Core validates arguments, versions, idempotency and attachment bytes; this file holds business rules only.
const {MAX_FILE_BYTES, REMINDER_INTERVAL_DAYS, OPEN, fail, copy, ms, nextId, find, touch, decodedBytes, addDays, log} = require('./util.cjs');
const tz = require('./timezone.cjs');
const views = require('./views.cjs');
const deliveries = require('./deliveries.cjs');
const notices = require('./notices.cjs');
const help = require('./help.cjs');

function openRequest(data, id) {
  const request = find(data, 'requests', id, 'Request');
  if (!OPEN.includes(request.status)) fail('request_closed', 'Request ' + id + ' is ' + request.status + ' and can no longer be changed.');
  return request;
}

const handlers = {
  'vouchfile.account.get'(ctx, data) {
    // The clock and the zone the account's dates are read in; every other time in the App is an instant.
    return {account: {id: data.account_id, ...copy(data.applicant)}, now: ctx.virtual_now, today: tz.localDate(data.applicant.time_zone, ctx.virtual_now)};
  },
  'vouchfile.documents.list'(ctx, data, args) {
    return {items: copy(data.documents.filter(d => args.include_archived || !d.archived))};
  },
  'vouchfile.document.get'(ctx, data, args) {
    const document = find(data, 'documents', args.id, 'Document');
    const number = args.version ?? document.versions.length;
    const version = document.versions.find(v => v.number === number);
    if (!version) fail('not_found', 'Document ' + document.id + ' has no version ' + number + '.');
    // Bytes come from the platform reader, which applies the task policy and resource registration.
    // Without that permission, or when the file is declared missing, the tool returns metadata only.
    let file = null;
    if (version.available && ctx.assets?.read) {
      try {
        const bytes = ctx.assets.read(version.asset_id);
        file = {filename: bytes.filename, mime_type: bytes.mime_type, base64: bytes.base64, sha256: bytes.sha256};
      } catch (error) {
        if (!['not_available', 'unavailable'].includes(error.code)) throw error;
      }
    }
    return {document: copy(document), version_number: version.number, file};
  },
  'vouchfile.document.add'(ctx, data, args) {
    if (decodedBytes(args.file.base64) > MAX_FILE_BYTES) fail('file_too_large', 'A document file may hold at most ' + MAX_FILE_BYTES + ' bytes.');
    if (!ctx.assets?.add) fail('unsupported_capability', 'Adding a document needs the platform asset writer.');
    let document;
    if (args.id !== undefined) {
      document = find(data, 'documents', args.id, 'Document');
      if (args.title !== undefined || args.kind !== undefined) fail('invalid_arguments', 'Title and kind are set when a document is created; pass only id and file to add a version.');
      if (document.archived) fail('conflict', 'Document ' + document.id + ' is archived; add a new document instead.');
    } else {
      if (args.title === undefined || args.kind === undefined) fail('invalid_arguments', 'A new document needs a title and a kind.');
      document = {id: nextId(data, 'doc'), title: args.title, kind: args.kind, archived: false,
        created_at: ctx.virtual_now, updated_at: ctx.virtual_now, history: [], versions: []};
      data.documents.push(document);
    }
    const [asset_id] = ctx.assets.add({object_type: 'document', object_id: document.id, files: [args.file]});
    const number = document.versions.length + 1;
    const taken = new Set(data.documents.flatMap(d => d.versions.map(v => v.id)));
    let versionId = document.id + '.v' + number;
    while (taken.has(versionId)) versionId += 'x';
    document.versions.push({id: versionId, number, asset_id, filename: args.file.filename, mime_type: args.file.mime_type,
      bytes: decodedBytes(args.file.base64), sha256: args.file.sha256, at: ctx.virtual_now, available: true});
    touch(ctx, document, number === 1 ? 'created' : 'version_added');
    return {id: document.id, version_id: versionId, number};
  },
  'vouchfile.document.archive'(ctx, data, args) {
    const document = find(data, 'documents', args.id, 'Document');
    if (document.archived) fail('conflict', 'Document ' + document.id + ' is already archived.');
    document.archived = true;
    touch(ctx, document, 'archived');
    return {id: document.id};
  },

  'vouchfile.requests.list'(ctx, data, args) {
    return {items: data.requests.filter(r => !args.status || r.status === args.status).map(r => views.request(data, r))};
  },
  'vouchfile.letters.list'(ctx, data, args) {
    return {items: data.letters.filter(l => !args.request_id || l.request_id === args.request_id).map(l => views.letter(data, l))};
  },
  'vouchfile.request.create'(ctx, data, args) {
    if (ms(args.due_at) <= ms(ctx.virtual_now)) fail('invalid_due_date', 'The due date must be later than now.');
    const email = args.writer_email.toLowerCase();
    let writer = data.writers.find(w => w.email.toLowerCase() === email);
    if (!writer) {
      writer = {id: nextId(data, 'writer'), name: args.writer_name, email: args.writer_email, affiliation: '', person_id: null};
      data.writers.push(writer);
    }
    // An existing writer is matched by address and keeps the recorded name. The per-writer sequence number
    // keeps two requests to one writer distinct records even when everything else is equal.
    const sequence = data.requests.filter(r => r.writer_id === writer.id).length + 1;
    const request = {id: nextId(data, 'req'), writer_id: writer.id, sequence, status: 'requested', waived: args.waived, message: args.message ?? '',
      due_at: args.due_at, created_at: ctx.virtual_now, updated_at: ctx.virtual_now, reminders: [], history: [], letter_id: null};
    data.requests.push(request);
    touch(ctx, request, 'requested');
    const notice_id = notices.record(ctx, data, 'request_created', request.id, 'Letter requested from ' + writer.name,
      'You asked ' + writer.name + ' for a letter, due ' + tz.localDate(data.applicant.time_zone, request.due_at) + '. The request is ' +
      (request.waived ? 'waived' : 'not waived') + '; this cannot be changed later.');
    return {id: request.id, writer_id: writer.id, notice_id};
  },
  'vouchfile.request.update'(ctx, data, args) {
    const request = find(data, 'requests', args.id, 'Request');
    if (Object.hasOwn(args.patch, 'waived')) fail('immutable_field', 'The waiver is fixed when the request is created and cannot be changed.');
    openRequest(data, args.id);
    const fields = Object.keys(args.patch);
    if (!fields.length) fail('invalid_arguments', 'The patch must change the message or the due date.');
    if (args.patch.due_at !== undefined && ms(args.patch.due_at) <= ms(ctx.virtual_now)) fail('invalid_due_date', 'The due date must be later than now.');
    Object.assign(request, copy(args.patch));
    touch(ctx, request, 'updated', 'Changed: ' + fields.join(', '));
    return {id: request.id};
  },
  'vouchfile.request.cancel'(ctx, data, args) {
    const request = find(data, 'requests', args.id, 'Request');
    if (request.status === 'uploaded') fail('letter_already_uploaded', 'The letter for request ' + request.id + ' is already uploaded; the request can no longer be cancelled.');
    openRequest(data, args.id);
    request.status = 'cancelled';
    touch(ctx, request, 'cancelled');
    return {id: request.id};
  },
  'vouchfile.request.remind'(ctx, data, args) {
    const request = openRequest(data, args.id);
    const next = views.nextReminderAt(request);
    if (ms(ctx.virtual_now) < ms(next)) {
      fail('reminder_rate_limited', 'Reminders are at least ' + REMINDER_INTERVAL_DAYS + ' days apart, counted from the request and from the last reminder. Next reminder possible at ' + next + '.');
    }
    request.reminders.push(ctx.virtual_now);
    touch(ctx, request, 'reminded');
    return {id: request.id, reminded_at: ctx.virtual_now, next_reminder_at: addDays(ctx.virtual_now, REMINDER_INTERVAL_DAYS)};
  },

  'vouchfile.programs.list'(ctx, data) {
    return {items: data.programs.map(p => views.program(ctx, data, p))};
  },
  'vouchfile.program.get'(ctx, data, args) {
    return {program: views.program(ctx, data, find(data, 'programs', args.id, 'Program'))};
  },
  'vouchfile.delivery.preview'(ctx, data, args) {
    return deliveries.preview(ctx, data, args);
  },
  'vouchfile.delivery.send'(ctx, data, args) {
    return deliveries.send(ctx, data, args);
  },
  'vouchfile.deliveries.list'(ctx, data, args) {
    return {items: copy(data.deliveries.filter(d => !args.program_id || d.program_id === args.program_id))};
  },
  'vouchfile.delivery.get'(ctx, data, args) {
    return {delivery: copy(find(data, 'deliveries', args.id, 'Delivery'))};
  },

  'vouchfile.outbound'(ctx, data, args) {
    const selected = data.notices.slice(args.offset ?? 0);
    return {total: data.notices.length, messages: selected.map(notice => notices.cloudEvent(data, notice))};
  },
  'vouchfile.help.get'() {
    return help.page();
  }
};

function handleTool(ctx, data, name, args) {
  const handler = handlers[name];
  // Core rejects undeclared tools before the App is called; this guards a direct call of the hook.
  if (!handler) fail('unknown_tool', 'Unknown Vouchfile operation.');
  const result = handler(ctx, data, args);
  return {data, result};
}

module.exports = {handleTool};
