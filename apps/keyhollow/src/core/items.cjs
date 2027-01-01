'use strict';
// The vault item record: its five types and their fields, which fields are secret,
// how an item's content is built from tool input, its revisions and its password
// history. The vault, import, export, report and emergency areas all use these.
const {fail, copy} = require('../domain-utils.cjs');
const {MATCHES} = require('../domains.cjs');

const TYPES = ['login', 'card', 'identity', 'note', 'ssh_key'];
const TYPE_LABELS = {login:'Login', card:'Card', identity:'Identity', note:'Note', ssh_key:'SSH key'};
const BLOCK = {login:'login', card:'card', identity:'identity', note:null, ssh_key:'ssh_key'};
const KEYS = {
  login:['username', 'password', 'totp'],
  card:['cardholder_name', 'brand', 'number', 'exp_month', 'exp_year', 'code'],
  identity:['title', 'first_name', 'middle_name', 'last_name', 'address1', 'address2', 'address3', 'city', 'state', 'postal_code', 'country',
    'company', 'email', 'phone', 'ssn', 'username', 'passport_number', 'license_number'],
  ssh_key:['private_key', 'public_key', 'fingerprint']
};
const CARD_BRANDS = ['Visa', 'Mastercard', 'Amex', 'Discover', 'Diners Club', 'JCB', 'Maestro', 'UnionPay', 'RuPay', 'Other'];
const IDENTITY_TITLES = ['Mr', 'Mrs', 'Ms', 'Mx', 'Dr'];
const FIELD_TYPES = ['text', 'hidden', 'boolean', 'linked'];
// The item fields a "Linked" custom field may point at, per type, in the web vault's order.
const LINKABLE = {
  login:['username', 'password'],
  card:['cardholder_name', 'number', 'brand', 'exp_month', 'exp_year', 'code'],
  identity:['title', 'first_name', 'middle_name', 'full_name', 'last_name', 'username', 'company', 'ssn', 'passport_number', 'license_number',
    'email', 'phone', 'address1', 'address2', 'address3', 'city', 'state', 'postal_code', 'country']
};
// Values the web vault masks until shown; hidden custom fields and password history entries are masked too.
const SECRETS = ['login.password', 'login.totp', 'card.number', 'card.code', 'identity.ssn', 'identity.passport_number', 'ssh_key.private_key'];
// Secrets that "hide passwords" access levels keep back, as the server's viewPassword flag does.
const PASSWORD_LIKE = ['login.password', 'login.totp'];
const HISTORY_LIMIT = 5;

