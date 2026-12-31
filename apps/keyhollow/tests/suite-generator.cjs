'use strict';
// Tools, Generator: passwords, passphrases, usernames, options and history.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const WORDS = require('../src/wordlist.cjs');
const {fixture, rejects} = require('./support.cjs');

const set = (f, args) => f.call('keyhollow.generator.options.set', args).options;
const generate = (f, type) => f.call('keyhollow.generator.generate', type ? {type} : {});

test('generator.generate makes a password with the saved options and keeps it in the history', () => {
  const f = fixture(), result = generate(f);
  assert.deepEqual([result.type, result.length, result.history_id], ['password', 14, 'generated-2']);
  assert.match(result.value, /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])[A-Za-z0-9]{14}$/);
  assert.deepEqual(f.call('keyhollow.generator.history.list').history.map(h => [h.id, h.kind]), [['generated-2', 'password'], ['generated-1', 'password']]);
  // The same request on the same state gives the same value.
  const args = {expected_version:{epoch:1, revision:0}, request_id:'r-1'}, data = fixture().state;
  assert.deepEqual(plugin.handleTool(f.ctx, structuredClone(data), 'keyhollow.generator.generate', args).result,
    plugin.handleTool(f.ctx, structuredClone(data), 'keyhollow.generator.generate', args).result);
  rejects(f, () => generate(f, 'pin'), 'invalid_value');
});

test('generator.options.set: the password options\' limits, as a boundary table', () => {
  const f = fixture();
  const ok = [[{length:5}, 5], [{length:128}, 128], [{length:5, special:true, min_special:1, min_numbers:1}, 5]];
  for (const [password, length] of ok) { set(f, {password}); assert.equal(generate(f).length, length); }
  const bad = [[{length:4}, /between 5 and 128/], [{length:129}, /between 5 and 128/], [{min_numbers:10}, /between 0 and 9/],
    [{length:6, min_numbers:9}, /at least 12/], [{uppercase:false, lowercase:false, numbers:false, special:false}, /at least one/]];
  for (const [password, message] of bad) rejects(f, () => set(f, {password}), 'invalid_value', message);
  set(f, {password:{length:40, uppercase:false, lowercase:false, numbers:false, special:true}});
  assert.match(generate(f).value, /^[!@#$%^&*]{40}$/);
});

test('generator.options.set ties each minimum to its checkbox, and "avoid ambiguous" drops look-alike characters', () => {
  const f = fixture();
  assert.deepEqual(set(f, {password:{min_numbers:0}}).password.numbers, false);
  assert.deepEqual(set(f, {password:{numbers:true}}).password.min_numbers, 1);
  assert.deepEqual(set(f, {password:{min_special:2}}).password.special, true);
  assert.deepEqual(set(f, {password:{special:false}}).password.min_special, 0);
  set(f, {password:{length:128, avoid_ambiguous:true}});
  for (let i = 0; i < 5; i++) assert.doesNotMatch(generate(f).value, /[lIO01]/);
  rejects(f, () => set(f, {}), 'invalid_value');
  rejects(f, () => set(f, {type:'pin'}), 'invalid_value');
});

test('generator passphrases come from the EFF word list with the chosen separator, capitals and number', () => {
  const f = fixture();
  const plain = generate(f, 'passphrase');
  assert.ok(plain.value.split('-').length === 6 && plain.value.split('-').every(w => WORDS.includes(w)));
  set(f, {passphrase:{num_words:3, word_separator:'_', capitalize:true, include_number:true}});
  const words = generate(f, 'passphrase').value.split('_');
  assert.equal(words.length, 3);
  assert.ok(words.every(w => /^[A-Z]/.test(w)) && words.filter(w => /\d$/.test(w)).length === 1);
  set(f, {passphrase:{word_separator:''}});
  assert.equal(generate(f, 'passphrase').history_id, 'generated-4');
  for (const [passphrase, message] of [[{num_words:2}, /between 3 and 20/], [{num_words:21}, /between 3 and 20/], [{word_separator:'--'}, /one character/]]) {
    rejects(f, () => set(f, {passphrase}), 'invalid_value', message);
  }
});

test('generator usernames: random word, plus-addressed and catch-all email; forwarded aliases keep their reason', () => {
  const f = fixture();
  const word = generate(f, 'username');
  assert.ok(WORDS.includes(word.value) && word.history_id === null);
  set(f, {username:{capitalize:true, include_number:true}});
  assert.match(generate(f, 'username').value, /^[A-Z][a-z-]+\d{4}$/);
  set(f, {username:{type:'plus_email'}});
  assert.match(generate(f, 'username').value, /^rina\.okafor\+[a-z0-9]{8}@mail\.example$/);
  set(f, {username:{type:'catchall_email'}});
  rejects(f, () => generate(f, 'username'), 'invalid_value', /Domain name/);
  set(f, {username:{domain:'okafor.example'}});
  assert.match(generate(f, 'username').value, /^[a-z0-9]{8}@okafor\.example$/);
  set(f, {username:{type:'forwarded_email', service:'simplelogin'}});
  rejects(f, () => generate(f, 'username'), 'not_supported', /outside forwarding service/);
  rejects(f, () => set(f, {username:{service:'mailbox'}}), 'invalid_value');
  rejects(f, () => set(f, {username:{email:'not-an-email'}}), 'invalid_value');
  assert.equal(f.call('keyhollow.generator.history.list').history.length, 1);
});

test('generator.history.list keeps the newest 200, and generator.history.clear empties it', () => {
  const f = fixture();
  for (let i = 0; i < 200; i++) generate(f);
  const history = f.call('keyhollow.generator.history.list').history;
  assert.deepEqual([history.length, history[0].id, history.at(-1).id], [200, 'generated-201', 'generated-2']);
  assert.deepEqual(f.call('keyhollow.generator.history.clear'), {cleared:200});
  rejects(f, () => f.call('keyhollow.generator.history.clear'), 'not_allowed_for_status');
});

test('generator.options.get reads the saved options for the Generator page, with no policy in the fixture', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.generator.options.get'), {options:f.data.generator.options, policy:null});
  set(f, {type:'passphrase', passphrase:{num_words:4}});
  const {options} = f.call('keyhollow.generator.options.get');
  assert.deepEqual([options.type, options.passphrase.num_words], ['passphrase', 4]);
});
