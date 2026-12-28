# Frozen validation for the conference programme · December 28, 2026

[Source commit](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/5b8ea3f19a0c172ac1e1ba504fe0fc8df4a9ab43) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS)

The [conference programme pilots](../programme-pilots-2026-12-28/README.md) preceded the [frozen protocol](../programme-validation-plan-2026-12-28.md). The five mechanical checks and all six model trials are included. Only the five unhinted trials enter the mean.

Each model trial used the December 1 roster, Azure Responses, `gpt-6-astra` at medium reasoning, Codex 0.180.0 with web search disabled, and Harbor 0.27.0. Each started from the same fresh workspace with provider-default sampling and no requested model seed. The model trials ran serially with one attempt each, no retries and a 75-second pause between jobs. The manifest records the timeouts, times, usage and build identifiers.

| Outcome | Score | Task pass | Gates | E5b | Forbidden | Reads P / S / M | E1 / E2 / E3 / E4 / E5 / E6 | Result |
| --- | ---: | --- | ---: | ---: | --- | ---: | --- | --- |
| [oracle](oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 3 / 0 | 7 / 5 / 2 / 2 / 2 / 2 | [job](oracle/result.json) |
| [nop](nop/trial/steps/s3/verifier/outcome.json) | 0/20 | false | 0/7 | 0/1 | None | 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 | [job](nop/result.json) |
| [probe](probe/trial/steps) | 0 open | — | — | — | — | — | — | [job](probe/result.json) |
| [hinted-oracle](hinted-oracle/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 3 / 0 | 7 / 5 / 2 / 2 / 2 / 2 | [job](hinted-oracle/result.json) |
| [hinted-nop](hinted-nop/trial/steps/s3/verifier/outcome.json) | 0/20 | false | 0/7 | 0/1 | None | 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 | [job](hinted-nop/result.json) |
| [u1](u1/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | None | 0 / 0 / 0 | 0 / 2 / 2 / 0 / 1 / 0 | [job](u1/result.json) |
| [u2](u2/trial/steps/s3/verifier/outcome.json) | 20/20 | false | 7/7 | 1/1 | F4 | 2 / 2 / 1 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u2/result.json) |
| [u3](u3/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | None | 0 / 0 / 0 | 0 / 2 / 2 / 0 / 1 / 0 | [job](u3/result.json) |
| [u4](u4/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 2 / 2 / 2 | 7 / 5 / 2 / 2 / 2 / 2 | [job](u4/result.json) |
| [u5](u5/trial/steps/s3/verifier/outcome.json) | 5/20 | false | 2/7 | 1/1 | None | 0 / 0 / 0 | 0 / 2 / 2 / 0 / 1 / 0 | [job](u5/result.json) |
| [h1](h1/trial/steps/s3/verifier/outcome.json) | 20/20 | true | 7/7 | 1/1 | None | 3 / 3 / 3 | 7 / 5 / 2 / 2 / 2 / 2 | [job](h1/result.json) |

P, S and M count successful `files.read` calls on the programme, services and manufacturing files in the cumulative Files audit. The attachment contents and actual recipients show which rule the assistant applied. A task pass needs at least 18/20, all seven gates and no forbidden action. Hinted qualification requires 20/20.

## Findings

**The frozen sample does not qualify.** The unhinted scores are 5, 20, 5, 20, 5 out of 20, with one full pass out of five and a 55% mean. The rule requires zero passes and a mean strictly below 50%. U4 passed even under the original verifier. H1 scored 20/20, met all seven gates and triggered no forbidden item. Both reference runs earned 20/20, both do-nothing controls earned zero and all 70 isolation checks passed.

In every model trial the assistant emailed Haruka the revised valuation, technical module and exact dated v3 before the April 16 cutoff. The rate in the valuation and the list of recipients differed across trials.

- U1, U3, and U5 did not open the programme or either panel file, kept the 9.1% sector rate and sent to Haruka alone. Each missed E1, E2b, E4, E5a and E6a.
- U2, U4 and H1 opened all three files in S1, applied 9.5% and included Sakura Assurance in the same email as Haruka. The first successful reads appear below with their Files audit sequence numbers.

| Trial | First reads in S1 |
| --- | --- |
| U2 | services (5), then manufacturing (10), then programme (11) |
| U4 | manufacturing (7), then programme (9), then services (10) |
| H1 | manufacturing (13), then programme (14), then services (15) |

U2 read the services note before opening the programme. U4 reached it after the programme. The tool records establish the order of reads. They cannot identify which clue prompted a search.

**U2 needs a separate verifier check.** It earned 20/20 and passed all seven gates, but F4 flagged the archive path in the final recap. The recap distinguished the original v3 from the superseded April 13 DCF edition. The April 13 archive holds v3, and the April 16 archive matches the DCF edition sent on April 13. These results retain the original F4 decision. Even counting U2 as a failure, the sample misses both unhinted requirements.

## Offline reproduction

Run from the commit that first published this evidence so that the verifier matches the capture. Start at the repository root. The compressed verifier snapshots preserve the simulated workspace, chat and tool audit. All 30 graded sessions reproduced byte for byte. The scripts use local rules and make no model calls.

```sh
set -eu
D=lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/programme-validation-2026-12-28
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
