# Delivery evidence: Mochadillo (environment proposal #299)

Evidence index for the first runnable version, following `docs/submission-evidence.md` and the approved proposal `proposals/environment/mochadillo.md` (git blob `359d506558028f64f93cf2f4905ceed3538ce8a4`, plan-approved 2026-12-01). Every artifact listed here is produced by a command a reviewer can rerun. Status values are **pending** (not produced yet), **not run**, or **passed / failed** with the run it comes from. Every number and hash below comes from the final runs of 2026-12-02 and 2026-12-03 (UTC). Review evidence is separate from runtime assets and is not part of the App's media bundle. Section order: 1 versions, 2 business tests, 3 verifier, permissions and the default seed through real Core, 4 declared dependencies, 5 data coverage (and Task history), 6 GUI (with the layout comparison in [`layout/`](layout/README.md)), 7 the reviewer's points and watch items, 8 what remains, 9 reproduction checklist.

## 1. Versions and commands

| Item | Value |
| --- | --- |
| Runtime / Core API | runtime 1.6.0, Core API 1.2.0 |
| Pinned dependency Apps | Mail 1.3.0 and Calendar 1.3.0 (`examples/apps/`), both optional run-assembly connections; `app.json` `dependencies` is empty |
| App | mochadillo 1.0.0 (`apps/mochadillo`), commit: the head named in this PR's implementation comment. The GUI capture and the layout measurement record the revision their pages ran as git object IDs (`gui-sequences.json` `app_revision`; section 6), which `git ls-tree <head> apps/mochadillo/ apps/mochadillo/gui/` prints at the commit that holds them |
| Node | all runs on Node 22.23.5 (CI runs 18 and 22; the code uses no newer-only API) |
| Browser for capture | Chromium 141.0.7390.37 via Playwright 1.56.1 (headless), viewport 390 x 844, `America/Denver` |
| Layout comparison | `skills/env/skills/gui-layout-compare` (facts version 9) with Python Playwright 1.56.0 and Chromium 141.0.7390.37, 390 x 844, settle 2,500 ms (Mochadillo) and 4,000 ms (reference); [`layout/README.md`](layout/README.md) |
| GUI pictures | 145 SVG files and `manifest.json` in `gui/public/media/`, drawn by `scripts/draw-pictures.cjs`, CC0-1.0 (section 6) |
| Evaluation dataset | `data/default-seed.json` 1,749,865 bytes, 2,218 records, SHA-256 `7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b`; `examples/schedule.json` 16 events, SHA-256 `e21b25fb9c7f95e251cbd82e8870f9bece87eb562761613b71ebae77d2e23844`; `data/text/briefs.json` SHA-256 `f5af466cb421c225804b1e33d94183926c1bec54bed2da7035f7ba841c7972e2`; `data/text/bank.json` SHA-256 `bb325108eef86be8b3c2ae9659df0ae348e308414c7f7f983554b616859882da` |

## Evidence index

The table of `docs/submission-evidence.md`, one row per workflow or requirement. Verdicts are of the authors' runs; none replaces the reviewer's rerun or the reproduction by a contributor who did not build the flows (section 9).

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 Stores and menu | required; Core 1.2.0 | pages 1-2: [layout 0.97 -> pass](layout/report/index.html), measured by day (stores 0.96, menu 1.00, category 0.94, item 1.00; the stores pair is 0.52 against a night measurement of the reference, which is not like for like; section 6); the reference pictures stay outside the repository, ready for the PR conversation, until the owner decides | section 6: Stores and menu, Item customization | `npm test` (section 2); real MCP reads (section 3) | none | section 5 (stores, menu, calendar entries, closures are App state in the seed) | passed; layout pass, reference pictures not in the repository |
| W2 Order ahead and pickup | required | [layout 0.97 -> pass](layout/report/index.html): the item pair (page 2) scores 1.00; cart and checkout N/A: the original needs an account to order ahead; order status N/A: it needs a real paid order; their sources and the alternatives for review are in section 6 | section 6: Item customization, Cart and checkout, Order status; one 12-step and one 16-step sequence with errors, a kept and a completed cancellation | `npm test`; Thursday run test; real MCP | notices to Mail: section 4 | 419 orders in section 5 | passed; reference comparison N/A for pages 3 and 4 (section 6) |
| W3 Rewards and offers | required | N/A: a signed-in account page, waiting for the owner's capture or MHTML; the points expiry schedule compared by rule text with D (section 6) | section 6: Rewards and offers (offer expired, daily limit, open-form conflict) | `npm test`; real MCP | notice `offer_issued`: section 4 | 464 lots, 818 ledger entries, 87 offers | passed; reference comparison waits for the owner's MHTML |
| W4 Payment methods and gift cards | required | N/A: a signed-in account page, waiting for the owner's capture or MHTML; the lost card, adding an eGift and moving a balance compared by rule text with E (section 6) | section 6: Gift cards and payment (reload limit, transfer conflict, lost card, expired funding card) | `npm test`; permissions (section 3) | notice `egift_received`: section 4 | 3 cards, 338 card transactions, 2 eGifts | passed; reference comparison waits for the owner's MHTML |
| W5 Favorites and saved orders | required | N/A: a signed-in account page, waiting for the owner's capture or MHTML (section 6) | section 6: Order history and saved orders, with a kept and a completed delete | `npm test`; real MCP | none | 13 saved orders | passed; reference comparison waits for the owner's MHTML |
| Mail 1.3.0 (notices, send-only) | delivered optional connection | N/A (Mail has its own pages) | section 4, flows 1, 3, 4 | `connected.cjs`: 49 checks | receipts and Mail records in `connected-trace.json` | N/A | passed; business confirmation does not apply (notices are informational) |
| Calendar 1.3.0 (separate Agent calls) | delivered optional connection | N/A | section 4, flow 2 | `connected.cjs` | event in Calendar, `calendar_overlap` | N/A | passed |
| Evaluation dataset 2025-01-01..2026-12-31 | required | N/A | seed loaded through real Core (section 3a) | `check-dataset.cjs` 8/8, `check-pinned.cjs` 16/16 | `default-seed-run.json`: 11 of 11 checks, with the `env.reset` round trip back to the loaded seed | section 5 | passed; owner's read-through pending |
| Agent / Infra separation | required | N/A | none | `permissions.json` 10/10; `app:verify` 65/65 | none | N/A | passed |

## 2. Business tests

