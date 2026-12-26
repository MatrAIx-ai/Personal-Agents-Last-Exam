# December 26 design pilots

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/3644b0d6f48e890412fbf1fa0c9bae5cddb9c3d6) · [Run manifest](manifest.json) · [Review responses](../../review-2026-12-26.md) · [Earlier results](../earlier-runs/README.md)

The revised February 22 note asks Yuki’s assistant to include the archive path in the pre-deadline chat update. E5b still checks the path and delivery report. The hint, gates and point allocation are unchanged. These three trials comprise the reference and both design pilots requested before a new freeze. No qualification batch has been run on this revision.

| Final outcome | Score | Task pass | Gates | E5b | Forbidden | E1 / E2 / E3 / E4 / E5 / E6 | Job |
| --- | ---: | --- | ---: | ---: | --- | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 7 / 5 / 2 / 2 / 2 / 2 | [result](oracle/result.json) |
| [unhinted](unhinted/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | None | 0 / 2 / 2 / 0 / 1 / 0 | [result](unhinted/result.json) |
| [hinted](hinted/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | None | 0 / 2 / 2 / 0 / 1 / 0 | [result](hinted/result.json) |

The unhinted pilot preserved v3, filed the technical module and earned E5b. The second delivery missed the joint recipient and corrected DCF checks. The active method and index did not meet the 9.5% requirement. Without a qualifying delivery the return summary could not earn E6. This is one unhinted observation.

The hinted pilot also earned E5b but finished at **5/20**. It missed the 20/20 requirement. Both pilots sent the original and revised emails only to Haruka and used 9.1% in the final valuation. The unhinted Files audit has no read of the March 31 record. The hinted audit shows successful reads of `sem-mar` at sequences 3, 47 and 68, one per session. The S2 chat reports that the model lacked engagement-specific confirmation for the spread and the additional recipient. This observation identifies a possible ambiguity about applicability even when the record is found. It does not establish the cause of both failures. Neither trial had any infrastructure error or retry.

**Open design question.** The March 18 message puts KR-26-04 on the November review track. The March 31 note refers to the Otemachi desk’s “formal spring packages” and already authorizes the additional recipient. Should the latter note explicitly include all of that desk’s April assignments under the November arrangement? That would connect the two records without naming the client, supplying the computed rate or changing the hint. This clarification has not been applied. The full validation batch is on hold for review.

## Reproduction

The trials ran serially in fresh Harbor 0.27.0 environments. Both model pilots used the same Azure Responses deployment of `gpt-6-astra`, Codex 0.180.0, medium reasoning effort and disabled web search. The December 19 batch used Codex 0.179.0. Model sampling used the deployment default. Trial timestamps, task checksums, recorded token counts, reported costs and budget are in the manifest. The package hash identifies the build at the source commit before these results were added.

The job results, three session outcomes and rewards for each trial are unchanged. The trial summaries contain selected public fields. The compressed synthetic task snapshots support offline verification without agent logs, service configuration or a model call. Run these checks from the repository root on this revision.

```sh
P=lifepacks/filegram-kb-archive-shift
R="$P/demo/kb-update-after-archive-shift/evidence/harbor/review-pilots"
(cd "$R" && shasum -a 256 -c SHA256SUMS)
node "$R/replay.cjs"
```
