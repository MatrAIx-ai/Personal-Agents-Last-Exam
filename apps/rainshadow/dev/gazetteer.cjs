#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/gazetteer.cjs --towns DIR --zips FILE           write src/gazetteer.json
//   node dev/gazetteer.cjs --towns DIR --zips FILE --check   exit 1 if the committed file differs
//
// The towns and ZIP codes the place search knows, with their positions, so that a search finds the forecast point nearest
// to any of them. DIR is the unpacked npm package all-the-cities 3.1.0 (GeoNames cities of 1,000 people or more,
// CC BY 4.0, geonames.org) and FILE is data/zip_centroids.csv of the npm package us-zip-centroids 1.2.0 (the U.S. Census
// Bureau's ZIP Code Tabulation Areas Gazetteer, public domain). One line per town, the most populous first:
// name|state|latitude|longitude; one per ZIP code: code|latitude|longitude. Of towns of one name in one state the most
// populous is kept. Positions have three decimals (towns, about 100 metres) and two (ZIP codes, about a kilometre).
const fs = require('node:fs'), path = require('node:path');
const OUT = path.resolve(__dirname, '../src/gazetteer.json');
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };

function build(townsDir, zipFile) {
  const towns = new Map();
  for (const c of require(path.resolve(townsDir)).filter(c => c.country === 'US' && c.population >= 1000 && /^[A-Z]{2}$/.test(c.adminCode)).sort((a, b) => b.population - a.population || a.name.localeCompare(b.name, 'en'))) {
    const name = c.name.replace(/^New York City$/, 'New York').replace(/^Washington, D\.C\.$/, 'Washington').replace(/\|/g, ' '), key = name + '|' + c.adminCode;
    if (!towns.has(key)) towns.set(key, key + '|' + +c.loc.coordinates[1].toFixed(3) + '|' + +c.loc.coordinates[0].toFixed(3));
  }
  const zips = fs.readFileSync(zipFile, 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.replace(/"/g, '').split(',')).map(([z, lat, lon]) => z + '|' + +(+lat).toFixed(2) + '|' + +(+lon).toFixed(2));
  return JSON.stringify({
    sources: { towns: 'GeoNames, cities of 1,000 people or more (CC BY 4.0, geonames.org), through the npm package all-the-cities 3.1.0', zips: 'U.S. Census Bureau, ZIP Code Tabulation Areas Gazetteer (public domain), through the npm package us-zip-centroids 1.2.0' },
    towns: [...towns.values()].join('\n'), zips: zips.join('\n'),
  }) + '\n';
}

function main() {
  const towns = arg('--towns'), zips = arg('--zips');
  if (!towns || !zips) { console.error('Usage: node dev/gazetteer.cjs --towns DIR --zips FILE [--check]'); process.exit(2); }
  const text = build(towns, zips), d = JSON.parse(text), say = d.towns.split('\n').length + ' towns, ' + d.zips.split('\n').length + ' ZIP codes';
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('src/gazetteer.json differs from its sources'); process.exit(1); }
    console.log('src/gazetteer.json matches its sources (' + say + ').');
  } else { fs.writeFileSync(OUT, text); console.log('Wrote src/gazetteer.json (' + say + ', ' + text.length + ' bytes).'); }
}
main();
