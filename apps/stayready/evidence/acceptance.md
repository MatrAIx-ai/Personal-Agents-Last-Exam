# Implementation acceptance record

Chenngzz approved the complete StayReady proposal at `8186a72bd0a5d2f837476db163ab75e36ed61233`. The approved file remains unchanged. The implementation reuses the public plugin/Core/Web Host 1.6.0 at upstream `2fab224`. The [December 14 review response](revision-2026-12-14.md) covers navigation across the three approved services. The [December 15 follow-up](revision-2026-12-15.md) covers unavailable links and request types in Activity. The [December 16 check](README.md#tab-icon) covers the new-tab request. The [December 17 response](revision-2026-12-17.md) covers hotel-local deadlines, stale review links, activity and guest-facing labels. The [December 18 follow-up](revision-2026-12-18.md) checks that past bookings preserve the guest list and the original preferences on both interfaces. The [December 19 follow-up](revision-2026-12-19.md) checks removals, replies after check-out and the gap between a changed arrival and the saved time. The environment still resets and replays actions and events in order.

This is the author's reproducible implementation evidence, not an independent M4 sign-off. Exact verification-input and Host hashes, final commands and observed results are in the [retained evidence manifest](runs/manifest.json). Required CI and human decisions must be checked against the submitted PR head.

| Requirement / mode | Scope source | Evidence / verdict basis | Remaining reviewer work |
| --- | --- | --- | --- |
| Package and public contracts | D1, D6; Core API 1.2.0 / contribution 0.4.0 | Candidate Node 18/22 and independent upstream-base verifier reports; all App workflows, including GUI, run in an isolated package/runtime/dependency copy without a root registry or package.json; the public verifier separately copies App-only tests away from Core | Reproduce exact package; inspect declared tools, schemas, hooks and absence of runtime changes |
| Business workflows | D1, F1–F5 | App-only tests, six fixture reference/control executions, real MCP traces and browser sequences | Judge realism and whether explicit hotel terms resolve each need; do not equate a request with coverage |
| History/lifecycle/races | F4–F6 | Complete-history matching, unchanged static-event reset replay, epoch/receipt reset, separate runs, concurrent writes and reply/withdraw conflict, invalid-seed rollback | Reproduce order-dependent outcomes using the recorded versions and supplied virtual time |
| Optional Contacts/Notes | D4 | Actual version 1.0.0 public reads, source/account/version trace, explicit Infra grant, downstream request, unchanged source-state hashes; missing/denied/incompatible cases | Check that trusted source establishment is explicit; this is not live sync or implicit permission |
| GUI | D1, M4 | Real Chromium controls and ordered screenshots correlated with independent Agent/Infra state; direct URLs, reload, back/forward, refresh, failures, retry, management denial, mobile and text-content checks | Inspect the measured real-page pairs and N/A coverage in layout/; reproduce every visible control and navigation route |
| Dataset | D3 plus current submission-evidence policy | 96 scenarios / 24 months, all public-MCP load/query results; explicit source/month/date semantics and hashes; six smaller workflow fixtures kept separate | Judge scenario usefulness, synthetic variation, lead times, companion assignments and prior hotel exchanges |
| Human workflow/provenance | M4 | Explicit dates, facts, limitations, reference/implementation comparison and notices | Review the booking-specific workflow evidence, photo licenses, public November observations, mixed records and scenario realism |
| Messaging and attachments | Excluded / not claimed | **Not applicable**: empty messaging directions and no App attachment resources | None unless scope is separately expanded |
| Model-agent trials and production remote deployment | Explicitly outside v1 | **Not applicable**, not inferred from local tests or screenshots | Separate scope only |

## Added evidence work after approval

Upstream PR #260 introduced the current screenshot/dependency/history evidence policy after plan approval. The submitter explicitly requested incorporating the new upstream requirements. The delivered additions are official public-page captures with source/date/hash, actual dependency runs, ordered GUI sequences and a two-year monthly scenario library. The December 2 review explicitly requires applying the later GUI standard from PR #348 and the layout skill from PR #319, using Lyra #328 as the implementation benchmark. The submitter requested implementing that review. Its extra workflow routes, local pictures, layout measurements and navigation checks are recorded here against the unchanged approval baseline. These additions increase the data/evidence volume beyond the originally estimated minimal fixture package; they do not add hotel booking commerce or change the event/recovery contract. The first implementation submission was made on November 26. The current revision follows the December 5 review.

The [hotel data response](revision-2026-12-12.md) identifies 17 public observations, including the baseline listing, and gives the boundaries of the simulated operations. The 96 evaluation seeds contain 96 mixed properties and 1,888 synthetic records. No guest history was collected. The [layout comparison](layout/README.md) separates measured states from manual pairs and unavailable original states.

## M4 acceptance request

The independent reviewer should reproduce the linked commands against the final PR SHA, inspect the F1–F6 valid/control differences, examine original and implemented screenshots with actual controls, verify real dependency source use and all-month seed loading, and record passed/failed/not-run/not-applicable per the repository checklist. Any remaining failure belongs in the PR with its reproduction and owner. Plan approval, a lifecycle submission command and green local tests do not merge or accept this contribution. Final approval/acceptance and merge remain maintainer actions.

## Author verification by mode

The [command log](runs/commands.json) records the exact invocations. These verdicts cover the supplied tests. The independent reviewer records the M4 decision separately.

| Mode | Required scope | Author verdict | Reproduction | Observed artifact | Follow-up |
| --- | --- | --- | --- | --- | --- |
| Package and business | D1, D6 | Passed | Run the three public verifiers, business tests and example in the [isolated runner](README.md#reproduce-the-delivery) | [Verifier](runs/verify-node22.json), [F1–F6 controls](runs/fixture-controls.json) | Reviewer reproduces the submitted SHA |
| Real MCP and base regression | D1, D6 | Passed | Replay the fixed events after reset on both runtimes and inspect receipts | [Candidate](runs/mcp-flow.json), [base](runs/base/mcp-flow.json) | Reviewer checks the same histories and freshness boundaries |
| Contacts and Notes | D4, optional demonstration | Passed | Follow the source read, explicit grant and service request | [Dependencies](runs/dependencies.json) | No live synchronization claimed |
| Interactive GUI and isolation | D1, M4 | Passed | Navigate the booking, request, reply, change and withdrawal routes, reload and exercise fault recovery | [Browser](runs/browser/report.json), [all listings](runs/dataset-browser.json), [clock and review cases](runs/interactions/report.json) | Reviewer checks usability |
| GUI comparisons | Current GUI standard | 5 Premier Inn pairs passed as a set, mean 0.5327. Booking-specific screens N/A | Inspect each source and candidate at equal viewport | [Report](layout/README.md) | See [scoring scope](reference/alternative-request.md) |
| Historical loading | D3 | Passed | Rebuild, check coverage and load all 96 bindings through MCP | [All stay results](runs/dataset-mcp.json), [coverage](../datasets/coverage.json) | Reviewer samples the private notes, request terms and timings |
| Independent workflow and provenance acceptance | M4 | Not run by author | Review licenses, source snapshots and causal realism | [Notices](../NOTICES.md), [observations](../datasets/observations.json) | Reviewer decision pending |
| External hotel messaging and deployment | Outside v1 | Not applicable | No external delivery | [App scope](../README.md) | None |