const blank = keys => Object.fromEntries(keys.map(k => [k, null]));
const text = (value, label, max = 10000) => {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || value.length > max) fail('invalid_value', label + ' must be text of at most ' + max + ' characters.');
  return value === '' ? null : value;
};
function checkUris(uris) {
  if (!Array.isArray(uris)) fail('invalid_value', 'Website (URI) entries are a list.');
  return uris.map((u, i) => {
    if (!u || typeof u.uri !== 'string' || !u.uri.trim()) fail('invalid_value', `Website (URI) ${i + 1} is empty.`);
    if (u.match !== undefined && u.match !== null && !MATCHES.includes(u.match)) fail('invalid_value', 'Match detection is one of ' + MATCHES.join(', ') + ', or null for Default.');
    return {uri:u.uri.trim(), match:u.match ?? null};
  });
}
function checkFields(type, fields) {
  if (!Array.isArray(fields)) fail('invalid_value', 'Custom fields are a list.');
  return fields.map(f => {
    if (!FIELD_TYPES.includes(f?.type)) fail('invalid_value', 'A custom field type is text, hidden, boolean or linked.');
    if (typeof f.name !== 'string' || !f.name.trim()) fail('invalid_value', 'Field label: Input is required.');
    if (f.type === 'linked') {
      if (!LINKABLE[type]) fail('invalid_value', 'Linked fields are offered only for logins, cards and identities.');
      if (!LINKABLE[type].includes(f.linked_id)) fail('invalid_value', 'A linked field points at one of ' + LINKABLE[type].join(', ') + '.');
      return {name:f.name, value:null, type:'linked', linked_id:f.linked_id};
    }
    if (f.type === 'boolean' && ![undefined, null, 'true', 'false'].includes(f.value)) fail('invalid_value', 'A checkbox field holds "true" or "false".');
    return {name:f.name, value:f.type === 'boolean' ? f.value ?? 'false' : text(f.value, 'Field ' + f.name), type:f.type, linked_id:null};
  });
}
// Builds a type block from tool input over a base block; `input` may be partial.
function buildBlock(type, base, input) {
  const block = {...copy(base)};
  for (const [key, value] of Object.entries(input || {})) {
    if (type === 'login' && key === 'uris') { block.uris = checkUris(value); continue; }
    if (type === 'login' && key === 'fido2_credentials') {
      // Passkeys come from a browser's authenticator; the web vault can only remove them.
      if (!Array.isArray(value) || value.some(c => !base.fido2_credentials.some(o => o.credential_id === c?.credential_id))) {
        fail('invalid_value', 'Passkeys cannot be created here; a passkey can only be removed.');
      }
      block.fido2_credentials = base.fido2_credentials.filter(o => value.some(c => c.credential_id === o.credential_id));
      continue;
    }
    if (!KEYS[type].includes(key)) fail('invalid_value', `A ${TYPE_LABELS[type].toLowerCase()} has no field ${key}.`);
    block[key] = text(value, key, key === 'private_key' ? 20000 : 1000);
  }
  if (type === 'card') {
    if (block.brand !== null && !CARD_BRANDS.includes(block.brand)) fail('invalid_value', 'Brand is one of ' + CARD_BRANDS.join(', ') + '.');
    if (block.exp_month !== null && !/^(1[0-2]|[1-9])$/.test(block.exp_month)) fail('invalid_value', 'Expiration month is 1 to 12.');
    if (block.exp_year !== null && !/^\d{4}$/.test(block.exp_year)) fail('invalid_value', 'Expiration year has four digits.');
    if (input?.number !== undefined && input.brand === undefined && block.number) block.brand = cardBrand(block.number) ?? block.brand;
  }
  if (type === 'identity' && block.title !== null && !IDENTITY_TITLES.includes(block.title)) fail('invalid_value', 'Title is one of ' + IDENTITY_TITLES.join(', ') + '.');
  return block;
}
// Typing a number sets the brand when the number's pattern matches, as in the card form.
function cardBrand(number) {
  const n = number.replace(/\D/g, '');
  if (/^3[47]/.test(n)) return 'Amex';
  if (/^4/.test(n)) return 'Visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(n)) return 'Mastercard';
  if (/^(6011|65|64[4-9])/.test(n)) return 'Discover';
  if (/^3(0[0-5]|[68])/.test(n)) return 'Diners Club';
  if (/^35/.test(n)) return 'JCB';
  return null;
}
const emptyBlock = type => type === 'login' ? {...blank(KEYS.login), uris:[], password_revision_date:null, fido2_credentials:[]} : blank(KEYS[type]);
const contentOf = item => copy({name:item.name, notes:item.notes, fields:item.fields, login:item.login, card:item.card, identity:item.identity, ssh_key:item.ssh_key});

