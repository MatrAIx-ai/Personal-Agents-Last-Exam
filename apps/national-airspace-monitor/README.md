# National Airspace Monitor

A fictional national airspace status website modeled on the NAS Status page and the ATCSCC advisories view (approved proposal `proposals/environment/national-airspace-monitor.md`, PR #421). The FAA name and seal are not used. The status content is real: collected ATCSCC advisories and airport status feed captures, trimmed into `dataset/corpus.json`. Traveler accounts are generated and App-modeled (the reference site has no accounts).

## Layout

| Path | What it is |
| --- | --- |
| `service.cjs`, `plugin.cjs` | Launcher and Core hooks |
| `src/corpus.cjs` | Loads `dataset/corpus.json` once; every read is gated by the run's virtual now |
| `src/overlay.cjs` | Run overlay written by events (added events and changes); the corpus never changes |
| `src/operations.cjs` | MCP tool handlers |
| `src/model.cjs` | Seed validation, record enumeration |
| `src/matching.cjs` | Which saved legs an event affects (airport, side, time, scope) |
| `src/alerts.cjs` | Alert records and queued Mail copies; seeded alert history |
| `src/events.cjs` | Infra event payloads and handlers, ID rule |
| `src/publisher.cjs` | Sends queued Mail copies through Messaging and records each outcome |
| `SPEC.md` | Business rules: time, matching, alerts, Mail copies, events and IDs |
| `dataset/corpus.json` | The dataset (see `dataset/README.md`) |
| `scripts/import-corpus.cjs` | The importer: collected materials (one or more directories) to `dataset/corpus.json` (`--check` for a byte-identical rebuild check) |
| `scripts/importer/` | Advisory and capture readers, event derivation, the `nam-backfill` generator |
| `scripts/build-contracts.cjs` | Writes `tools.json`, schemas, fixtures, `FUNCTIONS.md` and declaration lists (`--check`) |
| `scripts/seed-travelers.cjs` | Expands `dataset/travelers.json` into the traveler seeds |
| `scripts/importer/airportsdata.cjs` | Airport reference table (coordinates, names, time zones) from the airportsdata package |
| `tests/business.test.cjs` | App-only business tests (loaded by `app:verify`; includes the importer, matching and event cases) |
| `gui/` | Web pages on the shared Web Host, the stored USGS basemap and its attribution (see `gui/README.md`) |
| `contribution/gui.json` | `pale.web` extension: page, controller, style, `root` `gui/public` |
| `tests/browser.test.cjs` | Browser acceptance: real clicks, each write checked in App state over Infra MCP |
| `scripts/coverage.cjs` | Coverage report by America/New_York month and by UTC day, with the data owner's collection counts (`--write`, `--check`) |
| `dataset/collection-owner.json` | Final-collection counts reported by the data owner (2027-01-01) |
| `evidence/` | Results of every check, browser sequences and screenshots, coverage, layout capture (see `evidence/README.md`) |
| `examples/mail-integration/run.cjs` | National Airspace Monitor to Messaging to the real Mail App, six cases (output in `evidence/mail-integration.txt`) |

## Commands (repository root)

```sh
node --test apps/national-airspace-monitor/tests/*.test.cjs
npm run app:verify -- --app apps/national-airspace-monitor
npm run app:verify -- --app apps/national-airspace-monitor --with examples/apps/mail
node apps/national-airspace-monitor/examples/mail-integration/run.cjs
node apps/national-airspace-monitor/scripts/import-corpus.cjs --materials <earlier materials> --materials <final collection> [--check]
node apps/national-airspace-monitor/scripts/build-contracts.cjs [--check]
node apps/national-airspace-monitor/examples/run.cjs
node apps/national-airspace-monitor/tests/browser.test.cjs
node apps/national-airspace-monitor/scripts/coverage.cjs [--check]
node runtime/web/server.cjs --app national-airspace-monitor --registry apps/national-airspace-monitor/registry.json --run web-demo
```

The dataset is built from the earlier materials and the final collection of 2027-01-01 in one importer run followed by `build-contracts.cjs`; see `dataset/README.md`.

## Accounts and time

Travelers are separate accounts in one instance (`fixtures/seed.json`: six travelers; `fixtures/smoke.json`: two). Account tools take an optional `account_id` and default to the seed's active account. Each traveler binds to one person in `fixtures/binding.json`. The fixture clock is 2026-12-06 12:25 EST (17:25 UTC), just after the real status capture, so the national page shows the real state of that moment. Tool names, status and limitations: `FUNCTIONS.md` and `app.json`.
