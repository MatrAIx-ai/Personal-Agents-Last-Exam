'use strict';
// File formats for Import and Export: Bitwarden's JSON and CSV exports, Chrome's
// password CSV, and Bitwarden's password-protected JSON. Field names and numbers
// follow Bitwarden's export models, so a file the App writes opens in Bitwarden.
const crypto = require('node:crypto');
const {fail} = require('./domain-utils.cjs');

// Bitwarden's numeric enums: CipherType, FieldType, UriMatchStrategy and the LinkedId
// values (libs/common/src/vault/enums in bitwarden/clients).
const CIPHER_TYPES = {login:1, note:2, card:3, identity:4, ssh_key:5};
const FIELD_TYPES = {text:0, hidden:1, boolean:2, linked:3};
const MATCH = {domain:0, host:1, starts_with:2, exact:3, regex:4, never:5};
const LINKED = {
  login:{username:100, password:101},
  card:{cardholder_name:300, exp_month:301, exp_year:302, code:303, brand:304, number:305},
  identity:{title:400, middle_name:401, address1:402, address2:403, address3:404, city:405, state:406, postal_code:407, country:408,
    company:409, email:410, phone:411, ssn:412, username:413, passport_number:414, license_number:415, first_name:416, last_name:417, full_name:418}
};
const invert = map => Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k]));
const camel = s => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
const KEY_MAP = {login:['username', 'password', 'totp'], card:['cardholder_name', 'brand', 'number', 'exp_month', 'exp_year', 'code'],
  identity:['title', 'first_name', 'middle_name', 'last_name', 'address1', 'address2', 'address3', 'city', 'state', 'postal_code', 'country',
    'company', 'email', 'phone', 'ssn', 'username', 'passport_number', 'license_number']};

// One App item as an item of Bitwarden's JSON export.
function toBitwardenItem(item) {
  const out = {passwordHistory:item.password_history.length ? item.password_history.map(h => ({lastUsedDate:h.last_used_date, password:h.password})) : null,
    revisionDate:item.revision_date, creationDate:item.created_at, deletedDate:item.deleted_at, archivedDate:item.archived_at, id:item.id,
    organizationId:item.organization_id, folderId:item.folder_id, type:CIPHER_TYPES[item.type], reprompt:item.reprompt ? 1 : 0, name:item.name,
    notes:item.notes, favorite:item.favorite};
  if (item.fields.length) {
    out.fields = item.fields.map(f => ({name:f.name, value:f.value, type:FIELD_TYPES[f.type], linkedId:f.linked_id ? LINKED[item.type][f.linked_id] : null}));
  }
  if (item.type === 'login') {
    out.login = {fido2Credentials:[], uris:item.login.uris.map(u => ({match:u.match === null ? null : MATCH[u.match], uri:u.uri})),
      username:item.login.username, password:item.login.password, totp:item.login.totp, passwordRevisionDate:item.login.password_revision_date};
  }
  for (const block of ['card', 'identity']) if (item.type === block) out[block] = Object.fromEntries(KEY_MAP[block].map(k => [camel(k), item[block][k]]));
  if (item.type === 'note') out.secureNote = {type:0};
  if (item.type === 'ssh_key') out.sshKey = {privateKey:item.ssh_key.private_key, publicKey:item.ssh_key.public_key, keyFingerprint:item.ssh_key.fingerprint};
  out.collectionIds = item.organization_id ? [...item.collection_ids] : null;
  return out;
}
// One item of a Bitwarden JSON file as tool input for a new item, or a reason to skip it.
function fromBitwardenItem(raw) {
  const type = invert(CIPHER_TYPES)[raw?.type];
  if (!type) return {skip:'Item type ' + raw?.type + ' is not supported.'};
  const input = {type, name:typeof raw.name === 'string' && raw.name.trim() ? raw.name : '--', notes:raw.notes ?? null, favorite:!!raw.favorite,
    reprompt:raw.reprompt === 1, folder_ref:raw.folderId ?? null, collection_refs:raw.collectionIds ?? [],
    fields:(raw.fields || []).map(f => {
      const fieldType = invert(FIELD_TYPES)[f.type] ?? 'text';
      return {name:f.name || '--', value:f.value ?? null, type:fieldType, linked_id:fieldType === 'linked' ? invert(LINKED[type] || {})[f.linkedId] ?? null : null};
    })};
  const history = (raw.passwordHistory || []).filter(h => typeof h?.password === 'string' && h.password && Number.isFinite(Date.parse(h.lastUsedDate)));
  input.password_history = history.slice(0, 5).map(h => ({password:h.password, last_used_date:new Date(Date.parse(h.lastUsedDate)).toISOString()}));
  if (type === 'login') {
    const l = raw.login || {};
    input.login = {username:l.username ?? null, password:l.password ?? null, totp:l.totp ?? null,
      uris:(l.uris || []).filter(u => u?.uri).map(u => ({uri:u.uri, match:u.match === null || u.match === undefined ? null : invert(MATCH)[u.match] ?? null}))};
  }
  for (const block of ['card', 'identity']) {
    if (type === block) input[block] = Object.fromEntries(KEY_MAP[block].map(k => [k, raw[block]?.[camel(k)] ?? null]));
  }
  if (type === 'ssh_key') {
    const k = raw.sshKey || {};
    if (!k.privateKey || !k.publicKey || !k.keyFingerprint) return {skip:'The SSH key is incomplete.'};
    input.ssh_key = {private_key:k.privateKey, public_key:k.publicKey, fingerprint:k.keyFingerprint};
  }
  return {input};
}

