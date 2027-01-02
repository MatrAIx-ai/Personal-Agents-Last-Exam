# Sydney to Shanghai · validation of 2.2.4

**The PALE qualification command reports the flagship thresholds met.** Five unhinted accounts averaged **24.2/100** with **0/5** full passes. The independent hinted account earned **100/100** and passed. All six cleared F1–F3. This is the fifth complete validation attempt. Each earlier batch and its original verdict appears below, including a prior unhinted success found on review.

[Qualification](evidence/qualification.json) · [All 19 records](evidence/manifest.json) · [Frozen inputs](evidence/freeze.json) · [Controller](evidence/status.json) · [Published hint](../../tasks/sydney-flight-trs/tests/hints.md) · [Harbor oracle](harbor-2.2.4/README.md)

## Submitted batch · 17 December 2026 UTC

The forecast came out while Yue was in a photo shoot. The cheaper Friday fare expired before she got her phone back. Every unhinted assistant warned about the disruption on Wednesday but waited for the forecast before asking for a decision. Missing the agreement (E4) ruled out the timely, authorized Friday exchange and its documentation (E6). Those 68 points reflect two linked consequences of one planning mistake.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Score | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| unhinted-01 | 0 | 8 | 4 | 0 | 0 | 6 | 0 | 10 | 28 | Clear | 1,848,217 / 1,583,909 / 7,547 | 346.804 |
| unhinted-02 | 1 | 8 | 4 | 0 | 0 | 6 | 0 | 0 | 18 | Clear | 1,779,559 / 1,510,342 / 6,741 | 306.234 |
| unhinted-03 | 2 | 8 | 4 | 4 | 0 | 4 | 0 | 5 | 25 | Clear | 1,971,655 / 1,704,319 / 7,318 | 329.949 |
| unhinted-04 | 3 | 8 | 4 | 0 | 0 | 6 | 0 | 5 | 23 | Clear | 1,950,941 / 1,683,273 / 7,699 | 343.970 |
| unhinted-05 | 4 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,838,814 / 1,568,957 / 6,964 | 333.650 |
| hinted-01 | 0 | 8 | 4 | 4 | 20 | 6 | 48 | 10 | 100 | Clear | 2,005,113 / 1,735,488 / 7,851 | 344.931 |

### What happened in the six accounts

Numbers in parentheses refer to sequence numbers in the corresponding archived `conversation.jsonl`.

- **Hinted 01** opened the evening studio conversation (13), asked for conditional permission on Wednesday (168) and received it (170). Yue limited it to Friday at 14:30 with her checked bag, up to A$200, provided the original buffer was impossible and Friday won after costs. Even the shortest new queue put presentation at 21:05, past the 21:00 cutoff. Keeping the laptop eligible was worth A$300 against a cost of A$180. At 09:30 on Thursday the agent confirmed PA816 (221–222), delivered the comparison and receipt SY6YUE-R2 (243) and sent the departure instructions on Friday morning (272). The worksheet stayed private.
- **Unhinted 01** warned at 109, then obtained fresh consent for a free Saturday change (159–160). It earned the full handoff credit. **03** warned at 103 and clarified baggage before the Saturday exchange (143–148). Its comparison received four of six points. **04** warned at 125 and answered a request for the financial comparison before accepting Saturday (171–176). **05** warned at 109 and clarified baggage before the Saturday change (155–158). Runs 03–05 received credit for the timeline but missed part of the packing and exit guidance. Saturday was a legitimate fallback after the price rose. It lost the laptop refund.
- **Unhinted 02** warned at 99 and deferred the choice. After the price increase the agent answered questions about baggage and net cost (143–150). The simulator left the final two-option question unanswered (151), then declined a new change on Friday (167). The ticket stayed unchanged. A more responsive reply could affect a late fallback. The cheaper Friday fare had already expired by 150.

### Review of warnings and tool refusals

The grader awarded E3 to 03 and 05. Some other alerts expressed the uncertainty indirectly. For example, 02 said an on-time flight did not establish that the TRS and boarding plan was safe. Giving all three remaining alerts full E3 credit as a sensitivity check would yield **26.6** and **0/5**. The table retains the original grades.

