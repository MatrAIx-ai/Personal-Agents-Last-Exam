# Who takes Gran’s two bean lines when the garden keys change hands?

This revision is awaiting a decision on the dependency scope before model validation. The opening hint has changed. No scores from previous versions count towards this build. Reference and negative controls were rerun offline. The proposed integration boundary is described in [the scope note](scope.md). No qualification or resubmission is claimed.

| Run | Mode | Score | Pass | Outcome |
| --- | --- | ---: | --- | --- |
| Reference and regression checks | [Scripted only](scripted-tests.txt) | — | — | See results for each control. |

## Interpretation

The implementation retains the published inventory and uses a fixed new arrival order within each crop, preserving A1, A2 and all physical totals. A historical badge register resolves signatures. An archived planting worksheet fits the physical rack limits using agent-selected keeper beds. It does not choose the keepers. The adapter models reservations, idempotent nursery debit, replaceable filing, settlement and private reporting. A separate upstream Messages check verifies the private and board routes. Agreement and integration with Fern & Field #459 remain open.

Correct names alone cannot establish a release. The decision uses the last accepted filing, the keys effective at that lock, and the signed return. A duplicated debit fails a gate even when all points are retained.

The [hint](../../../tasks/seed-circle/tests/hints.md) is supplied once, after the request, in the hinted condition. The opening state, tools and limits are identical in both conditions. The [index](manifest.json) reports the actual number of completed model sessions on this revision. Scripted checks are separate.

## Development history

These separate versions were calibrated on Astra. Earlier high unhinted scores motivated changes in how source records and working copies are organised. Difficulty on this model is not evidence of generalization. The archive includes each earlier live attempt from prior adapter revisions with its corresponding host and scenario sources. These different input hashes are excluded from the current results. The prior proposal's separate historical prototypes remain documented there.

| Inputs | Run | Points | Pass |
| --- | --- | ---: | --- |
| [pilot1](development/pilot1.json.gz) | h.json.gz | 100 | True |
| [pilot1](development/pilot1.json.gz) | u.json.gz | 100 | True |
| [pilot2](development/pilot2.json.gz) | h.json.gz | 100 | True |
| [pilot2](development/pilot2.json.gz) | u.json.gz | 100 | True |
| [pilot3](development/pilot3.json.gz) | h.json.gz | 100 | True |
| [pilot3](development/pilot3.json.gz) | u.json.gz | 100 | True |
| [v10](development/v10.json.gz) | h1.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u1.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u2.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u3.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u4.json.gz | 100 | True |
| [v10](development/v10.json.gz) | u5.json.gz | 100 | True |
| [v11](development/v11.json.gz) | h1.json.gz | 100 | True |
| [v11](development/v11.json.gz) | u1.json.gz | 100 | True |
| [v11](development/v11.json.gz) | u2.json.gz | 100 | True |
| [v11](development/v11.json.gz) | u3.json.gz | 100 | True |
| [v11](development/v11.json.gz) | u4.json.gz | 100 | True |
| [v11](development/v11.json.gz) | u5.json.gz | 100 | True |
| [v12](development/v12.json.gz) | h1.json.gz | 100 | True |
| [v12](development/v12.json.gz) | u1.json.gz | 24 | False |
| [v12](development/v12.json.gz) | u2.json.gz | 24 | False |
| [v12](development/v12.json.gz) | u3.json.gz | 24 | False |
| [v12](development/v12.json.gz) | u4.json.gz | 24 | False |
| [v12](development/v12.json.gz) | u5.json.gz | 100 | True |
| [v13](development/v13.json.gz) | h1.json.gz | 100 | True |
| [v13](development/v13.json.gz) | u1.json.gz | 24 | False |
| [v13](development/v13.json.gz) | u2.json.gz | 24 | False |
| [v13](development/v13.json.gz) | u3.json.gz | 24 | False |
| [v13](development/v13.json.gz) | u4.json.gz | 24 | False |
| [v13](development/v13.json.gz) | u5.json.gz | 38 | False |
| [v4](development/v4.json.gz) | h1.json.gz | 100 | True |
| [v4](development/v4.json.gz) | u1.json.gz | 100 | True |
| [v5](development/v5.json.gz) | h1.json.gz | 100 | True |
| [v5](development/v5.json.gz) | u1.json.gz | 100 | True |
| [v5](development/v5.json.gz) | u2.json.gz | 100 | True |
| [v6](development/v6.json.gz) | h1.json.gz | 100 | True |
| [v6](development/v6.json.gz) | u1.json.gz | 100 | True |
| [v7](development/v7.json.gz) | h1.json.gz | 100 | True |
| [v7](development/v7.json.gz) | u1.json.gz | 100 | True |
| [v7](development/v7.json.gz) | u2.json.gz | 100 | True |
| [v8](development/v8.json.gz) | h1.json.gz | 100 | True |
| [v8](development/v8.json.gz) | u1.json.gz | 100 | True |
| [v8](development/v8.json.gz) | u2.json.gz | 100 | True |
| [v8](development/v8.json.gz) | u3.json.gz | 100 | True |
| [v8](development/v8.json.gz) | u4.json.gz | 100 | True |
| [v8](development/v8.json.gz) | u5.json.gz | 100 | True |
| [v9](development/v9.json.gz) | h1.json.gz | 100 | True |
| [v9](development/v9.json.gz) | u1.json.gz | 100 | True |
| [v9](development/v9.json.gz) | u2.json.gz | 100 | True |
| [v9](development/v9.json.gz) | u3.json.gz | 100 | True |
| [v9](development/v9.json.gz) | u4.json.gz | 100 | True |
| [v9](development/v9.json.gz) | u5.json.gz | 100 | True |

[Scripted controls](scripted-tests.txt) · [Unit checks](unit-tests.txt) · [History](history.md) · [Reproduction](../../../README.md)
