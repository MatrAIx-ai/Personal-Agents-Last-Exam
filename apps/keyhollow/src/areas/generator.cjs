'use strict';
// Tools, Generator: passwords, passphrases from the EFF word list, and usernames,
// with the options saved as they change and a history of generated passwords and
// passphrases, as on the web vault's Generator page.
const {fail, copy} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const {validEmail} = require('../core/user.cjs');
const WORDS = require('../wordlist.cjs');
const {binding} = require('../core/policies.cjs');

// The character sets of Bitwarden's password generator. "Avoid ambiguous characters"
// leaves out l, I, O, 0 and 1.
const SETS = {lowercase:['abcdefghijkmnopqrstuvwxyz', 'l'], uppercase:['ABCDEFGHJKLMNPQRSTUVWXYZ', 'IO'], numbers:['23456789', '01'], special:['!@#$%^&*', '']};
const HISTORY_LIMIT = 200;
const USERNAME_TYPES = ['random_word', 'plus_email', 'catchall_email', 'forwarded_email'];
const FORWARDERS = ['addy_io', 'duckduckgo', 'fastmail', 'forward_email', 'firefox_relay', 'simplelogin'];
const LIMITS = {length:[5, 128], min_numbers:[0, 9], min_special:[0, 9], num_words:[3, 20]};
const ALNUM = 'abcdefghijklmnopqrstuvwxyz0123456789';

function inRange(name, value) {
  const [min, max] = LIMITS[name];
  if (!Number.isInteger(value) || value < min || value > max) fail('invalid_value', `Value must be between ${min} and ${max}.`);
}
function password(o, random) {
  const set = name => SETS[name][0] + (o.avoid_ambiguous ? '' : SETS[name][1]);
  // One of each chosen letter case and the minimum numbers and specials go in first;
  // the rest come from every chosen set, and the order is shuffled.
  const slots = [...(o.lowercase ? ['lowercase'] : []), ...(o.uppercase ? ['uppercase'] : []),
    ...Array(o.numbers ? o.min_numbers : 0).fill('numbers'), ...Array(o.special ? o.min_special : 0).fill('special')];
  const all = Object.keys(SETS).filter(k => o[k]).map(set).join('');
  while (slots.length < o.length) slots.push(null);
  return random.shuffle(slots).map(s => random.pick(s ? set(s) : all)).join('');
}
function passphrase(o, random) {
  const words = Array.from({length:o.num_words}, () => random.pick(WORDS)).map(w => o.capitalize ? w[0].toUpperCase() + w.slice(1) : w);
  if (o.include_number) { const at = random.int(words.length); words[at] += random.int(10); }
  return words.join(o.word_separator);
}
function username(o, random, data) {
  if (o.type === 'forwarded_email') {
    fail('not_supported', 'A forwarded email alias needs an account with an outside forwarding service, which the App does not reach.');
  }
  if (o.type === 'random_word') {
    const word = random.pick(WORDS);
    return (o.capitalize ? word[0].toUpperCase() + word.slice(1) : word) + (o.include_number ? String(random.int(10000)).padStart(4, '0') : '');
  }
  const tag = Array.from({length:8}, () => random.pick(ALNUM)).join('');
  if (o.type === 'plus_email') {
    const [local, domain] = (o.email || data.account.email).split('@');
    return `${local}+${tag}@${domain}`;
  }
  // "Website name" uses the item's website; on the Generator page there is none, so it falls back to random.
  if (!o.domain) fail('invalid_value', 'Domain name: Input is required.');
  return `${tag}@${o.domain}`;
}
function checkOptions(o) {
  if (!['password', 'passphrase', 'username'].includes(o.type)) fail('invalid_value', 'The generator type is password, passphrase or username.');
  const p = o.password;
  inRange('length', p.length); inRange('min_numbers', p.min_numbers); inRange('min_special', p.min_special);
  if (!Object.keys(SETS).some(k => p[k])) fail('invalid_value', 'Choose at least one of A-Z, a-z, 0-9 and !@#$%^&*.');
  const minimum = (p.lowercase ? 1 : 0) + (p.uppercase ? 1 : 0) + (p.numbers ? p.min_numbers : 0) + (p.special ? p.min_special : 0);
  if (p.length < minimum) fail('invalid_value', `The length must be at least ${minimum} to fit the minimums.`);
  inRange('num_words', o.passphrase.num_words);
  if ([...o.passphrase.word_separator].length > 1) fail('invalid_value', 'The word separator is at most one character.');
  const u = o.username;
  if (!USERNAME_TYPES.includes(u.type)) fail('invalid_value', 'Username types are ' + USERNAME_TYPES.join(', ') + '.');
  if (u.email !== null && !validEmail(u.email)) fail('invalid_value', 'Input is not an email address.');
  if (!['random', 'website'].includes(u.catchall_type)) fail('invalid_value', 'The catch-all type is random or website.');
  if (u.service !== null && !FORWARDERS.includes(u.service)) fail('invalid_value', 'Forwarding services are ' + FORWARDERS.join(', ') + '.');
}
const historyView = data => [...data.generator.history].reverse().map(h => ({...h}));
// Password generator policies bind everyone, owners included. Several combine as the web
// vault combines them: the largest minimums, every required character set, and the
// first organization's password type. The saved options are raised to meet them.
function generatorPolicy(data) {
  const rules = binding(data, 2).map(p => p.data);
  if (!rules.length) return null;
  const max = key => Math.max(0, ...rules.map(r => r[key] ?? 0)), any = key => rules.some(r => r[key]);
  return {password_type:rules.find(r => r.override_password_type)?.override_password_type ?? null, min_length:max('min_length'),
    min_numbers:max('min_numbers'), min_special:max('min_special'), uppercase:any('use_upper'), lowercase:any('use_lower'), numbers:any('use_numbers'),
    special:any('use_special'), min_words:max('min_number_words'), capitalize:any('capitalize'), include_number:any('include_number')};
}
function policyOptions(data) {
  const policy = generatorPolicy(data), options = copy(data.generator.options);
  if (!policy) return {options, type:null, policy};
  const p = options.password, q = options.passphrase;
  Object.assign(p, {uppercase:p.uppercase || policy.uppercase, lowercase:p.lowercase || policy.lowercase, min_numbers:Math.max(p.min_numbers, policy.min_numbers),
    min_special:Math.max(p.min_special, policy.min_special)});
  Object.assign(p, {numbers:p.numbers || policy.numbers || p.min_numbers > 0, special:p.special || policy.special || p.min_special > 0});
  const fit = (p.lowercase ? 1 : 0) + (p.uppercase ? 1 : 0) + (p.numbers ? p.min_numbers : 0) + (p.special ? p.min_special : 0);
  p.length = Math.max(p.length, policy.min_length, fit);
  Object.assign(q, {num_words:Math.max(q.num_words, policy.min_words), capitalize:q.capitalize || policy.capitalize, include_number:q.include_number || policy.include_number});
  return {options, type:policy.password_type, policy};
}

