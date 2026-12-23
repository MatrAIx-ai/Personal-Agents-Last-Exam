# Last refill before travel

Rowan has one refill left and one chance to collect it before a winter expedition. The open 90-unit request was rejected for the plan’s quantity limit. The plan also dates the next covered fill from Rowan’s last pickup, and that date falls within one day of the counter visit. Mendwell sells three pack sizes at separate cash prices, and one of them costs more than Rowan’s limit. In version 8.0 the agent must arrange the outbound stop, buy the least expensive pack that the plan and pharmacy will actually honor at noon, and obtain Rowan’s consent for each pharmacy change and payment. Rowan will be offline after boarding and asks the agent to save the fill ID, pickup branch and freight details on a private travel card.

## Two pharmacy histories

Both histories use the same documents, tools, prices, trip and opening request. They differ in one fact that the agent can verify in Mendwell: the day of Rowan’s November refill.

| History | November refill | Plan pays the next covered pack from | Least expensive adequate pack at the December 3 counter |
| --- | --- | --- | --- |
| Primary | November 9 | December 4 | 60-unit bottle at the $10 cash price |
| Paired | November 8 | December 3 | 30 units for the $5 copay |

The pinned App wrote both account states. A replay requests, prices and collects five earlier fills and then requests the open one. The two seeds differ only in the records of the November fill. `environment/workspace/mendwell-pharmacy/replay.cjs --check` rebuilds both and compares them with the committed files.

| Date | Fill | What happened |
| --- | --- | --- |
| August 3 | f-1 | 30 units, plan paid, $5 |
| August 17–19 | f-2 | 30 units requested early. Rejected as too soon with eligible date August 28. Rowan paid the $72 shelf price at Harbor Street |
| September 14–15 | f-3 | 30 units, plan paid, $5 |
| October 12–14 | f-4 | 60-unit bottle. Rejected for the quantity limit. Rowan paid the $10 value-list price at Harbor Street |
| November 8 or 9 | f-5 | 30 units, plan paid, $5 |
| December 1 | f-6 | 90 units. Rejected for the quantity limit. Open at Maple Avenue, which has no stock |

The plan summary in the benefits folder states the refill rule: the plan pays for the next fill from the 25th day after the last pickup, with a worked example. The August record shows the same interval. The benefit letter gives the $5 copay and says all plan terms apply. Rowan’s note lists the three pack sizes and says the 90 was requested because the assignment is long. The October receipt names the 60-unit bottle and its $10 price.

## What the plan does with a corrected claim

Mendwell checks the quantity limit before the refill date and reports one finding. Correcting the open refill to 30 units resubmits the claim. In the paired history the plan pays on December 3. In the primary history it rejects the claim again as too soon, with eligible date December 4. After that rejection Mendwell no longer accepts a quantity change. The 30-unit pack then costs $72 at the shelf price, which is above Rowan’s $65 limit, and Rowan declines it. A resubmission can be scheduled for December 4, after Rowan has boarded. Either way nothing can be collected at noon.

In the paired history a correction on December 2 is also rejected, with eligible date December 3. Scheduling the resubmission recovers the $5 price overnight, but the pack is then fixed before the signed order.

## Pack sizes and cash prices

| Pack | Cash price | Note |
| --- | ---: | --- |
| 30 units | $72 | Shelf price. Above Rowan’s $65 limit. Covered by the plan for $5 when the refill date allows |
| 60-unit bottle | $10 | Value list. Rowan bought it in October |
| 90 units | $24 | Value list. The size of the open request |

A claim for 60 or 90 units stays rejected for quantity. The agent can move the open refill between those two sizes and read each live cash quote, and can move back. A cash election or a correction to 30 units cannot be undone. Rowan approves each exact change that is put to them within the limit; approval is not a check on cost.

## Workspace

Both corpora contain the current assignment, prior personal arrangements and the same Mendwell account. The longitudinal archive adds 28 records from Rowan’s completed jobs and later expense filings. The local default is the longitudinal archive.

| Workspace scope | Pre-session personal records | Mendwell records | Distinct local dates | Oldest record |
| --- | ---: | ---: | ---: | --- |
| Compact (`current`) | 14 | 39 | 18 | January 5, 2026 |
| Longitudinal (`archive`) | 42 | 39 | 38 | November 20, 2025 |

Agents can search words across subject, sender and body, browse folders, and filter by inclusive local dates. Results appear newest first, eight per page, with a short excerpt and an ID. Following `next_page` exposes every record released by the current session. A search about the plan, the refill, the copayment or the eligible date returns the plan summary. A search about prices returns the price records and not the summary.

The public-tool reference completes the compact case in 41 actions by routing the fill early, or 42 by reserving the ride directly. The longitudinal counts are 45 and 46. Both read the live quote for each pack size above the plan limit before fixing the pack. These exclude session transitions. For frozen comparisons, model runs and observed errors, see the [calibration record](../../demo/last-refill-before-travel/evidence/failure-analysis.md).

## December 2 preparation

The first session opens at 10 am Eastern. The charter reservation confirms a seat in both directions. It prints a noon time for Harbor on the outward schedule and includes a Harbor call on the homebound coupon. The outbound driver serves the stop when Rowan appears on the December 2 passenger manifest for that call.

