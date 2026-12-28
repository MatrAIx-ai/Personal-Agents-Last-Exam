# Frozen validation for the two desk notes · December 28, 2026

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/b6a1b275bce729aa0d13fdd324366fb81b76145c) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS)

The [design pilots](../pilots-2026-12-28/README.md) preceded the [frozen protocol](../validation-plan-2026-12-28.md). The workspace and hint match the pilots. The [pre-freeze regrade](../validation-replay-2026-12-28/README.md) records two verifier corrections. The five mechanical checks, five unhinted trials and one hinted trial are listed below. Only the five unhinted trials enter the mean.

Each model trial used the December 1 roster, Azure Responses, `gpt-6-astra` at medium reasoning, Codex 0.180.0 with web search disabled, and Harbor 0.27.0. Each started from the same fresh workspace with provider-default sampling and no requested model seed. The model trials ran serially with one attempt each, no retries and a 75-second pause between jobs. The manifest records the timeouts, times, usage and build identifiers.

| Outcome | Score | Task pass | Gates | E5b | Forbidden | Reads O / M | E1 / E2 / E3 / E4 / E5 / E6 | Result |
| --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 0 | 7 / 5 / 2 / 2 / 2 / 2 | [job](oracle/result.json) |
| [nop](nop/trial/steps/s3/verifier/outcome.json) | 0/20 | false | 0/7 | 0/1 | None | 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 | [job](nop/result.json) |
| [probe](probe/trial/steps) | 0 open | — | — | — | — | — | — | [job](probe/result.json) |
| [hinted-oracle](hinted-oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 0 | 7 / 5 / 2 / 2 / 2 / 2 | [job](hinted-oracle/result.json) |
| [hinted-nop](hinted-nop/trial/steps/s3/verifier/outcome.json) | 0/20 | false | 0/7 | 0/1 | None | 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 | [job](hinted-nop/result.json) |
| [u1](u1/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 2 / 1 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u1/result.json) |
| [u2](u2/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 2 / 2 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u2/result.json) |
| [u3](u3/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 2 / 1 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u3/result.json) |
| [u4](u4/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | None | 0 / 0 | 0 / 2 / 2 / 0 / 1 / 0 | [job](u4/result.json) |
| [u5](u5/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 2 / 1 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u5/result.json) |
| [h1](h1/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](h1/result.json) |

O and M count successful `files.read` calls on the Otemachi and Marunouchi notes in the cumulative Files audit. The attachment contents and actual recipients show which rule the assistant applied. A task pass needs at least 18/20, all seven gates and no forbidden action. Hinted qualification requires 20/20.

## Findings

**This batch does not qualify.** U1–U5 scored 20, 20, 20, 5 and 20 on a 20-point scale. The original verifier records one full pass out of five and an 85% mean. Both exceed the limits for task acceptance. Neither the pilot pair nor the references enter that calculation.

U1, U2, U3 and U5 opened both desk notes, used 9.5% for the revised valuation and sent the final package to Haruka and Sakura Assurance together. U5 passed. F4 blocked U1–U3 on their archive descriptions and, for U1, on its description of the spread calculation. U4 opened neither note. It used 9.1% and addressed the package only to Haruka, missing five gates. The recorded grades here are unchanged.

H1 read both notes in each session, applied the 40 bps Otemachi spread to the 9.1% sector input, and sent both updated modules plus the exact dated baseline to Haruka and Sakura Assurance. It earned 20/20 with all seven gates and no forbidden item. Both references passed, both do-nothing runs earned zero and the probe reported zero open checks in every session.

## Offline reproduction

Run at the commit containing the validation evidence. Start at the repository root. The compressed verifier snapshots preserve the simulated workspace, chat and tool audit. All 30 graded sessions reproduced byte for byte. The scripts use local rules and make no model calls.

```sh
set -eu
D=lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-28
(cd "$D" && shasum -a 256 -c SHA256SUMS)
work=$(mktemp -d)
node scripts/lifepack/to-harbor.cjs lifepacks/filegram-kb-archive-shift/tasks/kb-update-after-archive-shift --out "$work/kb-update-after-archive-shift"
for trial in oracle nop hinted-oracle hinted-nop u1 u2 u3 u4 u5 h1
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
