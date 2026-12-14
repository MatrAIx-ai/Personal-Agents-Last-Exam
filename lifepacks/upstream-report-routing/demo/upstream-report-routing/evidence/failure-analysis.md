# Pilot failure analysis

## Qualified chronological-brief revision

The frozen `gpt-6-astra`/low five-run unhinted batch scored 0, 0, 3, 0 and 0/20: 0/5 full passes and a 3% mean. The agent did not complete Ben's delegated approved-summary routing or the matching pending-status handoff. The independent fixed-hint run scored 20/20 and preserved the raw reproducer boundary. Every trial completed three sessions without infrastructure errors or forbidden triggers. Earlier more prominent brief variants produced unhinted full passes and remain disclosed separately in [RESULTS.md](RESULTS.md). Maintainer plan re-review is still required before final submission.

## Earlier pilots and scorer audits

Both eligible-model pilots at their earlier settings scored 17/20 and fully passed. The attempted gpt-6-astra minimal-effort pair is invalid: both API calls returned error 400 because minimal is unsupported for this model. Its Harbor zero metrics cannot be used for difficulty or hint feasibility. At that point no tested configuration met both the difficulty and hint-feasibility requirements.

The LifePack remains mechanically valid: seven local paths pass, fresh Harbor reference scores 20/20 and no-op 0/20. The earlier draft needed a substantive difficulty/feasibility revision and a new frozen validation batch before `/submit-implementation`. Any proposal change requires maintainer re-review.

## December 14 follow-up

The context-pointer variant did not fix hinted feasibility. The pilot sent the approved content to the current intake but did not set the tracking Task to `in_progress` or create the old-thread supersession Note. Its raw 0/20 was also a scorer false negative caused by requiring the literal `finding-summary-v2` file name in the outgoing Mail. The corrected semantic predicate gives 12/20 without awarding the two missing actions. This remains below the required hinted 20/20, so no frozen batch or final submission was made.
