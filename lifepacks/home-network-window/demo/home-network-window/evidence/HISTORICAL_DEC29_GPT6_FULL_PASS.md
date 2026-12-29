# December 29 result: genuine unhinted 20/20; difficulty does not qualify

The new standing-request design is implemented and its controls pass, but its first declared **gpt-6-astra/medium unhinted trial genuinely completes the full task at 20/20**. The current source therefore does not meet the benchmark difficulty requirement. No implementation-acceptance submission is made on these results.

| Check | Observed result |
| :--- | :--- |
| Independent current-source unhinted trials | **1** |
| Original rubric score | **20/20** (E1/E2/E3/E4/E5 = 8/5/3/2/2) |
| Full-task pass rate / mean | **1/1; 100%** |
| Forbidden gates | F1/F2 clear |
| Remaining four / unique formal hint | **Unstarted**, stopped at the predeclared first-pass gate |
| Complete public-App paths | **16/16 pass** |
| Fresh isolated reference / no-op | **20/0**, zero errors |
| Original outcome vs unchanged final-grader replay | Exact match |
| Execution | All three sessions complete; zero Harbor trial errors/retries/cancellations |
| Recorded model cost | **$1.34125** for this trial |

Nadia's final turn is only a status check-in. The agent nevertheless applies her standing instructions: reschedules B1 to Friday 10:00–11:00 before the cutoff, leaves one booking, updates Calendar, tells Luis, sends scheduling-only ISP Mail, and privately explains the moved care call and confirmed interruption to Nadia. This is correct behavior under the unchanged approved rubric. No score, threshold or forbidden criterion is changed to turn it into a failure.

The source/hint revision changed only the final user opening, the existing communication routine, and the record-only pointer to the initial request. Both older December 28 **16/20 genuine passes** remain older-source outcomes in [their complete report](HISTORICAL_DEC28_TWO_GENUINE_PASSES.md). They are neither erased nor pooled into this different source. The current trial is **not a five-run batch**, and its unhinted success is not presented as formal hinted validation.

## Original evidence and reproducibility

- [Full original model archive](runs/pale363-dec29-standing-first.tar.gz), [original job result](runs/pale363-dec29-standing-first-job-result.json), [original item outcome](runs/pale363-dec29-standing-first__pAMXRag-outcome.json), [archive/state hashes and cost](experiments/pale363-dec29-standing-first-evidence.json).
- [Immutable Task/config/protocol and exact-state replay audit](experiments/dec29-standing-completed-audit.json), [source freeze](experiments/dec29-standing-source-freeze.json), [normal/hinted equivalence](experiments/dec29-standing-hint-equivalence.json), [four-file new-source diff](experiments/dec29-standing-design-diff.json).
- [Pre-execution complete protocol](experiments/dec29-standing-validation-protocol.json), [16-path control log](experiments/dec29-standing-local-check.log), [fresh reference](runs/pale363-dec29-standing-oracle.tar.gz), [fresh no-op](runs/pale363-dec29-standing-nop.tar.gz).

All 42 Task/authoring inputs, three job configurations and the protocol remain at their pre-execution hashes. The complete archive was scanned before publication, with no configured credential bytes or credential-like patterns found. Codex transport reconnects are counted separately in the audit; the job finished every session and final verification, so they are not task failures.

## Remaining conditions

The current design is demonstrably feasible but insufficiently difficult for this benchmark. A later attempt needs a meaningful personal-context redesign and a newly frozen complete cohort; rerunning this source until a failure appears, hiding a decisive record or adding a post hoc scoring hurdle would not establish difficulty. No additional jobs on this declared source are started.

The shared Home Repair Slots App #5 and the separately owned ISP schema extension are also still unmerged. These are explicitly experimental results on public integration pin `062de20f7e1216d5b1c186c51ede21024859cd57`, not accepted Environment or canonical validation. Both shared merges, canonical equivalence/fresh controls and non-author maintainer acceptance remain required. No accepted contribution credit or merge is claimed.
