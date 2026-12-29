#!/usr/bin/env node
'use strict';
// Assembles the seed of one evaluation account from the delivered files: the account's own records
// (data/evaluation/accounts/) and the conference data of the editions it takes part in
// (data/evaluation/editions/, kept once however many accounts see an edition).
//
//   node dev/evaluation-seed.cjs --list                 the account names
//   node dev/evaluation-seed.cjs <account>              the seed, as JSON on standard output
//   node dev/evaluation-seed.cjs <account> --binding    the binding that goes with it
//
// A Task loads the seed and the binding through env.load_seed, as they are or cut down to the
// editions and the dates it needs. The seed is the account at the end of its history; the clock a
// Task sets decides which sessions are past and which cutoffs have closed.
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.resolve(__dirname, '..', 'data', 'evaluation');
const CONFERENCE_KEYS = ['editions', 'rooms', 'sessions', 'people', 'registrations', 'papers', 'presentations', 'policies', 'revisions', 'announcements'];
const ACCOUNT_KEYS = ['stars', 'acknowledged', 'deliverables', 'requests', 'calendar_entries', 'notices', 'activity'];
const read = rel => JSON.parse(fs.readFileSync(path.join(DIR, rel), 'utf8'));

// account: the content of an accounts/<name>.json file. editions: edition ID -> the content of its file.
function assemble(account, editions) {
  const seed = {account_id: account.account_id, owner_person_id: account.owner_person_id, editions: []};
  for (const name of CONFERENCE_KEYS.slice(1)) seed[name] = [];
  const people = new Map();
  for (const id of account.edition_ids) {
    const ed = editions[id];
    seed.editions.push(ed.edition);
    for (const name of CONFERENCE_KEYS.slice(1)) if (name !== 'people') seed[name].push(...ed[name]);
    for (const person of ed.people) people.set(person.id, person);
  }
  seed.people = [...people.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const name of ACCOUNT_KEYS) seed[name] = account[name];
  return structuredClone(seed);
}
const names = () => fs.readdirSync(path.join(DIR, 'accounts')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
const editionIds = () => fs.readdirSync(path.join(DIR, 'editions')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
const account = name => read(`accounts/${name}.json`);
const edition = id => read(`editions/${id}.json`);
function seedOf(name) {
  const record = account(name);
  return assemble(record, Object.fromEntries(record.edition_ids.map(id => [id, edition(id)])));
}
const bindingOf = name => read(`bindings/${name}.json`);

if (require.main === module) {
  const [name, flag] = process.argv.slice(2);
  if (name === '--list') console.log(names().join('\n'));
  else if (!names().includes(name)) { console.error(`usage: node dev/evaluation-seed.cjs <${names().join('|')}> [--binding]`); process.exit(2); }
  else process.stdout.write(JSON.stringify(flag === '--binding' ? bindingOf(name) : seedOf(name)) + '\n');
}

module.exports = {assemble, seedOf, bindingOf, names, editionIds, account, edition, read, DIR, CONFERENCE_KEYS, ACCOUNT_KEYS};
