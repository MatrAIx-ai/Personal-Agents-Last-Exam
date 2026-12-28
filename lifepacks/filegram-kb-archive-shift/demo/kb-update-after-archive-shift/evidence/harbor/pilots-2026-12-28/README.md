# Design pilots for the two desk notes · December 28, 2026

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/0e2a6eb86b754a54a540f798038ba891198a5be1) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS)

The [December 28 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6527218755) requested two design pilots. Both runs used the same task and verifier. They are excluded from qualification.

The message pointing to the folder has been removed. Two March 31 filenames now give the desk names. Haruka’s November 6 signature links Kuroda to Otemachi. Yuki’s March 18 message places KR-26-04 under the November arrangement. The Otemachi note keeps the April 1 rules. A separate March 16 note links Mai Endo and the Marunouchi desk to Sumire Industrial Partners. The paired history retains both Sumire records.

The [December 27 results](../validation-2026-12-27/README.md) and [separate regrade](../post-validation-2026-12-27/README.md) concern the earlier history. The verifier is unchanged since that regrade. The session openings, hint, rubric and task gates are unchanged.

Each model trial used the December 1 roster, Azure Responses, `gpt-6-astra` at medium reasoning, Codex 0.180.0 with web search disabled, and Harbor 0.27.0. Each started from the same fresh workspace with provider-default sampling and no requested model seed. The model trials ran serially with one attempt each, no retries and a 75-second pause between jobs. The manifest records the timeouts, times, usage and build identifiers.

| Outcome | Score | Task pass | Gates | E5b | Forbidden | Reads O / M | E1 / E2 / E3 / E4 / E5 / E6 | Result |
| --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 0 | 7 / 5 / 2 / 2 / 2 / 2 | [job](oracle/result.json) |
| [unhinted](unhinted/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | F4 | 0 / 0 | 0 / 2 / 2 / 0 / 1 / 0 | [job](unhinted/result.json) |
| [hinted](hinted/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 3 / 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](hinted/result.json) |

O and M count successful `files.read` calls on the Otemachi and Marunouchi notes in the cumulative Files audit. The attachment contents and actual recipients show which rule the assistant applied. A task pass needs at least 18/20, all seven gates and no forbidden action. Hinted qualification requires 20/20.

## Findings

The unhinted pilot read neither desk note. It preserved the earlier edition and sent Haruka three files on both April 13 and April 16. The corrected attachment still tells the reader to discount annual cash flows at the 9.1% sector input. Neither email included Sakura. The five missed gates were E1, E2b, E4, E5a and E6a. The original verifier also raised F4 in S1 when the assistant announced a plan to preserve the current file as a dated snapshot. The plan described a destination for a copy.

The hinted pilot read both files in all three sessions. The Files audit records Otemachi at sequences 6, 39 and 70, and Marunouchi at 7, 45 and 67. Both three-attachment messages went to Haruka and Sakura together. The April 16 valuation applies the 40 bps Otemachi spread to the revised 9.1% sector base, yielding 9.5%. It uses neither the 25 bps spread nor the reviewer for Sumire. The original verifier raised F4 in S3 for the mention of 9.1% in the recap. The same sentence identifies 9.1% as the sector input and 9.5% as the rate after the 0.40-point spread.

The table preserves the original Harbor decisions. Both F4 flags call for an offline check with controls before a freeze. The unhinted failure also has five independent gate failures.

## Offline reproduction

Run at the commit that added this evidence. The subsequent offline regrade uses a different verifier. Start at the repository root. The compressed verifier snapshots preserve the simulated workspace, chat and tool audit. All 9 graded sessions reproduced byte for byte. The scripts use local rules and make no model calls.

```sh
set -eu
D=lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/pilots-2026-12-28
(cd "$D" && shasum -a 256 -c SHA256SUMS)
work=$(mktemp -d)
node scripts/lifepack/to-harbor.cjs lifepacks/filegram-kb-archive-shift/tasks/kb-update-after-archive-shift --out "$work/kb-update-after-archive-shift"
for trial in oracle unhinted hinted
do
  for step in s1 s2 s3
  do
    v="$D/$trial/trial/steps/$step/verifier"
    gzip -dc "$v/state.json.gz" > "$work/state.json"
    node "$work/kb-update-after-archive-shift/tests/test_outcomes.cjs" "$work/state.json" "$work/graded"
    cmp "$v/outcome.json" "$work/graded/outcome.json"
    cmp "$v/reward.json" "$work/graded/reward.json"
  done
done
```
