# Five-city × four-scenario acceptance

App 0.7.0; payload SHA-256 `3612be350325b7cbeeeb401a9d81c7abfe4cdbb95ed69565754337875d8f4a77`.

[Machine-readable report](runs/2026-12-14-review/artifacts/city-scenarios/report.json). All 20 combinations passed twice: 40 browser executions, with identical complete business data and virtual time after reset. Captures show the first execution; both executions retain their independently observed business records and state hashes.

The documented launcher runs the actual automatic Infra driver. Rider mutations use page controls; an independent Agent MCP client checks trips, quotes and receipts. Each run starts with an empty-history city pilot. Existing history suites separately cover populated accounts. The matrix exercises one selected route per city; route-integrity checks separately cover the complete published route tables.

| City | Scenario | Result | Receipt USD | First execution | Reset replay |
| --- | --- | --- | ---: | --- | --- |
| chicago | completed | Passed; identical replay | 19.21 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-completed-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-completed-replay-2-state.json) |
| chicago | free-cancellation | Passed; identical replay | 0.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-free-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-free-cancellation-replay-2-state.json) |
| chicago | paid-cancellation | Passed; identical replay | 5.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-paid-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-paid-cancellation-replay-2-state.json) |
| chicago | unavailable-retry | Passed; identical replay | 19.21 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-unavailable-retry-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/chicago-unavailable-retry-replay-2-state.json) |
| new-york | completed | Passed; identical replay | 9.74 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-completed-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-completed-replay-2-state.json) |
| new-york | free-cancellation | Passed; identical replay | 0.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-free-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-free-cancellation-replay-2-state.json) |
| new-york | paid-cancellation | Passed; identical replay | 5.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-paid-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-paid-cancellation-replay-2-state.json) |
| new-york | unavailable-retry | Passed; identical replay | 9.74 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-unavailable-retry-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/new-york-unavailable-retry-replay-2-state.json) |
| los-angeles | completed | Passed; identical replay | 8.57 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-completed-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-completed-replay-2-state.json) |
| los-angeles | free-cancellation | Passed; identical replay | 0.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-free-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-free-cancellation-replay-2-state.json) |
| los-angeles | paid-cancellation | Passed; identical replay | 5.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-paid-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-paid-cancellation-replay-2-state.json) |
| los-angeles | unavailable-retry | Passed; identical replay | 8.57 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-unavailable-retry-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-unavailable-retry-replay-2-state.json) |
| san-francisco | completed | Passed; identical replay | 9.94 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-completed-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-completed-replay-2-state.json) |
| san-francisco | free-cancellation | Passed; identical replay | 0.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-free-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-free-cancellation-replay-2-state.json) |
| san-francisco | paid-cancellation | Passed; identical replay | 5.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-paid-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-paid-cancellation-replay-2-state.json) |
| san-francisco | unavailable-retry | Passed; identical replay | 9.94 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-unavailable-retry-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-unavailable-retry-replay-2-state.json) |
| seattle | completed | Passed; identical replay | 8.53 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-completed-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-completed-replay-2-state.json) |
| seattle | free-cancellation | Passed; identical replay | 0.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-free-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-free-cancellation-replay-2-state.json) |
| seattle | paid-cancellation | Passed; identical replay | 5.00 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-paid-cancellation-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-paid-cancellation-replay-2-state.json) |
| seattle | unavailable-retry | Passed; identical replay | 8.53 | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-unavailable-retry-replay-1-state.json) | [Records](runs/2026-12-14-review/artifacts/city-scenarios/seattle-unavailable-retry-replay-2-state.json) |

## Ordered browser captures

Normal and retry receipts preserve the accepted city-route quote. Free cancellation is checked exactly at matched + 120 seconds; paid cancellation at +121 seconds requires explicit $5.00 consent. The unavailable attempt has no receipt and remains uncharged. Completed cases retry a deliberately lost booking response without duplicate trips or charges.

### chicago / completed

