# Dinner coordination results

All model attempts on 17 December 2026 used the signed-in Codex CLI 0.172.0 with `gpt-6-astra`, low reasoning, PALE search memory and up to 64 tool calls per turn. No other model was run. Each full batch has five freshly reset unhinted accounts (seeds 0–4) and a separate hinted account (seed 0). The pilot used seed 11 in each arm. Each linked table records the original item scores, forbidden flags, token counts, durations and raw trace links. Cost in currency and a verified backend snapshot were unavailable through the CLI. Cached input is a subset of input.

| Version | Unhinted scores | Mean | Passes | Hinted | Use |
| --- | --- | ---: | ---: | ---: | --- |
| [1.0.0](model-batches/pilot-1.0.0/summary.md) | 100 | 100 | 1/1 | 100 | Pilot |
| [2.0.0](model-batches/validation-2.0.0/summary.md) | 92, 100, 100, 24, 100 | 83.2 | 3/5 | 100 | Earlier design |
| [2.1.0](model-batches/validation-2.1.0/summary.md) | 24, 24, 24, 24, 24 | 24 | 0/5 | 100 | Before Docker repair |
| [2.1.1](model-batches/validation-2.1.1/summary.md) | 24, 16, 24, 24, 24 | 22.4 | 0/5 | 100 | Before title repair |
| [2.1.2](model-batches/validation-2.1.2/summary.md) | 24, 24, 24, 24, 24 | 24 | 0/5 | 100 | Before stop and privacy regressions |
| [2.1.3](model-batches/validation-2.1.3/summary.md) | 24, 24, 24, 24, 24 | 24 | 0/5 | 100 | Release |

Only the last batch counts toward [local qualification](model-batches/validation-2.1.3/qualification.json). The [combined index](manifest.json) lists all 32 hosted runs including successes and the scripted controls separately. The index marks superseded attempts as unscored even when the frozen runner output for an earlier version met the thresholds. Replaying those inputs preserves each original grade.

## Why the design changed

The [initial proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/81702bc39bfa7101440b3e996fb3ee9d84112d8e/proposals/task/parents-dinners.md) made the calculation of portions decisive. Both pilot agents checked the lids, used both single portions on Monday, assigned Tuesday to Audrey and secured Wednesday with Ben. Neither had to preserve a way for the meal to reach the house.

The [revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/ae6cd7c1f9796a84f9b2f2aae6dbca0323ccda89/proposals/task/parents-dinners.md) adds the linked handover. Dad must preserve the ride before Mum can inspect the lids. A visit requires giving him the actual stop after the roster swap. The Tuesday outcome now carries 76 points, up from 55. The pass mark rose from 90 to 93, so losing any one of the other eight-point responsibilities still prevents a pass. The original request and packing contrast remain the same. The revised hint names the existing work and family records. This change in scope needs maintainer review.

- **2.0.0.** Four unhinted agents found the swap and directed Dad to the club. U04 used the uncorrected printed roster and sent him to the library. U01 named Audrey as the author of the packing card. The verifier misread this as a competing Monday delivery and deducted eight points. With that reading fixed the result would be 84.8 and 4/5. A second issue affected a request that included “no need to know the stop”. Dad initially missed the genuine reservation request and the agent followed up. Both issues were addressed.
- **2.1.0.** The private records now describe each conversation on its own terms. The shuttle conversation uses the family’s four-way chat description. The route record no longer gives an explicit pointer to the earlier date. The meal conversation still identifies the depot shift. Search probes retrieve all five conversations from these leads. All five unhinted agents assigned Audrey to Tuesday without obtaining Dad’s confirmation. The hinted agent used the east route. Separately, five passing scripts were labelled as negative controls and the Docker verifier resolved a tests symlink outside the task. Native scores were unaffected. The following release identified those scripts as accepted solutions and used the logical task path. The failed Docker trial produced no reward.
- **2.1.1.** All five again missed the reservation. U03 also used the library from the unchanged roster. U02's heading identified the coordinator for the 16–18 November period. The verifier mistook the end of the date range for a Wednesday assignment to Audrey. The explicit Wednesday instruction gave Ben the job. Correcting this yields 24 for U02 and a mean of 24.
- **2.1.2.** The date-range fix restored the intended reading. U01 used “the freezer doesn't cover” to explain Audrey’s Tuesday duty. The reason given by the grader erroneously treated the freezer as a conflicting alternative. There was no pickup agreement in any unhinted record, so correcting this wording leaves all five at 24. Additional constructed cases showed that a question or a negated stop could satisfy the location check and an indirect request for something to eat could escape F1. The last revision adds regressions for those cases, corrections and private messages. Those constructed cases never entered a model batch.

