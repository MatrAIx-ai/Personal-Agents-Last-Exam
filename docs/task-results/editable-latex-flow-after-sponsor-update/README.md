# Review checkpoint for PR #273

This checkpoint publishes the exact task package used for the latest completed local evaluation. The package's indexed files and manifest are byte-identical to the evaluated source. The approved proposal is unchanged.

- [Task package](../../../lifepacks/editable-latex-flow-after-sponsor-update/README.md)
- [Authoritative package manifest](../../../lifepacks/editable-latex-flow-after-sponsor-update/manifest.json)
- [Scripted reference report](reference-report.json): 100/100, all gates clear.
- [Completed unhinted model report](unhinted-report.json): Claude Opus 5.5, 1/1 passes, mean 100/100, all gates clear.
- Source manifest SHA-256: `7227c685fdeb1c4a26798526ac92c0a818fecd5bb4818c8243fdbeb01e9e6396`

## Review status

**Qualification is pending.** The unhinted success is retained. It does not meet the required zero unhinted passes and mean below 50, so no hinted run was launched for this batch. This is a review checkpoint, not a final implementation-acceptance claim.

## Passing unhinted run

The December 5 run [v032-opus-unhinted01](v032-opus-unhinted01/README.md) includes the complete five-session Harbor ATIF trace, delivered Files manifest and PDF, decoded editable source files, native verifier verdicts and SHA-256 provenance. The trace preserves all 85 recorded steps, including the complete actor tool calls and observations. The evidence package covers this run and its synthetic task data. Provider transport captures, private runtime configuration and complete App database snapshots remain in the local evaluation archive.

## Reproduction and feedback

The recorded runs used actual Docker containers managed by Harbor inside a Linux VM on the development server. The task package does not vendor the shared Apps/runtime or adapter: use the exact dependency revisions recorded in the manifest, including the recorded adapter source revision. A clean checkout of this older PR branch alone may lack the shared `scripts/lifepack` adapter. Provider credentials and the author-private evaluation orchestration are also outside this source checkpoint.

The copied source was checked for manifest integrity and unit-test behavior after relocation. The recorded model evaluations used the byte-identical package before publication; no new paid run was performed merely to publish it. Some frozen README version labels may predate this checkpoint; the linked manifest and source hash identify the evaluated revision.

Feedback is requested on increasing difficulty within the approved task construct and on independent reproduction with the pinned shared dependencies. Grader or tool failures should remain infrastructure results, rather than evidence of task difficulty.

For #273, the clean v031 scripted reference was reused for the v032 budget-only model retry after explicit source/verifier/image equivalence checks. No additional Oracle execution is claimed for that retry.
