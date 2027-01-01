#!/usr/bin/env node
'use strict';
// Local step 3 of the v3 catalogue: map points for the candidates' offices from the U.S. Census Bureau's batch geocoder
// (TIGER/Line address ranges; public domain, no key). This step uses the network.
//
//   node tools/catalog-geocode.cjs [--raw <raw>] [--metros la,phoenix] [--dry]
//
// Sends street, city, state and ZIP only, never a name, 2,000 addresses a request, one request at a time with a pause,
// and keeps every answer in <raw>/visitwise-v3/geocode.json. Addresses already answered are not sent again, so
// tools/build-catalog.cjs rebuilds the same bytes from the cache.
const fs = require('node:fs');
const path = require('node:path');
const X = require('./catalog-extract.cjs');
const P = require('./catalog-pool.cjs');
const T = require('./catalog-text.cjs');

const URL_ = 'https://geocoding.geo.census.gov/geocoder/locations/addressbatch', BENCHMARK = 'Public_AR_Current', BATCH = 2000;
const cacheFile = raw => path.join(raw, 'visitwise-v3', 'geocode.json');
const load = raw => (fs.existsSync(cacheFile(raw)) ? JSON.parse(fs.readFileSync(cacheFile(raw), 'utf8')) : {source: URL_, benchmark: BENCHMARK, results: {}});
const save = (raw, c) => fs.writeFileSync(cacheFile(raw), JSON.stringify({...c, results: Object.fromEntries(Object.entries(c.results).sort((a, b) => (a[0] < b[0] ? -1 : 1)))}, null, 0).replace(/\},"/g, '},\n"') + '\n');
// How many of a specialty's order are sent: the quota and enough spares for offices without a match in the city.
const depth = slug => Math.ceil(P.QUOTA[slug] * 1.8) + 6;

function wanted(pool, metros) {
  const out = new Map();
  const add = p => { for (const r of p.rows) { const k = P.officeKey(r.a1, r.zip); if (!out.has(k)) out.set(k, {street: T.geocodeStreet(r.a1), city: r.city, state: r.state, zip: r.zip}); } };
  for (const [id, entry] of pool) {
    if (metros && !metros.includes(id)) continue;
    for (const [slug, list] of P.ranked(id, entry.people)) list.slice(0, depth(slug)).forEach(add);
    for (const {list} of P.second(id, entry)) list.forEach(add);
  }
  return out;
}
const q = s => '"' + String(s).replace(/"/g, '') + '"';
async function main(argv = process.argv.slice(2)) {
  const opt = k => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null), raw = opt('--raw') ? path.resolve(opt('--raw')) : X.DEFAULT_RAW;
  const cache = load(raw), want = wanted(P.loadPool(raw), opt('--metros') && opt('--metros').split(','));
  const todo = [...want].filter(([k]) => !cache.results[k]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  console.log(want.size + ' office addresses, ' + todo.length + ' to look up');
  if (argv.includes('--dry')) return;
  for (let i = 0; i < todo.length; i += BATCH) {
    const part = todo.slice(i, i + BATCH), body = new FormData();
    body.set('benchmark', BENCHMARK);
    body.set('addressFile', new Blob([part.map(([, a], n) => [n, q(a.street), q(a.city), a.state, a.zip].join(',')).join('\n') + '\n']), 'addresses.csv');
    const res = await fetch(URL_, {method: 'POST', body});
    if (!res.ok) throw new Error('geocoder answered ' + res.status);
    let n = 0;
    for (const line of (await res.text()).split(/\r?\n/)) {
      if (!line) continue;
      const v = X.csvLine(line), key = part[Number(v[0])][0];
      if (v[2] !== 'Match') { cache.results[key] = {match: v[2] || 'No_Match'}; continue; }
      const [lng, lat] = v[5].split(',').map(Number);
      cache.results[key] = {match: v[3], address: v[4], lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, tiger: v[6]};
      n++;
    }
    save(raw, cache);
    console.log('  ' + (i + part.length) + '/' + todo.length + ': ' + n + ' matched');
    await new Promise(r => setTimeout(r, 2000));
  }
}
module.exports = {load, depth, cacheFile};
if (require.main === module) main().catch(e => { console.error(e.stack); process.exit(1); });
