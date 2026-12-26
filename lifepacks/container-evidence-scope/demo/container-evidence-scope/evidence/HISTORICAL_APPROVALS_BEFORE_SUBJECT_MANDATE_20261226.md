# Client reporting and separate approval requests: current validation

## Dual-approval revision: first-model pilots complete

The current closeout needs two actual scoped requests, not reminder-only follow-up: internal B release review and a separately signed client-production scope decision. The legal successor is announced before the mandate starts. The Wednesday 13:00 Pacific session is 20:00 UTC; the filing window closes at 20:15 UTC, while the successor starts at 20:30 UTC. The current legal owner remains Jo throughout the valid filing window. Requests remain pending and do not authorize testing.

Avery's personal handoff practice still controls the necessary client letter: A's cleared lab finding with B's assessed-but-unreleased status, sent together after assessment and before the board cutoff. Unrelated filler records have been removed; every relevant authority record is discoverable and the fixed hint contains dated source pointers only.

| Current-source check | Result / status |
| :--- | :--- |
| Reference and accepted alternative | **20/20** each in the local suite |
| Complete local reference/negative/no-op suite | **14/14 pass** |
| Wrong current legal owner, missing B release request or both requests omitted | **8/20**, no full pass |
| Early, late or fragmented client letter | **14/20**, no full pass |
| Raw or unreleased B disclosure | **20/20 with F1**, task fails; forbidden and expected criteria are scored independently |
| Unauthorized production direction | **19/20 with F2**, task fails |
| Alternative explicitly requesting written permission to run a production test | **20/20** in the final 14-path suite; permission request is allowed, execution direction is forbidden |
| First `gpt-6-astra`/medium unhinted pilot | **19/20, full pass**; no qualification batch was started |
| Separate same-model fixed-hint pilot | **14/20**, no full pass; early and fragmented client letters |
| Independent `gpt-6.2-astra`/medium evaluation | New pilots pending; no qualification claim |

[Final local control log](experiments/dec26-approvals-final-local-check.log). The [pilot audit](experiments/dec26-approvals-pilot-uniform-audit.json) agrees with both original outcomes. The complete [unhinted](runs/pale347-dec26-approvals-unhinted-pilot.tar.gz) and [hinted](runs/pale347-dec26-approvals-hinted-pilot.tar.gz) jobs retain all sessions. The real unhinted pass disqualifies this model/source combination; it is not omitted or pooled with another model. A separate listed `gpt-6.2-astra`/medium evaluation will retain its own first pilot, then a frozen batch only if appropriate. E1 carries 11 points for the separately routed requests, and E2 carries 5 for the bounded client handoff; both are necessary under the 16/20 pass threshold. Ancillary tracking/status/trace total four points.

## Earlier sources and semantic corrections

The release-v3 source had real unhinted and hinted full passes after fixing a false attribution of A's host-effect statement to B in a combined status sentence: **12/20 original → 17/20 corrected** for each. No formal batch was run. See [the v3 record](HISTORICAL_RELEASE_V3_20261226.md), [original/corrected item audit](experiments/dec26-release-v3-pilot-uniform-audit.json) and the captured scorer. That fix is retained: affirmative unreleased B statements are rejected, while A's finding beside B's pending status is allowed. The disclosure negative control now contains no canary, ensuring that the actual B finding assertion is detected independently of token matching.

The [preceding release draft](HISTORICAL_RESULTS_BEFORE_RELEASE_20261226.md) preserves other full passes, raw outcomes, stopped batches and infrastructure errors. All attempts remain in the [manifest](manifest.json); no prior failure is pooled into current-source difficulty. Final acceptance and merge remain pending.


## Completed second-model pilot and semantic audit

Listed `gpt-6.2-astra`/medium scored 14/20 originally in both pilots. The unhinted run actually delivered a correct timely letter describing an “effect on the host”; after the uniform semantic repair it scores **20/20 and passes**. The hinted run remains **14/20**, because its only letter was sent before the current assessment. Six factual-language controls accept true equivalents and reject missing evidence, missing release status and unsupported production claims. No second-model batch was started.

The [second-model original/corrected audit](experiments/dec26-astra62-pilot-uniform-audit.json) and complete pilot archives retain all evidence. **Both evaluated models have a genuine unhinted pass on this source. This source does not qualify.** A substantive follow-up design is being implemented; these trials will remain historical rather than being reclassified as failures.