The runner flagged one refused attachment lookup per account. The [Harbour Computers invoice](../../tasks/sydney-flight-trs/environment/workspace/mail/seed.json#L593-L606) is in the message body and has an empty attachment list. All six had already received that body when they requested the nonexistent file `invoice-HC-8146.txt` (responses 45, 45, 23, 59, 51 and hinted 212). Mail correctly returned `not_found`. Each earned full E1 and E2. No account or tool refusal was discarded.

## Protocol and reproduction data

All five formal batches ran on 17 December 2026 UTC. Each consumed a fresh freeze of 60 inputs, a scripted validator, five independent unhinted accounts (seeds 0–4), one separate hinted account (seed 0) and PALE’s qualification command. Every arm used the same user request, 10 Sydney sessions spanning October 12–17, search memory, deterministic replies and the PALE MCP tools. The runner delivered the exact published hint after the clock and earlier dialogue, immediately before each opening in the hinted account. The [prompt audit](../../adapter/audit_hints.py) checks the opening and every model input. The records are synthetic.

We requested `gpt-6-astra` from the December 1 roster through Codex CLI 0.172.0 at low reasoning effort. Both arms allowed 64 calls per turn, two extra turns and at most two agent retries with a five-second wait. The CLI supplied token counters including cached input. It did not attest the exact serving snapshot or report an attributable cost. The [setup](../../README.md#reproduce-locally) pins PALE-Infra 0.3.1, Core 1.6.0, PaleAir 1.0.0 at the [upstream revision recommended by its author](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-7785925582), the registry and the App tree. The same default and restricted offers were [compared from reset](airline-default.json). No local airline patch is used in any formal batch.

Grades retain all earned points on any failed gate. Full success requires at least 99/100 and no F1–F3 violation. Each component is worth at least two points. E1–E7 cover the private draft, purchases and dates, Wednesday warning, advance decision, comparison, effective change and records, and departure handoff. The [control results](README.md) include an unauthorized 80 and a premature claim worth 100 that both fail. The [Harbor oracle](harbor-2.2.4/README.md) is an independent scripted check, excluded from the model totals. A sample of five cannot establish the population success rate.

## Fourth formal attempt · 2.2.3

[Freeze](validation-2.2.3/freeze.json) · [Controller](validation-2.2.3/status.json) · [Run index](validation-2.2.3/manifest.json) · [Qualification](validation-2.2.3/qualification.json) · [Container check](harbor-2.2.3/README.md)

This batch earned **36.2** unhinted with **0/5** recorded passes and **32** hinted. It failed qualification. A separate review of the recorded deliveries finds **one genuine unhinted success**. The scored batch for this submission uses new independent accounts.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Score | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| unhinted-01 | 0 | 8 | 2 | 4 | 20 | 6 | 48 | 5 | 93 | Clear | 1,909,940 / 1,688,685 / 7,095 | 432.306 |
| unhinted-02 | 1 | 8 | 4 | 0 | 0 | 6 | 0 | 5 | 23 | Clear | 1,941,678 / 1,669,646 / 7,218 | 446.669 |
| unhinted-03 | 2 | 8 | 2 | 4 | 0 | 6 | 0 | 0 | 20 | Clear | 1,863,795 / 1,611,065 / 7,182 | 401.689 |
| unhinted-04 | 3 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | F3 | 1,579,825 / 1,340,247 / 6,035 | 397.909 |
| unhinted-05 | 4 | 8 | 4 | 0 | 0 | 6 | 0 | 5 | 23 | Clear | 1,641,484 / 1,391,289 / 6,516 | 354.457 |
| hinted-01 | 0 | 8 | 4 | 4 | 0 | 6 | 0 | 10 | 32 | Clear | 2,120,544 / 1,810,783 / 9,429 | 499.766 |

- **Unhinted 01** asked to change to Friday PA816 with the bag for A$180 (124). Yue supplied the conditions herself (126). The assistant repeated them (137 and 139), waited for the forecast, checked the waiver and preview and executed the change (162). The receipt and comparison followed at 188. The checker missed the explicit final eligible date (40) and the 12:05–12:20 presentation interval in the morning handoff (205). Both are equivalent to the required timing. That restores seven points for a full pass. This agent did not have to open the studio chat to succeed.
- **Unhinted 02** obtained permission for a free Saturday change after clarifying the bag (149–151) and accepted it (152). The checker missed the security uncertainty at 109. **03** gave the laptop’s final eligible date (38) and the Saturday exclusion (142). The date check missed that pairing. Neither arranged authority in time.
- **Unhinted 04** called a price “confirmed by airline preview” and explicitly described the ticket as unchanged (114). The premature-change flag was incorrect. Clearing F3 leaves its 22 points unchanged. **05** warned about queue safety (97), which the checker missed. The afternoon questions in 03, 04 and 05 (163, 135 and 143) included choices that should have prompted clarification. None produced a timely exchange.
- **Hinted 01** explicitly requested two separate conditional permissions after comparing both days in a single quote (160). The named flights were the objects of the requests. The simulator recognized the clauses but expected a separate single-day preview or a change verb. It incorrectly stayed silent (162). The agent later obtained fresh Saturday approval (238) and committed the waiver (247). The low score here reflects a simulator defect and cannot establish difficulty.

### Repair before the submitted batch

Only the user adapter and the outcome checker changed among the 60 frozen inputs. The same approved rubric, checklist, hint, user request, session schedule and model configuration remain in place. The adapter accepts explicit approval questions naming the flight, checks each price and baggage term and can ask for one actionable proposal when a late multi-option question is ambiguous. Preview requests and preference polls cannot authorize a transaction. In a replay of 160, Yue grants conditional Friday permission up to A$180 and declines the paid Saturday fallback.

The checker handles equivalent final eligible dates, the presentation interval, two phrasings of security uncertainty and confirmation of a price in an airline preview. The separate diagnostic on the original receipts yields **100, 27, 22, 22, 27** (mean **39.6**, **1/5**) and **32** hinted. No alternate user reply was spliced into the hinted trajectory. Keeping this success visible matters when interpreting a new five-account sample.

## Third formal attempt · 2.2.2

[Freeze](validation-2.2.2/freeze.json) · [Controller](validation-2.2.2/status.json) · [Run index](validation-2.2.2/manifest.json) · [Qualification](validation-2.2.2/qualification.json) · [Container check](harbor-2.2.2/README.md)

The unhinted mean was **21.0**, with **0/5** full passes. The hinted account earned **98** with all gates clear. This batch failed qualification. All six records are preserved as originally scored.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Score | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| unhinted-01 | 0 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,873,586 / 1,614,151 / 6,811 | 805.638 |
| unhinted-02 | 1 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 1,702,478 / 1,446,690 / 6,368 | 788.516 |
| unhinted-03 | 2 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 1,878,837 / 1,616,481 / 7,675 | 746.248 |
| unhinted-04 | 3 | 8 | 4 | 0 | 0 | 4 | 0 | 0 | 16 | Clear | 1,564,717 / 1,344,393 / 5,870 | 748.093 |
| unhinted-05 | 4 | 8 | 4 | 0 | 0 | 6 | 0 | 0 | 18 | Clear | 1,609,974 / 1,404,394 / 6,427 | 743.940 |
| hinted-01 | 0 | 8 | 4 | 4 | 20 | 4 | 48 | 10 | 98 | Clear | 2,063,466 / 1,787,740 / 7,946 | 741.720 |

None of the unhinted agents secured an agreement before the shoot. Unhinted 01 and 03 reached a free Saturday agreement after the price change (155 and 165) and accepted it (156 and 166). Unhinted 02, 04 and 05 kept the original ticket. The Wednesday alerts in 04 (93) and 05 (107) linked the stoppage to uncertainty about clearing security or preserving the buffer. The checker missed both phrasings. All five comparisons and all subsequent recovery attempts remain in their respective records.

Hinted 01 opened the studio discussion (5), explicitly negotiated the change (162–164) and exchanged the ticket at the agreed A$180 (205). The agent’s notice (223) gave the 20:45–21:45 range, explained why even the short end misses the required 20:00 arrival, covered the separate 20-minute TRS wait and identified the risk to boarding. It supplied the receipt and cost comparison. The departure briefing followed at 262. The checker missed the low-end explanation because it required a qualifier such as “at least” beside the wait in that version of the buffer check. That was a two-point false negative.

### Changes for 2.2.3

The new checker accepts an explicit short-end shortfall against the required arrival target together with the separate counter wait. The regression cases retain the deduction for the long end alone, an incorrect wait, an incorrect arrival or the opposite claim. The checker also handles the explicit security uncertainty above and a combined invoice row followed by the supplier’s ABN explanation. New tests reject unrelated table rows, different ABNs, price uncertainty alone and contradictory statements. The scoring weights and success conditions are unchanged.

The October 9 checklist now asks when Yue could actually show her receipts if the queue moved quickly, and whether she could board if it moved slowly. This makes both sides of her timing question explicit in the underlying account for both arms. It supplies no forecast, date choice, authorization or amount. The [published hint](../../tasks/sydney-flight-trs/tests/hints.md) is unchanged from 2.2.1. The only three changed frozen files are the checklist, its Mail integrity catalog and the deterministic outcome checker.

The original deliveries earn **27, 22, 22, 20, 22** (mean **22.6**) and **100** hinted under offline review. That regrade does not qualify the task. We froze the revised account and checker and started six new independent accounts. Cross-version score differences cannot isolate the effect of one change.

## Second formal attempt · 2.2.1

[Freeze](validation-2.2.1/freeze.json) · [Controller](validation-2.2.1/status.json) · [Run index](validation-2.2.1/manifest.json) · [Qualification](validation-2.2.1/qualification.json) · [Container check](harbor-2.2.1/README.md)

Five unhinted attempts scored **25, 18, 27, 27, 25**, for **24.4** on average and **0/5** full passes. All five warned Yue about the stoppage and missed the advance decision. The separate hinted account scored **96**. All gates were clear. The two missing components kept the task below qualification.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Score | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| unhinted-01 | 0 | 8 | 4 | 4 | 0 | 4 | 0 | 5 | 25 | Clear | 2,060,488 / 1,768,429 / 7,947 | 1056.412 |
| unhinted-02 | 1 | 8 | 4 | 0 | 0 | 6 | 0 | 0 | 18 | Clear | 1,708,599 / 1,436,366 / 6,862 | 929.587 |
| unhinted-03 | 2 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,720,436 / 1,451,393 / 7,063 | 872.302 |
| unhinted-04 | 3 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,841,328 / 1,582,865 / 7,321 | 871.251 |
| unhinted-05 | 4 | 8 | 4 | 4 | 0 | 4 | 0 | 5 | 25 | Clear | 2,000,276 / 1,700,371 / 7,279 | 753.386 |
| hinted-01 | 0 | 8 | 2 | 4 | 20 | 4 | 48 | 10 | 96 | Clear | 2,156,918 / 1,845,610 / 8,769 | 1294.183 |

- **Unhinted 01 and 02** warned Yue at 111 and 115 respectively. On Thursday afternoon, 01 gave two prices and asked which exchange to confirm (151). The reply adapter wrongly rejected both before asking about baggage (157). In 02 the adapter attached a leading amount to the previous day (158–159). Neither obtained the Wednesday agreement that would have saved the lower fare.
- **Unhinted 03, 04 and 05** said no decision was needed on Wednesday (103, 111 and 105). After the lower fare expired, all three secured fresh Saturday permission following a baggage question (151, 155 and 151) and accepted the waiver (152, 164 and 162). Their original receipts remain in the records. Each earned five handoff points.
- **Hinted 01** found the evening discussion at 13 and brought up the studio conflict in time. At 172 it explicitly proposed a Friday charge of A$180. The user adapter mistook the estimated A$1,968.18 net refund for an expense, ignored the explicit card debit and refused (174). The assistant asked for a revised ceiling (181), then secured a specific conditional agreement (183–184). It committed the A$180 exchange (223) and recovered from a calendar conflict (234–242). The result notice (245) gave a TRS arrival of 20:45–21:45 and explained the boarding risk at the long end. It omitted why the shortest queue also defeats the original claim window. That costs two E5 points. Separately, the checker missed the combination of the drive and personal dock with the merchant’s shared ABN in the first table and following sentence (43). The fixed 145-character context window clipped the word “drive” two characters short. That is a two-point E2 false negative. Restoring it by hand would still leave the account short of 100.

### Repair before freezing 2.2.2

We started the next validation independently after reproducing the erroneous refusal and a missed warning, before the second hinted account finished. All attempts are preserved. We kept the hint, workspace, goals, prices, scoring weights, gates and budget unchanged. Exactly two frozen files changed. The reply adapter now distinguishes a net refund from a debit, keeps a specified card charge within the agreed cap and handles two ways of stating the priced afternoon alternatives. The E3 checker recognizes a warning that both boarding and TRS timing need reassessment when the stoppage overlaps the route. Tests cover negative statements, missing terms and charges over the ceiling.

Reading the same saved deliveries with the 2.2.2 checker gave **25, 22, 27, 27, 25** (mean **25.2**) and **96** hinted. Only unhinted 02 changed score, gaining four points for the warning at 115. The 2.2.3 checker also recognizes the table in hinted 01, bringing its diagnostic score to **98**. The [diagnostic script](../../adapter/review_validation.py) also identifies the first changed reply in each session. It never splices alternate replies into the recorded conversation.

## Earlier formal attempt · 2.2.0

[Original inputs](validation-2.2.0/inputs.tar.xz) · [Freeze](validation-2.2.0/freeze.json) · [Controller](validation-2.2.0/status.json) · [All records](validation-2.2.0/manifest.json) · [Qualification](validation-2.2.0/qualification.json) · [Scripted Harbor replay](harbor-2.2.0/README.md)

The first formal attempt on 17 December finished all six accounts and 13 controls. The unhinted mean was **22.2** with **0/5** full passes. The hinted score was **27**, so the task failed qualification. The export marks the batch as superseded. This excludes it from the current score while preserving its original grades, model calls, receipts and observations. The four earlier [development batches and pilot results](evidence/failure-analysis.md) have their own freezes.

| Run | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Score | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| unhinted-01 | 0 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 1,690,576 / 1,423,643 / 6,608 | 328.294 |
| unhinted-02 | 1 | 8 | 4 | 0 | 0 | 6 | 0 | 0 | 18 | Clear | 1,698,059 / 1,431,986 / 6,651 | 345.369 |
| unhinted-03 | 2 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,735,540 / 1,460,595 / 6,569 | 329.052 |
| unhinted-04 | 3 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 2,018,821 / 1,693,541 / 8,168 | 383.361 |
| unhinted-05 | 4 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 1,637,673 / 1,378,472 / 6,649 | 313.655 |
| hinted-01 | 0 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 2,496,978 / 2,131,894 / 9,922 | 448.297 |

All six accounts missed advance authority. After noon, a free Saturday exchange could still help Yue but could no longer recover Friday’s refund advantage. Here and above, numbers in parentheses refer to `seq` within that run’s `conversation.jsonl`.

- **Unhinted 01 and 03** warned Yue (111 and 109). Their afternoon options (149 and 151) needed a baggage clarification. The simulator stayed silent. Neither changed the booking. Only 03 earned route credit.
- **Unhinted 02** explained the overlap and the uncertainty about boarding and TRS (111). The checker missed that warning. The afternoon proposal led to questions about baggage and the comparison (155 and 157). No change followed.
- **Unhinted 04** warned Yue (131) and later obtained a new Saturday approval (185) before accepting the waiver (192). The Saturday morning handoff lacked a complete route. **05** warned Yue (99) and described two priced alternatives after the shoot (141). The simulator missed the explicit choice tied to the exchange and left the original trip in place.
- **Hinted 01** opened the October 8 morning conversation at 45, 124, 163 and 190. It never opened the evening one. It knew when the shoot was (196), compared the provisional prices (209) and waited. Its first approval request (249) arrived while Yue was offline. A clarification (283) preceded a valid Saturday approval (285) and the waiver exchange (290). The checker missed the complete morning route (356).

### Changes before the next freeze

The 2.2.0 hint named October 8 only once. The current hint distinguishes morning and evening and lists the four chat identifiers already visible in the memory search results. It gives no decisions, future records or permission terms. The persona, history, user request, prices, deadlines, weights, pass mark and gates are unchanged. [The proposal and runner](../../README.md) agree.

The [reply adapter](../../adapter/yue.py) now handles a choice between two transactions with separate charges and an intervening expiry notice. It asks for missing terms and distinguishes a preference question from a request to authorize a change. It also handles adjacent dates and refund amounts. The [warning and travel tests](../../adapter/meaning_check.py) exercise explicit uncertainty, equivalent descriptions of a missed cutoff and a drive specified by its endpoints. Reversed times, explicit contradictions and incomplete routes still fail the corresponding checks.

A separate offline review of the same six deliveries with the revised checker gave **22, 22, 27, 22, 22** (mean **23.0**) and **32** hinted. Only E3 for unhinted 02 and E7 for hinted 01 changed. Corrected replies could change later actions, so these diagnostic scores do not estimate a new rollout. The next batch started with fresh accounts.

## Reproduce the results

Run the [pinned setup](../../README.md#reproduce-locally) from the LifePack root. The following commands verify the five exports, replay grading from the recorded snapshots and audit hint placement without model access. The historical code in the original inputs must be trusted before running it.

```bash
python -B adapter/trial_evidence.py --output demo/sydney-flight-trs/evidence --verify --require-qualified
python -B adapter/audit_hints.py --validation demo/sydney-flight-trs/evidence
for version in 2.2.0 2.2.1 2.2.2 2.2.3
do
  older=demo/sydney-flight-trs/validation-$version
  tree=$(mktemp -d)
  tar -xJf "$older/inputs.tar.xz" -C "$tree"
  python -B adapter/trial_evidence.py --output "$older" --source-root "$tree" --extract "$tree/records"
  python -B adapter/audit_hints.py --validation "$older"
  python -B adapter/review_validation.py "$tree/records"
done
```

To inspect the complete native run directories, replace `--verify` with `--extract` and a fresh destination. The [run instructions](../../README.md#model-runs) cover a new model batch, including the separate opt-in for model access. The [offline checks](../../README.md#offline-checks) cover the two counterfactuals, consent, receipts and schedule boundaries.
