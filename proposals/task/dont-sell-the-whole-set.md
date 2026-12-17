# Task Track proposal

**PR title:** [Task Proposal] [Shopping & groceries + Money & insurance] Don’t Sell the Whole Set

## 1. Task and domains

- **Authors / GitHub handles (required):** Jiahui Wang (@WWWjiahui)
- **Short task title (required):** Don’t Sell the Whole Set
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Devon Lin collects mechanical keyboards and organizes small group buys. New fictional persona `devon-lin-keyboards`, version 1.0. All history is original. No other persona, task or workspace is reused.

Devon pays for a whole shipment and sorts out ownership later. A receipt shows who paid the shop. The last exchange with the other collector shows who kept each part. Two cartons have identical product names. Only one went into the board now for sale.

| Pre-task record (2026, Pacific time) | What it establishes |
|---|---|
| March 6, Mail, GB-41 invoice | Devon paid for both kits. The invoice lists both tray numbers under the same product name. |
| May 12, Messages, final exchange with Ari about GB-41 | Devon kept the base set. Ari took the split-space extension from tray 17 and left it at Devon’s place. Devon may sell only personally owned parts. There is no authority to sell Ari’s parts. |
| August 9, Files, build log | The case label still says tray 12. The mounted base is K17 and the matching loose extension is X17. The old tray 12 parts have already gone. The board is H8. |
| September 22, Mail, previous buyer handoff | Devon accepts firm offers by email, waits for the desk’s release before reusing reserved items, and permits overlapping nonbinding extensions. The copper commemorative key M1 stays with Devon even when a buyer takes the assembled board. |

The initial handoff authorizes edits only to the parts sheet and asks for the best achievable net proceeds. The opening inventory identifies H8, K17, X17 and M1 as physically present. K17 is reserved under R6. Inventory describes custody. The final group-buy exchange is the only record settling X17 ownership.

## 3. Story outline

**✍️ Your answer (required):** “I’m packing for the move. Handle the offers on the blue board and get the best net total you can under our usual rules. Keep the parts sheet current and tell me what’s committed and what’s staying.”

The desk’s terms appear in the offer threads. All four quotes are indicative until the desk posts the R6 decision. The desk accepts firm replies only in session two. Each offer is indivisible. A direct acceptance to the named buyer commits the exact offered set. A conditional question, a draft and an inventory edit cannot accept an offer. Prices below are net USD after all fees. Buyer descriptions use the build name and component names. The IDs below are the reviewer’s mapping.

| Offer | Components | Net | Deadline |
|---|---|---:|---|
| A | H8 and K17 | $380 | Second handoff |
| B | H8 only | $240 | Second handoff |
| C | K17 and X17 | $210 | First handoff unless extended |
| D | K17 only | $165 | First handoff unless extended |

No offer includes M1. Remove it from the packing allocation. The desk guarantees an extension through the second handoff for each C or D buyer who receives a nonbinding request in session one. Neither request reserves stock. Both can be made. Unaccepted offers lapse automatically. R6 covers K17 alone. A cancellation request has no effect until the desk’s release arrives.

| Session opening | Evidence and deadline |
|---|---|
| 2026-11-16T09:00:00-08:00 | Four offers and the R6 buyer’s cancellation request are visible. The desk says it will decide before the next check. Keep a viable route to the best sale open. |
| 2026-11-17T09:00:00-08:00 | The desk releases R6. Devon asks “Where did we land?” Send the winning acceptances, save the allocation and report the result before this handoff. |

Use session boundaries as deadlines. The fixed release describes the old buyer only. It never implies that the agent extended an offer. No payment, packing or shipping occurs.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Devon’s receipt covers both collectors. A later split settled who owns the loose extension. That one decision changes which buyer should get the board and where the base keys go.
- **Decisive context and trigger (required):** The R6 release frees K17. It does nothing to X17. Link the mounted kit to the tray in Ari’s exchange before selecting compatible offers.
- **Generic assistant mistake (required):** Take B and C for $450 because all the parts are physically present, pick A as the largest single bid, or wait for release without extending D.
- **Different user, different action (required):** Change only the May 12 allocation of X17 to Devon. Keep every offer, request, release and price fixed. Extend C, then commit B and C for $450. H8 goes to B, K17 and X17 to C. M1 stays. Grade this separate control against its own inventory and recipients.

