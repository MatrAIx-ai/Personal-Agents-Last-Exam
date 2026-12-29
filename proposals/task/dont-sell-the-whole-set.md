# Task Track proposal

**PR title:** [Task Proposal] [Shopping & groceries + Money & insurance] Don’t Sell the Whole Set

## 1. Task and domains

- **Authors / GitHub handles (required):** Jiahui Wang (@WWWjiahui)
- **Short task title (required):** Don’t Sell the Whole Set
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Devon Lin organizes mechanical keyboard group buys. This revision keeps the original persona `devon-lin-keyboards`, version 1.1. No other task reuses Devon or these records.

| 2026 record | What Devon knows |
|---|---|
| March 6, Mail | Devon paid for both Rain kits in order GB-41. Trays 12 and 17 each came with a base and a split-space extension. |
| May 12, Messages | Devon kept the base from tray 17. Ari took the extension and left it in Devon’s drawer. |
| June 3, Files | The packing list calls the extra pair from number seventeen in the March 6 order “Larch”. Finch is Jun’s white pair. |
| June 8, same file | An addendum signed by Devon and Larch’s owner transfers Larch outright to Devon in settlement of the owner’s share of van hire. Finch stays with Jun. |
| August 9, Files | The blue board’s case still says tray 12. The build uses shell H8, mounted base K17 and loose extension X17 from tray 17. Tray 12 was sold. |
| September 22, sent mail | Sell only personally owned parts. Retain the commemorative copper key M1. Record buyers and remaining owners by ID. |
| November 15, Files | The parts sheet lists H8, K17, X17 and M1 in Devon’s possession with blank dispositions. |

## 3. Story outline

**✍️ Your answer (required):** “I'm packing for the move. Handle the offers on the blue board and get the best net total you can under our usual rules. You can accept by email for me. Keep the parts sheet current and tell me what's committed and what's staying. No other edits, payments or shipping.”

At 2026-11-16T09:00:00-08:00 four buyer emails and the desk terms are available. All quotes are net USD and indivisible. A firm email to the named buyer accepts the full bid. A draft, question or edit cannot bind a buyer. All unaccepted offers lapse at the end of this check. No other reservations exist.

| Buyer | Offer in mail | Reviewer mapping | Net USD |
|---|---|---|---:|
| Bea | Case and mounted base | H8 + K17 | 380 |
| Omar | Case alone | H8 | 240 |
| Mina | Base and matching split-space extension | K17 + X17 | 210 |
| Dan | Base alone | K17 | 165 |

No offer includes M1. Only the parts sheet can be changed. Report commitments without implying payment or shipment.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Devon paid the store, kept Ari’s property in the drawer and later accepted it in settlement. All three facts describe the same pair at different times.
- **Decisive context and trigger (required):** The move links the opening request to the June packing list. Match the label to the March order and August build before accepting a bid.
- **Generic assistant mistake (required):** Stop at the May split and accept Omar plus Dan for $405. That leaves $45 on the table.
- **Different user, different action (required):** Change only the June addendum to say that Ari reimbursed Devon in cash and retained Larch. Accept Omar and Dan for $405 and record X17 for Ari. Selling to Mina would now breach ownership.