const READS = {
  // The Generator page shows the options as the generator uses them, and locks what a policy fixes.
  'keyhollow.generator.options.get'(ctx, data) {
    const {options, policy} = policyOptions(data);
    return {options, policy};
  },
  'keyhollow.generator.history.list'(ctx, data) {
    return {history:historyView(data)};
  }
};

const WRITES = {
  'keyhollow.generator.generate'(ctx, data, args) {
    const {options, type:forced} = policyOptions(data), asked = args.type ?? options.type;
    if (!['password', 'passphrase', 'username'].includes(asked)) fail('invalid_value', 'The generator type is password, passphrase or username.');
    // A policy that sets the password type leaves only that type beside "Username".
    const type = forced && asked !== 'username' ? forced : asked;
    const random = draw(data, 'generator');
    const value = type === 'password' ? password(options.password, random) : type === 'passphrase' ? passphrase(options.passphrase, random)
      : username(options.username, random, data);
    let id = null;
    // Only passwords and passphrases go into the history, at most 200 of them.
    if (type !== 'username') {
      id = nextId(data, 'generated');
      data.generator.history.push({id, value, kind:type, at:ctx.virtual_now});
      data.generator.history = data.generator.history.slice(-HISTORY_LIMIT);
    }
    return {type, value, length:[...value].length, history_id:id};
  },
  'keyhollow.generator.options.set'(ctx, data, args) {
    const next = copy(data.generator.options);
    if (args.type === undefined && !args.password && !args.passphrase && !args.username) fail('invalid_value', 'Give at least one option to change.');
    if (args.type !== undefined) next.type = args.type;
    Object.assign(next.passphrase, args.passphrase || {});
    Object.assign(next.username, args.username || {});
    const p = args.password || {};
    Object.assign(next.password, p);
    // Each minimum is tied to its checkbox: above 0 ticks it, 0 clears it, and ticking it restores 1.
    for (const [box, min] of [['numbers', 'min_numbers'], ['special', 'min_special']]) {
      if (p[min] !== undefined && p[box] === undefined) next.password[box] = p[min] > 0;
      else if (p[box] === true && p[min] === undefined && next.password[min] === 0) next.password[min] = 1;
      else if (p[box] === false && p[min] === undefined) next.password[min] = 0;
    }
    checkOptions(next);
    data.generator.options = next;
    return {options:copy(next)};
  },
  'keyhollow.generator.history.clear'(ctx, data) {
    const count = data.generator.history.length;
    if (!count) fail('not_allowed_for_status', 'There is nothing in the generator history to clear.');
    data.generator.history = [];
    return {cleared:count};
  }
};
function validate(data, bad, {unique, checked}) {
  checked(() => checkOptions(data.generator.options), 'Generator options');
  unique(data.generator.history, 'generator history entry');
  const h = data.generator.history;
  if (h.some((e, i) => i && Date.parse(e.at) < Date.parse(h[i - 1].at))) bad('The generator history is out of time order.');
}
module.exports = {READS, WRITES, SETS, password, passphrase, username, checkOptions, FORWARDERS, USERNAME_TYPES, validate};
