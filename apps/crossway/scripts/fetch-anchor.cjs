#!/usr/bin/env node
'use strict';
// Real anchor data for the seeds: passenger-car crossings at the MTA Bridges
// and Tunnels plazas in New York City, from the New York State open data
// portal (data.ny.gov, dataset ebfx-2m7v, "MTA Bridges and Tunnels Hourly
// Crossings: Beginning 2019"), published under the OPEN-NY Terms of Use.
//
//   daily   car crossings per day, E-ZPass and Tolls by Mail, all ten MTA
//           plazas together, from 2025-01-01 to the last day published.
//   hourly  car crossings per hour of each day in the four full weeks
//           2026-10-19 (a Monday) to 2026-11-15 (a Sunday).
//
// No account, plate or person is in the data: it counts vehicles. The
// generator (scripts/generate-seed.cjs) reads only the committed file
// fixtures/anchor/mta-car-crossings.json, so `generate-seed.cjs --check`
// needs no network. This script needs the network and rewrites that file:
//   node scripts/fetch-anchor.cjs
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const OUT = 'fixtures/anchor/mta-car-crossings.json';
const DATASET = 'https://data.ny.gov/resource/ebfx-2m7v.json';
const DAILY = {from: '2025-01-01', to: '2026-12-31'};
const HOURLY = {from: '2026-10-19', to: '2026-11-15'};

const query = params => DATASET + '?' + new URLSearchParams({...params, $limit: '50000'}).toString();
async function get(url) {
  const r = await fetch(url, {headers: {'User-Agent': 'crossway-anchor/1.0'}});
  if (!r.ok) throw Error(`${r.status} from ${url}`);
  return r.json();
}

(async () => {
  const dailyUrl = query({$select: 'date,payment_method,sum(traffic_count) as n',
    $where: `vehicle_class_category='Car' and date between '${DAILY.from}' and '${DAILY.to}'`, $group: 'date,payment_method', $order: 'date,payment_method'});
  const hourlyUrl = query({$select: 'date,hour,sum(traffic_count) as n',
    $where: `vehicle_class_category='Car' and date between '${HOURLY.from}' and '${HOURLY.to}'`, $group: 'date,hour', $order: 'date,hour'});
  const [daily, hourly] = [await get(dailyUrl), await get(hourlyUrl)];
  const days = new Map();
  for (const r of daily) {
    const date = r.date.slice(0, 10), row = days.get(date) || {date, ezpass: 0, tolls_by_mail: 0};
    if (r.payment_method === 'E-ZPass') row.ezpass += Number(r.n); else if (r.payment_method === 'Tolls by Mail') row.tolls_by_mail += Number(r.n);
    else throw Error(`Unknown payment method ${r.payment_method}`);
    days.set(date, row);
  }
  const out = {
    source: {
      title: 'MTA Bridges and Tunnels Hourly Crossings: Beginning 2019',
      publisher: 'Metropolitan Transportation Authority, on the New York State open data portal',
      dataset_url: 'https://data.ny.gov/Transportation/MTA-Bridges-and-Tunnels-Hourly-Crossings-Beginning/ebfx-2m7v',
      api: DATASET,
      queries: {daily: dailyUrl, hourly: hourlyUrl},
      license: 'OPEN-NY Terms of Use',
      license_url: 'https://data.ny.gov/download/77gx-ii52/application/pdf',
      collected_at: new Date().toISOString().slice(0, 19) + 'Z',
      what: 'Vehicle crossings counted at the ten MTA Bridges and Tunnels toll plazas (Verrazzano-Narrows, Throgs Neck, Bronx-Whitestone, Robert F. Kennedy (two plazas), Queens Midtown, Hugh L. Carey, Henry Hudson, Marine Parkway, Cross Bay), passenger cars only (vehicle_class_category Car), all plazas and directions together. An hour h counts crossings from h:00 to h:59 local time.',
    },
    daily: [...days.values()],
    hourly: hourly.map(r => ({date: r.date.slice(0, 10), hour: Number(r.hour), cars: Number(r.n)})),
  };
  fs.mkdirSync(path.dirname(path.join(root, OUT)), {recursive: true});
  // One row per line, so the file reads as a table and diffs by row.
  const rows = list => '[\n' + list.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n ]';
  const text = '{\n "source": ' + JSON.stringify(out.source, null, 2).replace(/\n/g, '\n ') + ',\n "daily": ' + rows(out.daily) + ',\n "hourly": ' + rows(out.hourly) + '\n}\n';
  JSON.parse(text);
  fs.writeFileSync(path.join(root, OUT), text);
  console.log(`Wrote ${OUT}: ${out.daily.length} days (${out.daily[0].date} to ${out.daily.at(-1).date}), ${out.hourly.length} hours.`);
})().catch(e => { console.error(e.stack || e.message); process.exitCode = 1; });
