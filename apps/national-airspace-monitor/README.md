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
| `src/events.cjs` | Infra event payloads and handlers |
| `dataset/corpus.json` | The dataset (see `dataset/README.md`) |
| `scripts/import-corpus.cjs` | The importer: collected materials to `dataset/corpus.json` (`--check` for a byte-identical rebuild check) |
| `scripts/importer/` | Advisory and capture readers, event derivation, the `nam-backfill` generator |
| `scripts/build-contracts.cjs` | Writes `tools.json`, schemas, fixtures, `FUNCTIONS.md` and declaration lists (`--check`) |
| `scripts/seed-travelers.cjs` | Expands `dataset/travelers.json` into the traveler seeds |
| `tests/business.test.cjs` | App-only business tests (loaded by `app:verify`) |

## Commands (repository root)

```sh
node --test apps/national-airspace-monitor/tests/*.test.cjs
npm run app:verify -- --app apps/national-airspace-monitor
node apps/national-airspace-monitor/scripts/import-corpus.cjs --materials <dir> [--check]
node apps/national-airspace-monitor/scripts/build-contracts.cjs [--check]
node apps/national-airspace-monitor/examples/run.cjs
```

Replacing the dataset with the final collection is one importer run followed by `build-contracts.cjs`; see `dataset/README.md`.

## Accounts and time

Travelers are separate accounts in one instance (`fixtures/seed.json`: six travelers; `fixtures/smoke.json`: two). Account tools take an optional `account_id` and default to the seed's active account. Each traveler binds to one person in `fixtures/binding.json`. The fixture clock is 2026-12-06 12:25 EST (17:25 UTC), just after the real status capture, so the national page shows the real state of that moment. Tool names, status and limitations: `FUNCTIONS.md` and `app.json`.
