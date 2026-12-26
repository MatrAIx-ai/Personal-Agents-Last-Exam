# v0.6.6 unhinted attempt stopped at the actor budget

The first Claude Opus 5.5 attempt on v0.6.6 reached session 4. After 41 model requests, the cost guard stopped the next call because its estimated maximum charge exceeded the remaining actor budget. Harbor stopped the trial and produced no final verifier score. This attempt is excluded from the difficulty tally. The [completed replacement](../v0.6.6-opus-headroom-unhinted/README.md) scored 85/100.

- [Session 1 trace](s1/trajectory.json) and [interim verifier output](s1/outcome.json)
- [Session 2 trace](s2/trajectory.json) and [interim verifier output](s2/outcome.json)
- [Session 3 trace](s3/trajectory.json) and [interim verifier output](s3/outcome.json)
- [Partial session 4 trace](s4/trajectory.json) and [interim verifier output](s4/outcome.json)
- [Run status and checksums](summary.json)

The trace exports preserve the saved steps and observations after removing hidden reasoning fields and billed-usage amounts.
