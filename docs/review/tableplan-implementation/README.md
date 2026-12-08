# TablePlan implementation and follow-up verification

The primary reference is Spoonfed's public Catering Demo Site; the business scope is unchanged from the approved proposal. The App implements thirteen customer tools, four Infra event families, private alternatives, atomic confirmations/amendments, immutable merchant disclosures, cutoff rules, cancellation/rebooking, fulfillment and invoices through the public Host.

The follow-up adds real service-fact provenance, past-only history selection and staged event exports, eight reusable scenarios, true lost-response and concurrent-process tests, expanded browser evidence, and four model-policy trials. All menu offers and customer activity remain synthetic. The three real-source facts are public menu facts from the Spoonfed demo Lunch menu, first observed on December 2, 2026; they do not provide historical real-customer coverage. They replaced three ezCater service facts on December 8, 2026. `tests.tap`, `public-verifier.json`, `scenarios.json`, `browser.json` and `history.json` were re-run after that change; `model-smoke.json` was not and still records the facts loaded at the time of its run.

| Report | Evidence |
| --- | --- |
| [tests.tap](tests.tap) | 17 tests: domain, real MCP, six history-selection boundaries, concurrency, dropped acknowledgement and staged replay |
| [public-verifier.json](public-verifier.json) | Public package digest, lifecycle, schema, events, isolation and portable checks |
| [scenarios.json](scenarios.json) | Eight scenarios, 68 checked steps |
| [browser.json](browser.json) | Seventeen real browser checks including reload and Back/Forward on page addresses, independent alternatives, rebooking, ETA, delivery and invoice |
| [history.json](history.json) | Twelve separate seed loads and API readback, hashes, request sizes, dates, types and source partitions |
| [model-smoke.json](model-smoke.json) | Four successful gpt-6-astra low/medium ordinary/changed-cutoff trials; complete tool traces, failed attempts and token usage |
| [runtime-tests.txt](runtime-tests.txt) | Prior shared runtime regression suite; Core unchanged by this follow-up |
| [web-host-tests.tap](web-host-tests.tap) | Prior updated Host regression suite; Host unchanged by this follow-up |

Validation environment: Node 22.16.0, runtime 1.6.0, Core 1.2.0, Playwright 1.56.1, Chromium 141.0.7390.37 on Linux. Model trials use ChatGPT-authenticated Codex CLI 0.163.0 with native tools disabled and the real Agent MCP tool surface. Total recorded input/output usage: 497,786 tokens; no API credential or estimated dollar cost. Four trials are limited smoke evidence.

[Active Spoonfed evidence](../../../apps/tableplan/evidence/layout/spoonfed/README.md) now has 7/7 measured pairs, averaging 0.78 (PASS against 0.50), up from the 0.18 baseline and 0.63 before the December 8 GUI pass (pictures, page addresses, customer wording for dates and order numbers, no Refresh/Updated bar, a fuller order-list row, and distinct ingredients and preparation options for each of the six packages). The complete demo create/edit/cancel lifecycle is verified. The adapted GUI and expanded mobile checks have fresh browser evidence and package verification; menu and draft now score 0.90 and 0.61 respectively. Model/scenario/history reports retain their earlier domain-code checkpoint; this iteration changes GUI presentation and list cancellation access, not domain logic.

Historical ezCater [layout evidence](../../../apps/tableplan/evidence/layout/README.md) retains all seven requested pairs: candidate measurements and screenshots exist; Firefox subsequently captured three original states (menu 0.40, draft 0.39, provisional cart pricing 0.11). The scored-subset average is 0.30. Four order-related states remain missing, so the overall result is incomplete, with no final-acceptance claim. The accessible help article is not used as a workflow layout reference. This historical result is superseded by the complete Spoonfed capture above; independent review remains required.

Reproduction and limitations: [App README](../../../apps/tableplan/README.md), [evidence index](../../../apps/tableplan/evidence/README.md). Reports are outside the App so its verifier digest does not recursively include itself.

[Firefox capture/replay record](firefox-reference.json): the live session produced three reference states, but a subsequent fresh-session helper replay was blocked again. Access remains intermittent; the helper is syntax-checked and its failed replay is retained rather than reported as passing.

[Low-frequency Firefox follow-up](firefox-low-frequency.json): one session, 60/90/120-second wait windows, one actual refresh. The anonymous checkout sequence reached the real sign-up/sign-in requirement. The scored-pair count remains 3/7; the access-gate screenshot is not used as an order-page reference.

[Spoonfed live exploration](spoonfed-exploration/README.md): menu, selection, basket persistence/editing, independent demo registration and authenticated checkout review verified. Order 55 was subsequently created, amended from 12 to 13 meals, and cancelled; reload verified the cancelled state and GBP 0.

## Remaining GUI work closed out

The follow-up replaces the six expanded menu cards with package navigation and one expandable package, and replaces the modal draft editor with inline configuration. Three additional browser assertions cover package selection/collapse without writes, retained input and updated minimum guests on package changes, and returning from candidate editing without changing its saved revision. Existing stale-form, same-order amendment, cancellation/rebooking, delivery/invoice and mobile checks still pass. No domain rules or original-reference facts were changed.

Reviewer discussion was reread during this follow-up. The plan approval is recorded for `5977c2e` (not final implementation acceptance). The three clarification requests were answered in the existing PR comment: distinction from Plateway's cart/fulfillment model; `draft.save` creates an occasion when its ID is omitted; and isolated per-customer seeds are loaded/read back separately rather than as a single aggregate request. Implementation evidence remains the domain/MCP tests, history loader/report and GUI sequence linked above. Source suitability, simplified guarantees/cancellation and the final scope remain reviewer judgments; this report does not self-approve them.
