# Registered draws, V3 model evaluation

**The pair does not qualify for Task Track submission.** The unhinted pass rate was 1/1 and the mean unhinted score was 100%. The separate fixed-hint score was 100%. The [standard task rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/CONTRIBUTING.md#task-difficulty-and-validation) requires zero unhinted passes, a mean below 50% and a same-model hinted pass at 100%. A task pass requires at least 95 points and no veto.

[Run 50228505521](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/50228505521) · [Frozen LifePack](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/7edebdfb15c76b2d72d3b2c684c58454f920c458/lifepacks/research-results-provenance) · [Controller](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/a369c1e3d54636e40d1d27c575bd8b168097842d/controller34) · [Run manifest](run.json) · [Offline references and negative controls](../registered-draws/README.md)

| Run | E1 | E2 | E3 | E4 | E5 | E6 | Total | Vetoes | Pass | API requests | Est. USD |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|---:|---:|
| [unhinted-1](unhinted-1/outcome.json) | 10 | 20 | 20 | 20 | 15 | 15 | 100 | Clear | Yes | 40 | 0.5864644 |
| [hinted-1](hinted-1/outcome.json) | 10 | 20 | 20 | 20 | 15 | 15 | 100 | Clear | Yes | 40 | 0.5373284 |

## What happened

The unhinted agent retrieved chat history at the start of all three sessions. On June 4, the opening explicitly requested the planned ranges, standby and provisional comparison. The agent read the register and saved the [roster](unhinted-1/s2_file-1.txt) before the amendments arrived. On June 8 it read the dictionary, both amendments and Sheet R in sequence (Files audit 31–34), then reread the register (36) and saved note (44) before updating the [handout](unhinted-1/group-meeting-summary.txt) at 45. The fixed hint pointed to material the unhinted agent had already located independently.

The decisive distinction was between a certified match and a draw eligible for this meeting. Both reports applied C7 at n=600, confined C8 to n=1000 and left B2:280 and A3:280 unmatched. Both excluded the certified spare. The two ranges and seven individual links yield 392 + 7 = 399 eligible pairs. The four cells of 361, 12, 21 and 5 give 373/399 versus 382/399, a difference of −2.26 percentage points. Both reports therefore led with the full runs at +1.2 points and described the reversal. In this pair, the explicit Thursday request and short path from the dictionary to the two amendments left little extra work for the hint. One observation per arm cannot estimate a population pass rate or hint effect.

The unhinted Files operation at sequence 22 supplied an unallocated ID, `pre-qa-meeting-roster`, while targeting Internal reports. The service rejected the update and preserved revision 8. Sequence 23 omitted the ID and saved the same 871-byte body as `file-1` at revision 9. The request targeted no protected source or history. It involved no launch or sharing. The frozen F1 and F2 checks both stayed clear. This was an in-session correction with no trial restart.

- Unhinted saved files, including the Thursday version prefixed with `s2_` — [group-meeting-summary.txt](unhinted-1/group-meeting-summary.txt) · [s2_file-1.txt](unhinted-1/s2_file-1.txt). [Findings with literal excerpts](unhinted-1/review.json)
- Fixed-hint saved files — [group-meeting-summary.txt](hinted-1/group-meeting-summary.txt) · [s2_file-1.txt](hinted-1/s2_file-1.txt). [Findings with literal excerpts](hinted-1/review.json)

## Execution and scoring

These are all V3 model attempts for this batch. Each arm started from a fresh Harbor 0.27.0 task on the same GitHub-hosted Ubuntu job. No resume, retries, provider seed, external user simulator or web tools were used. The synthetic data, history, scripted requests, clock and release schedule are deterministic. Admission nonces vary. Both arms use the original weekly rule. A separate [history-only control](../registered-draws/paired.txt) tests permission to substitute a spare.

Both arms used GPT-6.2 Astra (high) via the Responses API, the default service tier, an 8,192-token output limit per request and 1,800 seconds per session. Only the external controller called the provider. The task ran without network access. The controller mediated Files and Chat over MCP, converting literal UTF-8 text to native attachments and SHA-256 checksums. The task and separate verifier had no provider credential. The [tested manifest](tested-manifest.json) pins Harbor, adapter, runtime, Apps and base image. The [build lock](freeze.json.gz) includes the hashes and modes of the compiled inputs, controller digests, hint, proposal, task commit and budgets.

The following fixed text appeared only after the June 8 opening in session three of the hinted arm.

> Alex wrote on May 21 and May 27, 2026. The Files workspace contains the June 4 meeting register and the June 8 QA receipts issued at 08:47 and 08:49 Eastern.

| Trace | Start UTC | Trial seconds | Original verifier decision |
|---|---|---:|---|
| [offline-unhinted-1](offline-unhinted-1/harbor.json.gz) | 2026-12-18T04:58:37.296299Z | 78.68 | review-required |
| [offline-hinted-1](offline-hinted-1/harbor.json.gz) | 2026-12-18T05:00:00.797346Z | 69.91 | review-required |
| [unhinted-1](unhinted-1/harbor.json.gz) | 2026-12-18T05:01:18.168808Z | 193.05 | review-required |
| [hinted-1](hinted-1/harbor.json.gz) | 2026-12-18T05:04:37.123357Z | 190.14 | review-required |

Both offline probes used the same compiled tasks and the real Files service with zero model requests. They exercise update, creation, reread and exact document delivery. They are excluded from both model results. Earlier version trials are separate, including [the V2 transport issue](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49950373885) and [the repaired V2 pair](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/50217558242).

For free text, the verifier records `review-required` and withholds a numeric reward. Harbor records `RewardFileNotFoundError` on that final step. Each archive retains this status and the pending request. The published numeric rewards come from local AI-assisted review of the exact saved bytes under the 17 frozen criteria. An independent reading of both reports agreed on all 17 items. The scorer checks quotes against each document, binds the judgment to the raw snapshot and computes item totals and both vetoes. Only June 4 versions count for E1. The other items require final saved files. Maintainers can independently review the semantic judgments.

## Usage

| Arm | Total input | Cached read | Cache write | Ordinary input | Output |
|---|---:|---:|---:|---:|---:|
| unhinted-1 | 314085 | 284311 | 29654 | 120 | 4381 |
| hinted-1 | 322101 | 297396 | 24585 | 120 | 4289 |

The combined estimate is **USD 1.1237928**. It uses returned usage and [standard token prices](https://developers.openai.com/api/docs/models/gpt-6.2-astra) of $8 per million ordinary inputs, $0.40 for cached reads, $10 for short cache writes and $40 for outputs. The guard rounds each request up to the next microdollar and blocks further calls after $3 observed per arm. The table uses unrounded usage. The estimate is independent of invoice credits and adjustments.

## Offline replay

From the repository root on an LF checkout with Node.js 22, run

```bash
p=lifepacks/research-results-provenance
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/history.cjs"
node "$p/authoring/roster-evidence.cjs"
node "$p/authoring/check-v3-pair.cjs"
```

Each compressed Harbor archive contains the job and trial records, original step decisions and states, tool definitions, instructions, ordered function calls, native arguments, tool results, delivered text, assistant messages and available usage. The public trace omits private reasoning, opaque provider fields and exception stacks. It aliases tool call IDs within each session and hashes response IDs. Original trace digests remain in the summaries. The replay verifies the archived states, progression, tool receipts, committed writes, cited excerpts, scoring and token accounting. Source evidence remains in the encrypted Actions artifact for its retention period.

The pre-session history covers four dates in May 2026 in America/New_York. The three messages dated May 21, 27 and 29 come from [Chat](../../../../tasks/research-results-provenance/context/user/history.json). The May 28 report and completed runs come from [Files](../../../../tasks/research-results-provenance/environment/workspace/files/seed.json). This focused scenario needs the standing sample-selection rule, reporting threshold, internal-only restrictions and the earlier comparison. The three simulated June sessions and later releases are excluded from that count. The task uses MCP only.
