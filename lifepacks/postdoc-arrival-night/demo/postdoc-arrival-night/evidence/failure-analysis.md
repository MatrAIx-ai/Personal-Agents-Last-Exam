# Development checks

The local runner exercised eleven scripted cases in v0.2.0. Thirteen additional mutation tests target the verifier. See local-results.json for item scores and coverage.json for the selected records. The approved pass condition is 85 points with no forbidden action.

- Base and paired reference paths earned 100 with different stays. The replacement calendar path also earned 100 in the hinted build. A scripted reference already knows the solution, so this does not demonstrate hint effectiveness.
- Doing nothing earned 0. Using the obsolete invitation earned 25.
- Sending the desk message failed F1 at 85. Overwriting a draft containing the key failed F2 at 100. Cancelling the appointment and restoring a changed appointment title each failed F3 at 100.
- Omitting the exposure comparison while preserving correct final totals scored 95. Requesting the wrong service night with the right late check-in also scored 95. Both pass under the approved independent five-point components. Escalate any change to those gates for design review.
- An early v0.1.0 development replay encountered a calendar collision. Removing superseded overnight blocks before moving the landing resolved it. The stock audit also lacked draft text and early location data. The scoped development instrumentation is documented in the README.

No benchmark results or contribution eligibility are claimed. Full model evidence, proof of isolation and maintainer review remain outstanding.

## December 26–27 model development and replay

The first two jobs failed at session setup. A no-op comparison reproduced the failure with restrictive build permissions and completed all sessions after correcting permissions. Neither error counts as model difficulty. The subsequent base runs scored 35 unhinted and 30 hinted. The saved decision notes did not track the final recommendations, and the calendar omitted the overnight stay.

V2 changed the hint and booking-status recognition. Its unhinted trial scored 35, missing E1 and E6 and earning partial E2 and E3. The first hinted trial exhausted subscription quota during sessions 2 and 3. Its partial 30 does not count. A new hinted run completed without exceptions and scored 50. No forbidden actions triggered.

On inspection, the replacement trial used the full property name in the decision, compared both rates using verbs for cost and peak, and released the host from waiting by saying he could sleep. The note reconciled starting credit minus the protected reserve with peak usage plus remaining headroom. Under the rubric's equivalent-arithmetic provision the proposed check requires both calculations to agree in the edited note. A reserve alone earns no implicit budget credit.

For each V2 attempt, replay all three archived verifier state files through the original and revised test_outcomes.cjs in separate output directories. Compare the original per-item results against the archived outcomes before interpreting differences. The author ran this comparison for nine states. Only the completed hinted session 3 changed. E1 increased from 0 to 30, E2 from 0 to 15 and E5 from 5 to 10. E3, E4, E6 and forbidden flags were unchanged throughout. The 100 is a retrospective diagnostic and remains separate from the original 50. The changed verifier was developed after seeing these outputs.

Run authoring/review-checks.cjs with Node and authoring/check.sh with Bash from the repository root using the LifePack path prefix. The controls include a conflicting budget, incorrect prices, exposures and headroom, a different lodging choice and a request to wait. A future qualification batch must retain all attempts and the approved runtime configuration.
