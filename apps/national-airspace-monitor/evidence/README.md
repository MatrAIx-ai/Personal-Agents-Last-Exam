# Evidence index

Verified on 2026-12-28 in the PR checkout (commit ceab189 plus the Stage 4 and 5 working tree), Node v22.23.5,
commands from the repository root:

| Command | Result |
| --- | --- |
| `node --test apps/national-airspace-monitor/tests/*.test.cjs` | 38 tests, 37 pass, 0 fail, 1 skipped (the importer rebuild check, which needs `NAM_MATERIALS`; the browser test file counts as 1) |
| `NAM_MATERIALS=<collected materials> node --test apps/national-airspace-monitor/tests/*.test.cjs` | 38 tests, 38 pass, 0 fail |
| `npm run app:verify -- --app apps/national-airspace-monitor` | `passed: true`, 56 checks, stages business and event-example passed |
| `npm run app:verify -- --app apps/national-airspace-monitor --with examples/apps/mail` | `passed: true`, 56 checks, stages business and event-example passed |
| `node apps/national-airspace-monitor/examples/mail-integration/run.cjs` | `PASS: National Airspace Monitor -> Messaging -> Mail, 6 cases.` Full output: `mail-integration.txt` |
| `node apps/national-airspace-monitor/tests/browser.test.cjs` | `PASS 35 browser checks` (Playwright 1.63.0, its Chromium headless, 1440 x 900 and 390 x 844). Screenshots and `report.json`: `browser/` |
| `node apps/national-airspace-monitor/scripts/import-corpus.cjs --check --materials <collected materials>` | Dataset is up to date: 1462 advisories (1331 real, 131 generated), 343 events, 296 planned, 50 airports (49 with coordinates), 1 captures |
| `node apps/national-airspace-monitor/scripts/build-contracts.cjs --check` | Contracts are up to date. |
| `node apps/national-airspace-monitor/scripts/coverage.cjs --check` | OK: evidence/coverage.json matches the corpus |
| `node runtime/sdk/sync.cjs --check` | Shared schemas, reference helpers and derived declarations match. |
| `contribution/gui.json` against `runtime/contracts/schemas/gui.schema.json` | valid (also `contribution.json` and `app.json` against their schemas) |
| Layout comparison (`layout/`) | Incomplete: App pages measured, reference pages not captured (nasstatus.faa.gov and www.fly.faa.gov refused by this environment's proxy). See `layout/README.md` |

The browser test loads Playwright from the checkout (`npm ci` installs it) or from `NODE_PATH`; it was run here
with a global Playwright 1.63.0: `NODE_PATH=<global node_modules> node apps/national-airspace-monitor/tests/browser.test.cjs`.
Without Playwright it prints SKIP and exits 0. If Playwright's own Chromium is missing it uses a local Chrome
(`PALE_CHROME`, or `/usr/bin/google-chrome`, `chromium`, `chromium-browser`).

## Data and coverage

`node apps/national-airspace-monitor/scripts/coverage.cjs` (full output kept as `coverage.json`, `--json`):

| America/New_York month | 2026-11 | 2026-12 |
| --- | --- | --- |
| Real advisories | 859 | 472 |
| Generated advisories (labelled) | 69 | 62 |
| Real events | 132 | 89 |
| Generated events (labelled) | 62 | 57 |
| Status captures | 0 | 1 |
| UTC days real / generated fill / missing / not collected yet | 10 / 20 / 0 / 0 | 6 / 20 / 0 / 5 |
| Web-archive advisories (data owner) | [owner to fill] | [owner to fill] |
| Web-archive status captures (data owner) | [owner to fill] | [owner to fill] |
| Live feed polls (data owner) | [owner to fill] | [owner to fill] |

Three real closures started before 2026-11-01 (still active in the window) and are counted outside these months.
The owner's counts come from `../dataset/collection-owner.json`, all null until the final collection (live feed
polls of 2026-12-27 to 2026-12-31 and web-archive recovery for November and December 2026) is imported.

