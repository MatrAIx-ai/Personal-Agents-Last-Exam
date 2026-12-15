'use strict';
// Author files. The hub checks an uploaded file against its digest and its declared type and keeps
// the description only: name, type, size and SHA-256. It stores no bytes and reads no content.
const crypto = require('node:crypto');
const {APP, FILE_TYPES, MAX_VERSIONS} = require('./constants.cjs');
const {fail, at, log, nextId, receipt, label} = require('./util.cjs');
const P = require('./program.cjs');
const rules = require('./rules.cjs');
const {mine} = require('./views.cjs');

const NAMES = {eposter: 'e-poster', thumbnail: 'thumbnail', slides: 'slides', recording: 'recorded talk'};
// The signature checks the platform runs on the files it stores, for the types a slot may take.
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function formatMatches(bytes, type) {
  if (type === 'application/pdf') {
    return bytes.length >= 20 && /^%PDF-[12]\.[0-9]/.test(bytes.toString('ascii', 0, 8)) && /%%EOF\s*$/.test(bytes.toString('ascii', Math.max(0, bytes.length - 1024)));
  }
  if (type === 'image/png') return bytes.length >= 33 && bytes.subarray(0, 8).equals(PNG_SIGNATURE) && bytes.toString('ascii', 12, 16) === 'IHDR';
  if (type === 'image/jpeg') return bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9;
  if (type === 'video/mp4') return bytes.length >= 16 && bytes.toString('ascii', 4, 8) === 'ftyp';
  return false;
}
// The bytes must be what the digest names, what the type says, and a type this slot takes.
function measure(file, kind, limit) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.base64)) fail('invalid_file', 'The file is not valid base64.');
  const bytes = Buffer.from(file.base64, 'base64');
  if (!bytes.length) fail('invalid_file', 'The file is empty.');
  if (bytes.length > limit) fail('too_large', `A file for this edition is at most ${limit} bytes; this one is ${bytes.length}.`);
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== file.sha256) fail('invalid_file', 'The bytes do not match sha256.');
  if (!FILE_TYPES[kind].includes(file.mime_type)) fail('invalid_file', `The ${NAMES[kind]} slot takes ${FILE_TYPES[kind].join(' or ')}, not ${file.mime_type}.`);
  if (!formatMatches(bytes, file.mime_type)) fail('invalid_file', `The bytes are not a ${file.mime_type} file.`);
  return bytes.length;
}
// The paper, its slot in the checklist and the stored record behind it, for a write that may still be refused.
function open(ctx, data, args) {
  const ix = P.index(data);
  const paper = P.need(ix.papers, args.paper_id, 'Paper');
  if (!mine(data, paper)) fail('not_author', `Only an author or the presenter of paper ${paper.number} can change its files.`);
  if (paper.status === 'withdrawn') fail('paper_withdrawn', `Paper ${paper.number} was withdrawn.`);
  const list = rules.checklist(ctx, data, ix, paper, true);
  const slot = list.slots.find(s => s.kind === args.kind);
  if (slot.requirement === 'not_accepted') fail('not_accepted_for_type', `${ix.editions.get(paper.edition_id).name} does not take a ${NAMES[args.kind]} for a ${paper.type} paper.`);
  if (slot.locked) fail('past_deadline', `The ${NAMES[args.kind]} slot of paper ${paper.number} locked at ${slot.deadline}.`);
  return {paper, slot, limit: list.max_file_bytes, record: data.deliverables.find(d => d.paper_id === paper.id && d.kind === args.kind)};
}

function handle(ctx, data, name, args) {
  const now = ctx.virtual_now;
  switch (name) {
    case `${APP}.deliverables.upload`: {
      const {paper, slot, limit, record: found} = open(ctx, data, args);
      const size = measure(args.file, args.kind, limit);
      if (slot.file && slot.file.sha256 === args.file.sha256) fail('duplicate_file', 'This file is already on file in this slot.');
      if (found && found.versions.length >= MAX_VERSIONS) fail('too_many_versions', `A slot keeps at most ${MAX_VERSIONS} versions.`);
      const record = found || {id: nextId(data.deliverables, 'file'), paper_id: paper.id, kind: args.kind, versions: []};
      if (!found) data.deliverables.push(record);
      const n = record.versions.length + 1;
      record.versions.push({n, filename: args.file.filename, mime_type: args.file.mime_type, size_bytes: size, sha256: args.file.sha256, uploaded_at: now, withdrawn_at: null});
      log(ctx, 'posterloft.deliverable.uploaded', {paper_id: paper.id, kind: args.kind, version: n});
      return {id: record.id, kind: args.kind, file_version: n, sha256: args.file.sha256, size_bytes: size, replaced: slot.file !== null,
        receipt_id: receipt(data, now, 'deliverable.uploaded', 'deliverable', record.id, `Uploaded ${args.file.filename} as the ${NAMES[args.kind]} of paper ${label(paper.number)}.`)};
    }
    case `${APP}.deliverables.withdraw`: {
      const {paper, slot, record} = open(ctx, data, args);
      if (!slot.file) fail('nothing_on_file', `The ${NAMES[args.kind]} slot of paper ${paper.number} has no file on file.`);
      record.versions.at(-1).withdrawn_at = now;
      return {id: record.id, kind: args.kind,
        receipt_id: receipt(data, now, 'deliverable.withdrawn', 'deliverable', record.id, `Withdrew the ${NAMES[args.kind]} of paper ${label(paper.number)}.`)};
    }
    default:
      return undefined;
  }
}
module.exports = {handle};
