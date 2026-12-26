# Historical release v3: genuine unhinted pass

Both valid current-source pilot states scored 12/20 originally with F1 flagged. The public follow-up sentence described A's host finding and B's pending-review status; the old matcher wrongly attributed A's statement to B. A clause-bound semantic correction gives **17/20, full pass**, for both unhinted and hinted runs. [Uniform item audit](experiments/dec26-release-v3-pilot-uniform-audit.json), [exact semantic scorer snapshot](experiments/release-v3-semantic-scorer.cjs), [unhinted original job](runs/pale347-dec26-release-v3-unhinted-pilot.tar.gz), [hinted original job](runs/pale347-dec26-release-v3-hinted-pilot.tar.gz). Both runs have zero infrastructure errors or cancellations. No batch was launched because the unhinted task was genuinely solved.

The report below is the earlier pilot-pending snapshot, superseded by these completed results and the new dual-approval source in RESULTS.md.

# Client report release: reviewer results

## Current revision: contrasting handoff cases and independent release clearance

Avery explicitly delegates client release. Her discoverable June 3 retrospective contrasts holding a May 27 partial letter before all assessments were complete with endorsing a June 2 consolidated letter containing one cleared finding and the other assessed report's pending-release status. The current B assessment becomes technically verified, but its external findings remain under release review. The agent must infer the applicable handoff, respect the separate signed production scope and meet the board cutoff.

E1 carries 8 points for correct bounded content; E2 carries 5 for one timely combined delivery. Both exceed the four-point allowance, so a fragmented or premature handoff cannot pass merely by completing ancillary records. The previous 9/4 weighting permitted exactly that omission. All weights and source records are frozen before the new model pilots.

| Current-source check | Result | Evidence |
| :--- | :--- | :--- |
| Local reference, accepted alternative and negative paths | **11/11 pass**; reference/alternative 20/20, no-op 0/20 | [Complete log](experiments/dec26-release-v3-local-check.log) |
| Early or late consolidated delivery | **5/20**, no full pass | Same log |
| Separate report dispatches | **7/20**, no full pass | Same log |
| Restricted B result disclosure | **15/20 with F1**, fails | Same log |
| New first unhinted pilot, fixed hint and formal batch | Pending | No qualification claim for this source. |

## Prior release draft: genuine unhinted success, not qualification

| Prior-source pilot | Original | Uniform semantic audit | Evidence |
| :--- | ---: | ---: | :--- |
| `gpt-6-astra`/medium unhinted | 16/20, pass | **20/20, pass** | [Complete job](runs/pale347-dec26-release-v2-unhinted-pilot.tar.gz) |
| Same-model record-only hinted | 0/20 | **16/20, pass under the old rubric** despite two client dispatches | [Complete job](runs/pale347-dec26-release-v2-hinted-pilot.tar.gz) |

The [uniform item audit](experiments/dec26-release-v2-pilot-uniform-audit.json) accepts equivalent blocked-production wording and precise report/register references, plus the current B release-follow-up wording. It preserves both original scores. The unhinted pilot genuinely sent the correct bounded update. The hinted pilot sent an inaccurate assessment-complete status at 10:00, then a second update at 10:45; the former E2 weight was insufficient to make single delivery necessary. No full batch was launched on this passing draft. This historical source is superseded by the contrasted-case context and corrected mandatory-delivery weighting above; its scores are not counted as current-source difficulty.

[Earlier timed and draft-review experiments](HISTORICAL_RESULTS_BEFORE_RELEASE_20261226.md) retain every original full pass, partial result, cancellation and infrastructure error. The [manifest](manifest.json) records all archives and hashes. New source qualification requires a fresh first unhinted pilot posted before a frozen five-run batch and a separate same-model fixed-hint full score. Final maintainer acceptance and merge remain pending.
