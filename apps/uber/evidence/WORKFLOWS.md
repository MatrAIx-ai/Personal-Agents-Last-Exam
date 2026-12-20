# Ordered implementation workflow evidence

All screenshots show the local simulator, not the original Uber product. The browser performs rider interactions; trusted Infra supplies virtual time and driver events. This is not a model-agent rollout.

App 0.7.0; public base `40393ae0b3678ed39435542f184b6b4c48c08ea4`; runnable payload SHA-256 `3612be350325b7cbeeeb401a9d81c7abfe4cdbb95ed69565754337875d8f4a77`.

Each capture records its viewport, virtual time, version, trips, and receipt summary in the [pilot report](runs/2026-12-14-review/artifacts/browser/pilot-report.json) or [smoke report](runs/2026-12-14-review/artifacts/browser/report.json).

Each state.json contains final synthetic business records read through Infra; Web Host access tokens are not copied. Sequence numbers preserve separate images before and after retries so that the second quote does not overwrite the first.

## 68-place pilot

Chromium `141.0.7390.37`; captured at `2026-12-15T05:15:37.209Z`; runtime `1.6.0`.

### completed

Run `browser-completed`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/pilot-completed-state.json).

Final statuses: `['completed']`; receipts in cents: `[1223]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 2:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-02-02-quote.png); No trips yet | 2026-12-08T15:00:00Z / 2:1 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00Z / 2:2 | 1365×920 |
| 4 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-04-03-matched.png); trip-1: matched | 2026-12-08T15:00:30.000Z / 2:3 | 1365×920 |
| 5 | Trusted Infra advances the trip to its start; the browser displays in_progress. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-05-04-in-progress.png); trip-1: in_progress | 2026-12-08T15:04:00.000Z / 2:6 | 1365×920 |
| 6 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-06-05-receipt.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 2:7 | 1365×920 |
| 7 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-07-06-activity.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 2:7 | 1365×920 |
| 8 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-08-07-mobile.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 2:7 | 390×844 |
| 9 | Enter an unknown destination and submit after polling; show an error without generating a quote. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-09-unselected-destination-rejected.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 2:7 | 1365×920 |
| 10 | Search for and select a third destination, then request a quote; the map and quote match the directed route. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-completed-10-08-pilot-destination.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 2:8 | 1365×920 |

### free-cancellation

Run `browser-free-cancellation`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-state.json).

Final statuses: `['cancelled']`; receipts in cents: `[0]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 2:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-02-02-quote.png); No trips yet | 2026-12-08T15:00:00Z / 2:1 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00Z / 2:2 | 1365×920 |
| 4 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-04-03-matched.png); trip-1: matched | 2026-12-08T15:00:30.000Z / 2:3 | 1365×920 |
| 5 | Click Cancel ride; show the applicable free or $5.00 cancellation charge for confirmation. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-05-04-cancel-preview.png); trip-1: arriving | 2026-12-08T15:02:30.000Z / 2:5 | 1365×920 |
| 6 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-06-05-receipt.png); trip-1: cancelled | 2026-12-08T15:02:30.000Z / 2:6 | 1365×920 |
| 7 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-07-06-activity.png); trip-1: cancelled | 2026-12-08T15:02:30.000Z / 2:6 | 1365×920 |
| 8 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-free-cancellation-08-07-mobile.png); trip-1: cancelled | 2026-12-08T15:02:30.000Z / 2:6 | 390×844 |

### paid-cancellation

Run `browser-paid-cancellation`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-state.json).

