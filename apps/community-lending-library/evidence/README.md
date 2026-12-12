# IndyPL catalog replacement and circulation validation

The local catalog now reflects 44 [IndyPL source item records](../data/indy-public-facts.json) and 44 individually matched original [photographs and credits](../gui/photos/credits.html). The [machine-readable manifest](../gui/photos/credits.json) links each record and source rendition, and distinguishes original and packaged SHA-256. Photos are included only with project-specific permission, not MIT. The renderer uses local bytes, never hotlinks, and matches each ID and title before showing any photo. The browser test checks all 44 decoded photos, HTTP content type/hash and matching independent Core item lookups. The same existing photo paths now contain the matching photographs rather than unrelated stand-ins.

The separate earlier KDLA comparison and implementation screenshots linked below are prior-revision evidence. They compare layout on a public myTurn-powered collection. It is not the inventory source; IndyPL is. The published review evidence package contains full current Chromium workflow frames, exact revision metadata and logs. No real stock, borrower information or circulation actions were imported. The original synthetic checkout, queue, renewal and return histories remain structurally identical to the prior revision outside item definitions.


**December 3 catalog-photo and workflow-copy follow-up.** See [photo-loaded same-workflow comparison](layout/report/index.html), [official scores](layout/layout-compare.txt), and [44 local photo source records](../gui/photos/credits.html). [Four corrected catalog details and provenance audit](catalog-photo-review.md).

[Approved plan](https://github.com/2018cx/Personal-Agents-Last-Exam/blob/8dc6998b3520e093e17f73aa4263dedd36be8b98/proposals/environment/community-lending-library.md) · [Photo and coverage review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-7361191255) · [Revision manifest](revision.json). Public reference and desktop implementation captures use a 1280 × 850 viewport.

## Same-state desktop layout comparison

This December 3 revision was scored against two freshly captured, photo-loaded myTurn workflow states using the #319 comparator. [Report, raw metrics, capture scripts, and limits](layout/README.md).

## Side-by-side comparisons

| Workflow | Original myTurn reference | Synthetic PALE implementation |
| --- | --- | --- |
| Browse catalog | [![myTurn catalog](layout/reference-catalog-browse.jpg)](layout/reference-catalog-browse.jpg) · [public URL](https://kdla.myturn.com/library/inventory/browse) | [![PALE catalog](implementation/30-evaluation-catalog.png)](implementation/30-evaluation-catalog.png) · left availability/category hierarchy and counts; real photographs; results per page, grid/list, paging and sorting. |
| Item and availability | [![myTurn item detail](layout/reference-item-availability.jpg)](layout/reference-item-availability.jpg) · [public item URL](https://kdla.myturn.com/library/inventory/show/1284319) | [![PALE item detail and calendar](implementation/02-item.png)](implementation/02-item.png) · [own due date](implementation/20b-own-borrower.png) · [copy-specific preview](implementation/03-preview.png). The calendar marks expected copy due dates, not reservations, and the synthetic hold is still one day for one copy. |
| Managing holds and loans | [Publisher reservation documentation](https://support.myturn.com/hc/en-us/articles/212531058-Reserving-items) and [publisher self-renewal documentation](https://support.myturn.com/hc/en-us/articles/229562248-Self-Renewal-of-Loans) | [Open/past holds](implementation/28-evaluation-holds.png) · [Loan table](implementation/26-evaluation-loans.png) · [Renewal preview](implementation/12-renew-preview.png). Fixed three-day extension, no real booking or payment. |
| Desk request and receipt activity | [Publisher reference](https://support.myturn.com/hc/en-us/articles/206389387-Item-Check-In-Check-Out-and-Renewal), not access to a private desk view | [Pending and past requests](implementation/29-evaluation-activity.png), separate tables with visible business status, no internal IDs. Only the separately bound Infra runner simulates desk decisions. |

Public catalog and item captures: 2026-12-03 00:16:13 UTC, Chromium 156.0.8078.79 (1280 × 850), with the original images decoded. The borrower and staff workflow references link directly to myTurn’s documentation. The [layout report](layout/README.md) measures the two public views. Third-party rights are noted in [NOTICE.md](reference/NOTICE.md).

## Ordered implementation captures

All implementation shots are from the local shared Web Host with sandboxed Chromium and actual clicks. Each [step record](implementation/steps.json) has browser observations, an independently connected Infra snapshot's version and active-count readback, and synthetic virtual time. See [VALIDATION.md](../VALIDATION.md) for commands. Handover requires an accepted synthetic desk receipt; visual labels never imply a real return.

| Frames | Behavior |
| --- | --- |
| 01–04 | Browse, filter, sort and switch list/grid; open one item, inspect details/month controls, preview a hold and discard without writing. |
| 05–08 | Confirm a hold, deny a third active copy without changing custody, hide duplicate waitlist entry (06b), show and reload hold record. |
| 09–11 | Pending checkout is not a loan; desk rejects without custody change; explicit retry and acceptance open one loan. |
| 12–16 | Preview and confirm one three-day renewal; request return, retain custody until desk accepts, then show returned loan and receipt statuses. |
| 17–19 | Race with another member joining a queue; stale confirmation has no state effect; refreshed preview shows the reason renewal is blocked. |
| 20, 20b, 21–22 | Overdue renewal, overdue hold and maintenance barriers; visible due date for the bound member only, and no duplicate waitlist action. |
| 23–25 | Find unavailable item and join/leave queue, using a different bound synthetic member and checking private position readback. |
| 26 | Full evaluation loan tables: active and returned records newest first, compared with the separate Agent connection. |
| 27 | Exact-time 2025 history prefix still loads and exposes the full catalog without future transactions. |
| 28 | Open holds above historical holds; creation dates present and expiration only on open holds. |
| 29 | Prefix while request is pending: pending and past request tables, newest first, no internal identifiers. |
| 30 | Full evaluation catalog, real photographs and category filters in the normal UI. |
| 31–32 | At 2025-03-01 00:00 Shanghai time, the bound member sees [one current loan](implementation/31-mar01-current-loan.png) and [one live waitlist entry](implementation/32-mar01-waitlist.png). The queue is above past holds. Separate Agent MCP reads assert both. |

[111 exact Core/Agent reads](as-of-coverage.jsonl) · [Continuous interval coverage](../data/coverage-v1.json) · [Reproduction](../VALIDATION.md). The timeline starts on January 1; the continuous active interval starts on January 4 after normal ramp-up. In the JSONL, each inventory array lists unreturned loans, live queue entries, open holds and pending desk requests, in that order; `all` is the Infra snapshot and `own` is the bound Agent view.
