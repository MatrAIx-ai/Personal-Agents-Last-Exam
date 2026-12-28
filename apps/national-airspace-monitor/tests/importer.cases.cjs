'use strict';
// Importer and generator checks, loaded by tests/business.test.cjs. They run from the package alone; the full
// rebuild check also runs when NAM_MATERIALS names the collected materials directory.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const B = require('../scripts/importer/backfill.cjs');
const S = require('../scripts/importer/snapshots.cjs');
const { closureScope, programScope } = require('../scripts/importer/derive.cjs');
const { period } = require('../src/util.cjs');
const config = require('../scripts/import-config.json');
const corpus = require('../dataset/corpus.json');

test('regeneration: nam-backfill with the recorded version and seed reproduces the delivered generated records byte for byte', () => {
  const real = corpus.advisories.filter(a => a.provenance.kind === 'real');
  const again = B.generate(real, { ...config.generator, fill: config.fill });
  const delivered = corpus.advisories.filter(a => a.provenance.kind === 'generated');
  assert.equal(again.length, delivered.length);
  assert.equal(JSON.stringify(again.sort((a, b) => a.advisory_id.localeCompare(b.advisory_id))), JSON.stringify(delivered.sort((a, b) => a.advisory_id.localeCompare(b.advisory_id))));
  assert.deepEqual(corpus.generation.repetition, B.repetition(delivered));
  assert.equal(corpus.generation.seed, config.generator.seed);
});

test('generated set: template repetition check, real templates, no overlap with collected days', () => {
  const gen = corpus.advisories.filter(a => a.provenance.kind === 'generated');
  const rep = B.repetition(gen);
  assert.equal(rep.exact_duplicates, 0);
  assert.ok(rep.top_masked_share <= config.limits.max_top_masked_share, JSON.stringify(rep));
  assert.ok(rep.distinct_masked_texts >= gen.length / 3, 'at least one distinct masked text for every three generated advisories');
  const realIds = new Set(corpus.advisories.filter(a => a.provenance.kind === 'real').map(a => a.advisory_id));
  for (const a of gen) assert.ok(realIds.has(a.provenance.template_advisory_id), 'template is a real advisory');
  const realDays = new Set(corpus.advisories.filter(a => a.provenance.kind === 'real').map(a => a.date));
  for (const a of gen) { assert.ok(!realDays.has(a.date)); assert.ok(a.date >= config.fill.from && a.date <= config.fill.to); }
  assert.ok(!gen.some(a => /GROUND STOP|CLSD|CLOSED|ATC ZERO/.test(a.title + ' ' + a.text)), 'no ground stop, closure or zero-capacity text');
  // Same input, other seed: different output (the seed matters), same size limits.
  const other = B.generate(corpus.advisories.filter(a => a.provenance.kind === 'real'), { ...config.generator, seed: 'other-seed', fill: config.fill });
  assert.notEqual(JSON.stringify(other.map(a => a.text)), JSON.stringify(gen.map(a => a.text)));
});

test('coverage: every day of the window is labelled real, generated fill or not collected', () => {
  const days = corpus.coverage.days;
  assert.equal(days[0].date, config.window.from);
  assert.equal(days.at(-1).date, config.window.to);
  assert.deepEqual([...new Set(days.map(d => d.status))].sort(), ['generated_fill', 'not_collected_yet', 'real']);
  assert.equal(days.filter(d => d.status === 'real').length, 16);
  for (const d of days) if (d.status === 'generated_fill') assert.equal(d.real_advisories, 0);
});

test('scope readers: NOTAM wording and ground stop titles', () => {
  assert.equal(closureScope('Closed TO NON SKED TRANSIENT GA ACFT EXC 24HR PPR 702-261-7775').code, 'general_aviation_only');
  assert.equal(closureScope('Closed TO V-22 VTOL').code, 'aircraft_type');
  assert.deepEqual(closureScope('!BOS 12/001 BOS AD AP CLSD'), { code: 'full', qualifier: null, applies_to_scheduled_airline: true, carrier: null });
  assert.equal(closureScope('Closed').code, 'full');
  assert.equal(programScope({ title: 'AAL SUBS ONLY CLT GROUND STOP' }).carrier, 'AAL');
  assert.equal(programScope({ title: 'CDM GROUND STOP' }).code, 'full');
});

test('advisory time parsing tolerates the real typos', () => {
  assert.deepEqual(period('02/1430 - 2/2100', '2026-12-02T14:00:00Z'), { start: '2026-12-02T14:30:00Z', end: '2026-12-02T21:00:00Z' });
  assert.deepEqual(period('25/1500 - 15/2300', '2026-11-25T14:00:00Z'), { start: '2026-11-25T15:00:00Z', end: '2026-11-25T23:00:00Z' });
  assert.deepEqual(period('30/2200 - 01/0400', '2026-11-30T21:00:00Z'), { start: '2026-11-30T22:00:00Z', end: '2026-12-01T04:00:00Z' });
  assert.deepEqual(period('24/0630 - ', '2026-11-24T06:25:00Z'), { start: '2026-11-24T06:30:00Z', end: null });
});

