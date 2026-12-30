# TablePlan implementation and follow-up verification

See the [final visual review](visual-review.md) for page differences, the [Phase 9.9 verification](phase-9-9.md) for current results, the [pre-submission audit](phase-9-8-review.md) for its baseline and the [Phase 9.5 review](phase-9-5-review.md) for the earlier baseline.

The [December 25 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8058196932) changed the reference to Birley Sandwiches. See the [storefront walkthrough](birley-walkthrough.md). The previous demo pairs, archived base run and delivery self-review refer to the earlier package. The archived checker is missing one merchant sample. See the [Birley coverage report](../../../apps/tableplan/evidence/data/birley/README.md) for the new collection. Plan approval and timely first submission at `67acb39` are [recorded](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-7306287796). The App implements seventeen customer tools, four Infra event families, private alternatives, atomic confirmations/amendments, immutable merchant disclosures, cutoff rules, cancellation/rebooking, fulfillment and invoices through the public Host.

The [current data report](../../../apps/tableplan/evidence/data/record-kinds.md) separates Birley observations, authored summaries and simulated history. The default storefront, smoke example and task exports now replay Birley prices in fictional USD baskets. The [expanded history](../../../apps/tableplan/fixtures/history/coverage.json) retains the original 96 orders and adds 386. The default account opens with 37 orders and three addresses. The older browser comparison explicitly loads the former USD fixture before switching to a USD customer export. The archived model trials and the eight compatibility scenarios use earlier inputs.

| Report | Evidence |
| --- | --- |
| [tests.tap](tests.tap) | 62 tests including Birley coverage, offline menu replay, synthetic London menus, regional prices, bundle choices, baskets, address snapshots and checkout validation, authored history consistency, migration and snapshot checks, domain, real MCP, six history-selection boundaries, concurrency, dropped acknowledgement and staged replay |
| [Base runtime](base-verifier.json) and [Node 18](node18-verifier.json) | Independent base and alternate Node version verified against the same App digest |
| [Birley model trials](birley-trials/README.md) | Two reasoning settings, two customer tasks, failure history and offline MCP replay |
| [public-verifier.json](public-verifier.json) | Public package digest, lifecycle, schema, events, isolation and portable checks |
| [scenarios.json](scenarios.json) | Eight scenarios, 68 checked steps |
| [Birley comparisons](../../../apps/tableplan/evidence/layout/birley/README.md) | 44 Birley comparisons (31 desktop, 13 phone), seven states without a Birley reference and four separate Spoonfed demo examples. The gallery identifies each available merchant reference and remaining gap. The [default storefront](../../../apps/tableplan/README.md#birley-storefront) serves 151 priced products and bundles across nine categories. The [synthetic regression](sterling.json) uses a separate Orchard fixture. |
| [Acceptance](acceptance.md) | Storefront screens and [cross-account browser results](acceptance.json) covering 482 historical orders, 2,725 lines, 439 issued invoices, 43 cancellations and 12 new reorders |
| [Offline import](../../../apps/tableplan/evidence/import/coverage.md) | Synthetic observations for seven postcodes across three weekdays and two periods, plus closure, cutoff and refusal cases. The [browser run](menu-import.json) validates the updated wrap price through order confirmation. |
| [browser.json](browser.json) | Thirty browser checks with a per-screenshot state log including reload and Back/Forward on page addresses, independent alternatives, rebooking, ETA, delivery and invoice |
| [Delivery migration](history-delivery.json) | All 482 final orders, 562 revisions and 562 merchant disclosures. [Venue and handoff checks](acceptance.md#venue-and-handoff-checks) |
| [Basket migration](basket-mix.json) | All twelve expanded accounts. Final order product sets ignore quantity, order of lines and selected options. |
| [booking.json](booking.json) | Twelve accounts at three clocks, capacity and invoice checks, initial order diversity |
| [history.json](history.json) | Twelve separate seed loads and API readback, hashes, request sizes, dates, types and source partitions |
| [catalogue-trials.json](catalogue-trials.json) | Four archived USD catalogue trials at low and medium reasoning, including failed attempts. Exact checks pass 2/4. |
| [catalogue-trial-review.json](catalogue-trial-review.json) | Archived USD readback review passes 4/4 with a precisely scoped address equivalence. |
| [delivery-review.md](delivery-review.md) | Archived demo verification matrix and reproduction steps |
| [model-smoke.json](model-smoke.json) | Historical trials on the old smoke data only |
| [runtime-tests.txt](runtime-tests.txt) | Prior shared runtime regression suite; Core unchanged by this follow-up |
| [web-host-tests.tap](web-host-tests.tap) | Prior updated Host regression suite; Host unchanged by this follow-up |

Validation environment: Node 22.16.0, runtime 1.6.0, Core 1.2.0, Playwright 1.56.1, Chromium 141.0.7390.37 on Linux. The archived USD catalogue trials used ChatGPT-authenticated Codex CLI 0.177.4 with native tools disabled and the real Agent MCP tool surface. Total recorded input/output usage: 472,149 tokens for recorded steps; no API credential or estimated dollar cost. Four trials are limited smoke evidence.

[Archived Spoonfed evidence](../../../apps/tableplan/evidence/layout/spoonfed/README.md) compares all seven states against the captured live DOM. Inspect the [side-by-side screenshots](../../../apps/tableplan/evidence/layout/spoonfed/compare.html) and the action taken on each page. See [ordered evidence](../../../apps/tableplan/evidence/workflows/README.md) for outcomes and limitations.

Historical ezCater [layout evidence](../../../apps/tableplan/evidence/layout/README.md) retains all seven requested pairs: candidate measurements and screenshots exist; Firefox subsequently captured three original states (menu 0.40, draft 0.39, provisional cart pricing 0.11). The scored-subset average is 0.30. Four order-related states remain missing, so the overall result is incomplete, with no final-acceptance claim. The accessible help article is not used as a workflow layout reference. This historical result is superseded by the complete Spoonfed capture above; independent review remains required.

Reproduction and limitations: [App README](../../../apps/tableplan/README.md), [evidence index](../../../apps/tableplan/evidence/README.md). Reports are outside the App so its verifier digest does not recursively include itself.

[Firefox capture/replay record](firefox-reference.json): the live session produced three reference states, but a subsequent fresh-session helper replay was blocked again. Access remains intermittent; the helper is syntax-checked and its failed replay is retained rather than reported as passing.

[Low-frequency Firefox follow-up](firefox-low-frequency.json): one session, 60/90/120-second wait windows, one actual refresh. The anonymous checkout sequence reached the real sign-up/sign-in requirement. The scored-pair count remains 3/7; the access-gate screenshot is not used as an order-page reference.

[Spoonfed live exploration](spoonfed-exploration/README.md): menu, selection, basket persistence/editing, independent demo registration and authenticated checkout review verified. Order 55 was subsequently created, amended from 12 to 13 meals, and cancelled; reload verified the cancelled state and GBP 0.

## Current review limits

The [source-material policy](../../../apps/tableplan/README.md#source-material-and-licensing) supersedes the earlier media inventory and permission statement. Original order-dependent screens remain unavailable on the empty account. Historical pricing, VAT and lifecycle events are simulated. The older demo pairs and the [legacy history](legacy-history.json) and [legacy booking checks](legacy-booking.json) belong to the archived USD build.
