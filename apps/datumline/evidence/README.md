# Datumline delivery evidence

[Approved proposal](../../../proposals/environment/datumline.md) · [App instructions](../README.md) · [NOAA comparison](layout/README.md) · [38 ordered browser captures](workflow/README.md) · [Data audit](data/README.md)

Implementation **f7be3a4d008fc21b0704b86aa7eea3f7751e074c**, version 1.0.0. The verification reports below measure that revision before this index and the reports themselves were added. The verified package SHA-256 is `e5f8de62f270d9843f40515ea1a00749556bc099cd0fa4a7e912106a1cb45399`. PALE 1.6.0, Core API 1.2.0 and the validator are unchanged from base `ee1be4bf7f991443a531f49180a6b27f900ba746`. Runtime SHA-256 by runtime/verify.cjs digestTree is `0236311b4a674095917b518bc0514e25369efcb0741a87d02a8ed071169550ef`. The proposal blob remains `fa6a3fbc4cb44516e3d0af3db42cf66ce259bea1`.

## Acceptance matrix

Every operation is available without an external App. Optional integrations are demonstrated separately with real dependencies. Planner reference is N/A because the public product has no personal equivalent. The [desktop comparison](layout/report/index.html) and [mobile comparison](layout/mobile/report/index.html) include the five public pairs, visual differences and all structural rows. Open HTML from a checkout. The [ordered sequence](workflow/README.md) includes every intermediate image. The table links key frames.

|Workflow|Reference|Ordered browser evidence|State and dependency evidence|Result|
|---|---|---|---|---|
|W1 Station and datum inspection|[Layout 0.83 / 0.54](layout/README.md)|[Directory](workflow/W1-01-directory.jpg) → [MHHW residual](workflow/W1-04-residual.jpg) → [reload](workflow/W1-05-reload.jpg) → [datum rejection](workflow/W1-06-unsupported.jpg) → [turns](workflow/W1-08-turns.jpg)|[Gauge and clock replay](history.json), no dependency|Pass|
|W2 Clearance profiles|N/A|[Start](workflow/W2-01-profiles.jpg) → [bounds error](workflow/W2-02-invalid.jpg) → [reload](workflow/W2-04-persisted.jpg)|[Optional Notes read and profile](dependencies.json)|Pass|
|W3 Windows and calendar|N/A|[Search](workflow/W3-01-search.jpg) → [windows](workflow/W3-02-windows.jpg) → [preview](workflow/W3-03-preview.jpg) → [export](workflow/W3-05-export.jpg)|[Optional Calendar import and readback](dependencies.json), browser download equals MCP text|Pass|
|W4 Surge, watch and bulletin|[Layout 0.83 / 0.54](layout/README.md), planner N/A|[Watch](workflow/W4-01-watch.jpg) → [unsafe](workflow/W4-03-unsafe.jpg) → [acknowledged](workflow/W4-05-acknowledged.jpg) → [blocked](workflow/W4-06-blocked.jpg) → [archived batch](workflow/W4-09-batch.jpg) → [bulletin](workflow/W4-10-advisory.jpg)|[Optional Mail receipt and actual inbox](dependencies.json), [event trace](browser.json)|Pass|
|W5 Sensor loss and recovery|N/A for personal trip|[Open edit](workflow/W5-01-start.jpg) → [stale conflict](workflow/W5-02-stale.jpg) → [live denial](workflow/W5-04-blocked.jpg) → [restored](workflow/W5-05-restored.jpg)|[Independent outage and restoration](browser.json), explicit fallback in [unit tests](../tests/business.test.cjs)|Pass|
|W6 Reschedule, archive and termination|N/A|[Reschedule](workflow/W6-01-reschedule.jpg) → [moved](workflow/W6-02-moved.jpg) → [archive](workflow/W6-03-archived.jpg) → [cancel](workflow/W6-04-cancelled.jpg) → [cancelled denial](workflow/W6-05-terminal.jpg) → [completed denial](workflow/W6-06-completed.jpg)|[Calendar sequence and Notes checklist](dependencies.json), [Core versions](browser.json)|Pass|

## Reproduction and review

Run from the repository root. Node 18.20.8 and 22.24.0 both passed the standalone suite, event example and all 45 verifier checks. [Node 18](node18.json) · [Node 22](node22.json) · [selected package](selection.json). The selector compares committed trees and rejects a literal branch name with “CI base must be a commit SHA”. Resolve origin/main to the pinned SHA above. An unchanged base runtime also serves as the independent validator.

```sh
node --test apps/datumline/tests/business.test.cjs
node apps/datumline/examples/run.cjs
npm run contracts:check
npm run app:verify -- --app apps/datumline
node runtime/ci/verify-submissions.cjs . .artifacts/submissions "$(git rev-parse origin/main)"
node apps/datumline/tests/history.cjs
node apps/datumline/tests/dependencies.cjs
node apps/datumline/tests/browser.cjs
node apps/datumline/scripts/check_coverage.cjs
python3 -B skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/datumline
```

The browser test uses Node 22, Playwright 1.66.0 and installed Chrome 159.0.8154.59. Supply playwright via NODE_PATH or a local test installation. These are evidence dependencies only. The tests write fresh traces and disposable state. [Layout reproduction](layout/README.md) gives both capture and score-only commands.

- **Business and MCP passed.** Fourteen standalone tests exercise all 18 tools and all four events. [History](history.json) verifies role discovery, sandbox writes, duplicate requests, conflicting IDs, stale writes, a 118,664-byte seed call, three clocks and resets through epoch 5. Replaying 325 events committed 8,641 readings, eight episodes and eight notices. The loaded clock and account are restored on reset.
- **GUI passed.** [Browser test](../tests/browser.cjs) drives only visible forms for user actions. [Receipt log](browser.json) correlates the page hash and visible epoch.revision to the most recent changed or denied Core audit row. Match writes using request_id, events using event_id, and compare before/after versions. A reload adds read rows. Denials leave the version unchanged. The stale frame intentionally has an older form version. The browser recorded no console or page errors and received HTTP 403 for a management call. These are automated browser checks, with no model-driven user simulation.
- **Real dependencies passed.** [Integration driver](../tests/dependencies.cjs) initializes separate synthetic accounts for person-marcus. [Notes 1.0.0](../../notes/tools.json) supplied draft and mast dimensions, then received the checked time. [Calendar 1.3.0](../../../examples/apps/calendar/tools.json) read back the same event ID and UID, UTC interval, margins and slack times before and after a surge-driven move from sequence 0 to 1. [Mail 1.3.0](../../../examples/apps/mail/contribution/contribution.json) received channel.email, urn:pale:email-message:2. The Mail ID matches the router event ID, the thread matches the CloudEvent ID, and the subject equals data.content.title. Missing recipients and denied grants left Mail unchanged. Duplicate publication had one inbox effect. A disposable receipt-path I/O failure after receiver commit returned unknown with stop_run. The driver reconciled env.event_status with mail.get. No external message was sent and human receipt is untested.
- **Data passed.** [Checker](data/real-data-report.html) reports zero errors. [Coverage](data/coverage.json) counts 276,923 in-range dated occurrences across 730 dates, including future predictions and replay. Counts, exclusions, sampling and the per-kind synthetic split are in the [data audit](data/README.md). No separate Task history is claimed.

Manual review remains for visual similarity, the redirected currents workflow, the scoped NWS sample, and realism of the coastal approximation. Production authentication, remote deployment and real-world trip safety are outside this evaluation.
