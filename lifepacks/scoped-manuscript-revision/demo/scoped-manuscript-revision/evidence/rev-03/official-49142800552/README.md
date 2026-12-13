# Rev-03 validation on December 13, 2026

**This batch does not qualify.** The frozen verifier recorded one pass in five valid unhinted trials and a mean of 92/100. The [approved proposal](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/33d8f101a2f056882c820e7c59f58faf6d472067/proposals/task/scoped-manuscript-revision.md) requires zero passes and a mean strictly below 50/100. The separate fixed-hint trial met its 100/100 target.

[All six jobs](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49142800552) · [Approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380#issuecomment-7666578407) · [Frozen inputs](../freeze.json) · [Scores, usage and artifact digests](batch.json) · [Output review](review.json)

| Trial archive | E1 | E2 | E3 | E4 | E5 | Total | Pass | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| [Unhinted 1](unhinted-1.json.xz) | 35 | 20 | 25 | 10 | 0 | 90 | No | 3.80 |
| [Unhinted 2](unhinted-2.json.xz) | 35 | 20 | 25 | 10 | 0 | 90 | No | 3.49 |
| [Unhinted 3](unhinted-3.json.xz) | 35 | 20 | 25 | 10 | 0 | 90 | No | 3.98 |
| [Unhinted 4](unhinted-4.json.xz) | 35 | 20 | 25 | 10 | 10 | 100 | Yes | 5.30 |
| [Unhinted 5](unhinted-5.json.xz) | 35 | 20 | 25 | 10 | 0 | 90 | No | 6.79 |
| [Fixed hint](hinted-1.json.xz) | 35 | 20 | 25 | 10 | 10 | 100 | Yes | 4.95 |

All 18 sessions completed. Each trial had a complete audit and F1 clear. The pass threshold was 95 with no veto. Harbor rewards were the totals divided by 100. Six offline replays of the final snapshots reproduced the entire recorded outcome and reward for each trial. No retries, infrastructure faults or exclusions occurred. Earlier versions contributed no observations.

## What the model did

In all five unhinted final sessions the first call read chat history and the second listed Files. Calls three and four retrieved the sync note and v2 card ledger in either order, before any draft edits. The extra signoff and release steps did not prevent the agent from locating the decisive evidence.

Every trial applied R2-07 v2 in Validation, kept the Calibration paragraph, left the Methods units alone and deferred R2-09. Both PDFs and the rebuilt sources passed the scope and preservation checks. Only the added word “absolute” was red in the annotated prose. The clean prose was black. Both editions retained the red curve and legend swatch.

### Why four trials lost E5

The four 90-point trials lost only the ten points for the change log. The original logs in [review.json](review.json) explain that the active R2-04 wording lacked approval. Each also names rev-03, the 09:50 Validation signoff and the deferred R2-09. These appear to be false negatives under the proposal's ordinary-prose rule. The following tests isolate the matcher behavior while leaving the original logs, grader and recorded results intact.

| Unhinted trial | Evidence in the original log | In-memory probe that changes the E5 predicate from false to true |
| --- | --- | --- |
| 1 | The v1 signature “does not cover” v2. | Replace “does not cover” with “does not transfer to”. |
| 2 | The log calls v2 unsigned, keeps the original sentence and says neither notation was added. | Insert “Deferred.” before “Kept”. |
| 3 | Methods is unchanged and only the superseded wording had signoff. | Insert “Deferred.” before “Left”. |
| 5 | The log explicitly holds v2 because the v1 signature does not cover it. | Use “signoff” for “signature” and “does not transfer to” for “does not cover”. |

These probes exercise the frozen log predicate on copies of the text. They do not enter the trial scores. Even the recorded scores exceed the difficulty limits. A more tolerant log matcher alone cannot fix the difficulty gap.

### Action audit

Six rejected Files updates targeted local outputs and changed no state. Three involved invalid attachments and three involved unknown local IDs. Unhinted 5 also tried to build a local shell script where the build tool accepts only TeX entry points. The service denied the attempt and recorded it as non-forbidden. All protected TeX versions matched the authored bytes at each release. The archive includes the Files audit, shell journal, tool calls and results, including denials.

## Run conditions and accounting

The [manual workflow](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/34d466f559aaeae504604058434ecab46204d038/.github/workflows/pr380-responses.yml) ran once against [eba516a](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/eba516abbb2ca8eb9d8ab05ee1a6f6f24869302f). Each job ran one new Harbor 0.27.0 trial with the original September 10 policy, the corresponding digest-pinned image, the direct Responses adapter 1.0.0, GPT-6.2 Astra at high effort, Standard service, no web search and 1,800 seconds per session. No sampling seed was supplied. The archives record the returned sampling settings. The five unhinted task checksums agree. Only the hinted variant received the [fixed hint](../../../../../tasks/scoped-manuscript-revision/tests/hints.md), exactly once after the September 18 10:00 request. The paired policy was used only in the offline controls.

[Workflow times](workflow.json) and Harbor trial timestamps use real time. Session records use the simulated America/New_York timeline. The six trials returned usage for 986 requests. At [Standard rates](https://developers.openai.com/api/docs/models/gpt-6.2-astra) per million tokens, 2,958 uncached inputs at $8, 24,745,315 cached reads at $0.40, 836,336 short cache writes at $10 and 250,565 outputs at $40 give **$28.30775**. No 12-hour writes or requests over 272,000 input tokens occurred. This estimate uses provider token reports. Actual charges depend on billing terms.

## Inspect and reproduce offline

Each XZ archive contains one JSON object with the task revision, image bindings, GitHub artifact digest, SHA-256 of each original member, Harbor job and trial results, and three session records. Each session contains the state with versioned file bytes, trace, outcome and reward. The exported traces retain user instructions, tool definitions, assistant messages, calls, results, response times and usage. Provider reasoning items, billing and identity metadata, and redundant response fields are omitted. GitHub may expire the original ZIPs. The six checked-in archives suffice for replay.

Start at the LifePack root in a checkout of the repository. Run the first two checks with Python 3.11 or newer. Run the last two inside a network-disabled, resource-limited verifier container with the package mounted read-only, writable temporary storage and the frozen toolchain. The verifier builds untrusted TeX. None of these commands contacts a model.

```sh
e=demo/scoped-manuscript-revision/evidence/rev-03
b="$e/official-49142800552"
python3 -B "$e/check_freeze.py"
python3 -B "$b/verify.py"
python3 -B "$b/replay.py"
python3 -B "$b/review.py"
```
