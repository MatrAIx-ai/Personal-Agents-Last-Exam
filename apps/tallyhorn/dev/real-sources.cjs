'use strict';
// The collected sources of the real league, as dataset declarations (schemas/dataset.schema.json) name them; shared by
// dev/build-fixtures.cjs and dev/build-dataset.cjs.
const SOURCES = [
  {source_id: 'balldontlie', kind: 'collected',
    description: 'The NBA\'s teams and every game from 22 October 2024 to 31 December 2026 (date, tip-off, teams, final and period scores, regular season, play-in or playoffs), from the balldontlie NBA API\'s free tier. Its terms (https://www.balldontlie.io/terms, last updated 20 October 2026, read on 12 December 2026) permit copying, storing, publishing and distributing the data, with no attribution required; they bar only serving it to third parties as a substitute sports-data API or feed. The raw answers stay on the maintainer\'s machine; data/real/teams.json, games.json and seasons.json hold what is used.',
    uri: 'https://www.balldontlie.io/terms', license: 'balldontlie Terms of Service (permitted use, no attribution required)', usage: 'permitted',
    collection: {method: 'balldontlie NBA API v1 (teams, games), free tier, then dev/import-balldontlie.cjs', collected_at: '2026-12-12T07:40:00Z'}, generation: null},
  {source_id: 'wikidata', kind: 'collected',
    description: 'Each team\'s current home arena (name, coordinates, Commons photograph) from Wikidata, by SPARQL query; data/real/venues.json. The arenas\' cities and time zones, and the Clippers\' link to the Intuit Dome (missing in Wikidata), are authored and marked there.',
    uri: 'https://www.wikidata.org/', license: 'CC0 1.0', usage: 'permitted',
    collection: {method: 'Wikidata Query Service, then dev/import-venues.cjs', collected_at: '2026-12-12T09:30:00Z'}, generation: null},
  {source_id: 'wikipedia', kind: 'collected',
    description: 'Facts from English Wikipedia articles, each by permanent link: each season\'s national TV partners (the Media section of the season articles) and the networks of both seasons\' conference finals and Finals (the playoffs and Finals articles), in data/real/national-tv.json; and 46 of the league calendar\'s 53 dates (data/real/league-dates.json, the page on each record). No text is copied.',
    uri: 'https://en.wikipedia.org/wiki/2026%E2%80%9327_NBA_season', license: 'Facts only (article text CC BY-SA 4.0, not reproduced)', usage: 'permitted',
    collection: {method: 'read by hand from the articles', collected_at: '2026-12-12T10:00:00Z'}, generation: null},
  {source_id: 'news-reports', kind: 'collected',
    description: 'Facts from news pages, one per record, for what Wikipedia does not give: 7 of the league calendar\'s dates (NBC Sports, Bleacher Report, CBS Sports, the Associated Press on US News; data/real/league-dates.json, the page on each record) and NBC\'s 2025 opening-night doubleheader (NBC Los Angeles; data/real/national-tv.json). No ESPN or NBA.com page is used, and no text is copied.',
    uri: 'https://www.cbssports.com/nba/news/nba-schedule-key-dates-for-2025-26-season-hall-of-fame-information-nba-cup-news/', license: 'Facts only (page text not reproduced)', usage: 'permitted',
    collection: {method: 'read by hand, one page per record', collected_at: '2026-12-12T10:30:00Z'}, generation: null},
];
module.exports = {SOURCES};
