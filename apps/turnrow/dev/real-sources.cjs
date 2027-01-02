'use strict';
// The real sources behind data/real/ (written by dev/import-real-events.cjs) and their terms, read on READ_ON. Shared by
// the importer, dev/build-dataset.cjs, dev/build-fixtures.cjs and dev/coverage-report.cjs. Facts only: dates, times,
// titles, teams, venue names and addresses, and section names read off three freely licensed seating charts. No text,
// picture or price is copied from these pages.
const READ_ON = '2026-12-14';

// ---- Sources (contribution/dataset.json and data/evaluation/dataset.json list each one) ----
const SOURCES = [
  {source_id: 'dfl', kind: 'collected', description: 'Hertha BSC home games in the 2. Bundesliga (dates, kick-off times, opponents, matchday) from the DFL\'s official '
    + 'schedule pages on bundesliga.com: the matchday pages of 2024-25 and 2025-26 and Hertha BSC\'s club page for 2026-27, read ' + READ_ON + '. Facts only. '
    + 'robots.txt (read ' + READ_ON + ') does not disallow these pages.',
  uri: 'https://www.bundesliga.com/de/2bundesliga/clubs/hertha-bsc', license: 'Facts only (dates, times, teams); no text or picture reproduced', usage: 'permitted',
  collection: {method: 'bundesliga.com matchday and club pages, embedded match data (plannedKickOff, teams), then dev/import-real-events.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'openfootball', kind: 'collected', description: 'openfootball football.json, 2. Bundesliga 2024-25 and 2025-26 (de.2): used to find which matchdays Hertha BSC played at home and to '
    + 'cross-check each DFL date and opponent. CC0 1.0 (https://github.com/openfootball/football.json/blob/master/LICENSE.md, read ' + READ_ON + ').',
  uri: 'https://github.com/openfootball/football.json', license: 'CC0-1.0', usage: 'permitted',
  collection: {method: 'raw.githubusercontent.com JSON, then dev/import-real-events.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'olympiastadion-berlin', kind: 'collected', description: 'Events at the Olympiastadion Berlin other than Hertha BSC league games (cup finals, internationals, '
    + 'NFL, athletics, concerts): date from the stadium\'s own "Termine" list and start time from each event page on olympiastadion.berlin, as archived by the '
    + 'Internet Archive (each capture URL and timestamp is in data/real/events.json), read ' + READ_ON + '; the concerts already announced for 2027 (U2, the '
    + 'Backstreet Boys, Lollapalooza Berlin) from the stadium\'s live events page https://olympiastadion.berlin/de/termine/, read once on ' + READ_ON + ' (robots.txt '
    + 'disallows nothing there; no archived capture holds them yet). Each event\'s source_url is the capture whose "Termine" list names it: that list runs along '
    + 'every event page, so it is often another event\'s page; the event\'s own page is in facts.event_page. Facts only.',
  uri: 'https://olympiastadion.berlin/de/events_de/', license: 'Facts only (dates, times, titles); no text or picture reproduced', usage: 'permitted',
  collection: {method: 'Wayback Machine captures (web.archive.org/web/<timestamp>id_/...), then dev/import-real-events.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'waldbuehne-berlin', kind: 'collected', description: 'Concerts at the Waldbühne Berlin (date, start time, artist) from the venue\'s own "Programm & Tickets" page on '
    + 'waldbuehne-berlin.de, as archived by the Internet Archive (each capture URL and timestamp is in data/real/events.json); the venue address from the same '
    + 'page\'s schema.org data; read ' + READ_ON + '. Facts only.',
  uri: 'https://www.waldbuehne-berlin.de/programm-und-tickets/', license: 'Facts only (dates, times, titles); no text or picture reproduced', usage: 'permitted',
  collection: {method: 'Wayback Machine captures, then dev/import-real-events.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'volksoper-wien', kind: 'collected', description: 'Performances in the main house of the Volksoper Wien (date, start time, the end time where the page gives one, and the work, whose genre is read from its one-line description; the description itself is not kept) from the '
    + 'house\'s own schedule pages on volksoper.at (the 2024-25, 2025-26 and 2026-27 season pages and the June 2025 and September, November and December 2026 month pages), as archived by '
    + 'the Internet Archive (each capture URL and timestamp is in data/real/events.json). Only performances whose location is "Volksoper" are kept (not the foyers, '
    + 'the Kasino or other stages). volksoper.at\'s robots.txt (read ' + READ_ON + ') disallows nothing for any user agent, and its llms.txt welcomes automated readers; its '
    + 'Impressum and AGB (read ' + READ_ON + ') say nothing about reusing schedule data, and AGB section 10 prohibits commercial ticket resale without the house\'s permission. '
    + 'Facts only.',
  uri: 'https://www.volksoper.at/spielplan/', license: 'Facts only (dates, times, titles); no text or picture reproduced', usage: 'permitted',
  collection: {method: 'Wayback Machine captures, then dev/import-real-events.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'wikipedia-facts', kind: 'collected', description: 'The date of the DFB-Pokal final 2027 (29 May 2027, Olympiastadion Berlin), from de.wikipedia "DFB-Pokal 2026/27" '
    + '(revision 273027069, read ' + READ_ON + '). Facts only; the kick-off is not yet announced and is marked provisional.',
  uri: 'https://de.wikipedia.org/w/index.php?title=DFB-Pokal_2026/27&oldid=273027069', license: 'Facts only (a date); no text reproduced', usage: 'permitted',
  collection: {method: 'read by hand, recorded in dev/import-real-events.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'wikidata', kind: 'collected', description: 'Venue facts (name, coordinates, street address, capacity) for the Olympiastadion Berlin (Q151374), the Waldbühne '
    + '(Q644028) and the Volksoper Wien (Q694747). CC0 1.0 (https://www.wikidata.org/wiki/Wikidata:Licensing, read ' + READ_ON + ').',
  uri: 'https://www.wikidata.org/wiki/Wikidata:Licensing', license: 'CC0-1.0', usage: 'permitted',
  collection: {method: 'Wikidata API wbgetentities, then dev/import-real-events.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'commons-charts', kind: 'collected', description: 'Section names (and, for the Volksoper, the row numbers) read off three seating charts on Wikimedia Commons, each '
    + 'under its own free licence (data/real/sections.json names the file, author, licence and date). The Olympiastadion plan is a 2012 photograph of a plan '
    + 'displayed at the stadium, accepted under freedom of panorama (§ 59 UrhG). Licences read ' + READ_ON + '.',
  uri: 'https://commons.wikimedia.org/wiki/Commons:Licensing', license: 'CC BY-SA 3.0 / CC BY-SA 2.0 (per file)', usage: 'permitted',
  collection: {method: 'read off the chart by hand and written as the table in dev/real-sources.cjs', collected_at: READ_ON + 'T05:30:00Z'}, generation: null},
  {source_id: 'stubhub-user-agreement', kind: 'collected', description: 'The rules Turnrow\'s cancellation, postponement and guarantee rules are checked against, as facts from '
    + 'StubHub\'s Marketplace Global User Agreement (last updated 16 September 2026, read ' + READ_ON + '): a cancelled event is removed with its listings and '
    + 'buyers are refunded; postponed events are not refunded unless cancelled; under the guarantee a buyer whose tickets do not arrive gets comparable or better '
    + 'replacement tickets or a full refund including fees; a seller who fails to deliver may be charged the cost of replacing the tickets. Turnrow differs in one point: a rescheduled show\'s purchases can be refunded within that show\'s reschedule refund window (a synthetic per-show rule). Fee amounts are not '
    + 'published there ("Service Fees may vary depending on various factors"), so Turnrow\'s fee rates are synthetic.',
  uri: 'https://www.stubhub.com/legal?section=ua', license: 'Facts only (rules); no text reproduced', usage: 'permitted',
  collection: {method: 'read once (robots.txt allows /legal), rules restated in the README', collected_at: READ_ON + 'T05:16:00Z'}, generation: null},
];

// ---- Seating charts and the sections read off them ----
// Section IDs are the chart's own block letters and numbers (Olympiastadion, Waldbühne) or short codes for the
// Volksoper's named areas. Levels are the chart's rings or tiers.
const CHARTS = {
  'venue-olympiastadion-berlin': {file: 'File:Olympiastadion Berlin - Stadionplan.JPG', url: 'https://commons.wikimedia.org/wiki/File:Olympiastadion_Berlin_-_Stadionplan.JPG',
    author: 'Auto1234', license: 'CC BY-SA 3.0', date: '2012-03-30', sha1: 'e057df205e9464d4ed0e2a1c485dc4d19b3abd33',
    note: 'Photograph of the stadium plan displayed at the Olympiastadion; freedom of panorama (§ 59 UrhG). Upper ring blocks 1-26 and 28-41 (the plan has no block 27), lower ring blocks A-T (no I).'},
  'venue-waldbuehne-berlin': {file: 'File:Waldbühne Berlin.png', url: 'https://commons.wikimedia.org/wiki/File:Waldb%C3%BChne_Berlin.png',
    author: 'OpenStreetMap contributors', license: 'CC BY-SA 2.0', date: '2012-10-18', sha1: 'bc9b26e357393bc1e98fdcb79d17b9aca583811b',
    note: 'Map from OpenStreetMap data showing blocks A-L (no J) in three rings around the stage.'},
  'venue-volksoper-wien': {file: 'File:Sitzplan volksoper.jpg', url: 'https://commons.wikimedia.org/wiki/File:Sitzplan_volksoper.jpg',
    author: 'Volksoper Wien', license: 'CC BY-SA 3.0', date: '2009-09-14', sha1: '6038655f4cd569c7ea1372bf81b5fed23e8a34ae',
    note: 'The house\'s own seating plan, released by the Volksoper Wien (VRTS permission confirmed). Parkett rows 1-21, Balkon, Galerie and Logen 1-4, each right and left.'},
};
// What each chart shows, transcribed label by label from the full-resolution Commons file (written out, not generated), by
// level. The Olympiastadion plan's upper ring runs 1 to 41 without 27 (26 and 28 share one dividing line), its lower ring A
// to T without I (H and J are the small blocks by the Marathontor; "Gäste", "Presse" and "Ehrentribüne" are labels, not
// blocks). The Waldbühne map shows A to L without J; the Volksoper plan names its areas. tests/business.test.cjs checks that
// every section the package shows is on this list.
const CHART_LABELS = {
  'venue-olympiastadion-berlin': {Unterring: 'A B C D E F G H J K L M N O P Q R S T',
    Oberring: '1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 28 29 30 31 32 33 34 35 36 37 38 39 40 41'},
  'venue-waldbuehne-berlin': {'Inner ring': 'A B C D E', 'Middle ring': 'F G H', 'Outer ring': 'I K L'},
  'venue-volksoper-wien': {Parkett: 'Parkett rechts | Parkett links', Logen: 'Logen rechts | Logen links', Balkon: 'Balkon rechts | Balkon links', Galerie: 'Galerie rechts | Galerie links'},
};
const blocks = (venueId, level) => CHART_LABELS[venueId][level].split(' ').map(b => ({section_id: b, name: 'Block ' + b, level}));
const SECTIONS = {
  'venue-olympiastadion-berlin': [...blocks('venue-olympiastadion-berlin', 'Unterring'), ...blocks('venue-olympiastadion-berlin', 'Oberring')],
  'venue-waldbuehne-berlin': [...blocks('venue-waldbuehne-berlin', 'Inner ring'), ...blocks('venue-waldbuehne-berlin', 'Middle ring'), ...blocks('venue-waldbuehne-berlin', 'Outer ring')],
  'venue-volksoper-wien': [
    {section_id: 'PR', name: 'Parkett rechts', level: 'Parkett'}, {section_id: 'PL', name: 'Parkett links', level: 'Parkett'},
    {section_id: 'LR', name: 'Logen rechts', level: 'Logen'}, {section_id: 'LL', name: 'Logen links', level: 'Logen'},
    {section_id: 'BR', name: 'Balkon rechts', level: 'Balkon'}, {section_id: 'BL', name: 'Balkon links', level: 'Balkon'},
    {section_id: 'GR', name: 'Galerie rechts', level: 'Galerie'}, {section_id: 'GL', name: 'Galerie links', level: 'Galerie'},
  ],
};
// Volksoper rows as the chart numbers them. Each row is numbered from its side aisle towards the centre (right and left
// halves alike); Parkett rows 1-8 start in the side block (seats 1-6). The seat ranges are read off the 1,200-pixel chart
// and are approximate where the drawing is small (the balcony's side wings by the Parkett are not split out); the row
// numbers are the chart's. Logen rows are the box numbers 1-4.
const range = (a, b) => ({first: a, last: b});
const PARKETT = {1: range(1, 6), 2: range(1, 12), 3: range(1, 12), 4: range(1, 12), 5: range(1, 12), 6: range(1, 12), 7: range(1, 12), 8: range(1, 12),
  9: range(1, 6), 10: range(1, 6), 11: range(10, 15), 12: range(11, 16), 13: range(11, 16), 14: range(11, 16), 15: range(10, 15), 16: range(11, 16),
  17: range(11, 16), 18: range(10, 15), 19: range(10, 14), 20: range(10, 15), 21: range(8, 13)};
// Balkon rows 1-8: the side arcs (seats 1-12) and the centre block (13-18). Galerie rows 1-10: the centre block (9-20),
// with the side wings (3-8) from row 5.
const BALKON = Object.fromEntries(Array.from({length: 8}, (_, i) => [i + 1, range(1, 18)]));
const GALERIE = Object.fromEntries(Array.from({length: 10}, (_, i) => [i + 1, i < 4 ? range(9, 20) : range(3, 20)]));
const LOGEN = {1: range(1, 5), 2: range(1, 5), 3: range(1, 5), 4: range(1, 5)};
const VOLKSOPER_ROWS = Object.entries({PR: PARKETT, PL: PARKETT, BR: BALKON, BL: BALKON, GR: GALERIE, GL: GALERIE, LR: LOGEN, LL: LOGEN})
  .flatMap(([section_id, rows]) => Object.entries(rows).map(([row, r]) => {
    // Aisle seats: the ends of each row, and both sides of the gap between a Parkett side block and the centre.
    const aisle = [r.first, r.last];
    if (section_id.startsWith('P') && r.first === 1 && r.last === 12) aisle.push(6, 7);
    if (section_id.startsWith('B')) aisle.push(12, 13);
    if (section_id.startsWith('G') && r.first === 3) aisle.push(8, 9);
    return {section_id, row: String(row), first_seat: r.first, last_seat: r.last, aisle_seats: [...new Set(aisle)].sort((a, b) => a - b), obstructed_seats: []};
  }));

// ---- Hertha BSC home games, August to December 2026, recorded by hand from the DFL's club page ----
// https://www.bundesliga.com/de/2bundesliga/clubs/hertha-bsc, read 2026-12-14 (kick-off in UTC as the page gives it). The
// importer checks every row against the cached page and stops if one differs.
const HERTHA_2026_27 = [
  {matchday: 2, match_id: 'DFL-MAT-J043P4', kickoff_utc: '2026-08-15T11:00:00Z', away: '1. FC Heidenheim 1846'},
  {matchday: 4, match_id: 'DFL-MAT-J043PN', kickoff_utc: '2026-09-06T11:30:00Z', away: '1. FC Magdeburg'},
  {matchday: 7, match_id: 'DFL-MAT-J043QE', kickoff_utc: '2026-10-11T11:30:00Z', away: 'SpVgg Greuther Fürth'},
  {matchday: 9, match_id: 'DFL-MAT-J043QV', kickoff_utc: '2026-10-24T11:00:00Z', away: 'DSC Arminia Bielefeld'},
  {matchday: 11, match_id: 'DFL-MAT-J043RC', kickoff_utc: '2026-11-07T19:30:00Z', away: 'VfL Wolfsburg'},
  {matchday: 13, match_id: 'DFL-MAT-J043RU', kickoff_utc: '2026-11-28T12:00:00Z', away: 'Karlsruher SC'},
  {matchday: 15, match_id: 'DFL-MAT-J043SB', kickoff_utc: '2026-12-12T12:00:00Z', away: 'SV Darmstadt 98'},
].map(r => ({...r, source_url: 'https://www.bundesliga.com/de/2bundesliga/clubs/hertha-bsc', read_on: READ_ON}));

// Short names for show IDs (lower case, umlauts spelled out).
const CLUB_SLUG = {'Hamburger SV': 'hamburg', '1. FC Kaiserslautern': 'kaiserslautern', '1. FC Nürnberg': 'nuernberg', 'FC Schalke 04': 'schalke',
  'Karlsruher SC': 'karlsruhe', 'SV Darmstadt 98': 'darmstadt', '1. FC Magdeburg': 'magdeburg', 'SpVgg Greuther Fürth': 'fuerth', 'Hannover 96': 'hannover',
  'SV 07 Elversberg': 'elversberg', 'SV Elversberg': 'elversberg', 'SC Paderborn 07': 'paderborn', 'SC Preußen Münster': 'muenster', 'Fortuna Düsseldorf': 'duesseldorf',
  'SG Dynamo Dresden': 'dresden', 'Eintracht Braunschweig': 'braunschweig', 'DSC Arminia Bielefeld': 'bielefeld', 'VfL Bochum 1848': 'bochum',
  'Holstein Kiel': 'kiel', '1. FC Heidenheim 1846': 'heidenheim', 'VfL Wolfsburg': 'wolfsburg', 'VfL Osnabrück': 'osnabrueck',
  'FC Energie Cottbus': 'cottbus', 'FC St. Pauli': 'st-pauli'};


// The Waldbühne's programme writes some names in capitals; the records use the names as the artists write them. A
// programme title that names an edition or an occasion keeps it, and its performer is the artist or series alone.
const NAME_CASE = {'BURNA BOY': 'Burna Boy', 'DAS GIPFELTREFFEN': 'Das Gipfeltreffen', 'DIE FANTASTISCHEN VIER': 'Die Fantastischen Vier', 'IRON MAIDEN': 'Iron Maiden',
  'MAFFAY + OERDING - NASHVILLE OPEN AIR 2027': 'Maffay + Oerding – Nashville Open Air 2027', 'MUMFORD & SONS': 'Mumford & Sons',
  'NEIL YOUNG & THE CHROMEHEARTS': 'Neil Young & The Chrome Hearts', 'PET SHOP BOYS': 'Pet Shop Boys', 'ROLAND KAISER': 'Roland Kaiser', 'SANTIANO': 'Santiano',
  'SCOOTER': 'Scooter', 'SIDO': 'Sido', 'SLIPKNOT': 'Slipknot', 'TAKE THAT': 'Take That', 'TOKIO HOTEL': 'Tokio Hotel', 'ZACH BRYAN': 'Zach Bryan'};
const PERFORMER_OF_TITLE = {'Die Schlagernacht des Jahres 2025': 'Die Schlagernacht des Jahres', 'Saisonabschlusskonzert der Berliner Philharmoniker': 'Berliner Philharmoniker',
  'Berliner Philharmoniker: Saisonabschlusskonzert': 'Berliner Philharmoniker', '20 Jahre Sebastian Fitzek': 'Sebastian Fitzek',
  'Maffay + Oerding – Nashville Open Air 2027': 'Maffay + Oerding'};
// The sources a dataset uses, in SOURCES order; a source read from the Wayback Machine names every capture the import read
// (data/real/captures.json) in its collection method, with the time each was archived (the manifest's collection object
// holds only the method and the collection time).
function sourcesFor(ids) {
  const captures = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../data/real/captures.json'), 'utf8')).captures;
  return SOURCES.filter(x => ids.includes(x.source_id)).map(x => {
    const mine = captures.filter(c => c.source_id === x.source_id);
    if (!mine.length) return x;
    return {...x, collection: {...x.collection, method: x.collection.method + '. The ' + mine.length + ' Wayback Machine captures read (capture URL, archived at): '
      + mine.map(c => c.url + ' (' + c.captured_at + ')').join('; ') + '.'}};
  });
}
module.exports = {READ_ON, SOURCES, CHARTS, CHART_LABELS, SECTIONS, VOLKSOPER_ROWS, HERTHA_2026_27, CLUB_SLUG, NAME_CASE, PERFORMER_OF_TITLE, sourcesFor};
