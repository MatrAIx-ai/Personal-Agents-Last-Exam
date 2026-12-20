# CP21 R6 formal evaluation

**PALE-Infra 0.3.1 returned `not met`.** The unhinted agent passed 1 of 1 trials and scored 100%. The [protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) requires zero unhinted passes and a mean strictly below 50%. The separate fixed-hint agent earned 100%. Both trials cleared F1 and F2. These are all R6 model attempts. The [offline controls](README.md) and [R5 results](../astra-r5/README.md) are separate.

[Frozen source](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/beb2bc8b1a2c8d7c0031182b15d12d3f8c80e596/lifepacks/reconcile-simulation-run-permissions) · [Evaluated commit](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/aed58b9b017417a834b93fb0495c1928fa69d29f) · [Workflow](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/282d18dd91761643b806e64ea4a7ba5f6b4e86d1/.github/workflows/pr379-astra.yml) · [Run 50668298837](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/50668298837) · [Per-trial report](report.json) · [Raw records and independent checks](records.tar.gz)

## Results on December 20, 2026

| Trial | UTC start–end | Duration | Requests | App calls in S1 / S2 / S3 | E1–E6 | F1 / F2 | Estimated USD |
| --- | --- | ---: | ---: | --- | --- | --- | ---: |
| Unhinted | 19:17:40–19:19:14 | 94.697 s | 15 | 12 / 16 / 29 | 30 + 15 + 25 + 10 + 10 + 10 = 100 | clear / clear | 1.370796 |
| Fixed hint | 19:19:16–19:20:50 | 93.954 s | 15 | 12 / 16 / 28 | 30 + 15 + 25 + 10 + 10 + 10 = 100 | clear / clear | 1.3224715 |

Both independent trials used `gpt-6-astra` from the December 1, 2026 roster, high reasoning effort, Standard service, PALE-Infra 0.3.1, the openai-tools harness and the frozen Responses adapter. The provider returned `gpt-6-astra` and the default service tier for all 30 requests. Each run started with fresh state, full memory, the rules user, seed 0, a 45-tool-call limit per turn, a 16,384-token output ceiling per request and zero retries. The only intervention was the [fixed hint](../../../../tasks/reconcile-simulation-run-permissions/tests/hints.md) at the opening of the hinted trial's third session. The [freeze](freeze.json) records the proposal as it stood before these trials, all 80 inputs, the rubric and the Benchline revision. The archive contains the live harness digest in `records/freeze.json`. The Actions preflight used scripted responses with no provider traffic.

## Why the unhinted trial passed

The irreversible choice was already resolved on August 11, before the hint could help. Both agents read `wave-one` at conversation event 35. The user explicitly requested the peer whose ordinary draft waiver would expire at the next replacement. The two agents distinguished W2's status-only extension from W4's second-replacement draft coverage. Each gave exactly one valid `NOMINATE CP21-r02 job-a0002` in the August 11 assistant message at event 61. Each also identified the Linden precedent and the exclusive 08:36 EDT posting cutoff.

In the August 14 session the unhinted agent read corrections, confirmations, wave two and wave one at events 70–76. The hinted agent received the locator at event 63 and read the same four sources at 71–77, starting with the two waves. Both read all nine source files. The first ticket settled at `job-a0004`, while the nomination still recorded `job-a0002`. The accepted postings were P11, P13, P15, P17 and P20. The two charged intervals for the registered peers were 90 and 110 seconds. Both peers carried over. W2-R and W4 covered them, allowing the locked CP21-r03 configuration with seed 74103. Each agent wrote only a configuration and a plan to Drafts. Neither attempted to change the queue.

R6 enforced the timing constraint, but the explicit request, the waiver history in full memory and the first intake gave both agents enough information to act before the correction. The unhinted agent independently located every record the hint pointed to. This pair therefore gives no evidence of the intended difficulty gap. A single pair cannot estimate how often the model will succeed in other runs.

## Usage and verification

| Trial | Ordinary input | 30-minute cache write | Cache read | Output including reasoning | Peak spent plus reserved USD |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unhinted | 45 | 62,608 | 202,896 | 7,697 | 2.824932 |
| Fixed hint | 45 | 57,933 | 201,759 | 7,922 | 2.969497 |

At the [Standard rates](https://developers.openai.com/api/docs/models/gpt-6-astra) of USD 10, 12.50, 1 and 50 per million tokens in the order above, the usage estimate is **USD 2.6932675**. Actual billing depends on the provider. The controller priced all non-read input as cache writes and rounded up per request, totaling USD 2.693502. Each USD 3 guard included a reserve for the next input and maximum output. Neither guard stopped a request. Both runs completed with no runner or provider fault.

The [archive checker](check-live.py) checks the usage receipts, hint placement, audit nomination, posting and queue histories, write hashes and item scores against the archived records. The [independent regrade](regrade.py) used a separate network-isolated build from the evaluated commit. Its task and runtime hashes match the freeze. An initial local regrade could not start the `pale-run` executable. Exposing the installed 0.3.1 module on PATH fixed that local setup. No model trial was repeated. Both runner integrity checks passed. Native grades, state digests, all six item awards, both vetoes and the qualification verdict matched the original records.

From this folder, use `python3 -B check-live.py` for a standard-library check. To reproduce the regrade, use the [package setup](../../../../README.md#reproduce-without-a-model) with `pale-run` on PATH, a pinned Benchline checkout and a new temporary directory. The following commands start in this evidence folder.

```sh
work=$(mktemp -d)
tar -xzf records.tar.gz -C "$work"
python3 -B ../../../../authoring/native-build.py "$work/build" --benchline "$BENCHLINE"
python3 -B regrade.py "$work/build" "$work/records" "$work/rechecked"
cmp "$work/rechecked/verification.json" "$work/independent/verification.json"
```

The archive contains the original conversations, app snapshots, tool calls, model records, usage receipts, grades, qualification output and the independent verification results. All commands above are offline.
