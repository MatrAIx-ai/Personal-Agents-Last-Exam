# Subscription Exit: account and cancellation evidence

Scope: [approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/118a5f0665b5c0c9d542a722b4ed73cf371be147/proposals/environment/subscription-exit.md), [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#pullrequestreview-6122125081), [policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b4c340d3981a0d0cf21ed8fef99ab320f659c07c/docs/submission-evidence.md). Echo Arbor has an independent fictional design. Attributed reference screenshots are review evidence only, not runtime assets or MIT-licensed code/data.

## Current reference pairs

| Workflow | Original product state | Echo Arbor browser |
| --- | --- | --- |
| Free account overview, never subscribed | [Authorized Spotify capture](reference/spotify-free-overview-2026-12-03.png) | [Current Free overview](implementation/21-free-overview-no-billing.png) |
| Free subscription management | [Authorized Spotify capture](reference/spotify-free-manage-2026-12-03.png) | [Current Free management](implementation/23-free-manage-no-billing.png) |
| Empty payment history, never subscribed | [Authorized Spotify capture](reference/spotify-free-payment-history-2026-12-12.jpg) | [Current empty payment history](implementation/22-free-empty-payment-history.png) |

See the [integrated report](layout/report/index.html) and [raw #319 score](layout/layout-compare.txt). All three matching pairs are captured. Official v9 scores two: its 12-text-box threshold leaves the original empty payment page unscored. The [supplemental empty-state comparison](layout/sparse-payment/report/index.html) applies a lower text-box threshold to both pages separately. Remaining steps are App-only evidence with the relevant original-account requirements listed in the report. Official Spotify Help is linked only as a source for workflow behavior.

## Reproduce current implementation

Images are full-page actual Chromium Headless Shell 158.0.8127.0 screenshots from the shared Web Host on main b4c340d3981a0d0cf21ed8fef99ab320f659c07c. Desktop: 1280×900, browser zone America/Los_Angeles. Mobile: 390×844, Asia/Shanghai. Both render account dates in UTC. Bound synthetic run subscription-browser uses named fictional holders and independent Agent/Infra clients. Set PALE_SCREENSHOTS=/tmp/subscription-proof and run node tests/browser.cjs. The validation archive carries exact candidate metadata and all 24 ordered PNGs plus browser-trace.json. All 24 PNGs are in this directory for immediate inspection.

| Order | Actual action and checked outcome |
| --- | --- |
| 01–02 | Open bound account and Manage subscription; plan, amount, next date, payment status and navigation without ID entry. |
| 03–05 | Cancel → compare lost benefits → choose optional reason → final confirm; no decision persisted before final click. |
| 06 | Keep plan and repeat same-time abandon; entitlement and receipt count unchanged. |
| 07–08 | Confirm a new cancellation, observe its Free switch date, and reload into persisted account and merged activity. |
| 09–10 | Review withdrawal and price; abandon a second-tab draft, resume original, confirm and see retained paid status. |
| 11–12 | Independent Agent update is visible when reopening Account; renewed-period cancellation takes effect at the next modeled boundary. |
| 13–13b | Exact boundary exposes Free, no upcoming bill or paid cancellation, and retained favourites. |
| 14 | Stale click is rejected with friendly guidance; Infra verifies no mutation; reset and replay. |
| 15–17 | Arbitrary-cutoff empty favourites, Student pricing and historical dated bills, newest-first saved dates. |
| 18–19 | Mobile plan and final confirmation fit; Keep plan abandons without changing access. |
| 20–22 | Read-only security route; clean Free overview and five member routes; empty payment history across navigation and reload. |

The [previous Qwen3-4B-Instruct-2507 model smoke tests](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#issuecomment-7235504194) ran against 6b1c138; no new model run is claimed. See [evaluation coverage](../evaluation/COVERAGE.md) and [reproduction commands](../VALIDATION.md). No external app, payment integration or real account is involved in these validation runs.

## December 2 review: routes, artwork and layout report

Addressed locally against [Chenngzz's GUI follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#issuecomment-7337782607), starting at the published head `41cc7042dfd6a68dcc39625ed599b79642b614f7`.

1. Account, Manage, Billing, Security, Activity and Favourites are distinct linkable pages. Benefits, optional feedback, confirmation and receipt have separate routed states. Refresh and browser navigation recover the exact open preview or persisted receipt through the existing Core read; a stale receipt/preview link after reset cannot bind to another Core epoch. Reopening a route cannot commit a decision. The plan card uses clearer title and billing hierarchy; Favourites uses deterministic per-track illustrations tied to the actual fictional records.
2. The finished interactive surface uses the existing 24-month sandbox dataset, plain HTML/JS and local artwork; no collected raw page or new third-party image was added. The optional reason is local to the current browser tab, scoped to the open preview, not submitted to Core. No payment/credential control is offered outside the approved subscription-exit scope.
3. The workflow index separates matched states from App-only evidence and explains the original-reference requirements. [Official #319 output](layout/report/index.html) records the browser measurement inputs and reference availability. [Layout reproduction and scope](layout/README.md) and raw candidate-browser facts are included.
4. [Ordered Chromium/Core record](interaction-trace.json) covers the complete link and click sequence, including direct links and reload for all six account pages, browser back/forward in the cancellation path, no duplicate decision on receipt reopen, and stale link rejection after a Core epoch change. The test also covers canceled drafts, renewed-period cancellation, withdrawal, independent Core updates, exact billing boundary, dataset loading, and mobile layout. Chrome also monitored console errors and failed HTTP responses; expected aborted requests during navigation are excluded. The App verifier and business/Core test details are in the accompanying validation output.

### Subscription state checks

The [interaction trace](interaction-trace.json) pairs browser actions with independent Core snapshots:

| Check | Observed evidence |
| --- | --- |
| Preview and optional reason (02–05) | One open draft; advancing through benefits, reason, and confirmation preserves its version and receipt count. |
| Keep plan (06) | Both drafts are recorded as abandoned. Paid access remains active and the receipt count stays at zero. |
| Schedule cancellation and reload (07–08) | One cancellation receipt; a reload preserves its version and contents. An independent Agent read returns the same receipt. |
| Withdraw the scheduled change (09–10) | Reviewing withdrawal leaves the schedule in place. Confirming withdrawal restores active paid status and adds exactly one withdrawal receipt. |
| Renewed-period boundary (12–13b) | The cancellation receipt points to March 1 at 00:00 UTC. At that instant, the account reads Free with no upcoming bill or paid cancellation action. The historical cancellation record is retained. |
| Stale confirmation and reset (14, 20) | The stale attempt leaves business state and revision identical. Reset starts a new Core epoch, and earlier links cannot act in that epoch. |

## Current dark account and subscription flow

The current evidence begins with [two measured signed-in Free states](layout/report/index.html), then covers the remaining workflow with fresh App screenshots and independent Core readbacks. The account, subscription, paid cancellation, receipt, withdrawal and account subpages share a dark centered column; none uses a left navigation rail. The overview links five groups to currently supported pages. Supplementary Help pages are not presented as product-page matches.

The optional reason stays in the current browser tab until the flow is completed; it does not persist to Core. This package uses fictional accounts and does not connect to Spotify, send feedback, modify any actual subscription or payment, or copy credential functionality. These scope notes are intentionally documented here rather than shown on product pages.
