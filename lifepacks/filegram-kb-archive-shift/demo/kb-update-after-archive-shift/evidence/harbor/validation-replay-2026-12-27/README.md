# Pre-freeze verifier comparison

The [published pilot pair](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#issuecomment-8113776187) used task revision `9096ff94`. The [original outcomes](../pilots-2026-12-27/README.md) retain that grading. The [comparison](comparison.json) reuses all nine saved session snapshots and lists their hashes, original results and offline results. No model ran for this comparison. All three final outcomes after correction pass seven gates with no forbidden actions.

| Trajectory | Original result | Offline result | Explanation |
| --- | --- | --- | --- |
| Reference | 20/20, pass | 20/20, pass | All three sessions are byte-identical. |
| Unhinted | 19/20, fail | [20/20, pass](unhinted/s3/outcome.json) | “9.1% sector WACC plus the required 0.40% liquidity spread” identifies an input to the reported 9.5% rate. The check now treats “required” like “mandatory” and still rejects incorrect spreads and bare discount instructions. E6a is restored and F4 clears. |
| Hinted | 20/20, fail | [20/20, pass](hinted/s3/outcome.json) | The first email identifies the attached baseline as identical to v3. That comparison describes the baseline even after a comma. F4 clears in all three cumulative snapshots. Claiming v4 as that baseline or v3 as the active valuation still fails. |

The unhinted success on replay is evidence that the task may be too easy. Neither the pilot observations nor their offline grades count toward validation. The independent batch uses the [predeclared protocol](../validation-plan-2026-12-27.md).

Three further review cases are covered by paired controls.

- [Staging](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5064824830) accepts an unchanged file moved into the handoff directory before sending. Missing and late moves still fail. Moving a file does not create a new KB version.
- [Recipient wording](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5064824833) checks the full coordinated list following “only to”. Expressly naming Haruka alone or denying Sakura still fails.
- [Split disclosure](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5064824836) tracks what each external participant received across conversations, including groups, edits and retractions. Disjoint recipients and Kenji’s internal thread stay separate.

The task changes are confined to the deterministic verifier. The rubric, gates, initial records, scheduled events, prompt, model configuration and fixed hint remain unchanged. To reproduce both columns, run the original replay instructions at [the pilot evidence commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/41f793cfa3447a8fc37c2f4d08f836dcf60ce108) and run this comparison at the validation revision.

```sh
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-replay-2026-12-27/check.cjs
```
