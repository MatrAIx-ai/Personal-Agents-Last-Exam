# Delivered dataset coverage

The delivered evaluation library contains **96 independent, loadable mixed scenarios** across January 2025 through December 2026. Each run retains one real listing with fictional operations, one fixed two-night reservation and exactly two current guests, with one additional known person available for companion replacement. Across independent runs, **8 properties, 13 stable household/account profiles and 39 stable people** provide different service settings and travel purposes. This does not introduce multi-property operations: every loaded world still contains one property and stay. The same household can recur, but loading a scenario does not import its other stays.

[contribution/dataset.json](../contribution/dataset.json) declares the runtime baseline and delivered evaluation library together. Its `expected_counts.records: 20` describes the small baseline required by the public bundle validator. The `authored-itinerary-library` source links the separate, schema-valid [full evaluation declaration](../datasets/declaration.json), which declares **1,984 records**, split into 96 mixed property records and 1,888 synthetic records. [manifest.json](../datasets/manifest.json) indexes all 96 seed files, individual trusted bindings, initial virtual times, future-event files, counts and hashes. The baseline does not stand in for the evaluation library.

## Authored situations and causal variation

The [observations](../datasets/observations.json), [fictional profiles](../datasets/authored/profiles.json), [dated itineraries and notes](../datasets/authored/itineraries.json) and [individual hotel messages](../datasets/authored/replies.json) are versioned inputs. Each scenario has a trusted binding, explicit local times and person-specific source notes. Each message is keyed to its event and can be checked against the resulting terms. Booking references use an opaque digest of the stable trip and hotel identifiers.

The library gives greater weight to ordinary single-service arrangements than complicated repairs. Work visits, family events and leisure plans motivate the trips. Kitchen schedules, requests for a personal welcome, changed transport, route notices and companion substitutions explain decisions and timing. These are author choices, not estimated population probabilities. Monthly counts range from two to six. Workflow check-in dates overlap instead of occupying fixed day-of-month bands.

[diversity.json](../datasets/diversity.json) reports actual frequency tables for all eight data-review concerns, including repeated values. It is a descriptive audit, not a realism score or a generator target:

Its `item4_sources_and_needs.active_needs_per_seed` field counts all non-null slots, including retained earlier-guest needs; it does not filter to the current guest list.

| Field | Actual loaded distribution |
| --- | --- |
| Requests per seed | 63 seeds have one; 24 have two; 7 have three; 2 have five. |
| Request state | 123 confirmed, 6 declined, 5 needing clarification, 6 submitted without a final decision, 2 withdrawn. Confirmed cancellation requests are included in the confirmed count. |
| First requested service | Breakfast in 57 seeds, late arrival in 26, step-free access in 13. |
| Sources per seed | 23 seeds have one; 60 have two; 13 have three. |
| Non-null need slots, including earlier guests | 6 seeds have none; 63 have one; 22 have two; 3 have three; 2 have four. |
| Access slots | 15 contain an active functional need; 273 are unused. |
| Hotel and private text | 199 distinct prior messages plus one separate future answer. All 182 private notes are distinct. The checker rejects duplicates and verifies the event to message mapping. |
| Local times of day | 157 distinct source-observation times and 122 distinct request times, without a fixed source/request offset. |
| Arrival windows | 38 historical confirmations cover 13 lengths from 30 to 150 minutes, specified in local time on the corresponding itinerary step. |
| Reply timing | Of 199 replies, 180 cross a local midnight after submission, 61 arrive at least 48 hours later, and 75 submission-to-reply intervals span a weekend. These counts overlap. |
| Session clock to arrival | 91 distinct gaps; the exact frequency table is retained. |

Seven need slots remain reserved in every world: one shared arrival slot and an access/breakfast pair for each known person. **A reserved slot is not an asserted need.** Unused slots have `conditions: null` and no linked sources. Sources and populated needs exist only where the itinerary calls for them. Earlier guests' populated slots can remain after replacement; they do not become the current companion's preferences. Meals belong to individual people, including replacement companions; some preferences can naturally be shared. Source text exposes service facts while private contextual notes remain hidden from Agent inspection. Property-specific entrance names, arrival methods, room types, booking references and actual room cancellation terms provide read-only context.

The 22 workflow variants include straightforward confirmations and unresolved attempts, plus these causal chains:

| Situation | Retained business evidence |
| --- | --- |
| Arrival changed after confirmation | The original request and entrance window remain linked. A source update and need edit expose the changed arrival. Successful change supersedes the old promise; an unrepaired case retains the mismatch. |
| Route becomes unavailable | A person-specific confirmed route is followed by a notice naming that route. Original terms and later unavailability remain distinct. |
| Breakfast partially confirmed | Two mornings were requested. Hotel text names the confirmed and uncovered dates with a kitchen/roster/closure reason; narrower terms match the text. |
| Companion replaced | The old service remains attributable to the old person. Repairs cancel it before arranging the new companion's own meal. Unrepaired cases retain the old active service. |
| Meal changed or service cancelled | A later request refers to the predecessor commitment. Confirmed change/cancellation updates its status; refusal leaves the old promise active even when the local need was cleared. |
| Withdrawal or unanswered request | Withdrawal creates no promise. An acknowledgment or clarification alone never creates a confirmed service. |

