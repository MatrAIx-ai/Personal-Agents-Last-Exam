# Record kinds and real-data provenance — HarborHome

Clock `2026-11-15T09:00:00-08:00` for every seed bundle. Collection
2026-12-14 (29 days after the clock) from public AppFolio-hosted manager
listing pages in WA/MN/TN and one public vendor trade page; the raw extracts
and parsed identifying fields stay in the local collection outside this repo.
Machine-readable manifest: `real-data.json`; per-record labels:
`labels.json`; page hashes: `page-hashes.json`; checker output:
`real-data-report.md` / `real-data-report.html` (PASS, leak scan 0 hits over
147 real values).

| Kind | Public? | Collected locally | In seed | real | mixed | filled | synthetic | Source / selection |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| properties | yes, catalogue | 12 (11 pages) | 8 | 0 | 8 | 0 | 0 | `appfolio-listings`; city/state/amenities published, name/neighbourhood invented, description rewritten, address dropped |
| units | yes, catalogue | 64 (12 pages) | 48 | 0 | 48 | 0 | 0 | `appfolio-listings`; rent/beds/baths/sqft/amenities/appliances published, label invented, address dropped; sqft estimated from beds for 4 listings that did not publish it |
| vendors | no | — | 64 | 0 | 0 | 0 | 64 | Manager vendor roster is account-private; trade taxonomy from `vendor-trades` (public trade list), businesses/people/phones/ratings invented |
| requests | no | — | 224 | 0 | 0 | 0 | 224 | Tenant requests are never published; 10/full month 2025-01..2026-10, 4 in Nov 2026 to the clock, 0 in Dec 2026 |
| visits | no | — | 261 | 0 | 0 | 0 | 261 | Access schedules/visits private; late Nov + Dec 2026 hold visits only |
| credits | no | — | 24 | 0 | 0 | 0 | 24 | Rent-credit decisions private; issued only after a recorded SLA breach |
| notifications | no | — | 14 | 0 | 0 | 0 | 14 | Mail/notification records private; one per transition |

Public kinds are 100% real+mixed in the seed (56 of 56); the overall record
count is mostly synthetic because the private maintenance history (requests,
visits, credits, notifications, vendor roster) dominates and is never
published. That is the approval's split: real records where a public source
publishes them, synthetic only where none does.

Selection: per bundle, the first six complete listings (rent, beds, baths,
sqft where published) from that manager/city page in page order, anonymised.
16 collected units and 4 collected properties were left unselected
(incomplete sqft or surplus city). Catalogue kinds have no date field, so
the checker reports them under month `all`; monthly distribution of the
dated kinds is in `../coverage-report.json` (requests by `submitted_at`,
visits by `window_start`, credits by `decided_at`, vendors by `joined_at`,
America/Los_Angeles).

Freshness note: rents/amenities are the 2026-12-14 collected snapshot applied
at the 2026-11-15 clock and labelled `mixed`, not observed November history.
Archived listing pages for earlier months were not retrievable, so no
`filled` catalogue snapshots are claimed; earlier months are covered by the
synthetic request history.

Advisory notes from the checker, explained: seed property/unit counts (8/48)
are below the collected product counts (13 pages / 64 listings) by design —
one property per App instance, eight bundles; filter values with fewer than
5 records (cities, states, 4-bed/0-bed units) reflect the same one-property
bundle shape, not missing collection.

Drawn examples (saved original extract, names masked, beside the stored
record): `examples/maple-yard-unit-4.png`, `examples/willow-creek-unit-1.png`,
`examples/alder-lane-property.png`.
