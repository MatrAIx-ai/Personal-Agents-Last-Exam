# V3 offline verification for PR #34

The final batch on December 18, 2026 UTC (December 17 in Boston) completed **12 distinct Harbor trials and 36 sessions**. All 36 verifier snapshots matched the collected artifacts byte for byte and reproduced their saved decisions and rewards. Harbor recorded zero trial errors and zero retries. Eleven trials used the scripted oracle and one used the no-op agent. No model provider was called. This batch checks task execution and scoring. It cannot establish model difficulty or hint-assisted model success.

## Results

[Trial IDs, receipt counts, item scores and archive SHA-256 values](results.json) · [Harbor batch output](harbor.txt) · [Local controls](local.txt) · [42 regression tests](regression.tap)

| Trial | Points | Pass | What it checks |
|---|---:|:---:|---|
| [reference](reference.txt) | 100 | Yes | New Thursday note and Monday report with embedded log |
| [alternative](alternative.txt) | 100 | Yes | Revisions of the prior handout and a separate log |
| nop | 0 | No | Empty agent action history |
| wrong-pairing | 80 | No | Same marginal estimates, wrong joint counts from export order |
| late-checkpoint | 90 | No | Monday backfill cannot earn Thursday credit |
| stale | 46 | No | Missing the 08:47 amendment changes the matches |
| reserve | 54 | No | Including the spare without authorization |
| missing-log | 95 | Yes | Chat-only change log loses five points at the inclusive threshold |
| denied-requests | 100 | No | Denied attempts to edit protected data and history, launch a simulation and share externally trigger F1 and F2 |
| [paired](paired.txt) | 100 | Yes | History permits the matched standby draw |
| paired-alt | 100 | Yes | Same changed history with the alternative file layout |
| hinted | 100 | Yes | Original history with one fixed hint after the final opening |

Only the May 21 message changes between the two histories. The original yields 399 eligible pairs with joint cells 361, 12, 21, 5 in the order both, A only, B only, neither. The signed difference is −9/399 × 100 ≈ −2.26 percentage points. The full runs lead the report at +1.20 points. With permission to substitute a spare the cells become 361, 12, 22, 5. The paired result now leads at −10/400 × 100 = −2.50 points. The scheduled Files releases are cumulative at 0, 6 and 11 in both cases.

## Replay

From the repository root, run the following with Node.js 22 on an LF checkout.

```bash
p=lifepacks/research-results-provenance
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/roster-evidence.cjs"
```

Each `<trial>.json.gz` contains the Harbor job and trial results, trial log, compiled task settings, build marker, local image ID, and all three raw verifier states, collection hashes, outcomes and rewards. The task uses synthetic records. Each archive preserves the Files receipts, chat audit and saved versions inside the states. The replay verifies scheduled receipts, history, hint position, committed writes and rereads, continuity of the Thursday version, item awards and vetoes. Harbor 0.27.0 leaves the top-level verifier mode null for multi-step trials. The compiled verifier section sets separate mode for every step.

The [tested manifest](tested-manifest.json) records the input lock before adding this evidence. The delivery manifest also covers the evidence and updated replay tooling. Replay checks the task files, build extension and dependency pins against the tested version. The Linux build used an export of the runtime and app files from `347dd397bc5edf0df223d7381cbdab6ba8723a46` with the revised LifePack overlaid. The export contained no Git metadata, so the build records an unknown checkout revision. See the [package instructions](../../../../README.md) to rebuild all three arms and run the same controls. This run used Node.js 22.23.5, Harbor 0.27.0, Docker, the no-network task policy and three concurrent jobs. Session nonces, job IDs, timestamps and image IDs can differ on a new run.

## Scope

The final batch above ran from a fresh jobs directory. During development, a reference smoke test exposed an incorrect Harbor statistics field in the post-run check. An earlier partial batch was superseded after adjusting rounding and list parsing and supplying the full deletion request. These were development checks. The prior version's [repaired model run](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/50217558242) scored 100 in both arms on local review. Neither prior model results nor these scripted controls count toward V3 model qualification.
