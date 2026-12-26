# Datumline

An offline PALE coastal archive and transit planner modeled on [NOAA Tides & Currents](https://tidesandcurrents.noaa.gov/). One synthetic account owns clearance profiles, plans, watches, episodes and notices. The historical data and estimates are for scenario evaluation only. Do not use them for navigation or live warnings.

[Delivery evidence](evidence/README.md) · [Tool contracts](tools.json) · [Event contracts](schemas/events.schema.json) · [Coverage](evidence/data/coverage.json) · [Layout](evidence/layout/README.md)

## Start

Run these commands from the public repository root. The runtime and App require Node 18+ built-ins. The standalone business tests need only this directory.

```sh
node --test apps/datumline/tests/business.test.cjs
node apps/datumline/examples/run.cjs
node apps/datumline/scripts/launch.cjs coast
```

Open the printed access link. The launcher supplies a disposable registry to the public Web Host, uses the sandbox policy and preserves the run under the repository's ignored artifacts directory. Restart after edits to refresh the packaged copy. Choose a different run name for independent state. No web route exposes Infra. A fresh scenario policy permits reads only.

For an existing assembly include an entry with app_id datumline, version 1.0.0 and path apps/datumline in a repository-root registry. Set initial_time to `2026-11-18T09:00:00-08:00`. Use that registry, one run and one state directory for all processes.

```sh
node runtime/web/server.cjs --app datumline --registry coast.registry.json --run coast --profile sandbox
node apps/datumline/service.cjs --role agent --registry coast.registry.json --run coast
node apps/datumline/service.cjs --role infra --registry coast.registry.json --run coast
```

The exact programmatic assembly, load and reset are in [tests/run.cjs](tests/run.cjs) and [tests/history.cjs](tests/history.cjs). The public Web Host reads [gui.json](contribution/gui.json) directly for user and agent access. The pinned Core contribution loader requires reviewer audience, a legacy entrypoint and disabled SVG. Its separate [reviewer projection](contribution/reviewer.json) declares the same routes and renderer. Only trusted local diagrams and numeric charts are used in the business GUI. Eight bundled PNGs total 55,388 bytes. Missing schematics display diagram_unavailable.

## Explore the coast

- Search for 9414290. On the station page compare MHHW and NAVD88 offsets relative to MLLW. Select Water Levels, choose a datum, then Plot. Move over the chart or use the arrow keys. Red values are measurements. Time on the horizontal axis and date filters is UTC. The tables can also show station time. Alcatraz Island 9414792 has only subordinate MLLW predictions.
- Open Tide Predictions for exact published high and low turns. Currents shows slack, signed knots and true flood and ebb bearings for a selected meter. The current station is independent of the water gauge.
- In Transit Planner save a profile with minimum and maximum MLLW levels, optionally a current meter, speed limit, daylight or live-gauge requirement. Compute windows, use one and save a trip. Edit an unchanged trip to revalidate after restoration. Moving it increments its calendar sequence. Retiring a profile keeps existing snapshots. A plan that has ended cannot be changed, even if its completion was only derived on read.
- Save a watch and refresh after a scenario event. Changing a threshold or time range starts a new revision and withdraws older open episodes. Labels and pause/resume preserve the revision. The watch history, episodes and CloudEvents are available through the watch and notice list tools. An acknowledgment closes an episode. Publishing to Mail is an independent, grant-controlled Infra action.

Reads and writes use the same 18 business operations. Send expected_version from the last read and a new request_id on each write. Reuse the request and ID only on a retry. Core adds the committed version to the business receipt. The four event types use event_id for deduplication. Apply the [chronological event array](fixtures/events/nov_dec_2026.json) one entry at a time to env.apply_event, updating expected_version from each result. Clock-only advancement never imports readings. Reset restores the loaded seed and clock in a new epoch for this App only.

## Data delivery

The evaluation fixture is the complete account baseline. It is also the small smoke fixture. The serialized env.load_seed MCP request was **118,664 bytes** including the bundle, policies and clock. The immutable archive ships once inside the App, outside the request. [data/catalog.json](data/catalog.json) contains the series plus an evidence projection of the initial account and advisories. The runtime reads series from this file, bulletins from [data/advisories.json](data/advisories.json) and mutable records solely from Core. The coverage script compares the projection against [data/account_seed.json](data/account_seed.json) and [fixtures/minimal.json](fixtures/minimal.json). The dataset's 11 Core records are the station objects. Its transformations list the record kinds and counts separately.

On 15 December 2026 UTC the collection retrieved **1,027,064 valid NOAA six-minute measurements** and **128 NWS products**. Measurement queries cover 2025-01-01 through 2026-12-15 UTC, with data available through 06:18 UTC on the partial final day. Keep the hourly samples and readings within ten minutes of a first-of-month extremum or an hourly absolute residual of at least 0.90 ft. Selection preserves flags for verified versus preliminary quality. There are 121,298 verified and 593 preliminary seed measurements. No future observation is in the seed.

|Gauge|NOAA ID|Collected|Seed|Archived replay|
|---|---|---:|---:|---:|
|San Francisco|9414290|171,149|19,181|1,321|
|Boston|8443970|171,183|20,601|983|
|Seattle|9447130|171,183|19,334|1,253|
|Charleston|8665530|171,183|22,218|937|
|Portland, ME|8418150|171,183|18,952|849|
|Galveston Pier 21|8771450|171,183|21,605|946|
|Total||1,027,064|121,891|6,289|

The [collection manifest](evidence/data/sources.json) gives all 455 source files, URLs, query parameters, collection times, sizes and SHA-256 digests. The [record table](evidence/data/record-kinds.md) and [real-data report](evidence/data/real-data-report.html) describe the seed. NOAA station IDs, names and coordinates are required public instrumentation identifiers. No private accounts were collected. The source URL scan checked 330 values and found no matches. Collection dates display as December 14 in Pacific time.

- Survey epoch 1983–2001 at all six gauges. Station datum heights and NOS flood stages are reduced by the station's MLLW elevation. Offset subtraction converts levels, never residuals. NOAA harmonic constituents accompany the six gauges. The subordinate station adds extrema only. Current meters are SFB1203/18, BOS1114/8, PUG1516/17 and ACT6651/1. NOAA gives no depth for the last bin. Padding on both sides of the evaluation range supports interpolation.
- The NWS sample uses IEM's KMTR CFWMTR index on days 1, 8, 15, 22 and daily from November 15, 2026 through December 15. Keep the first supported coastal flood, high surf or beach hazard VTEC in the CAZ006 section per product. 127 matched, 73 at or before the clock and 54 in replay. Use year, phenomenon, significance and event number for revision groups. An unspecified start uses issue time capped at expiration. Headlines summarize codes. Bulletin coverage is limited to the San Francisco zone. No synthetic bulletins were needed.
- The replay includes 6,289 archived readings, 2,352 synthetic hours, 54 archived bulletins and one scenario forecast. The first synthetic hour is December 16 UTC. The final eight UTC hours on January 1 belong to December 31 in the counting zone. Residuals start at zero with coefficient 0.88, uniform innovations in ±0.16 ft and deterministic seed 472. The unobserved balance of December 15 stays a gap.
- Coverage uses America/Los_Angeles dates. All 730 days have predictions. The 42 plans span 24 months, with 22 derived completions, 16 cancellations and four scheduled trips. Six months have one plan. Two-plan months vary station, profile and datum. Historical pairs also vary outcomes. The account starts with three profiles, 14 watches and no open episodes or notices.

## Computation and limits

The query range is at most 31 days per call. Harmonics interpolate linearly between real NOAA hourly predictions and exact high/low knots, currents between published turns. Subordinate heights use turns alone. These interpolants are estimates. Gauge values are used only at actual reading times, with explicit observation_gap elsewhere in elapsed time. Otherwise the latest issued overlapping forecast supplies a signed offset, or zero. For a degraded gauge the explicit harmonic-only option omits live corrections.

The solver intersects linear constraints at knots and transition boundaries, rounds crossings inward to whole seconds and removes short windows. Civil twilight uses NOAA fractional-year solar declination and equation of time, WGS84 coordinates and a 96-degree zenith. Half-hour brackets are bisected to a second. Deficits refer to the failing evaluated knot. A plan snapshot stores both vertical margins. The tool makes no vessel dynamics, route geometry, swell or weather assessment.

## Reproduce

See [evidence](evidence/README.md) for the commands and dependency results. For recollection use `sh apps/datumline/scripts/data.sh` with curl, Python 3.12, Pillow 13, Playwright 1.66 and Chrome. It caches raw responses in the ignored worktree artifacts directory. NOAA revises preliminary observations, so a fresh collection may change counts, hashes and the checker-selected examples. The example renderer handles observation samples from this frozen draw. Recheck counts and samples before adopting a different collection. The standalone synthetic generator can also rebuild from the shipped replay without the raw cache.

Code and tests use the MIT license. NOAA and NWS government data are US public-domain facts. Original diagrams and synthetic scenario data use CC BY 4.0. Reference captures are review evidence only, with sources in the layout index. No external call, tile, font or model is required at runtime.
