'use strict';
// Maintainer script (not run by tests or the verifier). Writes data/real/venues.json: each NBA team's current home arena
// from Wikidata (CC0): its name, coordinates and Commons photograph (P18). The arena is the team's home-venue statement
// (P115) that has no end date. Wikidata does not link the Clippers to the Intuit Dome (their home since 2024), so for
// them the arena item is named here (LINKS) and the entry says so; everything else about it still comes from Wikidata.
// Cities and time zones are authored (CITY and TIME_ZONE below), because Wikidata's are not consistent enough for this;
// each entry marks which fields were authored.
// The raw answer is saved, unchanged, as wikidata-home-arenas.json in the folder that WIKIDATA_RAW names, and its SHA-256
// and time are printed, so that a record can name the answer it came from. The answer of 2026-12-12 was not kept.
// Usage, from the package directory (needs the network): WIKIDATA_RAW=<folder> node dev/import-venues.cjs
// The User-Agent contact comes from TALLYHORN_CONTACT when set.
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const raw = process.env.WIKIDATA_RAW;
if (!raw) throw new Error('Set WIKIDATA_RAW to the folder that keeps the raw Wikidata answer.');
const teams = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/real/teams.json'), 'utf8')).teams;
const QUERIED_ON = '2026-12-12';
const TIME_ZONE = {ATL: 'America/New_York', BOS: 'America/New_York', BKN: 'America/New_York', CHA: 'America/New_York', CLE: 'America/New_York',
  DET: 'America/Detroit', IND: 'America/Indiana/Indianapolis', MIA: 'America/New_York', NYK: 'America/New_York', ORL: 'America/New_York',
  PHI: 'America/New_York', TOR: 'America/Toronto', WAS: 'America/New_York', CHI: 'America/Chicago', DAL: 'America/Chicago', HOU: 'America/Chicago',
  MEM: 'America/Chicago', MIL: 'America/Chicago', MIN: 'America/Chicago', NOP: 'America/Chicago', OKC: 'America/Chicago', SAS: 'America/Chicago',
  DEN: 'America/Denver', UTA: 'America/Denver', PHX: 'America/Phoenix', GSW: 'America/Los_Angeles', LAC: 'America/Los_Angeles',
  LAL: 'America/Los_Angeles', POR: 'America/Los_Angeles', SAC: 'America/Los_Angeles'};
// The city each arena stands in (Wikidata's "located in" mixes cities, counties and states, so this is authored).
const CITY = {ATL: 'Atlanta', BOS: 'Boston', BKN: 'Brooklyn', CHA: 'Charlotte', CHI: 'Chicago', CLE: 'Cleveland', DAL: 'Dallas', DEN: 'Denver',
  DET: 'Detroit', GSW: 'San Francisco', HOU: 'Houston', IND: 'Indianapolis', LAC: 'Inglewood', LAL: 'Los Angeles', MEM: 'Memphis', MIA: 'Miami',
  MIL: 'Milwaukee', MIN: 'Minneapolis', NOP: 'New Orleans', NYK: 'New York', OKC: 'Oklahoma City', ORL: 'Orlando', PHI: 'Philadelphia', PHX: 'Phoenix',
  POR: 'Portland', SAC: 'Sacramento', SAS: 'San Antonio', TOR: 'Toronto', UTA: 'Salt Lake City', WAS: 'Washington'};
// The arena item for teams whose current home-venue statement is missing in Wikidata.
const LINKS = {LAC: 'Q54958436'};
// balldontlie's name for a team where Wikidata's label differs.
const ALIAS = {'LA Clippers': 'Los Angeles Clippers'};

const QUERY = `SELECT ?team ?teamLabel ?venue ?venueLabel ?coord ?img WHERE {
  { ?team wdt:P118 wd:Q155223; wdt:P31 wd:Q13393265; p:P115 ?st. ?st ps:P115 ?venue. FILTER NOT EXISTS { ?st pq:P582 ?end } }
  UNION { VALUES (?venue) { ${Object.values(LINKS).map(q => '(wd:' + q + ')').join(' ')} } }
  OPTIONAL { ?venue wdt:P625 ?coord. } OPTIONAL { ?venue wdt:P18 ?img. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }`;
const qid = uri => uri ? uri.replace(/^.*\/entity\//, '') : null;
const file = uri => uri ? decodeURIComponent(uri.replace(/^.*Special:FilePath\//, '')) : null;
(async () => {
  const url = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(QUERY);
  const res = await fetch(url, {headers: {'User-Agent': 'tallyhorn-data/1.0 (+' + (process.env.TALLYHORN_CONTACT || 'https://example.org') + ')',
    Accept: 'application/sparql-results+json'}});
  if (!res.ok) throw new Error('Wikidata answered ' + res.status);
  const answer = Buffer.from(await res.arrayBuffer()), kept = path.join(raw, 'wikidata-home-arenas.json');
  fs.writeFileSync(kept, answer, {flag: 'wx'}); // never over an earlier answer
  console.log(kept + ', read ' + new Date().toISOString() + ', SHA-256 ' + crypto.createHash('sha256').update(answer).digest('hex'));
  const rows = JSON.parse(answer.toString('utf8')).results.bindings;
  const venueOf = r => {
    const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(r.coord?.value || '');
    return {wikidata: qid(r.venue.value), name: r.venueLabel.value, lat: m ? Number(Number(m[2]).toFixed(4)) : null, lon: m ? Number(Number(m[1]).toFixed(4)) : null,
      commons_file: file(r.img?.value)};
  };
  const byTeam = new Map(), byVenue = new Map();
  for (const r of rows) {
    // Several photographs give several rows; the first is kept, so a rerun on the same answer is stable.
    if (!byVenue.has(qid(r.venue.value))) byVenue.set(qid(r.venue.value), venueOf(r));
    if (r.team && !byTeam.has(r.teamLabel.value)) byTeam.set(r.teamLabel.value, qid(r.venue.value));
  }
  const venues = teams.map(t => {
    const link = LINKS[t.abbreviation], id = link || byTeam.get(ALIAS[t.name] || t.name), v = id && byVenue.get(id);
    if (!v || /^Q\d+$/.test(v.name)) throw new Error('No named arena for ' + t.name);
    return {team_bdl_id: t.bdl_id, abbreviation: t.abbreviation, ...v, city: CITY[t.abbreviation], time_zone: TIME_ZONE[t.abbreviation],
      authored: link ? ['city', 'time_zone', 'team-to-arena link (Wikidata has no current home-venue statement)'] : ['city', 'time_zone']};
  });
  fs.writeFileSync(path.resolve(__dirname, '../data/real/venues.json'), JSON.stringify({source: 'Wikidata (CC0)', queried_on: QUERIED_ON,
    note: 'Arena names, coordinates and Commons photographs come from Wikidata; the fields listed in "authored" were written by hand.', venues}, null, 1) + '\n');
  console.log(venues.length + ' venues; links authored for: ' + Object.keys(LINKS).join(', '));
})().catch(e => {console.error(e.message); process.exit(1);});
