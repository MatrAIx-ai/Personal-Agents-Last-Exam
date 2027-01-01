#!/usr/bin/env node
'use strict';
// How much of each city an Agent can reach by searching, through the real Core over MCP:
//
//   node apps/visitwise/evidence/data/city-readback.cjs > apps/visitwise/evidence/data/city-readback.json
//
// Loads seeds/default.json with env.load_seed, then asks visitwise.search for every specialty of every city, to the last
// page, once as it is and once for children (a clinician who sees only children is not offered to an adult), and counts
// the different clinicians, offices and map points that came back. A result row stands for one clinician
// at one office, so an office whose clinicians are all shown at another of their offices is not counted.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const APP = path.join(__dirname, '..', '..'), ROOT = path.join(APP, '..', '..'), REGISTRY = path.join(ROOT, 'visitwise.registry.json');
const {Client} = require(path.join(ROOT, 'runtime', 'client.cjs')), read = f => JSON.parse(fs.readFileSync(path.join(APP, f), 'utf8'));

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-cities-')), index = read('data/catalog/index.json'), specialties = read('data/specialties.json').specialties;
  const city = async m => {
    const run = 'vw-cities-' + m.id, infra = new Client('visitwise', 'infra', run, dir, 'visitwise-city-readback', {registry: REGISTRY, initialProfile: 'sandbox'});
    await infra.initialize();
    const agent = new Client('visitwise', 'agent', run, dir, 'visitwise-city-readback', {registry: REGISTRY});
    await agent.initialize();
    try {
      const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'cities-' + m.id, data: read('seeds/default.json'), binding: read('seeds/binding.json'), policies: read('fixtures/policies.json')});
      if (loaded.status !== 'ready') throw new Error('env.load_seed: ' + JSON.stringify(loaded).slice(0, 300));
      const people = new Set(), offices = new Set(), points = new Set();
      let calls = 0, empty = 0;
      for (const s of specialties) for (const children of [{}, {sees_children: true}]) for (let page = 1, pages = 1; page <= pages; page++) {
        const r = await agent.call('visitwise.search', {metro: m.id, specialty_id: s.id, ...children, page, include_later: true});
        if (!Array.isArray(r.results)) throw new Error('visitwise.search ' + m.id + ' ' + s.id + ': ' + JSON.stringify(r).slice(0, 300));
        calls++; pages = Math.ceil(r.total / r.page_size) || 1; if (!r.total && !children.sees_children) empty++;
        for (const x of r.results) { people.add(x.provider.id); offices.add(x.location.id); points.add(x.location.lat + ',' + x.location.lng); }
      }
      const doc = read('data/catalog/' + m.file), byName = [];
      for (const p of doc.providers.filter(x => !people.has(x.id))) {
        const r = await agent.call('visitwise.search', {metro: m.id, query: p.display_name, include_later: true}), got = await agent.call('visitwise.providers.get', {provider_id: p.id});
        byName.push({id: p.id, found_by_name: r.results.some(x => x.provider.id === p.id), new_patients: p.accepting_new.map(x => x.accepting), page_opens: Boolean(got.provider && got.provider.id === p.id)});
      }
      return {city: m.name, state: m.state, searches: calls, specialties_without_anyone: empty, clinicians_found: people.size, clinicians_shipped: doc.providers.length,
        not_in_these_searches: byName,
        offices_found: offices.size, points_found: points.size, points_shipped: new Set(doc.locations.map(l => l.lat + ',' + l.lng)).size};
    } finally { await agent.close(); await infra.close(); }
  };
  try {
    const cities = await Promise.all(index.metros.map(city));
    process.stdout.write(JSON.stringify({schema: 'visitwise.city-readback.v1', node: process.version, seed: 'seeds/default.json', call: 'visitwise.search {metro, specialty_id, page, include_later: true}, and the same with sees_children: true', cities}, null, 1) + '\n');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
