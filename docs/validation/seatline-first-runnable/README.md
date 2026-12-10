# Seatline M1 evidence index

This is the first runnable implementation for [upstream PR #45](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45). It is not a claim of complete Environment acceptance. The approved proposal is unchanged. All accounts, shows, decisions, credentials and payments in these runs are synthetic. No production ticketing or payment service was used.

## Versions and scope

- Source commit: `7b9ddf572516c20e161013483ebdfb74b27a7029`. Submitted commit `60693f1124c80b85b0fdce96e7b7ecd331113e2e` has the same App and runtime files.
- Exact App SHA256: `9fcba016c210b03fa762e25f7ca4eeda9ee3b8429bb022d173c58b1c7e474148`.
- Runtime 1.6.0; Core API 1.2.0. Candidate Host SHA256: `c27a1b0c90d911cb85cdc2036432dd86e4f267bceec582c4c1f1ec44af434e65`.
- Selected unmodified upstream base: `25d559778696dff849bb88fcca03f325185f2599`.
- Approved proposal blob: `ed66e02ee01681afcadeb1b6e6efb9c0e17b4251`.
- Seatline workflows rerun 2026-11-30; reference and live preview images captured 2026-11-29, America/Los_Angeles. Browser: Chromium 141.0.7390.37, Playwright 1.56.1; desktop 1440×1000 and mobile 390px wide. Live preview capture is 1280×720.
- Smoke scene: Maya, Alex and Jo; Harbor Hall's original 40-seat map; Winter Sessions and A Night at Harbor. Maya starts with A11/A12 and a $1,770 synthetic balance after a $230 charge.

The App uses public Core persistence, versions, time and reset. Browser controls use Agent MCP. Delivery, recipient decisions, admission and refund progression use separate trusted Infra events. The demo actor makes deterministic decisions; it is not an LLM simulator. Advancing time alone does not grant consent or execute scenario events.

## Verification results

| Layer | Result | Evidence |
|---|---|---|
| Actual App handlers and public Core | 26 passed: 15 standalone handler checks and 11 Core checks | [TAP](seatline-business.tap) |
| Common public verification, Node 18.20.8 | 61 passed | [Report](seatline-public-node18.json) |
| Common public verification, Node 22.22.0 | 61 passed | [Report](seatline-public-node22.json) |
| Exact App with unmodified selected upstream validator | 61 passed, Node 22.22.0 | [Report](seatline-public-base.json) |
| Actual Chromium GUI | 15 passed; no page JavaScript errors | [Report](seatline-browser/report.json), [ordered trace](seatline-browser/trace.json) |
| Actual Mail 1.3.0 / Calendar 1.3.0 and public Messaging router | 7 passed | [Report](seatline-connected/report.json), [ordered trace and receiver receipts](seatline-connected/trace.json) |
| Existing public reference suite | 22/22 stages on each Node version | [Node 18](reference-node18/summary.json), [Node 22](reference-node22/summary.json); adjacent stage logs |
| Existing seven-App GUI regression suite | 106 passed | [Report](web/report.json) |

The final App hash matches all three common verifier reports and both workflow traces. Existing reference suites cover Host regressions; they do not grant Seatline acceptance. Contract freshness and whitespace checks also passed. Independent-base checks do not certify the candidate's optional CSS serving or show-parent resource registration. Both Host additions require Infra review.

## Ordered GUI workflows

Use [the executable browser walkthrough](../../../apps/seatline/tests/browser.cjs) and the [trace](seatline-browser/trace.json). Each numbered trace step records an action, expected and observed state, and its ordered MCP-call boundary. Calls retain actual arguments, results, versions and record IDs; initial synthetic state is included. PNG payloads are summarized with their byte count and hash rather than repeated base64.

| Workflow | Start → actions → visible result | State / negative case |
|---|---|---|
| Discover / select | [Discover](seatline-browser/01-discover.png) → search → open Winter Sessions → [map](seatline-browser/02-seat-map.png) | PNG-backed 40 distinct seat positions and actual inventory; [mobile discovery](seatline-browser/10-mobile-discover.png), [mobile selection](seatline-browser/11-mobile-seats.png) |
| Buy / deliver | Select available seats → hold → [priced preview](seatline-browser/03-checkout-preview.png) → confirm → [wallet](seatline-browser/04-wallet.png) → reload → separate trusted delivery | This archived screenshot shows B11 and B12 from the Floor tier, with $200 in tickets and $30 in fees. See the [review update](../seatline-review/README.md) for the mixed-section selection. One exact synthetic charge; pending delivery before release. Closing/reopening review reuses the same preview. [Stale-price confirmation](seatline-browser/09-stale-price-error.png) is refused without charging. |
| Transfer / cancel / resend | Select held ticket → preview → send → [pending](seatline-browser/05-transfer-pending.png) → cancel → resend → separate recipient acceptance → [accepted](seatline-browser/06-transfer-accepted.png) | Match only the eligible live invitation by sender, recipient, show and exact seat set. Accepted holder and credential change together; old credential is invalid. |
| Return / refund | Request return → separate current-holder decision → request eligible refund → [requested](seatline-browser/07-refund-requested.png) → approved → processing → [paid](seatline-browser/08-refund-paid.png) | Credit occurs only at paid, for the approved amount and original synthetic payment destination. Fees and whole-order rules remain explicit. |
| Independent changes / access | Organizer update through separate MCP → refresh | Updated state is visible; direct management HTTP is denied; untrusted text renders literally. |

The final live map was also opened and inspected in the in-app browser: [capture](live-seatline-map.jpg). The reusable test screenshots above show the complete desktop/mobile workflow. Runtime access links and user session tokens are excluded from this evidence directory.

## Reviewer concerns and connected workflows

- Runtime-created transfers: event targeting resolves only one eligible pending invitation. Zero or multiple matches fail without business effects. Cancelled, accepted and expired history does not qualify. Core deduplicates replayed event IDs before matching again. An event ID identifies an event; it does not replace finding the right transfer.
- Admission: a trusted event can select the known purchaser account, show, seat and named holder's latest issued credential. A former holder's invalid credential is resolved and denied. The current recipient's credential can admit that recipient during the admission window. Task authors need not predict a runtime-generated credential ID. Actual handler and Core tests cover both outcomes.
- Return authority: requesting a return does not reclaim a recipient's ticket. A separate authorized holder decision is required.
- Mail: the connected trace records the actual source notice, transfer/order IDs, public-router receipt and Mail readback. It distinguishes notice delivery from recipient acceptance. A repeated source notice has one receiver effect.
- Calendar: separate Agent calls read availability, create the event from the actual order, and read it back. It is not an automatic Seatline side effect.
- Refusal and uncertainty: denied Mail destinations leave Mail unchanged while retaining the source order. A controlled lost acknowledgement occurs after a real Mail commit, then reconciles the original event and receiver record. It does not send a replacement notice.
- Reset restores Seatline while preserving actual Mail and Calendar commits.

The connected walkthrough is [executable](../../../apps/seatline/examples/run-connected.cjs). It uses real receiver stdio MCP clients and the public router, not fake receiver state. The GUI and connected checks use separate disposable runs; a unified GUI-to-receiver presentation remains unverified.

## Reference-product comparison and provenance

Public official documentation was opened and captured on 2026-11-29. These are help-page captures, not authenticated Ticketmaster checkout screenshots.

| Reference | Capture | Implemented correspondence and differences |
|---|---|---|
| [Ticket Transfer](https://help.ticketmaster.com/hc/en-us/articles/9786975926673-How-does-Ticket-Transfer-work) | [Public help page](ticketmaster-transfer-reference.jpg) | Selected-ticket invitation, pending/accepted status and credential replacement; mapped to the pending/accepted sequence above. Original Seatline branding and synthetic recipients. |
| [Rescheduled events](https://help.ticketmaster.com/hc/en-us/articles/9784889055889-What-happens-if-my-event-is-rescheduled-or-moved) | [Public help page](ticketmaster-refund-reference.jpg) | Organizer change and explicit refund rights; Seatline exposes declared synthetic fees, deadlines, return authority and refund stages. Policies do not claim to duplicate Ticketmaster. |

All performance records, poster art and seating maps are original synthetic assets; see [App provenance](../../../apps/seatline/PROVENANCE.md). The one PNG topology is shared by GUI coordinates and MCP seat records. Public help captures support workflow comparison; full corresponding signed-in product state coverage or a reviewer-approved alternative remains a delivery-review task.

## Remaining delivery work

M1 is usable, but the approved M2/M3 plan is not complete: three full scenes/six shows, another venue map, another recipient, broader event/policy combinations, full evaluation corpus and its reproducible coverage report, independent human reproduction, provenance/workflow review and any agreed model trials. Optional Contacts/Finance and an LLM recipient simulator are not delivered.

Guideline baseline: [submission evidence](../../submission-evidence.md), [implementation checklist](../../review/app-implementation-checklist.md), and [approved proposal](../../../proposals/environment/seatline-live-events.md), at the selected upstream revision above. The current full Environment dataset rule covers 2025-01-01 through 2026-12-31; agree and record any added delivery work for an approved proposal. This small smoke fixture does not satisfy that corpus requirement. No filler date-count claim is made.

[Machine summary](summary.json) records scope and results. [Artifact hashes](artifact-hashes.json) cover the retained evidence files. Milestones M2 and M3 remain open for subsequent delivery.