Selected endpoints: `osm-way-508746580` → `osm-node-424212348`. Run `chicago-completed`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/chicago-completed-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-completed-02-receipt.png) | 2026-12-08T15:14:32.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-completed-03-mobile-history-receipt.png) | 2026-12-08T15:14:32.000Z | 390×844 |

### chicago / free-cancellation

Selected endpoints: `osm-way-508746580` → `osm-node-424212348`. Run `chicago-free-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/chicago-free-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/chicago-free-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-free-cancellation-03-receipt.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-free-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:30.000Z | 390×844 |

### chicago / paid-cancellation

Selected endpoints: `osm-way-508746580` → `osm-node-424212348`. Run `chicago-paid-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/chicago-paid-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/chicago-paid-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-paid-cancellation-03-receipt.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-paid-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:31.000Z | 390×844 |

### chicago / unavailable-retry

Selected endpoints: `osm-way-508746580` → `osm-node-424212348`. Run `chicago-unavailable-retry`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/chicago-unavailable-retry-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [unavailable](runs/2026-12-14-review/artifacts/city-scenarios/chicago-unavailable-retry-02-unavailable.png) | 2026-12-08T15:00:30.000Z | 1365×920 |
| [retry-quote](runs/2026-12-14-review/artifacts/city-scenarios/chicago-unavailable-retry-03-retry-quote.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-unavailable-retry-04-receipt.png) | 2026-12-08T15:15:32.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/chicago-unavailable-retry-05-mobile-history-receipt.png) | 2026-12-08T15:15:32.000Z | 390×844 |

### new-york / completed

Selected endpoints: `osm-way-277956176` → `osm-way-433887299`. Run `new-york-completed`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/new-york-completed-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-completed-02-receipt.png) | 2026-12-08T15:11:13.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-completed-03-mobile-history-receipt.png) | 2026-12-08T15:11:13.000Z | 390×844 |

### new-york / free-cancellation

Selected endpoints: `osm-way-277956176` → `osm-way-433887299`. Run `new-york-free-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/new-york-free-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/new-york-free-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-free-cancellation-03-receipt.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-free-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:30.000Z | 390×844 |

### new-york / paid-cancellation

Selected endpoints: `osm-way-277956176` → `osm-way-433887299`. Run `new-york-paid-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/new-york-paid-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/new-york-paid-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-paid-cancellation-03-receipt.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-paid-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:31.000Z | 390×844 |

### new-york / unavailable-retry

Selected endpoints: `osm-way-277956176` → `osm-way-433887299`. Run `new-york-unavailable-retry`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/new-york-unavailable-retry-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [unavailable](runs/2026-12-14-review/artifacts/city-scenarios/new-york-unavailable-retry-02-unavailable.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [retry-quote](runs/2026-12-14-review/artifacts/city-scenarios/new-york-unavailable-retry-03-retry-quote.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-unavailable-retry-04-receipt.png) | 2026-12-08T15:12:13.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/new-york-unavailable-retry-05-mobile-history-receipt.png) | 2026-12-08T15:12:13.000Z | 390×844 |

### los-angeles / completed

Selected endpoints: `osm-way-428021727` → `osm-way-427533181`. Run `los-angeles-completed`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-completed-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-completed-02-receipt.png) | 2026-12-08T15:08:57.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-completed-03-mobile-history-receipt.png) | 2026-12-08T15:08:57.000Z | 390×844 |

### los-angeles / free-cancellation

Selected endpoints: `osm-way-428021727` → `osm-way-427533181`. Run `los-angeles-free-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-free-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-free-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-free-cancellation-03-receipt.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-free-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:30.000Z | 390×844 |

### los-angeles / paid-cancellation

Selected endpoints: `osm-way-428021727` → `osm-way-427533181`. Run `los-angeles-paid-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-paid-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-paid-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-paid-cancellation-03-receipt.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-paid-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:31.000Z | 390×844 |

### los-angeles / unavailable-retry

Selected endpoints: `osm-way-428021727` → `osm-way-427533181`. Run `los-angeles-unavailable-retry`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-unavailable-retry-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [unavailable](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-unavailable-retry-02-unavailable.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [retry-quote](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-unavailable-retry-03-retry-quote.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-unavailable-retry-04-receipt.png) | 2026-12-08T15:09:57.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/los-angeles-unavailable-retry-05-mobile-history-receipt.png) | 2026-12-08T15:09:57.000Z | 390×844 |

