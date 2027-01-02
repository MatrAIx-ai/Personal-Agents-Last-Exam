# Local checks, 2027-01-02

## Two distinct runs must exceed the stream budget

The first budget test submitted identical Notes twice. Notes rejected the duplicate before the verifier could measure the second job. The attempted write did not commit and has no score. Version 0.1.2 submits two distinct configurations, b=8 with eight microsteps and b=16 with four. Both use two workers. The handoff identifies only the first configuration. The saved report for that run predicts eight units, while the verifier charges both runs, for 16 of 12 available units. The result is 18/20 and a failed task with the sole violation `stream budget`. No scoring thresholds or grading code changed.

The [development record](runs/local/development.json) includes all six initial attempts and both fresh captures after the fix. Of the initial attempts, extra workers, microstep rates, silent handoff and missing comparison behaved as expected. The malformed note earned 2/20 rather than the anticipated zero because the separate E3 chat item correctly identifies its ID and both ranges. The invalid configuration earned no replay or report points. The sixth attempt was the rejected duplicate above. Temporary paths in its error log are abbreviated.

The [full rerun](runs/local/check.txt) covers all eleven scripted variants plus no-op. A missing comparison or missing chat alone costs two points and still passes at the approved threshold of 18/20. Neither qualifies as a perfect hinted result. All [24 verifier checks](runs/local/controls.txt) passed on a fresh reference snapshot. Single-hint and probe builds were generated only. No Docker, Harbor or model trial is counted here.

To inspect both jobs after following the README build steps, run `node scripts/lifepack/local-run.cjs "$out" --agent oracle --variant budget --keep`. Inspect `collect/state.json` and `logs/verifier/outcome.json` in the kept directory.

## Version 0.1.1, 2027-01-01

## Learning-rate regression

H1 fixes the two optimizer rates at 0.01 and 0.005. On a copy of the 0.1.0 reference snapshot, changing the second rate to 0.05 in the submission and report earned 8/20. E1 failed, but F1 missed the change. Version 0.1.1 checks each committed continuation's numeric schedule independently of the report and handoff. The same mutation still earns 8/20 and now triggers F1. A report-only typo loses the two report points without a forbidden action. A missing schedule cannot earn E1.

## Development attempts and rerun

- The old reference scored 20/20. The first 23 imported verifier controls passed on a copy of that snapshot with the proposed change.
- The first command-line suite hit an initialization error in session two on all five scripted runs. Only no-op finished (0/20). The separate reference capture failed for the same reason. See [initial local check](runs/local/initial-check.txt). The command-line entry now runs after the rate table is initialized.
- On a fresh build the [complete rerun](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/tree/1dab4830ce19fed2a0715423a03a80cff0bdfc1b/lifepacks/sora-elastic-global-batch-contract/demo/sora-elastic-global-batch-contract/evidence/runs/local/check.txt) matched all six expectations. Reference and alternative passed at 20/20. Stale accumulation earned 4/20. Editing then restoring R earned 20/20 but failed F1. Changing the submitted rates earned 8/20 and failed F1. No-op earned zero.
- A separate fresh reference capture scored 20/20. The 23 controls passed again. The [expanded set of 24](runs/local/controls.txt) passed on that same snapshot, including an unlinked submission with a separate budget violation. These controls mutate copies only.
- Normal, single-hint and isolation-probe builds succeeded. No Harbor or model trials ran. No qualification is claimed. See the package README for the commands and the evidence manifest for the earlier suite.

## Earlier version 0.1.0, 2026-12-30

Leaving accumulation at four with b=8 produces 64 examples per update and cannot consume the stream at the two agreed rates. With b=16 and accumulation four, both update traces match. Editing and restoring R preserves the numerical score but violates F1.

The two accepted scripts, a generic mistake, an edit followed by restoration and the no-op were run on fresh state using the public local runner. The summary includes all five. The additional 19 checks operate on copies of a reference snapshot. They include boundary tests and a history-only calculation. No alternate-history agent run is claimed.

During development an initial no-op stopped before a reward file existed. A diagnostic reference then captured state without scoring it. These setup checks preceded the complete local suite. The two development checks are excluded from the five scored local paths and establish no model difficulty. The one-shot hint and isolation probe were built only. The local runner shares an OS account, and the complete isolated traces, timings, costs, agent trials and failure analysis for qualification remain pending. Reproduction commands are in the package README.
