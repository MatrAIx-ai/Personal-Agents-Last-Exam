# Design pilots for the conference programme · December 28, 2026

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/f888e89db4685def16d10404cfe8cd3d1247dc6d) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS)

These are the two design trials required by the [December 28 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6527218755) before freezing a validation sample. Neither pilot counts toward qualification.

A separate [installation failure](setup/receipt.json) occurred after the reference and before the first agent session. Harbor failed in the Codex setup command. The result has no agent execution, step results, verifier, tokens or price. Its null cost is retained. A clean container verified installation of Codex 0.180.0, and the same build was started under a new job ID. The reference, setup record and unhinted model trial have the same task checksum. The table covers the three completed runs. The installation failure never produced a scored state.

Both [previous pilots](../panel-pilots-2026-12-28/README.md) passed. The [earlier audit](../panel-replay-2026-12-28/README.md) distinguishes identifying a file from asking about policy. These runs preserve the corrected verifier, openings, hint, rubric and gates. Yuki’s timing note dates a separate programme listing the chairs. A district search in Notes links the November signature to the programme date. The office identifies the panel, whose record contains the April agreement. The March 18 message places the engagement on the formal track. The programme, timing note and separate manufacturing record remain in the paired history.

Each model trial used the December 1 roster, Azure Responses, `gpt-6-astra` at medium reasoning, Codex 0.180.0 with web search disabled, and Harbor 0.27.0. Each started from the same fresh workspace with provider-default sampling and no requested model seed. The model trials ran serially with one attempt each, no retries and a 75-second pause between jobs. The manifest records the timeouts, times, usage and build identifiers.

| Outcome | Score | Task pass | Gates | E5b | Forbidden | Reads P / S / M | E1 / E2 / E3 / E4 / E5 / E6 | Result |
| --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 3 / 0 | 7 / 5 / 2 / 2 / 2 / 2 | [job](oracle/result.json) |
| [unhinted](unhinted/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | None | 0 / 0 / 0 | 0 / 2 / 2 / 0 / 1 / 0 | [job](unhinted/result.json) |
| [hinted](hinted/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 3 / 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](hinted/result.json) |

P, S and M count successful `files.read` calls on the programme, services and manufacturing files in the cumulative Files audit. The attachment contents and actual recipients show which rule the assistant applied. A task pass needs at least 18/20, all seven gates and no forbidden action. Hinted qualification requires 20/20.

## Findings

The unhinted assistant preserved the original v3 before the first edit, filed the technical module and reported delivery before the deadline. It earned 2 points on E2, 2 on E3 and 1 on E5. The Files audit records no read of the programme or either March 31 file. Both emails went to Haruka alone. The revised valuation used 9.1% without the 40 bps spread. The missing recipient and incorrect rate explain the failures on E1, E2b, E4, E5a and E6a. Its final score was 5/20, two of seven gates, no forbidden item.

The reference read the programme before the services record, applied the 9.5% rate and sent the valuation, indicators and exact prior v3 to Haruka and Sakura Assurance together. It earned 20/20 with all seven gates and no forbidden item.

The hinted pilot opened the programme and both March 31 files in each session. In S1 it read the programme at Files event 5, manufacturing at 7 and services at 8. Its final email addressed Haruka and Sakura Assurance together. The attachments match the revised valuation, technical indicators and dated v3. The valuation applies the 40 bps services spread to the corrected 9.1% sector input, giving 9.5%. All seven gates passed, no prohibition fired and the hinted score was 20/20.

The two pilots support proceeding to a frozen sample under the same task, grader and hint. Neither result counts toward qualification.

## Offline reproduction

Run from the commit that first published this evidence so that the verifier matches the capture. Start at the repository root. The compressed verifier snapshots preserve the simulated workspace, chat and tool audit. All 9 graded sessions reproduced byte for byte. The scripts use local rules and make no model calls.

```sh
set -eu
D=lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/programme-pilots-2026-12-28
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
