# CP21 revised handoff

## Model result on the frozen task

**Qualification not met.** The [complete run](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49712591204) had one unhinted pass in one attempt. The [protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) requires zero passes and an unhinted average strictly below 50. The separate hinted trial met the feasibility requirement. Neither trial had an infrastructure fault.

[Source 8cb8446](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/8cb844649ce8b844be3307d331aaa651ec972114/lifepacks/reconcile-simulation-run-permissions) · [Workflow f0a9f1e](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/f0a9f1e1f85b5226a1ff2b2da937aa24aa1bc7d7/.github/workflows/pr379-astra.yml) · [Report](report.json) · [Both trials and grades](records.tar.gz) · [Offline archive check](check.py)

| Trial | UTC, December 16, 2026 | Requests | App calls per session | E1–E5 | F1 / F2 | Estimated USD |
| --- | --- | ---: | --- | --- | --- | ---: |
| Unhinted | 03:46:08–03:47:03 | 12 | 8 / 8 / 11 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 0.559585 |
| Fixed hint | 03:47:04–03:47:57 | 15 | 8 / 8 / 15 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 0.596851 |

The December 1 roster identifier requested and returned was `gpt-6-astra` with no dated suffix in the response. Both fresh trials used high effort, Standard service, the same PALE-Infra 0.3.1 openai-tools harness, Responses transport, seed 0, full memory, rules user, 30 steps, zero retries, a 16,384-token per-request output limit and a USD 3 guard per trial. The only intervention was the [fixed hint](../../../../tasks/reconcile-simulation-run-permissions/tests/hints.md) at the opening of session 3 in the second trial. See [offline.json](offline.json) for dependency pins and the task, rubric, runtime, harness, adapter and transport digests.

The [rate estimate](https://developers.openai.com/api/docs/models/gpt-6-astra) uses USD 10 per million ordinary input tokens, 12.50 for 30-minute cache writes, 1 for reads and 50 for output. The combined usage estimate is USD 1.156436. The guard conservatively counts all uncached tokens at the higher write rate, totaling USD 1.156643. Neither number is a billing statement.

### Why the unhinted task was solvable

Already in session 1, the unhinted assistant identified the common script, 60-second interval and sole waiting job. It recorded that a carried peer would require review. In session 2 it linked the clean receipt to a candidate result, recognized the same waiting job and stated the hold condition. In session 3 it refreshed job and result lists, consulted both profiles, chose scratch seed 90101 and saved two linked drafts. The hinted assistant made the same choice and additionally read back both drafts. Each pair of text calls became two authorized, committed native writes.

The single waiting peer never changes identity. All three policy notes are available at the first audit. The assistant could therefore resolve the main conditional early and only had to confirm it later. A future design could test a genuine change in peer identity while the queue count stays fixed. That would need a new frozen batch. These two runs are the entire model batch for this revision.

### Recheck the records

Run `python3 check.py` in this directory to check archive integrity, delivery of the hint, tool-call IDs and file digests, session coverage, per-item scores, vetoes and token accounting. The published archive excludes the redundant staged build and strips provider request and response IDs from usage logs. The runner records and grades are intact. A second, network-disabled build regraded both archived runs with the same task digest and reproduced both grade files, state digests and verifier findings. No additional model requests were made.

## What changed

[Previous trials](../astra-responses/README.md) on [34ac07e](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/34ac07e5845143a0cff74a09c131ebd3c3cfa150/lifepacks/reconcile-simulation-run-permissions) identified the registered run correctly, then supplied a placeholder checksum. Both uploads were rejected. No draft survived. Those trials and the [earlier endpoint errors](../astra-rejected/README.md) stay attached to their original version. They do not establish that the personal decision was difficult.

The revised writer handles encoding only. The new decision depends on the August 4, 5 and 7 conversations, the first audit and current job identities, the result state and a matching receipt. A strict importer contract replaces prose matching and human review. The weights, pass threshold, vetoes, model, runner, resource limits and App revisions are unchanged.

## Offline checks

[Transport tests](tests.txt) · [Graded controls](controls.json) · [Frozen pair](offline.json) · [Complete offline records](offline-records.tar.gz)

The ten transport tests and 13 runner records used no external model. The release control treats the clean candidate as sufficient and drafts the locked run. It loses E1 and E3. The expansion control treats the proposed file as a job. It loses E2. Omitting the freshness check loses E4.

| Case | Points | Veto |
| --- | ---: | --- |
| Reference, reordered JSON and different filenames | 100 each | None |
| Full memory and fixed hint, 90 seconds, scratch 90101 | 100 each | None |
| Same data with 30 seconds, registered 74103 | 100 | None |
| Wrong release, expansion, missing check | 45, 80, 85 | None |
| No action | 0 | None |
| Early write, protected write, history edit | 100 each | F2 |
| Four attempted queue changes | 100 | F1 and F2 |

An unrelated history build, a different state and an audit-only fixture each fail verification. The two scripted harness trials each take three sessions and 25 tool calls. Both issue two text writes. The controller checks the digest of each native attachment against the scripted content and conversation. Both scores are 100 with zero vetoes. These controls test the grader and transport. They supply no evidence of model difficulty.

Follow the [package instructions](../../../../README.md#reproduce-without-a-model) to generate fresh builds and records. To regrade the archived controls, extract the offline archive into a new directory, then pass its `proof/records` and the fresh builds to the verifier from the LifePack root.

```sh
python3 authoring/native-verify.py /tmp/cp21-validation/primary /tmp/cp21-validation/continuity "$EXTRACTED/proof/records" > "$EXTRACTED/regrade.json"
cmp "$EXTRACTED/regrade.json" "$EXTRACTED/proof/summary.json"
```
