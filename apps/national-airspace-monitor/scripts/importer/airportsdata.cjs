'use strict';
// Airport reference table: the airportsdata package (PyPI, MIT), used for coordinates, official names and time zones
// of airports the status capture does not place. The importer reads an unpacked copy of the package (the wheel is a
// zip file: unpack it with any zip tool) and keeps only the rows for airports the corpus names, in
// dataset/reference/airportsdata-extract.json, so later rebuilds and --check need no network and no package.
//
// Matching: an airport of the corpus is a three-letter FAA location identifier (U.S. airports) or the last three
// letters of a Canadian ICAO code (YYZ for CYYZ). A U.S. code matches the row whose lid field equals it; a Canadian
// code matches the row whose ICAO code is C plus the code. No other match is tried (an IATA code can differ from the
// FAA identifier, as SCF and SDL for Scottsdale), so an airport without such a row stays without coordinates.
const fs = require('node:fs'), path = require('node:path');
const { sha256 } = require('../../src/util.cjs');

const PACKAGE = 'airportsdata';
const EXTRACT = path.join(__dirname, '../../dataset/reference/airportsdata-extract.json');
const LICENSE_COPY = path.join(__dirname, '../../dataset/reference/airportsdata-LICENSE.txt');

function parseCsv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (ch === '"') quoted = false; else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(field); field = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// dir: the unpacked wheel (holds airportsdata/airports.csv and airportsdata-<version>.dist-info/).
function readPackage(dir, retrieved) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retrieved || '')) throw Error('Give the retrieval date of the package with --airports-retrieved YYYY-MM-DD.');
  const csvFile = path.join(dir, PACKAGE, 'airports.csv');
  const info = fs.readdirSync(dir).find(n => /^airportsdata-.+\.dist-info$/.test(n));
  if (!fs.existsSync(csvFile) || !info) throw Error(`${dir} is not an unpacked ${PACKAGE} wheel (airportsdata/airports.csv and the dist-info folder are needed).`);
  const meta = fs.readFileSync(path.join(dir, info, 'METADATA'), 'utf8');
  const field = k => ((new RegExp('^' + k + ': (.+)$', 'm')).exec(meta) || [])[1] || null;
  if (field('Name') !== PACKAGE) throw Error(`METADATA names ${field('Name')}, not ${PACKAGE}.`);
  const licenseFile = ['licenses/LICENSE', 'LICENSE'].map(f => path.join(dir, info, f)).find(f => fs.existsSync(f));
  const csv = fs.readFileSync(csvFile, 'utf8');
  return {
    source: { package: PACKAGE, version: field('Version'), license: field('License-Expression') || field('License'), retrieved,
      index: 'https://pypi.org/project/airportsdata/', repository: 'https://github.com/mborsetti/airportsdata',
      data_note: 'Airport reference points; the package states that entries are reviewed against national AIPs, ARINC or IATA, and that accuracy is not guaranteed.',
      airports_csv_sha256: sha256(csv) },
    license_text: licenseFile ? fs.readFileSync(licenseFile, 'utf8') : null,
    rows: parseCsv(csv)
  };
}

function matchRow(rows, code, canadian) {
  if (canadian) return { row: rows.find(r => r.icao === 'C' + code) || null, matched_by: 'icao_c_prefix' };
  return { row: rows.find(r => r.lid === code && r.country === 'US') || null, matched_by: 'faa_lid' };
}

// Builds the extract for the given airports ([{ code, canadian }]).
function extract(pkg, airports) {
  const out = {};
  for (const { code, canadian } of airports) {
    const { row, matched_by } = matchRow(pkg.rows, code, canadian);
    out[code] = row ? { record: row.icao, matched_by, iata: row.iata || null, lid: row.lid || null, name: row.name, city: row.city, subdivision: row.subd, country: row.country,
      lat: Number(row.lat), lon: Number(row.lon), tz: row.tz || null } : null;
  }
  return { schema: 'nam.airport-reference.v1', source: pkg.source, airports: out };
}

function writeExtract(pkg, ref) {
  fs.mkdirSync(path.dirname(EXTRACT), { recursive: true });
  fs.writeFileSync(EXTRACT, JSON.stringify(ref, null, 1) + '\n');
  if (pkg.license_text) fs.writeFileSync(LICENSE_COPY, `License of the ${PACKAGE} package, version ${pkg.source.version}, whose rows are copied into airportsdata-extract.json.\n\n` + pkg.license_text);
}
const loadExtract = () => fs.existsSync(EXTRACT) ? JSON.parse(fs.readFileSync(EXTRACT, 'utf8')) : null;

module.exports = { PACKAGE, EXTRACT, parseCsv, readPackage, extract, writeExtract, loadExtract, matchRow };

// Adds reference data to the catalog built from the records. Status capture coordinates and names are kept where
// present; the reference fills the rest and is compared with the capture where both exist.
const MAX_DELTA_DEG = 0.05;
function apply(airports, ref, warnings, forCode) {
  const out = [];
  for (const a of airports) {
    const known = ref && Object.prototype.hasOwnProperty.call(ref.airports, a.code);
    if (ref && !known) warnings.push(`airport ${a.code} is not in the airport reference extract; rerun the importer with --airports to look it up.`);
    const r = known ? ref.airports[a.code] : null;
    const src = r ? { kind: 'reference_table', package: ref.source.package, version: ref.source.version, license: ref.source.license, retrieved: ref.source.retrieved,
      record: r.record, matched_by: r.matched_by } : null;
    const fromCapture = a.lat !== null && a.lon !== null;
    let check = null;
    if (fromCapture && r) {
      const delta = Math.max(Math.abs(a.lat - r.lat), Math.abs(a.lon - r.lon));
      check = { reference_lat: r.lat, reference_lon: r.lon, max_delta_deg: Number(delta.toFixed(6)), over_threshold: delta > MAX_DELTA_DEG };
      if (check.over_threshold) warnings.push(`airport ${a.code}: status capture coordinates (${a.lat}, ${a.lon}) differ from ${ref.source.package} (${r.lat}, ${r.lon}) by ${check.max_delta_deg} degrees; the capture is kept.`);
    }
    out.push({ code: a.code, name: a.name || (r ? r.name : null), name_source: a.name ? 'status_capture' : r ? 'reference_table' : null, advisory_name: a.advisory_name,
      country: a.country || (r ? r.country : null), city: r ? r.city : null, subdivision: r ? r.subdivision : null,
      lat: fromCapture ? a.lat : r ? r.lat : null, lon: fromCapture ? a.lon : r ? r.lon : null,
      coordinates_source: fromCapture ? a.coordinates_source : src, reference_check: check,
      tz: r ? r.tz : null, tz_source: r && r.tz ? src : null, reference_source: src });
  }
  return out;
}
module.exports.apply = apply;
module.exports.MAX_DELTA_DEG = MAX_DELTA_DEG;
