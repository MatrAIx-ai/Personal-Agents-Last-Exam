#!/usr/bin/env node
'use strict';
// The places of the ten standard cities that the App's own search finds, each with the forecast it opens.
//   node dev/places-check.cjs          write evidence/data/places.{json,md}
//   node dev/places-check.cjs --check  exit 1 if the committed files differ from a fresh run
//
// For every town (GeoNames, 1,000 people or more) and every ZIP code (U.S. Census Bureau) within 25 miles of a city's own
// forecast point: rainshadow.places.search with its name as a person would type it ("Yonkers, NY", "10701"), then
// rainshadow.forecast.daily for the forecast point of the first answer. It counts when the answer carries that very town or
// ZIP code, is a point of a forecast office of the App no more than 50 miles away and has a forecast at the default clock.
const fs = require('node:fs'), path = require('node:path');
const { fixture } = require('../tests/harness.cjs');
const { PEOPLE } = require('./accounts.cjs');

const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'evidence/data'), WITHIN = 25;
const rad = d => d * Math.PI / 180, miles = (a, b) => { const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2; return 2 * 3958.8 * Math.asin(Math.sqrt(h)); };

function check() {
  const clocks = JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets/full-window/clocks.json'), 'utf8')), seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets/full-window', clocks.default), 'utf8'));
  const app = fixture({ seed, now: clocks.clocks[clocks.default], binding: require('./build-fixture.cjs').binding }), lists = require('../src/gazetteer.json'), days = new Map(), cities = {};
  const towns = lists.towns.split('\n').map(l => { const [name, state, lat, lon] = l.split('|'); return { name, state, lat: +lat, lon: +lon }; }), zips = lists.zips.split('\n').map(l => { const [code, lat, lon] = l.split('|'); return { code, lat: +lat, lon: +lon }; });
  const forecast = id => { if (!days.has(id)) { const r = app.call('forecast.daily', { id, source_id: 'nws' }); days.set(id, r.rows.length); } return days.get(id); };
  for (const [slug, person] of Object.entries(PEOPLE)) {
    if (!person.office) continue;
    const main = seed.places.find(p => p.id === person.main), rows = [], missed = [];
    const ask = (query, by, at) => {
      const first = app.call('places.search', { query, limit: 5 }).places.find(p => p.match?.by === by && p.match.text === query);
      if (!first || first.match.distance_mi > 50 || !forecast(first.id)) { missed.push(query); return; }
      rows.push({ query, by, lat: at.lat, lon: at.lon, forecast_point: first.id, distance_mi: first.match.distance_mi, forecast_days: forecast(first.id) });
    };
    for (const t of towns) if (miles(t, main) <= WITHIN) ask(t.name + ', ' + t.state, 'town', t);
    for (const z of zips) if (miles(z, main) <= WITHIN) ask(z.code, 'zip_code', z);
    const points = {}; for (const r of rows) points[r.forecast_point] = (points[r.forecast_point] ?? 0) + 1;
    cities[slug] = { city: person.city + ', ' + person.state, main_point: person.main, towns: rows.filter(r => r.by === 'town').length, zip_codes: rows.filter(r => r.by === 'zip_code').length, distinct_positions: new Set(rows.map(r => r.lat + ',' + r.lon)).size, forecast_points: points, not_found: missed, places: rows.map(r => [r.query, r.lat, r.lon, r.forecast_point, r.distance_mi, r.forecast_days]) };
  }
  const json = { schema: 'rainshadow.places-check.v1', description: 'Towns and ZIP codes within ' + WITHIN + ' miles of each city\'s forecast point, searched by name in the App at the default seed\'s clock; each row is [what was typed, latitude, longitude, the forecast point that answers, miles to it, days of forecast].', seed: clocks.default, clock: clocks.clocks[clocks.default], cities };
  const n = v => v.toLocaleString('en-US'), row = l => '| ' + l.join(' | ') + ' |';
  const md = ['# The places of the ten cities', '', 'Written by `node dev/places-check.cjs`: every town and every ZIP code within ' + WITHIN + ' miles of a city\'s forecast point, typed into the App\'s search as a person would type it, at the default clock (' + json.clock + '). A place counts when the search answers with that very town or ZIP code and the forecast point it opens, at most 50 miles away, has a forecast. The rows are in `places.json`.', '',
    row(['City', 'Towns', 'ZIP codes', 'Places in all', 'Forecast points that answer', 'Not found', 'Some of them']), row(['---', '---:', '---:', '---:', '---:', '---:', '---']),
    ...Object.values(cities).map(c => row([c.city, n(c.towns), n(c.zip_codes), n(c.towns + c.zip_codes), Object.keys(c.forecast_points).length, c.not_found.length, c.places.filter((_, i) => i % Math.ceil(c.towns / 4) === 1 && i < c.towns).slice(0, 4).map(p => p[0]).join('; ')])), '',
    'A forecast exists at the 76 forecast points the offices write matrices for; a town between them shows the nearest one, by name and with its distance, as weather.gov shows the nearest grid square.', ''].join('\n');
  const text = '{\n' + Object.entries(json).filter(([k]) => k !== 'cities').map(([k, v]) => ' ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + ',\n "cities": {\n' + Object.entries(cities).map(([k, c]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify({ ...c, places: undefined }).slice(0, -1) + ', "places": [\n' + c.places.map(p => '   ' + JSON.stringify(p)).join(',\n') + '\n  ]}').join(',\n') + '\n }\n}\n';
  return { json, files: [['places.json', text], ['places.md', md]] };
}

module.exports = { check };
if (require.main === module) {
  const { json, files } = check();
  if (process.argv.includes('--check')) { const bad = files.filter(([f, t]) => fs.readFileSync(path.join(OUT, f), 'utf8') !== t).map(([f]) => f); if (bad.length) { console.error('differs from a fresh run: ' + bad.join(', ')); process.exit(1); } console.log('places.json and places.md match a fresh run.'); }
  else { for (const [f, t] of files) { JSON.parse(f.endsWith('.json') ? t : '0'); fs.writeFileSync(path.join(OUT, f), t); } console.log(Object.entries(json.cities).map(([k, c]) => k + ' ' + c.towns + '+' + c.zip_codes + ' (missed ' + c.not_found.length + ')').join(', ')); }
}
