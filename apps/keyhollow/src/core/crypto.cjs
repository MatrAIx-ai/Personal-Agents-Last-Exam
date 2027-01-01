'use strict';
// Hashing, one-time codes, fingerprint phrases and SSH keys. The App holds no
// encryption keys, so a master password or Send password is kept only as a salted
// hash that can be checked, never recovered.
const crypto = require('node:crypto');
const WORDS = require('../wordlist.cjs');

// A fixed, modest cost keeps tests fast. The account's KDF settings are stored as
// the web vault shows them, but they do not change this hash, because nothing here
// derives an encryption key from it.
const HASH_ITERATIONS = 5000;
const hashSecret = (secret, salt) => crypto.pbkdf2Sync(String(secret), salt, HASH_ITERATIONS, 32, 'sha256').toString('base64');
function saltedHash(secret, random) {
  const salt = random.bytes(16).toString('base64');
  return {salt, hash:hashSecret(secret, salt)};
}
function verifySecret(secret, record) {
  if (typeof secret !== 'string' || !record) return false;
  const a = Buffer.from(hashSecret(secret, record.salt), 'base64'), b = Buffer.from(record.hash, 'base64');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Have I Been Pwned's Pwned Passwords range API works on upper-case SHA-1 hex.
const sha1Hex = text => crypto.createHash('sha1').update(String(text), 'utf8').digest('hex').toUpperCase();

// RFC 4648 base32 and RFC 6238 one-time codes.
function base32Encode(bytes) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', bits = [...bytes].map(b => b.toString(2).padStart(8, '0')).join('');
  return (bits.match(/.{1,5}/g) || []).map(c => alphabet[parseInt(c.padEnd(5, '0'), 2)]).join('');
}
function base32Decode(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', clean = String(text).replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase();
  if (!clean) return null;
  let bits = '';
  for (const ch of clean) {
    const value = alphabet.indexOf(ch);
    if (value < 0) return null;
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
function totp(key, unixSeconds, {period = 30, digits = 6, algorithm = 'sha1'} = {}) {
  return hotp(key, Math.floor(unixSeconds / period), digits, algorithm);
}
// The web vault accepts a bare base32 key or an otpauth:// URI in "Authenticator key".
function parseTotp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  let secret = value, digits = 6, period = 30, algorithm = 'sha1';
  if (/^otpauth:\/\//i.test(value.trim())) {
    let url;
    try { url = new URL(value.trim()); } catch { return null; }
    if (url.hostname.toLowerCase() !== 'totp') return null;
    secret = url.searchParams.get('secret') || '';
    digits = Number(url.searchParams.get('digits') || 6);
    period = Number(url.searchParams.get('period') || 30);
    algorithm = (url.searchParams.get('algorithm') || 'SHA1').toLowerCase();
    if (![6, 7, 8].includes(digits) || !Number.isInteger(period) || period < 1 || !['sha1', 'sha256', 'sha512'].includes(algorithm)) return null;
  }
  const key = base32Decode(secret);
  return key && key.length ? {key, digits, period, algorithm} : null;
}
function totpCode(value, instant) {
  const parsed = parseTotp(value);
  if (!parsed) return null;
  const seconds = Math.floor(Date.parse(instant) / 1000);
  return {code:totp(parsed.key, seconds, parsed), period:parsed.period, remaining:parsed.period - seconds % parsed.period};
}
// Codes from the step before and after count too, as a phone's clock may drift.
function totpMatches(value, instant, code) {
  const parsed = parseTotp(value);
  if (!parsed || typeof code !== 'string') return false;
  const seconds = Math.floor(Date.parse(instant) / 1000);
  return [-1, 0, 1].some(step => totp(parsed.key, seconds + step * parsed.period, parsed) === code.replace(/\s/g, ''));
}

// Random text from an alphabet, as the server makes recovery codes and API secrets.
const randomText = (random, length, alphabet) => Array.from({length}, () => random.pick(alphabet)).join('');
const digits = (random, length) => randomText(random, length, '0123456789');

// Five words from the EFF list, joined by hyphens, as the web vault shows fingerprint phrases.
function fingerprintPhrase(material) {
  let n = BigInt('0x' + crypto.createHash('sha256').update(material).digest('hex'));
  const words = [];
  for (let i = 0; i < 5; i++) { words.push(WORDS[Number(n % 7776n)]); n /= 7776n; }
  return words.join('-');
}

// An Ed25519 key pair in OpenSSH format, as the web vault's form generates for a new SSH key.
const PKCS8_ED25519 = Buffer.from('302e020100300506032b657004220420', 'hex');
const sshString = value => { const b = Buffer.from(value), len = Buffer.alloc(4); len.writeUInt32BE(b.length); return Buffer.concat([len, b]); };
function sshKeyFromSeed(seed, checkint) {
  const privateKey = crypto.createPrivateKey({key:Buffer.concat([PKCS8_ED25519, seed]), format:'der', type:'pkcs8'});
  const pub = crypto.createPublicKey(privateKey).export({format:'der', type:'spki'}).subarray(-32);
  const blob = Buffer.concat([sshString('ssh-ed25519'), sshString(pub)]);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(checkint >>> 0);
  let section = Buffer.concat([check, check, sshString('ssh-ed25519'), sshString(pub), sshString(Buffer.concat([seed, pub])), sshString('')]);
  const padding = Array.from({length:(8 - section.length % 8) % 8}, (_, i) => i + 1);
  section = Buffer.concat([section, Buffer.from(padding)]);
  const count = Buffer.alloc(4);
  count.writeUInt32BE(1);
  const body = Buffer.concat([Buffer.from('openssh-key-v1\0'), sshString('none'), sshString('none'), sshString(''), count, sshString(blob), sshString(section)]);
  const lines = body.toString('base64').match(/.{1,70}/g);
  return {
    private_key:'-----BEGIN OPENSSH PRIVATE KEY-----\n' + lines.join('\n') + '\n-----END OPENSSH PRIVATE KEY-----\n',
    public_key:'ssh-ed25519 ' + blob.toString('base64'),
    fingerprint:'SHA256:' + crypto.createHash('sha256').update(blob).digest('base64').replace(/=+$/, '')
  };
}
function generateSshKey(random) {
  return sshKeyFromSeed(random.bytes(32), random.bytes(4).readUInt32BE(0));
}

module.exports = {HASH_ITERATIONS, hashSecret, saltedHash, verifySecret, sha1Hex, base32Encode, base32Decode, hotp, totp, parseTotp, totpCode,
  totpMatches, randomText, digits, fingerprintPhrase, sshKeyFromSeed, generateSshKey};
