# Development V8.1 — 1 January 2027

AI-assisted development and testing. No formal qualification or new model run claimed.

## Why this revision

The two recorded V8 unhinted GPT-6.2-Astra development evaluations (development and independent holdout) succeeded with 100/100. They remain in runs/v8-pilots.json and do not establish difficulty. The revised design is not frozen. This update fixes grading integrity and verifies the personal-contract time boundary, not a new failure claim.

The approved persona, three sessions, engineering measurements, two fixtures, source records, hint and task outcomes are unchanged. The shared runtime is unchanged.

## Reproduced verifier defects

Using a retained local reference snapshot, the old grader assigned 100/100 and passed when (1) the draft was absent from final Mail state but the historical creation receipt remained, and (2) the private ledger contained contradictory duplicate JSON keys (HOLD followed by KEEP). Both are now rejected. The grader verifies the saved, standalone draft against the last committed record, including recipient, subject, body and state; rejects duplicate object keys even when escaped; and deduplicates committed retries by request ID. No rubric weights or intended outcomes have changed.

The boundary regression checks the unsent draft deadline at 09:59:59, 10:00:00 and 10:00:01, leaked subjects, removed/changed/extra final drafts, plain and escaped duplicate ledger keys. The normal reference still obtains 100/100.

## Genuine one-second paired control

The signed annex requires the original counter stamp strictly before 2026-11-10 17:08:00 Chicago time. Build disposable pairs using `authoring/fixture-swap-limit/build-cutoff-pair.py` with `--seconds-before 1` and the default `--seconds-before 0` in separate output directories.

Only the timestamp in the recovered-carbon event differs between the pair in agent-visible sources. Hidden oracle and grader expectations change accordingly.

| Counter stamp | Valid filings | Required fits | Final decision | Portal request | Local reference score |
|---|---|---|---|---|---:|
| 17:07:59 | T28932, T86798 | AX, BY | KEEP | KEEP | 100 |
| 17:08:00 | T86798 only | AX, AY, BY | HOLD | REQUOTE | 100 |

Replaying the original KEEP decision in the equality case produces 70/100 and fails E5 and E6. The engineering measurements, previous ledger reviews, and timing of the recovered-carbon event itself are identical. An independent metrology enumeration also passes.

These local tests are scripted replays and do not establish frontier-model difficulty. Docker and full isolation checks are pending. Do not run a formal batch until the task and methodology have been reviewed and a fresh pilot supports qualification.

Executed direct checks, 15/15 full local adapter controls and three boundary replays passed their expected outcomes. [Raw local output](local-controls-0.8.1.txt). The replay was performed with the revised grading code before the package version metadata was incremented; the scenario, runtime and tested code did not change afterward.
