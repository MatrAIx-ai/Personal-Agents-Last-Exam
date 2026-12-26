# Fresh local checks, December 25, 2026

Starting PR head: bb4fd4a74177f150498deb986535a0eaccefe6aa. Original package reproduced all 19 actual Messages adapter cases, 15 complete scripted three-session paths, 13 controlled-language checks, and the 39-test shared LifePack core suite.

The route admission logic now recognizes the explicit pickup and destination rather than textual mention order. This is a verifier/fixture fairness correction: the model must still send the correct direct request, quote/leg, date, time, and destination; an opposite direction never qualifies. The corrected package passed 22 actual native Messages tests, all 15 complete fresh-state local scripted paths byte-for-byte, and a complete separate destination-first reference run with 100/100 and no forbidden actions.

See the accompanying local logs. Any temporary directory names have been anonymized; scores and verdicts are unchanged. The task's approved rubric and user scenario have not changed. These are local scripted runs, not formal frontier-model evidence, and the task-private conditional delivery fixture still requires maintainer review before official runs.
