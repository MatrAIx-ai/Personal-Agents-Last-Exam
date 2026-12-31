# Staged household notification: new-source validation pending

This new source adds Luis's pre-existing Tuesday weekly-planning handoff. The central outcome is a complete timely notification chain: deliver the already confirmed interruption before that handoff and deliver the corrected Friday interruption after rebooking. A late summary cannot supply the missed initial notice. Calendar alone is not a delivered notice. Both supported Mail and Messages routes remain valid.

The changed rubric is declared **before any new model execution**: E1=5 (correct booking), E2=11 (complete notification chain), E3=2 (Calendar), E4=1 (ISP coordination), E5=1 (owner summary). Total 20, pass threshold 16, F1/F2 unchanged. Correct booking and the complete notification chain are both necessary. Their weights reflect the revised primary household-coordination outcome; no earlier genuine pass is rescored as a failure.

[The prospective protocol](experiments/staged-validation-protocol.json) fixes gpt-6-astra/medium, Codex 0.177.1, Harbor 0.27.0, the same per-session budgets and one unique formal hint. Controls, source/build/configuration freeze and public declaration must precede model execution. No qualification is claimed while those checks or results are pending.

[Prior complete reports and original successful model trials](HISTORICAL_BEFORE_STAGED_COORDINATION.md) remain preserved. Experimental runs still use the public pinned integration; upstream #5 now provides PermitSF, so a separately accepted equivalent shared scheduling App and canonical integration remain independent final requirements. No shared App implementation is included in this Task PR.

## Controls before model execution

All **25 complete public-App paths** pass their expected outcomes ([full log](experiments/staged-local-check.log)). These include the full reference, Mail and mixed-channel alternatives, equivalent UTC/12-hour initial notices, safe chained/cancel-rebook paths, both forbidden effects, no-op, late/missing/wrong initial notice and missing correction. Reference and valid alternatives score 20/20; missing either notice stage scores 9/20; no-op scores 0. A fresh isolated reference also scores 20/20 with zero errors. The fresh isolated no-op scores 0/20 with zero errors. The isolation result will be attached before model execution.

[Exact before/after design and weight declaration](experiments/staged-design-change.json) also hashes the unchanged request, permissions, session script/timeline and shared booking fixture. Historical genuine successes keep their original worlds/rubrics and are not reclassified.
