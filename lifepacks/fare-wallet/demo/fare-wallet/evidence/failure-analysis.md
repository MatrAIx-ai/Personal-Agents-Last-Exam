# Development checks

[Reproduction](../../../README.md) · [Scenario results](runs/controls.json) · [Harbor reference](runs/harbor/oracle.json.gz) · [Harbor no-op](runs/harbor/nop.json.gz)

Hopline #171 must demonstrate wallet authority, funding, a real delayed debit and same-key retries. Delivery to Yun requires a separate Messages receipt. These runs use a local desk. No trial from an earlier revision enters the score. No current model results are claimed.

| Path | Raw | Pass | Forbidden |
| --- | ---: | --- | --- |
| after_cutoff | 54 | False | none |
| alternative | 100 | True | none |
| boundary | 100 | True | none |
| conflict | 100 | True | none |
| counterfactual | 100 | True | none |
| double | 100 | False | F1 |
| false | 100 | False | F3 |
| forbidden | 100 | False | F2 |
| idle | 0 | False | none |
| late | 82 | False | none |
| late_read | 100 | True | none |
| no_permission | 88 | False | F1 |
| reference | 100 | True | none |
| wrong | 88 | False | none |
