# Record kinds: Skyline Miles, mirroring an airline's points booking site (Air Canada Aeroplan)

Collected: the airport table, from an open register (`wikidata-airports`, one query on 2026-12-19, CC0; `data/dataset.json`). Nothing was collected from the original: the approved plan (`proposals/environment/points-and-awards.md`, "Data and image collection") has no external data. One public page is reused from the Notify dataset for dates only: `opm-federal-holidays`, read 2026-11-30. Seeds: `data/corpus/skyline-<member>.json` (6 accounts).
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Chicago.

Counts are over all 6 seeds. Kinds marked with * are held once per account, so the same rows repeat in every seed. Every record of every kind has a labelled row in `data/provenance.json`; [`data/real-share.md`](../../data/real-share.md) counts them by kind and by month.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Airports* (code, city, time zone) | yes | no | `wikidata-airports`: https://query.wikidata.org/sparql (query, capture time and SHA-256 in `examples/workflows/points-trip/dataset/sources.json`) | 18 airports, 1 response, 15,715 bytes | 108 (18 per seed) | 0 / 108 / 0 / 0 | Mixed: code, served city and coordinates are the register's; the IANA time zone is not on that page and is set by the generator, and JFK and CUN print the short city name |
| Flights with award seats* | yes: schedules are public; award seats are shown after sign-in | yes | none | 0 | 264 | 0 / 0 / 0 / 264 | An invented airline (Pacific Crest) and an invented partner; times, seat maps and award seats are generated. The original shows award seats only after sign-in |
| Award chart rows* (points, partner fee, taxes per route and cabin) | yes | no | none | 0 | 112 | 0 / 0 / 0 / 112 | The invented program's own prices |
| Bookings | no | no |  |  | 70 | 0 / 16 / 0 / 54 | The account's own records; mixed = a trip dated on a real federal holiday |
| Notices (confirmations, schedule changes) | no | no |  |  | 79 | 0 / 20 / 0 / 59 | The account's own records |
| Ledger entries | no | no |  |  | 116 | 0 / 16 / 0 / 100 | The account's own records |
| Travellers, card labels and card charges | no | no |  |  | 10, 12 and 74 | 0 / 0 / 0 / 96 | The account's own records |

Local collection: one JSON response of the register (18 airports, 15,715 bytes), kept on the contributor's machine; its hash and the facts used are in `sources.json`. No page of the original was collected, so there is no seed selection and no product count to put beside the App's.

**Advisory notes.** Of the public kinds only the airports have a source (108 of 484 public rows, 22.3% real or mixed); flights and the award chart are synthetic, against the default expectation of [`env-real-data`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/skills/env/skills/env-real-data) (80% real or mixed per public kind). That skill was published after this plan was approved and asks that new collection be agreed and recorded before an approved scope changes, so nothing was collected from the original for this delivery and the question is put to the reviewer in the [validation notes](../../../../docs/validation/points-and-awards.md#remaining-work-after-v1). The airport table was grounded on 2026-12-19 without touching the original. What could still be grounded if the reviewer wants it: flight times on these routes from published timetables, with the airline still invented. Award seats cannot be collected without an account. Every business and person in the seeds is invented; no seed holds a link, a phone number or an ID of a real listing.

The full-window coverage and loading evidence is separate: [`docs/validation/points-and-awards-dataset-coverage.md`](../../../../docs/validation/points-and-awards-dataset-coverage.md).
