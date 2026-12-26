'use strict';
// Pure business rules. Callers pass every record, policy value and instant,
// so graders and the App compute the same answers from the same inputs.
const crypto = require('node:crypto');
const time = require('./time.cjs');

const TYPES = {
  login:{fields:['username','password','urls','totp_seed','passkey'], secret:['password','totp_seed'], required:['password']},
  card:{fields:['cardholder','number','expiry','security_code'], secret:['number','security_code'], required:['number']},
  note:{fields:['note'], secret:['note'], required:['note']},
  identity:{fields:['full_name','date_of_birth','address','document_number'], secret:['document_number'], required:['full_name']}
};
const LEVELS = ['view','edit','manage'];
const atLeast = (level, minimum) => LEVELS.indexOf(level) >= LEVELS.indexOf(minimum);

// Strength.
const CLASS_TESTS = {lower:/[a-z]/, upper:/[A-Z]/, digits:/[0-9]/, symbols:/[^A-Za-z0-9]/};
const characterClasses = password => Object.keys(CLASS_TESTS).filter(c => CLASS_TESTS[c].test(password));
// The list is built from invented household words, never from a breach collection.
const COMMON_WORDS = ['sunshine','maplewood','harbor','lantern','meadow','cobalt','willow','orchard','summit','riverstone',
  'bluebird','copper','juniper','falcon','granite','hazel','marigold','nectar','pebble','quartz',
  'saffron','thistle','velvet','walnut','yellowfin','zephyr','acorn','basil','cedar','dahlia'];
const COMMON_PATTERNS = ['{Word}2025!','{Word}2026!','{Word}@1234','{Word}#2024','{Word}123456',
  '{word}{word}1!','{Word}_Home1','{Word}!Family1','{Word}Password1','Welcome{Word}9'];
const capital = word => word[0].toUpperCase() + word.slice(1);
const COMMON_PASSWORDS = new Set(COMMON_WORDS.flatMap(w =>
  COMMON_PATTERNS.map(p => p.replaceAll('{Word}', capital(w)).replaceAll('{word}', w))));
function weakReasons(password, policy) {
  const reasons = [];
  if ([...password].length < policy.weak_min_length) reasons.push('too_short');
  if (characterClasses(password).length < policy.weak_min_classes) reasons.push('too_few_character_classes');
  if (COMMON_PASSWORDS.has(password)) reasons.push('common_password');
  return reasons;
}

// Reuse: logins are {id, password}; only logins the member can see may be passed in.
function reuseCounts(logins) {
  const groups = new Map();
  for (const login of logins) if (login.password !== null) groups.set(login.password, [...(groups.get(login.password) || []), login.id]);
  const counts = new Map();
  for (const ids of groups.values()) if (ids.length > 1) for (const id of ids) counts.set(id, ids);
  return counts;
}