Missing days. Each UTC day of the window carries a label in `corpus.json` `coverage.days`: `real`,
`generated_fill`, `missing` or `not_collected_yet`. A day of the fill window (2026-11-01 to 2026-12-26) with no
collected advisory is filled by `nam-backfill` 1.0.0 (seed `nam-backfill-2026-12`): 1 to 3 ground delay programs,
about a third later cancelled, and 0 to 3 airport arrival delays, drawn from real records at the same airport; never a
ground stop, closure, deicing or zero-capacity state. Days after the fill window stay empty. Every generated
advisory and event carries `provenance.kind: generated` with generator, version, seed and template advisory. Reads
for a day that is not `real` return a `coverage` field with the label and a note; the web pages show that note above
the results and badge generated rows "Generated (labelled)". Details: `../dataset/README.md`.

## Web Host pages and browser acceptance

`node runtime/web/server.cjs --app national-airspace-monitor --registry apps/national-airspace-monitor/registry.json --run web-demo`
serves the pages; every value comes from an MCP read and every change is an MCP write (routes, map projection and
pages in `../gui/README.md`). `tests/browser.test.cjs` clicks real controls and checks each write in App state
through a separate Infra MCP connection. It also checks that the basemap loads from the package at 2048 x 1231, the
credit line, the DEN marker position against the catalog coordinates, that HNL and SFA are listed but not placed,
reload, back, phone width, no page errors, no request leaving the local Host and that the page never loads the
dataset file.

Ordered start / action / result sequences (from `browser/report.json`):

| # | Workflow | Start | Action | Result |
| --- | --- | --- | --- | --- |
| 1 | filter by type | National status | Untick all types except Closure, Apply | 7 closure rows |
| 2 | open an advisory from an airport | DEN airport page | Click the ground stop advisory | /advisories/nam-adv-20261206-055 |
| 3 | follow and unfollow | DEN airport page | Follow this airport; reload; Followed airports, Unfollow | follow added then removed |
| 4 | follow an unknown airport (error path) | Followed airports | Follow XYZ | Airport XYZ is not in the airport catalog. |
| 5 | search by airport and date | Search | EWR, 2026-12-01 to 2026-12-06 | 4 events |
| 6 | invalid trip (error path) | Add a trip | EWR 08:00 to DEN 05:30 same day, Save trip | Trip leg 1: the arrival is not after the departure. |
| 7 | create a trip | Saved trips, Add a trip | EWR to DEN, Dec 6 08:00 to 10:10, Save trip | trip-lena-16 with 3 matching events |
| 8 | edit a trip | Trip page, Edit trip | Rename, move to Dec 20, add DEN to EWR leg, Save trip | 2 legs |
| 9 | delete a trip | Trip page | Delete trip | trip removed |
| 10 | preferences | Alert preferences | Untick Deicing, threshold 45, Save; then 900 | saved; 900 refused: The minimum delay threshold must be a whole number of minutes from 0 to 600. |
| 11 | acknowledge an alert | Alert history after the EWR ground stop event | Acknowledge | al-lena-0043 acknowledged |
| 12 | stale form conflict | BOS airport page loaded before another change | Unfollow | This page changed since it was loaded. Refresh before trying again. |

Also checked in the same run: the scenario event `examples/scenario.json` (ground stop at EWR, applied over Infra
MCP) shown on the map and in the list; the closure rows with scope and verbatim reason; the trip page
listing the DEN ground stop and delays as affecting the arrival and the EWR general aviation closures as excluded
by scope; the write after a stale conflict going through after Refresh; advisories of the current and previous
day; planned events.

Screenshots (`browser/`): 01 national status with the map, 02 closures only, 03 DEN airport, 04 advisory, 05
search, 06 trip created, 07 alerts, 08 stale conflict, 09 national status at phone width.

## Map

The USGS National Map basemap is stored in the package (`../gui/public/usgs-basemap-conus.png`, attribution in
`../gui/BASEMAP-ATTRIBUTION.md`) and credited under the map and in the footer. Its real extent (latitude 19.2683 to
54.7317, not the requested 24 to 50) and the check against six state capitals are in `../gui/README.md`; the
export service itself (basemap.nationalmap.gov) is refused by this environment's proxy, so the extent could not be
read from the service.

## Mail demonstrations

See `mail-integration.txt` (six cases through the real Mail App, `examples/apps/mail`) and `../SPEC.md`.
