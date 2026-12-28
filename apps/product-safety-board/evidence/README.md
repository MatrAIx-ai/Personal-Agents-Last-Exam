# Evidence index

Verified on 2026-12-28 in the PR checkout (base 5ac1c94 plus the Stage C and D review fixes in the working tree), Node v22,
commands from the repository root:

| Command | Result |
| --- | --- |
| `node --test apps/product-safety-board/tests/*.test.cjs` | 71 tests, 71 pass, 0 fail (60 business incl. 12 matching, 6 notification, 4 event, 13 review, 4 report and news, 7 household, 3 evidence cases; 10 oracle; the browser test file counts as 1) |
| `npm run app:verify -- --app apps/product-safety-board --with examples/apps/mail` | `passed: true`, 73 checks passed |
| `npm run app:verify -- --app apps/product-safety-board` | `passed: true`, 73 checks passed |
| `node apps/product-safety-board/examples/mail-integration/run.cjs` | `PASS: Product Safety Board -> Messaging -> Mail, 8 cases.` Full output: `mail-integration.txt` |
| `node apps/product-safety-board/tests/browser.test.cjs` | `PASS 93 browser checks` (Playwright 1.56.1 with the local Chrome when its Chromium is missing, headless, 1440 x 900 and 390 x 844). `report.json`: `browser/` |
| `node apps/product-safety-board/scripts/build-contracts.cjs --check` | Contracts are up to date. |
| `node apps/product-safety-board/scripts/build-models.cjs --check` | dataset/recall-models.json is up to date. |
| `node apps/product-safety-board/scripts/build-households.cjs --check` | build-households: up to date |
| `node apps/product-safety-board/scripts/coverage.cjs` | 996 records; OK: coverage.json matches records |
| `node apps/product-safety-board/scripts/real-data.cjs --check` | real-data: labels up to date (1392 labels) |
| env-real-data check, recalls (`data/real-data.json`) | exit 1, FAIL from the built-in leak scan only: public photo URLs, joint-recall links and caption digits inside arrays, which a manifest cannot exempt. 996 of 996 real. See `data/record-kinds.md` |
| env-real-data check, account kinds (`data/real-data-households.json`) | exit 0, PASS; 475 records, all synthetic with a reason |
| Layout comparison (`layout/`) | Incomplete: App pages measured, reference pages not captured (cpsc.gov not reachable from this environment). See `layout/README.md` |

## Data and coverage

996 real recall records (RecallDate 2025-01-02 to 2026-12-17, queried through 2026-12-27, December 2026 in two
pulls); gap 2026-12-28 to 2026-12-31. Details: `../dataset/README.md` and `../dataset/coverage.json`. The GUI and
the tools read the same file, `../dataset/recalls.json`; `gui/index.html` no longer embeds a copy.

## Real data by record kind (env-real-data)

`data/record-kinds.md` is the table by record kind, with the commands, the checker revision and what each result
means. Reports: `data/real-data-report.md` and `.html` (recalls), `data/real-data-households-report.md` and `.html`
(account kinds). Labels: `data/labels.json`, written by `scripts/real-data.cjs`. Drawn examples, each the raw API
record beside the App's recall page: `data/examples/26-209.png`, `26-319.png`, `27-064.png`
(`scripts/real-data-examples.cjs`).

## Recall photographs (gap)

13 of the 3,369 photographs the records name are shipped. `data/missing-photos.json` lists the other 3,356 one by
one (recall, position, URL, caption, file name). `scripts/import-images.cjs --from <folder> --downloaded <date>
--terms <status>` imports files the owner downloads by hand: it checks each is a picture, copies it to
`dataset/images/` and records its source, SHA-256, download date and reuse status in `dataset/image-pool.json`.
Pages show "Photo not included" for the rest. Reuse stays `review_required` until the maintainers agree it.

## Web Host pages and browser acceptance

