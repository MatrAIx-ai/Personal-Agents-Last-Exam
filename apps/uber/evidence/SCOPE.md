# First-release scope differences

This checklist compares the **proposal in the PR, with no approval recorded**, against the local Uber 0.7.0 implementation. It supports first-release review preparation; it is neither scope approval nor final acceptance.

## Comparison baseline

- Proposal: [PR #476](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476), commit `3e79b8f9f9be8e7c327ce122f1c4eff9419ab726`; [pinned original](https://github.com/FanFan2021/Personal-Agents-Last-Exam/blob/3e79b8f9f9be8e7c327ce122f1c4eff9419ab726/proposals/environment/uber.md). The [baseline directory](baseline/) preserves a copy and retrieval metadata.
- At the recorded check, the PR was open with one commit and one changed file. No comments/reviews or `/approve-plan` record were returned. This does not establish an approved scope or a delivery deadline.
- Local implementation: App 0.7.0 / Core 1.2.0 / public runtime 1.6.0; committed code independently bound in [COMMIT_BINDING.json](COMMIT_BINDING.json) and identified by the [current source manifest](runs/2026-12-14-review/source-manifest.json) and content hashes.
- Delivery-rule baseline: [CONTRIBUTING](../../../CONTRIBUTING.md), [submission evidence contract](../../../docs/submission-evidence.md), and [implementation checklist](../../../docs/review/app-implementation-checklist.md) at public base `40393ae0b3678ed39435542f184b6b4c48c08ea4`.
- User-requested scope: retain Chicago and add New York, Los Angeles, San Francisco and Seattle. Each is a bounded city pilot with 50–100 places and the same four scenarios; this does not expand to full-city or intercity service. There are 296 active places and 17,332 directed routes in total.

## Requirement comparison

| Proposal commitment / user agreement | Actual 0.7.0 behavior | Difference status | First-release treatment and evidence |
| --- | --- | --- | --- |
| Select pickup and destination | Search and explicitly select from 50–68 places in the current city; arbitrary addresses are not accepted | Implemented within the agreed pilot | Place/route checks and pilot unknown-destination error path; map coordinates remain provisional |
| Compare ride types and available options | Four selectable options with persisted product-specific quotes and exact settlement: UberX, Comfort, UberXL, Black | Implemented subset | Fixed synthetic multipliers and shared supply/ETA; specialized products from the public list are absent. See [web comparison](references/README.md) and [pricing](../PRICING.md) |
| Choose using party size, preferences, budget, and arrival constraints | GUI/MCP enforce passenger count, upfront fare budget, supported product preference and estimated arrival deadline, rechecked at confirmation | Implemented supported constraints | [Rules](../REQUIREMENTS.md); no live-traffic guarantee, accessibility preference or quiet-mode constraint |
| Fare and pickup-time estimates | Backend fare components rounded separately to cents; simulated pickup ETA fixed at 180 seconds | Simplified implementation | [Pricing rules](../PRICING.md); quote, total, receipt, and cancellation checks; not current Uber pricing or live ETA |
| Booking and status tracking | Reservations begin scheduled; immediate rides begin requested → matched → arriving → arrived → in_progress → completed | Implemented | [Five-city × four-scenario matrix](MATRIX.md): actual launcher/automatic driver, browser actions, independent MCP records, and identical reset replay |
| Unavailable supply and retry | unavailable when supply is absent, without a charge; new quote/trip after supply returns | Implemented | `unavailable-retry`, with separate captures for both attempts and one final receipt |
| Expired / changed quotes | Expiration rejected; version conflicts never silently overwrite; accepted quotes are not repriced after simulated delays | Partially implemented | Expiration/conflict checks exist; dynamic and peak-period repricing are absent, so not all changed-quote cases are covered |
| Rider cancellation and charge confirmation | Free boundary, charged cancellation, and reconfirmation after stale confirmation | Implemented | `free-cancellation` / `paid-cancellation`, 0 / 500 cents, with stale-confirmation error capture |
| Reservations | City-local selection, 30-minute–30-day quote window, due-time dispatch, explicit 60-minute cancellation boundary | Implemented simulation | [Rules and limitations](../BOOKING.md), [five-city booking checks](runs/2026-12-14-review/artifacts/booking/report.json). One unfinished order per account; no recurring reservations or on-time guarantee |
| Guest riders | Name/phone on quote, order and receipt; current account ownership and billing; combined with reservations | Implemented simulation | Five-city browser/MCP/reset checks; no SMS, contacts, or recipient account |
| Driver cancellation | Infra driver_cancelled transition from assigned pre-start states; zero-charge receipt and explicit retry | Implemented simulation | [Rules and five-city checks](../REQUIREMENTS.md); no automatic rematching or no-show fees |
| Trip history and receipt retrieval | Independent city history seeds, each with 336 trips, 336 quotes, and 312 receipts; month/status/search queries, pagination, persistence, cutoff import, and reset | Implemented | Real MCP and browser checks cover historical receipt retrieval, new-trip completion, and restoration of the imported baseline |
| Evaluation history from 2025-01-01 through 2026-12-31 | Deterministic synthetic activity across all 24 months, record provenance, exact runtime counts, monthly/source report, and import/retrieval evidence | **Technical implementation complete; reference/realism acceptance pending** | A November 2026 public product-context anchor is recorded; its adequacy and human provenance/realism review remain outstanding. See [history delivery status](HISTORICAL_DATA.md) |
| Shared GUI/MCP state and separate Infra | Both interfaces share operations; administration tools are not exposed to the agent | Implemented | MCP checks after browser writes, reloads, independent Infra events, and rejected direct admin requests |
| Reset, idempotency, concurrency, and time | Virtual clock; consistent replay; duplicate requests/events do not duplicate charges; stale-version writes rejected | Implemented | Separate business, MCP, and public runtime evidence |
| Original-product references and workflow comparison | Ten original public web captures and an explicit page/interaction comparison; implemented desktop/mobile changes and additional navigation/export checks | **Partially complete** | [Comparison matrix and gallery](references/README.md). Authenticated trip/cancellation/receipt references remain unavailable; local tests cannot certify their fidelity |
| Independent startup and reproduction | Fixed baseline, empty dependency caches, two runtime directories, and fresh state | Actual results recorded separately | [Clean reproduction](CLEAN_ROOM.md); shares the host OS and does not rebuild the raw road graph |
| Calendar/Mail integrations, real payments/dispatch, airports, driver UI | Not implemented | Originally excluded or future scope | Do not present as delivered; no added dependency is needed for the four scenarios |

## Geographic evidence limits

All 296 active places retain `source_bookable=false`, `simulation_enabled=true`, and provisional endpoint status. In Chicago, five endpoints were revised and seven places quarantined. The four new cities add 228 active endpoints after 12 candidates were quarantined. Their automated geometric checks do not establish venue identity or legal stopping permission; [city manifests and limits](../data/cities/README.md) track them separately. Some hospitals, shopping centers, and stations still lack established entrance or stopping connections. The [revision review](../data/chicago-pilot/revisions/2026-12-14/REVIEW.md) documents the individual evidence.

A first release may propose explicitly labeled simulation points, subject to reviewer acceptance. Do not claim that all entrances were surveyed, all curbs permit stopping, or the points are official Uber pickup locations. If real stopping coordinates are required, further verification or a smaller place set is necessary.

## Submission readiness versus final acceptance

1. **First-release review preparation:** the runnable core, fixtures/reset, four scenarios, reproduction material, scope comparison, and stable evidence files exist. The code is committed and evidence is prepared for the same PR. Formal lifecycle submission awaits plan approval.
2. **Full Environment acceptance:** passing technical checks alone does not establish completion. Specialized ride types and unsupported rider preferences remain outside the updated proposal; supported constraints and driver cancellation are implemented; historical anchor adequacy, dataset realism review, original-product GUI comparison, and human acceptance remain outstanding.
3. **A separate Task/LifePack is not a first-release prerequisite.** The four scenarios validate the environment; they are not model-agent evaluation scores.

## Governing documents

- [Contribution workflow](../../../CONTRIBUTING.md)
- [Submission evidence contract](../../../docs/submission-evidence.md)
- [Implementation review checklist](../../../docs/review/app-implementation-checklist.md)

Owner: @FanFan2021 for implementation, data, and evidence; reviewer/maintainer for approved scope and final acceptance. Updated scope and alternative-evidence decisions are requested in the PR body; lifecycle commands await actual plan approval. No deferral has been approved on the reviewer's behalf.

The [revised proposal](../../../proposals/environment/uber.md) and [explicit review decisions](REVIEW_REQUESTS.md) supersede stale local descriptions; no approval is claimed.
