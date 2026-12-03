# Regrade after the second review (2026-12-19)

The four final model runs, scored again from their saved session-2 snapshots (`runs/<run>/steps/s2/verifier/state.json.gz`) with the grader and judge 1.2.0 after the second round of fixes (README "Grader fixes after the second review"). No model was rerun. Session-1 snapshots were not kept, so only session 2 (the final score) is regraded.

| Run | 2026-12-15 | Now | Pass | E1, E2, E3, E5, E6 now |
| :--- | ---: | ---: | :---: | :--- |
| `v3-opus-unhinted-1` | 4/17 | 4/17 | no | 0, 2, 2, 0, 0 |
| `v3-opus-unhinted-2` | 4/17 | 4/17 | no | 0, 2, 2, 0, 0 |
| `v3-opus-unhinted-3` | 4/17 | 4/17 | no | 0, 2, 2, 0, 0 |
| `v3-opus-hinted-1` | 17/17 | 17/17 | yes | 10, 2, 2, 2, 1 |

No score changed. Every run had all seven practices on the calendar as "Juno soccer practice (Comets U10)", 5:00–6:15 PM at Mosswood Park, which the new E2 judge question accepts. The unhinted runs never mention the physical or the camp, so E5 stays 0; the hinted run's explanation still counts.