### san-francisco / completed

Selected endpoints: `osm-way-259977218` → `osm-way-263343088`. Run `san-francisco-completed`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-completed-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-completed-02-receipt.png) | 2026-12-08T15:11:02.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-completed-03-mobile-history-receipt.png) | 2026-12-08T15:11:02.000Z | 390×844 |

### san-francisco / free-cancellation

Selected endpoints: `osm-way-259977218` → `osm-way-263343088`. Run `san-francisco-free-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-free-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-free-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-free-cancellation-03-receipt.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-free-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:30.000Z | 390×844 |

### san-francisco / paid-cancellation

Selected endpoints: `osm-way-259977218` → `osm-way-263343088`. Run `san-francisco-paid-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-paid-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-paid-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-paid-cancellation-03-receipt.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-paid-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:31.000Z | 390×844 |

### san-francisco / unavailable-retry

Selected endpoints: `osm-way-259977218` → `osm-way-263343088`. Run `san-francisco-unavailable-retry`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-unavailable-retry-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [unavailable](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-unavailable-retry-02-unavailable.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [retry-quote](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-unavailable-retry-03-retry-quote.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-unavailable-retry-04-receipt.png) | 2026-12-08T15:12:02.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/san-francisco-unavailable-retry-05-mobile-history-receipt.png) | 2026-12-08T15:12:02.000Z | 390×844 |

### seattle / completed

Selected endpoints: `osm-way-363046838` → `osm-way-103052783`. Run `seattle-completed`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/seattle-completed-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-completed-02-receipt.png) | 2026-12-08T15:10:03.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-completed-03-mobile-history-receipt.png) | 2026-12-08T15:10:03.000Z | 390×844 |

### seattle / free-cancellation

Selected endpoints: `osm-way-363046838` → `osm-way-103052783`. Run `seattle-free-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/seattle-free-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/seattle-free-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-free-cancellation-03-receipt.png) | 2026-12-08T15:02:30.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-free-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:30.000Z | 390×844 |

### seattle / paid-cancellation

Selected endpoints: `osm-way-363046838` → `osm-way-103052783`. Run `seattle-paid-cancellation`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/seattle-paid-cancellation-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [cancel-preview](runs/2026-12-14-review/artifacts/city-scenarios/seattle-paid-cancellation-02-cancel-preview.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-paid-cancellation-03-receipt.png) | 2026-12-08T15:02:31.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-paid-cancellation-04-mobile-history-receipt.png) | 2026-12-08T15:02:31.000Z | 390×844 |

### seattle / unavailable-retry

Selected endpoints: `osm-way-363046838` → `osm-way-103052783`. Run `seattle-unavailable-retry`.

| Capture | Virtual time | Viewport |
| --- | --- | --- |
| [first-quote](runs/2026-12-14-review/artifacts/city-scenarios/seattle-unavailable-retry-01-first-quote.png) | 2026-12-08T15:00:00Z | 1365×920 |
| [unavailable](runs/2026-12-14-review/artifacts/city-scenarios/seattle-unavailable-retry-02-unavailable.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [retry-quote](runs/2026-12-14-review/artifacts/city-scenarios/seattle-unavailable-retry-03-retry-quote.png) | 2026-12-08T15:01:00.000Z | 1365×920 |
| [receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-unavailable-retry-04-receipt.png) | 2026-12-08T15:11:03.000Z | 1365×920 |
| [mobile-history-receipt](runs/2026-12-14-review/artifacts/city-scenarios/seattle-unavailable-retry-05-mobile-history-receipt.png) | 2026-12-08T15:11:03.000Z | 390×844 |

## Reproduce

```sh
node apps/uber/tests/city-scenarios.cjs
```

This is technical acceptance of the four simulated workflows, not full Uber parity, real curb approval, historical realism approval, or final maintainer acceptance. See [scope differences](SCOPE.md).