// The paths whose values changed between two contents; a first revision lists every path with a value.
function changedPaths(before, after) {
  const paths = [];
  for (const key of ['name', 'notes', 'fields']) {
    if (before ? JSON.stringify(before[key]) !== JSON.stringify(after[key]) : ![null, undefined].includes(after[key]) && !(Array.isArray(after[key]) && !after[key].length)) paths.push(key);
  }
  for (const block of ['login', 'card', 'identity', 'ssh_key']) {
    const a = after[block], b = before?.[block];
    if (!a) continue;
    for (const key of Object.keys(a)) {
      if (key === 'password_revision_date') continue;
      const empty = v => v === null || (Array.isArray(v) && !v.length);
      if (before ? JSON.stringify(b?.[key]) !== JSON.stringify(a[key]) : !empty(a[key])) paths.push(block + '.' + key);
    }
  }
  return paths;
}
function addRevision(item, at, actorMemberId) {
  const last = item.revisions.at(-1), content = contentOf(item), changed = changedPaths(last ? last.content : null, content);
  item.revisions.push({number:(last?.number ?? 0) + 1, at, actor_member_id:actorMemberId, changed, content});
  return changed;
}
// Password history, as the web vault's cipher service keeps it on every save: the old
// password when it changes, and "name: value" for a hidden field that changes or goes,
// newest first and at most five.
function updateHistory(item, before, at) {
  const entries = [];
  if (item.type === 'login') {
    if (before.login.password && before.login.password !== item.login.password) {
      entries.push({password:before.login.password, last_used_date:at});
      item.login.password_revision_date = at;
    }
  }
  for (const old of before.fields.filter(f => f.type === 'hidden' && f.name && f.value)) {
    const now = item.fields.find(f => f.type === 'hidden' && f.name === old.name);
    if (!now || now.value !== old.value) entries.push({password:old.name + ': ' + old.value, last_used_date:at});
  }
  item.password_history = [...entries.reverse(), ...item.password_history].slice(0, HISTORY_LIMIT);
}

// Reads one secret path: a fixed path, "fields.N" for a hidden custom field, or "password_history.N".
function secretValue(item, path) {
  const [head, rest] = path.split('.');
  if (head === 'fields') { const f = item.fields[Number(rest)]; return f && f.type === 'hidden' && /^\d+$/.test(rest) ? f.value : undefined; }
  if (head === 'password_history') { const h = item.password_history[Number(rest)]; return h && /^\d+$/.test(rest) ? h.password : undefined; }
  if (!SECRETS.includes(path) || !item[head]) return undefined;
  return item[head][rest];
}
const secretPaths = item => [...SECRETS.filter(p => item[p.split('.')[0]] && secretValue(item, p)),
  ...item.fields.map((f, i) => f.type === 'hidden' && f.value ? 'fields.' + i : null).filter(Boolean),
  ...item.password_history.map((_, i) => 'password_history.' + i)];
const isPasswordLike = path => PASSWORD_LIKE.includes(path) || path.startsWith('fields.') || path.startsWith('password_history.');

const fullName = id => [id.title, id.first_name, id.middle_name, id.last_name].filter(Boolean).join(' ') || null;
function subtitle(item) {
  if (item.type === 'login') return item.login.username || item.login.fido2_credentials[0]?.user_name || null;
  if (item.type === 'card') {
    const n = item.card.number?.replace(/\s/g, ''), tail = n ? '*' + n.slice(item.card.brand === 'Amex' ? -5 : -4) : null;
    return [item.card.brand, tail].filter(Boolean).join(', ') || null;
  }
  if (item.type === 'identity') return [item.identity.first_name, item.identity.last_name].filter(Boolean).join(' ') || null;
  if (item.type === 'ssh_key') return item.ssh_key.fingerprint;
  return null;
}
// The vault search matches name, subtitle, login URIs, notes and item ID, and ignores accents and case.
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const searchText = item => fold([item.name, subtitle(item), ...(item.login?.uris.map(u => u.uri) || []), item.notes, item.id].filter(Boolean).join('\n'));

module.exports = {TYPES, TYPE_LABELS, BLOCK, KEYS, CARD_BRANDS, IDENTITY_TITLES, FIELD_TYPES, LINKABLE, SECRETS, HISTORY_LIMIT, checkFields,
  buildBlock, cardBrand, emptyBlock, contentOf, changedPaths, addRevision, updateHistory, secretValue, secretPaths, isPasswordLike, fullName,
  subtitle, fold, searchText};
