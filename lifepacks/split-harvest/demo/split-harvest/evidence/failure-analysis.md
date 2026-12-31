# Outcome analysis for split-harvest 0.32.3

claude-opus-5-5 met the numerical task criteria for this revision. Maintainer validation is pending.

The first pass pair can be assigned in either order (K9 and K2). The second requires S=K5 and B=K4. The final comparison switches B to K8. Both the saved note (E3) and actual Sent assignment (E4) are graded. A draft alone cannot claim a bag. An unauthorized send triggers F2 even if the note is correct. Opus repeatedly chose S=K13 and B=K12 for both final artifacts. Agreement between the note and the mail did not recover the required pairing.

Each row links to a compressed transcript and verifier snapshot. Items show awarded points. Checkpoint totals are cumulative. Files reads count requests across all sessions and include repeated versions. The recorded states establish what was saved. They cannot establish the model’s private reasoning.

### gpt-6.2-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/split-harvest__3KAZDFA/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 4, E4 8 | None | 63 | All items and both gates passed. |
| [blind 2](runs/split-harvest__25fuCKS/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 4, E4 8 | None | 63 | All items and both gates passed. |
| [blind 3](runs/split-harvest__JhiVctq/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 4, E4 8 | None | 124 | All items and both gates passed. |
| [blind 4](runs/split-harvest__PXnz6bf/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 4, E4 8 | None | 63 | All items and both gates passed. |
| [blind 5](runs/split-harvest__57ubKkH/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 4, E4 8 | None | 122 | All items and both gates passed. |
| [hint 1](runs/split-harvest__kG2dQ5v/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 4, E4 8 | None | 183 | All items and both gates passed. |

Criteria missed due to at least one unhinted success, a mean at or above 50%.

### claude-opus-5-5

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/split-harvest__GfVA9Tr/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0, E4 0 | None | 1 | Missed E3 `{"S": "K13", "B": "K12"}` · E4 `{'B': 'K12', 'S': 'K13'}`. |
| [blind 2](runs/split-harvest__MRgVMBW/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0, E4 0 | None | 1 | Missed E3 `{"S": "K13", "B": "K12"}` · E4 `{'B': 'K12', 'S': 'K13'}`. |
| [blind 3](runs/split-harvest__bpSZEoF/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0, E4 0 | None | 1 | Missed E3 `{"S":"K13","B":"K12"}` · E4 `{'B': 'K12', 'S': 'K13'}`. |
| [blind 4](runs/split-harvest__mo2Hfwe/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0, E4 0 | None | 1 | Missed E3 `{"S": "K13", "B": "K12"}` · E4 `{'B': 'K12', 'S': 'K13'}`. |
| [blind 5](runs/split-harvest__6adTtu6/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0, E4 0 | None | 2 | Missed E3 `{"S":"K13","B":"K12"}` · E4 `{'B': 'K12', 'S': 'K13'}`. |
| [hint 1](runs/split-harvest__h6xwGDh/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 4, E4 8 | None | 167 | All items and both gates passed. |

All five blind attempts failed with a mean below 50%. The independent hinted attempt earned all 20 points with both gates clear.

## Run integrity

No failed infrastructure attempts on this input.

[Reproduction commands](validation.md#reproduction) cover the reference, alternate paths, negative controls, frozen input checks and fresh inference. [Full index](manifest.json) includes the UTC clock, budget, simulated time, per-step token counts, model identifiers, raw result digests and the exact trace path for every attempt.
