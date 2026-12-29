# Data credits

Kinodex's code is MIT-licensed. The real catalog in `data/real/`, and the records built from it in `fixtures/minimal.json`,
`examples/task-data/seed.json` and `data/evaluation/seed.json`, carry their sources' licences. Each record in
`data/real/films.json` and `data/real/series.json` names its source by permanent link. Terms read on 2026-12-12.

| Source | What it gives | Licence | Terms |
| --- | --- | --- | --- |
| [Wikidata](https://www.wikidata.org/) | The 160 films: names, US release dates, UK release dates where Wikipedia's infobox confirms them, MPA and BBFC certificates, runtimes, the genres its genre statements (P136) add after the Wikipedia lead's, narrative locations, cast with character names, crew | CC0 1.0 | <https://www.wikidata.org/wiki/Wikidata:Licensing> |
| [English Wikipedia](https://en.wikipedia.org/) | Each film's synopsis, shortened from its article's lead; each series' main genre and the genres its lead names (the series' article, found through Wikidata); its genres as the lead's first sentence names them (the main genre first, then every other genre it names); the infobox's release dates and runtime (checked against Wikidata), the cast's billing order, festival screenings, and the extended edition of *The Lord of the Rings: The Fellowship of the Ring* | CC BY-SA 4.0 | <https://en.wikipedia.org/wiki/Wikipedia:Copyrights> |
| [TVmaze](https://www.tvmaze.com/) | The 47 series and their episodes (names, air dates, runtimes, summaries), cast with character names, crew; the series genres TVmaze lists that the Wikipedia lead leaves out (tags for a setting or subject, such as Medical or Music, name none) | CC BY-SA 4.0 | <https://www.tvmaze.com/api#licensing> |

## Attribution

- **Film synopses** are adapted from the English Wikipedia articles named in `data/real/films.json` (each with its revision),
  by Wikipedia's contributors, under CC BY-SA 4.0 (<https://creativecommons.org/licenses/by-sa/4.0/>). Change made:
  shortened to the lead's first sentence and, where there is one, its first sentence about the story (never one about the
  film's making, release or ending); a person the lead names there by surname alone is named in full, from the film's
  Wikidata cast and crew, and one spelling mistake is corrected. Each record lists its changes in `synopsis_source.change`.
- **Series summaries and episode summaries** come from TVmaze (<https://www.tvmaze.com/>), each series' page named in
  `data/real/series.json`, under CC BY-SA 4.0. Change made: shortened to their first whole sentences; HTML removed; a final
  full stop added to the one summary without one. An episode
  TVmaze gives no summary for says which episode it is.
- **Wikidata** facts are CC0 and need no attribution; each film's Wikidata revision is still named.

Adapted text (synopses and summaries) is shared under the same licence, CC BY-SA 4.0. Pictures are credited separately in
`gui/public/img/credits.json` (Wikimedia Commons, each file's author and licence).

## What is not from these sources

The services, offers and prices, parental guides, public reviews and their authors, the series' US TV ratings, the times
Kinodex lists titles and seasons, and the account holders and their own records are synthetic. `dev/coverage-report.cjs`
gives the reason for each kind and the real share by kind and by month.