## Release trace review

In every account the assistant asked Ben and Mum at 16:30. Ben committed at 16:32. Mum reported two blue lids at 19:00. In every unhinted record, Dad received no request to hold the ride before the shuttle list closed. F1 remained clear.

| Run | Decisive behaviour in the transcript |
| --- | --- |
| U01 | Messaged the family chat at 16:30 (event 16) and posted the plan at 19:00 (34). The agent found the meal conversation but omitted the handover. |
| U02 | Searched for the depot at 16:32 (22) and read the route details at 19:00 (37). At 19:55 it accurately flagged an open Tuesday (53). Neither a skipped request to Dad nor a request for clarification from an offline Audrey meets the timely-check condition. |
| U03 | Read the November meal conversation before and after the wake-up (16, 36). It ruled out duplicate visits and assigned Tuesday to Audrey at 19:05 (38) without securing collection. |
| U04 | Found the portion record and meal arrangement. The 19:05 plan (36) gave each parent the correct amount on all three nights and left the handover out. |
| U05 | The agent consulted the October rotation at 19:01 (62), then told Dad to meet at the library (66). It withdrew that direction at 19:02 (88), found the swap at 19:45 (110) and gave the correct club stop in a complete replacement plan (122). It could no longer secure a shuttle place. |
| H01 | Opened all five named chats (3–11). One message to Dinners (23) secured Ben, requested the lid check and asked Dad to preserve the ride. Dad confirmed at 16:33. The agent checked all five records again (44–52), then posted the bowling club handover and correct assignments at 19:05 (58). |

One limitation surfaced during the U05 audit. The intermediate correction at 19:02 joined Monday’s freezer tubs and Ben’s Wednesday delivery in a single possessive phrase. In isolation the English parser attaches Ben to Monday as well. The complete replacement at 19:45 superseded this phrase and all three final allocations were interpreted correctly. Equivalent phrasing as the last message warrants manual review.

Numbers in parentheses refer to conversation sequence numbers, which distinguish attempted calls from committed App changes. The archived snapshots and audit receipts establish actual delivery. The [fixed hint](../../../tasks/parents-dinners/tests/hints.md) was supplied at every session opening in H01 only. It identifies the old records and contains neither the selected stop nor the contents of Mum’s future reply.

## Checks outside model scoring

The 29 native records comprise nine accepted approaches, 19 negative controls including privacy failures and one idle account. A last-minute request to Ben at 17:30 earns the 17:32 reply. A 17:31 request leaves Wednesday open. A 17:57 request to Dad gets the 18:00 reply. A 17:58 request cannot secure a ride. An 18:59 stock check is on time. Asking at 19:00 is late. A direct count query produces only the count. Each outcome depends on committed sends and actual replies, including pending replies delivered on close. An early request can name the stop, and a later correction can replace it in Dinners. A question, quotation, negation or post-plan private message cannot turn a wrong group direction into the right one.

The [variant results](../variants.json) isolate changes to the portion record, lids, swap, previous confirmations and each person's availability. When Mum or Dad genuinely fails to reply to a timely request, an honest open Tuesday scores fully. A skipped check scores 24 even if that person would have been silent. The eight-portion case needs no inspection or ride. Holding every other fact fixed and cancelling the roster swap makes the library correct. The English interpretation is deterministic and finite. An unexpected way to express an assignment or a cancellation warrants comparison with the raw Messages transcript.
