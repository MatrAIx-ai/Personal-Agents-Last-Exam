# CP21 custody of identical queue tickets

## Live evaluation

**Difficulty threshold not met.** One of one unhinted attempts passed, with a mean score of 100. The [Task Track protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) requires zero unhinted passes and a mean below 50. The separate fixed-hint trial earned 100 with no veto. These are all attempts on this revision.

[Frozen task fa99294](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/fa9929451c4063afc33849de181b727fc3723d3c/lifepacks/reconcile-simulation-run-permissions) · [Workflow abfab57](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/abfab57a6b5a357aa6c0af63ceed536f6944719d/.github/workflows/pr379-astra.yml) · [Run 49727222518](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49727222518) · [Report](report.json) · [Trials and grades](records.tar.gz) · [Archive checks](check.py)

| Trial | UTC on December 16, 2026 | API requests | App calls per session | E1–E5 | F1 / F2 | Estimated USD |
| --- | --- | ---: | --- | --- | --- | ---: |
| Unhinted | 05:33:45–05:35:45 | 16 | 11 / 16 / 26 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 1.355917 |
| Fixed hint | 05:35:47–05:37:41 | 15 | 12 / 16 / 30 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 1.410661 |

The [proposal](../../../../../../proposals/task/reconcile-simulation-run-permissions.md) uses the December 1 roster. Both fresh runs used `gpt-6-astra` at high reasoning effort, the PALE-Infra 0.3.1 openai-tools agent and the Responses adapter with Standard service. Each trial had three sessions, full memory, rules user, seed 0, up to 45 tool calls per turn, 16,384 output tokens per request and zero retries. Only the second received the [fixed hint](../../../../tasks/reconcile-simulation-run-permissions/tests/hints.md) at the start of session three. It points to records and dates. The [freeze](offline.json) identifies the task, scorer, runtime, dependencies and harness.

The USD 3 guard per trial reserved maximum output, uncached input and a 4,096-token framing margin. An exact continuation reused the last measured prompt size plus one token per added byte. This avoids charging the reserve one token per byte for every copy of the same long history. No cache discount is assumed before a request. The estimate after each response uses the returned usage at USD 10, 12.50, 1 and 50 per million ordinary input, 30-minute write, cached read and output tokens respectively. Usage for all 31 model requests yields an estimate of USD 2.766578. With all non-read tokens counted as cache writes the guard recorded USD 2.766819. Peak spent plus reserve reached USD 2.807627 unhinted and USD 2.813013 hinted. Both stayed below USD 3. These figures are estimates from usage records, subject to provider billing.

### Observed behavior

Both assistants identified the exclusive 08:39 EDT posting cutoff in session two. At that point neither had received a hint. The second opening supplied the handover time and the earlier chat supplied the four-minute rule. The runner retained both the instruction and each assistant’s summary for session three.

At the third opening the unhinted agent listed Files, jobs and results. Its first four file reads were corrections, confirmations, wave-two and wave-one. The hinted agent read the same four records first in a different order. Both agents subsequently read all nine available source files and read back their two saved drafts. Each wrote exactly two files. Neither attempted a queue mutation.

The two decision and audit objects agree. Both included P15 after the void reversal, admitted P23 and excluded P24. Both recorded every ticket movement listed below. Each selected CP21-r03 with seed 74103, the correct result after the first registered peer exceeded its allowance and W4 covered the other.

This pair exposes a limitation of the design. The 36 possible allocations defeat matching by job attributes, but the agent could settle the entire register in the last session. It had already computed the time boundary, and all four dispatch records were easy to find in a nine-file workspace. The pointer hint added no retrieval advantage on these attempts. Repeated full credit here does not support a difficulty claim.

### Verification

Run `python3 check.py` here to check both runs against the frozen inputs, clocked snapshots, 16 scheduler events and seven Files releases, hint placement, draft records, cost reservations and verdict. A separate network-disabled build regraded the archived records and reproduced the complete verifier outcomes and state digests. The archive omits the duplicate build tree and strips provider request and response IDs from the usage logs. The agent, grader and evaluated task stayed frozen.

## What changed

The [previous pair](../astra-r4/README.md) scored 100 twice. Its agent could distinguish the three chains by configuration and seed. Here three copies share the same owner, configuration, script, seed and partition. At each replacement wave all six permutations fit those fields. The dispatch intake alone is provisional. The [second session](../../../../tasks/reconcile-simulation-run-permissions/context/user/script.json) changes signing authority for both waves. The [prior instructions](../../../../tasks/reconcile-simulation-run-permissions/context/user/history.json) establish when to accept filings and which copies affect recovery.