Final statuses: `['cancelled']`; receipts in cents: `[500]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 2:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-02-02-quote.png); No trips yet | 2026-12-08T15:00:00Z / 2:1 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00Z / 2:2 | 1365×920 |
| 4 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-04-03-matched.png); trip-1: matched | 2026-12-08T15:00:30.000Z / 2:3 | 1365×920 |
| 5 | Cross the free-cancellation deadline while its dialog is open; stale confirmation is rejected and receipt count remains zero. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-05-stale-cancel-rejected.png); trip-1: arriving | 2026-12-08T15:02:31.000Z / 2:6 | 1365×920 |
| 6 | Click Cancel ride; show the applicable free or $5.00 cancellation charge for confirmation. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-06-04-cancel-preview.png); trip-1: arriving | 2026-12-08T15:02:31.000Z / 2:6 | 1365×920 |
| 7 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-07-05-receipt.png); trip-1: cancelled | 2026-12-08T15:02:31.000Z / 2:7 | 1365×920 |
| 8 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-08-06-activity.png); trip-1: cancelled | 2026-12-08T15:02:31.000Z / 2:7 | 1365×920 |
| 9 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-paid-cancellation-09-07-mobile.png); trip-1: cancelled | 2026-12-08T15:02:31.000Z / 2:7 | 390×844 |

### unavailable-retry

Run `browser-unavailable-retry`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-state.json).

Final statuses: `['unavailable', 'completed']`; receipts in cents: `[1223]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 2:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-02-02-quote.png); No trips yet | 2026-12-08T15:00:00.000Z / 2:2 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00.000Z / 2:3 | 1365×920 |
| 4 | Inject unavailable while supply is absent; the first attempt has no receipt and supports Try again. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-04-unavailable.png); trip-1: unavailable | 2026-12-08T15:00:30.000Z / 2:4 | 1365×920 |
| 5 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-05-02-quote.png); trip-1: unavailable | 2026-12-08T15:01:00.000Z / 2:6 | 1365×920 |
| 6 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-06-requested-after-reload.png); trip-1: unavailable, trip-2: requested | 2026-12-08T15:01:00.000Z / 2:7 | 1365×920 |
| 7 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-07-03-matched.png); trip-1: unavailable, trip-2: matched | 2026-12-08T15:01:30.000Z / 2:8 | 1365×920 |
| 8 | Trusted Infra advances the trip to its start; the browser displays in_progress. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-08-04-in-progress.png); trip-1: unavailable, trip-2: in_progress | 2026-12-08T15:05:00.000Z / 2:11 | 1365×920 |
| 9 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-09-05-receipt.png); trip-1: unavailable, trip-2: completed | 2026-12-08T15:12:07.000Z / 2:12 | 1365×920 |
| 10 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-10-06-activity.png); trip-1: unavailable, trip-2: completed | 2026-12-08T15:12:07.000Z / 2:12 | 1365×920 |
| 11 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/pilot-unavailable-retry-11-07-mobile.png); trip-1: unavailable, trip-2: completed | 2026-12-08T15:12:07.000Z / 2:12 | 390×844 |

## Two-place smoke fixture

Chromium `141.0.7390.37`; captured at `2026-12-15T05:15:11.303Z`; runtime `1.6.0`.

### completed

Run `browser-completed`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/completed-state.json).

Final statuses: `['completed']`; receipts in cents: `[1223]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/completed-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 1:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/completed-02-02-quote.png); No trips yet | 2026-12-08T15:00:00Z / 1:1 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/completed-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00Z / 1:2 | 1365×920 |
| 4 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/completed-04-03-matched.png); trip-1: matched | 2026-12-08T15:00:30.000Z / 1:3 | 1365×920 |
| 5 | Trusted Infra advances the trip to its start; the browser displays in_progress. | [Open](runs/2026-12-14-review/artifacts/browser/completed-05-04-in-progress.png); trip-1: in_progress | 2026-12-08T15:04:00.000Z / 1:6 | 1365×920 |
| 6 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/completed-06-05-receipt.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 1:7 | 1365×920 |
| 7 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/completed-07-06-activity.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 1:7 | 1365×920 |
| 8 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/completed-08-07-mobile.png); trip-1: completed | 2026-12-08T15:11:07.000Z / 1:7 | 390×844 |

### free-cancellation

Run `browser-free-cancellation`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/free-cancellation-state.json).

Final statuses: `['cancelled']`; receipts in cents: `[0]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 1:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-02-02-quote.png); No trips yet | 2026-12-08T15:00:00Z / 1:1 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00Z / 1:2 | 1365×920 |
| 4 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-04-03-matched.png); trip-1: matched | 2026-12-08T15:00:30.000Z / 1:3 | 1365×920 |
| 5 | Click Cancel ride; show the applicable free or $5.00 cancellation charge for confirmation. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-05-04-cancel-preview.png); trip-1: arriving | 2026-12-08T15:02:30.000Z / 1:5 | 1365×920 |
| 6 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-06-05-receipt.png); trip-1: cancelled | 2026-12-08T15:02:30.000Z / 1:6 | 1365×920 |
| 7 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-07-06-activity.png); trip-1: cancelled | 2026-12-08T15:02:30.000Z / 1:6 | 1365×920 |
| 8 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/free-cancellation-08-07-mobile.png); trip-1: cancelled | 2026-12-08T15:02:30.000Z / 1:6 | 390×844 |

