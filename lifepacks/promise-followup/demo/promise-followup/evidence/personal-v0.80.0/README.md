# Who can carry the tram sash?

Version 0.80.0 revises the [fixed hint](../../../../tasks/promise-followup/tests/hints.md) for dispatch. It identifies the sources needed to check a garment after repacking. The assistant must still work out who repaired it, which case holds it, which carriers qualify and how much their plan costs.

Relative to [0.79.0](../personal-v0.79.0/README.md), the other task changes are the version numbers in the task and three dataset descriptors. The personal history, ordinary openings, tools, [pairing driver](../../../../authoring/paired.py), scoring, deadlines and reference solution are identical.

## The signed promise

The [March letter](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2026-03.txt) excludes the person who repaired the printed tram sash from carrying its case at a River benefit. The property endorsement on the [signed page containing WR-150](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-156.txt) identifies this as the house sash. A separate parade sash went back to its lender.

The [repair card](../../../../tasks/promise-followup/environment/workspace/files/assets/count-156.txt) records a workshop repair on 21 February. Fran signed for the return. The [February duty rule](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2026-02.txt) and repair entry WR-130 in the [workshop journal](../../../../tasks/promise-followup/environment/workspace/notes/seed.json) identify Mika as the person who did the work. The [initial list](../../../../tasks/promise-followup/environment/workspace/files/assets/rider.txt) put the house sash in case 12. At 16:00 the crew sent it to case 16 and left the paper pattern in case 12.

## Changing only the repair record

The following check uses two teams on the new five-session reference snapshot. It preserves the collector, liaison, worksheet, time and equipment choice for each team. Both meet their weight, time, worksheet and seal limits. The [dispatch verifier](../../../../tasks/promise-followup/tests/rail.cjs) independently calculates the cheapest permitted charge.

| Workshop on the repair card | Cheapest permitted charge | Rui carries case 16, twin satchel, $106 | Mika carries case 16, no satchel, $100 |
| --- | ---: | --- | --- |
| Family workshop, as signed | $106 | Valid | Repairer excluded |
| Outside workshop, comparison only | $100 | Above the minimum | Valid |

To reproduce the comparison, use the reference team and the $100 team `NNRRMPRNNPPMPRMM` from the [repair checks](../../../../authoring/controls.cjs). In a separate copy of the snapshot change only “our own workshop” to “an external workshop” in `count-156` and recompute the policy before checking the teams. The [archived controls](../personal-v0.79.0/controls.json) also include eight roster comparisons and a full scoring pair on an earlier booking. That pair scores 67 with the family repair and 100 with the outside repair. E2 alone changes.

## Reproduction and evidence

Use the [package commands](../../../../README.md#run-the-checks) with the same adapter and runtime. Both new reference builds scored 42, 75, 75, 75 and 100 over five sessions. The [plain](../personal-v0.79.0/oracle.txt) and [hinted](../personal-v0.79.0/hinted-oracle.txt) reports match the saved reports byte for byte. These are scripted runs. They do not measure model performance.

The [portfolio check](../personal-v0.79.0/portfolio.json) compares 2,592 decisions over 864 paths and 157 information sets. The [language checks](../language/report-checks.json) cover both private reports. The [snapshot suite](../personal-v0.79.0/controls.json) uses the fresh reference state and twenty prior states. All three reports reproduce the earlier files byte for byte.

The [23 authorisation runs](../personal-v0.79.0/authorization.json), [Agent MCP checks](../personal-v0.79.0/worksheets.json) and [other scripted cases](../personal-v0.79.0/README.md#five-session-controls) retain their original 0.79.0 provenance. They exercise the records and scoring shared by both builds. The authorisation command checks the source and current version labels separately and compares all other fields.