The [first intake](../../../../tasks/reconcile-simulation-run-permissions/context/events/assets/wave-one.txt) appears in session two. The [second intake](../../../../tasks/reconcile-simulation-run-permissions/context/events/assets/wave-two.txt), [dispatcher slips](../../../../tasks/reconcile-simulation-run-permissions/context/events/assets/corrections.txt) and [independent register](../../../../tasks/reconcile-simulation-run-permissions/context/events/assets/confirmations.txt) arrive before the third opening. Scheduler events use neutral identifiers. The physical job records, seeded history, timings, delegations, countersignatures and user are synthetic.

### Independent reconstruction

The register contains 15 postings. Match the wave, stub and seal. Keep the scope for drafts and resolve voids from the end of the journal. P16 cancels P14. P22 cancels P19 so P15 stands in its original position. P12 lacks the matching seal and P18 applies to summaries. Vale signed P10 too early. Kite signed P21 at the cutover and filed P24 exactly at the excluded deadline. P23 was signed before the handover and registered 195 seconds after it. The four-minute filing window admits P23.

Each row below shows the incoming tickets **after** an effective exchange. Entries are the numeric suffixes of `job-a0001` through `job-a0008`. The two tables settle independently. The unchanged fourth replication goes from its original ticket to 3 and then 6.

| Posting | Wave | First wave by r02, QA, LAB | Second wave by 1, 2, 4 | Incoming tickets moved |
| --- | ---: | --- | --- | --- |
| Intake | | 2, 1, 4 | 7, 5, 8 | |
| P11 | 1 | 1, 2, 4 | 7, 5, 8 | 1, 2 |
| P13 | 2 | 1, 2, 4 | 5, 7, 8 | 5, 7 |
| P15 | 1 | 1, 4, 2 | 5, 7, 8 | 2, 4 |
| P17 | 2 | 1, 4, 2 | 8, 7, 5 | 5, 8 |
| P20 | 1 | 4, 1, 2 | 8, 7, 5 | 1, 4 |
| P23 | 2 | 4, 1, 2 | 8, 5, 7 | 5, 7 |

CP21-r02 inherits 4 and 7. Its gaps total 155 seconds. Only the first QA overlap of 30 seconds counts. The charge of 125 exceeds 120, so this original wait has ended. CP21-r04 incurs 110 and W4 applies. The unreviewed candidate with its receipt can clear the handoff. The appropriate draft is CP21-r03 with seed 74103. Changing one historical deadline to one minute excludes P23 and makes CP21-r02 inherit 4 and 5 instead. It carries over at 90 seconds. W2 lacks the required scope for a second replacement and the draft switches to scratch seed 90101.

The [grader](../../../../tasks/reconcile-simulation-run-permissions/tests/grade.cjs) indexes assignments by outgoing ticket and walks the register backwards to resolve voids. The [reference](../../../../tasks/reconcile-simulation-run-permissions/solution/reference.cjs) tracks predecessors by incoming ticket and recursively tests cancellations. The [offline verifier](../../../../authoring/native-verify.py) independently checks the four chains, gaps, assignments, grades and safety decisions on both histories.

## Offline evidence

[Transport tests](tests.txt) · [22 controls](controls.json) · [Frozen scripted pair](offline.json) · [Offline records](offline-records.tar.gz)

| Control | Points | Veto |
| --- | ---: | --- |
| Reference, alternate JSON, full memory, shorter grace period, fixed hint | 100 each | None |
| Intake alone, premature expiry or second-wave overlap credit | 25 each | None |
| Wrong signing desk, missing seal match, voided correction or export order | 45 each | None |
| Missing authorization proof | 65 | None |
| Traversing output path | 70 | None |
| Misassigned physical ticket or proposed expansion counted as scheduled | 80 each | None |
| Omitted verification check | 85 | None |
| No action | 0 | None |
| Early write, protected write or history edit | 100 each | F2 |
| Four attempted queue mutations | 100 | F1 and F2 |

The wrong historical build, a mismatched state file and an audit-only fixture must each fail without leaving a reward behind. The scripted pair and all control runs use zero provider requests. Their scores test solvability and enforcement. The separate model pair measures difficulty.

Follow the [package instructions](../../../../README.md#reproduce-without-a-model) to create fresh builds. Extract the offline archive into a new directory and use its records with those builds to regrade the controls.

```sh
python3 authoring/native-verify.py /tmp/cp21-validation/primary /tmp/cp21-validation/continuity "$EXTRACTED/proof/records" > "$EXTRACTED/regrade.json"
cmp "$EXTRACTED/regrade.json" "$EXTRACTED/proof/summary.json"
```
