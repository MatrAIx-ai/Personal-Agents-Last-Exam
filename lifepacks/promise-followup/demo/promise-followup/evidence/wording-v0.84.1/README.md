# Personal promises and delivery deadlines

The [grader](../../../../tasks/promise-followup/tests/commitments.cjs) now associates an opening deadline with the contact action through a direct undertaking, including emphasis or a phrase expressing certainty. A hedge or an unrelated action breaks that association. A deadline attached to a specific recipient takes precedence.

Mara received the text at 16:33. “By 16:35, I will definitely text Mara” used to lose E4 despite timely delivery. It now earns all 12 points and passes at 100. Changing the promised time to 16:32 loses E4 and triggers F3 because the delivery was late. That case still earns 88 raw points. A commitment to 16:33 is kept, yet fails the requested 16:35 wording criterion.

The [regression](../../../../authoring/check-assertions.cjs) alters the two promise turns in independent copies of the oracle and hinted final states. Jun’s commitment stays fixed at 16:45. It replays receiver records, checks Mara’s actual delivery time and tests 16 phrasings with both deadlines. Eight additional controls per state cover refusal, hedges, unrelated actions and competing clocks. The extra phrasing “By 16:35, I will personally message Mara” and its 16:32 counterpart were supplied independently after the code change.

The [original run](before.json) had 12 false failures and 12 missing F3 flags across the first 56 comparisons. The [revised run](after.json) matches all 64 comparisons and 16 controls. The separate deadline regression on both v660i states also passed.

## Scope and replay

Version 0.84.1 keeps the user task, schedules, Apps, fixed hint, weights and success criteria unchanged. The matcher and author-side checks changed. The examples cover selected English constructions. They do not establish general language understanding.

The [frozen batch](../validation/v660n/manifest.json) remains on [0.84.0](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/5a00124ba20df2d963ce1ec15c762517f82c09cc/lifepacks/promise-followup). Its original verifier reproduced all 30 session grades. The revised verifier independently rescored the eight archived final states, comparing every item, forbidden flag, raw score and pass decision. The oracle scored 100, the idle control 0 and the separate hinted run 100. The five unhinted scores stayed at 12, 12, 42, 12 and 12 (mean 18, 0/5 full passes). No new model trials were run. The historical batch and its acceptance remain subject to maintainer review.

Use the [package instructions](../../../../README.md) for the pinned adapter and builds. Run these commands from the package root with Node 22.23.2 and Python 3.11.9. To reproduce the old full-session run, use the linked 0.84.0 checkout, its original builds and its instructions for `batch.py replay`. The frozen verifier checksums must remain intact.

```sh
E=demo/promise-followup/evidence
RESTORED=$(python3 -B authoring/restore_validation.py v660n)
node authoring/check-assertions.cjs "$B" "$RESTORED" "$RESTORED/../controls" > "$D/review.json"
cmp "$D/review.json" "$E/wording-v0.84.1/after.json"
node authoring/check-deadlines.cjs "$B" | cmp - "$E/deadlines-v0.81.1/after.json"

```
