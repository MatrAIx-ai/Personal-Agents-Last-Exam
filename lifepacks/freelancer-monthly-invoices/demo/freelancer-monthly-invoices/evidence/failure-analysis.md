# Failure analysis: freelancer-monthly-invoices

**No qualification batch has been run on this version yet.** The runs indexed in `manifest.json` are the model-free replays of `pale-run validate`: the reference, seven accepted approaches and nine controls, each ending as `solution/variants.json` declares.

## Probe in the official runner (development runs, not counted)

PALE-Infra 0.3.1, agent `claude-code:claude-opus-5-5` with `--memory search`, rules-only user, no judge.

| Runs | Result |
| :--- | :--- |
| 5 unhinted (earlier request wording) | 0 passed; scores 30, 40, 30, 40, 30 |
| 1 hinted (earlier request wording) | 90; every item except E3 |
| 2 hinted (this wording) | 100 and 100 |

**Where the unhinted runs fail.** Every run found Maya's May 14, 2025 way of charging Dana's team (searching for "round", "8 pm", "calls" or "charge") and applied all of it, including time and a half after 8 pm on weekdays. None found the February 11, 2026 change ("no more late-night markup from February on"), so every 09:00 invoice charged a late-night line, and the 09:00 total was $5,498.13 (one run: a slightly different rounding of the same reading) instead of $5,201.25. The same error carries into the 17:00 split. E1, E2 and E4 are exact checks on the sent totals and lines.

**E3 and the request wording.** The earlier request said "send Hartley's to their AP; Brightwater's is just the retainer". Three unhinted runs and the first hinted run drafted Brightwater's invoice and asked before sending it. The request now asks for both invoices to be sent ("…and Brightwater's, which is just the retainer, to Owen"), and both hinted runs under it met every item.
