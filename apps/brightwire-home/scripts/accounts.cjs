'use strict';
// Sign-in details for the shipped households. The README lists them; seeds keep only a salted hash.
const crypto = require('node:crypto');
const {hashPassword} = require('../src/account.cjs');

const WORDS = ['Maple', 'Harbor', 'Cedar', 'Lantern', 'Meadow', 'Copper', 'Willow', 'Summit', 'Pebble', 'Juniper', 'Falcon', 'Orchard', 'Granite', 'Breeze', 'Comet', 'Thistle', 'Ember', 'Lagoon', 'Saddle', 'Quartz', 'Aspen', 'Marlin', 'Clover', 'Tundra'];
const DOMAINS = ['example.com', 'example.net', 'example.org', 'mail.example', 'inbox.example'];

function digest(text) { return crypto.createHash('sha256').update(text).digest(); }
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');

function credentials(key, name) {
  const d = digest('brightwire-account:' + key);
  const email = slug(name) + '@' + DOMAINS[d[0] % DOMAINS.length];
  const password = WORDS[d[1] % WORDS.length] + '-' + WORDS[d[2] % WORDS.length].toLowerCase() + (10 + (d[3] % 90)) + '!';
  return {email, password};
}

function user(key, name, homeIds, access, createdAt) {
  const {email, password} = credentials(key, name);
  let salt, hash, n = 0;
  do { salt = digest(key + n++).toString('hex').slice(0, 12); hash = hashPassword(salt, password); } while (/\d{10}/.test(hash) || /\d{10}/.test(salt));
  return {user_id: 'user-' + key, email, name, salt, password_hash: hash, access, home_ids: homeIds, created_at: createdAt};
}

module.exports = {credentials, user};
