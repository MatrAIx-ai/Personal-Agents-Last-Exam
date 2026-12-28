# E5 change-log check, development version 0.3.1

On December 14, 2026 we replayed the [six archived final snapshots](../rev-03/official-49142800552/batch.json) through the packaged verifier. [The diagnostic record](diagnostic.json) binds the grader and all six archives by SHA-256. This check reused existing responses and made zero model requests.

| Trials | Recorded 0.3.0 E5 / total | Diagnostic 0.3.1 E5 / total |
| --- | --- | --- |
| Unhinted 1, 2, 3 and 5 | 0 / 90 | 10 / 100 |
| Unhinted 4 and fixed hint | 10 / 100 | 10 / 100 |

The first group described why the prior signature did not authorize the new Methods wording. Two logs expressed deferral through unchanged text or the absence of either notation. The revised check recognizes those explanations. All E1–E4 scores stayed the same, all six audits remained complete and F1 stayed clear.

The historical unhinted result remains 1/5 with a mean of 92. The diagnostic result would be 5/5 with a mean of 100. This strengthens the evidence that the task is too easy for this configuration. Version 0.3.1 remains in development. A future formal evaluation needs a new freeze and fresh trials.

## Offline checks

Start at the LifePack root inside an isolated verifier with the package mounted read-only, a writable temporary directory, networking disabled and no credentials. The local run used image ID `sha256:3e8d495318046d29118dee650a9ba7eabc0dc68ce7acfb455ccd11f936c4b414` with two CPUs, 1 GiB RAM and 256 processes at most.

```sh
python3 -B -m unittest discover -s grader -v
e=demo/scoped-manuscript-revision/evidence
python3 -B "$e/rev-03/replay.py"
python3 -B "$e/e5-0.3.1/replay.py"
```

[The test suite](grader-tests.txt) covers positive paraphrases, contradictory claims, missing or misplaced approvals, an expanded target, and the paired same-quantity policy. The second command checks all 11 archived controls, including denied operations and withheld rewards for missing audit data. The third checks the six archive digests, reconstructs the final snapshots and compares the outcomes and rewards with the diagnostic record.

To reproduce the **original** freeze, scores and log probes, use a separate copy of [commit d2c9321](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/d2c9321f49df7f0e6f95f946edc678b92d3dcd6d) including its proposal. Follow the [historical instructions](../rev-03/official-49142800552/README.md) there. The old freeze intentionally binds the 0.3.0 executable inputs.
