# Record kinds: Porchswap, mirroring OfferUp

Collected: 12 December 2026. Seed: `fixtures/history.json` (clock 2026-12-31 22:00 -08:00). `fixtures/minimal.json` is the same history cut at the fixture clock, 18 November 2026.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| listings | yes | no | gsa-auctions-wa, gsa-auctions-us, public-surplus, wikipedia-events, pnb-nutcracker | 748 | 255 | 0 / 195 / 17 / 43 | the account holder's own listings, the specific items named in scripted chats, offers, orders and unit tests, and three household book and boot items keeping books_media and clothing at six records each; each gives its reason in labels.json |
| meetup spots | yes | no | spl-pages, seattle-gov-pages, osm-overpass | 8 | 4 | 0 / 4 / 0 / 0 |  |
| members | no (people are invented) | no |  |  | 25 | 0 / 0 / 0 / 25 | people: no real person's profile is reused |
| offers | no | no |  |  | 39 | 0 / 0 / 0 / 39 | the account's own records |
| threads | no | no |  |  | 45 | 0 / 0 / 0 / 45 | the account's own records |
| orders | no | no |  |  | 34 | 0 / 0 / 0 / 34 | the account's own records |
| pickups | no | no |  |  | 31 | 0 / 0 / 0 / 31 | the account's own records |
| ledger rows | no | no |  |  | 81 | 0 / 0 / 0 / 81 | the account's own records |
| payouts | no | no |  |  | 13 | 0 / 0 / 0 / 13 | the account's own records |
| notifications | no | no |  |  | 22 | 0 / 0 / 0 / 22 | the account's own records |
| reports | no | no |  |  | 1 | 0 / 0 / 0 / 1 | the account's own records |
| messages | no | no |  |  | 232 | 0 / 0 / 0 / 232 | the account's own records |
| notices | no | no |  |  | 8 | 0 / 0 / 0 / 8 | Porchswap's own notices to its members |
| login codes | no | no |  |  | 5 | 0 / 0 / 0 / 5 | the account's own records |

Local collection (also in `real-data.json`): listings 748 records from 747 saved pages (8.6 MB), SHA-256 of the sorted file list `6a4dd6b02ccbceee41fc62c920088fa6e8114e639f11c9cd956e862dacf542d9`; meetup spots 8 records. Collected on 12 December 2026, read politely without signing in.

How the seed was chosen from the local collection: Listings come from GSA Auctions (Washington State and nationwide closed and active December 2026 lots) and Public Surplus (Washington and U.S. public school, college, municipal police unclaimed-property, state surplus and nonprofit ReStore auctions active in November and December 2026 covering toys and LEGO, books, clothing, bicycles and musical instruments), preferring federal lots with public-domain photographs and competitive non-$5 prices. Ticket listings take real Seattle events in the weeks they are listed. Meetup spots are the four public places nearest the account's area with published hours, including Seattle Police's designated North Precinct meetup lot.

The source's own count for the same query: 54,253 public surplus and household auction listings across GSA Auctions (2025-01-01 to 2026-12-12, $5–$1,000 household categories) and Public Surplus consumer categories open on 12 December 2026.

Advisory notes and exceptions:
- Every month from January 2025 through December 2026 meets or exceeds the 80% real/mixed/filled target (`real-data-report.md`), with 16 real listings in December 2026 and at least 6 listings in every category and every condition.
- Four earlier 2026 clothing and book slots in `fixtures/minimal.json` are `filled` from named Public Surplus auctions because Public Surplus requires sign-in to view closed archives from earlier months.
- Members are invented on purpose (people), so the kind is declared private with that reason although OfferUp shows profiles publicly.
- Full-window coverage and the loading check are in `evidence/coverage/report.md` and `query.json`.