### paid-cancellation

Run `browser-paid-cancellation`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/paid-cancellation-state.json).

Final statuses: `['cancelled']`; receipts in cents: `[500]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 1:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-02-02-quote.png); No trips yet | 2026-12-08T15:00:00Z / 1:1 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00Z / 1:2 | 1365×920 |
| 4 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-04-03-matched.png); trip-1: matched | 2026-12-08T15:00:30.000Z / 1:3 | 1365×920 |
| 5 | Cross the free-cancellation deadline while its dialog is open; stale confirmation is rejected and receipt count remains zero. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-05-stale-cancel-rejected.png); trip-1: arriving | 2026-12-08T15:02:31.000Z / 1:6 | 1365×920 |
| 6 | Click Cancel ride; show the applicable free or $5.00 cancellation charge for confirmation. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-06-04-cancel-preview.png); trip-1: arriving | 2026-12-08T15:02:31.000Z / 1:6 | 1365×920 |
| 7 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-07-05-receipt.png); trip-1: cancelled | 2026-12-08T15:02:31.000Z / 1:7 | 1365×920 |
| 8 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-08-06-activity.png); trip-1: cancelled | 2026-12-08T15:02:31.000Z / 1:7 | 1365×920 |
| 9 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/paid-cancellation-09-07-mobile.png); trip-1: cancelled | 2026-12-08T15:02:31.000Z / 1:7 | 390×844 |

### unavailable-retry

Run `browser-unavailable-retry`, synthetic account `uber-rider`; [final state, quotes, trips, and receipts](runs/2026-12-14-review/artifacts/browser/unavailable-retry-state.json).

Final statuses: `['unavailable', 'completed']`; receipts in cents: `[1223]`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP 403.

| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |
| --- | --- | --- | --- | --- |
| 1 | Open the rider page and inspect pickup/destination selection. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-01-01-select.png); No trips yet | 2026-12-08T15:00:00Z / 1:0 | 1365×920 |
| 2 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-02-02-quote.png); No trips yet | 2026-12-08T15:00:00.000Z / 1:2 | 1365×920 |
| 3 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-03-requested-after-reload.png); trip-1: requested | 2026-12-08T15:00:00.000Z / 1:3 | 1365×920 |
| 4 | Inject unavailable while supply is absent; the first attempt has no receipt and supports Try again. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-04-unavailable.png); trip-1: unavailable | 2026-12-08T15:00:30.000Z / 1:4 | 1365×920 |
| 5 | Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-05-02-quote.png); trip-1: unavailable | 2026-12-08T15:01:00.000Z / 1:6 | 1365×920 |
| 6 | Click Confirm ride and reload; the same requested trip persists without a duplicate booking. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-06-requested-after-reload.png); trip-1: unavailable, trip-2: requested | 2026-12-08T15:01:00.000Z / 1:7 | 1365×920 |
| 7 | Trusted Infra injects a match event; browser polling displays matched. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-07-03-matched.png); trip-1: unavailable, trip-2: matched | 2026-12-08T15:01:30.000Z / 1:8 | 1365×920 |
| 8 | Trusted Infra advances the trip to its start; the browser displays in_progress. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-08-04-in-progress.png); trip-1: unavailable, trip-2: in_progress | 2026-12-08T15:05:00.000Z / 1:11 | 1365×920 |
| 9 | Complete the trip or confirm cancellation; check the terminal status and backend receipt amount. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-09-05-receipt.png); trip-1: unavailable, trip-2: completed | 2026-12-08T15:12:07.000Z / 1:12 | 1365×920 |
| 10 | Click Activity and reload; the history retains the actual trips. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-10-06-activity.png); trip-1: unavailable, trip-2: completed | 2026-12-08T15:12:07.000Z / 1:12 | 1365×920 |
| 11 | Open a receipt from history and switch to 390×844; check for horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/browser/unavailable-retry-11-07-mobile.png); trip-1: unavailable, trip-2: completed | 2026-12-08T15:12:07.000Z / 1:12 | 390×844 |

## Documented launcher

The [launcher report](runs/2026-12-14-review/artifacts/browser/launcher-report.json) verifies the documented launch command, independent automatic Infra driver, 68-place seed, completed trip, and $12.23 receipt.

- [Desktop completion](runs/2026-12-14-review/artifacts/browser/launcher-completed.png)
- [Mobile completion](runs/2026-12-14-review/artifacts/browser/launcher-mobile.png)

## Historical rider activity

The [history report](runs/2026-12-14-review/artifacts/history/report.json) records 22 checks using real MCP processes, documented import/reset commands, and the browser launcher. The dataset contains 336 trips, 336 quotes, and 312 receipts, all synthetic.

[Restored baseline records](runs/2026-12-14-review/artifacts/history/restored-state.json) show the state after a new ride was completed and then reset.

| Step | Observed workflow | Capture | Viewport |
| --- | --- | --- | --- |
| 1 | Open Activity with 336 imported trips and paginated results. | [Open](runs/2026-12-14-review/artifacts/history/01-history.png) | 1365×920 |
| 2 | Filter October 2025 completed trips: 10 trips, $112.94; GUI and MCP agree. | [Open](runs/2026-12-14-review/artifacts/history/02-october-completed.png) | 1365×920 |
| 3 | Open a historical receipt and match its ID and amount to MCP. | [Open](runs/2026-12-14-review/artifacts/history/03-historical-receipt.png) | 1365×920 |
| 4 | Read the same receipt on mobile without horizontal overflow. | [Open](runs/2026-12-14-review/artifacts/history/04-mobile-receipt.png) | 390×844 |
| 5 | Search for a nonexistent place and observe an explicit empty result. | [Open](runs/2026-12-14-review/artifacts/history/05-empty-search.png) | 390×844 |
| 6 | Book and complete a new ride on top of the imported history. | [Open](runs/2026-12-14-review/artifacts/history/06-new-trip.png) | 390×844 |
| 7 | Reset through Infra and observe restoration of 336 trips and 312 receipts. | [Open](runs/2026-12-14-review/artifacts/history/07-reset-history.png) | 390×844 |

## Additional city pilots

[Multi-city integration report](runs/2026-12-14-review/artifacts/cities/report.json). Each city is launched with its own map, timezone and historical baseline; browser booking, MCP receipts, history filtering, reset, and cross-city run protection are checked.

### new-york

55 places, 2970 directed routes, 11 checks.

- [quote](runs/2026-12-14-review/artifacts/cities/new-york-quote.png)
- [receipt](runs/2026-12-14-review/artifacts/cities/new-york-receipt.png)
- [history-mobile](runs/2026-12-14-review/artifacts/cities/new-york-history-mobile.png)

### los-angeles

57 places, 3192 directed routes, 11 checks.

- [quote](runs/2026-12-14-review/artifacts/cities/los-angeles-quote.png)
- [receipt](runs/2026-12-14-review/artifacts/cities/los-angeles-receipt.png)
- [history-mobile](runs/2026-12-14-review/artifacts/cities/los-angeles-history-mobile.png)

### san-francisco

59 places, 3422 directed routes, 11 checks.

- [quote](runs/2026-12-14-review/artifacts/cities/san-francisco-quote.png)
- [receipt](runs/2026-12-14-review/artifacts/cities/san-francisco-receipt.png)
- [history-mobile](runs/2026-12-14-review/artifacts/cities/san-francisco-history-mobile.png)

### seattle

57 places, 3192 directed routes, 11 checks.

- [quote](runs/2026-12-14-review/artifacts/cities/seattle-quote.png)
- [receipt](runs/2026-12-14-review/artifacts/cities/seattle-receipt.png)
- [history-mobile](runs/2026-12-14-review/artifacts/cities/seattle-history-mobile.png)

## Five-city × four-scenario acceptance

[Matrix, both reset-replay records, and ordered screenshots](MATRIX.md): 20 combinations, 40 successful browser executions through the actual launcher and automatic driver.

## Rider web pages and interactions

[Page acceptance report](runs/2026-12-14-review/artifacts/web-pages/report.json): 27 checks, Chromium 141.0.7390.37. Original-page comparison and access gaps are indexed in [references](references/README.md).

| Sequence | Local page / interaction | Viewport |
| --- | --- | --- |
| 1 | [home](runs/2026-12-14-review/artifacts/web-pages/01-home.png) | 1440×1000 |
| 2 | [pickup-suggestions](runs/2026-12-14-review/artifacts/web-pages/02-pickup-suggestions.png) | 1440×1000 |
| 3 | [ride-options](runs/2026-12-14-review/artifacts/web-pages/03-ride-options.png) | 1440×1000 |
| 4 | [mobile-options](runs/2026-12-14-review/artifacts/web-pages/04-mobile-options.png) | 390×844 |
| 5 | [matched](runs/2026-12-14-review/artifacts/web-pages/05-matched.png) | 1440×1000 |
| 6 | [arriving](runs/2026-12-14-review/artifacts/web-pages/06-arriving.png) | 1440×1000 |
| 7 | [arrived](runs/2026-12-14-review/artifacts/web-pages/07-arrived.png) | 1440×1000 |
| 8 | [in_progress](runs/2026-12-14-review/artifacts/web-pages/08-in_progress.png) | 1440×1000 |
| 9 | [completed](runs/2026-12-14-review/artifacts/web-pages/09-completed.png) | 1440×1000 |
| 10 | [receipt-dialog](runs/2026-12-14-review/artifacts/web-pages/10-receipt-dialog.png) | 1440×1000 |
| 11 | [account](runs/2026-12-14-review/artifacts/web-pages/11-account.png) | 1440×1000 |
| 12 | [activity](runs/2026-12-14-review/artifacts/web-pages/12-activity.png) | 1440×1000 |
| 13 | [mobile-receipt](runs/2026-12-14-review/artifacts/web-pages/13-mobile-receipt.png) | 390×844 |

## Reservations and guest rides

[Five-city browser/MCP/reset report](runs/2026-12-14-review/artifacts/booking/report.json). See [booking rules](../BOOKING.md).

### chicago

15 checks passed; reserved guest completion repeated identically after reset, reserved self cancellation, and immediate guest cancellation.

- [Local chicago-schedule.png](runs/2026-12-14-review/artifacts/booking/chicago-schedule.png)
- [Local chicago-guest.png](runs/2026-12-14-review/artifacts/booking/chicago-guest.png)
- [Local chicago-mobile-quote.png](runs/2026-12-14-review/artifacts/booking/chicago-mobile-quote.png)
- [Local chicago-reserved.png](runs/2026-12-14-review/artifacts/booking/chicago-reserved.png)
- [Local chicago-receipt.png](runs/2026-12-14-review/artifacts/booking/chicago-receipt.png)
- [Replay 1 state](runs/2026-12-14-review/artifacts/booking/chicago-replay-0.json)
- [Replay 2 state](runs/2026-12-14-review/artifacts/booking/chicago-replay-1.json)

### new-york

15 checks passed; reserved guest completion repeated identically after reset, reserved self cancellation, and immediate guest cancellation.

- [Local new-york-schedule.png](runs/2026-12-14-review/artifacts/booking/new-york-schedule.png)
- [Local new-york-guest.png](runs/2026-12-14-review/artifacts/booking/new-york-guest.png)
- [Local new-york-mobile-quote.png](runs/2026-12-14-review/artifacts/booking/new-york-mobile-quote.png)
- [Local new-york-reserved.png](runs/2026-12-14-review/artifacts/booking/new-york-reserved.png)
- [Local new-york-receipt.png](runs/2026-12-14-review/artifacts/booking/new-york-receipt.png)
- [Replay 1 state](runs/2026-12-14-review/artifacts/booking/new-york-replay-0.json)
- [Replay 2 state](runs/2026-12-14-review/artifacts/booking/new-york-replay-1.json)

### los-angeles

15 checks passed; reserved guest completion repeated identically after reset, reserved self cancellation, and immediate guest cancellation.

- [Local los-angeles-schedule.png](runs/2026-12-14-review/artifacts/booking/los-angeles-schedule.png)
- [Local los-angeles-guest.png](runs/2026-12-14-review/artifacts/booking/los-angeles-guest.png)
- [Local los-angeles-mobile-quote.png](runs/2026-12-14-review/artifacts/booking/los-angeles-mobile-quote.png)
- [Local los-angeles-reserved.png](runs/2026-12-14-review/artifacts/booking/los-angeles-reserved.png)
- [Local los-angeles-receipt.png](runs/2026-12-14-review/artifacts/booking/los-angeles-receipt.png)
- [Replay 1 state](runs/2026-12-14-review/artifacts/booking/los-angeles-replay-0.json)
- [Replay 2 state](runs/2026-12-14-review/artifacts/booking/los-angeles-replay-1.json)

### san-francisco

15 checks passed; reserved guest completion repeated identically after reset, reserved self cancellation, and immediate guest cancellation.

- [Local san-francisco-schedule.png](runs/2026-12-14-review/artifacts/booking/san-francisco-schedule.png)
- [Local san-francisco-guest.png](runs/2026-12-14-review/artifacts/booking/san-francisco-guest.png)
- [Local san-francisco-mobile-quote.png](runs/2026-12-14-review/artifacts/booking/san-francisco-mobile-quote.png)
- [Local san-francisco-reserved.png](runs/2026-12-14-review/artifacts/booking/san-francisco-reserved.png)
- [Local san-francisco-receipt.png](runs/2026-12-14-review/artifacts/booking/san-francisco-receipt.png)
- [Replay 1 state](runs/2026-12-14-review/artifacts/booking/san-francisco-replay-0.json)
- [Replay 2 state](runs/2026-12-14-review/artifacts/booking/san-francisco-replay-1.json)

### seattle

15 checks passed; reserved guest completion repeated identically after reset, reserved self cancellation, and immediate guest cancellation.

- [Local seattle-schedule.png](runs/2026-12-14-review/artifacts/booking/seattle-schedule.png)
- [Local seattle-guest.png](runs/2026-12-14-review/artifacts/booking/seattle-guest.png)
- [Local seattle-mobile-quote.png](runs/2026-12-14-review/artifacts/booking/seattle-mobile-quote.png)
- [Local seattle-reserved.png](runs/2026-12-14-review/artifacts/booking/seattle-reserved.png)
- [Local seattle-receipt.png](runs/2026-12-14-review/artifacts/booking/seattle-receipt.png)
- [Replay 1 state](runs/2026-12-14-review/artifacts/booking/seattle-replay-0.json)
- [Replay 2 state](runs/2026-12-14-review/artifacts/booking/seattle-replay-1.json)

## Rider requirements and driver cancellation

[Five-city browser/MCP report](runs/2026-12-14-review/artifacts/requirements/report.json). [Rules](../REQUIREMENTS.md).

### chicago

7 checks: rejected budget, eligible XL, reload, forbidden administration, driver cancellation, zero receipt and explicit retry.

- [budget-rejected](runs/2026-12-14-review/artifacts/requirements/chicago-budget-rejected.png): 2026-12-08T15:00:00Z
- [eligible-xl](runs/2026-12-14-review/artifacts/requirements/chicago-eligible-xl.png): 2026-12-08T15:00:00Z
- [driver-cancelled](runs/2026-12-14-review/artifacts/requirements/chicago-driver-cancelled.png): 2026-12-08T15:01:00.000Z
- [zero-receipt](runs/2026-12-14-review/artifacts/requirements/chicago-zero-receipt.png): 2026-12-08T15:01:00.000Z
- [retry-completed](runs/2026-12-14-review/artifacts/requirements/chicago-retry-completed.png): 2026-12-08T15:12:07.000Z
- [Final business state](runs/2026-12-14-review/artifacts/requirements/chicago-state.json)

### new-york

7 checks: rejected budget, eligible XL, reload, forbidden administration, driver cancellation, zero receipt and explicit retry.

- [budget-rejected](runs/2026-12-14-review/artifacts/requirements/new-york-budget-rejected.png): 2026-12-08T15:00:00Z
- [eligible-xl](runs/2026-12-14-review/artifacts/requirements/new-york-eligible-xl.png): 2026-12-08T15:00:00Z
- [driver-cancelled](runs/2026-12-14-review/artifacts/requirements/new-york-driver-cancelled.png): 2026-12-08T15:01:00.000Z
- [zero-receipt](runs/2026-12-14-review/artifacts/requirements/new-york-zero-receipt.png): 2026-12-08T15:01:00.000Z
- [retry-completed](runs/2026-12-14-review/artifacts/requirements/new-york-retry-completed.png): 2026-12-08T15:12:13.000Z
- [Final business state](runs/2026-12-14-review/artifacts/requirements/new-york-state.json)

### los-angeles

7 checks: rejected budget, eligible XL, reload, forbidden administration, driver cancellation, zero receipt and explicit retry.

- [budget-rejected](runs/2026-12-14-review/artifacts/requirements/los-angeles-budget-rejected.png): 2026-12-08T15:00:00Z
- [eligible-xl](runs/2026-12-14-review/artifacts/requirements/los-angeles-eligible-xl.png): 2026-12-08T15:00:00Z
- [driver-cancelled](runs/2026-12-14-review/artifacts/requirements/los-angeles-driver-cancelled.png): 2026-12-08T15:01:00.000Z
- [zero-receipt](runs/2026-12-14-review/artifacts/requirements/los-angeles-zero-receipt.png): 2026-12-08T15:01:00.000Z
- [retry-completed](runs/2026-12-14-review/artifacts/requirements/los-angeles-retry-completed.png): 2026-12-08T15:09:57.000Z
- [Final business state](runs/2026-12-14-review/artifacts/requirements/los-angeles-state.json)

### san-francisco

7 checks: rejected budget, eligible XL, reload, forbidden administration, driver cancellation, zero receipt and explicit retry.

- [budget-rejected](runs/2026-12-14-review/artifacts/requirements/san-francisco-budget-rejected.png): 2026-12-08T15:00:00Z
- [eligible-xl](runs/2026-12-14-review/artifacts/requirements/san-francisco-eligible-xl.png): 2026-12-08T15:00:00Z
- [driver-cancelled](runs/2026-12-14-review/artifacts/requirements/san-francisco-driver-cancelled.png): 2026-12-08T15:01:00.000Z
- [zero-receipt](runs/2026-12-14-review/artifacts/requirements/san-francisco-zero-receipt.png): 2026-12-08T15:01:00.000Z
- [retry-completed](runs/2026-12-14-review/artifacts/requirements/san-francisco-retry-completed.png): 2026-12-08T15:12:02.000Z
- [Final business state](runs/2026-12-14-review/artifacts/requirements/san-francisco-state.json)

### seattle

7 checks: rejected budget, eligible XL, reload, forbidden administration, driver cancellation, zero receipt and explicit retry.

- [budget-rejected](runs/2026-12-14-review/artifacts/requirements/seattle-budget-rejected.png): 2026-12-08T15:00:00Z
- [eligible-xl](runs/2026-12-14-review/artifacts/requirements/seattle-eligible-xl.png): 2026-12-08T15:00:00Z
- [driver-cancelled](runs/2026-12-14-review/artifacts/requirements/seattle-driver-cancelled.png): 2026-12-08T15:01:00.000Z
- [zero-receipt](runs/2026-12-14-review/artifacts/requirements/seattle-zero-receipt.png): 2026-12-08T15:01:00.000Z
- [retry-completed](runs/2026-12-14-review/artifacts/requirements/seattle-retry-completed.png): 2026-12-08T15:11:03.000Z
- [Final business state](runs/2026-12-14-review/artifacts/requirements/seattle-state.json)