`node runtime/web/server.cjs --app product-safety-board --registry apps/product-safety-board/registry.json --run web-demo`
serves the pages; every value comes from an MCP read and every change is an MCP write (routes and pages in
`../gui/README.md`). `tests/browser.test.cjs` clicks real controls and checks each write in App state through a
separate Infra MCP connection. It also checks reload, back, phone width, no page errors, no request leaving the
local Host and that the page never loads the dataset file.

Ordered start / action / result sequences (from `browser/report.json`):

| # | Workflow | Start | Action | Result |
| --- | --- | --- | --- | --- |
| 1 | search by model | Recalls page | Model number BHC001, Apply filters | 2 recalls |
| 2 | search by UPC | Recalls page | UPC 698904871507 | 1 recall |
| 3 | search by UPC (error path) | Recalls page | UPC 12 | A UPC is the 6 to 20 digit number under the bar code. Check it and search again. |
| 4 | save a recall | Recall 27-112 | Save this recall | saved list holds psb-rcl-27112 |
| 5 | recall check | My Products | Open Harppa high chair | Exact match with recall 27-112 (brand, name, sold date) |
| 6 | register and stop use | Product page | Send registration card; Mark as stopped using | registration card and stop_use recorded |
| 7 | create and submit a claim | Exact match on product page | Request a remedy, Save claim, Submit claim | claim clm-0004 submitted; Mail copy queued |
| 8 | claim with a non-matching recall (error path) | Claim form for psb-rcl-26061 | Save claim | Only an exact match can be claimed. prd-hh-01-01 against psb-rcl-26061 is a confirmed mismatch (disagrees: sold_date). Nothing was changed. |
| 9 | add a product | Add a product form | Name, brand, UPC, date; Add product | product prd-0001 with recall check Possible match |
| 10 | stale form conflict | Product page loaded before another change | Mark as stopped using | This page changed since it was loaded. Refresh the page before trying again. |
| 11 | claim with a wrong model (error path) | Product DEWALT DW3106, claim form for 27-141 | Save claim | Only an exact match can be claimed. prd-0002 against psb-rcl-27141 is a confirmed mismatch (disagrees: model). Nothing was changed. |
| 12 | double press on Submit claim | Draft claim page | Submit claim pressed twice, 450 ms apart | claim submitted once; history draft, submitted |
| 13 | report an unsafe product | Report a product form | Product, date, text, person; Submit; Add information; review event; Withdraw | report rep-0002 withdrawn after review started |
| 14 | edit a product | Product page, Edit product details | Who uses it, order number; Save; then Gift for | used_by, order_ref, then gift_recipient written; recall check re-run |
| 15 | recall turns public as the clock moves | hh-01 loaded at Dec 2, alerts page | clock to Dec 5; Mark as read; delivery rejected | alert for 27-112 recorded once; email status queued, then could not be delivered |

Review points #15 to #24 are checked in the same run, one named check each: a new page opens at its top (from row
15 and from "Next"); "All recalls" keeps the search, sort and page; messages stay in view and are not replaced; a
refused Add product is explained beside the form; typed text survives "Mark as stopped using", a watchlist removal,
a link and Back, and a conflict and Refresh; UPC "12", a from-date after the to-date, a five-digit year, a
250-character brand and an offline press are explained in words beside the form, with the page and typed text kept;
"Needs information" offers no withdraw; no build note, product ID, field key or crawl note on pages, and recall
numbers read 27-112; no word splits in the match table at 390 px; 25-326 and 26-010 carry a neutral source note;
a claim on a removed product names it without a dead link.

Also checked in the same run: watch a firm from a recall page, a firm-side `needs_info` event shown on reload and
answered with `provide_info`, a held-back recall published by event creating a visible alert that is then
acknowledged, a keyword watchlist entry, email preferences, back navigation, the news and warning pages with the
empty-dataset note, the account's household people, an email alert sign-up and unsubscribe, a possible match's
"Add the missing details" link to a working edit form, and the full household list (hh-02, 30 products).

