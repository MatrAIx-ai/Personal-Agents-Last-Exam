# Evidence index

Verified on 2027-01-01 in the PR checkout (head f86f32c plus the final-collection import in the working tree), Node
v22.23.5, commands from the repository root. `<earlier>` is the earlier materials directory (`nam-materials`) and
`<final>` the final collection of 2027-01-01 (`nam-final-dataset-jan1`):

| Command | Result |
| --- | --- |
| `node --test apps/national-airspace-monitor/tests/*.test.cjs` | 39 tests, 38 pass, 0 fail, 1 skipped (the importer rebuild check, which needs `NAM_MATERIALS`; the browser test file counts as 1) |
| `NAM_MATERIALS=<earlier>:<final> node --test apps/national-airspace-monitor/tests/*.test.cjs` | 39 tests, 39 pass, 0 fail |
| `NAM_MATERIALS=<final> node --test apps/national-airspace-monitor/tests/business.test.cjs` | the rebuild check fails, as expected: the final collection alone lacks the 84 advisories of 2026-12-01, the status snapshot and 38 advisory texts that only the earlier crawl holds |
| `npm run app:verify -- --app apps/national-airspace-monitor` | `passed: true`, 56 checks, stages business and event-example passed |
| `npm run app:verify -- --app apps/national-airspace-monitor --with examples/apps/mail` | `passed: true`, 56 checks, stages business and event-example passed |
| `node apps/national-airspace-monitor/examples/mail-integration/run.cjs` | `PASS: National Airspace Monitor -> Messaging -> Mail, 6 cases.` Full output: `mail-integration.txt` |
| `node apps/national-airspace-monitor/tests/browser.test.cjs` | `PASS 35 browser checks` (Playwright 1.63.0, its Chromium headless, 1440 x 900 and 390 x 844). Screenshots and `report.json`: `browser/` |
| `node apps/national-airspace-monitor/scripts/import-corpus.cjs --check --materials <earlier> --materials <final>` | Dataset is up to date: 5620 advisories (5616 real, 4 generated), 885 events, 1061 planned, 81 airports (80 with coordinates), 1 captures, 186 indexed feed polls, 17 outside the window, 197 import notes, 3 files skipped |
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

`node apps/national-airspace-monitor/scripts/coverage.cjs` (full output kept as `coverage.json`, `--json`, with the
per UTC day table):

| America/New_York month | 2026-11 | 2026-12 |
| --- | --- | --- |
| Real advisories | 2705 | 2895 |
| Generated advisories (labelled) | 0 | 4 |
| Real events | 449 | 429 |
| Generated events (labelled) | 0 | 4 |
| Status captures (real) | 0 | 1 |
| Live feed polls, index only (no XML) | 0 | 182 |
| UTC days real / generated fill / missing / not collected yet | 30 / 0 / 0 / 0 | 30 / 1 / 0 / 0 |
| Live database advisories, by UTC date (data owner) | 2710 | 2901 |
| Web-archive advisories (data owner) | 0 | 0 |
| Web-archive status captures (data owner) | not reported by month | not reported by month |
| Live feed polls (data owner) | 0 | 182 |

Outside these two months (America/New_York): 16 advisories issued on 2026-11-01 before 04:00 UTC (still
2026-10-31 in New York), 3 real closures that started before 2026-11-01 and are still active in the window, and 4 feed polls
of 2027-01-01. Outside the window: 17 real advisories dated 2027-01-01 (of the 20 the owner collected before the loop
exited at 07:59 UTC; 3 are pages without an advisory), listed in `corpus.json` `outside_window` and not served. The
owner reports 21 web-archive status captures in total, without a split by month and not delivered as files; with the
186 live polls they make the 207 feed files the owner holds (`../dataset/collection-owner.json`).

Real advisories per day against the owner's per-day counts: every UTC day holds the owner's count less the saved
pages without an advisory (79 in the window: collector `parse_error` "header not found" or "No message."; 35 of them
on 2026-12-26), with one exception, 2026-12-01 (see below). In the window: 5,611 reported, 79 not imported, 84 added
from the earlier crawl: 5,616 real advisories.

Zero days. 2026-12-01 and 2026-12-14 returned zero advisory links from the FAA database to the final collection
(`list_links=0`, `failed=0`): real zero returns, not fetch failures, labelled `source_zero_return` with the owner's
note in `coverage.days`, in the coverage report and in every read of those days. 2026-12-01 still holds the 84
advisories the earlier crawl of 2026-12-06 saved; 2026-12-14 has no advisory in any delivered source.

Missing days. Each UTC day of the window carries a label in `corpus.json` `coverage.days`: `real`,
`generated_fill`, `missing` or `not_collected_yet`. A day of the fill window (2026-11-01 to 2026-12-26) with no
collected advisory is filled by `nam-backfill` 1.0.0 (seed `nam-backfill-2026-12`): after the final collection that
is 2026-12-14 only, with 4 advisories (a ground delay program and 3 airport arrival delays), drawn from real records
at the same airport; never a ground stop, closure, deicing or zero-capacity state. Every generated advisory and event
carries `provenance.kind: generated` with generator, version, seed and template advisory. Reads for a day that is
not `real` return a `coverage` field with the label and a note; the web pages show that note above the results and
badge generated rows "Generated (labelled)". No status snapshot is generated: the one real status capture is that of
2026-12-06 17:21 UTC, and the 186 live polls are provenance only until their XML is delivered. Details:
`../dataset/README.md`.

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
| 11 | acknowledge an alert | Alert history after the EWR ground stop event | Acknowledge | al-lena-0130 acknowledged |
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
