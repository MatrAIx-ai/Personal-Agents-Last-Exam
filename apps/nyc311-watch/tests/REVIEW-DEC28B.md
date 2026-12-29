# NYC 311 Watch — second December 28 review regression

Reviewed parent: `ca2b99721578f4b3ba2e8252d46521276e8fe043`. This revision is limited to GUI interactions, reproducible browser regressions, and this validation note. No business logic, historical data, task contracts, or scoring changed.

## Changes

1. A refused acknowledgement now displays its error inside the exact reminder card. The GUI anchors the updated button to its pre-write viewport position and guards a repeat click aimed at a different reminder in the same pointer area until the pointer moves. A second deliberate press on the original button is allowed.
2. The Service Requests breadcrumb on the Not Found page clears the failed case query. Ordinary request breadcrumbs keep active filters and pagination.
3. The session retains a contiguous, epoch-checked chain of its own watch changes, not just the most recent update. Back navigation from two changes recognizes earlier snapshots; an independently changed version still raises a conflict.
4. All watch-preview actions (Back, Discard, Confirm) are physically separated from the outgoing pointer when their new bounds overlap it. A short pointer repeat guard also covers navigation; keyboard action remains available.
5. A read-confirmed acknowledgement clears the pending envelope and warning and replaces the active button with Acknowledged. A lost *before-commit* request remains retryable with the identical request envelope.

## Reproduction

From the repository root, with Playwright and Chromium installed:

```sh
CHROMIUM_PATH=/path/to/chromium node apps/nyc311-watch/tests/review-dec28b-browser.cjs
node runtime/cli.cjs verify --app apps/nyc311-watch
node --test apps/nyc311-watch/tests/business.test.cjs
node apps/nyc311-watch/tests/core.cjs
```

The targeted tests use the actual PALE Runtime 1.6.0/Core 1.2.0 Web Host, the existing evaluation-v1 seed at 2026-11-28T17:00Z, and independent Core reads. The Linux cloud test used Node 24.24.0, Chromium 143.0.7499.0, headless, with `PALE_NO_SANDBOX=1 PALE_LOW_MEMORY=1` because the nested cloud environment did not support the default browser sandbox and was low on renderer memory.

The fresh targeted regression completed both viewports, with no console errors. It independently checks 12 distinct watched requests, same-position refusal/retry, exact write identities, real button coordinates, both Not Found inputs, three browser Back actions after two own changes and an external-change control, three preview repeat delays, lost before/after commit and independent business state. Measured output:

```jsonl
{"viewport":{"width":1280,"height":900},"chromium":"143.0.7499.0","notFoundBreadcrumb":2,"previewRepeatDelays":[0,500,900],"ownBackCount":3,"refusedButtonY":[443.046875,443.421875],"localNoticeY":489.421875,"repeatAcknowledgedOnlyTarget":true,"lostAfterCommitWrites":1,"lostBeforeRetrySameEnvelope":true,"consoleErrors":[]}
{"viewport":{"width":390,"height":844},"chromium":"143.0.7499.0","notFoundBreadcrumb":2,"previewRepeatDelays":[0,500,900],"ownBackCount":3,"refusedButtonY":[401.484375,401.859375],"localNoticeY":447.859375,"repeatAcknowledgedOnlyTarget":true,"lostAfterCommitWrites":1,"lostBeforeRetrySameEnvelope":true,"consoleErrors":[]}
```

The refusal button shifts only 0.375 CSS px on each viewport; its message is visible at 489.42 and 447.86 px respectively. The next press commits only the target reminder. A lost committed acknowledgement performs one write and resolves on read; a lost pre-commit response retries the same envelope. Three deliberate repeated preview clicks per viewport at 0, 500, and 900 ms safely leave the preview unchanged.

Official verification passed 38/38 checks and 2/2 stages, business tests passed 8/8, and the independent Core/MCP scenario tests passed. The earlier browser regression expectations were updated only where the authoritative read now resolves a lost acknowledgement without a redundant retry and where visual anchoring intentionally replaces stale absolute scroll preservation. The full legacy suite has not been re-run successfully in this cloud session; Safari, Firefox, hardware touch and Node 18/22 have not been tested here.