Screenshots (`browser/`): 01 home, 02 recalls filtered by model, 03 recall detail, 04 My Products, 05 product with
exact match evidence, 06 claim form, 07 claim submitted, 08 claim refused (confirmed mismatch), 09 stale conflict,
10 alerts, 11 double press on Mark as read, 12 news (empty dataset), 13 account with household people, 14 report
form, 15 report withdrawn, 16 email alert sign-ups, 17 edit product, 18 My Products for a full household, 19
match table at phone width (review #22), 20 due alert, 21 recall whose text is not yet in effect, 22 recall detail at phone width. My Products, product detail and remedy claims have no page on the real
site; they follow its layout and are N/A for reference pairs.

## Scenario events

`tests/events.cases.cjs` and Mail case 6: `psb.recall.update` takes its new data only from another crawled record
(a later expansion or reannouncement) that is itself public by the event time, and a run dated before the event
never sees it; `psb.recall.remedy_change` is labelled origin scenario; `psb.claim.status_change` follows the
allowed transitions only. `tests/reports-news.cases.cjs` and Mail case 7: `psb.report.status_change` follows the
review steps and never publishes without consent; `psb.news.publish` publishes only an item that is in
`dataset/news.json` (none yet, so every publish is refused and nothing is invented).

## Mail demonstrations (real Mail App 1.3.0, `examples/apps/mail`)

Each case reports the initiating action, the Messaging receipt, the outcome recorded in App state and the
record actually stored in Maya's Mail inbox (`mail.search`, `mail.get`):

0. **catch-up**: on seed hh-01 at the start time, `psb.alerts.evaluate` records the alerts that became due after the
   account set-up, among them the Harppa high chair recall 27-112 (public December 3): alert
   `al-prd-hh-01-01-27112-exact`, receipt `committed`, copy `delivered`. A second evaluate records nothing.
1. **recall_alert**: `psb.recall.publish psb-rcl-27116` on seed hh-01. The AnkerWork speaker becomes an exact
   match; alert `al-prd-hh-01-02-27116-exact` committed; receipt `committed`; copy recorded `delivered`; Mail subject "Recall alert:
   a product in My Products is recalled".
2. **remedy_claim**: the agent calls `claims.create` and `claims.submit` over Agent MCP. Receipt `committed`,
   copy `delivered`, Mail subject "Remedy claim clm-0004 is submitted" (hh-01 holds three claims from its history). A draft on another exact match sends
   nothing. A claim on a confirmed mismatch is refused with `match_not_exact`.
3. **duplicates**: the same publish event_id again is a Core duplicate (still 1 alert for the recall, no new copy), and
   republishing a delivered copy is a Messaging duplicate. The inbox is unchanged.
4. **missing recipient**: the consumer's person has no Mail account. The receipt is `rejected` with code
   `recipient_unavailable`. The alert and the published recall stay committed, the copy is recorded
   `delivery_failed` with the code, and the inbox is unchanged.
5. **not granted**: the receipt is `rejected` with code `recipient_not_authorized`; otherwise the same as case 4.
6. **remedy change and claim status**: `psb.recall.remedy_change psb-rcl-27116` (origin scenario) flags the open
   claim (`remedy_changed`, option still offered) and sends "Recall 27-116: the remedy changed"; then
   `psb.claim.status_change` to acknowledged sends "Remedy claim clm-0004 is acknowledged". Both receipts
   `committed`, both copies recorded `delivered`, 2 new inbox records. An illegal move (submitted to closed) is
   `invalid_event`.

7. **incident report**: the agent submits a report over Agent MCP (`reports.submit`), then `psb.report.status_change`
   moves it to under review. Both copies `committed` and recorded `delivered`; Mail subject "Incident report
   rep-0002: under review". With "report updates" off, the next move (sent to the manufacturer) records the alert
   and queues no copy.

Not demonstrated with Mail: news and warning alerts (no news or warning data in the package; the alert path is
covered in `tests/reports-news.cases.cjs` with an imported test file that is never shipped).
