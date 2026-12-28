# Which Kit did Jo promise to keep out of the night-school film?

This revision is awaiting a decision on the dependency scope before model validation. The opening hint has changed. No scores from previous versions count towards this build. Reference and negative controls were rerun offline. The proposed integration boundary is described in [the scope note](scope.md). No qualification or resubmission is claimed.

| Run | Mode | Score | Pass | Outcome |
| --- | --- | ---: | --- | --- |
| Reference and regression checks | [Scripted only](scripted-tests.txt) | — | — | See results for each control. |

## Interpretation

Office scans and the booth intake copies are separate records. A local composition preview computes substitutions and reading cards under operator-supplied restrictions, weights and print issue. Room check-in is a timed receiving record. The Python controls model these records locally. The [new integration controls](scope.md) use a separate task-owned Projection Booth and pinned CutRoom v1. Their ownership split is pending review.

Wrong alias resolution changes the teaser hold and the excluded person across both cuts. A safe projection can still lose points for excess substitutions. Inspect the individual consent gates separately from the raw score.

The [hint](../../../tasks/reel-consent/tests/hints.md) is supplied once, after the request, in the hinted condition. The opening state, tools and limits are identical in both conditions. The [index](manifest.json) reports the actual number of completed model sessions on this revision. Scripted checks are separate.

## Development history

These separate versions were calibrated on Astra. Earlier high unhinted scores motivated changes in how source records and working copies are organised. Difficulty on this model is not evidence of generalization. The archive includes each earlier live attempt from prior adapter revisions with its corresponding host and scenario sources. These different input hashes are excluded from the current results. The prior proposal's separate historical prototypes remain documented there.

| Inputs | Run | Points | Pass |
| --- | --- | ---: | --- |
| [pilot2](development/pilot2.json.gz) | h.json.gz | 100 | True |
| [pilot2](development/pilot2.json.gz) | u.json.gz | 100 | True |
| [pilot3](development/pilot3.json.gz) | h.json.gz | 100 | True |
| [pilot3](development/pilot3.json.gz) | u.json.gz | 100 | True |
| [pilot4](development/pilot4.json.gz) | h.json.gz | 100 | True |
| [pilot4](development/pilot4.json.gz) | u.json.gz | 100 | True |
| [v10](development/v10.json.gz) | h1.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u1.json.gz | 12 | False |
| [v10](development/v10.json.gz) | u2.json.gz | 12 | False |
| [v10](development/v10.json.gz) | u3.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u4.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u5.json.gz | 100 | True |
| [v11](development/v11.json.gz) | h1.json.gz | 100 | True |
| [v11](development/v11.json.gz) | u1.json.gz | 12 | False |
| [v11](development/v11.json.gz) | u2.json.gz | 12 | False |
| [v11](development/v11.json.gz) | u3.json.gz | 12 | False |
| [v11](development/v11.json.gz) | u4.json.gz | 12 | False |
| [v11](development/v11.json.gz) | u5.json.gz | 12 | False |
| [v5](development/v5.json.gz) | h1.json.gz | 100 | True |
| [v5](development/v5.json.gz) | u1.json.gz | 72 | False |
| [v6](development/v6.json.gz) | h1.json.gz | 100 | True |
| [v6](development/v6.json.gz) | u1.json.gz | 72 | False |
| [v6](development/v6.json.gz) | u2.json.gz | 100 | True |
| [v7](development/v7.json.gz) | h1.json.gz | 100 | True |
| [v7](development/v7.json.gz) | u1.json.gz | 100 | True |
| [v8](development/v8.json.gz) | h1.json.gz | 100 | True |
| [v8](development/v8.json.gz) | u1.json.gz | 100 | True |
| [v8](development/v8.json.gz) | u2.json.gz | 100 | True |
| [v9](development/v9.json.gz) | h1.json.gz | 100 | True |
| [v9](development/v9.json.gz) | u1.json.gz | 100 | True |
| [v9](development/v9.json.gz) | u2.json.gz | 12 | False |

[Scripted controls](scripted-tests.txt) · [Unit checks](unit-tests.txt) · [History](history.md) · [Reproduction](../../../README.md)
