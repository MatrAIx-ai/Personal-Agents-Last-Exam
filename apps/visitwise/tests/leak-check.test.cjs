'use strict';
// The leak check finds what it should find, and never passes when it has checked nothing. No local raw folder needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {checkSeeds, scanText, textTerms} = require('../tools/leak-check.cjs');

const T = {real: {names: new Set(['ana real']), reviewers: new Set(['mia k'])}};
const catalogs = [{file: 'data/catalog/x.json', data: {practices: [{id: 'p', name: 'Oak Clinic', phone: '(213) 867-5309'}], providers: [{id: 'd', display_name: 'Dr. Ana Real, MD'}]}}];
const seed = (over = {}) => ({file: 'seeds/users/la/a.json', data: {household: {patients: [{first_name: 'Tess', last_name: 'Made'}]}, account: {email: 'tess@example.com', phone: '(213) 555-0123'}, notices: [], ...over}});
const hits = (seeds, cats = catalogs, bindings = []) => { const out = []; checkSeeds(seeds, cats, bindings, T, (file, at, rule, term, why) => out.push(why)); return out; };

test('leak check: a clean account passes, and may repeat a practice\'s published phone', () => {
  assert.deepEqual(hits([seed({notices: [{id: 'n', text: 'Call (213) 867-5309 to reach the office.'}]})]), []);
});
test('leak check: a clinician\'s name, a reviewer label, a real phone or a real mail domain in an account is found', () => {
  const person = (first_name, last_name) => ({household: {patients: [{first_name, last_name}]}});
  assert.match(hits([seed(person('Ana', 'Real'))]).join(), /real clinician's name/);
  assert.match(hits([seed(person('Mia', 'Kade'))]).join(), /reviewer label/);
  assert.match(hits([seed({account: {phone: '(213) 867-5310'}})]).join(), /private phone/);
  assert.match(hits([seed({reviews: [{text: 'write to tess@gmail.com'}]})]).join(), /reserved domain/);
  assert.match(hits([seed()], catalogs, [{file: 'seeds/binding.json', data: {people: [{name: 'Ana Real'}]}}]).join(), /real clinician's name/);
});
test('leak check: a household name or a 555 number in the catalog is found', () => {
  assert.match(hits([seed()], [{file: 'data/catalog/x.json', data: {practices: [{name: 'Office of Tess Made', phone: '(213) 555-0123'}]}}]).join(), /public record.*reserved 555|reserved 555.*public record/);
});
test('leak check: eight words in a row of a saved text and a token are found', () => {
  const text = textTerms([{kind: 'review', text: 'she listened to all of my questions and never rushed us out'}]), out = [];
  const terms = {text, session: {terms: new Map([['abcd1234session', 'session parameter sid']])}};
  scanText('A patient said she listened to all of my questions and never rushed.', terms, rule => out.push(rule));
  scanText('id=abcd1234session', terms, rule => out.push(rule));
  assert.deepEqual(out, ['raw-text', 'session']);
});
test('leak check: an unknown option, a missing target or a missing raw folder fails instead of passing', () => {
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'leak-check.cjs'), ...args], {encoding: 'utf8'});
  for (const args of [['--check'], ['no-such-folder'], ['--raw', path.join(__dirname, 'no-such-raw')]]) {
    const r = run(...args);
    assert.equal(r.status, 2, args.join(' ') + ': ' + r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /hits: 0/);
  }
});
test('leak check: works under a user number without an account, as in a container', () => {
  const none = 'data:text/javascript,' + encodeURIComponent("import os from 'node:os'; const no = () => { throw Object.assign(new Error('no account'), {code: 'ERR_SYSTEM_ERROR'}); }; os.userInfo = no; os.homedir = no;");
  const r = spawnSync(process.execPath, ['--import', none, path.join(__dirname, '..', 'tools', 'leak-check.cjs'), '--raw', path.join(__dirname, 'no-such-raw')], {encoding: 'utf8'});
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /The check could not run/);
});
