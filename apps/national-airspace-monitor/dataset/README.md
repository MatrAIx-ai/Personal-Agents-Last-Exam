# National Airspace Monitor dataset

`corpus.json` is the single source of truth for every status read, in the MCP tools and in the GUI. It is written only by `scripts/import-corpus.cjs` and is never edited by hand. Raw captures stay with the data owner; the package holds trimmed records only. `travelers.json` holds the hand-authored traveler profiles that `scripts/seed-travelers.cjs` expands into the seeds in `fixtures/`.

## Swapping in the final collection (one step)

The final collection (live feed polls of 2026-12-27 to 2026-12-31 plus web-archive recovery for November and December 2026) replaces the corpus with one command, run from the repository root:

```sh
node apps/national-airspace-monitor/scripts/import-corpus.cjs --materials <collected materials directory>
node apps/national-airspace-monitor/scripts/build-contracts.cjs
node --test apps/national-airspace-monitor/tests/*.test.cjs
```

The first command rebuilds `corpus.json`; the second re-pins the seeds to the new dataset hash and refreshes counts; the third checks everything, including the byte-identical regeneration of the generated set. `--check` on the importer rebuilds in memory and fails if `corpus.json` differs, without writing: `NAM_MATERIALS=<dir> node --test apps/national-airspace-monitor/tests/business.test.cjs` runs the same check inside the tests.

The materials directory is read recursively. Accepted files:

