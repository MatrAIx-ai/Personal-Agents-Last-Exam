# Product Safety Board functions

All functions are MCP tools on the Agent connection (`service.cjs --role agent`). There is no other business API. 20 of the 39 declared tools are implemented in this version. The other 19 are declared in the approved proposal but not built yet: they stay in `tools.json` with a description that starts with `NOT IMPLEMENTED`, and every call returns `status: not_implemented` without changing anything. This table is generated from `tools.json`.

**Names.** The proposal names tools `psb.*`. The runtime on this branch requires every tool name to start with the App ID (`runtime/core/registry.cjs`), so each `psb.X` is registered as `product-safety-board.X`. The mapping is one to one; no tool was renamed otherwise. Event types keep their `psb.*` names (no such rule applies to events).

**Writes** require `expected_version` (the version from the last read) and `request_id`. A stale version is refused with `stale_version`; repeating a request_id with the same arguments returns the first receipt with `duplicate: true`; reusing it with other arguments is `idempotency_conflict`. Business refusals (for example `already_saved`, `not_found`, `invalid_arguments`) change nothing.

**Time.** Every read is evaluated at the run's virtual now (see `SPEC.md`). A recall not yet public is reported as `not_found`, exactly like an unknown ID.

| Tool | Proposal name | Effect | Status | Inputs (`?` optional) | What it does |
| --- | --- | --- | --- | --- | --- |
| `product-safety-board.recalls.search` | `psb.recalls.search` | read | implemented | query?, product?, manufacturer?, hazard?, category_id?, date_from?, date_to?, upc?, model?, sort?, limit?, offset? | Search recalls published at the current time. Filters: words anywhere in the record (query), product name, manufacturer or other firm, hazard text, category, recall date range (YYYY-MM-DD), UPC (exact digits) and model number (whole word in the record text; no source record carries a structured model). Newest first by default. |
| `product-safety-board.recalls.get` | `psb.recalls.get` | read | implemented | recall_id | One recall with all detail fields, images, update notes and the revisions in effect at the current time. Text that was last published after the current time is reported unavailable rather than shown early. |
| `product-safety-board.recalls.categories` | `psb.recalls.categories` | read | implemented | none | Product categories (from the source records) with how many recalls in each are published at the current time. |
| `product-safety-board.news.search` | `psb.news.search` | read | not_implemented | - | Search news releases. The dataset holds recall records only: no news releases or product safety warnings were collected, so there is nothing to list. |
| `product-safety-board.news.get` | `psb.news.get` | read | not_implemented | - | One news release. The dataset holds recall records only: no news releases or product safety warnings were collected, so there is nothing to list. |
| `product-safety-board.warnings.list` | `psb.warnings.list` | read | not_implemented | - | List product safety warnings. The dataset holds recall records only: no news releases or product safety warnings were collected, so there is nothing to list. |
| `product-safety-board.warnings.get` | `psb.warnings.get` | read | not_implemented | - | One product safety warning. The dataset holds recall records only: no news releases or product safety warnings were collected, so there is nothing to list. |
| `product-safety-board.account.get` | `psb.account.get` | read | implemented | none | The active consumer: profile, alert preferences and record counts. The account and household are generated. |
| `product-safety-board.products.list` | `psb.products.list` | read | implemented | none | My Products: household products the consumer owns, with model, UPC, serial, purchase date, store, order reference, user and gift recipient. |
| `product-safety-board.products.get` | `psb.products.get` | read | implemented | product_id | One product in My Products. |
| `product-safety-board.products.check_recalls` | `psb.products.check_recalls` | read | not_implemented | - | Match My Products against the recalls visible at the current time. Recall matching is not built yet. |
| `product-safety-board.watchlist.list` | `psb.watchlist.list` | read | implemented | none | Watchlist entries (products, manufacturers and keywords). |
| `product-safety-board.saved.list` | `psb.saved.list` | read | implemented | none | Saved recalls with their current summaries. |
| `product-safety-board.reports.list` | `psb.reports.list` | read | implemented | none | Incident reports the consumer submitted. |
| `product-safety-board.reports.get` | `psb.reports.get` | read | implemented | report_id | One incident report. |
| `product-safety-board.claims.list` | `psb.claims.list` | read | implemented | none | Remedy claims (App-modeled; the real site hands consumers off to the recalling firm). |
| `product-safety-board.claims.get` | `psb.claims.get` | read | implemented | claim_id | One remedy claim (App-modeled). |
| `product-safety-board.alerts.list` | `psb.alerts.list` | read | implemented | unacknowledged_only? | Alert history, newest first. |
| `product-safety-board.subscriptions.list` | `psb.subscriptions.list` | read | implemented | none | Recall alert email subscriptions. |
| `product-safety-board.products.add` | `psb.products.add` | write | not_implemented | - | Add a product to My Products. Product writes are not built yet. |
| `product-safety-board.products.update` | `psb.products.update` | write | not_implemented | - | Update a product in My Products. Product writes are not built yet. |
| `product-safety-board.products.remove` | `psb.products.remove` | write | not_implemented | - | Remove a product from My Products. Product writes are not built yet. |
| `product-safety-board.products.register` | `psb.products.register` | write | not_implemented | - | Fill in a product registration card. Registration cards are not built yet. |
| `product-safety-board.products.mark_stop_use` | `psb.products.mark_stop_use` | write | not_implemented | - | Record that the household stopped using a product. Product writes are not built yet. |
| `product-safety-board.watchlist.add` | `psb.watchlist.add` | write | implemented | kind, value | Add a product, manufacturer or keyword to the watchlist. |
| `product-safety-board.watchlist.remove` | `psb.watchlist.remove` | write | implemented | entry_id | Remove a watchlist entry. |
| `product-safety-board.saved.add` | `psb.saved.add` | write | implemented | recall_id | Save a recall published at the current time. |
| `product-safety-board.saved.remove` | `psb.saved.remove` | write | implemented | recall_id | Remove a saved recall. |
| `product-safety-board.reports.submit` | `psb.reports.submit` | write | not_implemented | - | Submit an incident report about an unsafe product. Incident reports are not built yet. |
| `product-safety-board.reports.add_info` | `psb.reports.add_info` | write | not_implemented | - | Add information to an incident report. Incident reports are not built yet. |
| `product-safety-board.reports.withdraw` | `psb.reports.withdraw` | write | not_implemented | - | Withdraw an incident report. Incident reports are not built yet. |
| `product-safety-board.claims.create` | `psb.claims.create` | write | not_implemented | - | Create a remedy claim draft. Remedy claims are not built yet. |
| `product-safety-board.claims.submit` | `psb.claims.submit` | write | not_implemented | - | Submit a remedy claim. Remedy claims are not built yet. |
| `product-safety-board.claims.provide_info` | `psb.claims.provide_info` | write | not_implemented | - | Provide information a claim asked for. Remedy claims are not built yet. |
| `product-safety-board.claims.withdraw` | `psb.claims.withdraw` | write | not_implemented | - | Withdraw a remedy claim. Remedy claims are not built yet. |
| `product-safety-board.subscriptions.subscribe` | `psb.subscriptions.subscribe` | write | not_implemented | - | Subscribe to recall alert emails by category or keyword. Recall alert subscriptions are not built yet. |
| `product-safety-board.subscriptions.unsubscribe` | `psb.subscriptions.unsubscribe` | write | not_implemented | - | Unsubscribe from recall alert emails. Recall alert subscriptions are not built yet. |
| `product-safety-board.preferences.update` | `psb.preferences.update` | write | implemented | patch | Update alert preferences (recall_alerts, claim_updates, report_updates). |
| `product-safety-board.alerts.acknowledge` | `psb.alerts.acknowledge` | write | implemented | alert_id | Acknowledge an alert. |

## Events

The six proposal events (`psb.recall.publish`, `psb.recall.update`, `psb.recall.remedy_change`, `psb.news.publish`, `psb.report.status_change`, `psb.claim.status_change`) are declared in `schemas/events.schema.json` and `contribution/contribution.json` with status `declared`. None is implemented in this version; `env.apply_event` with any of them returns `not_implemented` and changes nothing.
