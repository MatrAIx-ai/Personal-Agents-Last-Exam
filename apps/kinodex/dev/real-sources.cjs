'use strict';
// The sources of the real catalog and the synthetic records, as dataset declarations (schemas/dataset.schema.json)
// name them; shared by dev/build-fixtures.cjs and dev/build-dataset.cjs. Terms read on 2026-12-12.
const COLLECTED_AT = '2026-12-12T19:30:00Z';
const SOURCES = [
  {source_id: 'wikidata', kind: 'collected',
    description: 'The 160 films: names, US release dates and their MPA certificates, UK release dates where the Wikipedia infobox confirms them with their BBFC certificates (the earliest dated one; a 12 on a cinema release from 2002-08-30 is shown as 12A, the cinema category since then), runtimes, the genres Wikidata\'s genre statements (P136) add after the Wikipedia lead\'s, narrative locations, cast with character names, and crew (director, writers, composer, cinematographer, editor, producers), from Wikidata by SPARQL and entity queries; data/real/films.json, each film with its Wikidata revision. Wikidata\'s structured data is CC0 (https://www.wikidata.org/wiki/Wikidata:Licensing, read 2026-12-12).',
    uri: 'https://www.wikidata.org/wiki/Wikidata:Licensing', license: 'CC0 1.0', usage: 'permitted',
    collection: {method: 'Wikidata Query Service and wbgetentities, then dev/import-real-catalog.cjs', collected_at: COLLECTED_AT}, generation: null},
  {source_id: 'wikipedia', kind: 'collected',
    description: 'For each film, and each series that has one, its English Wikipedia article at a permanent revision (data/real/films.json; series.json, genres_from): each series\' genres as the first sentence of its lead names them, then, for each film, the infobox\'s US and UK release dates and runtime, used to check Wikidata\'s (the infobox is kept where they differ, a UK date only Wikidata gives is dropped, and films.json lists every difference), the billing order of the cast, the extended edition\'s runtime of The Lord of the Rings: The Fellowship of the Ring, each film\'s genres as the first sentence of the lead names them (its main genre first, then every other genre it names; Wikidata adds more after them), and each synopsis, shortened from the article\'s lead. Article text is CC BY-SA 4.0 (https://en.wikipedia.org/wiki/Wikipedia:Copyrights, read 2026-12-12); data/CREDITS.md gives the attribution.',
    uri: 'https://en.wikipedia.org/wiki/Wikipedia:Copyrights', license: 'CC BY-SA 4.0', usage: 'permitted',
    collection: {method: 'MediaWiki API (revisions and extracts), then dev/import-real-catalog.cjs', collected_at: COLLECTED_AT}, generation: null},
  {source_id: 'tvmaze', kind: 'collected',
    description: 'The 47 series (36 read on 2026-12-12; eleven more, marked batch 2, read between 03:43 and 03:54 UTC on 2026-12-13, which is still 2026-12-12 in America/Los_Angeles): name, premiere, the genres TVmaze lists that the series\' Wikipedia lead leaves out (tags for a setting or subject such as Medical, Legal, Sports or Music name no genre), runtime, summary, every regular episode aired by 31 December 2026 (season, number, name, air date, runtime, summary), cast with character names, and crew, from the TVmaze API; data/real/series.json, each series with its TVmaze page. TVmaze\'s data is CC BY-SA 4.0 (https://www.tvmaze.com/api#licensing, read 2026-12-12); summaries are shortened, and data/CREDITS.md gives the attribution.',
    uri: 'https://www.tvmaze.com/api#licensing', license: 'CC BY-SA 4.0', usage: 'permitted',
    collection: {method: 'TVmaze API (shows with embedded episodes, cast and crew), then dev/import-real-catalog.cjs', collected_at: COLLECTED_AT}, generation: null},
];
module.exports = {SOURCES, COLLECTED_AT};