test('status feed XML reader (hand-made sample in the feed\'s element names)', () => {
  const xml = `<?xml version="1.0"?><AIRPORT_STATUS_INFORMATION><Update_Time>Sun Dec 27 15:00:00 2026 GMT</Update_Time>
<Delay_type><Name>Ground Stop Programs</Name><Ground_Stop_List><Program><ARPT>EWR</ARPT><Reason>thunderstorms</Reason><End_Time>11:30 am EST</End_Time></Program></Ground_Stop_List></Delay_type>
<Delay_type><Name>Ground Delay Programs</Name><Ground_Delay_List><Ground_Delay><ARPT>SFO</ARPT><Reason>low ceilings</Reason><Avg>1 hour and 5 minutes</Avg><Max>2 hours</Max></Ground_Delay></Ground_Delay_List></Delay_type>
<Delay_type><Name>General Arrival/Departure Delay Info</Name><Arrival_Departure_Delay_List><Delay><ARPT>ORD</ARPT><Reason>WX:Wind</Reason><Arrival_Departure Type="Arrival"><Min>16 minutes</Min><Max>30 minutes</Max><Trend>Increasing</Trend></Arrival_Departure></Delay></Arrival_Departure_Delay_List></Delay_type>
<Delay_type><Name>Airport Closures</Name><Airport_Closure_List><Airport><ARPT>BOS</ARPT><Reason>!BOS 12/101 BOS AD AP CLSD 2612272200-2612281100</Reason><Start>Dec 27 at 22:00 UTC.</Start><Reopen>Dec 28 at 11:00 UTC.</Reopen></Airport></Airport_Closure_List></Delay_type>
</AIRPORT_STATUS_INFORMATION>`;
  const c = S.fromXml('sample.xml', xml, []);
  assert.equal(c.captured_at, '2026-12-27T15:00:00Z');
  const by = t => c.entries.filter(e => e.type === t);
  assert.equal(by('ground_stop')[0].end, '2026-12-27T16:30:00Z');
  assert.deepEqual([by('ground_delay_program')[0].avg_delay_min, by('ground_delay_program')[0].max_delay_min], [65, 120]);
  assert.deepEqual([by('delay')[0].direction, by('delay')[0].min_delay_min, by('delay')[0].trend], ['arrival', 16, 'increasing']);
  assert.deepEqual([by('closure')[0].start, by('closure')[0].end], ['2026-12-27T22:00:00Z', '2026-12-28T11:00:00Z']);
  assert.throws(() => S.fromXml('x.xml', '<html></html>', []));
});

test('full rebuild from the collected materials is byte-identical (runs when NAM_MATERIALS is set)', { skip: !process.env.NAM_MATERIALS && 'NAM_MATERIALS not set' }, () => {
  const { build, serialize } = require('../scripts/import-corpus.cjs');
  assert.equal(serialize(build(path.resolve(process.env.NAM_MATERIALS))), fs.readFileSync(path.join(__dirname, '../dataset/corpus.json'), 'utf8'));
});

test('airport reference: matching rule, capture kept, disagreement over 0.05 degrees noted, unmatched stays empty', () => {
  const R = require('../scripts/importer/airportsdata.cjs');
  const rows = R.parseCsv('"icao","iata","name","city","subd","country","elevation","lat","lon","tz","lid"\n' +
    '"KSDL","SCF","Scottsdale Airport","Scottsdale","Arizona","US",1510,33.622881,-111.910531,"America/Phoenix","SDL"\n' +
    '"CYYZ","YYZ","Toronto Pearson International Airport","Mississauga","Ontario","CA",569,43.6772,-79.6306,"America/Toronto",""\n' +
    '"KXYZ","XYZ","Test ""Quoted"" Field","Here","Texas","US",1,30.1,-97.1,"America/Chicago","XYZ"\n');
  assert.equal(rows[2].name, 'Test "Quoted" Field');
  const pkg = { source: { package: 'airportsdata', version: 'test', license: 'MIT', retrieved: '2026-12-28' }, rows };
  const ref = R.extract(pkg, [{ code: 'SDL', canadian: false }, { code: 'SCF', canadian: false }, { code: 'YYZ', canadian: true }, { code: 'XYZ', canadian: false }]);
  assert.equal(ref.airports.SDL.record, 'KSDL');
  assert.equal(ref.airports.SCF, null, 'an IATA code is not an FAA identifier');
  assert.equal(ref.airports.YYZ.matched_by, 'icao_c_prefix');
  const warnings = [];
  const base = { name: null, advisory_name: null, country: null, lat: null, lon: null, coordinates_source: null };
  const out = R.apply([{ ...base, code: 'SCF' }, { ...base, code: 'SDL' }, { ...base, code: 'XYZ', name: 'Capture name', lat: 30.2, lon: -97.1, coordinates_source: { kind: 'status_capture' } }, { ...base, code: 'QQQ' }], ref, warnings);
  assert.deepEqual([out[0].lat, out[0].coordinates_source], [null, null]);
  assert.equal(out[1].coordinates_source.kind, 'reference_table');
  assert.deepEqual([out[2].lat, out[2].name, out[2].coordinates_source.kind, out[2].reference_check.over_threshold], [30.2, 'Capture name', 'status_capture', true]);
  assert.ok(warnings.some(w => /XYZ: status capture coordinates/.test(w)));
  assert.ok(warnings.some(w => /QQQ is not in the airport reference extract/.test(w)));
});