The generator executes public plugin `request.preview`, `request.submit`, `request.withdraw`, `need.save` and `people.replace`, plus source-update, hotel-reply and service-unavailability events. It does not insert invented final responses directly into state. Hotel payloads use static business selectors and authored submission/confirmation windows, not runtime request IDs substituted by a driver. Tests replay all 96 scenarios through these interfaces and compare the complete exported business state.

Sources are available before actions use them. Replies follow their submissions; loaded decisions and operations precede each scenario's `initial_time`. Events are drained chronologically around intervening actions. One authored hotel reply occurs after its initial clock: it is exported separately under `future-events/` and excluded from loaded history and date counts. Future service dates describe obligations, not completed stays. No Task answer labels are inserted into loaded business records.

## Provenance and limits

The ledger separates **17 real public observations** from the 1,984 runtime records. Public observations enter `property` through [listings.cjs](../scripts/listings.cjs). The public MCP inspector returns those fields. The date of a rating describes a snapshot, never a historical guest action.

| Collected | Public observations | Use and scope |
| --- | ---: | --- |
| 2026-11-26 | 3 | [Booking.com](https://www.booking.com/tpi_faq.html) on contacting the property for late arrival, [hub by Premier Inn](https://www.premierinn.com/gb/en/faq/hub-disabled-access.html) on route segments and [Premier Inn](https://www.premierinn.com/gb/en/faq/premier-inn-breakfast.html) on meal changes. The ledger links the hashed captures. Guidance is phrased as advice to check with reception. No hotel-specific promise follows from these sources. |
| 2026-12-02 | 1 | King's Cross public hotel details for the baseline and six controls, including a 4/5 Tripadvisor aggregate from 7,406 reviews. |
| 2026-12-11 | 8 | Eight hotel profiles with public names, amenities, dated review aggregates and geographic facts used by the evaluation seeds. Indexed pages can be older than retrieval. [Map extracts](../gui/public/maps/sources.json) and [photo records](../gui/public/media/provenance.json) have their own dates and rights. |
| 2026-12-12 | 5 | Premier Inn UK arrival FAQ, rate FAQ, UK booking terms, access statement and the address-matched visitor listing for King’s Cross. All nine hotel pages were also checked for route information. |

[Record classification and sources](data/record-kinds.md) and the [scenario and month audit](../datasets/policy-audit.json) give the selection, scope and dates for each rule. The checksums cover normalized facts and linked capture files where available. The public pages have no accessible archive of prior private reservations and conversations. The **96 mixed property records** combine public facts with stay-specific service options and assistance windows. The other **1,888 records are synthetic**, including all personal data and dates after collection. Reusing a fact across stays does not add observations to the public totals. The public contract uses `collected` and `reused` for the real sources. Empty attachment counts are independent of packaged GUI media.

Each seed has its own trusted account/owner binding. A household's person IDs retain the same identities across appearances; the checker rejects identity conflicts. Ordinary local business IDs can recur in isolated runs, whose full record identity is `(scenario_id, record_type, id)`. This differs from assigning different people to the same persistent account. Bindings and authored catalogs are support files, not extra loaded App records.

The manifest records generator version/hash, baseline hash, authored inputs, plugin entry point, business modules, tool schemas and business schemas. Any changed hashed dependency requires intentional regeneration. Seed, binding and future-event bytes are checked individually. Human assessment of realism remains necessary: this small authored UK hotel-service library is neither a sampled booking corpus nor continuous two-year personal history. Repeated properties, profiles and workflows remain visible in the frequency report. Only the approved three services are covered.

## Counts and date semantics

[coverage.json](../datasets/coverage.json) is computed from delivered JSON using **Europe/London**. Stored timestamps remain UTC; the checker converts them to the property zone before taking calendar dates. Breakfast date-only values already represent dates in that zone.

The global union is **524 represented dates**, spanning **2025-01-01 through 2026-12-31**, inclusive. **392 dates** contain observations, requests, replies, confirmations or recorded events; **254 dates** describe stay/service timing. These sets overlap on **122 dates**, so they must not be added. This is Environment coverage, not 524 days of pre-session personal history.

| Record source | Records | Authoritative dates counted |
| --- | ---: | --- |
| `stayready.property` | 96 | None; static metadata is excluded from activity dates. |
| `stayready.stay` | 96 | `check_in`, `check_out`, as represented service dates. |
| `stayready.person` | 288 | None; static identities are excluded from dated activity. |
| `stayready.source` | 182 | `observed_at`, as occurrence/receipt dates. Embedded arrival facts are not additional observations. |
| `stayready.need` | 672 | Active conditions' arrival time, access window and breakfast dates, as service dates. Null slots contribute no date. |
| `stayready.request` | 142 | `submitted_at` and each reply's `at`, as occurrence dates. Nested replies are not counted again as top-level records. |
| `stayready.commitment` | 117 | `confirmed_at` and notice `recorded_at`, as occurrences; terms and notice `effective_at`, as service dates. |
| `stayready.history` | 391 | `at`, as operation/event occurrence dates. Shared dates are deduplicated globally. |

The **932 undated records** comprise 384 static property/person records and 548 unused need slots. They remain in the record total but contribute no date. Generation/file modification dates, provenance strings, scenario clocks and reference collection dates are excluded. The checker reports **zero invalid dates**, **zero out-of-window dates** and **206 calendar dates without represented records**; the full gap list is retained.

| Month | Scenarios | Synthetic records | Occurrence dates | Service dates | Global dates in month |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 3 | 58 | 13 | 7 | 20 |
| 2025-02 | 2 | 39 | 10 | 6 | 15 |
| 2025-03 | 5 | 101 | 19 | 13 | 25 |
| 2025-04 | 3 | 68 | 19 | 9 | 21 |
| 2025-05 | 4 | 76 | 13 | 10 | 18 |
| 2025-06 | 6 | 128 | 24 | 16 | 28 |
| 2025-07 | 6 | 118 | 22 | 15 | 26 |
| 2025-08 | 5 | 103 | 14 | 14 | 24 |
| 2025-09 | 4 | 76 | 17 | 10 | 21 |
| 2025-10 | 4 | 86 | 16 | 10 | 24 |
| 2025-11 | 3 | 77 | 17 | 9 | 21 |
| 2025-12 | 4 | 86 | 15 | 10 | 23 |
| 2026-01 | 2 | 36 | 13 | 5 | 16 |
| 2026-02 | 3 | 58 | 13 | 9 | 18 |
| 2026-03 | 4 | 84 | 14 | 10 | 22 |
| 2026-04 | 5 | 103 | 19 | 14 | 25 |
| 2026-05 | 5 | 102 | 23 | 12 | 25 |
| 2026-06 | 5 | 107 | 20 | 15 | 24 |
| 2026-07 | 4 | 76 | 13 | 10 | 19 |
| 2026-08 | 3 | 64 | 16 | 8 | 19 |
| 2026-09 | 5 | 115 | 21 | 13 | 28 |
| 2026-10 | 4 | 80 | 13 | 9 | 20 |
| 2026-11 | 3 | 66 | 13 | 10 | 21 |
| 2026-12 | 4 | 77 | 15 | 10 | 21 |

Monthly record counts are grouped by check-in month. Each row has one mixed record per scenario. The remaining records are synthetic. The machine report includes each month’s full breakdown by record source, partition and observation month. Date distributions use actual local record dates, so advance requests can contribute occurrences in an earlier month. All 24 months contain scenarios and 15–28 represented dates. Tasks select relevant worlds and enforce their own first-session cutoff; the full library is not automatically personal history.

## Reproduce and query

From the repository root (Node **22.23.5** used for this revision):

```sh
node apps/stayready/scripts/generate-dataset.cjs
node apps/stayready/scripts/check-dataset.cjs --write
node apps/stayready/scripts/check-dataset.cjs
node --test apps/stayready/tests/dataset.test.cjs
STAYREADY_REPORT_DIR=.artifacts/stayready-dataset node apps/stayready/tests/dataset-mcp.cjs
```

The first two commands intentionally regenerate data and reports after an authored change. Normal checking verifies existing reports without replacing them. Dedicated tests reconstruct every seed, reject a mismatched household binding without mutation, check unused slots and semantic outcomes, and verify declaration/catalog/hash links.

The MCP driver uses real public runtime `prepare`/`Client` interfaces (`PALE_RUNTIME_ROOT` can select an external pinned runtime). Infra calls `env.load_seed` for every seed with its individual trusted binding and manifest time; a separate Agent process calls `stayready.inspect`. It verifies full request/reply and history equality, account/owner, commitments, workflow-specific outcomes, hidden private background and absence of read-side mutation. Semantic assertions are shared with reconstruction tests, including exact partial dates, superseded promises and correct companion meals.

Each report row retains seed/binding hashes, initial clock, load result/version, correlation ID, retrieved request/reply summaries and history/state hashes. Complete seed bodies remain at their recorded paths and hashes. `STAYREADY_REPORT_DIR` controls the destination. By default the MCP driver writes to a fresh temporary directory outside the App and prints the report path. The final checked evidence index links the submission run.

The [retained test summary](runs/summary.json) and [MCP results](runs/dataset-mcp.json) report the current run, including all 96 loads, 142 requests and 391 history records.
