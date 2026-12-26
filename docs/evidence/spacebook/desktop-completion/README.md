# SpaceBook desktop completion

Implementation source `6581fbbc650544818c2c388f663643b8b59681ba`. This completes the desktop work left below threshold in [the previous iteration](../gui-refinement/README.md). Approved proposal `958b33ff436cc52f148ff0a0ad1522113dbcd988` remains unchanged.

## Outcome

Desktop **0.8399, pass**, with **every one of the four stages above 0.5**. Mobile **0.7251, pass** across four stages (unchanged; mobile search remains 0.4700). Default pass mark 0.5, ceiling 0.97 and facts v9 are unchanged. This establishes the automated structural result, not maintainer GUI acceptance.

[Desktop HTML](../../../../apps/spacebook/evidence/layout/desktop-completion/desktop/report/index.html) · [Mobile HTML](../../../../apps/spacebook/evidence/layout/desktop-completion/mobile/report/index.html) · [Coverage](../../../../apps/spacebook/evidence/layout/desktop-completion/coverage.json). Open HTML locally; GitHub displays source.

## Actual changes

Desktop navigation is horizontal, with full-width search and independent record details linked by Back to list. Create/edit have broad forms, page-header actions, compact room/time/equipment summaries and horizontal equipment choices. Reservation details group room, equipment and interval in a horizontal information area, so cancellation opens over a clear full-width detail view. Mobile retains its stacked layout. The scope still excludes recurrence and participants; holds, atomic replacement, disruption handling and retained cancellation history are unchanged.

The browser test now uses the visible Back to list control when opening another record. It also checks all four desktop stages for horizontal overflow and primary-action visibility without scrolling, and confirms Escape dismisses the editor without mutating the booking. [Browser trace](candidate/browser.json): 60 checks, 32 screenshots and independent MCP booking readbacks. Existing stale/retry, replacement, history, route restoration and mobile checks all pass.

## Controlled comparison and reference boundary

This run reuses the exact [successful live reference capture](../gui-refinement/reference/workflow.json) from 2026-12-04 (LibreBooking v8.0.0-3-g938ef28ed). Reference URLs, synthetic ordinary-user identity, capture timestamps and persisted create/update/delete verification are retained there. The same eight stage/viewport pairs and unmodified comparison scripts are used; no new reference collection or altered facts are involved. Desktop improved from 0.1979 to 0.8399 against that fixed reference.

Envoy employee pages remain inaccessible without an authorized organizational account. LibreBooking substitutes only for availability results, entering booking details, editing a confirmed booking and cancellation confirmation. Creation before submission is paired, but direct creation versus temporary hold is workflow-only. Editing before submission is paired, but atomic replacement/history is SpaceBook-only. Cancellation confirmation is paired, but deletion versus retained cancellation history is workflow-only. Holds, faults, linked history and notices remain unmatched. Alternative-reference acceptance remains with the reviewer.

| Stage / viewport | Reference screenshot | Candidate screenshot | Score |
| --- | --- | --- | --- |
| availability-results | [01-search](../gui-refinement/reference/01-search.png) | [01-search](candidate/01-search.png) | 0.7722 |
| create-parameters | [02-create](../gui-refinement/reference/02-create.png) | [03-hold-form](candidate/03-hold-form.png) | 0.9935 |
| edit-parameters | [05-edit](../gui-refinement/reference/05-edit.png) | [05-edit-form](candidate/05-edit-form.png) | 0.9935 |
| cancel-confirmation | [08-cancel-confirmation](../gui-refinement/reference/08-cancel-confirmation.png) | [09-cancel-confirmation](candidate/09-cancel-confirmation.png) | 0.6005 |
| mobile-availability-results | [01-search-mobile](../gui-refinement/reference/01-search-mobile.png) | [01-mobile-search](candidate/01-mobile-search.png) | 0.4700 |
| mobile-create-parameters | [02-create-mobile](../gui-refinement/reference/02-create-mobile.png) | [03-mobile-hold-form](candidate/03-mobile-hold-form.png) | 0.8747 |
| mobile-edit-parameters | [05-mobile-edit](../gui-refinement/reference/05-mobile-edit.png) | [05-mobile-edit-form](candidate/05-mobile-edit-form.png) | 0.9152 |
| mobile-cancel-confirmation | [08-cancel-confirmation-mobile](../gui-refinement/reference/08-cancel-confirmation-mobile.png) | [09-mobile-cancel-confirmation](candidate/09-mobile-cancel-confirmation.png) | 0.6406 |

Remaining intentional differences: search uses readable full-width resource rows instead of reference cards; row height is 63 versus 38 pixels, with exact 1302-pixel measured width. SpaceBook's top bar is detected at 211 pixels whereas the reference has no detected top-bar fact. Create/edit content starts at the same 28 pixels; measured text width is 1138 versus 1227 pixels. Cancellation keeps the explicit reservation summary and history explanation; measured content width is 917 versus 1227 pixels. All desktop pairs now exceed the default threshold without adding unrelated features.

Ordered replay: search → resource → enter details → hold → confirm → edit → stale/unavailable rejection → replacement → reload → cancel confirmation → retained cancelled detail. The trace includes state versions and independent reads. The older live reference replay verifies create/list/read/update/reload/delete. Layout evidence is separate from business/MCP verification and dataset/model evidence, whose original revisions are preserved.

## Reproduction and environment

Public Host 1.6.0 / Core API 1.2.0; Node 22.16.0; Playwright 1.56.1; Chromium 141.0.7390.37. Desktop 1360×900; mobile 390×844. Candidate uses an isolated seeded synthetic SpaceBook employee and the report's virtual clock. Reference uses the official public demo user; no employee/customer data or session material is included. Private reference MHTML remains outside the repository at `/tmp/spacebook-refinement/mhtml-final`.

```sh
# Export FACTS from skills/env/skills/gui-layout-compare/scripts/layout_facts.py unchanged.
SPACEBOOK_LAYOUT_FACTS=/tmp/spacebook-facts-v9.js SPACEBOOK_REPORT_DIR=/tmp/spacebook-desktop-candidate node apps/spacebook/tests/browser.cjs
python3 docs/evidence/spacebook/desktop-completion/build-layout.py
node --test apps/spacebook/tests/business.test.cjs apps/spacebook/tests/history.test.cjs
node apps/spacebook/tests/integration.cjs
node runtime/cli.cjs verify --app apps/spacebook --output /tmp/spacebook-common.json
node --test tests/lifepack/*.test.cjs
```

The builder reproduces reports from the committed candidate and fixed reference captures; live replay outputs go to a separate directory. Facts-tool hashes are in coverage. Earlier failing iterations and capture failures are preserved, not overwritten.

## Final package verification

Package revision `74250f08727d570ba60ea54fe10a2b3984c848a6`; SHA-256 `f64321669a6c2050fcb78c58e41be0cf4810e8c1f571ef2fda882f9083eb134f`. [Final browser replay](final-candidate/browser.json): 60 checks passed; [public verifier](common.json): 40 checks passed; [business/history](business.log): 18 tests passed; [MCP](integration.json): 35 checks passed; [LifePack](lifepack.log): 39 tests passed with refreshed source lock. [HTML report check](html-check.json): all 16 paired images load. Captured layout screenshots pin the source package; final replay verifies the packaged distribution.
