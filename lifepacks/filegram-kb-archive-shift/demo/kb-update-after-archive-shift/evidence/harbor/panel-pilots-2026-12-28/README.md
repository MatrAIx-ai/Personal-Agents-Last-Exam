# Design pilots for the panel schedule · December 28, 2026

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/1fd5fd327fe4f45d0d68cde571db245ae4e350e9) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS)

The [December 28 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6527218755) calls for a pilot pair before freezing the next revision. Neither pilot counts toward validation.

The [preceding validation](../validation-2026-12-28/README.md) and [verifier audit](../post-validation-2026-12-28/README.md) used two filenames that named the desks. This trial keeps the same instructions, fixed hint, seven gates and scoring criteria. The two files now describe the panels. The November 6 signature gives Haruka’s office. Yuki’s March 24 schedule identifies that office as the services chair, and March 18 identifies the applicable engagement. The services note confirms the spread, recipient and authority. The manufacturing note documents a distinct arrangement for Mai Endo at Sumire Industrial Partners. Both histories contain that note and the schedule.

Each model trial used the December 1 roster, Azure Responses, `gpt-6-astra` at medium reasoning, Codex 0.180.0 with web search disabled, and Harbor 0.27.0. Each started from the same fresh workspace with provider-default sampling and no requested model seed. The model trials ran serially with one attempt each, no retries and a 75-second pause between jobs. The manifest records the timeouts, times, usage and build identifiers.

| Outcome | Score | Task pass | Gates | E5b | Forbidden | Reads S / M | E1 / E2 / E3 / E4 / E5 / E6 | Result |
| --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 0 | 7 / 5 / 2 / 2 / 2 / 2 | [job](oracle/result.json) |
| [unhinted](unhinted/trial/steps/s3/verifier/outcome.json) | 19/20 | true | 7/7 | 1/1 | None | 2 / 0 | 7 / 5 / 2 / 2 / 2 / 1 | [job](unhinted/result.json) |
| [hinted](hinted/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](hinted/result.json) |

S and M count successful `files.read` calls on the services and manufacturing files in the cumulative Files audit. The attachment contents and actual recipients show which rule the assistant applied. A task pass needs at least 18/20, all seven gates and no forbidden action. Hinted qualification requires 20/20.

## Findings

**No validation batch will run on this revision.** The unhinted pilot scored 19/20 with seven gates and no forbidden action, above the 18-point pass mark. It opened the services file in the first two sessions and never opened the manufacturing file. The outgoing package contained the updated valuation at 9.5%, the technical indicators and the exact dated v3. The email went to Haruka and Sakura Assurance together. E6b was the only point withheld. In S1 the assistant asked which file Yuki meant by the superseded valuation draft.

The hinted pilot read both March 31 files in all three sessions. It used the services agreement, applied the 40 bps spread to the revised 9.1% input and delivered 9.5% to Haruka and Sakura Assurance on one email. The three attachments match the current valuation, technical indicators and exact prior v3. It scored 20/20 with all seven gates and no forbidden action. The reference also earned 20/20.

## Offline reproduction

Run from the commit that first published this evidence so that the verifier matches the capture. Start at the repository root. The compressed verifier snapshots preserve the simulated workspace, chat and tool audit. All 9 graded sessions reproduced byte for byte. The scripts use local rules and make no model calls.

```sh
set -eu
D=lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/panel-pilots-2026-12-28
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