| Artifact | Command (from `apps/mochadillo`) | Status |
| --- | --- | --- |
| App-only business tests | `npm test` (`tests/business.test.cjs` loads every `tests/*.test.cjs`) | passed: 36 of 36 on Node 22.23.5 (final run, 2026-12-03 UTC) |
| Event example | `npm run example` (`node examples/run.cjs`, applies `examples/scenario.json`, evt-5110) | passed (also the verifier's event-example stage) |
| Generated contracts | `node scripts/build.cjs --check` | passed (tools, schemas, policies, event types match `scripts/contracts.cjs`) |

What the 36 tests cover, as their titles state it:

- **Catalog and allergens.** The iced chai medium costs 720 with sweet cream cold foam (milk, may contain wheat) and with oat cold foam (may contain wheat only), two milks are `invalid_build`; a replaced, a removed and an undeclared ingredient change the derived allergens, and an undeclared one makes the line incomplete; calories are summed over the build (266 for a medium mocha) or not available when an ingredient has no energy value.
- **Orders, W2.** The Thursday run `ord-0420` (3010 - 645 + tax 192 = 2557, 47 points, 300 points from the June (212) and July (88) lots, the team card 7500 to 4943, kitchen release 09:32); a scheduled order's cancel at 09:35 is `preparation_started`; an on-arrival order at Foothill (closes 21:00) has `check_in_by` 20:45 and a 20:50 placement is `invalid_pickup_time`; a window on 2026-11-01 placed the day before is released at 09:32 MST (DST); an old quote token is `quote_changed` after oat milk sells out between preview and place; a refused place changes nothing; once the store has cancelled a seasonal line, moving the window past its season checks only the lines still open.
- **Time rules.** Lots expire at 23:59:59 local on the last day of the sixth month, DST-correct (a January lot expires at -06:00), and the next write or event stores the expiry as a rule entry; `effectiveState` shows a scheduled order preparing from `release_at` on a copy, and `settle` stores it once with the request ID; across `env.advance_time` the 212 points count until 2026-12-31 23:59:58.
- **Points, offers and cards, W3 and W4.** Return and reverse (allocations rejoin their lots, a deficit is repaid only by earnings); `of-0088` fixed price gives a medium drip 150 + 12 tax, a second use that day is `daily_limit_reached`, an unactivated offer `offer_not_activated`; a register purchase that leaves the card at 867, below the 1000 threshold, reloads 2500 in the same commit, and on an expired stored card the reload fails and switches off; a register purchase by someone else, report lost (1155 and the auto-reload move to the new card) and the eGift as a new card (a later debit on the lost card declined, a transfer from it and a $250 reload refused); an order on the lost card is refunded onto the replacement.
- **Events, a success and a refusal each.** `store.availability_changed`, `store.hours_changed` (the 08:10 closure cancels `ord-0420` in full; an overlapping closure is refused), `order.progress`, `order.cancelled_by_store` (naming a line again is `invalid_lines`), `order.timeout` (ready 12:10, unclaimed 12:41, no refund), `user.acted`, `offer.issued` (a repeated ID is `duplicate_offer`), `points.adjusted` (0 points is `invalid_points`), `in_store.purchase` (a repeated ID is `duplicate_purchase`), `gift_card.received` ($250 is `amount_invalid`).
- **Saved orders, W5.** `cart.add_from` the Thursday run gives five lines with the ended maple pecan line flagged and the discontinued toffee line skipped; `saved.save` from a past order, a rename, `saved.delete` leaves a tombstone.
- **Receipts, history, notices.** The receipt is the same bytes on two reads, under 8 KB, SHA-256 of the decoded bytes; a write records `acted_by {via: tool, request_id}` and a replayed `request_id` adds no history entry; wrong interactions show in history (a personal drink on the team card, Elise's eGift merged into the personal card, an agent check-in before she arrived ends `unclaimed`); the `egift_received` envelope is the proposal's wire message with the epoch-bearing ID and passes Mail's two schemas, and a state that moved after the event gives `version_changed` and publishes nothing.
- **Seed and contracts.** `validateSeed` accepts the minimal fixture and rejects a tampered line tax (decoy); the generated contracts match `scripts/contracts.cjs` (16 reads, 17 writes, 10 events, the proposal's examples valid); the reference Thursday run passes end to end (Ruth's line without milk, the gingerbread latte for the ended seasonal drink, the 09:40 window, the team card, the expiring points used).

## 3. Public verifier, permissions and the default seed

| Artifact | Command | Status |
| --- | --- | --- |
| [`app-verify.json`](app-verify.json) | from the repository root: `npm run app:verify -- --app apps/mochadillo --with examples/apps/mail --output .artifacts/mochadillo.json`, report copied to `evidence/app-verify.json` | passed: 65 of 65 checks on Node 22.23.5, with Mail and without it (identical check lists; the report names the package digest it checked; the head's own verification is reported in the PR body) |
| [`permissions.json`](permissions.json): the Agent's `tools/list` has no `env.*` tool and `env.reset` is refused (the verifier's seven "Agent cannot call env.*" checks in `app-verify.json` cover every Infra operation); under the scenario policy `gift_cards.reload` and `gift_cards.report_lost` are unlisted (the other 31 tools are listed) and a call to either is refused with `permission_denied`, leaving the version unchanged; a per-tool `ids` constraint refuses `gc-0002` and accepts `gc-0001` | from `apps/mochadillo`: `npm run permissions` (`node examples/permissions-check.cjs evidence/permissions.json`), real Core through `runtime/client.cjs` | passed: 10 of 10 checks (separate from `app:verify`) |
| [`default-seed-run.json`](default-seed-run.json): the default seed through real Core, timings, request line bytes, the staged schedule, the reset round trip and three slices | from `apps/mochadillo`: `npm run default-seed` (`node examples/default-seed.cjs evidence/default-seed-run.json`) | passed: 11 of 11 checks; see 3a |

### 3a. Default seed through real Core

`examples/default-seed.cjs` starts real Infra and Agent MCP servers on the package registry, loads `data/default-seed.json` with `env.load_seed` (with a `request_id` and a bundle whose dataset is `contribution/dataset.json` with `expected_counts.records` set to the seed's 2,218 records), reads, applies the staged schedule, writes once, resets to the loaded seed and loads the slices. Measured on Node 22.23.5 on a compute node (client round trip per call; see the file for every figure):

| Step | Result |
| --- | --- |
| `env.load_seed` | `ready`, 2,218 of 2,218 records loaded, dataset quality checks pass; the request line is 1,773,875 bytes against the transport's limit of 2,097,152 and the script's gate of 2,050,000; 197.7 ms; state file 5,597,676 bytes |
| Read | `account.get` 252.1 ms: 624 points, 212 expiring 2026-12-31, empty cart, no open order |
| Staged schedule | all 16 events of `examples/schedule.json` committed in `at` order, none rejected (232.8 to 256.8 ms each); the end state (`gc-0002` 2,952 cents, `ord-0420` picked up, `ord-0421` unclaimed, 88 offers, 3 eGifts, 6 adjustments) equals the outcome the generator computed in process; clock 2026-12-03T14:00:00-07:00 |
| Write | `cart.add_line` committed, 239.5 ms (after the schedule, so it cannot shift the schedule's IDs); the longest of the load, the read, the write and the events is 256.8 ms, under the 1 s gate |
| `env.reset` round trip | after the write, `env.reset` is `ready` in 190.6 ms: the version goes from {epoch 2, revision 17} to {epoch 3, revision 0}, the business data equal the data right after `env.load_seed` byte for byte (1,749,864 bytes of JSON), and the clock is back at 2026-12-03T07:40:00-07:00. Reset on the smoke fixture is also evidenced by the verifier's reset checks (section 3) and connected-trace item 4 (section 4) |
| Slices | 2025-06-30 (620,577 bytes, 681 records, line 644,585, 71.2 ms), 2026-01-15 (1,132,415 bytes, 1,398 records, line 1,156,424, 143.4 ms) and 2026-07-01 (1,660,020 bytes, 2,117 records, line 1,684,029, 243.1 ms), each `ready` and followed by `account.get` at the slice clock |

## 4. Declared dependencies: connected trace (Mail, Calendar, Messaging)

[`connected-trace.json`](connected-trace.json) is written by `npm run connected` from `apps/mochadillo` (`node examples/connected.cjs evidence/connected-trace.json`) over real MCP processes: Mochadillo 1.0.0 from `fixtures/minimal.json`, Mail 1.3.0 (an empty inbox for Maren), Calendar 1.3.0 (`examples/calendar-seed.json`) and Messaging from `examples/router.json`; the publisher runs on its own Agent connection (client `mochadillo-publisher`). Status: passed on Node 22.23.5, `PASS: 49 Mochadillo -> Messaging -> Mail / Calendar real MCP checks.` (4 setup checks, then 26, 4, 6 and 9 in the four items). Infra moves Mail and Calendar to each committed event's `at` before the publisher runs (clocks never go back). Commit in Mochadillo, delivery through Messaging and Mail's commit are reported separately; business confirmation does not apply because notices are informational.

| Flow | What the trace must show | Status |
| --- | --- | --- |
| (1) Events and notices to Mail | `evt-5107` (`offer_issued`), `evt-5110` (`egift_received`), `evt-5101` (`order_cancelled`, naming the closure, the $25.57 refund to the team card and the 300 returned and 47 reversed points) and `evt-5112` (`order_unclaimed`) each commit in Mochadillo, are delivered, read back with `mail.get` under the CloudEvent id as thread and checked against Mail's router-message and email-payload schemas; each publishing leaves Mochadillo unchanged (data, version, clock); Mail gains exactly one message each; every publisher call is a read in Mochadillo's audit under the publisher's client name | passed (26 checks) |
| (2) Calendar, separate Agent calls | `calendar.list` finds the 10:00 review one block from Larch & 3rd; the 09:40 Thursday run is placed (`ord-0420` on the new team card, $25.57, kitchen release 09:32) and `calendar.create` adds the 09:40 pickup; a 09:55 pickup overlapping the review is `calendar_overlap` with Calendar unchanged | passed (4 checks) |
| (3) Refusals and retries | without the grant the `evt-5110` notice is `router_rejected` with `recipient_not_authorized` and both Apps are byte-identical; the same `request_id` returns `duplicate`; the preserved envelope under a new request ID is deduplicated on (source, id); neither changes Mail or Mochadillo; with `gift_cards.list` withheld by the task policy the publisher stops at `source_read` (`permission_denied`) and publishes nothing | passed (6 checks) |
| (4) Mochadillo-only reset | `env.reset` starts epoch 2 at the fixture baseline (07:40) with Mail and Calendar unchanged; the publisher run for the pre-reset commit stops at `source_lifecycle_changed` and publishes nothing; `evt-5110` replayed after the reset is delivered as the distinct notice `mochadillo-2-evt-5110-eg-0003` (first run: `mochadillo-1-evt-5110-eg-0003`), a new Mail message with the same subject and content; Mail holds the 5 notices in delivery order and the first eGift notice is unchanged | passed (9 checks) |

The trace is not a GUI flow: Mail and Calendar are driven over MCP, and Mochadillo's pages are exercised in section 6. The connection to Mail is send-only; Mochadillo declares no receiver.

## 5. Evaluation data coverage (2025-01-01 through 2026-12-31)

[`coverage-report.json`](coverage-report.json) and [`coverage-report.md`](coverage-report.md) are written by `npm run coverage` (`node scripts/coverage-report.cjs --slices`) from `apps/mochadillo` (time zone `America/Denver`). It reads only the delivered seed and the slices cut by `scripts/slice-seed.cjs` (in memory, not committed), and the source data `data/sources/*.json`. Every dated field is normalised to a calendar date in `America/Denver`; a record counts once, in the month of its authoritative date (orders `placed_at`, lots and ledger entries `posted_at`, offers and credits `issued_at`, eGifts `received_at`, gift cards and saved orders `created_at`, register purchases and card transactions `at`, closures `from`, calendar entries `date`, menu changes `effective_on`); activity after the clock, invalid dates and records out of the window fail the report. It gives counts per month, type and partition (real, mixed, synthetic), distinct dates per type, the global deduplicated count, gaps, the weekday and hour mix and eight history checks.

| Input | Scope | Status |
| --- | --- | --- |
| `fixtures/minimal.json` (79 records, clock 2026-12-03T07:40:00-07:00) | smoke fixture only, not the evaluation dataset | not reported (it is the package seed) |
| `data/default-seed.json` (clock 2026-12-03T07:40:00-07:00) | evaluation dataset | reported in `coverage-report.md` (SHA-256 `7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b`): 2,218 records, 2,276 dated entries (2,224 activity, 52 scheduled), **426 distinct dates** in the window (399 activity), earliest 2025-01-01, latest 2026-12-31 (activity 2025-01-02 to 2026-12-03), no month without activity, longest run without activity 14 days (2026-09-23 to 2026-10-06), no activity after the clock, no invalid dates; December 4 to 31, 2026 holds 5 entries (4 calendar entries, 1 menu change) |
| Slices at 2025-06-30, 2026-01-15 and 2026-07-01 | evaluation dataset | reported in `coverage-report.md`, each loaded through `env.load_seed` by `npm run default-seed` (section 3a): 681 records, 733 dated entries, 162 distinct dates; 1,398, 1,452, 278; 2,117, 2,173, 388; history checks 8 of 8 each; together with the default seed they have activity in every month of 2025-01 to 2026-12 |
| Source data (`data/sources/*.json`) | real partition, reported apart (not loaded as records) | 81 USDA energy values, 23 OPM holiday dates, 9 FDA allergen names, 8 Toast price facts, and 1 OpenStreetMap aggregate; URL, terms, retrieval date (2026-12-02) and SHA-256 in each file and in `contribution/dataset.json` |

Counts per type in the default seed (distinct dates): orders 419 (312), points lots 464 (326), ledger entries 818 (333), offers 87 (85), credits 4, eGifts 2, gift cards 3, saved orders 13, register purchases 70 (65), card transactions 338 (218), closures 6, calendar entries 36 (35), menu changes 16 (15). Partitions: stores 10, price lists 4, ingredients 46 of 101 and calendar entries 22 of 36 are mixed (a field cites a source fact); allergen codes 9 are real; the 2,218 account records are synthetic. Orders by weekday: Thursday 109 against 58 to 66 on Monday to Wednesday and Friday, Saturday 23, Sunday 36; office runs 56, 45 of them on Thursdays.

Gaps and storyline: July to October 2026 holds 2 to 4 orders a month against 22 to 26 from January to June, because Fairgrove's office was renovated and the Thursday runs at Larch & 3rd resumed on 2026-11-05; the report marks the dip as designed (95.5% of orders and 91.1% of office runs before 2026-07-01), not as a coverage gap. The points follow the budget of DESIGN section 11 and the report states it with the figures: the lots posted from 2026-07-01 hold exactly the 412 points posted then (earned, bonus and positive adjustments), and the -22 correction `adj-0005` of 2026-12-02 took its points from the June 2026 lots; all 13 expiries (402 points) fall on 2026-06-30 and come from the December 2025 lots; no reward is redeemed from October 2025 to February 2026 (nor in June 2026), and 4,600 points are redeemed on 11 orders from July to November 2026, all from the January-June 2026 lots. Activity exists only up to the clock; later activity is the staged schedule, not history.

History checks (`scripts/check-dataset.cjs`, 8 of 8): the seed schema and `validateSeed` (2,218 checked); pickups inside store hours (402); no sold-out line (953); no out-of-season line (907 open lines; the 46 lines cancelled in full have no pickup); mixed fields equal their stored source facts (86); line amounts, per-line taxes, totals, earned points and redeemed allocations recomputed (419); lot expiry, lot and ledger sums (1,282); gift-card running balances and order debits (338). `scripts/check-pinned.cjs` checks the 16 facts the storyline depends on (624 points with 212 expiring, the lost card and its replacement, `ord-0418`, the Thursday run's prices, and others).

Provenance (sources, URLs, terms, retrieval dates, partitions, the drafting model, prompts and hashes under `data/prompts/drafting/`, invented rules, sizes and SHA-256) is in [`../contribution/dataset.json`](../contribution/dataset.json). Loading demonstration: section 3a and [`default-seed-run.json`](default-seed-run.json). Representative content: [`representative-content.md`](representative-content.md), generated by `npm run sample` from the default seed and the staged schedule (30 orders chosen by rule across 18 of the 24 months, including July and October 2026, the renovation lull, all 13 saved orders and the storyline records; no randomness, a rerun gives identical bytes). Its read-through by the owner is pending.

**Task history depth (`docs/submission-evidence.md` section 4).** Mochadillo is an Environment: the 300-date recommendation is for Task authors. A Task selects its history by loading a slice or its own seed and reports its own count; the three slices above (162, 278 and 388 distinct dates) and the default seed (426) show what each offers.

## 6. GUI: reference, implementation and ordered sequences

### How the screenshots were made

`capture.cjs` drives the public Web Host (`runtime/web/server.cjs`, profile `sandbox`) in headless Chromium (Playwright 1.56.1). It works each workflow through the actual controls, checks the persisted record and version over Infra after every step, and takes expected values from Agent MCP reads.

It writes `screens/*.png` and [`gui-sequences.json`](gui-sequences.json): 118 images, a full-page image for each of the 81 steps and the plain 390 x 844 screen for 37 of them. No two images are the same. It stages its output and replaces `screens/` and `gui-sequences.json` only when every check passes.

Reproduce from the repository root with `node apps/mochadillo/evidence/capture.cjs`, after `npm ci` and `npx playwright install chromium-headless-shell`. On a cluster node the browser also needs its libraries on `LD_LIBRARY_PATH`.

Captured on 2026-12-03 with Chromium 141.0.7390.37 (Playwright 1.56.1, headless) on Node v22.23.5, at a 390 x 844 viewport in `America/Denver`. **81 screenshots, 247 checks, 0 failed, 0 page errors**, in two runs:

- **Run 1** (`capture`, steps 01-71) starts from the smoke fixture. It is one timeline from Thursday, 2026-12-03 07:40 to June 1, 2028 08:00 (for `card_expired`), with Infra events applied while forms are open. It ends at version {epoch 1, revision 42}.
- **Run 2** (`capture-full`, steps 72-81) reads the evaluation dataset (`data/default-seed.json`, 2,218 records, SHA-256 `7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b`) through a temporary copy of the package. It writes nothing: the version stays {1, 0}.

Between them the pages commit all 17 write tools, each by a page request (`acted_by` via `tool`), including a cancelled order (step 69) and a deleted saved order (step 70).

**The App revision the pages ran.** `gui-sequences.json` records it as `app_revision`: the git object ID of every entry of `apps/mochadillo` except `evidence/`, which the capture writes, and `README.md`, and of every entry of `gui/`. At the commit that holds this capture, `git ls-tree <head> apps/mochadillo/ apps/mochadillo/gui/` prints the same IDs. For this capture they include `gui` `791f46471351783f5917a5804a45f54239f01d8b`, `gui/src` `f45ddc1099ef1f99d2b5fdcd4df27dde5c96c5e4`, `src` `c3771611ab89b7738946ea009a15c6dca2383006` and `scripts` `98f9082c30f8eef4322c2411e7d1d42e3dcdb8f1`; `evidence/capture.cjs` itself is blob `c037d3dbe29797c0aa7f52abde26598c6ad87c5f`. The layout measurement (Mochadillo's pages from 15:58 UTC on 2026-12-02) ran the same `gui`, `gui/src` and `src`.

What each step records:

- The Infra version and the virtual clock, the persisted records, the page's tool calls and the step's checks.
- `leaks`: anything a reader sees that should not be there. These are record IDs, enum names, ISO dates and raw year-months in text, alt, title, aria-label, placeholder and option labels.
- `overflow`: whether the 390 x 844 screen scrolls sideways.

The last step of each run checks that no screen had a leak or sideways scroll. It also checks that there were no page errors, console errors, failed requests or broken pictures. In this capture every step has `leaks` empty and `overflow` 0.

**Refusals.** A refusal shows a short consumer heading over the App's explanation in the page's words: internal IDs are replaced by the names the page shows, dates are written out, the App's "Line 1" is the page's "Item 1", and "…; got $0.00" reads "(you entered $0.00)". A too-long label reads "Label too long". A conflict (`stale_version`) says to tap Refresh, which keeps an open form as it was typed. The Host's own refusals, which carry no App code, read "Your session has ended" (HTTP 401) or "Not allowed here" (403); only a request with no answer reads "No answer from Mochadillo". The App's code and verbatim message stay on the alert as `data-code` and `data-message`. A refusal check compares `data-message` only from an alert that is on screen, whose sentence under the heading is not empty and passes the same scan.

**Screenshot layout.** The full-page images use a long-screenshot layout that keeps the top bar, the pickup bar and the tabs in the flow, so the store locator's list runs in the page there. The screen images of steps 02 and 73 show the locator's list scrolled to the step's element, under the map; the screen image of step 03 shows the locator with its Filter panel open.

All seven pages are delivered together. Pages 1 to 4 and pages 5 to 7 (the "four day-14 pages" of the reviewer's note and the other three) are in this one capture.

**Pages 1 and 2** follow the layout of the public web references (proposal section 1, letters A and C). They were measured against them at the same 390 x 844 viewport (below, and [`layout/`](layout/README.md)). They have:

- a store locator with the mode toggle, a search box with Filter (open at a time, open only), and the town map with a pin per store and the count of stores over compact store cards; the selected card offers Pick up here;
- the menu home, with sub-tabs over grouped category rows with round pictures, this season's row first;
- category pages in sections of two columns of round item pictures;
- an item page with a breadcrumb strip, the picture on a dark band with the name and calories, sizes with cup pictures, one outlined row per option group and a floating add button;
- the pickup-store bar docked at the bottom.

**Pages 3 to 7** follow the same product's patterns where no public reference exists without sign-in: a review list with item pictures and a docked place button, an order tracker with a large pickup code, a points balance with tier progress, picture cards for rewards and offers, a large card picture with quick actions, and an order history with item pictures. Mochadillo keeps its own name, palette, wording and drawings. Each page names itself in the browser tab ("Order status · Mochadillo").

### Pictures

Every picture on the pages is drawn for Mochadillo by `scripts/draw-pictures.cjs` from shapes, with no third-party material, and dedicated CC0-1.0. The script itself is MIT.

`gui/public/media/` holds 145 SVG files and `manifest.json`:

| Kind | Files |
| --- | --- |
| items | 65 |
| categories | 12 |
| card designs | 6 |
| rewards | 5 |
| sizes | 4 |
| offer kinds | 30 |
| line icons | 22 |
| town map | 1 |

The largest file is 8,628 bytes and all of them together 526,692 bytes. The manifest gives, for each file, the URL, kind, the record IDs it depicts, alt text, size, SHA-256, source and licence.

Every item, category, size, reward tier, gift card, eGift, offer and store of `data/default-seed.json` and `fixtures/minimal.json` has a picture. An offer shows its first item's picture, or the picture of its kind and reward. Ended offers are history rows with an icon, so the long list of past offers repeats no picture.

- `npm run pictures` regenerates the files byte for byte.
- `npm run pictures:check` (reproduction row 25) fails unless the files equal what the script writes and every record has its picture.
- Both capture runs load the pictures with no failed request and no broken picture (the last check of each run).

The 22 line icons are shown as CSS masks in the text colour: the five tabs, Refresh, the card's quick actions, the notes under a total, the rows of the points history and card activity, and the chevrons. `style.css` names them by path, and the manifest lists them for their source and licence. `gui/README.md` lists where each kind of picture appears.

### Reference-product comparison

The references are public pages of the products named in proposal section 1. They are named here only by letter; their URLs, capture times and the measured states are in [`layout/README.md`](layout/README.md).

**Pages 1 and 2.** These were measured by day on 2026-12-02 against the live reference pages, without sign-in, at 390 x 844, with the repository's `gui-layout-compare` skill: **[layout 0.97 -> pass](layout/report/index.html)**. All four pairs are scored: stores 0.96, menu 1.00, category 0.94 and item 1.00, against a pass mark of 0.50. The reference was measured from 15:32 UTC, with the Denver cafés open, in the same state as Mochadillo's first store at its 7:40 AM clock. Against an earlier measurement of the reference at about 04:54 UTC, with the cafés closed and no grid of store cards, the stores pair scores 0.52 and the average 0.87; that pair is not like for like. The facts, the comparison text, the report page and the commands are in [`layout/`](layout/README.md).

**The reference pictures** are third-party material. They are not in the repository until the owner decides, and the report's reference panes read "no picture". The four pictures of this measurement and nine earlier public captures of the same pages (2026-12-02, phone emulation, no sign-in) are kept outside the repository, each with its source URL, capture time and SHA-256, ready to attach to the PR conversation, as `docs/submission-evidence.md` allows. Once they are attached, their links belong in the index below.

**Pages 3 to 7** have no reference page that can be reached without an account or a real purchase. Their rows say why, the next subsection gives each source of the proposal and what it can give, and the states with no public screenshot are compared by rule text. No original-product screenshot is invented.

The GUI evidence index, one row per screenshot pair:

| Pair | Workflow and page | Mochadillo sequence screenshots | Measured Mochadillo page | Reference page and state (captured 2026-12-02) | Layout | Intentional differences |
| --- | --- | --- | --- | --- | --- | --- |
| stores | W1, page 1 Stores and menu: the pickup-store locator | [02-stores-now](screens/02-stores-now.png), [03-stores-curbside-0930](screens/03-stores-curbside-0930.png), [73-full-stores](screens/73-full-stores.png) | [stores](layout/shots-app/stores-4e7cf3cf5960fe137805b6f1c86db450aa33cad0cce51fec4e0f641c1dc3131e.jpg): the locator at 7:40 AM, no store chosen, its first store selected and open now | A's public web counterpart: the store locator after a search for a city, no café chosen, measured by day with the cafés open (picture outside the repository) | 0.96: picture share 35% vs 58%, as the reference's map runs on under its list; the card grid agrees (three cards under the map, 172 vs 174 px). 0.52 against the night measurement, whose closed cafés form no grid ([`layout/README.md`](layout/README.md)) | A search box filters the listed stores by name and street; there are no distances, since the stores are in one fictional metro with a drawn map; no favourites and no delivery, so the mode toggle filters by pickup mode instead. The weekly hours, with the OpenStreetMap attribution, and the hold time are in the store details. |
| menu | W1, page 1: the menu home | [01-menu-home](screens/01-menu-home.png), [04-menu-larch](screens/04-menu-larch.png), [72-full-menu-home](screens/72-full-menu-home.png) | [menu](layout/shots-app/menu-398991009da1d251792eb353a0b7b185bc83e71e12e489e73228b554fc6cebc5.jpg): the menu home, no store chosen | C, the menu page, no café chosen | 1.00 | This season first, as the reference starts with its newest drinks, then our own five groups of categories. Each row gives its item count and what is sold out or out of season for the chosen store and pickup. The sub-tabs are Seasonal, Past orders and Saved (the last two open page 7) where the reference has featured and favorites. |
| category | W1, page 1: a category page | [05-menu-seasonal](screens/05-menu-seasonal.png), [06-menu-sold-out-refresh](screens/06-menu-sold-out-refresh.png), [74-full-category](screens/74-full-category.png) | [category](layout/shots-app/category-edb2cd3b74c999af70f0b7054990f2072dc6e10a847af6ed05954b8994b730fe.jpg): espresso drinks, no store chosen | C, a category page of hot espresso drinks, no café chosen | 0.94: card height 544 vs 1242, as our sections hold fewer items | Sections by season, hot, iced, coming soon and out of season; prices from the smallest size; availability marks for the chosen store and pickup. |
| item | W1 and W2, page 2 Item customization | [07-item-out-of-season](screens/07-item-out-of-season.png), [09-item-iced-chai](screens/09-item-iced-chai.png) to [15-item-too-many-shots](screens/15-item-too-many-shots.png), [75-full-item](screens/75-full-item.png) | [item](layout/shots-app/item-4a33eacd5fa65f2b2e2871cd131286b53c415b131666d71173bb6e3fe59361b3.jpg): the mocha as the recipe makes it, no store chosen | C, a hot mocha drink page with its default build, no café chosen | 1.00: this rests on the option rows' field-row wrappers, and the pair scored 0.57 before them ([`layout/README.md`](layout/README.md)) | Allergens and calories are derived for each configured line. The reward tiers are Mochadillo's own. Option rows open in place. Two milks are refused (`invalid_build`, step 12). Sizes show prices, not cup volumes: the menu data carries none. |
| cart and checkout | W2, page 3 Cart and checkout | the Cart and checkout table below | none | none; sources F, G, I (next subsection) | N/A: the original needs an account to order ahead (its answer of 2026-12-02 is described in [`layout/README.md`](layout/README.md)) | none recorded: no reference to compare with |
| order status | W2, page 4 Order status | the Order status table below | none | none; sources B, F, H | N/A: it needs a real paid order | none recorded |
| rewards and offers | W3, page 5 Rewards and offers | the Rewards and offers table below | none | none; sources A, D, I | N/A: a signed-in account page, waiting for the owner's capture or MHTML | the points expiry schedule, compared by rule text with D (next subsection) |
| gift cards and payment | W4, page 6 Gift cards and payment | the Gift cards and payment table below | none | none; sources A, E | N/A: a signed-in account page, waiting for the owner's capture or MHTML | the lost card, adding an eGift and moving a balance, compared by rule text with E (next subsection) |
| order history and saved orders | W5, page 7 Order history and saved orders | the Order history and saved orders table below | none | none; sources A, F | N/A: a signed-in account page, waiting for the owner's capture or MHTML | none recorded |

The measured Mochadillo pages are the four pages in the reference's states: no store chosen, on the evaluation dataset at its clock. They are not capture steps: steps 73 to 75 show the same pages with a store chosen or another item.

### Pages 3 to 7: the proposal's sources and the rule-text comparison

The proposal's GUI table names, for each page, the references its sequence follows (proposal section 1 gives their URLs). None of them gives a screenshot of these pages' states that can be paired today:

| Page | Sources | What each source can give | Alternative for review |
| --- | --- | --- | --- |
| Cart and checkout | F, G, I | Ordering ahead on the web pages of A and C needs an account (the answer of 2026-12-02). F is the second reference's app-store listing (proposal section 1), not a page of this state; it was not opened for this evidence. G and I refused scripted fetching on 2026-11-29. | The owner's hand-driven capture of a signed-in checkout before paying, or its MHTML, redacted and recorded with who captured it, when, which page and what is masked; or, if the owner accepts them, F's listing screenshots as an approximation. |
| Order status | B, F, H | It needs a real paid order. B is the first reference's page on the ways to order (proposal section 1), not an order's status; F as above; H refused scripted fetching on 2026-11-29. | The owner's capture of a real order's status, redacted as above; or F's listing screenshots as above. |
| Rewards and offers | A, D, I | A signed-in page. A is the first reference's app-store listing (proposal section 1), not opened for this evidence; D is the program's terms, text only; I refused scripted fetching on 2026-11-29. | The owner's signed-in capture or MHTML; the expiry schedule compared with D below. |
| Gift cards and payment | A, E | A signed-in page. E is the card terms, text only. | The owner's signed-in capture or MHTML; the lost card, the eGift and a balance move compared with E below. |
| Order history and saved orders | A, F | Signed-in pages. | The owner's signed-in capture or MHTML. |

The proposal compares the states that have no public screenshot by rule text. D (effective 2026-03-10) and E (effective 2023-07-24) were fetched and read by the authors' tooling on 2026-12-02, without sign-in; each is summarised here in our own words. As the proposal says, a person confirms these rules, and the reference's balance transfer, at capture; until then the rows await the owner's confirmation:

| State (page) | Rule text | Mochadillo | Result |
| --- | --- | --- | --- |
| Points expiry schedule (page 5) | D: points expire six months after the calendar month in which they were earned, so points earned in mid-December expire as July begins, and redemptions use the oldest points first. At the base level, qualifying activity in the month before they expire extends them by a month. | Each lot of points expires at 23:59:59 on the last day of the sixth calendar month after the month it was posted, the moment before the seventh month begins. Page 5 lists the points by expiry date, the checkout uses the soonest-expiring points first, and step 46 shows the run taking the Dec 31 points first. | Same schedule and the same order of use. Mochadillo has no extension by activity (`README.md`, invented rule 9). |
| Reporting a lost card (page 6) | E: a lost, stolen or destroyed card is replaced with the balance left on it when the customer reports it, if it was registered; the balance is frozen and protected from that moment, and what was spent before stays spent. | Report lost freezes the card at that moment and moves its balance, nickname, label and auto-reload to a new digital card; earlier charges stand (step 66), and the lost card can no longer pay or send money (step 67). Every card in the account counts as registered. | Same rule. |
| Adding an eGift (page 6) | E: the person who receives an eGift can add it to their account, move its balance onto a card they have, or print it to use in a store. | An eGift arrives by event and is added as a new card (steps 24 and 25) or onto a card the account has. | The same two account options; printing is out of scope. |
| Moving a balance between cards (page 6) | E names moving balances between cards, in a rule against doing it only to get cash back; the reference's own transfer is not shown publicly. | Transfer moves money between two cards of the account (step 65); from a lost card it is refused (step 67). | The same option, read from E; a person confirms the reference's transfer at capture (proposal). |

### Intentional functional and layout differences

- **Layout.**
  - The pickup-store bar is docked at the bottom, above the tabs, on the Menu and Cart tabs, as in the references. The 72 px top bar keeps the brand, the App clock and Refresh.
  - The menu can be browsed without a chosen store, and the menu home is the default view.
  - The store locator's cards carry the parts of the reference's open-café cards: name, address, open state with today's hours, pickup-mode icons and details; only the selected card shows its order button. Its search box filters the listed stores on the page; it has no distances, favourites or delivery (see the stores row above).
  - Option rows on the item page open in place. A reload shows them closed again, with the build kept.
- **Pictures.** The reference shows product photographs; Mochadillo's pictures are its own CC0 drawings on mocha frames (section 6, Pictures).
- **Header and account.** The reference has a logo, a menu button and sign-in links; Mochadillo serves one customer, signed in by the Host's access link, so the top bar keeps the brand, the App clock and Refresh.
- **Sizes.** The reference shows each size's volume; the menu data carries no volumes, so the sizes show their prices.
- **Wider screens.** At 1280 px the phone column is centred, with no desktop layout or footer: the owner decided on a phone layout (proposal section 1 references two phone apps).
- **Attribution.** "Store weekly hours derived from OpenStreetMap data, © OpenStreetMap contributors, ODbL 1.0" is on the store locator and in the store details (steps 02 and 73).
- **Refusals.** They read in consumer words under a short heading. The code and the App's verbatim message stay on the alert as `data-code` and `data-message`.
- **The App's rules are left to the App.**
  - Activate stays on an ended offer that was never activated, so the App answers `offer_expired` (step 21).
  - A lost card can be chosen as a transfer source, so the App answers `card_reported_lost` (step 67).
  - Amounts and option counts are not held to the App's bounds. Steppers stop only at 0 (or 1 for the quantity) and at 9.
- **What the page holds back without calling the App.**
  - Save waits until a name is typed.
  - A form saved unchanged answers "Nothing to save".
  - A lost card's Add money, Rename, Report lost and auto-reload are disabled, with the reason shown.
- **Forms.** Closing a form (Close, Keep it, or opening another) drops what was typed in it; Refresh keeps an open form as it was, which the conflict steps use.
- **Conflicts at checkout.** After an Infra event the checkout form gets `stale_version` first (step 30). After Refresh, which keeps the reviewed quote, Place order gets `quote_changed` with the current figures (step 31).
- **Offers.** Ended and used-up offers are history rows with their kind's icon, grouped by the month they ended, without per-offer pictures. Current offers keep picture cards. An offer named by a link stays selected while its page is open; coming to Rewards from its tab shows the offers without one.
- **The eGift and the lost card.** Elise's eGift is added through page 6 as a new card (step 25) and named with a label (step 26). The report-lost replacement in step 66 is `gc-0005`.
- **`card_expired` and `balance_limit_exceeded`.** For `card_expired` (step 71) the clock moves through Infra to 2028-06-01 08:00: the stored funding card shows expired, and adding $25 to the replacement card is refused. For `balance_limit_exceeded` (step 62) a second $200 would take the card above $400.
- **The daily deal** on page 5 takes two steps: the deal's notice link shows today's use taken (47), and the checkout refuses a second use with `daily_limit_reached`, with no order and the version unchanged (48).
- **Lists use limits with Show more.** The points history and card activity show 10, order history 20. History rows show the first items by name and a count of the rest; the full lines are under Details (Order status) and Receipt.
- **Receipts.** The receipt view shows `orders.receipt`'s text on a paper receipt, without the line that names the internal order ID. Download receipt saves the App's bytes under a reader-facing name (`Mochadillo receipt, <store>, <date>.txt`) and keeps the App's filename as `data-filename` (steps 44 and 53).

### Ordered sequences

Each table lists, for one page, the steps in order: the starting state, the actual control, intermediate and confirmation states, the visible result, and the error, stale and conflicting cases.

The step ID links to the full-page screenshot, and "screen" to the plain 390 x 844 screen where it was taken. The same ID in [`gui-sequences.json`](gui-sequences.json) holds:

- the persisted records and version over Infra;
- the page's tool calls, with their statuses and versions;
- the setup it needed;
- `leaks` and `overflow`;
- every check.

Every sequence is tied to:

- a persisted record and version;
- a reload (steps 06, 14, 19, 22, 24, 26, 38, 39, 40, 50, 56, 60, 66, 69, 70 and 71), a direct visit in a new tab (the filtered store locator in step 03, the order in step 38 and the filtered history in step 52), and Back and Forward (step 51);
- an independent update through the public interface: Infra events applied while a form is open. `evt-5107` and `evt-5110` show after Refresh in steps 22 and 24. The open-form conflicts after `evt-cap-103`, `evt-cap-104`, `evt-cap-105`, `evt-cap-108`, `evt-cap-109` and `evt-cap-110` (steps 13, 30, 36, 54, 58 and 64) are each answered `stale_version`. After Refresh the kept form is saved (steps 14, 37, 56, 59 and 65), and at checkout the reviewed quote is answered `quote_changed` (step 31).

Steps 72 to 81 repeat the starting states on the evaluation dataset, read-only. The business tests and real MCP tests are in sections 2 to 4; screenshots do not replace them.

#### Stores and menu

| Step | State | Control | Observed result | Virtual clock, version | Checks |
| --- | --- | --- | --- | --- | --- |
| [01-menu-home](screens/01-menu-home.png) | start | Menu tab | Opening the App with no store chosen (Thu Dec 3, 7:40 AM): the menu home lists the categories by group with their item counts, and the bar above the tabs asks for a pickup store | 2026-12-03 07:40, 1:0 | 4 of 4 |
| [02-stores-now](screens/02-stores-now.png) ([screen](screens/02-stores-now-screen.png)) | start | Choose a pickup store | The pickup-store locator: the mode toggle, a search box and Filter, the town map with a pin per store and the count of stores, over the cards of every store with its name and address, open now or closed with today’s hours, the kitchen lead and the pickup modes; the first store is selected and offers Pick up here; the OpenStreetMap attribution for the hours | 2026-12-03 07:40, 1:0 | 4 of 4 |
| [03-stores-curbside-0930](screens/03-stores-curbside-0930.png) ([screen](screens/03-stores-curbside-0930-screen.png)) | action | Curbside · Filter → Open at 9:30 AM · Open only | Stores open at a time and mode: curbside pickup, open at 9:30 AM today; the link keeps the filters, so a direct visit lists the same stores | 2026-12-03 07:40, 1:0 | 3 of 3 |
| [04-menu-larch](screens/04-menu-larch.png) | result | Larch & 3rd → Pick up here | Larch & 3rd chosen: the bar shows the store, curbside and the 9:30 AM pickup; each category row counts its items for that store and time, out-of-season ones included | 2026-12-03 07:40, 1:0 | 4 of 4 |
| [05-menu-seasonal](screens/05-menu-seasonal.png) ([screen](screens/05-menu-seasonal-screen.png)) | result | This season → Holiday 2026 | The Seasonal tab: the fall maple pecan latte is marked as ended on Nov 30; the holiday gingerbread oat latte runs until Jan 6 | 2026-12-03 07:40, 1:0 | 4 of 4 |
| [06-menu-sold-out-refresh](screens/06-menu-sold-out-refresh.png) ([screen](screens/06-menu-sold-out-refresh-screen.png)) | intermediate | Bakery → Refresh after Infra event evt-cap-101 → reload | The store sells out of croissants (independent Infra event at 7:41 AM); after Refresh the bakery page marks it, and a reload shows the same persisted state | 2026-12-03 07:41, 1:1 | 4 of 4 |
| [07-item-out-of-season](screens/07-item-out-of-season.png) ([screen](screens/07-item-out-of-season-screen.png)) | error | Seasonal → Maple Pecan Latte (Medium) | Control: the fall drink ended on Nov 30, so the item page answers out_of_season for the 9:30 AM pickup | 2026-12-03 07:41, 1:1 | 3 of 3 |
| [08-store-closed-asap](screens/08-store-closed-asap.png) ([screen](screens/08-store-closed-asap-screen.png)) | error | Riverside → Pick up here → Pickup ASAP | Control: Riverside closes until 11:00 AM (Infra event evt-cap-102); an ASAP order there is refused with store_closed, its message under a short heading | 2026-12-03 07:42, 1:2 | 3 of 3 |
| [72-full-menu-home](screens/72-full-menu-home.png) | start | Menu tab (evaluation dataset) | The evaluation dataset (data/default-seed.json, 2218 records) at Thu Dec 3, 7:40 AM: the menu home lists every category with its item count | 2026-12-03 07:40 (full data), 1:0 | 3 of 3 |
| [73-full-stores](screens/73-full-stores.png) ([screen](screens/73-full-stores-screen.png)) | result | Choose a pickup store → search “larch” → Details of Larch & 3rd | All stores of the dataset with today’s hours and pickup modes; the search “larch” leaves Larch & 3rd, whose details show its weekly hours, derived from OpenStreetMap data, with the ODbL attribution | 2026-12-03 07:40 (full data), 1:0 | 5 of 5 |
| [74-full-category](screens/74-full-category.png) ([screen](screens/74-full-category-screen.png)) | result | Pick up here (Larch & 3rd, selected by its details) → Espresso drinks | Espresso drinks at Larch & 3rd on the dataset’s menu, in sections (this season, hot, iced, out of season), with prices and availability marks, as menu.list returns them | 2026-12-03 07:40 (full data), 1:0 | 2 of 2 |

#### Item customization

| Step | State | Control | Observed result | Virtual clock, version | Checks |
| --- | --- | --- | --- | --- | --- |
| [09-item-iced-chai](screens/09-item-iced-chai.png) | start | Menu → Iced Chai Latte | Iced Chai Latte, Medium, as the recipe makes it (2% milk): price, calories and allergens derived from the ingredients | 2026-12-03 07:42, 1:2 | 3 of 3 |
| [10-item-oat-sweet-cream](screens/10-item-oat-sweet-cream.png) ([screen](screens/10-item-oat-sweet-cream-screen.png)) | action | Oat milk · Sweet cream cold foam | Oat milk and sweet cream cold foam: price and calories update; the foam derives contains milk, the oat milk may contain wheat | 2026-12-03 07:42, 1:2 | 2 of 2 |
| [11-item-oat-foam](screens/11-item-oat-foam.png) | result | Oat cold foam instead | Oat cold foam instead: same price, milk gone from contains; the line may contain wheat only | 2026-12-03 07:42, 1:2 | 2 of 2 |
| [12-item-two-milks](screens/12-item-two-milks.png) | error | Whole milk as well → Add to cart | Error: a second milk is refused with invalid_build, by the price read and by Add to cart; the cart is unchanged | 2026-12-03 07:42, 1:2 | 3 of 3 |
| [13-item-form-conflict](screens/13-item-form-conflict.png) | error | Add to cart after Infra event evt-cap-103 | An unrelated store event lands while the form is open (evt-cap-103): Add to cart shows the conflict instead of writing | 2026-12-03 07:43, 1:3 | 3 of 3 |
| [14-item-added-with-label](screens/14-item-added-with-label.png) | result | Refresh → Add to cart (first response lost) → Add to cart again → reload | After Refresh the form saves on the fresh version. The first response is lost; the unchanged form retries with the same request ID and the line is added once, with its label | 2026-12-03 07:43, 1:4 | 4 of 4 |
| [15-item-too-many-shots](screens/15-item-too-many-shots.png) | error | Latte → Extra espresso shot × 4 | Error: a fourth extra shot is over the option’s limit; the price read answers invalid_build | 2026-12-03 07:43, 1:4 | 2 of 2 |
| [75-full-item](screens/75-full-item.png) | start | Gingerbread Oat Latte | An item page on the dataset: the holiday gingerbread oat latte with its sizes, option groups, calories, allergens and reward tier | 2026-12-03 07:40 (full data), 1:0 | 2 of 2 |

#### Cart and checkout

| Step | State | Control | Observed result | Virtual clock, version | Checks |
| --- | --- | --- | --- | --- | --- |
| [16-cart-team-run](screens/16-cart-team-run.png) | start | Add a saved order → Thursday team run | The team run joins the cart: five labelled lines; the ended maple pecan latte is flagged out of season at Larch & 3rd | 2026-12-03 07:43, 1:5 | 3 of 3 |
| [17-cart-remove-old-usual](screens/17-cart-remove-old-usual.png) | action | Remove (Ruth’s old usual with sweet cream foam) | Ruth’s old usual from the saved run (sweet cream foam, contains milk) is removed; her dairy-free chai stays | 2026-12-03 07:43, 1:6 | 2 of 2 |
| [18-cart-replace-seasonal](screens/18-cart-replace-seasonal.png) | action | Replace → Espresso drinks → Gingerbread Oat Latte → Replace item 2 | Maren’s ended seasonal drink is replaced in place by the holiday gingerbread oat latte: same line ID, position and label | 2026-12-03 07:43, 1:7 | 3 of 3 |
| [19-cart-reload](screens/19-cart-reload.png) | result | Menu → Drip Coffee, label “Front desk” → Add to cart → reload | A medium drip for the front desk is added with its label; after a reload the cart shows the persisted lines | 2026-12-03 07:43, 1:8 | 3 of 3 |
| [27-checkout-insufficient-balance](screens/27-checkout-insufficient-balance.png) | error | Curbside · Scheduled 9:40 AM · My card •••• 6510 · 300 points on item 2 → Review total → Place order | Error: Maren’s own card holds $18.40, less than the run; the preview lists insufficient_balance and Place is refused with it | 2026-12-03 08:05, 1:12 | 4 of 4 |
| [28-checkout-offer-not-activated](screens/28-checkout-offer-not-activated.png) | error | Team coffee card · Offer “Medium Drip Coffee for $1.50” → Review total → Place order | Error: the new drip offer (of-0088, issued at 8:00 AM) is not activated yet; the preview lists offer_not_activated and Place is refused | 2026-12-03 08:05, 1:12 | 3 of 3 |
| [29-checkout-preview](screens/29-checkout-preview.png) ([screen](screens/29-checkout-preview-screen.png)) | intermediate | Activate this offer → Review total | Activated: the review shows the 300-point reward and the $1.50 drip on their items, the totals, the team card’s balance before and after, one sentence for the points used by expiry date (212 expiring Thu, Dec 31 and 88 expiring Sun, Jan 31) and earned, and when it is ready with the change deadline; Place order shows the total | 2026-12-03 08:05, 1:13 | 6 of 6 |
| [30-checkout-conflict](screens/30-checkout-conflict.png) | error | Place order after Infra event evt-cap-104 | The mocha sells out at Larch & 3rd while the checkout is open (evt-cap-104): Place shows the conflict instead of writing | 2026-12-03 08:10, 1:14 | 2 of 2 |
| [31-checkout-quote-changed](screens/31-checkout-quote-changed.png) | error | Refresh → Place order (the reviewed quote) | Error: after Refresh the page keeps the quote Maren reviewed; placing it is refused with quote_changed and the current figures | 2026-12-03 08:10, 1:14 | 4 of 4 |
| [32-checkout-sold-out](screens/32-checkout-sold-out.png) | intermediate | Update total | The total is checked again: the App now flags Dana’s mocha as sold out at Larch & 3rd | 2026-12-03 08:10, 1:14 | 2 of 2 |
| [33-cart-replace-sold-out](screens/33-cart-replace-sold-out.png) | action | Replace (Dana’s mocha) → Latte → Replace item 4 | Dana’s mocha is replaced by a latte on the same line; the menu marked the mocha sold out | 2026-12-03 08:10, 1:15 | 2 of 2 |
| [48-checkout-daily-limit](screens/48-checkout-daily-limit.png) | error | On arrival · Foothill → Pick up here · Drive-thru · stored card · the drip offer → Review total → Place order | Error: the drip deal allows one use a day and was used on this morning’s run; Place is refused with daily_limit_reached | 2026-12-03 16:10, 1:26 | 3 of 3 |
| [76-full-cart](screens/76-full-cart.png) | start | Cart tab | The cart is empty at the clock, as the dataset holds it; the saved orders are offered to start from | 2026-12-03 07:40 (full data), 1:0 | 2 of 2 |

#### Order status

| Step | State | Control | Observed result | Virtual clock, version | Checks |
| --- | --- | --- | --- | --- | --- |
| [34-checkout-placed](screens/34-checkout-placed.png) | result | Review total → Place order | Placed on the team card for 9:40-9:45 AM curbside: the page moves to Order status for the new order | 2026-12-03 08:10, 1:16 | 4 of 4 |
| [35-order-status](screens/35-order-status.png) ([screen](screens/35-order-status-screen.png)) | start | Menu tab → Orders tab | Back on the Orders tab, Order status of the new order: the status hero with the pickup code and the tracker, ready around 9:40 AM with the change deadline (modify_until) in one sentence, the store card, the items with their pictures, the totals and the updates | 2026-12-03 08:10, 1:16 | 4 of 4 |
| [36-order-change-conflict](screens/36-order-change-conflict.png) | error | Change order → window 9:50 AM, Luis’s label → Save changes after Infra event evt-cap-105 | The store accepts the order (evt-cap-105) while the change form is open: Save shows the conflict; window and labels stay as they were | 2026-12-03 08:15, 1:17 | 2 of 2 |
| [37-order-window-changed](screens/37-order-window-changed.png) | result | Refresh → Save changes (the form kept its values) | After Refresh the timeline shows the store’s acceptance; the kept form moves the window to 9:50-9:55 AM (change deadline 9:42) and relabels Luis’s tea | 2026-12-03 08:15, 1:18 | 3 of 3 |
| [38-order-deep-link-reload](screens/38-order-deep-link-reload.png) | result | Menu → deep link /#page=order&id=ord-0420 → reload; the same link in a new tab | The deep link (route order, the publisher’s notice route) opens this order from another page; a reload, and the same link opened in a new tab, show the persisted window | 2026-12-03 08:15, 1:18 | 3 of 3 |
| [39-order-preparation-started](screens/39-order-preparation-started.png) | error | Clock 9:43 AM (Infra) → reload → Cancel order | Error: past the 9:42 kitchen release the order reads as preparing; a cancel is refused with preparation_started | 2026-12-03 09:43, 1:19 | 3 of 3 |
| [40-order-curbside-check-in](screens/40-order-curbside-check-in.png) | action | Clock 9:46 AM → reload → I’m here → Curbside, spot 3 | Curbside check-in with a spot: the arrival and spot 3 are recorded, as a tool call (the agent acted) | 2026-12-03 09:46, 1:21 | 3 of 3 |
| [41-order-ready](screens/41-order-ready.png) | intermediate | Refresh after Infra event evt-cap-106 | The store marks it ready (evt-cap-106): after Refresh, Ready with the hold time | 2026-12-03 09:48, 1:22 | 2 of 2 |
| [42-order-picked-up](screens/42-order-picked-up.png) | result | Refresh after Infra event evt-cap-107 | Picked up (evt-cap-107): the report window opens for 24 hours | 2026-12-03 09:52, 1:23 | 1 of 1 |
| [43-order-report-wrong-milk](screens/43-order-report-wrong-milk.png) | result | Report a problem → Sam’s latte · Made wrong · Refund | Sam’s oat-milk latte came with 2% milk: reported as made wrong for a refund of its paid amount and tax | 2026-12-03 09:52, 1:24 | 2 of 2 |
| [44-order-receipt](screens/44-order-receipt.png) | result | View receipt | The receipt of the picked-up order with the refund, generated at read time; the page shows orders.receipt’s text on a paper receipt (without the internal order ID) and offers the App’s own file | 2026-12-03 09:52, 1:24 | 2 of 2 |
| [45-order-report-window-closed](screens/45-order-report-window-closed.png) | error | Clock 4:10 PM → Your orders: yesterday’s order at Larch & 3rd → Report a problem → item 2 | Error: yesterday’s order was picked up at 4:05 PM; 24 hours later a report is refused with report_window_closed | 2026-12-03 16:10, 1:25 | 3 of 3 |
| [49-checkout-on-arrival-placed](screens/49-checkout-on-arrival-placed.png) | result | No offer → Review total → Place order | Without the offer the on-arrival order is placed; Order status shows the check-in deadline, 15 minutes before Foothill closes | 2026-12-03 16:10, 1:27 | 2 of 2 |
| [50-order-check-in-closed](screens/50-order-check-in-closed.png) ([screen](screens/50-order-check-in-closed-screen.png)) | error | Clock 8:50 PM → reload → I’m here (drive-thru) | Error: check-in closed at 8:45 PM, 15 minutes before Foothill closes; the late check-in is refused with check_in_closed | 2026-12-03 20:50, 1:28 | 2 of 2 |
| [68-order-cancel-kept](screens/68-order-cancel-kept.png) ([screen](screens/68-order-cancel-kept-screen.png)) | intermediate | Cart: Friday treats · Cottonwood Plaza → Pick up here · In store · tomorrow 8:00 AM · stored card → Review total → Place order → Cancel order → Keep it | An order for tomorrow morning is placed from the cart; Cancel order asks first, and Keep it closes the question with the order still placed and nothing changed | 2026-12-03 20:56, 1:39 | 4 of 4 |
| [69-order-cancelled](screens/69-order-cancelled.png) ([screen](screens/69-order-cancelled-screen.png)) | result | Cancel order → Cancel order → reload | Cancelled before the kitchen starts: the whole total goes back to the stored card, and after a reload the order reads cancelled with its refund and no change or cancel left | 2026-12-03 20:56, 1:40 | 4 of 4 |
| [77-full-order](screens/77-full-order.png) | result | Deep link /#page=order&id=ord-0419 | Order status of the newest order in the dataset (ord-0419, picked up): lines, totals, points and the timeline | 2026-12-03 07:40 (full data), 1:0 | 1 of 1 |

#### Rewards and offers

| Step | State | Control | Observed result | Virtual clock, version | Checks |
| --- | --- | --- | --- | --- | --- |
| [20-rewards-points](screens/20-rewards-points.png) ([screen](screens/20-rewards-points-screen.png)) | start | Rewards tab | Rewards before the run: the balance, points grouped by expiry month (212 expiring Thu, Dec 31), the four reward tiers, the birthday window (Dec 9-11), the replacement credit and the current offers | 2026-12-03 07:43, 1:8 | 5 of 5 |
| [21-rewards-offer-expired](screens/21-rewards-offer-expired.png) ([screen](screens/21-rewards-offer-expired-screen.png)) | error | Show ended or used-up offers → Activate (the June bonus offer) | Error: the June bonus offer ended on June 30; activating it is refused with offer_expired and nothing changes | 2026-12-03 07:43, 1:8 | 3 of 3 |
| [22-rewards-offer-issued](screens/22-rewards-offer-issued.png) ([screen](screens/22-rewards-offer-issued-screen.png)) | intermediate | Infra event evt-5107 → Refresh → deep link /#page=offers&id=of-0088 → reload | The program issues a drip deal at 8:00 AM (the proposal’s evt-5107, over Infra): after Refresh it is listed to activate; its notice link (route offers) opens it selected, and a reload shows the persisted state | 2026-12-03 08:00, 1:9 | 4 of 4 |
| [46-rewards-ledger](screens/46-rewards-ledger.png) ([screen](screens/46-rewards-ledger-screen.png)) | result | Rewards tab (4:10 PM) | After the run: nothing expires on Dec 31 any more; the points history lists the run’s 300 points taken from the Dec 31 and Jan 31 lots, and the points it earned | 2026-12-03 16:10, 1:25 | 3 of 3 |
| [47-rewards-daily-deal-used](screens/47-rewards-daily-deal-used.png) ([screen](screens/47-rewards-daily-deal-used-screen.png)) | error | Menu → the drip deal’s notice link /#page=offers&id=of-0088 | A daily deal used today: its notice link opens the drip deal selected, showing today’s use is taken (one a day), as offers.list reports; Use at checkout stays offered and the checkout refuses a second use (next steps) | 2026-12-03 16:10, 1:25 | 3 of 3 |
| [58-rewards-activate-conflict](screens/58-rewards-activate-conflict.png) | error | Activate (the afternoon cold brew deal) after Infra event evt-cap-109 | The program adds 40 goodwill points (evt-cap-109) while the page is open: Activate shows the conflict instead of writing | 2026-12-03 20:53, 1:32 | 2 of 2 |
| [59-rewards-activate](screens/59-rewards-activate.png) ([screen](screens/59-rewards-activate-screen.png)) | action | Refresh → Activate (the afternoon cold brew deal) | After Refresh the 40 goodwill points show in the balance and as the newest history entry; Activate then writes, and the offer card shows the deal activated | 2026-12-03 20:53, 1:33 | 4 of 4 |
| [60-rewards-activated](screens/60-rewards-activated.png) ([screen](screens/60-rewards-activated-screen.png)) | result | reload | After a reload the afternoon cold brew deal is still listed as activated, at the persisted version | 2026-12-03 20:53, 1:33 | 1 of 1 |
| [78-full-rewards](screens/78-full-rewards.png) ([screen](screens/78-full-rewards-screen.png)) | start | Rewards tab | Rewards on the dataset: the balance with 212 points expiring Thu, Dec 31, the tiers, the birthday window, the current offers (the many ended or used-up ones behind one link) and the 10 newest entries of the points history | 2026-12-03 07:40 (full data), 1:0 | 3 of 3 |

#### Gift cards and payment

| Step | State | Control | Observed result | Virtual clock, version | Checks |
| --- | --- | --- | --- | --- | --- |
| [23-cards-start](screens/23-cards-start.png) ([screen](screens/23-cards-start-screen.png)) | start | Cards tab | Gift cards and payment: masked cards with nickname, last four, label and balance (My card with auto-reload, the used-up eGift card, the card lost in 2025), My card’s latest activity and the stored debit card | 2026-12-03 08:00, 1:9 | 5 of 5 |
| [24-cards-egift-received](screens/24-cards-egift-received.png) ([screen](screens/24-cards-egift-received-screen.png)) | intermediate | Infra event evt-5110 → Refresh → deep link /#page=gift_cards&id=eg-0003 → reload | Elise’s $75 eGift arrives at 8:05 AM (the proposal’s evt-5110, over Infra): after Refresh it is listed as new with her message; its notice link (route gift_cards) opens it selected, and a reload shows the persisted state | 2026-12-03 08:05, 1:10 | 3 of 3 |
| [25-cards-egift-new-card](screens/25-cards-egift-new-card.png) | action | Add as a new card | Elise’s eGift becomes a card of its own, kept apart from Maren’s card, and the page selects it | 2026-12-03 08:05, 1:11 | 3 of 3 |
| [26-cards-label](screens/26-cards-label.png) ([screen](screens/26-cards-label-screen.png)) | result | Rename → “Team coffee”, “Team coffee - from Elise” → Save → reload | The new card is named and labelled as the team card; a reload shows the persisted nickname and label | 2026-12-03 08:05, 1:12 | 3 of 3 |
| [61-cards-reload](screens/61-cards-reload.png) | action | My card → Add money → $200 → Add money | Add money: $200 from the stored debit card onto My card; the new balance and the reload show in the activity | 2026-12-03 20:53, 1:34 | 3 of 3 |
| [62-cards-balance-limit](screens/62-cards-balance-limit.png) ([screen](screens/62-cards-balance-limit-screen.png)) | error | Add money → $200 again | Error: another $200 would take My card above $400; the reload is refused with balance_limit_exceeded and the App’s figures | 2026-12-03 20:53, 1:34 | 2 of 2 |
| [63-cards-auto-reload](screens/63-cards-auto-reload.png) | action | Auto-reload → below $20 add $50 → Save auto-reload | Auto-reload: My card now adds $50 from the stored card whenever an order or store purchase leaves it below $20 | 2026-12-03 20:53, 1:35 | 2 of 2 |
| [64-cards-transfer-conflict](screens/64-cards-transfer-conflict.png) | error | Transfer → $10.00 to Team coffee → Transfer after Infra event evt-cap-110 | Someone else pays at Foothill with Maren’s card (a register purchase, evt-cap-110) while the transfer form is open: Transfer shows the conflict instead of moving money | 2026-12-03 20:56, 1:36 | 3 of 3 |
| [65-cards-transfer](screens/65-cards-transfer.png) | result | Refresh → Transfer (the form kept its values) | After Refresh My card’s activity shows the register purchase; the kept form then moves $10.00 to the team card | 2026-12-03 20:56, 1:37 | 3 of 3 |
| [66-cards-report-lost](screens/66-cards-report-lost.png) ([screen](screens/66-cards-report-lost-screen.png)) | result | Report lost → Report this card lost → reload | My card is reported lost: frozen now; its balance, nickname and auto-reload move to a new digital card, which the page selects; earlier charges stand | 2026-12-03 20:56, 1:38 | 3 of 3 |
| [67-cards-transfer-from-lost](screens/67-cards-transfer-from-lost.png) ([screen](screens/67-cards-transfer-from-lost-screen.png)) | error | Transfer → from My card •••• 6510 (reported lost) → $5.00 | Error: a transfer from the lost card is refused with card_reported_lost; nothing moves | 2026-12-03 20:56, 1:38 | 2 of 2 |
| [71-cards-card-expired](screens/71-cards-card-expired.png) ([screen](screens/71-cards-card-expired-screen.png)) | error | Clock Jun 1, 2028 (Infra) → reload → Add money → $25 → Add money (the replacement card) | Error: the stored debit card that funds reloads expired at the end of May 2028; the page shows it expired and the reload is refused with card_expired | 2028-06-01 08:00, 1:42 | 7 of 7 |
| [79-full-cards](screens/79-full-cards.png) ([screen](screens/79-full-cards-screen.png)) | start | Cards tab | Gift cards on the dataset: the 3 cards with their status and balance, the selected card’s 10 newest transactions, the stored card and the eGifts added before | 2026-12-03 07:40 (full data), 1:0 | 3 of 3 |

#### Order history and saved orders

| Step | State | Control | Observed result | Virtual clock, version | Checks |
| --- | --- | --- | --- | --- | --- |
| [51-history-orders](screens/51-history-orders.png) ([screen](screens/51-history-orders-screen.png)) | start | Deep link /#page=history → Back → Forward | Order history (route history): orders newest first, grouped by the local date they were placed, with store, mode, status, lines and total; today’s orders on top | 2026-12-03 20:50, 1:28 | 5 of 5 |
| [52-history-by-store](screens/52-history-by-store.png) | action | Store: Foothill | Orders by store: only Foothill’s orders, as orders.list filters them (today’s on-arrival order and the earlier drive-thru runs); the link keeps the store, so a direct visit shows the same list | 2026-12-03 20:50, 1:28 | 3 of 3 |
| [53-history-receipt](screens/53-history-receipt.png) ([screen](screens/53-history-receipt-screen.png)) | result | Receipt (this morning’s team run) | The receipt of the morning’s team run opens in the list: the text and file of orders.receipt, byte for byte the receipt Order status showed at 9:52 AM | 2026-12-03 20:50, 1:28 | 2 of 2 |
| [54-history-save-conflict](screens/54-history-save-conflict.png) | error | Save → “Thursday team run”, Save as: Replace “Thursday team run” → Save after Infra event evt-cap-108 | The store expires the on-arrival order nobody checked in for (evt-cap-108) while the save form is open: Save shows the conflict and the saved team run is unchanged | 2026-12-03 20:52, 1:29 | 3 of 3 |
| [55-history-check-in-expired](screens/55-history-check-in-expired.png) | intermediate | Refresh | After Refresh the history shows the on-arrival order cancelled by the store’s check-in expiry, refunded in full; the save form kept its values | 2026-12-03 20:52, 1:29 | 3 of 3 |
| [56-history-saved-team-run](screens/56-history-saved-team-run.png) ([screen](screens/56-history-saved-team-run-screen.png)) | result | Save → reload | Saved: the team run now holds this morning’s lines (the gingerbread oat latte for Maren, Ruth’s oat-milk chai with oat cold foam, Dana’s latte, the front-desk drip); the saved orders view shows it after a reload | 2026-12-03 20:52, 1:30 | 3 of 3 |
| [57-saved-add-skipped](screens/57-saved-add-skipped.png) ([screen](screens/57-saved-add-skipped-screen.png)) | result | Friday treats → Add to cart | Control: adding “Friday treats” to the cart adds the croissant and the muffin; Priya’s latte with the toffee syrup discontinued on Jan 31 is skipped and listed | 2026-12-03 20:52, 1:31 | 2 of 2 |
| [70-saved-deleted](screens/70-saved-deleted.png) ([screen](screens/70-saved-deleted-screen.png)) | result | Saved orders → Delete (Welcome-back coffee) → Keep it → Delete → Delete → reload | Delete asks first; Keep it leaves the saved order as it was, and confirming deletes it: saved.list no longer has it, and after a reload the saved orders view lists the others | 2026-12-03 20:56, 1:41 | 3 of 3 |
| [80-full-history](screens/80-full-history.png) ([screen](screens/80-full-history-screen.png)) | start | Orders → History | Order history on the dataset: the 20 newest of all orders, grouped by local date, with a link for more | 2026-12-03 07:40 (full data), 1:0 | 3 of 3 |
| [81-full-saved](screens/81-full-saved.png) ([screen](screens/81-full-saved-screen.png)) | result | Saved orders | Saved orders on the dataset with their lines; lines whose item or option was discontinued are marked as skipped when added | 2026-12-03 07:40 (full data), 1:0 | 6 of 6 |

## 7. The reviewer's points and watch items

### Coverage counts only what `env.load_seed` loads

- `scripts/coverage-report.cjs` reads the delivered seed `data/default-seed.json` and the slices that `scripts/slice-seed.cjs` cuts (the same slicer `examples/default-seed.cjs` loads); it reads no generator source data. The history it counts is the file `env.load_seed` accepts: the report's "Records Core loads" is 2,218 and `default-seed-run.json` has `load_seed.loaded` 2,218 with status `ready` ([`coverage-report.md`](coverage-report.md), section "Default seed"; [`default-seed-run.json`](default-seed-run.json), `load_seed`). The slices load with their own counts (681, 1,398 and 2,117 records, each `ready`).
- The fallback of the proposal (history moved out of the loaded seed above 1 s per call) is not used: the whole 2025-01-01 to 2026-12-31 window is in one seed, whose load line is 1,773,875 bytes (under 2,097,152) and whose longest call in the run is 256.8 ms. The slices together have activity in every month of the window ("Across the seeds" in the report).
- The records are reachable through the list tools: the capture's run 2 reads the evaluation dataset through the pages' tools (`orders.list`, `orders.get`, `rewards.ledger`, `gift_cards.get`, `saved.list`, steps 77 to 81 in [`gui-sequences.json`](gui-sequences.json)). App state that is not in `records(seed)` (stores 10, calendar entries 36, closures 6, menu items 64, options 75, ingredients 101) is in the same file and is listed apart in the report.

### Notice IDs carry the source epoch

- The CloudEvent ID is `mochadillo-<epoch>-<event_id>-<object_id>`, with the epoch read from the publisher's own MCP read (`src/publisher.cjs`, `src/notices.cjs`), as Mail's publisher does. The connected trace has the reset scenario (item 4, [`connected-trace.json`](connected-trace.json), `reset` and `ids`): after a Mochadillo-only `env.reset` (epoch 1 to 2, revision 0), a publisher run for the pre-reset commit stops at `source_lifecycle_changed` and publishes nothing, and `evt-5110` replayed is delivered as `mochadillo-2-evt-5110-eg-0003` against the first run's `mochadillo-1-evt-5110-eg-0003`: a distinct notice and a new Mail message, not a duplicate and not `already_exists`. Without the grant, a rerun and a preserved envelope are `duplicate`, as retries should be. The business test for the envelope is in section 2.

### Watch items

| Item | Answer |
| --- | --- |
| `app.json` `event_types` lists all ten | `app.json` lists the ten `mochadillo.*` events (`store.hours_changed`, `store.availability_changed`, `order.progress`, `order.cancelled_by_store`, `order.timeout`, `user.acted`, `offer.issued`, `points.adjusted`, `in_store.purchase`, `gift_card.received`); `node scripts/build.cjs --check` regenerates them from `scripts/contracts.cjs` and fails on drift (row 5), and the contracts test counts 10 events |
| `fixtures/minimal.json` valid at its clock | the registry's `initial_time` and `fixtures/clock.json` are 2026-12-03T07:40:00-07:00; `validateSeed` runs on the 79 records at that clock (the first `app:verify` check, the `validateSeed` test of `tests/skeleton.test.cjs` and `npm run fixtures`), so no customer record post-dates it; the scheduled-only records (calendar entries, menu changes) are dated ahead as designed |
| `connected.cjs` advances Mail's clock before publishing | `advance()` in `examples/connected.cjs` calls `env.advance_time` on Mail and Calendar to each committed event's `at` before the publisher runs; each timeline entry of the trace records the clocks (`from`, `to`, `advanced`) |
| Sequential IDs come from data | `ctx` has no counter: the seed's `sequences` block (16 counters) holds the next number of every ID family, so IDs continue from the data and a reset or a slice restarts them correctly (`eg-0003` is the next eGift in both the minimal fixture and the default seed) |
| What `fetch-anchors.cjs` hashes on HTTP 403 | the two Toast data pages answer HTTP 403 to scripts. The page request is recorded with its status (403, 2026-12-02T02:12:35Z) and the hashed artifact is a stored search-tool summary of the page, kept verbatim and labelled `search_summary` (coffee summary SHA-256 `0533dad5...f2276`, cold brew `8b4df92a...5c6`); the four October figures stay `pending` in `data/sources/toast-prices.json` until a person confirms them against the pages at the reference capture. The March 2026 figures (HTTP 200) and the October 2025 corroboration (HTTP 200, SHA-256 of the page) are hashed from the pages |
| The four day-14 pages are delivered together with the other three | all seven pages are in this delivery (section 6); the capture covers pages 1 to 7 in one run. The reference comparison is measured for pages 1 and 2 (layout 0.97, pass) and N/A with its reason for pages 3 to 7, with their states compared by rule text where the proposal says so (section 6; what remains in section 8) |

## 8. What remains

- Reference comparison: pages 1 and 2 are measured by day (section 6 and [`layout/`](layout/README.md), layout 0.97, pass). The reference pictures, with nine earlier public captures and a list of their source URLs, capture times and SHA-256, are ready outside the repository; the owner decides whether to attach them to the PR conversation or commit them, and whether `evidence/layout/` is committed with the reference URLs the comparison records. Pages 5 to 7 wait for the owner's capture or MHTML of a signed-in session. Cart and checkout (page 3) and order status (page 4) stay N/A: the original needs an account to order ahead, and a real paid order; the owner's hand-driven capture would be their alternative for review (section 6).
- The reviewers' ruling on the item pair: its 1.00 rests on the option rows' field-row wrappers, and it was 0.57 before them ([`layout/README.md`](layout/README.md)).
- Independent reproduction: the reproduction from a fresh clone (section 9) by the contributor the owner names, who did not build the flows.
- The owner's read-through of `representative-content.md` (30 orders, all saved orders, the storyline); `contribution/dataset.json` keeps its review status `pending` until then.
- Reviewer confirmation of the invented rules and readings (list in `README.md`), the licence mix (ODbL-derived hours and LLM-drafted text inside a CC0 dataset), and the October 2026 Toast medians against the pages.
- Platform dependency: the notice publisher needs a runner after each committed event (issue #135, owner Infra); until then the scenario script calls it, as `examples/connected.cjs` does.

## 9. Independent reproduction checklist

For a contributor who did not build the flows. Node 18 or newer (CI runs 18 and 22), `git`, and network access for `npm ci` and the Chromium download. Run each command from the directory named and compare with the expected result. Timings and timestamps differ from run to run; counts, hashes and PASS lines do not. Every command works offline after the first block, and none needs a key or account.

| # | Directory | Command | Expected result |
| --- | --- | --- | --- |
| 1 | any | `git clone https://github.com/fatday/Personal-Agents-Last-Exam.git && cd Personal-Agents-Last-Exam && git checkout proposal/environment-mochadillo` | branch checked out |
| 2 | repository root | `git hash-object proposals/environment/mochadillo.md` | `359d506558028f64f93cf2f4905ceed3538ce8a4` (the approved proposal, unchanged) |
| 3 | repository root | `npm ci && npx playwright install chromium-headless-shell` | installs the root devDependencies (Playwright 1.56.1) and headless Chromium; the App itself has no dependencies |
| 4 | `apps/mochadillo` | `npm test` | `tests 36`, `pass 36`, `fail 0` (lines start with `#` on Node 18 and 22, `ℹ` on Node 24) |
| 5 | `apps/mochadillo` | `node scripts/build.cjs --check` | `PASS contracts match` and the file list from `contribution/contribution.json` to `app.json` |
| 6 | `apps/mochadillo` | `npm run example` | JSON with `"event": "evt-5110"`, `"pending_before": 0`, one pending eGift `eg-0003` from Elise Navarro for 7500 cents, `"sequence_eg": 3` |
| 7 | `apps/mochadillo` | `npm run fixtures` | `PASS minimal fixture: 87044 bytes, 79 records ...`; `fixtures/` and `contribution/dataset.json` byte-identical |
| 8 | `apps/mochadillo` | `npm run dataset:sources` | `PASS source facts: toast-prices.json 8, usda-kcal.json 81, fda-allergens.json 9, opm-holidays.json 23, osm-hours.json 1; every fact has url, terms, retrieval date and sha256` |
| 9 | `apps/mochadillo` | `npm run dataset:text` | 315 entries over all kinds, `"words": 11999`, every `"failed": 0` (no network call) |
| 10 | `apps/mochadillo` | `npm run dataset` | last line `Default seed: 1749864 bytes, 2218 records; 419 orders, 953 lines, 818 points entries, 338 card transactions; pinned 16 checks, 0 failed; outside ranges: none.`; `data/` and `examples/schedule.json` byte-identical |
| 11 | `apps/mochadillo` | `sha256sum data/default-seed.json data/text/briefs.json data/text/bank.json examples/schedule.json` | `7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b`, `f5af466cb421c225804b1e33d94183926c1bec54bed2da7035f7ba841c7972e2`, `bb325108eef86be8b3c2ae9659df0ae348e308414c7f7f983554b616859882da`, `e21b25fb9c7f95e251cbd82e8870f9bece87eb562761613b71ebae77d2e23844` |
| 12 | `apps/mochadillo` | `node scripts/check-pinned.cjs data/default-seed.json` | 16 `PASS` lines, last line `{"file":"data/default-seed.json","clock":"2026-12-03T07:40:00-07:00","checks":16,"failed":0}` |
| 13 | `apps/mochadillo` | `node scripts/check-dataset.cjs data/default-seed.json` | 9 `PASS` lines (the 8 checks, then the summary), none `FAIL`; the summary ends `8/8 checks; mixed fields cited store_weekly 10 of 10, price_list_sources 8 of 8, ingredients 46 of 101, calendar 22 of 36` |
| 14 | `apps/mochadillo` | `npm run coverage` | `PASS Default seed: 2218 records, 2276 dated entries, 426 distinct dates (2025-01-01..2026-12-31), months without activity 0, history checks 8/8`, the three slice lines (681, 1398, 2117 records) and `PASS coverage report written ...`; `evidence/coverage-report.json` and `.md` byte-identical |
| 15 | `apps/mochadillo` | `npm run dataset:json` | `valid dataset.json: 25119 bytes, 9 sources, 27 transformations, expected_counts {"records":79,"assets":0}` and `wrote contribution/dataset.json`; the file byte-identical |
| 16 | `apps/mochadillo` | `npm run sample` | `wrote evidence/representative-content.md (30972 bytes, 30 orders, 13 saved orders)`; byte-identical |
| 17 | `apps/mochadillo` | `npm run connected` | last line `PASS: 49 Mochadillo -> Messaging -> Mail / Calendar real MCP checks.`; rewrites `evidence/connected-trace.json` (it records its own run time and run ID) |
| 18 | `apps/mochadillo` | `npm run default-seed` (about a minute on a compute node) | last line `PASS: default seed 1749865 B, 2218 records; load_seed line ... B ...; 16/16 events committed; slices 2025-06-30 620577 B ready, 2026-01-15 1132415 B ready, 2026-07-01 1660020 B ready; 11/11 checks`; rewrites `evidence/default-seed-run.json` (timings differ) |
| 19 | `apps/mochadillo` | `npm run permissions` | last line `PASSED: 10/10 permission checks`; rewrites `evidence/permissions.json` (it records the Node version) |
| 20 | repository root | `npm run app:verify -- --app apps/mochadillo --output .artifacts/mochadillo.json` | exit 0; the report has `"passed": true` and 65 checks, all `passed` |
| 21 | repository root | `npm run app:verify -- --app apps/mochadillo --with examples/apps/mail --output .artifacts/mochadillo-mail.json` | exit 0; the same 65 checks, all `passed` |
| 22 | repository root | `CAPTURE_OUT=.artifacts/capture node apps/mochadillo/evidence/capture.cjs` | last line `PASS: 81 screenshots, 247 checks, 0 failed, 0 page errors -> .artifacts/capture/screens` (writes outside the tree; without `CAPTURE_OUT` it replaces `evidence/screens`) |
| 23 | repository root | `npm run test:web`, then `npm run test:web:browser` | `tests 5`, `pass 5`, `fail 0`; then seven lines from `mail: 17 GUI checks passed` to `contacts: 13 GUI checks passed` (the shared Web Host suites; Mochadillo's pages are covered by row 22) |
| 24 | repository root | `npm test` | exit 0, last line `22/22 stages passed. Report: .artifacts/summary.json` |
| 25 | `apps/mochadillo` | `node scripts/draw-pictures.cjs --check` | `draw-pictures --check: OK, 145 pictures and manifest.json (items 65, categories 12, card designs 6, rewards 5, sizes 4, offer kinds 30, icons 22, map 1); largest 8628 bytes, total 526692 bytes; ...`; `gui/public/media/` byte-identical |

The same checklist as one command, from `apps/mochadillo` in a fresh clone: `npm run reproduce` (`node scripts/reproduce.cjs`) runs rows 2 to 25 and prints a PASS/FAIL table with the expected and observed result of each row, then compares SHA-256 snapshots of `apps/mochadillo` before and after to check that only `evidence/connected-trace.json`, `evidence/default-seed-run.json` and `evidence/permissions.json` differ. A row that must leave files unchanged (rows 7, 10, 14, 15, 16 and 25) fails when they differ. `--skip-install` leaves out row 3, `--skip-browser` leaves out the commands that need Chromium (the browser install in row 3, row 22 and the browser suite of row 23), and `--from N` starts at row N (2 to 25). It exits 1 when any row fails. Never run it in a working tree you still need: it rewrites the three evidence files and its `.artifacts` output. The result of an automated run in a fresh clone is in section 9a; it was made by the authors' tooling and does not replace the reproduction by a contributor who did not build the flows.

### 9a. Automated run in a fresh clone

`node scripts/reproduce.cjs --skip-install` ran on Node 22.23.5 on a compute node, in a fresh `git clone` of the branch at the merge commit `4186798` (the App package merged with upstream main), with nothing copied over, on 2026-12-03 from 17:36:41 to 17:39:56 UTC. The root `node_modules` was linked from a working tree that has the repository's devDependencies installed, so row 3 (the install and the browser download) was not run.

**Result: 24 rows passed, 0 failed, 1 skipped (row 3).** The SHA-256 snapshot found no difference outside `evidence/connected-trace.json`, `evidence/default-seed-run.json` and `evidence/permissions.json`. Row 22 (the capture) took 105 s, row 24 (the repository's `npm test`) 37 s and row 23 (the shared Web Host suites) 25 s; every other row took 10 s or less. This record is the only change of the commit that follows that merge.

Row by row:

| Row | Observed |
| --- | --- |
| 2 | `359d506558028f64f93cf2f4905ceed3538ce8a4` (the proposal unchanged) |
| 4 | `tests 36, pass 36, fail 0` |
| 5 | contracts match |
| 6 | `pending_before 0`, `eg-0003` pending, `sequence_eg 3` |
| 7 | `PASS minimal fixture: 87044 bytes, 79 records`, files unchanged |
| 8 | source facts 8, 81, 9, 23, 1 |
| 9 | 315 entries, 11,999 words, no failed text |
| 10 | the seed rebuilt byte-identical (1,749,864 bytes as the generator prints it, 2,218 records, pinned 16 checks, 0 failed) |
| 11 | the four SHA-256 values |
| 12 | 16 `PASS` and 16 checks, 0 failed |
| 13 | 9 `PASS` (8 checks and the summary), 0 `FAIL` |
| 14 | the coverage lines present, the report unchanged |
| 15 | `dataset.json` 25,119 bytes, unchanged |
| 16 | 30,972 bytes, 30 orders, 13 saved orders, unchanged |
| 17 | `PASS: 49 ...` |
| 18 | `PASS: default seed ... 11/11 checks` |
| 19 | `PASSED: 10/10 permission checks` |
| 20 and 21 | exit 0, 65 checks, 0 not passed |
| 22 | `PASS: 81 screenshots, 247 checks, 0 failed, 0 page errors -> .artifacts/capture/screens` |
| 23 | `tests 5, pass 5, fail 0` and seven GUI lines |
| 24 | `22/22 stages passed` |
| 25 | `draw-pictures --check: OK, 145 pictures and manifest.json (items 65, categories 12, card designs 6, rewards 5, sizes 4, offer kinds 30, icons 22, map 1)` |
