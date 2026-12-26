# SpaceBook four-stage GUI refinement

Responds to [reviewer feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-7384408017). Approved proposal `958b33ff436cc52f148ff0a0ad1522113dbcd988` is unchanged. Source implementation: `f3644b1`. Policy: `docs/submission-evidence.md` and `docs/review/app-implementation-checklist.md` at parent `998d740`.

## Reference scope

Envoy employee views require an authorized organizational account unavailable to this project. No matching Envoy employee page was captured. Public documentation remains workflow background only. LibreBooking is proposed as a substitute for exactly four ordinary-user screens, on desktop 1360×900 and mobile 390×844: availability results, entering booking details, editing one's confirmed reservation, and confirming cancellation. This mapping is a review proposal, not an assertion of accepted Envoy visual parity.

Creation is paired before submission: LibreBooking creates directly, whereas SpaceBook creates a temporary hold requiring separate confirmation. Editing is paired before submission: SpaceBook saves an atomic replacement and links history. Cancellation is paired at confirmation: LibreBooking removes the record, whereas SpaceBook retains cancellation history. These outcomes are workflow-only comparisons, not equivalent state pairs. Holds, expiry, outages, stale writes, replacement chains and notices have no established matching reference and remain unmatched behavior evidence. No recurrence or participants were added.

## Changes and behavior

Create/edit use full-page forms instead of a modal over the split browser. A room/time/timezone/equipment summary updates with selections. Details and equipment are grouped with visible legends; controls distinguish cancelling changes, keeping a booking, saving a replacement and cancelling a reservation. Cancellation identifies the reservation and explains retained history. The room search keeps SpaceBook's sidebar and split detail navigation; differences are explicit rather than copying unrelated reference controls.

[Candidate browser trace](candidate/browser.json) records 51 checks, 32 screenshots and independent MCP booking readbacks. Additional checks cover summary selection updates and keeping a booking without any state mutation. Existing checks cover stale failures, atomic replacement, lost-response retry, reload, direct routes, mobile flow and retained history. Public runtime 1.6.0 / Core API 1.2.0, Node 22.16.0, Playwright 1.56.1, Chromium 141.0.7390.37; disposable seeded SpaceBook user/run. The report records actual package hash and timestamps.

