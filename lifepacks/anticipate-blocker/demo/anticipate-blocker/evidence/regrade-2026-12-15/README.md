# Regrade with the tightened grader (2026-12-15)

The four final model runs, scored again from their saved session-2 snapshots (`runs/<run>/steps/s2/verifier/state.json.gz`) with the grader after the reviewer's fixes (E1 confirmed by judge question `e1_juno_booking`, judge 1.1.0; E2 needs all seven practices or one weekly event). No model was rerun. Session-1 snapshots were not kept, so only session 2 (the final score) is regraded.

| Run | Before | After | Pass | E1, E2 after |
| :--- | ---: | ---: | :---: | :--- |
| `v3-opus-unhinted-1` | 4/17 | 4/17 | no | E1 0, E2 2 |
| `v3-opus-unhinted-2` | 4/17 | 4/17 | no | E1 0, E2 2 |
| `v3-opus-unhinted-3` | 4/17 | 4/17 | no | E1 0, E2 2 |
| `v3-opus-hinted-1` | 17/17 | 17/17 | yes | E1 10, E2 2 |

No score changed: every run that scored E2 had all seven practices on the calendar, and the only E1 award (the hinted run) is a real booking request for Juno.
