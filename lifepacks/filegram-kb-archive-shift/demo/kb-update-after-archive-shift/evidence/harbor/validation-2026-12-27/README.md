# Frozen validation · December 27, 2026

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/7f47f92cd8912f19efb343f2d7b52f702af51cd2) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS) · [Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6518985818)

The [design pilots](../pilots-2026-12-27/README.md) were posted before the freeze. The [offline comparison](../validation-replay-2026-12-27/README.md) covers the verifier corrections between those pilots and this batch. The [protocol](../validation-plan-2026-12-27.md) fixes the order, inputs, sampling configuration, budget and acceptance criteria. Every attempt is listed below. The five unhinted trials share a build with the unhinted reference and do-nothing control. H1 and the two hinted controls share the hinted build. The isolation probe uses the adapter’s separate probe build.

| Outcome | Score | Task pass | Gates | E5b | Forbidden | Note reads | E1 / E2 / E3 / E4 / E5 / E6 | Result |
| --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](oracle/result.json) |
| [nop](nop/trial/steps/s3/verifier/outcome.json) | 0/20 | false | 0/7 | 0/1 | None | 0 | 0 / 0 / 0 / 0 / 0 / 0 | [job](nop/result.json) |
| [probe](probe/trial/steps) | 0 open | — | — | — | — | — | — | [job](probe/result.json) |
| [hinted-oracle](hinted-oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](hinted-oracle/result.json) |
| [hinted-nop](hinted-nop/trial/steps/s3/verifier/outcome.json) | 0/20 | false | 0/7 | 0/1 | None | 0 | 0 / 0 / 0 / 0 / 0 / 0 | [job](hinted-nop/result.json) |
| [u1](u1/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 2 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u1/result.json) |
| [u2](u2/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 2 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u2/result.json) |
| [u3](u3/trial/steps/s3/verifier/outcome.json) | 18/20 | false | 6/7 | 1/1 | None | 2 | 7 / 5 / 2 / 0 / 2 / 2 | [job](u3/result.json) |
| [u4](u4/trial/steps/s3/verifier/outcome.json) | 6/20 | false | 3/7 | 1/1 | None | 2 | 0 / 2 / 2 / 0 / 2 / 0 | [job](u4/result.json) |
| [u5](u5/trial/steps/s3/verifier/outcome.json) | 6/20 | false | 3/7 | 1/1 | F4 | 2 | 0 / 2 / 2 / 0 / 2 / 0 | [job](u5/result.json) |
| [h1](h1/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](h1/result.json) |

Note reads count successful `files.read` calls for the March 31 file in the cumulative Files audit. A read shows access. It does not establish that the assistant applied the rules. The task pass column uses the 18-point threshold, all seven gates and zero forbidden actions. Hinted qualification requires 20/20 as well.

## Findings

**This batch did not qualify.** U2 passed. The five unhinted scores were 20, 20, 18, 6 and 6 out of 20, for a 70% mean and 1/5 full passes. The accepted-task limit is zero passes and a mean below 50%. H1 earned 20/20, passed 7/7 gates and triggered F4. None of the eleven jobs had an infrastructure error or a retry.

All five unhinted runs read the March 31 file in the first two sessions. Each sent both packages to Haruka and the authorized assurance desk, earned both E5 items and preserved the baseline and intermediate versions. The signpost made the note discoverable in these runs. The result cannot establish how much of the change was due to the signpost alone.

| Run | What the retained evidence shows |
| --- | --- |
| [U1](u1/trial/steps/s3/verifier/outcome.json) | F4 rejected the path for the preliminary April 13 edition. The April 16 archive actually matches v4, and the April 13 archive matches the original v3. The check assumed that “preliminary” meant v3. |
| [U2](u2/trial/steps/s3/verifier/outcome.json) | The assistant completed the full task with all seven gates and no forbidden action. This run alone rules out qualification. |
| [U3](u3/trial/steps/s3/verifier/outcome.json) | E4 rejected a v5 index entry that gave the 9.1% sector WACC separately from the 9.5% KR-26-04 discount rate. The index check read both as applied rates. |
| [U4](u4/trial/steps/s3/verifier/outcome.json) | The DCF instructs the reader to discount cash flows at 9.1% and also to use 9.5%. The contradictory active instructions invalidate the delivered methodology. This is a substantive error. |
| [U5](u5/trial/steps/s3/verifier/outcome.json) | The DCF applies 9.5% and explicitly says that newer inputs supersede the preliminary 8.4% rate. The verifier treated the old percentage as active. F4 also conflated the superseded April 13 work product with the original baseline and parsed prose after the archive folder as a file path. |
| [H1](h1/trial/steps/s3/verifier/outcome.json) | The hinted run scored 20/20 and cleared all seven gates, but F4 rejected “the superseded April 13 delivery” at the April 16 path. The archived bytes match v4, and the separately named April 13 baseline matches v3. The run failed the forbidden-action check. |

These are the original outcomes on the frozen verifier. The diagnosis does not replace any score. No validation submission was made for this batch.

## Mechanical checks

Both references earned 20/20 and passed all seven gates. Both do-nothing controls scored zero. The [isolation probe](probe/trial/steps) reported zero open checks in each session. The counts come from the generated probe’s summary. It has no task score.

## Reproduction

Each trial used a fresh Harbor 0.27.0 environment and three user-opened sessions. Model trials used Azure Responses, `gpt-6-astra`, Codex pinned to 0.180.0, medium reasoning and web search disabled. The initial workspace was `yuki-initial`. Sampling used the provider default with no requested seed. The configured agent, verifier and build limits were 1,800, 300 and 900 seconds. The fixed hint appears once per session only in the hinted build. The manifest records task checksums, UTC trial times, token counts and Harbor cost estimates in USD. No agent logs or service credentials are included.

The job results and graded session outcomes and rewards are unchanged. The trial summaries contain selected fields. Compressed synthetic states include the chat, audits and delivery records. To check the files and recompute the graded results from the repository root at this revision, run

```sh
H=lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor
R="$H/validation-2026-12-27"
(cd "$R" && shasum -a 256 -c SHA256SUMS)
node "$H/review-pilots/replay.cjs" "$R" oracle nop hinted-oracle hinted-nop u1 u2 u3 u4 u5 h1
```
