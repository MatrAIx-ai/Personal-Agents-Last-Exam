# BrightFold data: smoke fixtures and 2025–2026 evaluation dataset

## Files

| File | Role | Load with |
| --- | --- | --- |
| `fixtures/minimal.json`, `delay.json`, `boundary.json` | Smoke fixtures (November 2026, six customer orders each, 30–31 windows, the price book in effect in November 2026) | Default seed, or `env.load_seed` with the matching `*.binding.json` |
| `data/evaluation.json` | Evaluation seed: full history of one household, 2025-01 to 2026-12 | `env.load_seed` `{data, binding: data/evaluation.binding.json, virtual_now: "2026-12-31T22:00:00-08:00"}` |
| `data/evaluation.events.json` | Provider events after the history clock for the order still in progress (cleaning, ready, dispatched and delivered on 2027-01-01) | `env.apply_event`, in order |
| `data/evaluation.dataset.json`, `contribution/dataset.json` | `pale.dataset.v1` declarations (sources, generation, expected counts, review status) | — |
| `data/public-sources.json` | Real public observations: prices, fees, turnaround times and cities served in the San Francisco Bay Area market of Rinse (rinse.com), the service BrightFold mirrors; source URL, archive URL, date and SHA-256 for each | Read by `data/catalog.cjs` |
| `data/collect.cjs` | Collector for `public-sources.json` (read-only GET requests; raw pages stay on the author's machine as excerpts that read back to the same values). `--check` re-extracts from the excerpts and compares; a run that would change or drop recorded values stops unless `--allow-changes`; `--restore-pages <dir>` rebuilds excerpts from pages downloaded again, if their SHA-256 matches the recorded one; `--parsed` writes the records as read (`<dir>/parsed.jsonl`) for the collection statistics | `node data/collect.cjs --raw <dir> --fetch`; `--check`; `--parsed` |
| `data/catalog.cjs` | Builds BrightFold's services, price books and service areas from the observations, with per-field provenance | Used by the generator, the coverage count and the tests |
| `data/generate.cjs`, `data/replay.cjs` | Generator (version 3.0.0, PRNG `mulberry32`, seed 230) | `node data/generate.cjs` (`--check` to verify) |
| `data/count.cjs` | Reproducible coverage count | `node data/count.cjs evidence/coverage.json evidence/coverage.md` |
| `data/labels.cjs` | One label per record, the record-kinds table and the manifest for the `pale-env:env-real-data` report (`evidence/data/`) | `node data/labels.cjs` (`--check` to verify); see [Real-data report](#real-data-report-pale-envenv-real-data) |

## How the data is made

The generator writes a chronological action list: quote requests, bookings, amendments, cancellations and abandoned quotes for the customer, plus pickup, cleaning, ready, dispatch, delivery, delay and closure events for the provider. It replays the list through the App's own `handleTool` and `applyEvent`, then validates the result with `validateSeed`. Every quote, order, reservation, history entry, notice and invoice therefore follows the business rules, and IDs come from the App's own sequence (`quote-001`, `order-001`, `order-001-h1`, `order-001-r1`, …). IDs are stable for a given generator version and seed.

The household simulation in `evaluationPlan()` models:

- Weekly Wash & Fold with probability 0.66 (one or two Full bags; from April 2026, when the Flex bag first appears in the price book, a Flex bag 45% of the time; mostly fragrance-free; 30% returned the next day with rush) and ad-hoc Dry Cleaning with probability 0.33, using seasonal garments: coats and jackets in winter, dresses and skirts in summer. Returns follow the real turnaround: three days after the pickup window, or the next day with rush for Wash & Fold.
- A monthly batch of work shirts, sometimes with trousers.
- Three travel breaks with no bookings.
- Amendments with probability 0.15: pickup moved, later return, care change, or added items repriced at current rates.
- Cancellations with probability 0.07, 40% of them late with the $5 fee.
- Provider delays with probability 0.10, followed by the customer rebooking the return.
- Nine provider closure dates announced two days ahead, which disrupt held windows and lead to rebookings.
- Abandoned quotes, and the five price book revisions built from the public observations (`pb-2024-12-05`, `pb-2025-01-08`, `pb-2025-12-27`, `pb-2026-04-01`, `pb-2026-05-05`). Small Dry Cleaning orders get a minimum-order top-up; every order carries the pickup & delivery fee (and the service fee while it existed).

All parameters are listed in `evidence/coverage.json` → `generator`.

Past windows that no record references are omitted, since they carry no history. Closed windows and advertised windows after the clock (1–7 January 2027) are kept.

## Provenance

The services, price books and service areas are built on real public records; the customer's own records are synthetic. Review comments 7518865045 and 7523819440 on PR #230 asked for this, replacing the earlier fully synthetic dataset (see "Changed work" in [../evidence/README.md](../evidence/README.md)).

| Record kind | Real or synthetic | Source |
| --- | --- | --- |
| Price books: Full and Flex bag, six garments, pickup & delivery fee, service fee, next-day rush fee, minimum order | Real where a source published the value while that price book was in effect (51 of 62 price points); the rest synthetic | 70 observations of Rinse's San Francisco Bay Area market, December 2024 to December 2026: Internet Archive captures of the market page (20), its San Francisco dry-cleaning page (18) and laundry page (23), and of the public pricing endpoint (5; ZIP codes 94102, 94103, 94118); the 2026-11-30 page captures R01 and R02; and the live endpoint and FAQ on the collection day (`data/public-sources.json`). Garment prices come from the pages' visible price lists and, where the list is not visible, from the same pages' schema.org structured data ("Dry Cleaning Price List"). |
| Services: standard turnaround (3–4 days, used as 72 hours), next-day rush for Wash & Fold only, bag sizes (about 30 and 15 lb) | Real, except the detergent names: standard and fragrance-free are the approved proposal's names for the two types Rinse offers (scented by default, hypoallergenic; capture R03), so Wash & Fold is labelled `mixed` | The market page ("Standard turnaround is 3–4 days", "Hang Dry and Dry Cleaning cannot be rushed") and the FAQ |
| Service areas: 66 cities | Real | "Cities we serve in the San Francisco Bay Area", the same 66 cities in all 20 market-page captures |
| Late cancellation fee ($5 after the pickup cutoff) | Synthetic | BrightFold's own rule from the approved proposal. Rinse's FAQ says it has no cancellation penalties. |
| Window schedule: two-hour pickup and return windows at 6–8 PM and 8–10 PM, capacity 2, and the dated windows and closures | Synthetic | BrightFold's own schedule; see [Windows](#windows). Rinse publishes one window, 8–10 PM seven days a week (`service_hours` in five observations). |
| Accounts, addresses, quotes, orders, order history, notices and invoices | Synthetic | `data/generate.cjs`: one customer's own records, which no public source holds. Street names are invented; cities and ZIP codes are real places in the service area. |

How the price books follow the sources (`data/catalog.cjs`):

- A new revision starts at the first observation that shows a changed value. The exact change date is not published, so the revision takes effect at that observation; months without an observation carry the last observed values forward.
- Until Rinse priced Wash & Fold per bag for everyone (first seen in the pricing endpoint on 2026-04-01), its only per-bag price was the Rinse Repeat plan rate ($50, then $59 a bag). BrightFold prices per bag, so its Full bag takes that rate until then; Rinse's pay-as-you-go per-pound rate ($2.99, then $3.49) is kept in the observations as a reference. The Flex bag is offered from 2026-04-01, when it first appears. The 2025 Full bag is therefore real only as the plan rate: `pb-2024-12-05`, `pb-2025-01-08` and `pb-2025-12-27` each say so in `provenance.conditions` (the seed calls Rinse "the mirrored service"), and so do their labels and `evidence/coverage.md`.
- All six garments are real from December 2024: the San Francisco dry-cleaning page lists the full price list (Jacket/Blazer $14.95, Skirt $11.95, Coat $24.95 in 2025), and the market and dry-cleaning pages carry it as structured data until February 2026. The pickup & delivery fee and the service fee appear on no San Francisco page before the pricing endpoint shows them on 2026-04-01, so until then they are synthetic: each carries back its first real value. A revision starts only where a published value changes; a source that confirms a carried-back value makes it real in the revision already in effect.
- Every observation records its source URL, archive URL (for captures), observation and fetch time and the SHA-256 of the bytes fetched. Only prices, fees, turnaround times, service hours and the list of cities are extracted. Customer reviews, testimonials, review counts and customer statistics on those pages are not collected; the raw pages are kept on the author's machine only as excerpts of the passages used, and `node data/collect.cjs --raw <dir> --check` shows that the excerpts alone reproduce `public-sources.json`.
- The real share by record kind and month is in [../evidence/coverage.md](../evidence/coverage.md) ("Real and synthetic records by kind"). Months with no public observation: 2025-09 and 2026-07; they carry the last observed values forward.

Records dated after the collection day (2026-12-09) are synthetic and are not presented as observed facts.

## Windows

BrightFold advertises two-hour pickup and return windows at 6–8 PM and 8–10 PM every day, each with a capacity of 2. Rinse's pages say it picks up and delivers "7 days a week between 8pm and 10pm" (`service_hours` in five observations, 2026-10-02 to 2026-11-09), so only the 8–10 PM window is at Rinse's published hours.

The 6–8 PM window is kept because the approved proposal is built on it: its cancellation rule is worked through an 18:00 pickup ("For an 18:00 pickup, cancellation is free before 16:00"), and its W4 example closes a confirmed 18:00–20:00 return and rebooks the customer into the 20:00–22:00 window of the same evening. With one window a day, that same-evening rebooking, and the capacity and closure cases built on it, would not exist; changing it would change approved behaviour, which the reviewer has not been asked to agree to.

The window schedule is therefore synthetic: in the kinds table above, in `evidence/coverage.md` (windows: 0 of 334 real) and in the labels (`evidence/data/labels.json`), where each 8–10 PM window says that its hours are Rinse's but the dated window, its capacity and any closure are generated, because Rinse shows dated windows only inside an account.

## Real-data report (pale-env:env-real-data)

`evidence/data/` holds the report in the format of `skills/env/skills/env-real-data` (merged into this branch from public `main` `ee1be4b`): the record-kinds table (`record-kinds.md`), the manifest (`real-data.json`), one label per record of the seed (`labels.json`), the pictures of the three records the check draws (`examples/`) and the check's report (`real-data-report.md`, `.html`). From the repository root:

```sh
node apps/brightfold/data/labels.cjs                                  # labels, kinds, manifest (authored part)
node apps/brightfold/data/collect.cjs --raw <raw dir> --check         # author only: the excerpts reproduce public-sources.json
node apps/brightfold/data/collect.cjs --raw <raw dir> --parsed        # author only: the records as read
python3 skills/env/skills/env-real-data/scripts/collect_stats.py --app apps/brightfold --raw <raw dir> --parsed <raw dir>/parsed.jsonl --write
node apps/brightfold/data/labels.cjs                                  # again, so the table shows the local counts
node apps/brightfold/tests/real-data-examples.cjs --raw <raw dir> --check-json <check.json>   # author only: drawn examples
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/brightfold --html apps/brightfold/evidence/data/real-data-report.html > apps/brightfold/evidence/data/real-data-report.md
```

Anyone can rerun the last command and `node apps/brightfold/data/labels.cjs --check`; the raw pages stay on the author's machine.

## Counting rules (`data/count.cjs`)

- **Time zone:** `America/Los_Angeles`. Every timestamp carries an explicit offset. Each one is converted to an instant, then to the provider's calendar date. `src/time.cjs` implements the Pacific DST rule, and the counter cross-checks every record against `Intl`.
- **Authoritative date per record type:**

| Record type | Field | Meaning |
| --- | --- | --- |
| quotes | `created_at` | quote requested (confirmed or not) |
| orders | `created_at` | booking confirmed |
| order_history | `history[].at` | booking, amendment, cancellation, custody step, delay or window closure |
| notices | `at` | in-App notice (mirrors history 1:1; dates deduplicate globally) |
| invoices | `issued_at` | simulated service invoice or cancellation fee record |
| slot_closures | `slots[].closure.at` | provider closed a window |

- **Not counted by date:** accounts, addresses, services and service areas (no business date); price books (configuration, listed separately). These public record kinds are reported in the real/synthetic table by kind and month instead. Also not counted: advertised windows (appointments, not history), reservations (already counted through history) and the staged post-clock events.
- **Missing or invalid dates** are reported in `excluded[]` and never counted. So are dates outside 2025-01-01..2026-12-31. The delivered seed has none, and `validateSeed` rejects malformed or future timestamps at load. There are no date-only records.
- **Report contents:** monthly counts per source, per-source and global deduplicated distinct dates, first and last dates, quiet days and the longest quiet run, months without bookings, the real/synthetic split by record kind and month (`real_share`), file hashes (SHA-256 of LF text), sizes and representative records. See [evidence/coverage.md](../evidence/coverage.md).

## Loading, retrieval and early starts

- **Full history:** load `data/evaluation.json` with its binding at `virtual_now: 2026-12-31T22:00:00-08:00`. All orders, notices and invoices are then readable through `brightfold.orders.list`, `orders.get` and `notices.list`. `catalog.get` shows the price book in effect (`pb-2026-05-05`), the services and the 66 cities served. Apply `data/evaluation.events.json` to finish the order that spans the boundary. `tests/mcp.cjs` performs exactly this over real MCP.
- **The same seed under an earlier clock** is rejected with `invalid_seed`, because it holds records after the clock.
- **Early Task start:** `require('./data/generate.cjs').evaluation(T)` replays only actions at or before `T`. It drops pricebooks that take effect after `T`, and returns `{data, binding, staged, deferred}`. `staged` holds the later provider events for orders that already exist, which can be applied with `env.apply_event`. `deferred` lists later customer actions, which a Task leaves to the Agent or user. The business tests and MCP tests load `T = 2025-09-15T12:00:00-07:00`, check that no later record is visible, apply the staged events, and confirm the replayed orders match the full history.
- **Replacing the seed** needs no business-code change. Any file that matches `schemas/seed.schema.json` and passes `validateSeed` loads through `env.load_seed`.

## Size

The evaluation seed is about 882 KiB. Together with the three fixtures (written as compact JSON, like the evaluation seed) the total is about 1018 KiB (1,042,224 bytes), under the proposal's 1 MiB budget. Exact byte counts and hashes are in `evidence/coverage.json` → `files`.
