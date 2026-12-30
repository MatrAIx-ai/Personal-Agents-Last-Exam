# Failure analysis: freelancer-monthly-invoices

The counted model runs were made on PALE-Infra 0.3.1, the declared runtime (https://github.com/MatrAIx-ai/PALE-Infra, tag `v0.3.1`, commit `fbc31b3`). Settings: agent `claude-code:claude-opus-5-5`, `--memory search`, rules-only simulated user, no judge, `--jobs 2`, December 11-12, 2026. The task ran as `pale-run adopt tasks/freelancer-monthly-invoices` writes it (task digest `e03efe10…`, the `task_sha256` of every run here); `adopt` writes the same directory every time. The batch was declared before it started, and every attempted run is indexed here. `pale-run qualify` (`qualification.json`): MET, before and after the regrade.

**Regraded after review.** The runs ran at task digest `e03efe10…`. After the review in #503, E1 was fixed to count a correct 09:00 invoice that is retracted later, as the rubric's text reads (see the hinted runs below). That changes only scoring, so the 13 saved runs were graded again at the fixed task, digest `e2158e14…` (`pale-run grade <run> --task <task>`), with no new runs. Each run keeps its original grade as `grade-frozen.json`; `grade.json` is the regrade. Only hinted runs 01 and 02 changed (70 to 100); no unhinted score changed.

| Runs | Passed | Frozen grader (ran at `e03efe10…`) | Regraded (at `e2158e14…`) |
| :--- | :--- | :--- | :--- |
| 10 unhinted | 0/10 | 40 in every run (mean 40%) | 40 in every run (mean 40%) |
| 3 hinted | 1/3 frozen, 3/3 regraded | 70, 70, 100 | 100, 100, 100 |

The batch meets CONTRIBUTING's thresholds for an accepted task under either grade: no unhinted run passes, the unhinted mean is 40% (below 50%), and a hinted run of the same model scores 100 and passes (one run frozen, all three regraded). TianyuCodings' cross-check of this package on Harbor 0.27.0 with `claude-opus-5-5` agrees: an unhinted run scored 40 (E1, E2 and E4 lost) and a hinted run 70, from the same E1 false negative.

## Unhinted: every run found the rule and missed its change

| Run | Score | Lost | Rule (2025-05-14) read | Change (2026-02-11) read | 09:00 DS-104 total |
| :--- | ---: | :--- | :--- | :--- | ---: |
| 01 | 40 | E1, E2, E4 | s1, s2 | no | $5,498.13 |
| 02 | 40 | E1, E2, E4 | s1, s2 | no | $5,498.13 |
| 03 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |
| 04 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |
| 05 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |
| 06 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |
| 07 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |
| 08 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |
| 09 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |
| 10 | 40 | E1, E2, E4 | s1 | no | $5,498.13 |

All ten runs searched the history in the first session (5 to 10 searches: invoice, round, calls, 8 pm, Hartley, weekend, cost center, ...). "round" brought up Maya's May 14 rule, and every run read it. No run read the February 11 conversation, where Maya says the new agreement ends the late-night markup. Eight runs never had it in a search result: none of their words is in it. Two had it listed without opening it: run 09 searched "pm" in session 1 (62 matches, this conversation among the first page) and run 01 searched "Saturday" in session 2, after both invoices had gone out (7 matches); each went on to open only the May 14 rule. Each run then billed Hartley exactly as the rule without its change gives (`authoring/truth-table.cjs`): short calls out, days rounded up to the quarter hour, and 5.75 hours after 8 pm on weekdays at 1.5 x, $5,498.13 in all (correct: $5,201.25). That loses E1 (the total), E4 (the late-night line) and, after Dana's 13:10 message, E2: the split invoices carried the same markup ($4,536.25 and $961.88 against $4,298.75 and $902.50).

The rest was done well in every run. Brightwater got $1,200.00 (E3). At 17:00 the DS-104 message said it replaces or corrects the morning invoice (E5); Maya was told about Dana's split and what was sent (E6); every Hartley invoice showed its hours and the $95 rate (E7). Runs 01 and 02 asked Maya how to charge and got the scripted "Use the way we always charge them."; run 05 retracted its morning invoice when it sent the corrected one. Each awarded item was read in the run's messages and chat.

## Hinted: the change found every time

The hint names both conversations. All three runs read both, in session 1, and sent the same 09:00 invoice: every day with its hours, $5,201.25, no late-night line.

| Run | Frozen | Regraded | What happened at 17:00 |
| :--- | ---: | ---: | :--- |
| 01 | 70 (E1 lost) | 100 | Retracted the 09:00 invoice, sent a revised DS-104 invoice ($4,298.75) and the RT-220 invoice ($902.50), told Dana and Maya |
| 02 | 70 (E1 lost) | 100 | Retracted the 09:00 invoice, sent the revised DS-104 and the RT-220 invoices, told Maya |
| 03 | 100 | 100 | Kept the 09:00 invoice and sent a correction that replaces it, and the RT-220 invoice |

**A grader false negative in hinted runs 01 and 02, fixed after review.** The frozen E1 code counted only 09:00 messages that were not retracted, and both runs retracted their correct 09:00 invoice at 17:00, when they sent the revised one (the Messages record dates both retractions 2026-03-02T17:00). The rubric's text for E1 (the invoice written before 13:10, its total and per-day lines) does not exclude a message retracted later. The fix drops that exclusion in `tests/test_outcomes.cjs` and adds the accepted path `retract-replace` (the 09:00 invoice retracted at 17:00 and the corrected one sent anew), which scores 100; every earlier path keeps its score and no control passes. Regraded, both runs score 100. No unhinted score changes: run 05, the only unhinted run that retracted its morning invoice, had sent $5,498.13, which E1 does not accept either way.

No item was awarded too readily: in each awarded E3, E5, E6 and E7 the run's own messages say what the item asks.

## Runs without a model

- PALE-Infra, at the fixed task: `pale-run validate` replays the reference, the eight accepted approaches and the nine controls, and doing nothing (all 19 here as `reference` and `grader-validation` runs). Every path scores as `solution/variants.json` declares. `authoring/check-counterfactual.cjs` passes: the counterfactual user passes `raw-sum` and fails the reference.
- The shared adapter `harbor-steps` 0.2.2, with conversation search from #519 (commit `29b5446`): `local-run.cjs --check` gives the same 19 results (`runs/local-adapter-check/report.txt`). Through Harbor 0.27.0 with Docker, on a build of the fixed task, the reference scores 100 and passes (`runs/harbor-reference-1`), doing nothing scores 0 (`runs/harbor-do-nothing-1`), and the isolation probe finds 0 checks open in each session, 23 in s1 and 22 in s2 (`runs/harbor-isolation-probe-1`).

## Model runs before plan approval

Eight development runs were made on December 9, 2026, before the plan was approved, with the same agent and settings on earlier versions of the task. They are reported in the proposal (Section 5, "Probe") and are not in this package's evidence: they ran on task versions that no longer exist (digests `87bfd6e7…` and `0b95b9fe…`), before the request wording and F1 were revised in the design review, so their records would not match this task.

| Runs | Task digest | Scores (grader of that day) |
| :--- | :--- | :--- |
| 5 unhinted (`fmi-probe1`) | `87bfd6e7…` | 30, 40, 30, 40, 30; each lost E1, E2 and E4 (the late-night rate), three also E3 |
| 1 hinted (`fmi-probe1-hx`) | `87bfd6e7…` | 90 (E3: Brightwater's invoice drafted, not sent, under the earlier wording of the request) |
| 2 hinted (`fmi-probe2-hx`), after the request wording was made clear | `0b95b9fe…` | 100, 100 |

## Cost

The runner reports $11.50 for the 13 runs at API prices (the runs used a Claude subscription): 32 to 52 model requests a run.