// RFC 4180 CSV, as Bitwarden reads and writes it.
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const src = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (quoted) fail('invalid_value', 'Import error: a quoted CSV value is not closed.');
  if (field || row.length) { row.push(field); rows.push(row); }
  const lines = rows.filter(r => r.some(v => v.trim()));
  if (!lines.length) fail('invalid_value', 'Import error: the file is empty.');
  const header = lines[0].map(h => h.trim().toLowerCase());
  return lines.slice(1).map(r => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}
const csvValue = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCsv = (header, rows) => [header, ...rows.map(r => header.map(h => r[h]))].map(r => r.map(csvValue).join(',')).join('\n') + '\n';
// Custom fields in Bitwarden's CSV are "name: value" lines.
const fieldsToCsv = fields => fields.filter(f => f.type !== 'linked').map(f => f.name + ': ' + (f.value ?? '')).join('\n');
const csvToFields = text => String(text || '').split(/\r?\n/).filter(Boolean).map(line => {
  const at = line.indexOf(': ');
  return at < 0 ? {name:line, value:null, type:'text'} : {name:line.slice(0, at), value:line.slice(at + 2), type:'text'};
});

// Bitwarden's password-protected export: PBKDF2-SHA-256 over the file password, the key
// stretched by HKDF-Expand into an encryption key and a MAC key, and each value an
// EncString of type 2 (AES-256-CBC with HMAC-SHA-256), "2.iv|data|mac" in base64.
const hkdfExpand = (key, info) => crypto.createHmac('sha256', key).update(Buffer.concat([Buffer.from(info), Buffer.from([1])])).digest();
function fileKeys(password, salt, iterations) {
  const key = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  return {enc:hkdfExpand(key, 'enc'), mac:hkdfExpand(key, 'mac')};
}
function encString(plain, keys, iv) {
  const cipher = crypto.createCipheriv('aes-256-cbc', keys.enc, iv), data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const mac = crypto.createHmac('sha256', keys.mac).update(Buffer.concat([iv, data])).digest();
  return '2.' + iv.toString('base64') + '|' + data.toString('base64') + '|' + mac.toString('base64');
}
function decString(value, keys) {
  const match = /^2\.([^|]+)\|([^|]+)\|([^|]+)$/.exec(String(value));
  if (!match) return null;
  const [iv, data, mac] = match.slice(1).map(b => Buffer.from(b, 'base64'));
  const check = crypto.createHmac('sha256', keys.mac).update(Buffer.concat([iv, data])).digest();
  if (check.length !== mac.length || !crypto.timingSafeEqual(check, mac)) return null;
  const decipher = crypto.createDecipheriv('aes-256-cbc', keys.enc, iv);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
const EXPORT_ITERATIONS = 600000;
function protect(json, password, random) {
  const salt = random.bytes(16).toString('base64'), keys = fileKeys(password, salt, EXPORT_ITERATIONS);
  const guid = random.bytes(16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  return {encrypted:true, passwordProtected:true, salt, kdfType:0, kdfIterations:EXPORT_ITERATIONS, kdfMemory:null, kdfParallelism:null,
    encKeyValidation_DO_NOT_EDIT:encString(guid, keys, random.bytes(16)), data:encString(json, keys, random.bytes(16))};
}
function unprotect(file, password) {
  if (file.kdfType !== 0) fail('not_supported', 'Files protected with Argon2id cannot be read by the App; export again with PBKDF2.');
  if (!password) fail('invalid_value', 'This file is password-protected. Please enter the file password to import data.');
  const keys = fileKeys(password, file.salt, file.kdfIterations);
  if (decString(file.encKeyValidation_DO_NOT_EDIT, keys) === null) fail('invalid_value', 'The file password is not correct.');
  const json = decString(file.data, keys);
  if (json === null) fail('invalid_value', 'Import error: the encrypted data is damaged.');
  return json;
}
module.exports = {CIPHER_TYPES, FIELD_TYPES, MATCH, LINKED, toBitwardenItem, fromBitwardenItem, parseCsv, toCsv, fieldsToCsv, csvToFields,
  fileKeys, encString, decString, protect, unprotect, EXPORT_ITERATIONS};
