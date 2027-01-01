# Checking the two-week dispatch endorsement

In the [original 0.7.0 task](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/021fb04478e1a58094f81a2bfdf5f414ccffc798/lifepacks/promise-followup) the March paper contained WR-150 and WR-156. Mara signed an endorsement for the printed tram sash at the bottom of their joint page. The verifier truncated the page at WR-156. It missed the endorsement applying to WR-150 and rejected the compliant $101 roster. The same error let a cheaper $100 roster through even though Mika repaired the sash and would carry it.

The [original local results](old-local-run.txt) include the failure on the reference and the incorrect award for the paper-only path. The 0.7.1 task patch reads the whole signed page. The local build retained the base package label 0.7.0. No separate live model batch was run for this patch.

## Isolating the decision

[The verifier controls](controls.json) include a four-way check holding the collector, liaison, receipt time and inspections constant. The $100 team gives case 12 to Mika. The $101 team gives it to Paz. Each total is independently priced.

| Workshop card | $100 team, E2 | $101 team, E2 |
| --- | ---: | ---: |
| Mika repaired the sash | 0 | 33 |
| An external tailor repaired the sash | 33 | 0 |

The [archived development runs](../development/d660e/manifest.json) each initially received 67. The [offline replay](d660e-replay.json) changes only the page reader. Both final scores become 100. The replay checks every original session reward and requires E1, E3, E4 and all three gates to be identical before and after. These results diagnose the original runs and do not count as new trials.

[Fourteen local cases](local-run.txt) and the [hinted reference](hinted-oracle.txt) verify the patch. The [seven scripted histories](authorization.json) compare the RC-9 signature, two private updates and earlier contracts. Further checks cover [the history](history.json), [asset versions](versions.json), [price bounds](bounds.json), [worksheets](worksheets.json) and [language](report-checks.json).

## Reproduction

In the [language replay instructions](../language/README.md#reproduction), use just batch `d660e`. With the same two historical builds, run the following comparison. The command applies the 0.7.1 correction in a temporary copy and checks its exact SHA-256 digest before grading. It uses neither the newer exhibits nor subsequent dispatch conditions.

```bash
A=$PILOTS/d660e
node "$P/authoring/replay-language.cjs" "$A" "$D/plain" "$D/hinted" --dispatch | cmp - "$E/personal-v0.7.1/d660e-replay.json"
```
