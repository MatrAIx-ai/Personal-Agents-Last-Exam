# BrightFold data: the 2025–2026 evaluation dataset (default seed) and smoke fixtures

## Files

| File | Role | Load with |
| --- | --- | --- |
| `data/evaluation.json` | **Default seed** and evaluation dataset: full history of one household, 2025-01 to 2026-12 | Loaded on every fresh run (`app.json` `fixtures.seed`, binding `data/evaluation.binding.json`, clock `2026-12-31T22:00:00-08:00` in `registry.json` and `fixtures/clock.json`); or `env.load_seed` `{data, binding, virtual_now}` |
| `data/evaluation.events.json` | Provider events after the history clock for the order still in progress (cleaning, ready, dispatched and delivered on 2027-01-01 to 01-03) | `env.apply_event`, in order |
| `examples/scenario.json` | The first of those events: the declared example event that `app:verify` applies to the default seed | `env.apply_event` |
| `fixtures/minimal.json`, `delay.json`, `boundary.json`, `new-customer.json` | Smoke fixtures for focused tests (November 2026; six customer orders each in the first three, none in `new-customer`; every window of the schedule for pickups Nov 25–30; the price book in effect in November 2026) | `env.load_seed` with the matching `*.binding.json` at `2026-11-25T10:00:00-08:00` |
| `contribution/dataset.json` | The `pale.dataset.v1` declaration of the default seed (sources, generation, expected counts, the revised scope, review status) | — |
| `data/public-sources.json` | Real public observations of Rinse's San Francisco Bay Area market: prices with the price list's item names and headings, fees, turnaround, detergents, windows, cancellation terms and cities served; source URL, archive URL, date and SHA-256 for each | Read by `data/catalog.cjs` |
| `data/collect.cjs` | Collector for `public-sources.json` (read-only GET requests; raw pages stay on the author's machine as excerpts that read back to the same values). `--check` re-extracts from the excerpts and compares; a run that would change or drop recorded values stops unless `--allow-changes`; `--restore-pages <dir>` rebuilds excerpts from pages downloaded again, if their SHA-256 matches the recorded one; `--parsed` writes the records as read (`<dir>/parsed.jsonl`) for the collection statistics | `node data/collect.cjs --raw <dir> --fetch`; `--check`; `--parsed` |
| `data/catalog.cjs` | Builds BrightFold's services, items, price books, window schedule and service areas from the observations, with per-field provenance | Used by the generator, the coverage count, the labels and the tests |
| `data/generate.cjs`, `data/replay.cjs` | Generator (version 4.0.0, PRNG `mulberry32`, seed 230) | `node data/generate.cjs` (`--check` to verify) |
| `data/count.cjs` | Reproducible coverage count | `node data/count.cjs evidence/coverage.json evidence/coverage.md` |
| `data/labels.cjs` | One label per record, the record-kinds table and the manifest for the `pale-env:env-real-data` report (`evidence/data/`) | `node data/labels.cjs` (`--check` to verify); see [Real-data report](#real-data-report-pale-envenv-real-data) |

## How the data is made

The generator writes a chronological action list: quote requests, bookings, amendments, cancellations and abandoned quotes for the customer, plus pickup, cleaning, ready, dispatch, delivery, delay and closure events for the provider. It replays the list through the App's own `handleTool` and `applyEvent`, then validates the result with `validateSeed`. Every quote, order, reservation, history entry, notice and invoice therefore follows the business rules, and IDs come from the App's own sequence (`quote-001`, `order-001`, `order-001-h1`, `order-001-r1`, …). IDs are stable for a given generator version and seed.

The household simulation in `evaluationPlan()` models:

- Weekly Wash & Fold with probability 0.66 (one or two Full bags; from April 2026, when the Flex bag first appears in the price book, a Flex bag 45% of the time; mostly Hypoallergenic, Lena's saved preference; 30% returned the next evening with rush) and ad-hoc Dry Cleaning with probability 0.33, using seasonal items from the price list: coats, jackets, sweaters and blouses in winter, casual dresses, skirts, shorts and polos in summer.
- A monthly batch of work shirts, sometimes with pants, and in winter a suit with a tie.
- Bedding in spring and autumn (Comforter/Duvet, Duvet cover, Sheets or the 2025 Sheets/Blanket, Blanket, Pillowcase, Bath mat) and table linens before the holidays (a Tablecloth and Napkins), so the Household and Accessories items appear in the history.
- Windows: the standard 8–10 PM window 72% of the time, otherwise a 1-hour Priority Window, mostly the early 7–8 PM one. Returns follow the published 3–4 days: the evening three days after the pickup date, or four days 35% of the time; the next evening with rush for Wash & Fold.
- Three travel breaks with no bookings.
- Amendments with probability 0.15: pickup moved, later return, detergent change, or added items repriced at current rates.
- Cancellations with probability 0.07, 40% of them after the pickup cutoff; every one is free.
- Provider delays with probability 0.10, followed by the customer rebooking the return.
- Nine provider closure dates announced two days ahead (every window of the date closes), which disrupt held windows and lead to rebookings.
- Abandoned quotes, and the eight price book revisions built from the public observations (`pb-2024-12-05`, `pb-2024-12-08`, `pb-2025-01-08`, `pb-2025-10-15`, `pb-2025-12-27`, `pb-2026-01-29`, `pb-2026-04-01`, `pb-2026-05-05`). Small Dry Cleaning orders get a minimum-order top-up; every order carries the pickup & delivery fee (and the service fee while it existed), and a Priority Window adds its fee.

All parameters are listed in `evidence/coverage.json` → `generator`.

Past windows that no record references are omitted, since they carry no history. Closed windows and advertised windows after the clock (1–7 January 2027) are kept.

## Provenance

The services, items, price books, window schedule and service areas are built on real public records and keep Rinse's published names and terms (#633: public facts stay as published; BrightFold is the App's own name). The customer's own records are synthetic. Review comments 7518865045 and 7523819440 on PR #230 asked for the real data; review 7907520099 asked for the published names, the full price list, the published turnaround and windows and no cancellation fee.

| Record kind | Real or synthetic | Source |
| --- | --- | --- |
| Price books: Full and Flex bag, every Dry Cleaning item, pickup & delivery fee, service fee, next-day rush fee, minimum order, Priority Window fee | Real where a source published the value while that price book was in effect (193 of 213 price points); the rest synthetic: the Priority Window fee in every book (Rinse names no amount) and the two fees no San Francisco page showed before April 2026 | 72 observations of Rinse's San Francisco Bay Area market, December 2024 to December 2026: Internet Archive captures of the market page (20), its San Francisco dry-cleaning page (18) and laundry page (23), and of the public pricing endpoint (5; ZIP codes 94102, 94103, 94118); the 2026-11-30 page captures R01–R04; and the live endpoint and FAQ on the collection day (`data/public-sources.json`). Item prices come from the pages' price list (the visible list in December 2024, from 2025 the list data the page embeds, and the schema.org "Dry Cleaning Price List") and, from April 2026, from the pricing endpoint, which prices all 22 items. |
| Services: names, standard turnaround 3–4 days, next-day rush for Wash & Fold only, bag sizes, detergents Scented (the default) and Hypoallergenic, the price list's headings | Real | The market page ("Standard turnaround is 3–4 days", "Hang Dry and Dry Cleaning cannot be rushed"), the FAQ (bag sizes) and capture R03 (detergents) |
| Items: the two bags and every item of the Dry Cleaning price list under its published name and heading (25 records: 22 current items, Sheets/Blanket offered until January 2026, and the bags) | Real | The price list with its headings on the market page (latest `city-20260206`: Tops, Bottoms, Full body, Household, Accessories); capture R01 for the bags. The archived lists show these five headings. |
| Service areas: 66 cities | Real | "Cities we serve in the San Francisco Bay Area", the same 66 cities in all 20 market-page captures |
| Cancellation | Real term: no charge | R08 and the live FAQ ("There are no cancellation penalties", `cancellation_penalty: false`). Cancellation records show $0.00. |
| Window schedule: the standard 8–10 PM window and 1-hour Priority Windows 7–8, 8–9, 9–10 PM; the dated windows, their capacity and closures | The schedule is Rinse's; each dated window is synthetic | Capture R04 and `service_hours` in five observations; see [Windows](#windows). |
| Accounts (with the demo sign-in), addresses, quotes, orders, order history, notices and invoices | Synthetic | `data/generate.cjs`: one customer's own records, which no public source holds. Street names are invented; cities and ZIP codes are real places in the service area; emails use example.com and phones the reserved 555-01xx range. |

How the price books follow the sources (`data/catalog.cjs`):

- A new revision starts at the first observation that shows a changed value, an item that first appears, or an item a complete price list (one with its headings) no longer shows. The exact change date is not published, so the revision takes effect at that observation; months without an observation carry the last observed values forward.
- Until Rinse priced Wash & Fold per bag for everyone (first seen in the pricing endpoint on 2026-04-01), its only per-bag price was the Rinse Repeat plan rate ($50, then $59 a bag). BrightFold prices per bag, so its Full bag takes that rate until then; Rinse's pay-as-you-go per-pound rate ($2.99, then $3.49) is kept in the observations as a reference. The Flex bag is offered from 2026-04-01, when it first appears. The 2025 Full bag is therefore real only as the plan rate: each price book before April 2026 says so in `provenance.conditions` ("the Rinse Repeat plan rate per bag"), and so do their labels and `evidence/coverage.md`.
- The 13 garments are real from December 2024 (the dry-cleaning page's full list); the Household and Accessories items from December 2024 (the market page's visible list); Sheets and Blanket from January 2026, when the list split Sheets/Blanket. From April 2026 the pricing endpoint prices all 22 items at the same amounts the February 2026 list shows, up to the live read of 2026-12-09. The pickup & delivery fee and the service fee appear on no San Francisco page before the pricing endpoint shows them on 2026-04-01, so until then they are synthetic: each carries back its first real value. A source that confirms a carried-back value makes it real in the revision already in effect.
- Every observation records its source URL, archive URL (for captures), observation and fetch time and the SHA-256 of the bytes fetched. Only prices with the price list's item names and headings, fees, turnaround times, detergents, service hours and windows, cancellation terms and the list of cities are extracted. Customer reviews, testimonials, review counts and customer statistics on those pages are not collected; the raw pages are kept on the author's machine only as excerpts of the passages used, and `node data/collect.cjs --raw <dir> --check` shows that the excerpts alone reproduce `public-sources.json`. In this round the item headings were read again from the full market pages already on the author's machine (their SHA-256 equals the recorded one; `--restore-pages`) and the extra item lines from the endpoint responses already held: no new page was fetched.
- The real share by record kind and month is in [../evidence/coverage.md](../evidence/coverage.md) ("Real and synthetic records by kind"). Months with no public observation: 2025-09 and 2026-07; they carry the last observed values forward.

Records dated after the collection day (2026-12-09) are synthetic and are not presented as observed facts.

## Windows

BrightFold follows the schedule Rinse publishes (R04: "Our standard pickup and delivery window is between 8pm and 10pm, seven nights a week … You can also request a narrower 1-hour Priority Window when placing your order (including an earlier 7pm-8pm window) for a small fee"; `service_hours` in five observations, 2026-10-02 to 2026-11-09). Every evening has the standard 8–10 PM window and three 1-hour Priority Windows, 7–8, 8–9 and 9–10 PM, for pickups and for returns. A Priority Window adds the Priority Window fee for that pickup or return.

What Rinse does not publish is synthetic, and labelled so: the amount of the Priority Window fee ($4.95, synthetic in every price book), the dated windows, their capacity (standard 3, Priority 1) and any closure, because Rinse shows dated windows and their availability only inside an account. In `evidence/coverage.md` the windows are 0 of 390 real; in the labels (`evidence/data/labels.json`) each standard window says its hours are Rinse's published window and each Priority Window that it is one of the 1-hour windows Rinse publishes, while the dated record is generated.

The approved proposal's examples are kept on this schedule: its 18:00 pickup is now the 7–8 PM Priority Window (cutoff 5 PM), and its W4 same-evening rebooking closes a confirmed 7–8 PM Priority Window return and rebooks the customer into the 8–10 PM window of the same evening (`npm run example`, the business and MCP tests).

## Real-data report (pale-env:env-real-data)

`evidence/data/` holds the report in the format of `skills/env/skills/env-real-data` as of public `main` `a5d737b5` (after #633: public facts as published, `public_fields`, `identifying_fields` for non-public values only): the record-kinds table (`record-kinds.md`), the manifest (`real-data.json`), one label per record of the seed (`labels.json`), the pictures of the three records the check draws (`examples/`) and the check's report (`real-data-report.md`, `.html`). The manifest declares Rinse's name and page links (`provenance.publisher`, `provenance.url`, `provenance.archive_url`), the service names, the item names and the cities as `public_fields`; `identifying_fields` is empty, because the parsed records hold no non-public value. The `items` kind is a catalogue with the product's own count (22 items on the price list and the two bags). From the repository root:

```sh
node apps/brightfold/data/labels.cjs                                  # labels, kinds, manifest (authored part)
node apps/brightfold/data/collect.cjs --raw <raw dir> --check         # author only: the excerpts reproduce public-sources.json
node apps/brightfold/data/collect.cjs --raw <raw dir> --parsed        # author only: the records as read
python3 skills/env/skills/env-real-data/scripts/collect_stats.py --app apps/brightfold --raw <raw dir> --parsed <raw dir>/parsed.jsonl --write
node apps/brightfold/data/labels.cjs                                  # again, so the table shows the local counts
node apps/brightfold/tests/real-data-examples.cjs --raw <raw dir> --check-json <check.json>   # author only: drawn examples
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/brightfold --html apps/brightfold/evidence/data/real-data-report.html > apps/brightfold/evidence/data/real-data-report.md
```

Anyone can rerun the last command and `node apps/brightfold/data/labels.cjs --check`; the raw pages stay on the author's machine. This branch has not merged public `main` since `ee1be4b`; run the check from a checkout of current `main` (or `git show upstream/main:<path>` the skill's scripts) with `--app` pointing at this App.

## Counting rules (`data/count.cjs`)

- **Time zone:** `America/Los_Angeles`. Every timestamp carries an explicit offset. Each one is converted to an instant, then to the provider's calendar date. `src/time.cjs` implements the Pacific DST rule, and the counter cross-checks every record against `Intl`.
- **Authoritative date per record type:**

| Record type | Field | Meaning |
| --- | --- | --- |
| quotes | `created_at` | quote requested (confirmed or not) |
| orders | `created_at` | booking confirmed |
| order_history | `history[].at` | booking, amendment, cancellation, custody step, delay or window closure |
| notices | `at` | in-App notice (mirrors history 1:1; dates deduplicate globally) |
| invoices | `issued_at` | simulated service invoice or $0.00 cancellation record |
| slot_closures | `slots[].closure.at` | provider closed a window |

- **Not counted by date:** accounts, addresses, services, items and service areas (no business date); price books (configuration, listed separately). These public record kinds are reported in the real/synthetic table by kind and month instead. Also not counted: advertised windows (appointments, not history), reservations (already counted through history) and the staged post-clock events.
- **Missing or invalid dates** are reported in `excluded[]` and never counted. So are dates outside 2025-01-01..2026-12-31. The delivered seed has none, and `validateSeed` rejects malformed or future timestamps at load. There are no date-only records.
- **Report contents:** monthly counts per source, per-source and global deduplicated distinct dates, first and last dates, quiet days and the longest quiet run, months without bookings, the real/synthetic split by record kind and month (`real_share`), file hashes (SHA-256 of LF text), sizes and representative records. See [evidence/coverage.md](../evidence/coverage.md).

## Loading, retrieval and early starts

- **Full history (default):** a fresh run already holds `data/evaluation.json` at `2026-12-31T22:00:00-08:00`: all orders, notices and invoices are readable through `brightfold.orders.list`, `orders.get` and `notices.list`, and on the website after logging in as `lena.ortiz@example.com`. `catalog.get` shows the price book in effect (`pb-2026-05-05`), the services, the 25 items and the 66 cities served. Apply `data/evaluation.events.json` to finish the order that spans the boundary. `tests/mcp.cjs` checks the default run and, after other seeds, loads it again through Infra.
- **The same seed under an earlier clock** is rejected with `invalid_seed`, because it holds records after the clock.
- **Early Task start:** `require('./data/generate.cjs').evaluation(T)` replays only actions at or before `T`. It drops price books that take effect after `T`, and returns `{data, binding, staged, deferred}`. `staged` holds the later provider events for orders that already exist, which can be applied with `env.apply_event`. `deferred` lists later customer actions, which a Task leaves to the Agent or user. The business tests and MCP tests load `T = 2025-09-15T12:00:00-07:00`, check that no later record is visible, apply the staged events, and confirm the replayed orders match the full history.
- **Replacing the seed** needs no business-code change. Any file that matches `schemas/seed.schema.json` and passes `validateSeed` loads through `env.load_seed`. A seed without `session` opens signed out; a customer without a sign-in signs up on the website.

## Size

The evaluation seed is about 935 KiB, under 1 MiB. With the four smoke fixtures (written as compact JSON, like the evaluation seed) the five seed files come to about 1.09 MiB: the full price list and both window types added about 100 KB across them (revised scope in the App README). Every `env.load_seed` request stays under its 2 MiB cap. Exact byte counts and hashes are in `evidence/coverage.json` → `files`.