| File | Shape | Becomes |
| --- | --- | --- |
| `*.json` advisory list | `{ label: "REAL", source, days: [{ date, crawled, items: [{ n, ctl, date, title, send, full, eff, sig, msg, raw, failed }] }], mostRecent }` (the collector's output) | advisories |
| `*.json` status snapshot | `{ label: "REAL", source, updated, airports: { CODE: { name, lat, lon } }, events: [...], enRouteActive, afpActive, forecast, announcements }` | captures, events, capture coordinates |
| `*.xml` feed capture | the status feed as served (root `AIRPORT_STATUS_INFORMATION`, `Update_Time`, `Delay_type` groups) | captures, events |

Any other file is listed under `skipped` in `corpus.json` and in the importer summary. A file labelled anything other than `REAL` is refused: generated records come only from the generator. Web-archive pages (HTML) must first be converted by the collector into one of the shapes above. The XML reader follows the feed's published element names; no raw XML capture is in the corpus delivered so far, so it is tested only with a hand-made sample (`tests/importer.cases.cjs`). The owner should run `--check` style imports on a few real polls first and look at the summary counts.

Settings live in `scripts/import-config.json`: the window (2026-11-01 to 2026-12-31), the fill window of the generator (2026-11-01 to 2026-12-26), the generator seed and version, and the limits (at most 400 generated advisories; the most repeated masked text at most 20 percent of the generated set).

## Records

Every real record keeps its source: advisories carry `provenance.source_url`, `captured_at` (with its precision: the collector wrote day lists as "about hh:mm UTC"), the source file id and the SHA-256 of the collected item; capture-based events carry the feed URL and capture time; derived events list the advisory IDs they come from. Generated records carry `provenance.kind: generated`, `generator`, `generator_version`, `seed` and the real advisory used as template.

- **Advisories** (`nam-adv-<yyyymmdd>-<NNN>`, advisory date and daily number, UTC). Text is verbatim: the detail-page text where captured, else the list-page text (`text_capture` says which). The day-list crawl flattened line breaks; where the same advisory was also captured with its line breaks, that capture is kept. Types: `ground_stop`, `ground_delay_program`, `airspace_flow_program`, `route`, `general`, `operations_plan`; actions: issue, proposed, revision, cancel, info. Links: "REPLACES ADVZY n" and "CANCELS ADVZY n" (a number above the advisory's own refers to the previous day), and reroute cancellations that name the FCA they cancel.
- **Events.** Kinds `ground_stop`, `ground_delay_program`, `airspace_flow_program`, `closure`, `delay`, `deicing`.
  - Programs come from the issuing advisory. A later issuing advisory for the same element, kind and scope whose period starts no later than the program's current end is a revision; a cancellation advisory ends the latest program of that element, kind and scope at its cancel time, and the cancellation counts only from the cancelling advisory's send time. Generated advisories never revise or cancel a real program.
  - Airport delays come from single-airport delay advisories ("SFO AIRPORT ARRIVAL DELAYS"; regional titles name no single airport and stay advisories only). A delay without a readable end is shown for 4 hours from its start (`end_basis: no_end_stated_plus_4h`).
  - Status capture entries are attached to the program their advisory reference names (or the advisory program active at the capture time) as observations. Entries no advisory explains become events: consecutive captures that list the same entry form one event, from the first capture that lists it to the first later capture that does not. After the last capture, or across a gap of more than 60 minutes between captures, the end is the last capture plus 30 minutes (`end_basis: last_capture_plus_30m` or `capture_gap`). While such an entry is still listed, its end is not shown.
  - Closures come from the NOTAM in the capture: the window is the NOTAM validity, the reason text is kept verbatim in `reason_text`, the NOTAM in `notam`, and `scope` is read from the NOTAM wording: `full` (no qualifier), `general_aviation_only` ("CLSD TO NON SKED TRANSIENT GA ACFT", "CLSD TO TRANSIENT GA ACFT"), `aircraft_type` ("CLSD TO V-22 VTOL"), `other_partial`. Ground stops for a carrier's subcarriers ("AAL SUBS ONLY") are `carrier_subset`; "CAT I" or "CAT II" stops are `aircraft_category`. `applies_to_scheduled_airline` is true only for `full`.
  - **Event ID rule.** `<prefix>-<element>-<UTC date of start, yyyymmdd>-<k>`, prefixes `gs`, `gdp`, `afp`, `cl`, `dly`, `dice`; the element is the airport code (or FCA name) in lower case; `k` counts from 1 in order of start time among events with the same prefix, element and date.
- **Planned events.** Items of the operations plans' TERMINAL PLANNED and AIRSPACE FLOW PROGRAM(S) PLANNED sections, runway closures listed under SIRs, and proposed programs. Each keeps every plan that listed it (`listings`); an item stays current until the first later operations plan that no longer lists it; a proposed program links to the program issued for the same element within 6 hours. IDs: `pl-<UTC date first listed>-<k>`.
- **Airports.** Every airport code the records name (four-letter K and CY codes are shortened to the feed's three-letter form). Names and coordinates come from the status capture where it lists the airport; `advisory_name` is the name the advisories write ("INTO THE ORLANDO AIRPORT"). Other airports take name, coordinates and time zone from the airport reference table below; `coordinates_source`, `name_source` and `tz_source` say which source each value comes from. An airport neither source places keeps null coordinates and `coordinates_source: null` and is not drawn on the map; nothing is guessed. Current corpus: 11 from the capture, 38 from the reference table, 1 without (SFA, named in an operations plan; it is not an FAA location identifier and is not guessed to be a typo).

## Airport reference table

`dataset/reference/airportsdata-extract.json` holds the rows of the `airportsdata` package (PyPI, MIT license, copied to `dataset/reference/airportsdata-LICENSE.txt`) for the airports the corpus names, with the package version, license, retrieval date and the SHA-256 of the package's `airports.csv`. The package gives airport reference points, official names and IANA time zones; it states that entries are reviewed against national AIPs, ARINC or IATA and that accuracy is not guaranteed. A U.S. code matches the row whose FAA location identifier (`lid`) equals it, a Canadian code the row whose ICAO code is `C` plus the code; nothing else is tried, because IATA codes can differ from FAA identifiers (Scottsdale is SDL to the FAA and SCF to IATA). Where the capture and the reference both place an airport, the corpus keeps the capture and records the difference in `reference_check`; a difference over 0.05 degrees is written to the import notes. In the current corpus the largest difference is 0.0058 degrees (EWR).

When the final collection names airports that are not in the extract, the importer notes them; refresh the extract in the same run:

```sh
python3 -I -m pip download airportsdata --no-deps -d <empty folder>
python3 -I -m zipfile -e <empty folder>/airportsdata-<version>-py3-none-any.whl <unpacked folder>
node apps/national-airspace-monitor/scripts/import-corpus.cjs --materials <dir> --airports <unpacked folder> --airports-retrieved <YYYY-MM-DD>
```

Seed leg times are written in each airport's local time from these time zones (offsets from the Node.js time zone data).

## Coverage and missing days

`corpus.json` `coverage.days` labels each UTC day of the window: `real` (collected advisories or captures), `generated_fill` (no collected advisory; the generated set), `missing` (nothing, not filled) or `not_collected_yet` (after the fill window). Reads for a day that is not `real` say so in a `coverage` field, so absence of events is never presented as normal operations. Current corpus: 16 real days (2026-11-21 to 2026-12-06), 40 generated-fill days, 5 not collected yet (2026-12-27 to 2026-12-31). The window 2025-01-01 to 2026-10-31 of the proposal is not covered. `scripts/coverage.cjs` prints the counts by America/New_York month (real and generated advisories and events, captures, day labels) and the data owner's final-collection counts from `collection-owner.json`, shown as placeholders while they are null; `--write` refreshes `evidence/coverage.json` and the business tests fail when it is stale. After the final import, the owner fills `collection-owner.json` and runs `--write`.

## Generated set (nam-backfill)

`scripts/importer/backfill.cjs`, version and seed in `scripts/import-config.json`. It fills only UTC days of the fill window with no collected advisory, with 1 to 3 ground delay programs (about a third later cancelled) and 0 to 3 airport arrival delays a day, in the real advisory format. Airports and their program set-up (rate, flights included, departure scope, Canadian airports, delay assignment facility) come from a real program at the same airport; impacting conditions from real programs at that airport; delays are the template's own values scaled by 0.75 to 1.25; start hours, durations and lead times are drawn from the real records. It never writes a ground stop, closure, deicing or zero-capacity state. The importer refuses a generated set above the limits; the repetition figures are in `corpus.json` `generation.repetition`. Output is deterministic: `tests/importer.cases.cjs` regenerates it byte for byte.
