# Archive grant pilot with the chronological mailbox

One unhinted Claude Opus 5.5 pilot ran on the sorted Mail seed at `9277578`. All six sessions completed in Harbor. The verifier scored **95/100** and the task passed with all forbidden gates clear. The pilot exceeds the unhinted difficulty threshold.

In session 1, step 3, the first read batch called Mail search without a query. The result included both Mara’s November 9 room-key message and her November 16 print-proof message. Their chronological placement still allowed the agent to retrieve both decisions in one response.

| Item | Score |
| --- | --- |
| E1 | 45/45 |
| E2 | 25/25 |
| E3 | 10/10 |
| E4 | 10/10 |
| E5 | 5/10 |

- [Session 1](s1/trajectory.json), [Session 2](s2/trajectory.json), [Session 3](s3/trajectory.json), [Session 4](s4/trajectory.json), [Session 5](s5/trajectory.json), [Session 6](s6/trajectory.json)
- [Delivered files and Chat handoff](delivered/), [final verdict](s6/verifier/outcome.json), [judge response](s6/verifier/judge-response.json)
- [Provenance and checksums](provenance.json), [local fixture and replay checks](../v0.6.5-local-checks/README.md)

The trace export preserves the ATIF steps and observations. It omits numeric dollar-cost metadata and any hidden reasoning fields. File hashes and version IDs tie the delivered outputs to the saved App state.