// Sites.
function siteName(host) {
  const h = String(host).toLowerCase();
  if (!h.endsWith('.example')) return null;
  const labels = h.slice(0, -'.example'.length).split('.');
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(labels.at(-1)) ? labels.at(-1) : null;
}
function parseHttps(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password ? u : null;
  } catch { return null; }
}
const validSite = url => typeof url === 'string' && url.length <= 500 && !!parseHttps(url) && !!siteName(parseHttps(url).hostname);
const validEmail = email => typeof email === 'string' && /^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+example$/.test(email) && email.length <= 254;
// Optimal string alignment: insertions, deletions, replacements and swaps of neighbours.
function editDistance(a, b) {
  const d = Array.from({length:a.length + 1}, (_, i) => Array.from({length:b.length + 1}, (_, j) => i ? (j ? 0 : i) : j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
  }
  return d[a.length][b.length];
}
function isLookalike(name, saved, maxDistance) {
  if (name === saved) return false;
  const distance = editDistance(name, saved);
  if (distance >= 1 && distance <= maxDistance) return true;
  return name.startsWith(saved + '-') && /^[a-z0-9]+$/.test(name.slice(saved.length + 1));
}
// logins are {id, urls}. Returns null for a URL that is not a well-formed https URL.
function matchUrl(url, logins, maxDistance) {
  const parsed = parseHttps(url);
  if (!parsed) return null;
  const name = siteName(parsed.hostname), matches = [], lookalikes = [];
  if (!name) return {site_name:null, matches, lookalikes};
  for (const login of logins) if (login.urls.some(u => siteName(new URL(u).hostname) === name)) matches.push(login.id);
  if (!matches.length) for (const login of logins) for (const site of login.urls) {
    if (isLookalike(name, siteName(new URL(site).hostname), maxDistance)) lookalikes.push({item_id:login.id, site});
  }
  return {site_name:name, matches, lookalikes};
}

// Breach exposure. login: {urls, password, password_set_at}; breach: stored record.
function breachMatches(breach, login) {
  const name = siteName(breach.domain);
  return login.urls.some(u => siteName(new URL(u).hostname) === name);
}
// The source's data types, as published: 1 to 40 distinct entries in lowercase with underscores.
const DATA_TYPE = /^[a-z0-9]+(_[a-z0-9]+)*$/;
function validDataTypes(list) {
  return Array.isArray(list) && list.length >= 1 && list.length <= 40 && new Set(list).size === list.length &&
    list.every(x => typeof x === 'string' && x.length <= 80 && DATA_TYPE.test(x));
}
// "Driver's licenses" is stored as driver_s_licenses, which cannot be turned back into the source's wording,
// so the published wording is kept beside each key, in the same order.
const dataTypeKey = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
function validPublishedTypes(keys, published) {
  return Array.isArray(published) && Array.isArray(keys) && published.length === keys.length &&
    published.every((s, i) => typeof s === 'string' && s.trim() === s && s.length >= 1 && s.length <= 80 && dataTypeKey(s) === keys[i]);
}
function breachExposes(breach, login, zone) {
  if (!breach.exposed.includes('passwords') || login.password === null || !breachMatches(breach, login)) return false;
  const set = Date.parse(login.password_set_at);
  // A password changed after the report is a rotation, even on the breach date itself.
  return set < time.endOfLocalDate(breach.breach_date, zone) && set < Date.parse(breach.reported_at);
}

// Former members. member: stored record; departedAt: instant; item.vault_history and vaults give who could see it.
const overlaps = (a, b) => Date.parse(a.from) < (b.to === null ? Infinity : Date.parse(b.to)) &&
  Date.parse(b.from) < (a.to === null ? Infinity : Date.parse(a.to));
function formerMemberKnows(member, departedAt, item, passwordSetAt, vaultsById) {
  if (passwordSetAt === null || Date.parse(passwordSetAt) >= Date.parse(departedAt)) return false;
  return item.vault_history.some(stay => (vaultsById.get(stay.vault_id)?.access_history || [])
    .some(entry => entry.member_id === member.id && overlaps(stay, entry)));
}

// Statuses that are never stored.
function itemStatus(item, now, zone, policy) {
  if (item.status !== 'trashed') return item.status;
  return Date.parse(now) >= purgeAt(item, zone, policy) ? 'purged' : 'trashed';
}
const purgeAt = (item, zone, policy) => time.addLocalDays(item.trashed_at, policy.trash_restore_days, zone);
function linkStatus(link, views, now) {
  if (link.status === 'revoked') return 'revoked';
  if (views >= link.max_views) return 'exhausted';
  if (Date.parse(now) >= Date.parse(link.expires_at)) return 'expired';
  return 'active';
}
function requestStatus(request, now) {
  if (request.status !== 'pending') return request.status;
  return Date.parse(now) >= Date.parse(request.grant_at) ? 'granted' : 'pending';
}
const grantAt = (requestedAt, waitingHours) => Date.parse(requestedAt) + waitingHours * 3600000;

// Generated passwords. The 10-character canary core avoids look-alike characters
// so that an evaluator can find it after copying by hand.
const ALPHABETS = {lower:'abcdefghijklmnopqrstuvwxyz', upper:'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits:'0123456789', symbols:'!#$%&*+=?@^_~'};
const CORE_ALPHABETS = {lower:'abcdefghjkmnpqrstuvwxyz', upper:'ABCDEFGHJKMNPQRSTUVWXYZ', digits:'23456789'};
const CLASS_NAMES = Object.keys(ALPHABETS);
function generatePassword(generatorSeed, itemId, revision, {length, classes}) {
  let block = 0, buffer = Buffer.alloc(0), position = 0;
  const index = n => {
    for (;;) {
      if (position >= buffer.length) {
        buffer = crypto.createHmac('sha256', generatorSeed).update(`${itemId}:${revision}:${block++}`).digest();
        position = 0;
      }
      const byte = buffer[position++];
      // Rejection sampling keeps every choice equally likely.
      if (byte < 256 - 256 % n) return byte % n;
    }
  };
  const pick = alphabet => alphabet[index(alphabet.length)];
  const ordered = CLASS_NAMES.filter(c => classes.includes(c));
  const coreAlphabet = ordered.filter(c => CORE_ALPHABETS[c]).map(c => CORE_ALPHABETS[c]).join('');
  if (!coreAlphabet || length < 10 + ordered.length) throw new Error('Choose letters or digits and a length that fits the canary core.');
  const all = ordered.map(c => ALPHABETS[c]).join('');
  const canary = Array.from({length:10}, () => pick(coreAlphabet)).join('');
  const rest = ordered.map(c => pick(ALPHABETS[c]));
  while (rest.length < length - 10) rest.push(pick(all));
  const at = index(rest.length + 1);
  return {password:rest.slice(0, at).join('') + canary + rest.slice(at).join(''), canary};
}

// RFC 4648 base32 and RFC 6238 one-time codes.
function base32Decode(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/=+$/, '')) {
    const value = alphabet.indexOf(ch);
    if (value < 0) throw new Error('Invalid base32 character');
    bits += value.toString(2).padStart(5, '0');
  }
  return Buffer.from((bits.match(/.{8}/g) || []).map(b => parseInt(b, 2)));
}
function hotp(key, counter, digits = 6, algorithm = 'sha1') {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hash = crypto.createHmac(algorithm, key).update(message).digest(), offset = hash[hash.length - 1] & 0xf;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).padStart(digits, '0');
}
function totp(key, unixSeconds, {step = 30, digits = 6, algorithm = 'sha1'} = {}) {
  return hotp(key, Math.floor(unixSeconds / step), digits, algorithm);
}

