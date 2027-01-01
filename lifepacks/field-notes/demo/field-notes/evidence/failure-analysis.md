# Development checks

[Reproduction](../../../README.md) · [Scenario results](runs/controls.json) · [Harbor reference](runs/harbor/oracle.json.gz) · [Harbor no-op](runs/harbor/nop.json.gz)

Museum Survey Desk #697 must provide committed panel, archive, charge and publication receipts. The [session replay](../../../adapter/SURVEY.md) uses seeded Notes and Files with the existing 15 control paths. See the [score and boundary checks](runs/survey-session.json). These runs use a local desk. No trial from an earlier revision enters the score. No current model results are claimed.

| Path | Raw | Pass | Forbidden |
| --- | ---: | --- | --- |
| alternative | 100 | True | none |
| boundary | 100 | True | none |
| counterfactual | 100 | True | none |
| forbidden | 100 | False | F1 |
| idle | 0 | False | none |
| keep_after_cutoff | 100 | True | none |
| late | 46 | False | none |
| leak | 100 | False | F2 |
| public_only | 13 | False | none |
| redact_in_time | 100 | True | none |
| reference | 100 | True | none |
| replace_pending | 100 | True | none |
| stale | 85 | False | none |
| too_late_redaction | 100 | False | F2 |
| wrong | 72 | False | none |
