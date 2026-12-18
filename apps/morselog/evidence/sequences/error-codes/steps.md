# Every error code shown inline, and a retried write

Workflow `error-codes`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Each step is a real
click or keystroke in Chromium; the MCP column is the Agent MCP tool the GUI called through `/api/call`, and the readback
column is what a separate MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-invalid-amount.png](01-invalid-amount.png) | SAVE NOTE answered with invalid_amount | `—` |  |  |  |
| 2 | [02-no-conversion.png](02-no-conversion.png) | SAVE NOTE answered with no_conversion | `—` |  |  |  |
| 3 | [03-day-completed.png](03-day-completed.png) | SAVE NOTE answered with day_completed | `—` |  |  |  |
| 4 | [04-invalid-state.png](04-invalid-state.png) | SAVE NOTE answered with invalid_state | `—` |  |  |  |
| 5 | [05-archived-food.png](05-archived-food.png) | SAVE NOTE answered with archived_food | `—` |  |  |  |
| 6 | [06-duplicate-name.png](06-duplicate-name.png) | SAVE NOTE answered with duplicate_name | `—` |  |  |  |
| 7 | [07-invalid-range.png](07-invalid-range.png) | SAVE NOTE answered with invalid_range | `—` |  |  |  |
| 8 | [08-invalid-nutrient.png](08-invalid-nutrient.png) | SAVE NOTE answered with invalid_nutrient | `—` |  |  |  |
| 9 | [09-override-reason-required.png](09-override-reason-required.png) | SAVE NOTE answered with override_reason_required | `—` |  |  |  |
| 10 | [10-implausible-value.png](10-implausible-value.png) | SAVE NOTE answered with implausible_value | `—` |  |  |  |
| 11 | [11-not-found.png](11-not-found.png) | SAVE NOTE answered with not_found | `—` |  |  |  |
| 12 | [12-invalid-arguments.png](12-invalid-arguments.png) | SAVE NOTE answered with invalid_arguments | `—` |  |  |  |
| 13 | [13-invalid-date-range.png](13-invalid-date-range.png) | SAVE NOTE answered with invalid_date_range | `—` |  |  |  |
| 14 | [14-range-too-large.png](14-range-too-large.png) | SAVE NOTE answered with range_too_large | `—` |  |  |  |
| 15 | [15-stale-version.png](15-stale-version.png) | SAVE NOTE answered with stale_version | `—` |  |  |  |
| 16 | [16-idempotency-conflict.png](16-idempotency-conflict.png) | SAVE NOTE answered with idempotency_conflict | `—` |  |  |  |
| 17 | [17-permission-denied.png](17-permission-denied.png) | SAVE NOTE answered with permission_denied | `—` |  |  |  |
| 18 | [18-access-denied.png](18-access-denied.png) | SAVE NOTE answered with access_denied | `—` |  |  |  |
| 19 | [19-internal-error.png](19-internal-error.png) | SAVE NOTE answered with internal_error | `—` |  |  |  |
| 20 | [20-connection-cut.png](20-connection-cut.png) | SAVE NOTE while the connection is cut twice in a row: no success is claimed; Retry is offered | `morselog.days.set_note` | date 2026-11-18 | no reply (connection cut) |  |
|  |  |  | `morselog.days.set_note` | date 2026-11-18 | no reply (connection cut) |  |
| 21 | [21-retried.png](21-retried.png) | Retry: the same request_id is sent and committed once | `morselog.days.set_note` | day 2026-11-18 rev 8 | committed, version 2.30, request_id ml-web-84f0f2ae-ddf2-48c5-9f7b-ec7f6930a4fb | diary.get: note “Error code check.”; request_id ml-web-84f0f2ae-ddf2-48c5-9f7b-ec7f6930a4fb used 3 times |
| 22 | [22-page-read-failed.png](22-page-read-failed.png) | A failed page read shows the error and Try again | `—` |  |  |  |

Codes checked: `invalid_amount`, `no_conversion`, `day_completed`, `invalid_state`, `archived_food`, `duplicate_name`, `invalid_range`, `invalid_nutrient`, `override_reason_required`, `implausible_value`, `not_found`, `invalid_arguments`, `invalid_date_range`, `range_too_large`, `stale_version`, `idempotency_conflict`, `permission_denied`, `access_denied`, `internal_error`. The App codes come from the GUI’s list in `gui/src/meta.js`; day_completed, duplicate_name, implausible_value, invalid_range, override_reason_required and stale_version are also produced for real by the App in the other sequences.