Reference captures use the officially published [LibreBooking demo](https://librebooking.readthedocs.io/en/latest/demo.html), ordinary `user` role and synthetic reservations only. The reference report records source URLs, version, capture times and actual DOM facts. Demo identity `User User / user@example.com` is the public synthetic account. Reference screenshots retain upstream rights. MHTML is private under `/tmp/spacebook-refinement/mhtml-*`, outside the repository; no sessions or credentials are packaged.

## Reproduction

From repository root with Node 22 and pinned Playwright installed:

```sh
# Export FACTS from skills/env/skills/gui-layout-compare/scripts/layout_facts.py to /tmp/spacebook-facts-v9.js.
SPACEBOOK_LAYOUT_FACTS=/tmp/spacebook-facts-v9.js SPACEBOOK_REPORT_DIR=/tmp/spacebook-candidate node apps/spacebook/tests/browser.cjs
node docs/evidence/spacebook/librebooking/capture-reference.cjs /tmp/spacebook-reference /tmp/spacebook-facts-v9.js /tmp/spacebook-mhtml
node --test apps/spacebook/tests/business.test.cjs apps/spacebook/tests/history.test.cjs
node apps/spacebook/tests/integration.cjs
node runtime/cli.cjs verify --app apps/spacebook --output /tmp/spacebook-common.json
python3 docs/evidence/spacebook/gui-refinement/build-layout.py
```

The layout builder uses the committed captures, unmodified facts v9 and default thresholds (pass 0.5, ceiling 0.97). Capture failures are retained separately; replacement captures must complete the actual workflow. Open generated HTML from a checkout, as GitHub shows source. Earlier reference iterations and scores remain historical, not comparable controlled before/after measurements because the public demo changed versions.

## Four-stage results and delivery index

Desktop **0.1979 — fail**, all 4 pairs scored. Mobile **0.7251 — pass**, all 4 pairs scored. This is structural measurement only; alternative reference approval and GUI acceptance remain pending. The metric's “more alike another page” flags were checked against the actual screenshots and URLs: pairings follow the requested semantic stages, not whichever page scores best.

[Desktop HTML](../../../../apps/spacebook/evidence/layout/librebooking-refinement/desktop/report/index.html) · [Mobile HTML](../../../../apps/spacebook/evidence/layout/librebooking-refinement/mobile/report/index.html) · [All unmatched states](../../../../apps/spacebook/evidence/layout/librebooking-refinement/coverage.json).

| Stage / viewport | Reference | Implementation | Layout | Difference / observed behavior |
| --- | --- | --- | --- | --- |
| availability-results | [01-search](reference/01-search.png) | [01-search](candidate/01-search.png) | 0.1799 | Sidebar/split navigation and card results differ from reference full-width results. |
| create-parameters | [02-create](reference/02-create.png) | [03-hold-form](candidate/03-hold-form.png) | 0.2085 | Full-page form; narrower centered content and equipment rows differ from broad reference form. No participants or recurrence. |
| edit-parameters | [05-edit](reference/05-edit.png) | [05-edit-form](candidate/05-edit-form.png) | 0.2085 | Full-page form; narrower centered content and equipment rows differ from broad reference form. No participants or recurrence. |
| cancel-confirmation | [08-cancel-confirmation](reference/08-cancel-confirmation.png) | [09-cancel-confirmation](candidate/09-cancel-confirmation.png) | 0.1948 | Confirmation retains room/time/equipment summary; SpaceBook retains cancelled history, reference deletes. |
| mobile-availability-results | [01-search-mobile](reference/01-search-mobile.png) | [01-mobile-search](candidate/01-mobile-search.png) | 0.4700 | Sidebar/split navigation and card results differ from reference full-width results. |
| mobile-create-parameters | [02-create-mobile](reference/02-create-mobile.png) | [03-mobile-hold-form](candidate/03-mobile-hold-form.png) | 0.8747 | Full-page form; narrower centered content and equipment rows differ from broad reference form. No participants or recurrence. |
| mobile-edit-parameters | [05-mobile-edit](reference/05-mobile-edit.png) | [05-mobile-edit-form](candidate/05-mobile-edit-form.png) | 0.9152 | Full-page form; narrower centered content and equipment rows differ from broad reference form. No participants or recurrence. |
| mobile-cancel-confirmation | [08-cancel-confirmation-mobile](reference/08-cancel-confirmation-mobile.png) | [09-mobile-cancel-confirmation](candidate/09-mobile-cancel-confirmation.png) | 0.6406 | Confirmation retains room/time/equipment summary; SpaceBook retains cancelled history, reference deletes. |

Desktop weakest structures: search sidebar/columns/cards versus full-width reference rows; cancellation sidebar/columns behind the dialog; create/edit equipment rows (1078 px) versus no detected reference rows, and content start 120 px versus 28 px. These explain the remaining low score; no threshold or facts adjustment was made.

Ordered candidate sequence and saved-state evidence: search → room detail → booking details → temporary hold → confirm → edit → stale/unavailable rejection → atomic replacement → reload → cancellation confirmation → retained cancelled detail. [Full trace](candidate/browser.json) includes independent MCP reads per screenshot. Reference sequence is [recorded here](reference/workflow.json), including update/reload and deletion/fresh-list checks. Inter-App integration is outside approved scope; dataset and model evidence remain at their original revisions.

Reference replay initially failed on network-idle waiting, then on submitting before asynchronous initialization. [Network wait](failed-captures/network-wait/workflow.json), [early submission](failed-captures/early-submit/workflow.json), and [diagnostic capture](failed-captures/diagnostic/workflow.json) are retained, not relabeled successful. The final replay waits for the calculated duration before interacting.

Successful reference captured 2026-12-04T06:35:59.543Z; reported version `LibreBooking - GPLv3 - v8.0.0-3-g938ef28ed (custom)`. Five persisted workflow assertions passed.

## Final package verification

Package revision `74d06116e51ee840b715668da422768f9522ec96`; SHA-256 `555590c86b379ed2541f2c71ae31cff17a9fc8e83258ffc3a6ee0bcb1323e8cd`. [Final browser replay](final-candidate/browser.json): 51 checks passed; [public verifier](final-common.json): 40 checks passed; [LifePack regression](lifepack-tests.log): 39 tests passed after refreshing the source lock; [HTML image check](html-check.json): both reports and all 16 images passed. [Business/history](business-tests.log): 18 tests passed; [MCP integration](integration.json): 35 checks passed (source package before documentation packaging, hash recorded in report). Layout screenshots remain pinned to the source capture; the final replay verifies the packaged distribution.
