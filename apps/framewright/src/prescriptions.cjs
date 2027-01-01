'use strict';
// Workflow 3: the prescriptions saved on the account, one or more per wearer.
const crypto = require('node:crypto');
const c = require('./common.cjs');
const lenses = require('./lenses.cjs');
const {fail} = c;

const STATUS = {unverified:'Not verified yet', verified:'Verified with the prescriber', mismatch:'Does not match the prescriber\'s record'};
const quarter = n => Number.isInteger(n * 4), half = n => Number.isInteger(n * 2);
// A cylinder of zero is no cylinder.
const eye = e => ({sphere:e.sphere, cylinder:e.cylinder ? e.cylinder : null, axis:e.axis ?? null, add:e.add ?? null});
const pd = p => ({single:p?.single ?? null, right:p?.right ?? null, left:p?.left ?? null});
const prescriber = p => ({name:p.name, clinic:p.clinic ?? null, phone:p.phone ?? null});
const bad = message => fail('invalid_prescription', message + ' Nothing was saved.');

function checkEye(side, e) {
  if (!quarter(e.sphere)) bad(side + ' eye: the sphere goes in steps of 0.25.');
  if (e.cylinder !== null && !quarter(e.cylinder)) bad(side + ' eye: the cylinder goes in steps of 0.25.');
  if (e.cylinder !== null && e.axis === null) bad(side + ' eye: a cylinder needs an axis from 1 to 180.');
  if (e.axis !== null && (e.axis < 1 || e.axis > 180)) bad(side + ' eye: the axis is a whole number from 1 to 180.');
  if (e.cylinder === null && e.axis !== null) bad(side + ' eye: an axis needs a cylinder.');
  if (e.add !== null && (!quarter(e.add) || e.add < 0.75 || e.add > 4)) bad(side + ' eye: ADD goes from +0.75 to +4.00 in steps of 0.25.');
}
function checkPd(p) {
  const two = p.right !== null || p.left !== null;
  if (p.single !== null && two) bad('Give the pupillary distance as one number or as one per eye, not both.');
  if (two && (p.right === null || p.left === null)) bad('Two pupillary distance numbers need both a right and a left value.');
  if (p.single !== null && (!half(p.single) || p.single < 51 || p.single > 77)) bad('One pupillary distance number goes from 51 to 77 in steps of 0.5.');
  for (const v of [p.right, p.left]) if (v !== null && (!half(v) || v < 25.5 || v > 38.5)) bad('A pupillary distance number for one eye goes from 25.5 to 38.5 in steps of 0.5.');
}
const realDay = d => !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
function check(ctx, data, r) {
  if (!data.wearers.some(w => w.wearer_id === r.wearer_id)) fail('unknown_wearer', 'The account has no wearer ' + r.wearer_id + '. Its wearers are: ' + data.wearers.map(w => w.wearer_id + ' (' + w.name + ')').join(', ') + '.');
  checkEye('Right', r.right); checkEye('Left', r.left); checkPd(r.pd);
  const today = c.today(ctx, data);
  if (!realDay(r.issued_on) || !realDay(r.expires_on)) bad('The issue and expiry dates must be real calendar days.');
  if (r.issued_on > today) bad('The issue date ' + r.issued_on + ' is in the future.');
  if (r.expires_on <= r.issued_on) bad('The expiry date must be after the issue date.');
  if (r.expires_on < today) fail('prescription_expired', 'This prescription expired on ' + c.dayLabel(r.expires_on) + '. The store needs a prescription that is still valid. Nothing was saved.');
}
// ---- documents: the prescription as a file -------------------------------------------------------------------------------
// The bytes are checked before they are kept: canonical base64, the size limit, the SHA-256 the caller states, and the
// first bytes of the file against its MIME type. Nothing reads the document's content: verification is the store's
// step (an event), not a claim that the file was parsed.
const LIMIT = 512 * 1024;
const MAGIC = {'application/pdf':b => b.subarray(0, 5).toString('latin1') === '%PDF-', 'image/png':b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/jpeg':b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff};
function attach(ctx, r, d) {
  const no = why => fail('invalid_document', why + ' Nothing was saved.');
  if (r.documents.length >= 2) fail('too_many_documents', 'A prescription keeps two documents at most. Remove one first. Nothing was saved.');
  const bytes = Buffer.from(d.base64, 'base64'), sha = crypto.createHash('sha256').update(bytes).digest('hex');
  if (!bytes.length || bytes.toString('base64') !== d.base64) no('The document bytes are not valid base64.');
  if (bytes.length > LIMIT) no('The document is ' + Math.ceil(bytes.length / 1024) + ' KiB. The limit is 512 KiB.');
  if (sha !== d.sha256.toLowerCase()) no('The SHA-256 given does not match the document bytes.');
  if (!MAGIC[d.mime_type](bytes)) no('The bytes are not a ' + {'application/pdf':'PDF', 'image/png':'PNG', 'image/jpeg':'JPEG'}[d.mime_type] + ' file.');
  if (r.documents.some(x => x.sha256 === sha)) no('This document is already on the prescription.');
  let n = 1; while (r.documents.some(x => x.document_id === r.prescription_id + '-doc-' + n)) n++;
  r.documents.push({document_id:r.prescription_id + '-doc-' + n, filename:d.filename, mime_type:d.mime_type, sha256:sha, size_bytes:bytes.length, added_at:ctx.virtual_now, base64:d.base64});
}
const meta = ({base64, ...rest}) => rest;
function view(ctx, data, r) {
  const gone = lenses.expired(ctx, data, r);
  return {id:r.prescription_id, ...c.copy(r), documents:r.documents.map(meta), wearer_name:c.wearer(data, r.wearer_id).name, status_label:STATUS[r.status], expired:gone, expires_label:(gone ? 'Expired ' : 'Valid until ') + c.dayLabel(r.expires_on),
    summary:lenses.rxSummary(r), has_add:lenses.hasAdd(r), in_bag:data.cart.lines.filter(l => l.prescription && l.prescription.prescription_id === r.prescription_id).length};
}
const newestFirst = list => list.map((r, i) => [r, i]).sort((a, b) => c.parse(b[0].created_at) - c.parse(a[0].created_at) || b[1] - a[1]).map(([r]) => r);

function list(ctx, data, args) {
  if (args.wearer_id !== undefined && !data.wearers.some(w => w.wearer_id === args.wearer_id)) fail('unknown_wearer', 'The account has no wearer ' + args.wearer_id + '.');
  return {prescriptions:newestFirst(data.prescriptions.filter(r => args.wearer_id === undefined || r.wearer_id === args.wearer_id)).map(r => view(ctx, data, r)), wearers:c.copy(data.wearers)};
}
function get(ctx, data, args) {
  const r = c.prescription(data, args.id);
  return {prescription:view(ctx, data, r), files:args.include_documents ? r.documents.map(d => ({document_id:d.document_id, filename:d.filename, mime_type:d.mime_type, base64:d.base64, sha256:d.sha256})) : []};
}
function add(ctx, data, args) {
  const r = {prescription_id:c.nextId(data, 'rx', data.prescriptions, 'prescription_id'), wearer_id:args.wearer_id, right:eye(args.right), left:eye(args.left), prism:!!args.prism, pd:pd(args.pd), prescriber:prescriber(args.prescriber),
    issued_on:args.issued_on, expires_on:args.expires_on, status:'unverified', verification:null, documents:[], created_at:ctx.virtual_now, updated_at:ctx.virtual_now};
  check(ctx, data, r);
  if (args.document) attach(ctx, r, args.document);
  data.prescriptions.push(r);
  c.log(ctx, c.PREFIX + 'prescription_added', {record_id:r.prescription_id});
  return {id:r.prescription_id, outcome:'added', prescription:view(ctx, data, r)};
}
function update(ctx, data, args) {
  const r = c.prescription(data, args.id), before = JSON.stringify(r);
  const next = {...r, ...(args.wearer_id !== undefined ? {wearer_id:args.wearer_id} : {}), ...(args.right ? {right:eye(args.right)} : {}), ...(args.left ? {left:eye(args.left)} : {}), ...(args.prism !== undefined ? {prism:args.prism} : {}),
    ...(args.pd ? {pd:pd(args.pd)} : {}), ...(args.prescriber ? {prescriber:prescriber(args.prescriber)} : {}), ...(args.issued_on ? {issued_on:args.issued_on} : {}), ...(args.expires_on ? {expires_on:args.expires_on} : {}), documents:c.copy(r.documents)};
  if (args.remove_document_id !== undefined) {
    if (!next.documents.some(d => d.document_id === args.remove_document_id)) fail('not_found', 'Prescription ' + r.prescription_id + ' has no document ' + args.remove_document_id + '. Nothing was saved.');
    next.documents = next.documents.filter(d => d.document_id !== args.remove_document_id);
  }
  if (args.document) attach(ctx, next, args.document);
  if (JSON.stringify(next) === before) return {id:r.prescription_id, outcome:'unchanged', prescription:view(ctx, data, r)};
  check(ctx, data, next);
  // A pair in the bag that uses this prescription must still be allowed with the corrected values.
  for (const l of data.cart.lines) {
    if (!l.prescription || l.prescription.prescription_id !== r.prescription_id) continue;
    const p = lenses.rxProblem(ctx, data, c.frame(data, l.frame_id), l.lenses ? l.lenses.vision_need : null, next);
    if (p) fail(p.code, 'Bag line ' + l.line_id + ' uses this prescription and would no longer be allowed: ' + p.message + ' Nothing was saved.');
    if (l.lenses && l.lenses.thickness !== null && !lenses.thicknessFits(data, next, l.lenses.thickness))
      fail('lens_not_suitable', 'Bag line ' + l.line_id + ' uses this prescription with ' + lenses.THICKNESS[l.lenses.thickness][0].toLowerCase() + ', which would not suit the corrected values. Choose another thickness for that pair first. Nothing was saved.');
  }
  const values = k => JSON.stringify([k.right, k.left, k.prism, k.pd, k.issued_on, k.expires_on, k.wearer_id]);
  if (values(next) !== values(r)) {next.status = 'unverified'; next.verification = null;}
  next.updated_at = ctx.virtual_now;
  Object.assign(r, next);
  c.log(ctx, c.PREFIX + 'prescription_updated', {record_id:r.prescription_id});
  return {id:r.prescription_id, outcome:'updated', prescription:view(ctx, data, r)};
}
function remove(ctx, data, args) {
  const r = c.prescription(data, args.id), uses = l => l.prescription && l.prescription.prescription_id === r.prescription_id, used = data.cart.lines.filter(l => uses(l) && lenses.inBag(l));
  if (used.length) fail('prescription_in_use', 'Prescription ' + r.prescription_id + ' is chosen for ' + used.map(l => l.line_id).join(', ') + ' in the bag. To correct a value, edit the prescription (prescriptions.update). To remove it, choose another prescription for that pair, or remove the pair, first. Nothing was removed.');
  // A remake that is under way is made to this prescription when the glasses arrive, so it has to stay until then.
  const remake = data.returns.find(x => x.kind === 'remake' && x.prescription_id === r.prescription_id && x.status !== 'remade');
  if (remake) fail('prescription_in_use', 'Prescription ' + r.prescription_id + ' is the corrected prescription of return ' + remake.return_id + ', which is still under way. Nothing was removed.');
  data.prescriptions = data.prescriptions.filter(x => x.prescription_id !== r.prescription_id);
  for (const l of data.cart.lines) if (uses(l)) l.prescription = null;   // an unfinished pair that had chosen it asks for a prescription again
  // Orders keep their own copy of the values. The account's history remembers the ID, so that an event that names it
  // later is told the record was removed, not that it never existed.
  c.stampAccount(ctx, data, 'prescription_removed', r.prescription_id);
  c.log(ctx, c.PREFIX + 'prescription_removed', {record_id:r.prescription_id});
  return {id:r.prescription_id, outcome:'removed'};
}
module.exports = {list, get, add, update, remove, view, check, checkEye, checkPd, eye, pd, newestFirst};