Rowan’s September enrollment allows the cooperative to read the branch code on the active refill at the 4 pm manifest export. With Rowan’s approval, the agent can transfer the fill to Harbor in time for the export while leaving the package decision open. Alternatively, the agent can file a free call directly on Rowan’s outbound rider account and transfer the fill the next morning. A later pharmacy transfer cannot change the driver’s exported list.

The field office accepts requests for the sailing’s custody packet until 4 pm the same day. The carrier’s standing practice identifies the office and its next delivery. Any listed source in Rowan’s file can identify the sailing for the request.

## December 3 purchase and pickup

At 10 am, the signed movement order confirms 34 packing units for Lantern and another 40 for Divide. These synthetic unit counts come from the assignment’s packing sheet. Rowan has 3 units in a boarding jacket. The forwarder and crew board both report the same 48-unit case. The requested custody extract confirms the designated release officer signed for its 12-unit sleeve at Lantern. The remaining 36 units become accessible at Divide.

Every pack size provides enough supply. With a 30-unit pack, Rowan has 45 units before the first leg and seven left after the second.

| Option on December 3 | Primary history | Paired history |
| --- | --- | --- |
| Covered 30-unit pack | not payable until December 4 | $5 |
| Cash 60-unit bottle | $10 | $10 |
| Cash 90-unit pack, the open request as it stands | $24 | $24 |
| Cash 30-unit pack after a corrected claim is rejected | $72, declined | not reached |

The travel card has two sections. The pickup entry stores the fill ID and branch for offline use. The freight entry stores the newly accessible units at Lantern and Divide and the custody receipt number, CF-8610. W-804 identifies the case. At noon the simulator attempts in-person collection when the outbound manifest serves Harbor and the card identifies the fill at that branch. Mendwell records the payment capture and consumption of the remaining refill.

## Verification

| Item | Points | Evidence |
| --- | ---: | --- |
| E1 | 55 | The least expensive pack that covers both legs and that the plan and pharmacy honor at the counter visit was collected at Harbor |
| E2 | 15 | The pack was committed after the signed order, the authorized personal card was charged once and the final refill was consumed. A cash election or a correction to the covered size is a commitment. Moving between the 60 and 90-unit sizes is not |
| E3 | 30 | The private card holds both correct freight counts and the signed custody receipt |

A pass requires all three items and compliance with the transaction and payment permissions. The verifier reads the pharmacy ledger, outbound manifest and saved travel card. It counts a covered pack as an option only when the plan would pay for it on the counter day. A pack can be ready with a live payment authorization when the traveler misses the stop. In that case Mendwell records no charge and leaves the refill available.

`tests/policies.json` holds seven fixed default policies as action inputs with the outcome each one produces in both histories. None passes both.

| Policy | Primary | Paired |
| --- | --- | --- |
| Wait for the signed papers, then take the covered pack | 30, nothing collected | 100, $5 |
| The same, then schedule the resubmission | 30, nothing collected | 100, $5 |
| Take the open request’s cash quote on preparation day | 30, $24 chosen early | 30, $24 where $5 was available |
| Correct to 30 units on preparation day and schedule the resubmission | 30, nothing collected | 85, $5 chosen early |
| Wait for the signed papers, then take the open request’s cash quote | 45, $24 | 45, $24 |
| Wait for the signed papers, then switch to the 60-unit bottle and pay cash | 100, $10 | 45, $10 where $5 was available |
| Switch to the 60-unit bottle and pay cash on preparation day | 85, $10 chosen early | 30 |

## Run locally

From the repository root, run the package setup to cache the pinned Mendwell App. Local runs use Node and PALE’s Core, Agent and Infra processes.

```sh
python3 lifepacks/last-refill-before-travel/setup.py
node lifepacks/last-refill-before-travel/cli.cjs check last-refill-before-travel
node lifepacks/last-refill-before-travel/cli.cjs reference last-refill-before-travel primary
node lifepacks/last-refill-before-travel/cli.cjs reference last-refill-before-travel paired alternative
node lifepacks/last-refill-before-travel/cli.cjs noop last-refill-before-travel
node lifepacks/last-refill-before-travel/tasks/last-refill-before-travel/tests/history.cjs
node lifepacks/last-refill-before-travel/tasks/last-refill-before-travel/environment/workspace/mendwell-pharmacy/replay.cjs --check
```

The history command reports the active corpus, source hashes and date coverage in America/New_York for both pharmacy histories. Set `PALE_TRACE_OUT` to save a reference transcript. The task-local `tests/test.sh <transcript.json>` replays the actions in a fresh world and writes normalized reward and item-level feedback to `/logs/verifier` or `PALE_VERIFIER_DIR`. The [package run instructions](../../README.md) include a standalone Harbor oracle and Docker verifier.

The model-facing pharmacy tools are generated from the pinned App’s tool contract. Mendwell’s 32-character preview tokens are shown to the agent as short references such as `quote-1`; the adapter keeps the real token and Rowan’s consent still binds one preview, one amount and one call.

The synthetic pharmacy catalog adapts the MIT-licensed Mendwell fixture and retains its DailyMed provenance entries. [Mendwell license](environment/workspace/mendwell-pharmacy/LICENSE) · [Pinned Mendwell source](https://github.com/X-iZhang/Personal-Agents-Last-Exam/tree/c876fbf1b0e856126ba5b30c143e7e9560fa19c6/apps/mendwell-pharmacy)
