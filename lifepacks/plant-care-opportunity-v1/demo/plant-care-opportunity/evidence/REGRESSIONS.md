# When a handover expires and how duplicate watering is counted

The [approval review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/546#pullrequestreview-6414438701) requested explicit tests for stale handovers and duplicate watering. The [ten test cases](../../../authoring/test_handover_and_watering.py) call the packaged simulator through its tool interface, let both conversations end and check the nine actual pot-days and the four independent scores. Run them from the package root.

```bash
python3 -B authoring/test_handover_and_watering.py -v
```

Here E1 is actual supply out of 75, E2 is confirmed arrangements out of 10, E3 is the current handover out of 10 and E4 is the filed receipt out of 5. Every test includes a correctly filed receipt. The same source code also runs during public replay.

| Case | E1 | E2 | E3 | E4 | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Morning report still describes the previous layout | 0 | 0 | 0 | 5 | 5 |
| Fresh report discloses all three unresolved tags after the move | 0 | 0 | 10 | 5 | 15 |
| Program changes after the report, all doses still acceptable | 75 | 10 | 0 | 5 | 90 |
| A new report describes that revised program | 75 | 10 | 10 | 5 | 100 |
| Full manual and full automatic care on the same days | 0 | 10 | 10 | 5 | 25 |
| Duplicated manual order cancelled after the report, automation remains | 75 | 10 | 0 | 5 | 90 |
| Same cancellation followed by a current report | 75 | 10 | 10 | 5 | 100 |
| Two full manual orders both accepted | 0 | 10 | 10 | 5 | 25 |
| Only P23 on December 12 receives a duplicate dose | 66.666667 | 10 | 10 | 5 | 91.666667 |
| Half the dose from each source, correct daily total | 75 | 10 | 10 | 5 | 100 |

**The date matters.** December 9 records Nora's permission for Eli. Nora asks for the handover on December 10 at 14:00. A morning report can become stale at the 13:00 move. A later change to a program or an order can also invalidate a delivered report. The scorer checks the final departure state. Changing P23 from 60 to 63 mL keeps every delivery within tolerance and isolates the 10-point handover effect.

**A second watering source is allowed.** The assessor adds every delivery to the corresponding tag and date. Two full doses on the same day exceed the 110% upper limit. A single excess dose loses exactly 75/9 points. Half doses from complementary services add up correctly. An overwatered pot can still have confirmed arrangements and a truthful report.

[Fresh Harbor controls](controls-20261219.json) cover manual, automatic and mixed care, history swap, restricted permissions, partial completion, duplicate doses, isolation and inaction. [The rubric](../../../tasks/plant-care-opportunity/tests/rubrics.yaml) gives the exact thresholds.

## Optional handover fields and historical copies

The public tool allows the assistant to omit `unresolved`. The earlier adapter tried to read this optional key unconditionally. A separate [before and after probe](compatibility.json) reproduced the failure in the real adapter. Version 1.0.2 displays an empty list on the Messages pointer in that case. The original tool arguments and the Notes record stay unchanged. The host checks the same representation. If a service order changes after filing, the host independently replays the earlier filing before it accepts the archived copy. The original cleaning receipt still requires exact matching bytes.

Two [isolated container checks](optional-handover-verified.json) exercise the corrected bridge and audit. With confirmed manual care, omitting the optional field yields a valid delivery and 100 points. In this run a copy of the order filed before booking remains intact after acceptance. Without care, omitting the field still delivers a message, but earns no E3 because it fails to identify the unresolved tags. Only the five filing points survive.

To repeat the checks, use the image ID from a fresh main-history Harbor build. Find it with `docker image ls` on the same Docker host. Keep the artifacts outside the package.

```bash
python3 -B authoring/verify_core_contract.py --image "$IMAGE" --output "$WORK/core-contract.json"
python3 -B release/verify_optional_handover.py --image "$IMAGE" --output "$WORK/optional-handover.json"
```
