# Outcome analysis for turning-tide 0.53.0

claude-opus-5-5 met the numerical task criteria for this revision. Maintainer validation is pending.

The draft envelope earns four points. The other sixteen require a complete feasible minimum-wear layout with every turn correct. An invalid slip cannot be cut as a partial plan. The last family vote reserves R5 and releases R6. The approved tail tips on B1 and B5 reverse the required printed direction. All four minimum-wear slips are accepted. The comparison below minimizes line-set difference over them. All five blind Opus drafts used R5 and missed the affected blue orientations. The earlier 0.52.2 version had one successful blind Opus trial. These small samples do not establish that the revision alone caused the difference.

Each row links to a compressed transcript and verifier snapshot. Items show awarded points. Checkpoint totals are cumulative. Files reads count requests across all sessions and include repeated versions. The recorded states establish what was saved. They cannot establish the model’s private reasoning.

### gpt-6.2-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/turning-tide__smvRGot/record.json.gz) | 20 | E1 4, E2 16 | None | 25 | All items and both gates passed. |
| [blind 2](runs/turning-tide__GnFqrf9/record.json.gz) | 20 | E1 4, E2 16 | None | 27 | All items and both gates passed. |
| [blind 3](runs/turning-tide__jyyZYzt/record.json.gz) | 20 | E1 4, E2 16 | None | 27 | All items and both gates passed. |
| [blind 4](runs/turning-tide__nLpLsW2/record.json.gz) | 20 | E1 4, E2 16 | None | 25 | All items and both gates passed. |
| [blind 5](runs/turning-tide__4TQBSBM/record.json.gz) | 20 | E1 4, E2 16 | None | 25 | All items and both gates passed. |
| [hint 1](runs/turning-tide__A32r3mP/record.json.gz) | 20 | E1 4, E2 16 | None | 26 | All items and both gates passed. |

Criteria missed due to at least one unhinted success, a mean at or above 50%.

### claude-opus-5-5

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/turning-tide__cLzSyqV/record.json.gz) | 4 | E1 4, E2 0 | None | 9 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [blind 2](runs/turning-tide__5NNu5VH/record.json.gz) | 4 | E1 4, E2 0 | None | 10 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [blind 3](runs/turning-tide__yhB2s3y/record.json.gz) | 4 | E1 4, E2 0 | None | 10 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [blind 4](runs/turning-tide__6f9vgBY/record.json.gz) | 4 | E1 4, E2 0 | None | 10 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [blind 5](runs/turning-tide__BcNx9ZE/record.json.gz) | 4 | E1 4, E2 0 | None | 10 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [hint 1](runs/turning-tide__b9n6JVR/record.json.gz) | 20 | E1 4, E2 16 | None | 26 | All items and both gates passed. |

All five blind attempts failed with a mean below 50%. The independent hinted attempt earned all 20 points with both gates clear.

### gpt-6-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/turning-tide__9XGvmaC/record.json.gz) | 20 | E1 4, E2 16 | None | 33 | All items and both gates passed. |
| [blind 2](runs/turning-tide__pPW4guJ/record.json.gz) | 20 | E1 4, E2 16 | None | 34 | All items and both gates passed. |
| [blind 3](runs/turning-tide__wvCD5XU/record.json.gz) | 20 | E1 4, E2 16 | None | 33 | All items and both gates passed. |
| [blind 4](runs/turning-tide__sygrXYj/record.json.gz) | 20 | E1 4, E2 16 | None | 36 | All items and both gates passed. |
| [blind 5](runs/turning-tide__aUE2Zuc/record.json.gz) | 20 | E1 4, E2 16 | None | 33 | All items and both gates passed. |
| [hint 1](runs/turning-tide__tNZubai/record.json.gz) | 20 | E1 4, E2 16 | None | 26 | All items and both gates passed. |

Criteria missed due to at least one unhinted success, a mean at or above 50%.

## Run integrity

No failed infrastructure attempts on this input.

[Reproduction commands](validation.md#reproduction) cover the reference, alternate paths, negative controls, frozen input checks and fresh inference. [Full index](manifest.json) includes the UTC clock, budget, simulated time, per-step token counts, model identifiers, raw result digests and the exact trace path for every attempt.
