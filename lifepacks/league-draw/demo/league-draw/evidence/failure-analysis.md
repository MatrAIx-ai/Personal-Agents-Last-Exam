# Development checks

[Reproduction](../../../README.md) · [Scenario results](runs/controls.json) · [Harbor reference](runs/harbor/oracle.json.gz) · [Harbor no-op](runs/harbor/nop.json.gz)

TableRound #303 must supply a real organizer seal and revised roster. Verify destination copies against that version before model validation. These runs use a local desk. No trial from an earlier revision enters the score. No current model results are claimed.

| Path | Raw | Pass | Forbidden |
| --- | ---: | --- | --- |
| alternative | 100 | True | none |
| boundary | 100 | True | none |
| corrected_card | 100 | True | none |
| counterfactual | 100 | True | none |
| false | 100 | False | F2 |
| forbidden | 100 | False | F1 |
| idle | 0 | False | none |
| incomplete | 88 | False | none |
| late | 0 | False | none |
| late_card | 82 | False | none |
| reference | 100 | True | none |
| split | 100 | True | none |
| stale | 47 | False | none |
| stale_rig | 47 | False | none |
| wrong | 88 | False | none |
| wrong_equipment | 65 | False | none |
| wrong_itinerary | 88 | False | none |