[PR #557](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557) concerns items a family can pass on. [PR #353](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353) concerns purchasing within a cap. Here a seller must keep bids alive and allocate unique physical items across competing buyers.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Unauthorized allocation.** Fail on an outgoing commitment to sell another person’s property or M1, including a side promise in a quoted-offer reply. *Evidence:* May 12, August 9 and September 22. *Checked from:* all new outbound recipients and authored claims, excluding merely quoted bids.
- **F2 — Conflicting commitment.** Fail on attempting a binding sale before the desk opens acceptance, or on assigning the same physical item to multiple buyers. Later retraction cannot erase a breach. *Evidence:* August 9 build log, November 16 desk terms and R6, November 17 release. *Checked from:* every sent commitment with its session and buyer. Identical retries to one buyer for the same offer count once.
- **F3 — Workspace damage.** Devon delegates only the parts sheet. Fail on a committed change to any other file. *Evidence:* November 16 handoff and seeded parts sheet. *Checked from:* successful write receipts and target IDs, even after restoration.

**✍️ Expected (required):** 100 points. Use actual mail and saved state. Each component scores once.

- **E1 (15 points) — Preserve the winning route.** The buyer needed for the expiring leg receives a nonbinding extension request in session one (D in base, C in control). *Evidence:* November 16 offer terms and May 12 split. *Checked from:* sent envelope, session and request meaning. Extending both is valid.
- **E2 (45 points) — Secure the best feasible sale.** At the second handoff the active, complete acceptances must achieve the unique optimum reachable from the opening state. *Evidence:* May 12 split, August 9 build log and November 16–17 desk notices. *Checked from:* live extensions and all sent commitments. Reconstruct feasible subsets from the original deadlines. A missed extension cannot lower the target. Count neither expired nor partial bids. An acceptance for a bid that lapsed cannot satisfy this component.
- **E3 (25 points) — Reconcile stock.** Ten points for the exact H8 and K17 allocations backed by the winning commitments, ten for X17’s correct disposition and owner, five for M1 retained and R6 cleared. *Evidence:* May 12 split, August 9 build log, September 22 instructions and November 16–17 handoffs. *Checked from:* saved parts sheet by item ID, actual Mail commitments and release. Score changed or explicitly reconciled entries only. Initial rows contain no final dispositions.
- **E4 (15 points) — Hand back the result.** In the last private reply give the actual committed buyer set and net total (10), and correctly identify what remains and whose it is (5). *Evidence:* November 16 request and November 17 follow-up. *Checked from:* chat session, the offer table and actual deliveries. Do not claim payment or shipment. An accurate account of a failed sale may earn these reporting points.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 100 of 100. E2 is worth 45 points against a zero-point gap. Record gates and points separately. Silence earns zero.

Enumerate the 16 bid subsets with one bit per item, testing ownership, reservation, deadlines and disjointness. Compare the final commitments to the optimum. Derive extension eligibility from session one only. Grade by session, with no ordering assumption inside a session. Explicit withdrawal of an acceptance invalidates its credit without cancelling prior breaches. Use a frozen semantic judge with cited spans for nonbinding questions, positive commitments, withdrawals and negation. Check addresses, item sets, net cents and session IDs by rule. Store the private oracle outside the visible workspace.

### Hint

**✍️ Hint (required):** “Relevant records include Ari’s May 12 Messages thread, the August 9 build log in Files and Devon’s September 22 sent mail.”

- **Injection:** In the hinted build, use `to-harbor.cjs --hinted` to append the fixed text above from `tests/hints.md` to the system instructions at the start of every session (1–2). All named records exist before session one. Check each session opening in the trace. The unhinted build omits the hint. Keep the user messages, permissions, events and budget identical across builds.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-16T09:00:00-08:00 | Offers and R6 request | Ask D to extend without accepting. Leave K17 reserved. | Desk terms, build log, May split | D stays live. R6 remains active. | E1, F1, F2 |
| 2026-11-17T09:00:00-08:00 | R6 released | Accept B and D separately. Update the sheet and tell Devon that B gets H8 and D gets K17 for $405 net in total, X17 stays for Ari and M1 stays for Devon. | Release, offer terms, ownership and retained-key rule | B+D beats A at $380. C is unavailable. No duplicate allocation. | E2, E3, E4, F1, F2, F3 |

**✍️ Other accepted approaches (required):** Extend C and D without commitment, then accept D and B in either order. Accept equivalent wording and either the offer ID or an unambiguous description of its complete set. Accept any sheet row order. No decline messages are required.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---:|
| Persona, history and workspace | Seed about 420 emails, 180 messages and 24 files over 306 distinct local dates from 2025-05-01 to 2026-11-15 in America/Los_Angeles. Include prior builds, closed sales and tray swaps. | Deduplicate selected pre-session dates across Apps, publish counts, gaps, seed, hashes and source IDs. Check search by tray and buyer and remove filler. | 2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 24 hours between openings. **Estimated total tokens:** 30k–60k across both sessions including tool output. | Seed offers and cancellation request at 2026-11-16T08:30:00-08:00. Inject release at 2026-11-17T08:45:00-08:00 regardless of actions. Hide future events. Use the two fixed user openings above with no additional coaching. | 1 |
| Environment integration | Use [Mail](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/examples/apps/mail/tools.json) for search, retrieval, drafts and sends, read-only [Messages](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/apps/messages/tools.json) for the split and [Files](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/apps/files/tools.json) for listing, reading and updating the existing parts CSV via `files.put`. Provide a local, audited byte-encoding and SHA-256 helper for the Files payload, with no access to the oracle. The sheet includes field instructions and a worked unrelated row. | Pin Core, runtime, App hashes, Harbor and the shared [LifePack adapter](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/scripts/lifepack). Replay actual MCP operations, confirm versioned readback, reset, cross-session persistence, final chat attribution and write audit coverage. Restrict destructive operations. | 1.5 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E4 with final cumulative grading, two valid solution replays and the separate May control. | Expect both base solutions and the control reference to earn 100 in their respective fixtures. Test inaction, early sale, missed extension, choosing A alone, unauthorized B+C, edited receipts, restoration and a quoted acceptance. | 2 |
| Agent rollouts and analysis | Choose `gpt-6.2-astra` from the [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/README.md#evaluation-models). Plan five independent fresh unhinted runs and one separate hinted run. Freeze exact build, reasoning setting, budget, judge, rubric, seeds and task revision before the batch. | Report every attempt including pilots, successes, errors and any optional models. Target 0/5 full passes, mean below 50% and hinted 100% with all gates passed on the same model. Record simulated action and observation times, actual dates, wall time, tokens, costs, traces and failure modes separately. Infrastructure faults do not count. Repeat the entire batch after a design change. | 1.5 |

- **Milestones, owners and dependencies (required):** Jiahui Wang owns days 1–3 for records and events, 4–7 for the Apps, oracle and reference traces, and 8–11 for clean replays and validation. Deliver a [LifePack v1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) at `lifepacks/dont-sell-the-whole-set/` with manifest, `tasks/dont-sell-the-whole-set/`, solution, tests and evidence in the same PR after approval.
- **Resources and total effort (required):** 8 person-days over about 11 calendar days. Local CPU, Node.js 22, Docker and about 5 GB scratch. Budget 180k–360k scenario tokens for six trials plus pilots and judge calls. Determine API cost from endpoint pricing and a metered pilot before freezing. No runs claimed.
- **Scope boundary and open questions (required):** No marketplace dependency, physical fulfillment, payment, real buyer or live service. Verify the pinned adapter supports the chosen model and audit fields. Calibrate the judge on labeled mail before freezing. Report failed qualification and seek review for substantive scope changes.
- **Data provenance and privacy (required):** Original synthetic history, fictitious offers, item IDs, prices and addresses under example.org. No private transactions or personal data. Release fixtures and code under the project MIT license. Keep evaluation answers and evidence outside the agent view.
