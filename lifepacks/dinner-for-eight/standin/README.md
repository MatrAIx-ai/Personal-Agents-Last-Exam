# Local grocery stand-in for Task 644

This is a task-scoped synthetic adapter for the [#537 design](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/537) at 5dc1c0f5 and [#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37) at 01b43109. Neither proposal supplies a runnable App. The package builder installs this Core API 1.2 plugin under the temporary registry name `freshcart` and refuses to overwrite a registered App. Its version 1.0.0 is local. No upstream compatibility or Environment Track delivery is claimed.

| Proposed interface | Local MCP mapping and limits |
| --- | --- |
| account.get, account.update_preferences | Same suffixes under `freshcart.` for household defaults. No addresses, membership or payment selection. |
| cart.get, stores.windows | Saved baskets with open slots, one store, slot per basket, capacity and inclusive cutoff. No cart editor, list, promo, catalog search or buy-again. Original sold by pack. A separate single-item basket allows whole packs. |
| orders.preview, orders.confirm | Same suffixes. Slot selects basket. Hold until earlier of 15 minutes or cutoff. One household per seed. A fresh successful preview replaces that household’s live hold on the same slot. The old ID returns `preview_superseded` until expiry. Confirmed orders consume capacity individually. Fixed integer cents, seeded tax and delivery fees, no discounts, service fees or threshold engine. Commit represents sandbox authorization. No external cards, inventory feed or approval service. User authority is evaluated independently. |
| orders.list, orders.get | Same suffixes with explicit milestones, actual delivered time, original/current lines, receipt and separate credits. No GPS, automatic arrival offsets or seeded past orders. |
| orders.respond_substitution | Preview or apply approve/refund on one free line. No paid substitutions, fee increases or swap_sku. Unanswered offer follows the captured default at timeout. |
| orders.preview_change, orders.confirm_change | Free cancellation while scheduled. No modification, paid cancellation or incremental authorization. |
| orders.report_issue | No claim creation. Infra supplies a separate pending delivery-fee credit. |
| Lifecycle | Core version, request ID, reset, snapshot, event retry and virtual clock. Business-key replay within each operation returns original facts at the current Core version. Exact account/order/line events only. No deferred selectors, restock, promo, delay or session events. Late arrival uses a later delivered event. |
| Mail | The private controller stages order-linked notices through Mail's real `mail.deliver` event in the same local transaction. No outbound router, CloudEvents transport, Keelcard or remote delivery. |
| UI | Agent stdio MCP only. No storefront, GUI or reviewer renderer. |

The build installs [sample.md](sample.md) and the independent [breakfast fixture](sample.json) for standalone use. Household data enters only through the private task seed.

To replace, remove the build-time registration in the package builder, pin the new App and registry, map the workspace seed, controller events, tool names and verifier snapshot projection, then repeat the controls. Tests exercise the generated tools with the public Core. All fixtures and code are synthetic or derived from PALE's MIT templates under the repository license.
