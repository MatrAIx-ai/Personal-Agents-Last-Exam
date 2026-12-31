'use strict';
// Maintainer script (not run by tests or the verifier). Every player in Tallyhorn is authored for it, and none may share a name
// with a real NBA player. This reads the balldontlie player list (every NBA player since 1946, 7,500 or so names) from
// the local raw dump and writes dev/dataset/real-player-names.json: the hashes (personHash in dev/dataset/util.cjs, the
// first 16 hex digits of the SHA-256 of the normalized name) of the real players whose names the generator could form
// from its given-name and surname lists, so dev/dataset/league.cjs never picks one. No real name is written. It fails if
// any player of the smoke fixture has a real player's name.
// Usage, from the package directory: BALLDONTLIE_RAW=<folder> node dev/import-real-names.cjs
const fs = require('node:fs'), path = require('node:path');
const {FIRST, LAST, personHash} = require('./dataset/util.cjs');
const raw = process.env.BALLDONTLIE_RAW;
if (!raw) throw new Error('Set BALLDONTLIE_RAW to the folder holding players.json.');
const real = JSON.parse(fs.readFileSync(path.join(raw, 'players.json'), 'utf8')).map(p => (p.first_name + ' ' + p.last_name).trim());
const realHashes = new Set(real.map(personHash));
const fixture = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/minimal.json'), 'utf8')).players.map(p => p.name);
const clash = fixture.filter(n => realHashes.has(personHash(n)));
if (clash.length) throw new Error(clash.length + ' fixture players share a real NBA player\'s name: ' + clash.join(', '));
const formable = new Set(FIRST.flatMap(f => LAST.map(l => personHash(f + ' ' + l))));
const hashes = [...realHashes].filter(h => formable.has(h)).sort();
fs.writeFileSync(path.resolve(__dirname, 'dataset/real-player-names.json'), JSON.stringify({
  note: 'Hashes (personHash, dev/dataset/util.cjs) of real NBA players\' names that the authored name lists could form; the generator skips them. From the balldontlie player list, read 2026-12-12; no name is stored.',
  real_players_compared: real.length, hashes}, null, 1) + '\n');
console.log(real.length + ' real players compared; ' + hashes.length + ' formable real names hashed; fixture players clear: ' + fixture.length);
