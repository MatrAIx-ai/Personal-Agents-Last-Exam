# Synthetic rider history

This versioned dataset contains **336 trips, 336 quotes, and 312 receipts** for the bound synthetic account `uber-rider` / `person-rider`. All 24 Chicago calendar months from January 2025 through December 2026 contain activity. There are 264 completed rides, 24 free cancellations, 24 paid cancellations, and 24 unavailable attempts, each followed by a successful retry.

Every generated business object carries `provenance.kind: synthetic`, its dataset/source ID, and generator version. These are authored simulation events, including events dated after the dataset was authored. No generated record is an observed Uber trip. The road geometry comes from the existing frozen OSM/OSRM pilot; historical venue availability, traffic, and Uber fares are not reconstructed. The [public data index](reference-anchors.json) records dated places and road inputs. Private histories are synthetic for privacy and repeatability.

## Other city histories

Every city has its own 336-trip / 312-receipt synthetic baseline, with `uber-CITY-history-v1` provenance. New city artifacts live in `data/cities/CITY/history/`. The following commands select a city without mixing its locations or historical records with another run:

```sh
node apps/uber/scripts/generate-history.cjs --city new-york --check
node apps/uber/scripts/history.cjs import --city new-york --run ny-history-v1
node apps/uber/scripts/serve.cjs --city new-york --history builtin --run ny-history-v1
node apps/uber/scripts/history.cjs reset --run ny-history-v1
```

The default full-history clock is January 1, 2027 at 00:00 local time: 05:00 UTC in Eastern cities, 06:00 UTC in Chicago and Dallas, and 08:00 UTC in Pacific cities. GUI dates and MCP month filters use the same city's timezone, including daylight saving time. Pricing rules remain shared synthetic rules, not observed local Uber prices. Each run represents the same synthetic rider template in an independent city; this is not one combined nationwide account.

## Open the populated account

From the repository root:

```sh
node apps/uber/scripts/serve.cjs --history builtin --run uber-history-v1
```

Open the launcher's printed access link and select **Activity**. Filter by Chicago calendar month, status, or a place/trip/receipt search. Results show actual simulated charges, including cancellation fees, and are paginated in groups of 20. Open a trip to inspect its dated receipt. The same account can book new rides.

The complete history uses virtual time **2027-01-01T06:00:00.000Z**, midnight January 1 in Chicago, so the full 2025–2026 dataset is in its past. This is a simulation clock, not the machine's current date. For an evaluation beginning earlier, select a cutoff:

```sh
node apps/uber/scripts/serve.cjs --history builtin --run uber-history-2025 \
  --as-of 2026-01-01T06:00:00.000Z
```

Only complete trip/quote/receipt chains whose trip ended **strictly before** the cutoff are loaded. A trip ending exactly at the cutoff or still underway is excluded in full. Dates must be explicit UTC ISO timestamps. Existing runs retain their data; use a fresh run ID to change the selected history. The original empty-history smoke and pilot scenarios remain available without `--history builtin`.

## Generate, import, and reset

```sh
# Rebuild deterministic artifacts, or verify that committed artifacts match the generator.
node apps/uber/scripts/generate-history.cjs
node apps/uber/scripts/generate-history.cjs --check

# Import through trusted Infra, with a complete provenance bundle.
node apps/uber/scripts/history.cjs import --run uber-history-v1

# Restore the imported baseline after adding or changing trips.
node apps/uber/scripts/history.cjs reset --run uber-history-v1
```

The CLI and launcher share `.artifacts/uber/web` by default; both accept `--state-dir PATH`. Import accepts `--as-of UTC_ISO`. It refuses to replace a run containing trips unless `--replace` is explicitly supplied. Reset restores the **last imported** data, provenance bundle, and virtual clock; it removes activity created afterward. It does not empty the imported history or advance the clock to today. Reset/import are Infra operations and are not exposed through rider GUI controls or Agent MCP tools.

The loader verifies artifact hashes and generator input hashes before import. After changing generator inputs, regenerate the dataset before loading it. App 0.4.0 uses a new state-package version; older runs are not migrated automatically. Keep old evidence/state and start a new run.

## Query through Agent MCP

The GUI and MCP use the same pure filtering function. On a client attached to the same run:

```json
{"name":"uber.rides.list","arguments":{"month":"2025-10","status":"completed","order":"newest","limit":20,"offset":0}}
```

The result includes `items`, `total`, `offset`, `has_more`, `charged_cents`, and `currency`. The count and charged total cover **all filtered results before pagination**. The October 2025 completed-rides query returns 10 trips and 11,294 cents ($112.94). An empty query preserves the original list behavior. `search` matches pickup/destination names, trip IDs, or receipt IDs; matching is case-insensitive.

Take a returned trip's `receipt_id` and use:

```json
{"name":"uber.receipts.get","arguments":{"id":"receipt-1"}}
```

Here `receipt-1` is an example identifier; use the actual ID from the selected trip. Unavailable attempts have no receipt. Free cancellations have a zero-value receipt. `uber.rides.get` retrieves one trip, and `uber.view.get` returns the account's locations, quotes, trips, and receipts.

## Files and counting

| File | Purpose |
| --- | --- |
| [config.json](config.json) | Fixed random seed, generator version, timezone, period, and distribution parameters |
| [seed.json](seed.json) | Valid runtime seed with the 68 places, 4,556 routes, and linked history |
| [dataset.json](dataset.json) | Full-history provenance and runtime dataset declaration |
| [coverage.json](coverage.json) | Monthly counts, outcomes, charges, source classes, and known limits |
| [manifest.json](manifest.json) | Input hashes and generated artifact SHA-256 hashes |

The runtime's `records` count means **trip records**: 336. Quotes and receipts are associated business objects; the combined object count is 984. A cutoff import recomputes its expected trip count and retains provenance; it does not claim that the subset covers all 24 months.

## Generation and validation

The fixed uint32 seed drives a reproducible LCG. Each month selects 10–17 distinct activity days, with varied daytime hours and recurring hotel-to-destination patterns mixed with other places. Each month deliberately includes one free cancellation, one paid cancellation, and one unavailable attempt plus a later retry. This balanced outcome coverage is a benchmark design assumption, not a measured rider distribution. Reused 2026 geography and synthetic prices are explicitly documented assumptions for earlier dates.

Generation calls the existing quote, request, cancellation, driver-event, and settlement handlers. Monetary amounts use integer cents and the same accepted quote breakdown as live simulated rides. Chicago local times are converted with DST-aware timezone rules. Generated history is schema-checked and validated again on import.

```sh
node apps/uber/tests/history.test.cjs
node apps/uber/tests/history-integration.cjs
```

The integration test uses real Agent/Infra MCP processes, documented import/reset commands, and the actual browser launcher. It verifies retrieval, cutoff selection, persistence, GUI/MCP agreement, receipt identity, new-trip completion, reset restoration, mobile layout, and rejection of browser/Agent administration. Reports and seven captures are written to `.artifacts/uber/history/`; published evidence is linked in the [delivery index](../../evidence/README.md).
