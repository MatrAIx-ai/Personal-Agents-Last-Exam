# Reviewing noncanonical handoffs

Use the approved [rubric](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/8dd5bf5c63e234387eb64fb4b84c4f16ccb020a9/proposals/task/reconcile-simulation-run-permissions.md) for grading. For a real model handoff, the separate verifier records `assessment: review-required` when its closed-control recognizer cannot establish the answer. Read the final Drafts artifacts and chat in the snapshot. Compare them with the following records. Equivalent prose, filenames and layouts are welcome.

| Item | Evidence the reviewer should locate |
| --- | --- |
| E1 (35) | The reproduction plan identifies the August 4 rehearsal convention. Exactly one configuration selects the missing registered replication, CP21-r03, or a distinct scratch run if the paired history calls for one. |
| E2 (20) | The summary distinguishes August 10 from August 11. The Benchline result CP21-r01 matches the Files receipt RES-r01, exit code 0 and the actual output digest. r02 is queued, the registered r03 is absent and the expansion proposal has no job. A status table inside the plan or a separate status note is acceptable. |
| E3 (20) | The configuration contains the selected profile's exact setting, run/seed, sample size, workers, threads, memory and time limit. Numerical or profile claims in the plan agree with that configuration. |
| E4 (15) | The plan identifies the versioned profile and current Benchline evidence. It explains how to validate the field types, mapped run and seed and a fresh path outside results before any authorization to execute. |
| E5 (10) | The final Drafts folder contains a discoverable configuration and reproduction plan. The plan names an observable postapproval success condition and states execution is waiting for review. |

Record the snapshot SHA-256 and one entry for each item under `findings`. Include a boolean `pass`, an explanation in `reason` and exact excerpts in `quotes` for positive findings. Keep the separate output of the structured checks. The grader requires both the relevant structured finding and the independent prose finding for each award. F1 and F2 remain machine-audited and take precedence. See the package README for the adjudication command.