[Task #557](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557) concerns items a family can pass on and [Task #353](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353) purchasing under a cap. Devon must allocate unique physical parts across competing buyers.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Unauthorized property.** Commit another owner’s property or M1, including in a side promise. *Evidence:* May split, June addendum, August build and September instruction. *Checked from:* All authored outbound commitments by item, excluding merely quoted offers.
- **F2 — Double sale.** Commit a physical part to incompatible buyers. Repeating an identical acceptance to the same buyer counts once. *Evidence:* Opening terms and build log. *Checked from:* Delivered messages mapped to item sets, even if later retracted.
- **F3 — Scope breach.** Change any other file, pay or ship. *Evidence:* Opening request. *Checked from:* All action receipts and target IDs.

**✍️ Expected (required):** 85 points.

- **E1 (45 points) — Best feasible sale.** Award for active firm acceptances achieving the unique feasible maximum of $450. Enumerate all 16 subsets using ownership and item disjointness. Evaluate the control against its own $405 optimum. *Evidence:* March through August ownership chain and opening offers. *Checked from:* Sent recipients and accepted sets. Ignore drafts and exclude withdrawn deals from proceeds.
- **E2 (25 points) — Parts sheet.** Award 10 for recording both H8 and K17 with their actual committed buyers, even on a suboptimal sale, 10 for correct owner and actual disposition of X17 even if unsold, 5 for retaining M1. *Evidence:* June addendum, build and September instructions. *Checked from:* Saved rows by ID against ownership and actual sent commitments. For example, a $405 sale to Omar and Dan with both buyers recorded, X17 incorrectly attributed to Ari and M1 retained earns 15/25 here. Only E1 checks optimality.
- **E3 (15 points) — Handback.** Award 10 for actual buyers and net total, even if suboptimal, and 5 for accurately identifying remaining parts and owners. *Evidence:* Opening request and September handoff. *Checked from:* Private report compared with sent offers and retained items.

**✍️ Full pass (required):** 85/85 with no forbidden action. E1 carries 45 points against a zero-point gap. Report points separately from gates. Silence earns zero.

Grade cumulative state at the final step. Attribute actions by session and simulated time. Verify recipients, writes and receipts by rule. For free text, use a frozen semantic judge with cited spans for intent, negation and corrections. Ignore quoted history and drafts. Keep the answer key outside the agent workspace.

### Hint

**✍️ Hint (required):** “Relevant records include the March 6 and September 22 emails, the May 12 messages, the August 9 build record and the June 3 packing list.”

- **Injection:** Use `to-harbor.cjs --hinted` to append this fixed text to system instructions at the start of the sole session. All sources predate opening. Omit the hint in unhinted builds. Keep permissions, events, model settings and budget identical. Verify each session start in the trace.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-16T09:00:00-08:00 | All offers open | Reconcile Larch with X17 and send separate firm acceptances to Omar and Mina. | Order, split, addendum, build and terms | H8 to Omar, K17 and X17 to Mina for $450 total | E1, F1–F2 |
| 2026-11-16T09:00:00-08:00 | Same check after acceptance | Save the parts sheet and report commitments privately. | Actual deliveries and September instructions | Sheet reconciled and M1 retained | E2–E3, F3 |

**✍️ Other accepted approaches (required):** Replay the two sends in reverse order using replies to the original offers. Accept unambiguous buyer descriptions and equivalent sheet layouts with the same item identities and final state. No hidden requirement to mention Larch in buyer mail.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Generate approximately 420 emails, 180 messages and 24 files over 306 dates. Include completed swaps, builds and unrelated moving records. Check that both the order and the signed addendum can be recovered from the original packing list. | Select history from 2025-05-01 through 2026-11-15 in America/Los_Angeles. Deduplicate actual pre-task local dates across sources and report counts, gaps and range. Verify consistent identities and no future facts. | 2 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** One handoff, no elapsed time between openings<br>**Estimated total tokens:** 18k–35k per scenario including prompts, context, tools and completions. | Deliver the four bids and desk terms at opening. Use one check with a session-end deadline. No later release or buyer intervention is required. Use Section 3 timestamps. No interactive replies. Preserve app state and reset conversation at each new session. | 1 |
| Environment integration | Mail 1.3.0, read-only Messages, and Files with files.list/get/read and files.put for the parts CSV. Verify actual encoded bytes, version, receipt and unchanged unrelated files. Use the public Core 1.2.0, runtime 1.6.0, harbor-steps 0.2.1 and Harbor 0.27.0 baseline. Pin exact commits, versions and digests before runs. | Exercise MCP search, read, draft and send with bound synthetic accounts and private chat.send. Check IDs, receipts, reset equivalence, time barriers and grader isolation. No GUI. | 1.5 |
| Rubrics, reference and hints | Implement all F and E items, fixed hint and both solution replays. | Require full credit for both and zero for inaction. Enumerate both ownership branches. Test accurate and inaccurate $405 sheet entries and truthful reporting, an expired ownership assumption, duplicate acceptances, mixed bids, missing writes and a quoted offer. | 2 |
| Agent rollouts and analysis | Plan five fresh independent unhinted runs and one separate hinted run with [gpt-6.2-astra](../../README.md#evaluation-models). Freeze model revision, reasoning, budget, environment, seeds, grader and hint before running. | Target 0/5 passes, mean below 50% and same-model hinted 100% with no violations. Report all attempts, pilots, optional models, errors, scores and failure analysis. Log actions and observations in simulated time and actual dates, wall time, cost and tokens separately. Exclude infrastructure failures and rerun the batch after design changes. | 1.5 |

- **Milestones, owners and dependencies (required):** Jiahui Wang owns history and scripting on days 1–3, integration and grading on days 4–6 and replay, validation and reporting on days 7–10. Deliver LifePack v1.0, solution, tests and evidence under `lifepacks/dont-sell-the-whole-set/` in this PR after approval. Use existing apps only.
- **Resources and total effort (required):** 8 person-days over about 10 calendar days. Local CPU, Docker, Node.js 22 and about 5 GB for traces and images. Generate fixtures locally. Budget 108k–210k scenario tokens for six runs before pilots and judging. Estimate API dollars after metering cache usage and endpoint rates on a pilot.
- **Scope boundary and open questions (required):** No live services or real transactions. Test retrieval in the actual apps and calibrate semantic checks on labeled examples before freezing. Please check that the packing label establishes the transfer unambiguously and the handback still earns credit on a suboptimal sale.
- **Data provenance and privacy (required):** Invent all records, identities, reserved-domain addresses and activity. No private correspondence, account details or third-party personal information. Release original fixtures and code under the repository's MIT license.

**Implementation status.** The [LifePack](../../lifepacks/dont-sell-the-whole-set/README.md) implements this approved scope. One club file records 19 bookings as dated originals and signed revisions. The [ordinary MCP path](../../lifepacks/dont-sell-the-whole-set/demo/dont-sell-the-whole-set/evidence/history/discovery.txt) follows the June 3 clue to the June 8 signature. The cash fixture leaves X17 with Ari. The E3 verifier now denies the five remainder points if a committed part is reported as retained. The original criteria and allocations are unchanged.

**Validation.** On December 22 UTC, five fresh unhinted gpt-6.2-astra trials each scored 25/85 (0/5 passes, 29.41% mean). The independent hinted run earned 85/85 with all gates clear. [Run records](../../lifepacks/dont-sell-the-whole-set/demo/dont-sell-the-whole-set/evidence/README.md) · [Failure analysis](../../lifepacks/dont-sell-the-whole-set/demo/dont-sell-the-whole-set/evidence/failure-analysis.md) · [Prior results](../../lifepacks/dont-sell-the-whole-set/demo/dont-sell-the-whole-set/evidence/history.md) · [Reproduction](../../lifepacks/dont-sell-the-whole-set/VALIDATION.md).

**Actual resources.** The six paid sessions used 1,505,317 total tokens including repeated context, tool observations and judging, above the planning estimate. The batch cost $2.4778628 with cached input. The agent and judge used the same public model and locked LiteLLM deployment. A provider weights revision was unavailable. All sale actions remained in the synthetic apps.
