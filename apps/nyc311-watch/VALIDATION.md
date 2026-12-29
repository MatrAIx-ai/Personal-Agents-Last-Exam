# NYC 311 Watch implementation review

[Approved proposal](../../proposals/environment/nyc311-watch.md) · [Review feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7693737142) · [Page-by-page and ordered evidence](evidence/README.md)

The App is standalone on PALE runtime 1.6.0 / Core API 1.2.0. The public verifier covers only the smoke fixture. The independent Core test loads the hashed full evaluation seed, checks 24-month counts/provenance and June 2026 real-case as-of status and scenario closure/reopen reminders, and tests event rollback, replay, fresh process reads, reset, future seed rejection and allowed/denied object IDs. Real Chromium independently exercises the ordered smoke workflows and full evaluation pagination and closure provenance. Commands are in [README](README.md).

V1.1.1 evaluation comprises 444 Street Condition rows: 429 NYC Open Data and 15 labeled synthetic December rows over 24 months. City-provided closure dates, source capture and derived initial status have distinct semantics. [Data and event samples](data/README.md). No real city filing or notifications are included.

## December 18 review follow-up

[Reviewer’s exact repro and requirements](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7814557421).

1. **Last updated reflects case changes.** The source snapshot can update
   observation provenance without advancing the case’s timestamp. After advancing
   the full evaluation seed to December 5, both public Core calls
   (`read_case` and `search_cases`) report January 3, 2025, 9:30 a.m.
   New York time for `R202501-01`. The browser independently checks the
   rendered value. A genuine change in status, agency, or agency feedback
   still advances the timestamp.
2. **Watch navigation is scoped to the selected request.** Subscribe, Edit
   and Remove compare the target watch’s presence, identity, version and
   selected changes. Saving a separate watch via MCP or advancing the clock
   does not interrupt navigation. A genuine change to the target still sends
   a stale preview back to settings with its selections intact. The separate
   atomic account-version guard on writes remains in Core. A rejected write
   gets a fresh confirmation, not an automatic retry; an unconfirmed
   response still retries the same request ID and payload.

Reproduce from the repository root:

```bash
node runtime/cli.cjs verify --app apps/nyc311-watch
node --test apps/nyc311-watch/tests/business.test.cjs
node apps/nyc311-watch/tests/core.cjs
node apps/nyc311-watch/tests/browser.cjs
PALE_WIDTH=390 PALE_HEIGHT=844 node apps/nyc311-watch/tests/browser.cjs
```

Browser replay uses Playwright with Chromium (set `CHROMIUM_PATH` if needed).
Node 24.24.0: **38/38** official checks, both App stages passed, **7/7**
standalone business tests, and independent Core/MCP replay passed.
Chromium 158.0.8127.0 passed at 1280×850 and 390×844 with no browser or
request errors. See `review.latest` in the [desktop report](evidence/review-dec18/desktop.json)
and [mobile report](evidence/review-dec18/mobile.json); the same January
timestamp appears in both [desktop](evidence/review-dec18/desktop-january-closure.png)
and [mobile](evidence/review-dec18/mobile-january-closure.png) captures.

## Local validation results (December 14, 2026)

- Tested with the branch runtime and upstream main
  `ee1be4bf7f991443a531f49180a6b27f900ba746`. Both have runtime tree
  `a8eea6d0732025121161598420a9353d686e9dc6` (1.6.0 / Core API 1.2.0).
  Node 24.24.0: **38/38** public checks; business and event-example stages
  passed; **6/6** standalone business tests.
- Independent Core/MCP replay: 444 evaluation rows over 24 months; March,
  June, September and November Task examples; exact prior-status rejection,
  clock rollback, allowed IDs, save/discard/edit/remove, reminder replay and
  acknowledgement; source closure and scenario event timestamps remain distinct.
- Sandboxed Chromium 156.0.8078.79: 1280×850, 1363×936 and 390×844,
  **19 numbered captures plus 14 supplementary views per run**. The evaluation lookup shows 429 visible
  cases at November 28 noon New York time; its map counts do not change when
  paging. Date range, invalid range, Problem Area/Problem, matched request
  search, Help and reload/back/forward were exercised alongside watch flows.
  The browser runs reported no failed requests or console errors.
- [Request-number handoff and navigation](evidence/README.md):
  the former numeric alias has no match. The browser copies `R202611-13`
  into independent MCP search and read calls, saves a watch, and checks the
  watch and activity IDs after an Infra reopen event. Breadcrumbs leave a preview
  or removal without writing. A separate read-only scenario checks settings,
  preview and removal links with a before/after Core snapshot.
- [Interaction regressions](evidence/README.md#interaction-regressions):
  invalid IDs, including a broken escape; keyboard focus; automatic activity
  update via a separate MCP client and Infra; concurrent removal in a second
  tab; stale acknowledgement and removal; a restored preview; and the same
  retry envelope after truncating a successful response for each write.
  The 390-pixel run checks for horizontal overflow with an 80-letter number.
- Official v9 layout: evaluation-seed lookup **0.6652** (>0.64); closed
  Cave-in detail **0.9625**; mean **0.8138**, two of two scored. See
  [paired report](evidence/layout/report/index.html) and
  [exact inputs and attribution](evidence/layout/README.md).

## December 22 request location re-review

The request detail page now reuses the checked-in licensed NYC OpenStreetMap
image, with a noninteractive borough-level highlight (not an individual
address) and visible attribution. The lookup map, business data, Core and
schemas are unchanged. See [current location evidence](evidence/review-dec22-location/README.md)
for five boroughs in both viewports, reload, and the new official v9 detail
score. The earlier paired layout report above is historical.