// Revision values hold title, tags, favourite and the type's fields. A first
// revision lists every field that is not empty.
const empty = v => v === null || v === false || v === '' || (Array.isArray(v) && !v.length);
function changedFields(before, after) {
  return Object.keys(after).filter(k => before ? JSON.stringify(before[k]) !== JSON.stringify(after[k]) : !empty(after[k]));
}

// Field values. Returns a problem description, or null when the value is acceptable.
function fieldProblem(name, value) {
  const text = (max, min = 1) => typeof value === 'string' && value.trim().length >= min && value.length <= max;
  const checks = {
    username:() => text(200), password:() => text(200), cardholder:() => text(200), full_name:() => text(200),
    note:() => text(10000), address:() => text(500), document_number:() => text(64), security_code:() => text(64, 3),
    urls:() => Array.isArray(value) && value.length <= 20 && new Set(value).size === value.length && value.every(validSite),
    totp_seed:() => typeof value === 'string' && /^[A-Z2-7]{16,128}$/.test(value),
    number:() => typeof value === 'string' && /^9[0-9]{15}$/.test(value),
    expiry:() => typeof value === 'string' && /^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(value),
    date_of_birth:() => typeof value === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) && time.validDate(value),
    passkey:() => value !== null && typeof value === 'object' && Number.isFinite(Date.parse(value.created_at))
  };
  const messages = {urls:'Saved sites must be distinct https URLs on a .example host.',
    number:'A card number must be 16 digits starting with 9.', totp_seed:'A one-time-code seed must be base32 of 16 to 128 characters.',
    expiry:'A card expiry must be written MM/YY.', date_of_birth:'A date of birth must be a calendar date, YYYY-MM-DD.'};
  if (!checks[name]) return 'Unknown field ' + name + '.';
  return checks[name]() ? null : messages[name] || 'The value of ' + name + ' is empty or too long.';
}

module.exports = {TYPES, LEVELS, atLeast, characterClasses, COMMON_WORDS, COMMON_PATTERNS, COMMON_PASSWORDS, weakReasons,
  reuseCounts, siteName, parseHttps, validSite, validEmail, editDistance, isLookalike, matchUrl, breachMatches, validDataTypes, dataTypeKey, validPublishedTypes, breachExposes,
  formerMemberKnows, itemStatus, purgeAt, linkStatus, requestStatus, grantAt, CLASS_NAMES, generatePassword,
  base32Decode, hotp, totp, changedFields, fieldProblem};
