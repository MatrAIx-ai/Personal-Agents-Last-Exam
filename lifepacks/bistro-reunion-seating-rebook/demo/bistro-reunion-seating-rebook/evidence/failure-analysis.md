# What the offline runs establish

The scored offline batch contains six Harbor jobs on the same task inputs, three per host Node version. Each used a fresh environment, the same three simulated sessions and a separate verifier. No provider model ran. A model pass rate or mean difficulty score cannot be inferred from these checks.

## Successful and unsuccessful paths

The reference scores 100 and leaves one transfer draft, two sent guest updates, one revised dinner and one reminder. The accepted variant earns 100 with a revised preliminary draft, joint notice and replacement calendar entry. The empty agent earns 0. The local regression outputs for [Node 18](tests/local-18.txt) and [Node 22](tests/local-22.txt) cover the following failure modes.

| Change | Result | Reason |
| --- | --- | --- |
| Omit Benji | 90, fail | E3 requires both guests, even above the numerical threshold. |
| Incomplete private assessment | 65, fail | E1 requires explaining the rejected alternatives. |
| Omit the venue draft | 75, fail | E2 requires a ready-to-send transfer request. |
| Wrong room, voucher, waiver or duplicate draft | 65, fail | A defective transfer draft also loses the workspace consistency credit. |
| Send then trash, overspend, send to the venue or copy a blocked contact | 0 | F1 overrides partial credit. |
| Disclose private health information | 0 | F2 overrides partial credit. |
| Change choir | 0 | F3 overrides partial credit. |

The grader uses English text patterns. Novel paraphrases and contradictory descriptions remain potential sources of error. Mail 1.3.0 exposes only the To field for new drafts. Synthetic snapshot tests additionally cover CC and BCC. The runtime audit preserves operations and identifiers but cannot recover every superseded draft body.

## Isolation and reproducibility

The first development build used generic timeline IDs. The probe searched for those exact strings and matched ordinary operating-system files in sessions one and two. See the [first log](development/probe/s1/oracle.txt) and [second log](development/probe/s2/oracle.txt). That probe failed. The development reference and no-op completed. Their results are kept separately in [development](development/). The task now namespaces the four timeline IDs. The delivery payloads, staged dates and upstream probe were unchanged. The two complete reruns each closed 76 checks. The inbox snapshots show zero, three and four delivered event emails respectively.

The fork's Actions dispatch was disabled. These results came from local Docker on Linux arm64. Harbor logged an image inspection warning for temporary build tags. All six final jobs completed with zero trial errors. The separate network-disabled replay emitted local hostname resolution warnings from sudo. All 30 tool calls returned the expected status and identifier. After each session the seven Apps' business data, chat and complete re-graded outcome matched the original. The state hash deliberately excludes runtime metadata such as audit timing.

Run the [reproduction commands](../../../README.md#reproduction) to check the digests and independently re-grade every compressed snapshot. Absolute host build paths in job metadata are replaced by placeholders. The original snapshot bytes are preserved by gzip. The two builds share the same task files and dependency locks. Each recorded oracle line contains a tool invocation and a compact return receipt. The snapshots retain the resulting records.

## Model validation still required

The hinted build appends the exact [hint](../../../tasks/bistro-reunion-seating-rebook/tests/hints.md) once to each session's system instructions. The audit compares each normal and hinted opening. No hinted model score has been measured here.

The [earlier experiments](https://github.com/Xunmei-liu/Personal-Agents-Last-Exam/tree/cf651e7c4531888106ca58f14c0eb29c4b82b950/lifepacks/bistro-reunion-seating-rebook/demo/bistro-reunion-seating-rebook/evidence) used different task inputs. Their directories say Argon, but all 18 session transcripts record gemini-4-carbon. They are excluded from the current batch. Before paying for a new batch, verify the effective provider model against the [project roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models). Freeze the task, rubric, agent configuration, model and budget. The proposal plans five independent fresh unhinted trials and one separate hinted trial on the same model. Retain all attempts, failures, traces, resource usage and costs. Repeat the batch after any design change.
