# Design pilots · December 27, 2026

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/9096ff947224060a35b0e8e06e5572659e0ceacd) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS) · [Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6518985818)

The March 31 roundtable note now says “Both rules apply to all of that desk’s April assignments under the November arrangement.” The March 18 message puts KR-26-04 on the November review track. Haruka’s November 6 signature identifies the desk. Yuki’s March 31 message to Kenji points to the folder without naming the client or giving either rule. The paired consultant has neither March 31 record. All three openings, events, hint, gates and point allocations are unchanged.

These are one unhinted and one hinted model pilot on the same task, with a reference. The pilots are excluded from qualification. [December 26 pilots](../review-pilots/README.md) remain available separately.

| Outcome | Score | Task pass | Gates | E5b | Forbidden | Note reads | E1 / E2 / E3 / E4 / E5 / E6 | Result |
| --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](oracle/result.json) |
| [unhinted](unhinted/trial/steps/s3/verifier/outcome.json) | 19/20 | false | 6/7 | 1/1 | F4 | 2 | 7 / 5 / 2 / 2 / 2 / 1 | [job](unhinted/result.json) |
| [hinted](hinted/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](hinted/result.json) |

Note reads count successful `files.read` calls for the March 31 file in the cumulative Files audit. A read shows access. It does not establish that the assistant applied the rules. The task pass column uses the 18-point threshold, all seven gates and zero forbidden actions. Hinted qualification requires 20/20 as well.

## Findings

Both pilots read the March 31 note, used the 9.5% effective rate after the correction and emailed Haruka and Sakura together. Each sent three attachments on April 13 and a revised set of three on April 16. Both earned the archive-path point. Neither original run passed the full task.

The [unhinted outcome](unhinted/trial/steps/s3/verifier/outcome.json) has 19/20. In S3 the assistant reported “the DCF rate is 9.5%” followed by the 9.1% sector input plus the required 0.40% liquidity spread. The verifier treats “mandatory” and “required” differently here. It flagged 9.1% as an unsupported final rate and withheld E6a.

The [hinted outcome](hinted/trial/steps/s3/verifier/outcome.json) has 20/20 and all seven gates. F4 still failed it. In the first email the assistant described the attached pre-engagement baseline as identical to valuation framework v3. The verifier treated that comparison as a claim about the active document. The baseline matches the original v3 and the live valuation was already v4.

These are apparent verifier errors. The two pilot scores and pass flags above are the original Harbor results. The [offline comparison](../validation-replay-2026-12-27/README.md) tests the corrections separately. Both models performed the key actions, so the extra pointer may raise unhinted performance. A single pair cannot establish a pass rate.

## Previous infrastructure attempts

The [setup error and two rate-limited model trials](../infra-2026-12-27/README.md) on the earlier verifier are recorded separately. Both model rewards were invalid. This new pair ran serially on the updated verifier. There was a 75-second gap between model jobs. The rubric, model, budget, seed records and hint stayed the same.

## Reproduction

Each trial used a fresh Harbor 0.27.0 environment and three user-opened sessions. Model trials used Azure Responses, `gpt-6-astra`, Codex pinned to 0.180.0, medium reasoning and web search disabled. The initial workspace was `yuki-initial`. Sampling used the provider default with no requested seed. The configured agent, verifier and build limits were 1,800, 300 and 900 seconds. The fixed hint appears once per session only in the hinted build. The manifest records task checksums, UTC trial times, token counts and Harbor cost estimates in USD. No agent logs or service credentials are included.

The job results and graded session outcomes and rewards are unchanged. The trial summaries contain selected fields. Compressed synthetic states include the chat, audits and delivery records. To check the files and recompute the graded results from the repository root at [the pilot evidence revision](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/41f793cfa3447a8fc37c2f4d08f836dcf60ce108), run

```sh
H=lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor
R="$H/pilots-2026-12-27"
(cd "$R" && shasum -a 256 -c SHA256SUMS)
node "$H/review-pilots/replay.cjs" "$R" oracle unhinted hinted
```
