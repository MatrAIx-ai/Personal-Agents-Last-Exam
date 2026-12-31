#!/usr/bin/env node
'use strict';
// Shows that no household's street address is a real home: asks the U.S. Census Bureau's batch geocoder (the service the
// catalog's map points come from) for every address of the personas and prints the ones it can place. It should place none.
// Sends street, city, state and ZIP only, no names, in one request; the answer is kept in <raw>/visitwise-v3/users-addresses.csv.
// Not part of the build. Uses the network:  node tools/users/addresses.cjs [--raw <raw>]
const fs = require('node:fs');
const path = require('node:path');
const {everyone} = require('./build.cjs');
const {METROS} = require('../metros.cjs');

const args = process.argv.slice(2), raw = args.includes('--raw') ? path.resolve(args[args.indexOf('--raw') + 1]) : path.join(__dirname, '..', '..', '..', '..', '..', 'raw');
const state = Object.fromEntries(METROS.map(m => [m.id, m.state])), rows = [];
for (const p of everyone()) {
  rows.push([p.street, p.town, state[p.city], p.zip]);
  for (const a of p.actions) if (a.verb === 'address') rows.push([a.args[0], a.args[1], state[p.city], a.args[2]]);
}
(async () => {
  const body = new FormData();
  body.set('benchmark', 'Public_AR_Current');
  body.set('addressFile', new Blob([rows.map((r, i) => [i, ...r.map(x => '"' + x.replace(/"/g, '') + '"')].join(',')).join('\n') + '\n']), 'addresses.csv');
  const res = await fetch('https://geocoding.geo.census.gov/geocoder/locations/addressbatch', {method: 'POST', body});
  if (!res.ok) throw Error('The geocoder answered ' + res.status);
  const text = await res.text(), placed = text.split(/\r?\n/).filter(l => /","(Match|Tie)"/.test(l));
  fs.mkdirSync(path.join(raw, 'visitwise-v3'), {recursive: true});
  fs.writeFileSync(path.join(raw, 'visitwise-v3', 'users-addresses.csv'), text);
  for (const l of placed) console.log('REAL? ' + l);
  console.log(rows.length + ' addresses asked, ' + placed.length + ' placed');
  process.exitCode = placed.length ? 1 : 0;
})().catch(e => { console.error(e.message); process.exitCode = 1; });
