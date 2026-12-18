# Home Repair Slots evaluation history, v2.2

Three separately bound fictional households each have nine past service bookings, with uneven activity periods, varied providers, times, prices and lead times, and a mixture of retained, rescheduled and cancelled outcomes. The combined synthetic history is **68 actions on 44 distinct Asia/Shanghai dates across all 24 months**, from 2025-01-01 through 2026-12-31. Household histories, individual providers and quote amounts are synthetic. The default smoke seed is unchanged; each evaluation profile still offers six distinct fictional providers.

## Public market records loaded through Core

The evaluation seeds each carry the same 46 real city/category-month aggregates (shared, **not** 138 unique records). The input is the City and County of San Francisco's [Registered Business Locations](https://data.sf.gov/Economy-and-Community/Registered-Business-Locations-San-Francisco/g8m3-pdis), distributed under [PDDL 1.0](https://opendatacommons.org/licenses/pddl/1-0/). We count registered locations active on each month end (start date ≤ month end; no end date or end date ≥ month end) for San Francisco, CA, using self-reported NAICS 236118 (residential remodelers) and 238350 (finish carpentry contractors). January 2025 through November 2026 are complete market months; December 2026 is not yet complete and has no real market entry in this snapshot. Historical counts are reconstructed from one dated registry extract, not archived contemporaneous snapshots. Locations are not unique businesses or individual Taskers. For November 30 there are 787 and 61 active locations, respectively.

The source snapshot query returned 761 date/code groups representing 892 location rows overlapping the window. The published [aggregate and provenance](sf-market.json) record the exact query, collection time and SHA-256 of its input. No names, listing links, addresses, account IDs or individual-source rows were read or published. The query has no sampling limit below the checked result size. To refresh into a separate file intentionally (the registry may revise dates):

```sh
curl -fSs "$(node evaluation/fetch-market.cjs --url)" -o /tmp/pale-registry-groups.json
node evaluation/fetch-market.cjs --from /tmp/pale-registry-groups.json "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > /tmp/pale-market-refresh.json
```

`env.load_seed` stores these records in `market_context`; a bound Agent reads them through `home-repair-slots.list_slots`. The registry has no per-provider rates, task counts, ratings, reviews or bios. It does not validate the six example providers or their prices; estimates remain authored CNY scenario values, not conversions of observed USD charges. The approved baseline did not include external data. This change adds openly licensed municipal aggregates without crawling Taskrabbit and does not change the approved booking workflow. The scope/source substitution is recorded for review.

| Household | Profile: data, binding and virtual clock | Matching dataset metadata |
| --- | --- | --- |
| Willow | [seed.json](seed.json) | [dataset.json](dataset.json) |
| Cedar | [cedar.seed.json](cedar.seed.json) | [cedar.dataset.json](cedar.dataset.json) |
| Fern | [fern.seed.json](fern.seed.json) | [fern.dataset.json](fern.dataset.json) |

[coverage.json](coverage.json) gives the authoritative `history[].at` date field, file hashes, per-source and deduplicated date counts, endpoints, monthly breakdown and gaps. Scheduled service slots are not counted as activity, nor are account configuration or the scenario clock. True registry aggregates are counted separately by month and source, not as household activity. The catalog's expected count is a Core record total, not a coverage measure.

From the App directory:

```sh
node evaluation/recount.cjs                  # verify exact bytes and print count
node evaluation/recount.cjs --generate       # explicitly regenerate
node tests/evaluation.cjs                    # independently load/read/reset all three
```

Use one household per isolated run. Start Infra, take `env.snapshot`, and issue `env.load_seed` with the selected profile’s `data`, `binding`, and `virtual_now`, the current version, a fresh request ID, and the snapshot’s bundle with the matching dataset metadata substituted. Load at the documented clock; do not expose this full snapshot to tasks before its history. Use a separate bound Agent session for reads: `list_slots` enumerates local booking IDs; `get_booking` returns the booking, slot and its recorded confirmation/reschedule/cancellation events. It does not expose other households or Infra metadata. Historical appointment windows do not become live offers. The Core test checks all three complete loaded states, event timelines, cross-household access, a new booking, and exact reset.
